import { join, raw, sql, type Frag, type Tx } from '@forenod/db';
import {
  gameAgreement,
  metrics,
  right,
  scored,
  weekly,
  type Need,
  type Report,
  type Scored,
} from '@forenod/model';
import type { ChainedEvent } from '@forenod/record';
import { actionType, isNever, label, ruleTable } from '@forenod/taxonomy';
import type { Ctx } from './env.ts';
import { decisionsOf, knownOf } from './person.ts';
import { planOf } from './plans.ts';
import { isPaused, nameIn, standings, withRepos } from './agent.ts';
import { openForks, unasked } from './game.ts';
import { FORKS } from './decide.ts';
import { readBack } from './record.ts';
import type { User } from './account.ts';

const DAY = 86_400_000;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Somebody who hides the numbers, or is in a sealed pilot, is told how many guesses there were and never how they went. */
export const hidden = (u: User): boolean => !!(u.settings.pilot || u.settings.hide_p);

/** The date on the person's own wall, and the moment their day began. */
export function wall(now: number, tz: string): { day: string; weekday: number; midnight: number } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const p = Object.fromEntries(f.formatToParts(new Date(now)).map((x) => [x.type, x.value])) as Record<
    string,
    string
  >;
  const since =
    Number(p.hour) * 3_600_000 + Number(p.minute) * 60_000 + Number(p.second) * 1000 + (now % 1000);
  return {
    day: `${p.year}-${p.month}-${p.day}`,
    weekday: WEEKDAYS.indexOf(p.weekday!),
    midnight: now - since,
  };
}
/** Midnight at the start of the week that holds this moment, in the person's own time. */
export function weekOf(now: number, tz: string): { from: number; to: number; id: string } {
  const w = wall(now, tz);
  const from = w.midnight - w.weekday * DAY;
  return {
    from,
    to: from + 7 * DAY,
    id: new Date(Date.parse(`${w.day}T00:00:00Z`) - w.weekday * DAY).toISOString().slice(0, 10),
  };
}

/** What Forenod allowed, by kind. Kept means the person said so, or had a day to say otherwise and did not. */
export interface Allowed {
  type: string;
  n: number;
  kept: number;
  back: number;
  quiet: number;
}
export interface Close {
  type: string;
  agent: string;
  next: string;
  ready: boolean;
  offer: string | null;
  needs: Need[];
  n: number;
  yes: number;
}
export interface News {
  what: 'given' | 'quiet' | 'ended' | 'back';
  type: string;
  agent: string;
  at: string;
}
export interface WeekReport {
  week: string;
  from: string;
  to: string;
  first: boolean;
  full: boolean;
  /** the numbers are hidden: what is left in the report is counts */
  blind: boolean;
  report: Report;
  /** questions that got no sealed guess, by reason */
  skipped: { month: number; tools: number; other: number };
  /** guesses of the language model that came after the person had answered: they do not count */
  late: number;
  ran: { type: string; n: number }[];
  allowed: Allowed[];
  close: Close[];
  news: News[];
  weeks: string[];
}

/** The report without anything that says how well the person is being guessed. */
const counted = (r: Report): Report => ({
  ...r,
  right: 0,
  baseline: 0,
  rows: r.rows.map((x) => ({ ...x, right: 0, baseline: 0, scored: 0 })),
  kinds: [],
  misses: [],
  calibration: null,
  game: null,
  llm: null,
  metrics: metrics([], 1),
  spread: null,
  change: null,
  before: null,
  fatigue: null,
});
/** The free plan's part of it: the headline. */
const headline = (r: Report): Report => ({
  ...r,
  rows: [],
  kinds: [],
  misses: [],
  calibration: null,
  game: null,
  spread: null,
  fatigue: null,
});

/** How many good answers away an offer is, roughly, so that the nearest can be named. */
const WEIGHT: Record<Need['kind'], number> = {
  decisions: 1,
  approvals: 1,
  sealed: 1,
  sure: 1,
  days: 3,
  accuracy: 12,
  shadow_days: 2,
  shadow_n: 0.5,
};
function closest(st: Awaited<ReturnType<typeof standings>>, u: User): Close[] {
  return st
    .filter((s) => s.next && s.next !== 'ask' && !u.settings.never_offer?.includes(s.type))
    .map((s) => ({
      s,
      n: s.record.ys.length,
      yes: s.record.ys.filter(Boolean).length,
      far: Math.max(0, ...s.needs.map((x) => x.left * WEIGHT[x.kind])),
    }))
    .filter((x) => x.far <= 24 && (x.s.next === 'act_quietly' || (x.n >= 5 && x.yes / x.n >= 0.8)))
    .sort((a, b) => a.far - b.far || b.n - a.n)
    .slice(0, 3)
    .map(({ s, n, yes }) => ({
      type: s.type,
      agent: s.agent,
      next: s.next!,
      ready: s.ready,
      offer: s.offer?.id ?? null,
      needs: s.needs,
      n,
      yes,
    }));
}

/** The week's report. The free plan gets the headline; the rest of it is Pro. */
export async function weekReport(c: Ctx, u: User, week?: string): Promise<WeekReport> {
  const plan = await planOf(c.db, c, u.id);
  const blind = hidden(u);
  return c.db.as(u.id, async (t) => {
    const now = c.now();
    const ds = await decisionsOf(t, u.id);
    const kn = await knownOf(t, u.id);
    // an agent that asks nothing leaves no decisions: its first day is then the day of the first thing it did
    const began =
      ds[0]?.ts ?? (await t.one(sql`select min(at) as a from ran_items where user_id = ${u.id}`))?.a;
    const first = began ? new Date(began).getTime() : now;
    const asked = week && /^\d{4}-\d\d-\d\d$/.test(week) ? week : null;
    const w = weekOf(asked ? Date.parse(`${asked}T12:00:00Z`) : now, u.tz);
    const young = now - first < 8 * DAY && !asked; // in the very first days, the report is simply everything so far
    const from = young ? first - 1000 : w.from;
    const to = young ? now + 1000 : w.to;
    const inside = sql`at >= ${new Date(from)} and at < ${new Date(to)}`;
    const within = (v: Date | string | null): boolean =>
      !!v && new Date(v).getTime() >= from && new Date(v).getTime() < to;

    const rollbacks = (await t.one(
      sql`select count(*)::int as n from rollbacks where user_id = ${u.id} and not rehearsal and ${inside}`,
    ))!.n as number;
    const ran = await t.all<{ type: string; n: number }>(
      sql`select type, sum(n)::int as n from ran where user_id = ${u.id} and day >= ${new Date(from).toISOString().slice(0, 10)} and day <= ${new Date(to).toISOString().slice(0, 10)} group by type order by n desc`,
    );
    const allowed = await t.all<Allowed>(sql`
      select type, count(*)::int as n, count(*) filter (where quiet)::int as quiet,
        count(*) filter (where feedback in ('wrong', 'reverted'))::int as back,
        count(*) filter (where feedback = 'kept' or (feedback is null and at < ${new Date(now - DAY)}))::int as kept
      from decisions where user_id = ${u.id} and auto and not rehearsal and ${inside} group by type order by n desc, type`);

    const unsealed = (await t.one(
      sql`select count(*)::int as n from decisions where user_id = ${u.id} and seal_id is null and not auto and not rehearsal and ${inside}`,
    ))!.n as number;
    const reasons = await t.all<{ model: boolean; why: string; n: number }>(
      sql`select coalesce(source->>'agent', '') = 'baseline' as model, data->>'why' as why, count(*)::int as n from events where user_id = ${u.id} and type = 'prediction.skipped' and ${inside} group by 1, 2`,
    );
    const said = (why: string, model = false): number =>
      reasons.find((r) => r.why === why && r.model === model)?.n ?? 0;
    const month = said('month'),
      tools = said('tools');

    const news: News[] = [];
    for (const g of await t.all(
      sql`select type, agent, status, created_at, quiet_at, ended_at from grants where user_id = ${u.id} and not rehearsal`,
    )) {
      const add = (what: News['what'], at: Date | string | null): void => {
        if (within(at)) news.push({ what, type: g.type, agent: g.agent, at: new Date(at!).toISOString() });
      };
      add('given', g.created_at);
      add('quiet', g.quiet_at);
      add(g.status === 'rolled_back' ? 'back' : 'ended', g.ended_at);
    }
    news.sort((a, b) => a.at.localeCompare(b.at));

    const weeks: string[] = [];
    for (let x = weekOf(first, u.tz).from; x <= now && weeks.length < 60; x += 7 * DAY)
      weeks.push(weekOf(x + DAY, u.tz).id);
    const r = weekly(ds, from, to, { traits: kn.choices >= 6 ? kn.person : undefined, rollbacks });
    const full = plan.limits.fullReport || young;
    return {
      week: w.id,
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
      first: young,
      full,
      blind,
      report: blind ? counted(full ? r : headline(r)) : full ? r : headline(r),
      skipped: { month, tools, other: Math.max(0, unsealed - month - tools) },
      late: blind ? 0 : said('too_late', true),
      ran,
      allowed,
      close: blind ? [] : closest(await standings(t, c, u), u),
      news,
      weeks: weeks.reverse(),
    };
  });
}

/** For each day of the person's own calendar: how many sealed guesses were answered, how many were right, and how many the situation alone would have called. */
function byDay(sc: Scored[], tz: string): { day: string; n: number; right: number; baseline: number }[] {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const out = new Map<string, { day: string; n: number; right: number; baseline: number }>();
  for (const x of sc) {
    const day = f.format(x.ts);
    const r = out.get(day) ?? { day, n: 0, right: 0, baseline: 0 };
    r.n++;
    r.right += +right(x.p, x.y);
    r.baseline += +right(x.b, x.y);
    out.set(day, r);
  }
  return [...out.values()].slice(-60);
}
/** The command and the project's name, where the person has chosen to send them. */
function noted(note: string | null): { text: string | null; project: string | null } {
  if (!note) return { text: null, project: null };
  try {
    const v = JSON.parse(note) as { text?: string; repo?: string };
    return { text: v.text ?? null, project: v.repo ?? null };
  } catch {
    return { text: null, project: null };
  }
}

/** Everything the home screen and the map need, in one go. */
export async function overview(c: Ctx, u: User) {
  const plan = await planOf(c.db, c, u.id);
  const blind = hidden(u);
  return c.db.as(u.id, async (t) => {
    const now = c.now();
    const midnight = wall(now, u.tz).midnight;
    const st = await standings(t, c, u);
    const reh = await standings(t, c, u, true);
    const ds = await decisionsOf(t, u.id);
    const kn = await knownOf(t, u.id);
    const first = ds[0]?.ts ?? null;
    const devices = await t.all(
      sql`select id, name, os, agents, cli_version, seen_at, created_at from devices where user_id = ${u.id} and revoked_at is null order by seen_at desc nulls last`,
    );
    const offers = blind
      ? []
      : await withRepos(
          t,
          u.id,
          await t.all(
            sql`select * from offers where user_id = ${u.id} and status = 'open' order by rehearsal, created_at`,
          ),
        );
    const recent = await t.all(sql`
      select d.id, d.at, d.agent, d.type, d.shape, d.status, d.outcome, d.p, d.guess, d.y, d.rt_ms, d.auto, d.quiet, d.feedback, d.seal_id, d.sealed_by, d.rehearsal, d.asked_by, d.note, s.commitment
      from decisions d left join seals s on s.id = d.seal_id where d.user_id = ${u.id} order by d.at desc limit 60`);
    const ran = await t.all(
      sql`select type, sum(n)::int as n, max(day)::text as last from ran where user_id = ${u.id} and day >= ${new Date(now - 30 * DAY).toISOString().slice(0, 10)} group by type order by n desc`,
    );
    // what an agent in auto mode turned down by itself, without asking anybody
    const refused = (await t.one(
      sql`select coalesce(sum(v.value::int), 0)::int as n from events e, jsonb_each_text(e.data->'refused') v where e.user_id = ${u.id} and e.type = 'agent.context' and e.at >= ${new Date(now - 30 * DAY)}`,
    ))!.n as number;
    const rollbacks = await t.all(
      sql`select type, at, why from rollbacks where user_id = ${u.id} and not rehearsal order by at desc limit 10`,
    );
    const back = (await t.one(
      sql`select count(*)::int as n, count(*) filter (where at >= ${new Date(midnight)})::int as today from rollbacks where user_id = ${u.id} and not rehearsal`,
    ))!;

    const sc = blind ? [] : scored(ds, true);
    const m = metrics(sc, sc.length ? 1000 : 1);
    const called = (xs: Scored[]): number => xs.filter((s) => right(s.p, s.y)).length;
    const real = ds.filter((d) => d.y !== null && !d.auto);
    const autos = ds.filter((d) => d.auto);
    const guesses = ds.filter((d) => d.seal && !d.auto);
    // the practice folder of the last day, which counts nowhere else
    const tried = await t.all(
      sql`select type, agent, auto, p, baseline, y from decisions where user_id = ${u.id} and rehearsal and at >= ${new Date(now - DAY)} order by at`,
    );
    const answered = tried.filter((d) => !d.auto && d.y !== null);
    const practice = tried.length
      ? {
          asked: answered.length,
          of: blind ? 0 : answered.filter((d) => d.p !== null).length,
          right: blind ? 0 : answered.filter((d) => d.p !== null && right(d.p, d.y)).length,
          nodded: tried.filter((d) => d.auto).length,
        }
      : null;
    const today = {
      decisions: real.filter((d) => d.ts >= midnight).length,
      sealed: guesses.filter((d) => d.ts >= midnight).length,
      of: sc.filter((s) => s.ts >= midnight).length,
      right: called(sc.filter((s) => s.ts >= midnight)),
      nodded: autos.filter((d) => d.ts >= midnight).length,
      back: back.today as number,
    };

    // beside each kind: how often the situation alone would have been right, on the same last thirty guesses
    const base = new Map<string, boolean[]>();
    if (!blind)
      for (const d of real)
        if (d.p !== null && d.sealedBy) {
          const k = `${d.agent}|${d.type}`;
          base.set(k, [...(base.get(k) ?? []), right(d.b, d.y!)]);
        }
    // a permission for chosen projects is shown by their names, when the person lets Forenod keep names
    const chosen = st.flatMap((x) => (Array.isArray(x.grant?.scope) ? (x.grant.scope as string[]) : []));
    const projects = new Map(
      (chosen.length
        ? await t.all(
            sql`select repo, max(note) as note from decisions where user_id = ${u.id} and repo = any(${chosen}) group by repo`,
          )
        : []
      ).map((r) => [r.repo as string, nameIn(r.note)]),
    );
    const strip = (x: (typeof st)[number]) => {
      const hits = blind ? [] : x.record.hits.slice(-30);
      return {
        type: x.type,
        agent: x.agent,
        // while a sealed pilot runs nothing is answered for the person, so what they handed over rests
        level: x.grant
          ? x.grant.status === 'active' && !u.settings.pilot
            ? x.grant.level
            : 'paused'
          : 'ask',
        grant: x.grant
          ? {
              id: x.grant.id,
              since: x.grant.created_at,
              only: Array.isArray(x.grant.scope)
                ? (x.grant.scope as string[]).map((r) => projects.get(r) ?? null)
                : null,
              status: x.grant.status,
              expires: x.grant.expires_at,
            }
          : null,
        native: x.native,
        offer: x.offer && !blind ? { id: x.offer.id, level: x.offer.level } : null,
        muted: !!u.settings.never_offer?.includes(x.type),
        n: x.record.ys.length,
        yes: x.record.ys.filter(Boolean).length,
        hits: hits.filter(Boolean).length,
        of: hits.length,
        base: (base.get(`${x.agent}|${x.type}`) ?? []).slice(-30).filter(Boolean).length,
        // what an offer still needs says how well somebody is being guessed, so in a sealed pilot it stays here
        needs: blind ? [] : x.needs,
        next: blind ? null : x.next,
        ready: !blind && x.ready,
        auto: autos.filter((d) => d.type === x.type && d.agent === x.agent && d.ts >= now - 7 * DAY).length,
      };
    };
    const inPractice = (x: (typeof st)[number]) => {
      const mine = tried.filter((d) => d.type === x.type && d.agent === x.agent);
      const guessed = blind ? [] : mine.filter((d) => !d.auto && d.y !== null && d.p !== null);
      return {
        ...strip(x),
        base: guessed.slice(-30).filter((d) => right(d.baseline, d.y)).length,
        auto: mine.filter((d) => d.auto).length,
      };
    };
    return {
      plan,
      hold: c.env.hold,
      blind,
      now: new Date(now).toISOString(),
      firstAt: first ? new Date(first).toISOString() : null,
      day: first ? Math.floor((now - first) / DAY) + 1 : 0,
      today,
      decisions: real.length,
      sealed: guesses.length,
      sealedToday: today.sealed,
      autoToday: today.nodded,
      autoWeek: autos.filter((d) => d.ts >= now - 7 * DAY).length,
      nodded: autos.length,
      back: back.n as number,
      accuracy: {
        right: called(sc),
        baseline: sc.filter((s) => right(s.b, s.y)).length,
        n: sc.length,
        lift: m.lift,
        ci: m.ci,
      },
      game: blind ? null : gameAgreement(ds, kn.choices >= 6 ? kn.person : undefined),
      gameChoices: kn.choices,
      traits: kn.choices >= 6 ? kn.est.traits : null,
      paused: isPaused(u.settings, now) ? u.settings.paused : null,
      devices,
      offers,
      standings: st.map(strip),
      practice: practice && { ...practice, rows: reh.map(inPractice) },
      recent: recent.map(({ note, ...d }) => ({
        ...d,
        ...noted(note),
        p: blind || d.status === 'open' ? null : d.p,
        guess: blind || d.status === 'open' ? null : d.guess,
      })) as any[],
      ran: ran.map((r) => ({ ...r, never: isNever(r.type), label: label(r.type) })) as any[],
      refused,
      /** how many kinds of work it did without asking that can be gone over now */ unasked: (
        await unasked(t, c, u)
      ).length,
      forks: await waitingForks(t, c, u),
      rollbacks,
      days: byDay(sc, u.tz),
      guard: u.settings.guard ?? { always: [], predicted: false, budget: 0 },
    };
  });
}
export type Overview = Awaited<ReturnType<typeof overview>>;
/** Choices in their own projects they have not said a word about yet. Which way the agent went is not told here: it would colour the answer. */
async function waitingForks(
  t: Tx,
  c: Ctx,
  u: User,
): Promise<{
  took: number;
  alone: number;
  waits: number;
  titles: string[];
  /** brought to their lent echo by a teammate's agent */ lent: { n: number; titles: string[] };
}> {
  const all = await openForks(t, c, u, FORKS.waiting);
  const open = all.filter((q) => q.kind === 'fork'),
    lent = all.filter((q) => q.kind === 'lent');
  const took = open.filter((q) => q.data.taken).length,
    alone = open.filter((q) => q.data.alone).length;
  const titles = (qs: any[]): string[] => qs.slice(0, 3).map((q) => q.data.title as string);
  return {
    took,
    alone,
    waits: open.length - took - alone,
    titles: titles(open),
    lent: { n: lent.length, titles: titles(lent) },
  };
}

/** What can be opened behind any one decision: what was seen, what was guessed and why. */
export async function decisionDetail(c: Ctx, u: User, id: string) {
  const blind = hidden(u);
  return c.db.as(u.id, async (t: Tx) => {
    const d = await t.one(
      sql`select d.*, s.commitment, s.salt, s.payload, s.created_at as sealed_at, s.opened_at from decisions d left join seals s on s.id = d.seal_id where d.id = ${id}`,
    );
    if (!d) return null;
    const open = d.status !== 'open' && !blind;
    const n = await t.one(sql`select n, ts, hash from events where id = ${id}`);
    return {
      id: d.id,
      at: d.at,
      agent: d.agent,
      type: d.type,
      types: d.types,
      shape: d.shape,
      ...noted(d.note),
      features: d.features,
      outcome: d.outcome,
      status: d.status,
      y: d.y,
      rt_ms: d.rt_ms,
      auto: d.auto,
      quiet: d.quiet,
      feedback: d.feedback,
      rehearsal: d.rehearsal,
      asked_by: d.asked_by,
      sealed_by: d.sealed_by,
      seal_id: d.seal_id,
      commitment: d.commitment,
      sealed_at: d.sealed_at,
      opened_at: d.opened_at,
      blind,
      p: open ? d.p : null,
      guess: open ? d.guess : null,
      baseline: open ? d.baseline : null,
      llm: open ? d.llm_p : null,
      salt: open ? d.salt : null,
      payload: open ? d.payload : null,
      line: n ? { n: n.n, ts: n.ts, hash: n.hash } : null,
    };
  });
}

/** What the record can be searched by. */
export interface Filter {
  kinds?: string[];
  types?: string[];
  agent?: string;
  outcome?: string;
}
export const OUTCOMES_ASKED = ['yes', 'no', 'stopped', 'missed', 'nodded', 'back'] as const;
const OUTCOME: Record<(typeof OUTCOMES_ASKED)[number], { work: Frag; apps: Frag }> = {
  yes: { work: sql`y = 1`, apps: sql`y = 1` },
  no: { work: sql`y = 0`, apps: sql`y = 0` },
  stopped: {
    work: sql`outcome in ('interrupted', 'modified')`,
    apps: sql`outcome in ('interrupted', 'modified')`,
  },
  missed: {
    work: sql`y is not null and guess is not null and not auto and (guess = 'approve') <> (y = 1)`,
    apps: sql`y is not null and (p >= 0.5) <> (y = 1)`,
  },
  nodded: { work: sql`auto`, apps: sql`false` },
  back: { work: sql`auto and feedback in ('wrong', 'reverted')`, apps: sql`false` },
};
type Line = ChainedEvent & {
  n: number;
  /** a seal behind something Forenod allowed: the computer locked it and opened it, and nobody answered it */ auto?: true;
};
const requestOf = (e: ChainedEvent): string | undefined => {
  const d = e.data as { request?: string; payload?: { request?: string } };
  return e.type === 'prediction.sealed'
    ? d.request
    : e.type === 'prediction.revealed'
      ? d.payload?.request
      : undefined;
};
async function withAuto(t: Tx, lines: Line[]): Promise<Line[]> {
  const ids = [...new Set(lines.map(requestOf).filter((x): x is string => !!x))];
  if (!ids.length) return lines;
  const auto = new Set(
    (await t.all(sql`select id from decisions where id = any(${ids}) and auto`)).map((d) => d.id as string),
  );
  return auto.size ? lines.map((e) => (auto.has(requestOf(e) ?? '') ? { ...e, auto: true } : e)) : lines;
}
/** The record from the newest line back. A filter finds the questions first, and then every line that belongs to one of them. */
export async function timeline(
  c: Ctx,
  u: User,
  before: number,
  limit: number,
  f: Filter = {},
): Promise<Line[]> {
  const blind = hidden(u);
  const asked = OUTCOMES_ASKED.find((o) => o === f.outcome);
  const lines = await c.db.as(u.id, async (t): Promise<Line[]> => {
    if (!f.types?.length && !f.agent && !asked)
      return withAuto(t, await readBack(t, u.id, before, limit, f.kinds));
    if (blind && asked === 'missed') return []; // which guesses were wrong is exactly what a sealed pilot must not say
    const types = f.types ?? [];
    const both = (apps: boolean): Frag =>
      join(
        [
          sql`user_id = ${u.id}`,
          ...(types.length
            ? [apps ? sql`type = any(${types})` : sql`(type = any(${types}) or types ?| ${types})`]
            : []),
          ...(f.agent ? [apps ? sql`${f.agent} = 'mcp'` : sql`agent = ${f.agent}`] : []),
          ...(asked ? [apps ? OUTCOME[asked].apps : OUTCOME[asked].work] : []),
        ],
        ' and ',
      );
    const own = join(
      [
        ...(types.length ? [sql`e.data->>'action_type' = any(${types})`] : []),
        ...(f.agent ? [sql`(e.source->>'agent' = ${f.agent} or e.data->>'agent' = ${f.agent})`] : []),
      ],
      ' and ',
    );
    const rows = await t.all(sql`
      with d as materialized (select id from decisions where ${both(false)} union all select id from mcp_checks where ${both(true)})
      select e.n, e.id, e.type, e.ts, e.source, e.data, e.prev, e.hash from events e
      where e.user_id = ${u.id} and e.n < ${before} and (${!f.kinds?.length} or e.type = any(${f.kinds ?? []}))
        and (e.id in (select id from d) or e.data->>'request' in (select id from d) or e.data->>'check' in (select id from d) or e.data->'payload'->>'request' in (select id from d) ${asked ? raw('') : sql`or (${own})`})
      order by e.n desc limit ${limit}`);
    return withAuto(
      t,
      rows.map((r) => ({
        id: r.id,
        user: u.id,
        type: r.type,
        ts: r.ts,
        source: r.source,
        data: r.data,
        prev: r.prev,
        hash: r.hash,
        n: r.n,
      })),
    );
  });
  // the envelope has opened for the record; the person in the pilot reads it when the pilot is over
  return blind
    ? lines.map((e) =>
        e.type === 'prediction.revealed' ? { ...e, data: { seal_id: e.data.seal_id, hidden: true } } : e,
      )
    : lines;
}
/** Which agents and which kinds of action there are to choose from. */
export const facets = (c: Ctx, u: User): Promise<{ agents: string[]; types: string[] }> =>
  c.db.as(u.id, async (t) => {
    const rows = await t.all(
      sql`select agent, type, count(*)::int as n from decisions where user_id = ${u.id} and not rehearsal group by 1, 2 union all select 'mcp', type, count(*)::int from mcp_checks where user_id = ${u.id} group by 2`,
    );
    const sum = (k: 'agent' | 'type'): string[] => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(r[k], (m.get(r[k]) ?? 0) + r.n);
      return [...m].sort((a, b) => b[1] - a[1]).map(([x]) => x);
    };
    return { agents: sum('agent'), types: sum('type') };
  });

/** One message as a computer sent it. */
export interface Sent {
  at: string;
  to: '/v1/predict' | '/v1/events';
  type: string;
  sent: Record<string, unknown>;
}
const WIRE = ['agent.request', 'agent.outcome', 'agent.ran', 'agent.context', 'guard.asked', 'auto.feedback'];
const put = (o: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
/** The last messages from this person's computers, put back the way they went over the wire from what was kept of them. Whatever our server added is left out. */
export const wire = (c: Ctx, u: User, limit = 10): Promise<Sent[]> =>
  c.db.as(u.id, async (t) => {
    const rows = await t.all(sql`
      select e.n, e.id, e.type, e.ts, e.source, e.data, d.note, d.auto, d.quiet, d.p, d.baseline, d.sealed_by, d.seal_id, s.commitment, case when d.auto then s.salt end as open_salt, case when d.auto then s.payload end as open_payload,
        q.id as own_seal, q.salt, q.payload,
        (select a.data->'grants' from events a where a.user_id = e.user_id and a.type = 'auto.allowed' and a.n between e.n and e.n + 3 and a.data->>'request' = e.id limit 1) as grants
      from events e left join decisions d on d.id = e.id and e.type = 'agent.request' left join seals s on s.id = d.seal_id
        left join seals q on q.id = e.data->>'seal_id' and q.sealed_by = 'local' and e.type = 'agent.outcome'
      where e.user_id = ${u.id} and e.type = any(${WIRE}) and e.source->>'device' is not null order by e.n desc limit ${limit}`);
    return rows.map((r): Sent => {
      const from = put({
        agent: r.source.agent,
        agent_version: r.source.agent_version,
        session: r.source.session,
      });
      const head = put({ id: r.id, at: r.data.at, ...from });
      if (r.type !== 'agent.request') {
        const { at: _at, seal_id: _s, action_type, rehearsal: _r, ...data } = r.data;
        const own = r.type === 'agent.ran' || r.type === 'guard.asked';
        if (r.own_seal && r.salt) data.seal = { id: r.own_seal, salt: r.salt, payload: r.payload };
        return {
          at: r.ts,
          to: '/v1/events',
          type: r.type,
          sent: { events: [{ ...head, type: r.type, data: own ? { action_type, ...data } : data }] },
        };
      }
      const { text, project } = noted(r.note);
      const ask = {
        ...head,
        ...put({ rehearsal: r.data.rehearsal, asked_by: r.data.asked_by }),
        request: {
          type: r.data.action_type,
          types: r.data.types ?? [r.data.action_type],
          ...put({ never: r.data.never, shape: r.data.shape }),
          features: r.data.features,
          ...put({ text, repo_name: project }),
        },
      };
      const more = put({
        auto: r.auto
          ? { grants: r.grants ?? [], p: r.p, baseline: r.baseline, ...(r.quiet ? { quiet: true } : {}) }
          : undefined,
        seal: r.sealed_by === 'local' ? { id: r.seal_id, commitment: r.commitment } : undefined,
        open: r.open_salt ? { salt: r.open_salt, payload: r.open_payload } : undefined,
      });
      if (!Object.keys(more).length) return { at: r.ts, to: '/v1/predict', type: r.type, sent: ask };
      return {
        at: r.ts,
        to: '/v1/events',
        type: r.type,
        sent: { events: [{ ...head, type: r.type, data: { ask, ...more } }] },
      };
    });
  });

/** The public numbers: added up over everyone who agreed, never one person. */
export const table = (): {
  type: string;
  en: string;
  tr: string;
  base: number;
  never: string | null;
  grantable: string;
}[] =>
  Object.entries(ruleTable()).map(([type, base]) => {
    const a = actionType(type);
    return { type, en: a.en, tr: a.tr, base, never: a.never ?? null, grantable: a.grantable };
  });
