import { json, sql, type Tx } from '@forenod/db';
import {
  MORE,
  SCENES,
  SELF,
  WAYS,
  act,
  byId,
  cleared,
  estimateFor,
  itemFor,
  keysOf,
  known as directions,
  mirror,
  nameOf,
  named,
  nextScene,
  onboardingDone,
  packBecause,
  portrait,
  shown,
  surprises,
  trail,
  type Because,
  type Called,
  type Choice,
  type Lang,
  type Named,
  type Portrait,
  type Scene,
  type SelfReport,
  type Sitting,
} from '@forenod/game';
import { posterior, specific } from '@forenod/model';
import { newId, seal, short, type SealedPayload } from '@forenod/record';
import { actionType, mayI, phrase, redactText } from '@forenod/taxonomy';
import { z } from 'zod';
import { Fail, iso, token, type Ctx } from './env.ts';
import { write } from './record.ts';
import { beside, gameOf, knownOf, type ForkData, type Played } from './person.ts';
import { planOf } from './plans.ts';
import { standings } from './agent.ts';
import { FORKS, reason, went } from './decide.ts';
import { asksSettled } from './lend.ts';
import { ENOUGH, profileOf, type Line } from './profile.ts';
import type { User } from './account.ts';

/** What the browser gets: the story and the buttons. The evidence behind each option and the guess stay here. */
export interface Shown {
  kind: 'scene' | 'mirror' | 'ran' | 'agent' | 'fork';
  i: number;
  of: number;
  id: string;
  plate: string;
  title: string;
  text: string;
  /** the hour, for the four stops of the crossing */ time?: string;
  options: { id: string; label: string }[];
  sealed: { id: string; short: string; commitment: string };
  from?: string;
  /** what the agent ran, with the names taken out of it on the person's own computer */ code?: string;
  /** the question before this one once more, with one thing changed */ again?: boolean;
  /** the answers are things to say, so it can be said in their own words as well */ talk?: boolean;
  /** a day at work instead of the ferry */ work?: boolean;
  /** a fork of their own: which project, and whether the agent has already gone one way, for them or by itself */ project?: string;
  taken?: boolean;
  alone?: boolean;
  /** a teammate's fork, brought to the echo they have lent: whose it was. `taken` then says that the echo has answered, and `quiet` that it only keeps score. */
  lent?: { by: string | null; quiet?: boolean };
}
/** The first crossing, the ferry of the day, five more whenever one likes, the agent's turn, and the questions it never asked. */
export type Kind = Sitting | 'back';
interface Pending {
  kind: Shown['kind'];
  id: string;
  order: string[];
  seal: string;
  shown: number;
  question?: string;
  /** the scene it came right after */ after?: string;
}
/** Asked right after the scene it came from, a turn is one line. Anywhere else the story has to be told with it. */
const show = (s: Scene, l: Lang, order: string[], after?: string) => {
  const of = s.twist && s.twist.of !== after ? byId.get(s.twist.of) : undefined;
  return {
    plate: s.plate,
    title: s.title[l],
    text: of ? `${of.text[l]} ${s.text[l]}` : s.text[l],
    ...(s.time ? { time: s.time } : {}),
    ...(s.twist && !of ? { again: true } : {}),
    ...(s.talk ? { talk: true } : {}),
    ...(s.deck === 'work' ? { work: true } : {}),
    options: order.map((o) => ({ id: o, label: s.options.find((x) => x.id === o)!.label[l] })),
  };
};
const mix = <T>(xs: T[], r = Math.random): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
async function lock(
  t: Tx,
  c: Ctx,
  u: User,
  ref: string,
  guess: string,
  p: number,
  baseline: number,
  options: Record<string, number>,
  because: Because | null = null,
): Promise<{ id: string; commitment: string }> {
  const payload: SealedPayload = {
    seal_id: newId('seal'),
    request: ref,
    model: 'game-v2',
    p,
    guess,
    recommendation: 'ask',
    baseline_rule_p: baseline,
    options,
    ...(because ? { why: packBecause(because) } : {}),
    created_at: iso(c.now()),
  };
  const s = seal(payload);
  await t.run(
    sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${payload.seal_id}, ${u.id}, 'game', ${ref}, ${s.commitment}, ${s.salt}, ${json(payload)}, ${iso(c.now())})`,
  );
  await write(t, c, u.id, [
    {
      type: 'prediction.sealed',
      source: { agent: 'game' },
      data: { seal_id: payload.seal_id, request: ref, commitment: s.commitment, sealed_by: 'server' },
    },
  ]);
  return { id: payload.seal_id, commitment: s.commitment };
}
const DAILY = 3;
/** The questions it never asked: how many things are gone over in one sitting, how far back, and how long one kind is then left alone. */
const BACK = 7,
  BACK_DAYS = 30,
  REST_DAYS = 14;
/**
 * What the agent did lately without asking, one of each kind: the hard to undo first, then the newest. Not what it only read, not what is
 * already asked about, and not in a sealed study, where going over them would teach the thing that is being measured.
 */
export const unasked = (t: Tx, c: Ctx, u: User): Promise<any[]> =>
  u.settings.pilot
    ? Promise.resolve([])
    : t.all(
        sql`select * from (
          select distinct on (r.type) r.* from ran_items r
          where r.user_id = ${u.id} and r.asked_at is null and r.at > ${iso(c.now() - BACK_DAYS * 86_400_000)}
            and r.type not like 'read.%' and r.type not like 'mcp.%read' and r.type <> all(${u.settings.guard?.always ?? []})
            and not exists (select 1 from questions q where q.user_id = r.user_id and q.type = r.type and q.kind = 'ran' and q.created_at > ${iso(c.now() - REST_DAYS * 86_400_000)})
          order by r.type, r.at desc, r.id desc
        ) x order by (x.features->>'reversibility' in ('hard', 'irreversible')) desc, x.at desc, x.id desc limit ${BACK}`,
      );
/** A fork their own agent stood at, or a teammate's while their echo is lent: both are put to them in the same way. */
const isFork = (kind: string): boolean => kind === 'fork' || kind === 'lent';
/**
 * Forks that are still open: first what somebody is waiting for, then what an agent chose by itself, then what was done or said in their
 * name, the least sure first.
 * Not in a sealed study, where laying the guesses open would teach the thing that is being measured.
 */
export const openForks = (t: Tx, c: Ctx, u: User, n: number = FORKS.sitting): Promise<any[]> =>
  u.settings.pilot
    ? Promise.resolve([])
    : t.all(
        sql`select * from questions where user_id = ${u.id} and kind in ('fork', 'lent') and status in ('open', 'shown') and created_at > ${iso(c.now() - FORKS.days * 86_400_000)} order by case when (data->>'taken')::boolean then 2 when data->>'alone' is null then 0 else 1 end, (data->>'p')::float8, created_at desc limit ${n}`,
      );
export interface Started {
  session: string;
  next: Shown | null;
  resumed: boolean;
  total: number;
  /** how the choices made so far went: called, not called, or a question of another kind */ marks: (
    boolean | null
  )[];
  /** today's ferry has already sailed */ done?: Result;
}
export async function startGame(
  c: Ctx,
  u: User,
  o: { kind: Kind; lang: Lang; ref?: string },
): Promise<Started> {
  const plan = await planOf(c.db, c, u.id);
  return c.db.as(u.id, async (t) => {
    const open = await t.one(
      sql`select * from game_sessions where user_id = ${u.id} and kind = ${o.kind} and finished_at is null and started_at > ${iso(c.now() - (o.kind === 'daily' ? 20 : 72) * 3_600_000)} order by started_at desc limit 1`,
    );
    const g = await gameOf(t, u.id);
    const total = g.choices.length + g.forks.length;
    if (!open && o.kind === 'daily') {
      const last = await t.one(
        sql`select id, finished_at from game_sessions where user_id = ${u.id} and kind = 'daily' and finished_at is not null order by finished_at desc limit 1`,
      );
      const day = dayOf(u);
      if (last && day(last.finished_at) === day(c.now())) {
        const done = await resultOf(t, c, u, last.id, o.lang);
        return { session: last.id, next: null, resumed: true, total, marks: [], done };
      }
    }
    if (open?.pending) {
      const cs = await t.all(sql`select i, hit from game_choices where session_id = ${open.id} order by i`);
      const marks: (boolean | null)[] = Array.from({ length: open.n }, () => null);
      for (const x of cs) marks[x.i] = x.hit;
      return {
        session: open.id,
        next: await again(t, c, u, open, o.lang, open.n),
        resumed: open.n > 0,
        total,
        marks,
      };
    }
    const id = open?.id ?? newId('gam');
    if (!open)
      await t.run(
        sql`insert into game_sessions (id, user_id, kind, lang, started_at) values (${id}, ${u.id}, ${o.kind}, ${o.lang}, ${iso(c.now())})`,
      );
    const next = await deal(
      t,
      c,
      u,
      { id, kind: o.kind, lang: o.lang },
      plan.limits.mirror || o.kind === 'onboarding',
    );
    if (!next && o.kind === 'back')
      throw new Fail(404, 'nothing_unasked', 'Nothing new has been done without asking.');
    if (!next) throw new Fail(404, 'nothing_left', 'You have answered everything there is for now.');
    return { session: id, next, resumed: false, total, marks: [] };
  });
}
/** How many questions a sitting has. What an agent brought along is counted as it stands, so that nobody is asked about six when there are two. */
async function lengthOf(t: Tx, c: Ctx, u: User, s: { id: string; kind: string }): Promise<number> {
  const mine = (kind: string) =>
    sql`select count(*)::int as n from questions where data->>'session' = ${s.id} and status = 'answered' and kind = ${kind}`;
  if (s.kind === 'daily') return DAILY;
  if (s.kind === 'back')
    return Math.min(BACK, ((await t.one(mine('ran')))!.n as number) + (await unasked(t, c, u)).length);
  if (s.kind === 'onboarding') return 16;
  if (s.kind === 'turn') {
    const played = (await t.one(
      sql`select count(*)::int as n from game_choices where session_id = ${s.id}`,
    ))!;
    const n =
      ((await t.one(mine('fork')))!.n as number) +
      ((await t.one(mine('lent')))!.n as number) +
      (await openForks(t, c, u)).length;
    if (!played.n && n) return Math.min(FORKS.sitting, n);
  }
  return MORE;
}
async function again(t: Tx, c: Ctx, u: User, s: any, l: Lang, i: number): Promise<Shown | null> {
  const p = s.pending as Pending;
  const sl = (await t.one(sql`select commitment from seals where id = ${p.seal}`))!;
  // the one in front of them has been taken from the pile of unasked ones, and is not answered yet
  const here = p.kind === 'ran' && s.kind === 'back' ? 1 : 0;
  const of = Math.max(i + 1, (await lengthOf(t, c, u, s)) + here);
  const sealed = { id: p.seal, commitment: sl.commitment, short: short(sl.commitment) };
  // the question it came after is no longer in front of them, so its story is told again
  if (p.kind === 'scene')
    return { kind: 'scene', i, of, id: p.id, ...show(byId.get(p.id)!, l, p.order), sealed };
  const q = (await t.one(sql`select * from questions where id = ${p.question!}`))!;
  return { i, of, id: p.id, ...question(q, l, p.order), sealed };
}
function question(q: any, l: Lang, order?: string[]): Omit<Shown, 'i' | 'of' | 'id' | 'sealed'> {
  if (q.kind === 'agent')
    return {
      kind: 'agent',
      plate: 'bottle',
      title: l === 'tr' ? 'Bir ajan soruyor' : 'An agent asks',
      text: q.data.text,
      options: q.data.options.map((x: string, i: number) => ({ id: String(i), label: x })),
      from: q.client ?? undefined,
    };
  if (isFork(q.kind)) {
    const d = q.data as ForkData;
    return {
      kind: 'fork',
      plate: 'desk',
      title: d.title,
      text: d.text,
      options: (order ?? [...WAYS.slice(0, d.options.length)]).map((o) => ({
        id: o,
        label: d.options[WAYS.indexOf(o)]!.label,
      })),
      from: q.client ?? undefined,
      ...(d.project ? { project: d.project } : {}),
      taken: d.taken,
      ...(d.alone ? { alone: true } : {}),
      ...(q.kind === 'lent'
        ? { lent: { by: d.by ?? null, ...(d.would === undefined ? {} : { quiet: true }) } }
        : {}),
    };
  }
  const m = mirror(q.data);
  const options = m.options.map((o) => ({ id: o.id, label: o.label[l] }));
  // one of the questions it never asked: the agent asks it now
  if (q.data.back)
    return {
      kind: 'ran',
      plate: 'mirror',
      title: mayI(q.type, l),
      text: m.late[l],
      options,
      ...(q.data.shape ? { code: q.data.shape } : {}),
    };
  return {
    kind: q.kind,
    plate: 'mirror',
    title: l === 'tr' ? 'Senin haftandan' : 'From your week',
    text: m.text[l],
    options,
  };
}
/** The next question. In a daily ferry the middle one comes from the person's own work when there is one. */
async function deal(
  t: Tx,
  c: Ctx,
  u: User,
  s: { id: string; kind: string; lang: Lang },
  mirrors: boolean,
  just?: Pending,
): Promise<Shown | null> {
  const g = await gameOf(t, u.id);
  const rows = await t.all(
    sql`select scene, option, position, rt_ms, at from game_choices where session_id = ${s.id} order by i`,
  );
  const mine: Choice[] = rows.map((r) => ({
    scene: r.scene,
    option: r.option,
    position: r.position,
    rt_ms: r.rt_ms,
    ts: new Date(r.at).getTime(),
  }));
  const done = (await t.one(
    sql`select (select count(*)::int from game_choices where session_id = ${s.id}) + (select count(*)::int from questions where data->>'session' = ${s.id} and status = 'answered') as n`,
  ))!.n as number;
  const of = await lengthOf(t, c, u, s);
  const ids = new Set(mine.map((m) => m.scene));
  const past = g.choices.filter((x) => !ids.has(x.scene) || !mine.some((m) => m.ts === x.ts));
  const over =
    s.kind === 'onboarding' ? onboardingDone({ est: g.est, session: mine, past, now: c.now() }) : done >= of;
  if (over) return null;
  const q = await brought(t, c, u, s.kind, { done, played: mine.length, mirrors });
  if (q) {
    const order = isFork(q.kind) ? mix([...WAYS.slice(0, q.data.options.length)]) : undefined;
    const v = question(q, s.lang, order);
    // the envelope of a fork was sealed when the agent stood at it, and that is the one to open
    const k = isFork(q.kind) ? await sealOf(t, q.data.seal) : await lockGuess(t, c, u, q, g, v);
    const p: Pending = {
      kind: v.kind,
      id: q.id,
      order: v.options.map((o) => o.id),
      seal: k.id,
      shown: c.now(),
      question: q.id,
    };
    await t.run(
      sql`update questions set status = 'shown', data = data || ${json({ session: s.id })} where id = ${q.id}`,
    );
    await t.run(sql`update game_sessions set pending = ${json(p)} where id = ${s.id}`);
    return { i: done, of, id: q.id, ...v, sealed: { ...k, short: short(k.commitment) } };
  }
  if (s.kind === 'back') return null;
  const near = s.kind === 'daily' ? await nearOffer(t, c, u) : [];
  const sc = nextScene({ kind: s.kind as Sitting, est: g.est, session: mine, past, now: c.now(), near });
  if (!sc) return null;
  const f = act(itemFor(sc), g.est);
  const k = await lock(t, c, u, sc.id, f.option, f.p, f.baseline, f.probs, f.because);
  // a turn keeps the answers where they were: only one thing is different, and that is the line
  const turn = sc.twist && sc.twist.of === just?.id;
  const order = turn ? just!.order : mix(sc.options.map((o) => o.id));
  const p: Pending = {
    kind: 'scene',
    id: sc.id,
    order,
    seal: k.id,
    shown: c.now(),
    ...(turn ? { after: just!.id } : {}),
  };
  await t.run(sql`update game_sessions set pending = ${json(p)} where id = ${s.id}`);
  return {
    kind: 'scene',
    i: done,
    of,
    id: sc.id,
    ...show(sc, s.lang, order, p.after),
    sealed: { ...k, short: short(k.commitment) },
  };
}
const sealOf = async (t: Tx, id: string): Promise<{ id: string; commitment: string }> => ({
  id,
  commitment: (await t.one(sql`select commitment from seals where id = ${id}`))!.commitment,
});
/** A question that did not come from the ferry: one of their agents' own, a fork it stood at, or something from their week. */
async function brought(
  t: Tx,
  c: Ctx,
  u: User,
  kind: string,
  o: { done: number; played: number; mirrors: boolean },
): Promise<any | null> {
  if (kind === 'back') {
    const r = (await unasked(t, c, u))[0];
    return r ? fromRan(t, c, u, r, true) : null;
  }
  // once the days at work have begun, what an agent brings meanwhile waits for the next time
  if (kind === 'turn') return o.played ? null : ((await openForks(t, c, u, 1))[0] ?? null);
  if (kind !== 'daily' || o.done !== 1) return null;
  return fromWeek(t, c, u, o.mirrors, await nearOffer(t, c, u));
}
async function lockGuess(
  t: Tx,
  c: Ctx,
  u: User,
  q: any,
  g: Played,
  v: Pick<Shown, 'options'>,
): Promise<{ id: string; commitment: string }> {
  const x =
    q.kind === 'ran'
      ? await guessRan(t, u, q)
      : guessMirror(
          q,
          g.est.traits.P1.m,
          v.options.map((o) => o.id),
        );
  return lock(t, c, u, q.id, x.option, x.p, x.baseline, x.probs);
}
interface Guess {
  option: string;
  p: number;
  probs: Record<string, number>;
  baseline: number;
}
const likeliest = (pr: Record<string, number>, baseline: (o: string) => number): Guess => {
  const r = Object.fromEntries(Object.entries(pr).map(([i, v]) => [i, Math.round(v * 1e4) / 1e4]));
  const o = Object.keys(r).reduce((a, b) => (r[a]! >= r[b]! ? a : b));
  return { option: o, p: r[o]!, probs: r, baseline: Math.round(baseline(o) * 1e4) / 1e4 };
};
function guessMirror(q: any, p1: number, ids: string[]): Guess {
  const even = (): number => 1 / ids.length;
  if (q.kind === 'agent') return likeliest(Object.fromEntries(ids.map((i) => [i, even()])), even);
  const askish = 1 / (1 + Math.exp(-(p1 * 0.9 - 0.2)));
  return likeliest({ ask: askish, let: (1 - askish) * 0.45, tell: (1 - askish) * 0.55 }, even);
}
/** Would they have said yes to this? What they answered to the same kind of work before, and where there is little of that, what people say. */
async function guessRan(t: Tx, u: User, q: any): Promise<Guess> {
  const kn = await knownOf(t, u.id);
  const own = u.settings.pilot ? undefined : kn.counts.get(q.type);
  const a = actionType(q.type);
  const yes = specific(q.type, posterior(q.type, own?.s ?? 0, own?.n ?? 0, kn.person, kn.k), {
    novelty: q.data.f?.novelty ?? 'seen',
    reversibility: q.data.f?.reversibility ?? a.rev,
  });
  // a no in hindsight is mostly "it should have asked"
  const all = (y: number): Record<string, number> => ({ yes: y, no: (1 - y) * 0.35, ask: (1 - y) * 0.65 });
  return likeliest(all(yes), (o) => all(a.base)[o]!);
}
/** One thing the agent did without asking, as a question. It is asked once. */
async function fromRan(t: Tx, c: Ctx, u: User, r: any, back = false): Promise<any> {
  const now = c.now(),
    id = newId('qst');
  // in a sitting one answer stands for the kind, so what came before it is not brought up again
  await t.run(
    back
      ? sql`update ran_items set asked_at = ${iso(now)} where user_id = ${u.id} and type = ${r.type} and asked_at is null`
      : sql`update ran_items set asked_at = ${iso(now)} where id = ${r.id}`,
  );
  const data = {
    type: r.type,
    f: r.features,
    asked: false,
    days: Math.max(0, Math.floor((now - new Date(r.at).getTime()) / 86_400_000)),
    ...(back ? { back: true, shape: r.shape } : {}),
  };
  return t.one(
    sql`insert into questions (id, user_id, kind, type, data, created_at) values (${id}, ${u.id}, 'ran', ${r.type}, ${json(data)}, ${iso(now)}) returning *`,
  );
}
/** Kinds of work that are nearly ready to be offered. In a sealed study nothing is, and choosing scenes by it would give the scores away. */
const nearOffer = async (t: Tx, c: Ctx, u: User): Promise<string[]> =>
  u.settings.pilot
    ? []
    : (await standings(t, c, u))
        .filter((x) => x.next === 'act_and_tell' && x.record.ys.length >= 5)
        .sort((a, b) => a.needs.length - b.needs.length)
        .slice(0, 4)
        .map((x) => x.type);
/** Kinds close to an offer, calls it was unsure about, rare ones, and things that ran without asking. At most one a day. */
async function fromWeek(t: Tx, c: Ctx, u: User, mirrors: boolean, near: string[]): Promise<any | null> {
  const a = await t.one(
    sql`select * from questions where user_id = ${u.id} and status = 'open' and kind not in ('fork', 'lent') order by kind = 'agent' desc, created_at limit 1`,
  );
  if (a) return a;
  const fork = (await openForks(t, c, u, 1))[0];
  if (fork) return fork;
  const now = c.now();
  const had = await t.one(
    sql`select id from questions where user_id = ${u.id} and kind in ('mirror', 'ran') and created_at > ${iso(now - 20 * 3_600_000)}`,
  );
  if (had) return null;
  const d = mirrors
    ? await t.one(
        sql`select d.* from decisions d join (select type, count(*)::int as n from decisions where user_id = ${u.id} and not rehearsal and not auto group by type) k on k.type = d.type where d.user_id = ${u.id} and not d.rehearsal and not d.auto and d.at > ${iso(now - 7 * 86_400_000)} and (d.p between 0.35 and 0.65 or d.type = any(${near}) or k.n <= 3) and not exists (select 1 from questions q where q.user_id = ${u.id} and q.type = d.type and q.kind = 'mirror' and q.created_at > ${iso(now - 7 * 86_400_000)}) order by (d.type = any(${near})) desc, (d.p between 0.35 and 0.65) desc, k.n, d.at desc limit 1`,
      )
    : null;
  if (d) {
    const data = {
      type: d.type,
      f: d.features,
      asked: true,
      days: Math.max(0, Math.floor((now - new Date(d.at).getTime()) / 86_400_000)),
    };
    return t.one(
      sql`insert into questions (id, user_id, kind, type, data, created_at) values (${newId('qst')}, ${u.id}, 'mirror', ${d.type}, ${json(data)}, ${iso(now)}) returning *`,
    );
  }
  const r = await t.one(
    sql`select r.* from ran_items r where r.user_id = ${u.id} and r.asked_at is null and r.at > ${iso(now - 7 * 86_400_000)} and r.type not like 'read.%' and not exists (select 1 from questions q where q.user_id = ${u.id} and q.type = r.type and q.kind = 'ran' and q.created_at > ${iso(now - 5 * 86_400_000)}) order by (r.features->>'reversibility' in ('hard', 'irreversible')) desc, r.at desc limit 1`,
  );
  return r ? fromRan(t, c, u, r) : null;
}
/** What is said after each of the questions it never asked. */
const HINDSIGHT: Record<string, [string, string]> = {
  yes: ['Then it was right not to ask.', 'O zaman sormamakta haklıydı.'],
  no: ['Then it should not have.', 'O zaman yapmamalıydı.'],
  ask: ['Then it should have knocked.', 'O zaman kapıyı çalmalıydı.'],
};
/** What is said after a question their own agent brought. */
function afterwards(q: any, option: string, l: Lang): string {
  const i = l === 'tr' ? 1 : 0;
  if (q.data.back) return HINDSIGHT[option]![i];
  if (q.kind === 'lent')
    return (
      q.data.taken
        ? q.data.pick === option
          ? ['Your echo had said the same.', 'Yankın da bunu söylemişti.']
          : [
              'Your echo had said otherwise. They will hear what you chose.',
              'Yankın başka söylemişti. Seçtiğini duyacaklar.',
            ]
        : q.data.would
          ? q.data.pick === option
            ? [
                'Your echo would have said the same. Their agent will hear what you chose.',
                'Yankın da bunu söylerdi. Seçtiğin, soran ajana gidecek.',
              ]
            : [
                'Your echo would have said otherwise. Their agent will hear what you chose.',
                'Yankın başka söylerdi. Seçtiğin, soran ajana gidecek.',
              ]
          : [
              'Your echo didn’t know. Their agent will hear what you chose.',
              'Yankın bilmiyordu. Seçtiğin, soran ajana gidecek.',
            ]
    )[i]!;
  if (q.kind === 'fork') {
    const way = went(q.data);
    return (
      q.data.alone && !way
        ? ['It had chosen by itself. It will hear what you said.', 'Kendi seçmişti. Cevabını öğrenecek.']
        : !way
          ? ['It was waiting for this. It will hear what you said.', 'Bunu bekliyordu. Cevabını alacak.']
          : way === option
            ? ['It did the same.', 'O da bunu yaptı.']
            : ['It went another way. It will hear about this.', 'O başka yoldan gitti. Bunu öğrenecek.']
    )[i]!;
  }
  return (
    q.kind === 'agent'
      ? ['It will get your answer.', 'Cevabın ona gidecek.']
      : ['It will help the guesses. It is not a permission.', 'Bunu tahminlerine kattı. İzin saymadı.']
  )[i]!;
}
export const Choose = z.object({
  session: z.string().max(60),
  option: z.string().max(8),
  rt_ms: z.number().int().min(0).max(3_600_000).nullable().optional(),
  seal: z.string().max(60),
});
export interface Opened {
  hit: boolean;
  guessed: { id: string; text: string };
  chose: string;
  result: string;
  /** what the guess rested on: a word about them, and the earlier choice that says so */
  because: { line: string; title?: string; chose?: string } | null;
  seal: { id: string; salt: string; payload: SealedPayload; commitment: string };
  next: Shown | null;
  done: Result | null;
}
export async function choose(c: Ctx, u: User, x: z.infer<typeof Choose>, lang: Lang): Promise<Opened> {
  const plan = await planOf(c.db, c, u.id);
  const out = await c.db.as(u.id, async (t): Promise<Opened> => {
    const s = await t.one(sql`select * from game_sessions where id = ${x.session} for update`);
    if (!s) throw new Fail(404, 'no_session');
    const p = s.pending as Pending | null;
    if (!p || p.seal !== x.seal) throw new Fail(409, 'not_waiting', 'This choice was already made.');
    if (!p.order.includes(x.option)) throw new Fail(400, 'no_option');
    const sl = (await t.one(sql`select * from seals where id = ${p.seal}`))!;
    const pay = sl.payload as SealedPayload;
    const hit = pay.guess === x.option;
    const now = c.now();
    const rt = x.rt_ms ?? null;
    const src = { agent: 'game' };
    const tr = lang === 'tr';
    await t.run(sql`update seals set opened_at = ${iso(now)} where id = ${sl.id}`);
    let text = '',
      result = '';
    const choice = {
      type: 'game.choice' as const,
      source: src,
      data: {
        seal_id: sl.id,
        scene: p.id,
        choice: x.option,
        rt_ms: rt,
        position: p.order.indexOf(x.option),
        ...(p.kind === 'scene' ? { version: byId.get(p.id)!.version } : { source: `game.${p.kind}` }),
      },
    };
    await write(t, c, u.id, [
      choice,
      { type: 'prediction.revealed', source: src, data: { seal_id: sl.id, salt: sl.salt, payload: pay } },
    ]);
    if (p.kind === 'scene') {
      const sc = byId.get(p.id)!;
      text = sc.options.find((o) => o.id === pay.guess)!.guess[lang];
      result = sc.options.find((o) => o.id === x.option)!.result[lang];
      if (sc.twist) {
        // the story has been told once; what matters now is whether the one thing made a difference
        const was = await t.one(
          sql`select option from game_choices where user_id = ${u.id} and scene = ${sc.twist.of} order by at desc limit 1`,
        );
        if (was)
          result =
            was.option === x.option
              ? tr
                ? 'Bu seni değiştirmedi.'
                : 'That changed nothing for you.'
              : tr
                ? 'Bir şey değişti, sen de değiştin.'
                : 'One thing changed, and so did you.';
      }
      await t.run(
        sql`insert into game_choices (id, user_id, session_id, i, scene, version, option, position, guess, p, baseline, hit, rt_ms, seal_id, at) values (${newId('cho')}, ${u.id}, ${s.id}, ${s.n}, ${sc.id}, ${sc.version}, ${x.option}, ${p.order.indexOf(x.option)}, ${pay.guess}, ${pay.p}, ${pay.baseline_rule_p}, ${hit}, ${rt}, ${sl.id}, ${iso(now)})`,
      );
    } else {
      // their own hand has the last word, also over what an agent said they had chosen
      const q = (await t.one(
        sql`update questions set status = 'answered', answer = ${x.option}, answered_at = ${iso(now)}, data = data - 'via' where id = ${p.question!} returning *`,
      ))!;
      if (q.kind === 'lent') await asksSettled(t, c, q.id, x.option);
      const v = question(q, lang);
      text = `“${v.options.find((o) => o.id === pay.guess)?.label ?? ''}”`;
      result = afterwards(q, x.option, lang);
    }
    await t.run(
      sql`update game_sessions set pending = null, n = n + 1, hits = hits + ${hit && p.kind !== 'agent' ? 1 : 0} where id = ${s.id}`,
    );
    const next = await deal(t, c, u, { id: s.id, kind: s.kind, lang }, plan.limits.mirror, p);
    const done = next ? null : await finish(t, c, u, s.id, lang);
    return {
      hit,
      guessed: { id: pay.guess, text },
      chose: x.option,
      result,
      because: p.kind === 'agent' ? null : await reason(t, pay.why, lang),
      seal: { id: sl.id, salt: sl.salt, payload: pay, commitment: sl.commitment },
      next,
      done,
    };
  });
  return out;
}
export const SayIn = z.object({ seal: z.string().max(60), text: z.string().max(600) });
/** How they would put it themselves. Empty takes it back. It is kept outside the record, because a record can't forget and they must be able to. */
export const sayIt = (c: Ctx, u: User, x: z.infer<typeof SayIn>): Promise<{ said: string | null }> =>
  c.db.as(u.id, async (t) => {
    const text =
      redactText(x.text)
        .replace(/[\u0000-\u001f\u007f<>]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 400) || null;
    const r = await t.one(
      sql`select id, scene from game_choices where user_id = ${u.id} and seal_id = ${x.seal}`,
    );
    if (!r || !byId.get(r.scene)?.talk) throw new Fail(404, 'no_choice');
    await t.run(sql`update game_choices set said = ${text} where id = ${r.id}`);
    return { said: text };
  });
export interface Result {
  session: string;
  kind: string;
  called: number;
  of: number;
  baseline: number;
  surprises: { title: string; said: string; did: string }[];
  /** who they are by now, once there is enough to go by */ portrait: Portrait | null;
  trail: Way | null;
  /** what became clearer in this sitting, and in how many directions they were known before and after it */ cleared: string[];
  ways: [before: number, after: number];
  streak: number;
  total: number;
  self: typeof SELF | null;
  daily?: { closer: string[] };
  /** the questions it never asked: what should have been asked about, what was fine, and what is asked about already */
  back?: { first: string[]; fine: string[]; guard: { always: string[]; predicted: boolean; budget: number } };
  /** the agent's turn: where it had gone ahead for them, how often it went the way they would have, what it chose by itself, and how many are still open */
  turn?: {
    taken: number;
    same: number;
    alone: number;
    asked: number;
    left: number;
    /** forks of teammates, brought to their echo: how many it had answered, and how many of those the way they would have */
    /** `would`: of those it was sure of, how many it kept to itself because it only kept score */
    lent?: { asked: number; said: number; same: number; would: number };
  };
}
/** The way the point has come, with a name at each end of the sheet, and where this sitting began. */
export interface Way {
  /** the first station that belongs to this sitting */ since: number;
  /** the answer that did the most on the way to each station */ by: (Named | null)[];
  /** and which way it was pushed the most */ to: string[];
  /** what it can be looked at along, two at a time: the names of both ends, and where it stood at each station */ sides: {
    hi: string;
    lo: string;
    m: number[];
  }[];
}
function wayOf(g: Played, before: number, p: Portrait, l: Lang): Way | null {
  const pt = g.est.point;
  const t = trail(
    pt.pushes,
    keysOf(pt),
    p.known.slice(0, 24).map((x) => x.key.slice(0, -1)),
  );
  if (!t || t.sides.length < 2) return null;
  const since = t.stops.findIndex((n) => n > before);
  return {
    since: since < 0 ? t.stops.length : since,
    by: t.by.map((i) => shown(pt, i, l)),
    to: t.to.map((k) => (k ? nameOf(k.slice(0, -1), k.endsWith('+'), l) : '')),
    sides: t.sides.map(({ key, m }) => ({
      hi: nameOf(key, true, l),
      lo: named(key, -1) ? nameOf(key, false, l) : '',
      m: m.map((x) => Math.round(x * 1e3) / 1e3),
    })),
  };
}
async function finish(t: Tx, c: Ctx, u: User, id: string, l: Lang): Promise<Result> {
  await t.run(sql`update game_sessions set finished_at = ${iso(c.now())} where id = ${id}`);
  const r = await resultOf(t, c, u, id, l);
  // who they are is always worked out from the answers, so only the count is kept
  const kept = { called: r.called, of: r.of, baseline: r.baseline, ways: r.ways };
  await t.run(sql`update game_sessions set result = ${json(kept)} where id = ${id}`);
  return r;
}
/** An agent's own question is the person's to answer, not mine to guess: it never counts in the score. */
const askedByAgents = async (t: Tx, session: string): Promise<number> =>
  (await t.one(
    sql`select count(*)::int as n from questions where data->>'session' = ${session} and kind = 'agent' and status = 'answered'`,
  ))!.n;
/** Which kinds of work stand nearest to an offer, by their answers at work. No answer in the game moves one nearer. In a sealed study none is said. */
async function closer(t: Tx, c: Ctx, u: User, l: Lang): Promise<{ closer: string[] }> {
  if (u.settings.pilot) return { closer: [] };
  const near = (await standings(t, c, u))
    .filter((x) => x.next === 'act_and_tell' && !x.ready && x.record.ys.length >= 5)
    .sort((a, b) => a.needs.length - b.needs.length);
  return { closer: near.slice(0, 2).map((x) => phrase(x.type, l)) };
}
export async function resultOf(t: Tx, c: Ctx, u: User, id: string, l: Lang): Promise<Result> {
  const s = await t.one(sql`select * from game_sessions where id = ${id}`);
  if (!s) throw new Fail(404, 'no_session');
  const rows = await t.all(sql`select * from game_choices where session_id = ${id} order by i`);
  const g = await gameOf(t, u.id);
  const called: Called[] = rows
    .map((r) => ({ scene: byId.get(r.scene)!, chose: r.option, guessed: r.guess, p: r.p, hit: r.hit }))
    .filter((x) => x.scene);
  const all = await t.all(
    sql`select id, kind, data, answer from questions where user_id = ${u.id} and kind in ('fork', 'lent') and data->>'session' = ${id} and status = 'answered'`,
  );
  const forks = all.filter((q) => q.kind === 'fork');
  const lent = all.filter((q) => q.kind === 'lent');
  // where they stood before this sitting
  const then = g.choices.filter(
    (x) => !rows.some((r) => r.scene === x.scene && new Date(r.at).getTime() === x.ts),
  );
  const own = estimateFor(then);
  const thenBeside = beside(g).filter((x) => !all.some((q) => q.id === x.scene));
  const before = thenBeside.length ? estimateFor([...then, ...thenBeside].sort((a, b) => a.ts - b.ts)) : own;
  const self = await t.one(sql`select user_id from self_reports where user_id = ${u.id}`);
  const base = rows.filter((r) => {
    const e = byId.get(r.scene)?.expected;
    return e && Object.entries(e).sort((a, b) => b[1] - a[1])[0]![0] === r.option;
  }).length;
  const daily = s.kind === 'daily' ? await closer(t, c, u, l) : null;
  const total = g.choices.length + g.forks.length;
  const p = total + g.read >= ENOUGH ? portrait(g.est, l) : null;
  return {
    session: id,
    kind: s.kind,
    called: s.hits,
    of: s.n - (await askedByAgents(t, id)),
    baseline: base,
    surprises: surprises(called).map((x) => ({
      title: x.scene.title[l],
      said: x.scene.options.find((o) => o.id === x.guessed)!.guess[l],
      did: x.scene.options.find((o) => o.id === x.chose)!.label[l],
    })),
    portrait: p,
    trail: p && wayOf(g, before.point.pushes.length, p, l),
    cleared: p ? cleared(before, g.est, l) : [],
    ways: [directions(before, l).length, p?.ways ?? 0],
    streak: await streak(t, c, u),
    total,
    self: s.kind === 'onboarding' && !self ? SELF : null,
    ...(daily ? { daily } : {}),
    ...(s.kind === 'back' ? { back: await hindsight(t, u, id) } : {}),
    ...(s.kind === 'turn' && all.length
      ? {
          turn: {
            taken: forks.filter((q) => q.data.taken).length,
            same: forks.filter((q) => q.data.taken && q.data.pick === q.answer).length,
            alone: forks.filter((q) => q.data.alone).length,
            asked: forks.length,
            left: (await openForks(t, c, u, FORKS.waiting)).length,
            ...(lent.length
              ? {
                  lent: {
                    asked: lent.length,
                    said: lent.filter((q) => q.data.taken || q.data.would).length,
                    same: lent.filter((q) => (q.data.taken || q.data.would) && q.data.pick === q.answer)
                      .length,
                    would: lent.filter((q) => q.data.would).length,
                  },
                }
              : {}),
          },
        }
      : {}),
  };
}
export interface You {
  portrait: Portrait | null;
  trail: Way | null;
  /** what an agent is told, the way they have left it */ note: Line[];
  counts: { scenes: number; forks: number; days: number; /** out of their own past reviews */ past: number };
  /** what their agents decided for them, and how often it was what they would have done */
  agent: { taken: number; settled: number; same: number; left: number };
  /** what they wrote in their own words, the newest first */ said: {
    seal: string;
    title: string;
    text: string;
  }[];
  /** what their agents asked about their own projects, the newest first */ work: Work[];
}
export interface Work {
  id: string;
  title: string;
  project: string | null;
  by: string | null;
  at: string;
  /** their own answer, once they have given it */ you: string | null;
  /** what the agent had gone on with. Until they have answered, all that is said is that it did not wait. */
  agent: string | null;
  taken: boolean;
  /** nobody knew, so it chose by itself */ alone: boolean;
}
/** Everything the game has made of somebody, for nobody but them. */
export const youOf = (c: Ctx, u: User, l: Lang): Promise<You> =>
  c.db.as(u.id, async (t) => {
    const g = await gameOf(t, u.id);
    const p = g.choices.length + g.forks.length + g.read >= ENOUGH ? portrait(g.est, l) : null;
    const n = (await t.one(
      sql`select count(distinct (at at time zone ${u.tz || 'UTC'})::date)::int as days from game_choices where user_id = ${u.id}`,
    ))!;
    const f = (await t.one(
      sql`select count(*) filter (where (data->>'taken')::boolean)::int as taken, count(*) filter (where (data->>'taken')::boolean and status = 'answered')::int as settled, count(*) filter (where (data->>'taken')::boolean and status = 'answered' and data->>'pick' = answer)::int as same from questions where user_id = ${u.id} and kind = 'fork'`,
    ))!;
    return {
      portrait: p,
      trail: p && wayOf(g, 0, p, l),
      note: p ? (await profileOf(t, u)).lines : [],
      counts: { scenes: g.choices.length, forks: g.forks.length, days: n.days, past: g.read },
      agent: {
        taken: f.taken,
        settled: f.settled,
        same: f.same,
        left: (await openForks(t, c, u, FORKS.waiting)).length,
      },
      said: (
        await t.all(
          sql`select seal_id, scene, said from game_choices where user_id = ${u.id} and said is not null order by at desc limit 40`,
        )
      ).map((r) => ({ seal: r.seal_id, title: byId.get(r.scene)?.title[l] ?? '', text: r.said })),
      work: u.settings.pilot ? [] : await workOf(t, u),
    };
  });
async function workOf(t: Tx, u: User): Promise<Work[]> {
  const rows = await t.all(
    sql`select id, data, answer, status, client, created_at from questions where user_id = ${u.id} and kind = 'fork' and status <> 'dropped' order by created_at desc limit 60`,
  );
  return rows.map((q) => {
    const d = q.data as ForkData;
    const way = (o: string): string => d.options[WAYS.indexOf(o)]?.label ?? '';
    const told = q.status === 'answered';
    return {
      id: q.id,
      title: d.title,
      project: d.project ?? null,
      by: q.client ?? null,
      at: iso(new Date(q.created_at).getTime()),
      you: told ? way(q.answer) : null,
      agent: told && went(d) ? way(went(d)!) : null,
      taken: d.taken,
      alone: !!d.alone,
    };
  });
}
/** Take back what an agent once asked: its words go, and with them whatever was learnt from the answer. */
export const forget = (c: Ctx, u: User, id: string): Promise<{ ok: true }> =>
  c.db.as(u.id, async (t) => {
    // it may be lying in front of them in a sitting they left: that sitting goes on with the next one
    await t.run(
      sql`update game_sessions set pending = null where user_id = ${u.id} and finished_at is null and pending->>'question' = ${id}`,
    );
    // of a question a teammate brought, the letters go as well. That there was one stays counted.
    await t.run(
      sql`update asks set forgotten = true, pick = null, beside = null, answer = null, p = null where question = ${id}`,
    );
    if (
      !(await t.run(
        sql`delete from questions where id = ${id} and user_id = ${u.id} and kind in ('fork', 'lent')`,
      ))
    )
      throw new Fail(404, 'no_question');
    return { ok: true };
  });
async function hindsight(t: Tx, u: User, session: string): Promise<NonNullable<Result['back']>> {
  const rows = await t.all(
    sql`select type, answer from questions where user_id = ${u.id} and data->>'session' = ${session} and status = 'answered' order by answered_at`,
  );
  const of = (yes: boolean): string[] =>
    rows.filter((r) => (r.answer === 'yes') === yes).map((r) => r.type as string);
  return {
    first: of(false),
    fine: of(true),
    guard: { always: [], predicted: false, budget: 0, ...u.settings.guard },
  };
}
/** The day a moment falls on, where the person is. */
function dayOf(u: User): (at: string | number | Date) => string {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: u.tz || 'UTC' });
  return (at) => f.format(new Date(at));
}
export async function streak(t: Tx, c: Ctx, u: User): Promise<number> {
  const day = dayOf(u);
  const days = new Set(
    (
      await t.all(
        sql`select finished_at from game_sessions where user_id = ${u.id} and finished_at is not null`,
      )
    ).map((r) => day(r.finished_at)),
  );
  let n = 0;
  for (let i = days.has(day(c.now())) ? 0 : 1; days.has(day(c.now() - i * 86_400_000)); i++) n++;
  return n;
}
export const SelfIn = z.object({
  q1: z.enum(['ask', 'tell', 'do']).optional(),
  q2: z.number().int().min(1).max(5).optional(),
  q3: z.number().int().min(1).max(5).optional(),
});
export const selfReport = (c: Ctx, u: User, r: SelfReport): Promise<void> =>
  c.db.as(u.id, async (t) => {
    await t.run(
      sql`insert into self_reports (user_id, data, at) values (${u.id}, ${json(r)}, ${iso(c.now())}) on conflict (user_id) do update set data = excluded.data, at = excluded.at`,
    );
    await write(t, c, u.id, [{ type: 'game.self_report', source: { agent: 'game' }, data: { ...r } }]);
  });

/** A share says how many, and nothing about the person. */
export const share = (
  c: Ctx,
  u: User,
  session: string,
): Promise<{ id: string; called: number; of: number }> =>
  c.db.as(u.id, async (t) => {
    const s = await t.one(sql`select n, hits, lang from game_sessions where id = ${session} and n >= 3`);
    if (!s) throw new Fail(404, 'no_session');
    const of = s.n - (await askedByAgents(t, session));
    const have = await t.one(
      sql`select id from shares where user_id = ${u.id} and kind = 'game' and data->>'session' = ${session}`,
    );
    const id = have?.id ?? token('s', 6).slice(2);
    if (!have)
      await t.run(
        sql`insert into shares (id, user_id, kind, data) values (${id}, ${u.id}, 'game', ${json({ session, called: s.hits, of, lang: s.lang })})`,
      );
    return { id, called: s.hits, of };
  });
export async function shared(
  c: Ctx,
  id: string,
): Promise<{ kind: string; called: number; of: number; lang: Lang } | null> {
  if (!/^[0-9a-f]{12}$/.test(id)) return null;
  const r = await c.db.one(sql`update shares set views = views + 1 where id = ${id} returning kind, data`);
  return r ? { kind: r.kind, called: r.data.called, of: r.data.of, lang: r.data.lang } : null;
}

/** A duel: a friend guesses six of your choices. Forenod guessed them too, before you made them. Who knows you better? */
export const duelNew = (c: Ctx, u: User, l: Lang): Promise<{ id: string }> =>
  c.db.as(u.id, async (t) => {
    const rows = await t.all(
      sql`select distinct on (scene) scene, option, guess, hit, at from game_choices where user_id = ${u.id} order by scene, at desc`,
    );
    if (rows.length < 6) throw new Fail(409, 'too_few', 'Play at least six scenes first.');
    const pick = mix(rows).slice(0, 6);
    const id = token('d', 6).slice(2);
    await t.run(
      sql`insert into duels (id, user_id, lang, scenes) values (${id}, ${u.id}, ${l}, ${json(pick.map((r) => ({ scene: r.scene, option: r.option, guess: r.guess, order: mix(byId.get(r.scene)!.options.map((o) => o.id)) })))})`,
    );
    return { id };
  });
export async function duelShow(c: Ctx, id: string, l: Lang, viewer?: string) {
  if (!/^[0-9a-f]{12}$/.test(id)) return null;
  const d = await c.db.one(
    sql`select d.*, u.name from duels d join users u on u.id = d.user_id where d.id = ${id}`,
  );
  if (!d) return null;
  const sc = d.scenes as any[];
  const done = !!d.finished_at;
  return {
    id,
    name: d.name as string | null,
    mine: !!viewer && d.user_id === viewer,
    friend: d.friend_name as string | null,
    done,
    scenes: sc.map((s, i) => ({
      i,
      ...show(byId.get(s.scene)!, l, s.order),
      ...(done ? { chose: s.option, forenod: s.guess, friend: d.friend[i] } : {}),
    })),
    ...(done
      ? {
          score: {
            friend: sc.filter((s, i) => d.friend[i] === s.option).length,
            forenod: sc.filter((s) => s.guess === s.option).length,
            of: sc.length,
          },
        }
      : {}),
  };
}
export async function duelPlay(c: Ctx, id: string, name: string, answers: string[]): Promise<void> {
  const d = await c.db.one(sql`select * from duels where id = ${id}`);
  if (!d) throw new Fail(404, 'no_duel');
  if (d.finished_at) throw new Fail(409, 'done', 'Somebody has already played this one.');
  const sc = d.scenes as any[];
  if (answers.length !== sc.length || !answers.every((a, i) => sc[i].order.includes(a)))
    throw new Fail(400, 'answers');
  await c.db.run(
    sql`update duels set friend = ${json(answers)}, friend_name = ${
      name
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, 24) || null
    }, finished_at = ${iso(c.now())} where id = ${id} and finished_at is null`,
  );
  c.bus.send(d.user_id, { kind: 'duel', id });
}
export const sceneCount = SCENES.length;
