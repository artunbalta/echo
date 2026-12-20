import { tOf } from './share.ts';

/**
 * Does how somebody plays say anything about how they decide at work? Nobody knows. This is how it is asked, in the dark: a second guess is
 * sealed beside the real one, nobody is shown it and nothing is done with it (docs/MODEL.md, “The question in the dark”).
 *
 * People differ at work, and how much of one person's way can be read off another's is written as
 *
 *   k(i, j) = size * (rho * alike(i, j) + (1 - rho) * [i is j])
 *
 * where `alike` comes from play alone: how the points of the two answer the same fixed moments, a signature each. `rho` is the share of what
 * sets people apart at work that play already says. It is found from the data, and it is the answer: near zero, play says nothing about work.
 *
 * A TRAP, AND WHAT KEEPS OUT OF IT. The point of everybody who is real may lie off the invented people it was trained on, all in one direction, and
 * people who work with agents may lie off people in general. Then the two would seem to go together though nothing of anybody in particular
 * was read off anything. So the signatures are measured from their own middle, what all of them share at work is guessed as well, with no play
 * in it, and the guess out of play has to beat that one.
 */
/** Where somebody stands on one scale, with people in general N(0, 1), and how much of it is still open (0 known, 1 nothing known). */
export interface Stand {
  m: number;
  v: number;
}
export interface Sight {
  /** how their point answers the fixed moments */ sig: readonly number[];
  /** how they decide at work, scale by scale */ work: Readonly<Record<string, Stand>>;
}
/** Where a guess about somebody may start before they have answered anything, scale by scale. */
export type Start = Record<string, number>;
export interface Learnt {
  people: number;
  /** the share of what sets people apart at work that play says: the middle of what it could be, and where it lies nine times in ten */ rho: number;
  between: [number, number];
  /** for each of them, learnt from the others alone: what they all share, and that together with what play says */ all: Start[];
  play: Start[];
}
/** What rho may be: from nothing to nearly everything. */
export const RHOS: readonly number[] = [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
/** How far people may lie apart on a scale, where people in general are taken to be N(0, 1): found for each scale, and not taken for given. */
export const SIZES: readonly number[] = [0.1, 0.3, 0.7, 1.4, 2.8];
/** Nothing is known of somebody's place on a scale: what was measured there counts for nothing. */
const OPEN = 0.98;

/** The inverse of a positive matrix, and the logarithm of its determinant. Null when it is not one. */
function invert(A: Float64Array, n: number): { inv: Float64Array; log: number } | null {
  const L = A.slice();
  let log = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = L[i * n + j]!;
      for (let k = 0; k < j; k++) s -= L[i * n + k]! * L[j * n + k]!;
      if (i === j) {
        if (!(s > 1e-12)) return null;
        L[i * n + i] = Math.sqrt(s);
        log += Math.log(s);
      } else L[i * n + j] = s / L[j * n + j]!;
    }
  const M = new Float64Array(n * n);
  for (let c = 0; c < n; c++)
    for (let i = c; i < n; i++) {
      let s = +(i === c);
      for (let k = c; k < i; k++) s -= L[i * n + k]! * M[k * n + c]!;
      M[i * n + c] = s / L[i * n + i]!;
    }
  const inv = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = 0;
      for (let k = i; k < n; k++) s += M[k * n + i]! * M[k * n + j]!;
      inv[i * n + j] = inv[j * n + i] = s;
    }
  return { inv, log };
}

/** How alike people's play is, measured from the middle of these very people: one on the diagonal, on average. */
export function alikeness(sigs: readonly (readonly number[])[]): Float64Array {
  const n = sigs.length,
    d = sigs[0]?.length ?? 0;
  const mid = Array.from({ length: d }, (_, j) => sigs.reduce((a, s) => a + s[j]!, 0) / n);
  const x = sigs.map((s) => s.map((v, j) => v - mid[j]!));
  const K = new Float64Array(n * n);
  let size = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      const s = x[i]!.reduce((a, v, k) => a + v * x[j]![k]!, 0);
      K[i * n + j] = K[j * n + i] = s;
      if (i === j) size += s / n;
    }
  if (size > 1e-12) for (let i = 0; i < K.length; i++) K[i]! /= size;
  return K;
}

/** What one scale says, for every share and every size: how likely it all is, and of each person what the others would have said, and how likely that made what they did say. */
export interface Scale {
  key: string;
  ll: number[][];
  at: Float64Array[][];
  own: Float64Array[][];
}
/** One scale at a time, since each takes a while. `K` is `alikeness`. Leaving one out is exact: it is y - [C^-1 y] / [C^-1] on the diagonal. */
export function scaleOf(people: readonly Sight[], K: Float64Array, key: string): Scale {
  const n = people.length;
  const y = new Float64Array(n),
    noise = new Float64Array(n);
  people.forEach((p, i) => {
    const w = p.work[key];
    const known = w && w.v < OPEN ? 1 - w.v : 0;
    // the place is a shrunken one: taken back to what was measured, and how well
    y[i] = known ? w!.m / known : 0;
    noise[i] = known ? w!.v / known : 1e6;
  });
  const out: Scale = { key, ll: [], at: [], own: [] };
  for (const rho of RHOS) {
    const ll: number[] = [],
      at: Float64Array[] = [],
      own: Float64Array[] = [];
    for (const size of SIZES) {
      const C = new Float64Array(n * n);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          C[i * n + j] = 1 + size * rho * K[i * n + j]! + (i === j ? size * (1 - rho) + noise[i]! : 0);
      const g = invert(C, n);
      const m = new Float64Array(n),
        l = new Float64Array(n);
      let fit = g ? g.log : Infinity;
      if (g)
        for (let i = 0; i < n; i++) {
          let a = 0;
          for (let j = 0; j < n; j++) a += g.inv[i * n + j]! * y[j]!;
          const d = g.inv[i * n + i]!;
          fit += a * y[i]!;
          m[i] = y[i]! - a / d;
          l[i] = (Math.log(d) - (a * a) / d) / 2;
        }
      ll.push(-fit / 2);
      at.push(m);
      own.push(l);
    }
    out.ll.push(ll);
    out.at.push(at);
    out.own.push(own);
  }
  return out;
}
/** log of the sum of what these are logs of, and the share of each in it. */
function weigh(l: readonly number[]): { log: number; share: number[] } {
  const top = Math.max(...l);
  if (top === -Infinity) return { log: top, share: l.map(() => 1 / l.length) };
  const w = l.map((x) => Math.exp(x - top));
  const sum = w.reduce((a, b) => a + b, 0);
  return { log: top + Math.log(sum), share: w.map((x) => x / sum) };
}
/**
 * All scales together: one share of play in all of them, and a size of its own for each. What is said of somebody is learnt from the others and from
 * nobody else: which share and which size are likely is weighed anew for each of them, without what they said themselves.
 */
export function together(n: number, scales: readonly Scale[]): Learnt {
  const whole = weigh(RHOS.map((_, r) => scales.reduce((a, s) => a + weigh(s.ll[r]!).log, 0))).share;
  const end = (q: number): number => {
    let s = 0;
    for (let r = 0; r < whole.length; r++) if ((s += whole[r]!) >= q) return RHOS[r]!;
    return RHOS.at(-1)!;
  };
  const all: Start[] = [],
    play: Start[] = [];
  for (let i = 0; i < n; i++) {
    const rest = scales.map((s) => s.ll.map((l, r) => weigh(l.map((x, z) => x - s.own[r]![z]![i]!))));
    const share = weigh(RHOS.map((_, r) => rest.reduce((a, k) => a + k[r]!.log, 0))).share;
    const said = (k: number, r: number): number =>
      rest[k]![r]!.share.reduce((a, w, z) => a + w * scales[k]!.at[r]![z]![i]!, 0);
    all.push(Object.fromEntries(scales.map((s, k) => [s.key, said(k, 0)])));
    play.push(
      Object.fromEntries(scales.map((s, k) => [s.key, share.reduce((a, w, r) => a + w * said(k, r), 0)])),
    );
  }
  return {
    people: n,
    rho: whole.reduce((a, s, r) => a + s * RHOS[r]!, 0),
    between: [end(0.05), end(0.95)],
    all,
    play,
  };
}
/** Fewer than three people say nothing about a fourth. */
const FEW = 3;
/** What play says about work, from everybody there is, and where a guess about each of them would start. */
export function learn(people: readonly Sight[], keys: readonly string[]): Learnt {
  const n = people.length;
  if (n < FEW)
    return {
      people: n,
      rho: 0,
      between: [0, 0],
      all: people.map(() => ({})),
      play: people.map(() => ({})),
    };
  const K = alikeness(people.map((p) => p.sig));
  return together(
    n,
    keys.map((k) => scaleOf(people, K, k)),
  );
}

/** Fewer people than this and nothing is said, and somebody with fewer settled guesses than this is not counted yet. */
export const ENOUGH = { people: 10, each: 5 } as const;
/** One in twenty: the normal distribution's point with five in a hundred above it. */
const ONE_SIDED = 1.644854;
export interface Gain {
  /** how much less surprised, nats a choice: the middle of everybody's own */ by: number;
  /** nineteen times in twenty it is more than this */ low: number;
  people: number;
}
/** One number a person, however many choices they brought: somebody who decides a lot is still one person. */
export function gainOf(each: readonly (readonly number[])[]): Gain | null {
  const own = each.filter((g) => g.length >= ENOUGH.each).map((g) => g.reduce((a, b) => a + b, 0) / g.length);
  const n = own.length;
  if (n < 2) return null;
  const by = own.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(own.reduce((a, b) => a + (b - by) ** 2, 0) / (n - 1));
  return { by, low: by - (tOf(n - 1, ONE_SIDED) * sd) / Math.sqrt(n), people: n };
}
/** Play is said to help only where the guess out of it beats both others: what is done today, and what they all share with no play in it. */
export const shown = (now: Gain | null, all: Gain | null): boolean =>
  !!now && !!all && Math.min(now.people, all.people) >= ENOUGH.people && now.low > 0 && all.low > 0;
