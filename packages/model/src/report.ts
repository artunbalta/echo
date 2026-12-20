import { actionType, type Features } from '@forenod/taxonomy';
import { metrics, right, spread, type Metrics, type Scored, type Spread } from './metrics.ts';
import { priorMean, type Traits } from './predict.ts';

export interface Decision {
  id: string;
  ts: number;
  type: string;
  y: 0 | 1 | null;
  outcome: string;
  p: number | null;
  b: number;
  sealedBy: 'server' | 'local' | null;
  f: Partial<Features>;
  shape?: string;
  rt?: number | null;
  auto?: boolean;
  agent?: string;
  lm?: number | null;
}
export interface Row {
  type: string;
  n: number;
  approved: number;
  right: number;
  baseline: number;
  scored: number;
}
/** Every measure for one kind of action, with the range it could have had. */
export interface Kind extends Metrics {
  type: string;
  spread: Spread | null;
}
export interface Report {
  from: number;
  to: number;
  decisions: number;
  /** answered questions whose guess was sealed first: on our server, or on the person's own computer while it was offline */
  sealed: number;
  server: number;
  local: number;
  right: number;
  baseline: number;
  rows: Row[];
  kinds: Kind[];
  misses: Miss[];
  /** the guesses that were 85 to 97% sure of a yes: how sure on average, and how often the yes came */
  calibration: { said: number; did: number; n: number } | null;
  game: Agreement | null;
  /** the language model that sees only the situation, on the questions where it answered in time */
  llm: { n: number; right: number; forenod: number; situation: number } | null;
  saved: number;
  rollbacks: number;
  metrics: Metrics;
  /** the same for everything together */
  spread: Spread | null;
  change: number | null;
  before: { decisions: number; n: number; accuracy: number } | null;
  fatigue: { early: number; late: number; nLate: number } | null;
}
export interface Miss {
  id: string;
  ts: number;
  type: string;
  said: 'yes' | 'no';
  streak: number;
  novel: boolean;
  tod?: string;
  weekday?: string;
}
export interface Agreement {
  n: number;
  game: number;
  population: number;
}

/**
 * The guesses that were sealed before their answer. A published figure counts only the ones our server timed. In the person's own report
 * the ones locked on their computer count too (`own`): they know it was offline, and nobody else can.
 */
export const scored = (ds: Decision[], own = false): Scored[] =>
  ds
    .filter(
      (d) =>
        d.y !== null &&
        d.p !== null &&
        !d.auto &&
        (d.sealedBy === 'server' || (own && d.sealedBy === 'local')),
    )
    .map((d) => ({ y: d.y!, p: d.p!, b: d.b, type: d.type, ts: d.ts }));

/** How well the game alone would have called the real decisions, next to knowing nothing about the person (spec 9.5). */
export function gameAgreement(ds: Decision[], traits?: Traits): Agreement | null {
  const r = ds.filter((d) => d.y !== null && !d.auto);
  if (!traits || r.length < 20) return null;
  return {
    n: r.length,
    game: r.filter((d) => right(priorMean(d.type, traits), d.y!)).length / r.length,
    population: r.filter((d) => right(actionType(d.type).base, d.y!)).length / r.length,
  };
}
/** The game may shorten the wait only once it has beaten the population on real decisions. */
export function gamePassed(ds: Decision[], traits: Traits | undefined, k: number): boolean {
  const r = ds.filter((d) => d.y !== null && !d.auto);
  if (!traits || r.length < 30 || k < 10) return false;
  const loss = (f: (t: string) => number) =>
    r.reduce((a, d) => a - Math.log(d.y ? f(d.type) : 1 - f(d.type)), 0);
  return loss((t) => priorMean(t, traits)) < loss((t) => actionType(t).base);
}

export function weekly(
  all: Decision[],
  from: number,
  to: number,
  o: { traits?: Traits; rollbacks?: number } = {},
): Report {
  const ds = all.filter((d) => d.ts >= from && d.ts < to);
  const real = ds.filter((d) => d.y !== null && !d.auto);
  const guessed = real.filter((d) => d.p !== null && d.sealedBy !== null);
  const sc = scored(ds, true);

  const rows = new Map<string, Row>();
  for (const d of real) {
    const r = rows.get(d.type) ?? { type: d.type, n: 0, approved: 0, right: 0, baseline: 0, scored: 0 };
    rows.set(d.type, r);
    r.n++;
    r.approved += d.y!;
    if (d.p === null || d.sealedBy === null) continue;
    r.scored++;
    r.right += +right(d.p, d.y!);
    r.baseline += +right(d.b, d.y!);
  }
  const ordered = [...rows.values()].sort((a, b) => b.n - a.n);
  const kinds = ordered
    .filter((r) => r.scored >= 10)
    .map((r): Kind => {
      const xs = sc.filter((s) => s.type === r.type);
      return { type: r.type, ...metrics(xs, 1), spread: spread(xs) };
    });

  const misses = guessed
    .filter((d) => !right(d.p!, d.y!))
    .sort((a, b) => Math.abs(b.p! - b.y!) - Math.abs(a.p! - a.y!))
    .slice(0, 5)
    .map((d): Miss => ({
      id: d.id,
      ts: d.ts,
      type: d.type,
      said: d.y ? 'yes' : 'no',
      streak: d.f.prompt_streak ?? 0,
      novel: d.f.novelty === 'first_in_repo',
      tod: d.f.tod,
      weekday: d.f.weekday,
    }));

  const sure = sc.filter((s) => s.p >= 0.85 && s.p < 0.97);
  const earlier = all.filter((d) => d.ts >= from - (to - from) && d.ts < from);
  const was = scored(earlier, true);
  const m = metrics(sc);
  const late = real.filter((d) => (d.f.prompt_streak ?? 0) >= 4);
  const early = real.filter((d) => (d.f.prompt_streak ?? 0) < 4);
  const rate = (x: Decision[]) => x.reduce((a, d) => a + d.y!, 0) / x.length;
  const both = guessed.filter((d) => d.lm !== null && d.lm !== undefined);

  return {
    from,
    to,
    decisions: real.length,
    sealed: sc.length,
    server: guessed.filter((d) => d.sealedBy === 'server').length,
    local: guessed.filter((d) => d.sealedBy === 'local').length,
    right: sc.filter((s) => right(s.p, s.y)).length,
    baseline: sc.filter((s) => right(s.b, s.y)).length,
    rows: ordered,
    kinds,
    misses,
    calibration:
      sure.length >= 10
        ? {
            said: sure.reduce((a, s) => a + s.p, 0) / sure.length,
            did: sure.reduce((a, s) => a + s.y, 0) / sure.length,
            n: sure.length,
          }
        : null,
    game: gameAgreement(
      all.filter((d) => d.ts < to),
      o.traits,
    ),
    llm: both.length
      ? {
          n: both.length,
          right: both.filter((d) => right(d.lm!, d.y!)).length,
          forenod: both.filter((d) => right(d.p!, d.y!)).length,
          situation: both.filter((d) => right(d.b, d.y!)).length,
        }
      : null,
    saved: ds.filter((d) => d.auto).length,
    rollbacks: o.rollbacks ?? 0,
    metrics: m,
    spread: spread(sc),
    change: was.length >= 10 && sc.length >= 10 ? m.accuracy - metrics(was, 1).accuracy : null,
    before:
      was.length >= 10
        ? {
            decisions: earlier.filter((d) => d.y !== null && !d.auto).length,
            n: was.length,
            accuracy: metrics(was, 1).accuracy,
          }
        : null,
    fatigue:
      late.length >= 10 && early.length >= 10
        ? { early: 1 - rate(early), late: 1 - rate(late), nLate: late.length }
        : null,
  };
}
