import {
  append,
  genesis,
  newId,
  type ChainedEvent,
  type EventSource,
  type EventType,
  type ExportHeader,
} from '@forenod/record';
import { json, sql, type Tx } from '@forenod/db';
import { forkOf } from '@forenod/taxonomy/reviews.ts';
import { iso, type Ctx } from './env.ts';

export interface Entry {
  type: EventType;
  data: Record<string, unknown>;
  source?: Partial<EventSource>;
  id?: string;
}
const SERVER: EventSource = { agent: 'forenod' };
/** Add lines to a person's record. The head is locked first, so two writers can never fork the chain. Times are the server's own. */
export async function write(
  t: Tx,
  c: Pick<Ctx, 'now'>,
  user: string,
  entries: Entry[],
): Promise<ChainedEvent[]> {
  if (!entries.length) return [];
  await t.run(
    sql`insert into heads (user_id, n, hash) values (${user}, 0, ${genesis(user)}) on conflict (user_id) do nothing`,
  );
  const head = (await t.one<{ n: number; hash: string }>(
    sql`select n, hash from heads where user_id = ${user} for update`,
  ))!;
  let { n, hash } = head;
  const out: ChainedEvent[] = [];
  const all: Entry[] = n === 0 ? [{ type: 'record.opened', data: { v: 1 } }, ...entries] : entries;
  for (const e of all) {
    const x = append(hash, {
      id: e.id ?? newId('evt'),
      user,
      type: e.type,
      ts: iso(c.now()),
      source: { ...SERVER, ...e.source },
      data: e.data,
    });
    n++;
    hash = x.hash;
    await t.run(
      sql`insert into events (user_id, n, id, type, ts, source, data, prev, hash, at) values (${user}, ${n}, ${x.id}, ${x.type}, ${x.ts}, ${json(x.source)}, ${json(x.data)}, ${x.prev}, ${x.hash}, ${x.ts})`,
    );
    out.push(x);
  }
  await t.run(sql`update heads set n = ${n}, hash = ${hash} where user_id = ${user}`);
  return n === out.length && head.n === 0 ? out.slice(1) : out;
}
/** The same lines from the newest back, and only of some kinds if asked. */
export async function readBack(
  t: Tx,
  user: string,
  before: number,
  limit: number,
  kinds?: string[],
): Promise<(ChainedEvent & { n: number })[]> {
  return (
    await t.all(
      sql`select n, id, type, ts, source, data, prev, hash from events where user_id = ${user} and n < ${before} and (${!kinds} or type = any(${kinds ?? []})) order by n desc limit ${limit}`,
    )
  ).map((r) => ({
    id: r.id,
    user,
    type: r.type,
    ts: r.ts,
    source: r.source,
    data: r.data,
    prev: r.prev,
    hash: r.hash,
    n: r.n,
  }));
}
export async function readEvents(
  t: Tx,
  user: string,
  from = 0,
  limit = 100_000,
): Promise<(ChainedEvent & { n: number })[]> {
  return (
    await t.all(
      sql`select n, id, type, ts, source, data, prev, hash from events where user_id = ${user} and n > ${from} order by n limit ${limit}`,
    )
  ).map((r) => ({
    id: r.id,
    user,
    type: r.type,
    ts: r.ts,
    source: r.source,
    data: r.data,
    prev: r.prev,
    hash: r.hash,
    n: r.n,
  }));
}

/** The whole record as lines of JSON: what is in it, how it is linked, and proof that each day's published root held it. */
export async function* exportRecord(c: Ctx, user: string): AsyncGenerator<string> {
  const u = (await c.db.one(sql`select pub, settings from users where id = ${user}`))!;
  const head = (await c.db.one(sql`select n, hash from heads where user_id = ${user}`)) ?? {
    n: 0,
    hash: genesis(user),
  };
  const h: ExportHeader = {
    kind: 'forenod.export',
    version: 1,
    user,
    pub: u.pub,
    created_at: iso(c.now()),
    head: head.hash,
    count: head.n,
    keys: c.keys,
    ...(u.settings?.pilot || u.settings?.hide_p ? { blind: true as const } : {}),
  };
  yield JSON.stringify(h) + '\n';
  for (let from = 0; from < head.n;) {
    const page = await c.db.as(user, (t) => readEvents(t, user, from, 500));
    if (!page.length) break;
    for (const { n, ...e } of page) {
      if (n > head.n) return;
      yield JSON.stringify({ kind: 'event', ...e }) + '\n';
      from = n;
    }
  }
  for (const r of await c.db.all(
    sql`select to_char(r.date, 'YYYY-MM-DD') as date, r.root, r.size, r.sig, l.n, l.hash, l.path from root_leaves l join roots r on r.date = l.date where l.pub = ${u.pub} and l.n <= ${head.n} order by r.date`,
  ))
    yield (
      JSON.stringify({
        kind: 'root',
        date: r.date,
        root: r.root,
        size: r.size,
        sig: r.sig,
        leaf: { u: u.pub, h: r.hash, n: r.n },
        path: r.path,
      }) + '\n'
    );
  // what is kept outside the record, because a record can't forget: their words, what agents asked them, to whom they lent their echo,
  // the lines they wrote themselves, what was read out of their past
  const beside = await c.db.as(user, async (t) => [
    ...(
      await t.all(
        sql`select seal_id, scene, said, at from game_choices where user_id = ${user} and said is not null order by at`,
      )
    ).map((r) => ({ what: 'words', seal_id: r.seal_id, scene: r.scene, text: r.said, at: r.at })),
    ...(
      await t.all(
        sql`select kind, data, answer, status, client, created_at, answered_at from questions where user_id = ${user} and kind in ('fork', 'lent') order by created_at`,
      )
    ).map((r) => {
      const { pick, p, seal, own, would, ...d } = r.data;
      const blind = h.blind || r.status !== 'answered';
      return {
        what: r.kind,
        seal_id: seal,
        ...d,
        ...(blind ? {} : { pick, p, ...(own ? { own } : {}), ...(would === undefined ? {} : { would }) }),
        answer: r.answer,
        client: r.client,
        created_at: r.created_at,
        answered_at: r.answered_at,
      };
    }),
    ...(
      await t.all(
        sql`select id, handle, everyone, people, projects, kinds, shows, status, terms, made_at, quiet_until, ended_at, end_reason from loans where user_id = ${user} order by made_at`,
      )
    ).map((r) => ({ what: 'loan', ...r })),
    ...(
      await t.all(sql`select key, status, en, tr, at from profile_edits where user_id = ${user} order by at`)
    ).map((r) => ({ what: 'line', ...r })),
    ...(
      await t.all(
        sql`select source, kind, way, data, because, at, taken_at from learnt where user_id = ${user} order by at, id`,
      )
    ).map((r) => {
      const f = forkOf(r.kind);
      return {
        what: 'past',
        from: r.source,
        about: f?.title ?? r.kind,
        chose: f?.options[r.way === 'a' ? 0 : 1]!.label ?? r.way,
        ...r.data,
        ...(r.because ? { because: r.because } : {}),
        at: r.at,
        taken_at: r.taken_at,
      };
    }),
  ]);
  for (const b of beside) yield JSON.stringify({ kind: 'beside', ...b }) + '\n';
}
