import { clamp, rng } from './math.ts';

export interface Scored {
  y: 0 | 1;
  p: number;
  b: number;
  type: string;
  ts: number;
}
export const bitsLost = (p: number, y: 0 | 1): number => -Math.log2(clamp(y ? p : 1 - p, 1e-6, 1));
const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const right = (p: number, y: 0 | 1): boolean => (p >= 0.5 ? 1 : 0) === y;

export type Interval = [low: number, high: number];
export interface Metrics {
  n: number;
  accuracy: number;
  baseline: number;
  logLoss: number;
  baselineLogLoss: number;
  brier: number;
  baselineBrier: number;
  calibration: number;
  lift: number;
  ci: Interval | null;
  bins: { p: number; rate: number; n: number }[];
}
/** The range each number could have had, had other stretches of the same weeks been seen. */
export interface Spread {
  accuracy: Interval;
  logLoss: Interval;
  brier: Interval;
  calibration: Interval;
  lift: Interval;
}

const STRETCH = 4 * 3_600_000;
const MIN_N = 10;
const MIN_STRETCHES = 5;
const BINS = 10;
const bin = (p: number): number => Math.min(BINS - 1, Math.floor(p * BINS));

/** What a stretch of work adds to every sum: n, right, bits, squares, gain, and for each bin what was said and what happened. */
const WIDTH = 5 + 2 * BINS;
function sums(xs: Scored[]): Float64Array[] {
  const by = new Map<number, Float64Array>();
  for (const x of xs) {
    const k = Math.floor(x.ts / STRETCH);
    let s = by.get(k);
    if (!s) by.set(k, (s = new Float64Array(WIDTH)));
    s[0]! += 1;
    s[1]! += +right(x.p, x.y);
    s[2]! += bitsLost(x.p, x.y);
    s[3]! += (x.p - x.y) ** 2;
    s[4]! += bitsLost(x.b, x.y) - bitsLost(x.p, x.y);
    s[5 + 2 * bin(x.p)]! += x.p;
    s[6 + 2 * bin(x.p)]! += x.y;
  }
  return [...by.values()];
}

/**
 * 95% bootstrap intervals. Questions asked within the same few hours depend on each other, so whole stretches of four hours are drawn
 * and not single questions: drawing questions one by one makes a number look surer than it is. Too few stretches give no interval at all.
 */
export function spread(xs: Scored[], draws = 1000): Spread | null {
  if (xs.length < MIN_N) return null;
  const parts = sums(xs);
  if (parts.length < MIN_STRETCHES) return null;
  const next = rng(xs.length * 7919 + 17);
  const got: number[][] = [[], [], [], [], []];
  const t = new Float64Array(WIDTH);
  for (let d = 0; d < draws; d++) {
    t.fill(0);
    for (let i = 0; i < parts.length; i++) {
      const s = parts[(next() * parts.length) | 0]!;
      for (let k = 0; k < WIDTH; k++) t[k]! += s[k]!;
    }
    const n = t[0]!;
    let off = 0;
    for (let b = 0; b < BINS; b++) off += Math.abs(t[5 + 2 * b]! - t[6 + 2 * b]!);
    got[0]!.push(t[1]! / n);
    got[1]!.push(t[2]! / n);
    got[2]!.push(t[3]! / n);
    got[3]!.push(off / n);
    got[4]!.push(t[4]! / n);
  }
  const [accuracy, logLoss, brier, calibration, lift] = got.map((v): Interval => {
    v.sort((a, b) => a - b);
    return [v[Math.floor(draws * 0.025)]!, v[Math.ceil(draws * 0.975) - 1]!];
  });
  return { accuracy: accuracy!, logLoss: logLoss!, brier: brier!, calibration: calibration!, lift: lift! };
}

/** Person lift = baseline log loss minus Forenod log loss, per decision, in bits (spec 9.4). */
export function metrics(xs: Scored[], draws = 1000): Metrics {
  const n = xs.length;
  const bins = Array.from({ length: BINS }, () => ({ p: 0, y: 0, n: 0 }));
  for (const x of xs) {
    const b = bins[bin(x.p)]!;
    b.p += x.p;
    b.y += x.y;
    b.n++;
  }
  return {
    n,
    accuracy: avg(xs.map((x) => +right(x.p, x.y))),
    baseline: avg(xs.map((x) => +right(x.b, x.y))),
    logLoss: avg(xs.map((x) => bitsLost(x.p, x.y))),
    baselineLogLoss: avg(xs.map((x) => bitsLost(x.b, x.y))),
    brier: avg(xs.map((x) => (x.p - x.y) ** 2)),
    baselineBrier: avg(xs.map((x) => (x.b - x.y) ** 2)),
    calibration: n ? bins.reduce((a, b) => a + (b.n ? Math.abs(b.p - b.y) : 0), 0) / n : 0,
    lift: avg(xs.map((x) => bitsLost(x.b, x.y) - bitsLost(x.p, x.y))),
    ci: spread(xs, draws)?.lift ?? null,
    bins: bins.filter((b) => b.n).map((b) => ({ p: b.p / b.n, rate: b.y / b.n, n: b.n })),
  };
}
