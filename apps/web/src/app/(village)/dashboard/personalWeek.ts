/**
 * W1. A plan is the unit. Predict completion by the original deadline under
 * the initial choice, including later changes of mind. No features come from
 * the outcome, the person's guess, a role play, titles or diary text.
 */
import type { Profile } from './memory';
import type { Branch, Decision, Draft, Window } from './decision';

export const VERSION = 'weekly-1' as const;
export const DAY = 86400000;
export const MIN_HISTORY = 5;
export type Context = {
  need: number;
  free: number;
  span: number;
  travel: boolean;
  // Absent on pre-W1 records. We do not rebuild old calendars from today's.
  longest?: number;
};
export type SavedExperts = { p: number; calendar: number; adaptive: number };
export type Moment = { expert?: SavedExperts; x: Context; created: number; observed: number; finished: boolean };
export type Prediction = {
  p: number;
  adaptive: number;
  low: number;
  high: number;
  calendar: number;
  base: number;
  rate: number;
  similar: number;
  finished: number;
};
export type Pair = {
  version: typeof VERSION;
  personalWeight: number;
  tested: number;
  count: number;
  days: number;
  weight: number;
  paths: [Prediction, Prediction];
  delta: { mean: number; low: number; high: number };
};
export type Conditions = [Context, Context];
export function conditions(d: Draft, results: { available: number; slots: Window[] }[], at: number): Conditions {
  return ([0, 1] as const).map((i) => {
    const r = results[i];
    return {
      need: d.need,
      free: r.available,
      travel: d.trip && i === 0,
      span: Math.floor((d.due - at) / 60000),
      longest: Math.min(
        r.available,
        r.slots.reduce((m, w) => Math.max(m, Math.floor((w.end - w.start) / 60000)), 0),
      ),
    };
  }) as Conditions;
}
function contextOf(d: Decision, pick: Branch): Context {
  return (
    d.contexts?.[pick] ?? {
      need: d.draft.need,
      free: d.available[pick],
      travel: d.draft.trip && pick === 0,
      span: Math.floor((d.draft.due - d.created) / 60000),
    }
  );
}
const sane = (x: Context) =>
  x.need > 0 && x.free >= 0 && x.span > 0 && [x.need, x.free, x.span, x.longest ?? 0].every(Number.isFinite);
export function observations(p: Profile, at: number, except?: string): Moment[] {
  return p.items
    .flatMap((n) => {
      const d = n.decision,
        a = d?.outcome;
      if (
        n.id === except ||
        n.kind !== 'events' ||
        n.state === 'olmadi' ||
        !d ||
        !a ||
        typeof a.finished !== 'boolean' ||
        !(d.created < d.draft.due && d.draft.due <= d.review && d.review <= a.at && a.at < at)
      )
        return [];
      const x = contextOf(d, d.pick);
      return sane(x) ? [{ x, expert: d.experts, created: d.created, observed: a.at, finished: a.finished }] : [];
    })
    .sort((a, b) => a.created - b.created);
}

const clip = (x: number, limit = 1) => Math.max(-limit, Math.min(limit, x));
const sigmoid = (s: number) => 1 / (1 + Math.exp(-s));
const dot = (x: number[], b: number[]) => x.reduce((s, v, i) => s + v * b[i], 0);
// A transparent, fixed capacity rule. All constants are design priors, not
// population estimates. The personal prior is centred at zero correction.
const offset = (x: Context) => 0.25 + 1.35 * clip(Math.log2((x.free + 30) / (x.need + 30)), 2);
const features = (x: Context) => [
  1,
  Number(x.travel),
  clip(Math.log2(x.need / 240) / 2),
  clip(Math.log2(x.span / 2880) / 3),
  x.longest === undefined ? 0 : 1 - Math.min(1, x.longest / Math.min(180, x.need)),
];
const sd = [1.15, 1.0, 0.8, 0.7, 0.8];
const vector = () => sd.map(() => 0);
const prior = () => sd.map((s, i) => sd.map((_, j) => (i === j ? 1 / (s * s) : 0)));
function chol(matrix: number[][]) {
  const a = matrix.map((row) => row.slice());
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j <= i; j++) {
      let v = a[i][j];
      for (let k = 0; k < j; k++) v -= a[i][k] * a[j][k];
      a[i][j] = i === j ? Math.sqrt(v) : v / a[j][j];
    }
  }
  return a;
}
function solve(L: number[][], rhs: number[], transpose: boolean) {
  const b = rhs.slice();
  for (let k = 0; k < b.length; k++) {
    const i = transpose ? b.length - 1 - k : k;
    for (let j = 0; j < k; j++) {
      const z = transpose ? b.length - 1 - j : j;
      b[i] -= (transpose ? L[z][i] : L[i][z]) * b[z];
    }
    b[i] /= L[i][i];
  }
  return b;
}
export function fitWeek(history: Moment[], at: number) {
  const rows = history.filter((r) => r.created < r.observed && r.observed < at && sane(r.x));
  const days = new Map<number, number>();
  for (const r of rows) {
    const day = Math.floor(r.created / DAY);
    days.set(day, 1 + (days.get(day) ?? 0));
  }
  // Secondary comparison, never a change to the pre-specified W1 forecast.
  // Score only archived predictions; refitting a past prediction leaks its target.
  const tested = rows.filter(
    (r) => r.expert && [r.expert.p, r.expert.calendar].every((x) => Number.isFinite(x) && x >= 0 && x <= 1),
  );
  const evidence = tested.reduce((s, r) => {
    const log = (p: number) => Math.log(Math.max(1e-8, r.finished ? p : 1 - p));
    const weight = Math.pow(0.5, (at - r.created) / (90 * DAY)) / days.get(Math.floor(r.created / DAY))!;
    return s + weight * (log(r.expert!.p) - log(r.expert!.calendar));
  }, 0);
  const personalWeight = sigmoid(evidence);
  const data = rows.map((r) => ({
    z: features(r.x),
    intercept: offset(r.x),
    y: Number(r.finished),
    travel: r.x.travel,
    weight: Math.pow(0.5, (at - r.created) / (90 * DAY)) / days.get(Math.floor(r.created / DAY))!,
  }));
  const weight = data.reduce((s, r) => s + r.weight, 0);
  // Equal weight per day before forgetting. Beta(1,1) frequency comparator.
  const rate = (1 + data.reduce((s, r) => s + r.weight * r.y, 0)) / (2 + weight);
  let b = vector(),
    L = chol(prior());
  for (let iter = 0; iter < 18; iter++) {
    const H = prior(),
      g = b.map((v, i) => -v * H[i][i]);
    for (const r of data) {
      const p = sigmoid(r.intercept + dot(r.z, b));
      for (let i = 0; i < b.length; i++) {
        g[i] += r.weight * (r.y - p) * r.z[i];
        for (let j = 0; j < b.length; j++) H[i][j] += r.weight * p * (1 - p) * r.z[i] * r.z[j];
      }
    }
    L = chol(H);
    const step = solve(L, solve(L, g, false), true);
    const max = Math.max(...step.map(Math.abs));
    if (max < 1e-7) break;
    b = b.map((v, i) => v + step[i] / Math.max(1, max / 1.5));
  }
  return {
    b,
    L,
    rate,
    weight,
    personalWeight,
    tested: tested.length,
    days: days.size,
    count: rows.length,
    support: ([false, true] as const).map((travel) => {
      const within = data.filter((r) => r.travel === travel);
      return { similar: within.length, finished: within.filter((r) => r.y === 1).length };
    }),
  };
}
export type FittedWeek = ReturnType<typeof fitWeek>;

// Reproducible antithetic Gaussian draws only for integration. Study assignment
// uses an independent draw from the browser at the time the plan is saved.
function normals() {
  let seed = 92037;
  const u = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
  return Array.from({ length: 256 }, () => vector().map(() => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())));
}
const normal = normals();
function range(values: number[]) {
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  // Sorting in place would pair quantiles instead of the same latent draw.
  values = values.slice().sort((a, b) => a - b);
  return { mean, low: values[Math.floor(values.length * 0.05)], high: values[Math.ceil(values.length * 0.95) - 1] };
}
/** Hold the person and latent parameter draw fixed across both futures.
 * The bands concern uncertainty over the conditional probability. They are
 * neither uncertainty about a causal effect nor a guarantee of coverage. */
export function compare(f: FittedWeek, pair: Conditions): Pair {
  const run = pair.map((x) => {
    const z = features(x),
      centre = offset(x) + dot(z, f.b);
    const loading = solve(f.L, z, false);
    const samples = normal.flatMap((u) => {
      const v = dot(loading, u);
      return [sigmoid(centre + v), sigmoid(centre - v)];
    });
    const calendar = sigmoid(offset(x));
    const base = (calendar + f.rate) / 2;
    const { mean, low, high } = range(samples);
    return {
      samples,
      prediction: {
        p: mean,
        adaptive: mean * f.personalWeight + calendar * (1 - f.personalWeight),
        low,
        high,
        calendar,
        base,
        rate: f.rate,
        ...f.support[Number(x.travel)],
      },
    };
  });
  const delta = range(run[0].samples.map((v, i) => v - run[1].samples[i]));
  return {
    version: VERSION,
    personalWeight: f.personalWeight,
    tested: f.tested,
    count: f.count,
    days: f.days,
    weight: f.weight,
    paths: [run[0].prediction, run[1].prediction],
    delta,
  };
}
export function challenge(p: Profile, x: Conditions, at: number, except?: string) {
  return compare(fitWeek(observations(p, at, except), at), x);
}

/** Deterministic sensitivity frontier independent of subjective probabilities.
 * Apply the SAME lost time and workload shock to both paths. */
export function stress(pair: Conditions, lost: number, extraPercent: number) {
  if (!Number.isFinite(lost) || lost < 0 || !Number.isFinite(extraPercent) || extraPercent < 0) throw Error('invalid shock');
  return pair.map((x) => {
    const need = Math.ceil((x.need * (100 + extraPercent)) / 100),
      free = Math.max(0, x.free - lost);
    return { need, free, gap: Math.max(0, need - free), margin: Math.max(0, free - need), fits: free >= need };
  });
}
