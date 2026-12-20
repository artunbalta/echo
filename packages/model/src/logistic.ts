import { type Features } from '@forenod/taxonomy';
import { clamp, logit, sigmoid } from './math.ts';
import { priorMean, type Traits } from './predict.ts';
/**
 * v1, the challenger: logit P(yes) = logit B(x) + theta_type + w . situation, fitted to one person by maximum a posteriori.
 * It only ever runs beside v0 and is sealed with it, so the two can be compared before anything is handed over.
 */
export const CHALLENGER = 'v1.0';
const F = [
  'novel',
  'routine',
  'hard',
  'easy',
  'streak',
  'evening',
  'night',
  'big',
  'late',
  'helper',
] as const;
const vec = (f: Partial<Features>): number[] => [
  +(f.novelty === 'first_in_repo'),
  +(f.novelty === 'routine'),
  +(f.reversibility === 'hard' || f.reversibility === 'irreversible'),
  +(f.reversibility === 'easy'),
  Math.min(8, f.prompt_streak ?? 0) / 4,
  +(f.tod === 'evening'),
  +(f.tod === 'night'),
  +(f.size === 'l' || f.size === 'xl'),
  +((f.session_min ?? 0) > 90),
  +!!f.helper,
];
export interface Fit {
  types: string[];
  w: number[];
  traits?: Traits;
}
export function fit(rows: { type: string; y: 0 | 1; f: Partial<Features> }[], traits?: Traits): Fit {
  const types = [...new Set(rows.map((r) => r.type))].slice(0, 60);
  const d = types.length + F.length;
  const w = new Array(d).fill(0);
  const prec = [...types.map(() => 1 / 0.8), ...F.map(() => 1 / 0.25)];
  const X = rows.slice(-1500).map((r) => ({
    t: types.indexOf(r.type),
    x: vec(r.f),
    y: r.y,
    o: logit(clamp(priorMean(r.type, traits), 0.02, 0.98)),
  }));
  const eta = (r: (typeof X)[number], at: number[]): number => {
    let e = r.o + (r.t >= 0 ? at[r.t]! : 0);
    r.x.forEach((v, j) => {
      if (v) e += v * at[types.length + j]!;
    });
    return e;
  };
  // The log of one plus e to the x, without overflow; then the penalised loss, which every step has to lower.
  const soft = (x: number): number => (x > 30 ? x : Math.log1p(Math.exp(x)));
  const loss = (at: number[]): number =>
    X.reduce((a, r) => {
      const e = eta(r, at);
      return a + soft(e) - r.y * e;
    }, 0) + at.reduce((a, v, i) => a + 0.5 * prec[i]! * v * v, 0);
  let now = loss(w);
  for (let it = 0; it < 25; it++) {
    const g = w.map((v, i) => -prec[i]! * v);
    const H = Array.from({ length: d }, (_, i) => {
      const r = new Float64Array(d);
      r[i] = prec[i]!;
      return r;
    });
    for (const r of X) {
      const idx: [number, number][] = [];
      if (r.t >= 0) idx.push([r.t, 1]);
      r.x.forEach((v, j) => {
        if (v) idx.push([types.length + j, v]);
      });
      const p = sigmoid(eta(r, w));
      const s = Math.max(1e-6, p * (1 - p));
      for (const [i, v] of idx) {
        g[i]! += (r.y - p) * v;
        for (const [j, u] of idx) H[i]![j]! += s * v * u;
      }
    }
    const step = solve(H, g);
    let size = 1,
      next = w,
      then = now;
    for (; size > 1e-4; size /= 2) {
      next = w.map((v, i) => v + size * step[i]!);
      then = loss(next);
      if (then <= now) break;
    }
    if (then > now) break;
    const gain = now - then;
    w.splice(0, d, ...next);
    now = then;
    if (gain < 1e-9) break;
  }
  return { types, w, traits };
}
export function ask(fitted: Fit, types: string[], f: Partial<Features>): number {
  const x = vec(f);
  return (
    Math.round(
      Math.min(
        ...types.map((t) => {
          const i = fitted.types.indexOf(t);
          let e = logit(clamp(priorMean(t, fitted.traits), 0.02, 0.98)) + (i >= 0 ? fitted.w[i]! : 0);
          x.forEach((v, j) => (e += v * fitted.w[fitted.types.length + j]!));
          return clamp(sigmoid(e), 0.01, 0.99);
        }),
      ) * 1e4,
    ) / 1e4
  );
}
function solve(A: Float64Array[], b: number[]): number[] {
  const n = b.length;
  const L = A.map((r) => Float64Array.from(r));
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = L[i]![j]!;
      for (let k = 0; k < j; k++) s -= L[i]![k]! * L[j]![k]!;
      L[i]![j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j]![j]!;
    }
  const y = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let s = b[i]!;
    for (let k = 0; k < i; k++) s -= L[i]![k]! * y[k];
    y[i] = s / L[i]![i]!;
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let k = i + 1; k < n; k++) s -= L[k]![i]! * x[k];
    x[i] = s / L[i]![i]!;
  }
  return x;
}
