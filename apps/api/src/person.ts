import { sql, type Tx } from '@forenod/db';
import {
  estimateFor,
  heard,
  itemOf,
  statedOf,
  type Choice,
  type Estimate,
  type Fork,
  type Said,
} from '@forenod/game';
import {
  challenger,
  gamePassed,
  gameStrength,
  posterior,
  type Decision,
  type Person,
  type Posterior,
} from '@forenod/model';
import { ACTIONS } from '@forenod/taxonomy';

/** Everything the model knows about one person, worked out from their own rows. */
export interface Known {
  /** who they are: every answer, the forks of their own projects included */ est: Estimate;
  person: Person;
  k: number;
  passed: boolean;
  counts: Map<string, { s: number; n: number }>;
  post: Record<string, Posterior>;
  /** how many answers the game has had, and how many forks of their own projects they have settled */ choices: number;
  forks: number;
  said: Said[];
}
export const toDecision = (
  r: any,
): Decision & { note: string | null; status: string; seal: string | null; commitment?: string } => ({
  id: r.id,
  ts: new Date(r.at).getTime(),
  type: r.type,
  y: r.auto ? null : r.y,
  outcome: r.outcome ?? 'open',
  p: r.p,
  b: r.baseline ?? 0.5,
  sealedBy: r.sealed_by,
  f: r.features ?? {},
  shape: r.shape ?? undefined,
  rt: r.rt_ms,
  auto: r.auto,
  agent: r.agent,
  lm: r.llm_p,
  note: r.note,
  status: r.status,
  seal: r.seal_id,
});
export const decisionsOf = async (
  t: Tx,
  user: string,
  o: { since?: Date; rehearsal?: boolean } = {},
): Promise<ReturnType<typeof toDecision>[]> =>
  (
    await t.all(
      sql`select * from decisions where user_id = ${user} and rehearsal = ${!!o.rehearsal} and at >= ${o.since ?? new Date(0)} order by at`,
    )
  ).map(toDecision);
/** A fork as it is kept: what the agent wrote down about it, and what it did with it. */
export interface ForkData extends Fork {
  project?: string | null;
  seal: string;
  /** what the guess was, and whether the agent went ahead with it */ pick: string;
  p: number;
  taken: boolean;
  /** nobody knew and it was small, so the agent chose by itself: that it did, and which way if it said so */ alone?: boolean;
  own?: string;
  /** somebody else told it what they chose, instead of their own hand in the game */ via?: 'agent';
  session?: string;
}
/** What somebody settled in their own project is worth a little less than a scene: the words for it were an agent's. Told by the agent, less again. */
const WORTH = { hand: 0.8, agent: 0.6 };
export interface Played {
  /** from every answer there is */ est: Estimate;
  /** from the game and what they said themselves, without anything an agent wrote: all that a guess about a permission may lean on */ own: Estimate;
  choices: Choice[];
  forks: Choice[];
  said: Said[];
  stated: NonNullable<Person['stated']>;
}
export async function gameOf(t: Tx, user: string, lang: 'en' | 'tr' = 'en'): Promise<Played> {
  const rows = await t.all(
    sql`select scene, option, position, rt_ms, said, at from game_choices where user_id = ${user} order by at, i`,
  );
  const self = await t.one(sql`select data from self_reports where user_id = ${user}`);
  const ts = (x: unknown): number => new Date(x as string).getTime();
  const choices: Choice[] = rows.map((r) => ({
    scene: r.scene,
    option: r.option,
    position: r.position ?? undefined,
    rt_ms: r.rt_ms,
    ts: ts(r.at),
  }));
  const said: Said[] = rows.flatMap((r) => (r.said ? [{ text: r.said as string, ts: ts(r.at) }] : []));
  const forks: Choice[] = (
    await t.all(
      sql`select id, data, answer, answered_at from questions where user_id = ${user} and kind = 'fork' and status = 'answered' order by answered_at`,
    )
  ).map((q) => {
    const d = q.data as ForkData;
    return {
      scene: q.id,
      option: q.answer,
      item: itemOf(q.id, d),
      ts: ts(q.answered_at),
      weight: WORTH[d.via ?? 'hand'],
    };
  });
  const mine = [...choices, ...heard(said)].sort((a, b) => a.ts - b.ts);
  const own = estimateFor(mine, self?.data ?? {}, lang);
  const est = forks.length
    ? estimateFor(
        [...mine, ...forks].sort((a, b) => a.ts - b.ts),
        self?.data ?? {},
        lang,
      )
    : own;
  const stated: NonNullable<Person['stated']> = {};
  // mirror answers: one parameter's worth of evidence on the person, and a word about the type itself
  for (const q of await t.all(
    sql`select type, answer from questions where user_id = ${user} and kind in ('mirror', 'ran') and status = 'answered' and type is not null`,
  )) {
    const s = (stated[q.type] ??= { yes: 0, no: 0 });
    s[statedOf(q.answer)]++;
  }
  return { est, own, choices, forks, said, stated };
}
const cache = new Map<string, { n: string; v: Known }>();
export async function knownOf(t: Tx, user: string, rehearsal = false): Promise<Known> {
  const mark = (await t.one(
    sql`select (select n from heads where user_id = ${user}) as n, (select count(*)::int from questions where user_id = ${user} and status = 'answered') as q, (select coalesce(sum(length(said)), 0)::int from game_choices where user_id = ${user}) as w`,
  ))!;
  const key = `${user}:${rehearsal}`;
  const at = `${mark.n ?? 0}:${mark.q}:${mark.w}`;
  const hit = cache.get(key);
  if (hit?.n === at) return hit.v;
  const g = await gameOf(t, user);
  const rows = await t.all(
    sql`select type, count(*)::int as n, sum(y)::int as s from decisions where user_id = ${user} and y is not null and not auto and rehearsal = ${rehearsal} group by type`,
  );
  const counts = new Map(rows.map((r) => [r.type as string, { s: r.s as number, n: r.n as number }]));
  const played = g.choices.length >= 6;
  const person: Person = rehearsal ? {} : { ...(played ? g.own.traits : {}), stated: g.stated };
  const list = [...counts].map(([type, c]) => ({ type, ...c }));
  const k = rehearsal || !played ? 6 : gameStrength(list, person);
  const passed = !rehearsal && played && gamePassed(await decisionsOf(t, user), person, k);
  const post: Record<string, Posterior> = {};
  for (const type of new Set([...ACTIONS.map((a) => a.id), ...counts.keys()])) {
    const c = counts.get(type) ?? { s: 0, n: 0 };
    post[type] = posterior(type, c.s, c.n, person, k).map((x) => Math.round(x * 1e4) / 1e4) as Posterior;
  }
  const v: Known = {
    est: g.est,
    person,
    k,
    passed,
    counts,
    post,
    choices: g.choices.length,
    forks: g.forks.length,
    said: g.said,
  };
  if (cache.size > 400) cache.clear();
  cache.set(key, { n: at, v });
  return v;
}
/** The next model is refitted now and then, not at every request. */
const fits = new Map<string, { n: number; fit: challenger.Fit }>();
export async function challengerFor(t: Tx, user: string, kn: Known): Promise<challenger.Fit | null> {
  const n = [...kn.counts.values()].reduce((a, c) => a + c.n, 0);
  if (n < 20) return null;
  const h = fits.get(user);
  if (h && n - h.n < 25 && n >= h.n) return h.fit;
  const fit = challenger.fit(
    (await decisionsOf(t, user)).filter((d) => d.y !== null).map((d) => ({ type: d.type, y: d.y!, f: d.f })),
    kn.person,
  );
  if (fits.size > 400) fits.clear();
  fits.set(user, { n, fit });
  return fit;
}
