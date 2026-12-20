import { PARAMS, rng, type Param } from '@forenod/model';
import { directionOf } from './reasons.ts';
import type { Item, Situation } from './types.ts';

/**
 * A person as a point in a space without a last dimension.
 *
 * A way on is a bundle of reasons, and every reason is a direction of its own: the fifteen plain scales, the book of reasons,
 * and any words somebody's agent brings along that nobody has used before. How much a reason weighs is not one number: it
 * changes smoothly with the situation (a Gaussian kernel over situations, which is what makes the space endless), so the same
 * person may put somebody else first when there is time and the job first when there is none.
 *
 * Everybody starts where people in general stand. A choice pushes the point towards what was picked and away from what was
 * left, the harder the less expected it was. The point itself is never written down: it is the sum of those pushes, and
 * everything asked of it needs only products between them. So nothing is cut off, and each guess can name the choices it rests on.
 *
 * In the books this is a Gaussian process over choices with a softmax likelihood and a Laplace approximation (docs/MODEL.md).
 */
export const K = {
  /** what a reason weighs everywhere */ general: 0.3,
  /** what it weighs in situations like this one */ here: 0.3,
  /** what nobody has named: the question itself, and questions told in the same words */ words: 0.15,
  /** the same story once more */ story: 0.25,
  /** how much of a person may change, and over how many days */ drift: 0.3,
  days: 120,
} as const;

/** Sorted, so that two of them can be laid side by side. */
interface Vec {
  ix: Int32Array;
  v: Float64Array;
}
interface Q {
  ids: string[];
  base: number[];
  dir: Vec[];
  raw: [string, number][][];
  tok: Vec[];
  at: number[];
  story: string | undefined;
}
const index = new Map<string, number>();
const num = (k: string): number => {
  let i = index.get(k);
  if (i === undefined) index.set(k, (i = index.size));
  return i;
};
const vecOf = (m: Map<string, number>): Vec => {
  const e = [...m]
    .filter(([, v]) => v)
    .map(([k, v]) => [num(k), v] as const)
    .sort((a, b) => a[0] - b[0]);
  return { ix: Int32Array.from(e, (x) => x[0]), v: Float64Array.from(e, (x) => x[1]) };
};
function dot(a: Vec, b: Vec): number {
  let i = 0,
    j = 0,
    s = 0;
  while (i < a.ix.length && j < b.ix.length) {
    const d = a.ix[i]! - b.ix[j]!;
    if (!d) s += a.v[i++]! * b.v[j++]!;
    else if (d < 0) i++;
    else j++;
  }
  return s;
}
const step = (list: readonly string[], x: string | undefined, by: number): number =>
  x === undefined ? (by * (list.length - 1)) / 2 : by * list.indexOf(x);
const yes = (x: boolean | undefined, by: number): number => (x === undefined ? by / 2 : +x * by);
/** A situation as a place: near to one another when the same things are true of them. What is not known sits in the middle. */
export function place(s: Partial<Situation> = {}): number[] {
  return [
    s.cost_bearer === undefined ? 0.3 : +(s.cost_bearer !== 'other') * 0.8,
    s.cost_bearer === undefined ? 0.3 : +(s.cost_bearer !== 'self') * 0.8,
    step(['trivial', 'easy', 'hard', 'irreversible'], s.reversibility, 0.5),
    step(['none', 'low', 'medium', 'high'], s.time_pressure, 0.45),
    yes(s.observed, 0.9),
    step(['low', 'medium', 'high'], s.stakes, 0.55),
    yes(s.more_info_possible, 0.3),
    yes(s.can_ask, 0.3),
    s.place === 'work' ? 0.7 : 0,
    s.who === 'friend' ? 0.7 : 0,
    s.who === 'boss' ? 0.7 : 0,
  ];
}
const near = (a: number[], b: number[]): number => {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += (a[i]! - b[i]!) ** 2;
  return Math.exp(-d / 2);
};
const STOP = new Set(
  'the and you your are its it’s you’re they their them with for that this have has had not but from into out one two there here what when who would could should will just very than then over some every been was were can all any our his her she him'.split(
    ' ',
  ),
);
export const tokens = (s: string): string[] =>
  (s.toLocaleLowerCase('en').match(/[\p{L}’]{3,}/gu) ?? [])
    .filter((w) => !STOP.has(w))
    .map((w) => w.replace(/’.*$/, '').slice(0, 6));
const bag = (s: string, share: number): Map<string, number> => {
  const m = new Map<string, number>();
  for (const w of tokens(s)) m.set(`w:${w}`, 1);
  const n = Math.sqrt(m.size || 1);
  for (const k of m.keys()) m.set(k, share / n);
  return m;
};
const made = new WeakMap<Item, Q>();
/** Every way on as a direction, measured from what people in general do here: that is what a choice can push towards. */
function q(s: Item): Q {
  let o = made.get(s);
  if (o) return o;
  const split = s.calibration?.split ?? s.expected;
  const raw = s.options.map((x) => [...Object.entries(x.evidence), ...Object.entries(x.reasons ?? {})]) as [
    string,
    number,
  ][][];
  o = {
    ids: s.options.map((x) => x.id),
    base: s.options.map((x) => Math.log(split[x.id]!)),
    raw,
    dir: raw.map((r) => {
      const m = new Map<string, number>();
      for (const [k, w] of r) for (const [d, x] of directionOf(k)) m.set(d, (m.get(d) ?? 0) + w * x);
      return vecOf(m);
    }),
    tok: s.options.map((x) => {
      const m = bag(`${s.words ?? ''} ${x.words ?? ''}`, 0.6);
      for (const [k, v] of bag(x.words ?? '', 0.5)) m.set(`o${k}`, v);
      m.set(`q:${s.id}:${x.id}`, 0.6);
      return vecOf(m);
    }),
    at: place(s.situation),
    story: s.story,
  };
  made.set(s, o);
  return o;
}
const DAY = 86_400_000;
const ago = (a: number, b: number): number =>
  1 - K.drift + K.drift * Math.exp(-Math.abs(a - b) / DAY / K.days);
/** How alike two questions are, answer by answer: the product of their directions in the endless space. */
function cross(a: Q, b: Q, same: number): number[][] {
  const g = K.general + K.here * near(a.at, b.at);
  const story = a.story !== undefined && a.story === b.story ? K.story : 0;
  return a.ids.map((x, i) =>
    b.ids.map(
      (y, j) =>
        same * (g * dot(a.dir[i]!, b.dir[j]!) + K.words * dot(a.tok[i]!, b.tok[j]!) + +(x === y) * story),
    ),
  );
}

/** The same for two questions as they come, for checks and simulations. */
export const kernel = (a: Item, b: Item): number[][] => cross(q(a), q(b), 1);
/** One answer, ready to be weighed. */
export interface Push {
  item: Item;
  option: string;
  ts: number;
  weight: number;
}
/** The point: everything needed to ask it questions. */
export interface Point {
  pushes: Push[];
  qs: Q[];
  off: number[];
  /** how hard each answer pushed, for and against each way on */ alpha: Float64Array;
  /** the curvature of each answer, m x (m - 1) */ R: number[][][];
  cut: number[];
  L: Float64Array;
  M: number;
  now: number;
  /** in how many directions it is known by now */ ways: number;
}
const soft = (u: number[]): number[] => {
  const m = Math.max(...u);
  const e = u.map((x) => Math.exp(x - m));
  const t = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / t);
};
/** The lower triangle of a positive matrix, in place. */
function chol(A: Float64Array, n: number): Float64Array {
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i * n + j]!;
      for (let k = 0; k < j; k++) s -= A[i * n + k]! * A[j * n + k]!;
      A[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / A[j * n + j]!;
    }
  return A;
}
function down(L: Float64Array, n: number, b: Float64Array): Float64Array {
  for (let i = 0; i < n; i++) {
    let s = b[i]!;
    for (let k = 0; k < i; k++) s -= L[i * n + k]! * b[k]!;
    b[i] = s / L[i * n + i]!;
  }
  return b;
}
function up(L: Float64Array, n: number, b: Float64Array): Float64Array {
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i]!;
    for (let k = i + 1; k < n; k++) s -= L[k * n + i]! * b[k]!;
    b[i] = s / L[i * n + i]!;
  }
  return b;
}
/** diag(p) - pp' as a product of something thin with itself. */
function root(p: number[], w: number): number[][] {
  const m = p.length;
  const R = p.map(() => new Array<number>(m - 1).fill(0));
  for (let j = 0; j < m - 1; j++)
    for (let i = j; i < m; i++) {
      let s = w * ((i === j ? p[i]! : 0) - p[i]! * p[j]!);
      for (let k = 0; k < j; k++) s -= R[i]![k]! * R[j]![k]!;
      R[i]![j] = i === j ? Math.sqrt(Math.max(s, 1e-14)) : s / R[j]![j]!;
    }
  return R;
}
/** A long memory still has to be quick: beyond this many answers the oldest ones have faded anyway. */
const KEEP = 260;
const kept = (all: Push[]): Push[] =>
  all.filter((x) => x.weight > 0 && x.item.options.some((o) => o.id === x.option)).slice(-KEEP);
/** The products between every two ways on that were ever put before somebody. `n` is how many there are. */
interface Gram {
  g: Float64Array;
  n: number;
}
function gram(pushes: Push[]): Gram {
  const qs = pushes.map((x) => q(x.item));
  const off: number[] = [];
  let n = 0;
  for (const x of qs) {
    off.push(n);
    n += x.ids.length;
  }
  const g = new Float64Array(n * n);
  qs.forEach((a, i) => {
    for (let j = 0; j <= i; j++)
      cross(a, qs[j]!, ago(pushes[i]!.ts, pushes[j]!.ts)).forEach((r, x) =>
        r.forEach((v, y) => {
          g[(off[i]! + x) * n + off[j]! + y] = v;
          g[(off[j]! + y) * n + off[i]! + x] = v;
        }),
      );
  });
  return { g, n };
}
/** Where the point stands after these answers. The same answers always give the same point. */
export const locate = (all: Push[]): Point => settle(kept(all));
/** `pre` may hold the products of these answers and of later ones as well. */
function settle(pushes: Push[], pre: Gram = gram(pushes), qs: Q[] = pushes.map((x) => q(x.item))): Point {
  const off: number[] = [],
    cut: number[] = [];
  let N = 0,
    M = 0;
  for (const x of qs) {
    off.push(N);
    cut.push(M);
    N += x.ids.length;
    M += x.ids.length - 1;
  }
  const now = pushes.reduce((a, x) => Math.max(a, x.ts), 0);
  const { g: G, n: S } = pre;
  const mul = (v: Float64Array): Float64Array => {
    const o = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let j = 0; j < N; j++) s += G[i * S + j]! * v[j]!;
      o[i] = s;
    }
    return o;
  };
  const y = pushes.map((x, i) => qs[i]!.ids.indexOf(x.option));
  const look = (f: Float64Array): { p: number[][]; ll: number } => {
    let ll = 0;
    const p = qs.map((x, i) => {
      const s = soft(x.base.map((b, j) => b + f[off[i]! + j]!));
      ll += pushes[i]!.weight * Math.log(Math.max(1e-300, s[y[i]!]!));
      return s;
    });
    return { p, ll };
  };
  const half = (a: Float64Array, f: Float64Array): number => a.reduce((s, v, i) => s + v * f[i]!, 0) / 2;
  const roots = (p: number[][]): number[][][] => p.map((r, i) => root(r, pushes[i]!.weight));
  // R' K R + 1, which is never badly behaved
  const shape = (R: number[][][]): Float64Array => {
    const B = new Float64Array(M * M);
    for (let i = 0; i < qs.length; i++)
      for (let j = 0; j <= i; j++)
        for (let a = 0; a < qs[i]!.ids.length - 1; a++)
          for (let b = 0; b < qs[j]!.ids.length - 1; b++) {
            let s = 0;
            for (let x = a; x < qs[i]!.ids.length; x++)
              for (let z = b; z < qs[j]!.ids.length; z++)
                s += R[i]![x]![a]! * R[j]![z]![b]! * G[(off[i]! + x) * S + off[j]! + z]!;
            const u = cut[i]! + a,
              v = cut[j]! + b;
            B[u * M + v] = s + +(u === v);
            B[v * M + u] = s + +(u === v);
          }
    return chol(B, M);
  };
  const thin = (R: number[][][], v: Float64Array): Float64Array => {
    const o = new Float64Array(M);
    R.forEach((r, i) => r.forEach((c, x) => c.forEach((w, a) => (o[cut[i]! + a]! += w * v[off[i]! + x]!))));
    return o;
  };
  const wide = (R: number[][][], v: Float64Array): Float64Array => {
    const o = new Float64Array(N);
    R.forEach((r, i) => r.forEach((c, x) => c.forEach((w, a) => (o[off[i]! + x]! += w * v[cut[i]! + a]!))));
    return o;
  };
  let alpha: Float64Array = new Float64Array(N),
    f: Float64Array = new Float64Array(N),
    { p, ll } = look(f),
    best = ll;
  for (let it = 0; it < 25 && M; it++) {
    const R = roots(p),
      L = shape(R);
    const b = wide(R, thin(R, f));
    p.forEach((r, i) => r.forEach((v, j) => (b[off[i]! + j]! += pushes[i]!.weight * (+(j === y[i]) - v))));
    const c = wide(R, up(L, M, down(L, M, thin(R, mul(b)))));
    const to = b.map((v, i) => v - c[i]!);
    let size = 1,
      gain = -Infinity,
      a2 = alpha,
      f2 = f,
      seen = { p, ll };
    for (; size > 1e-3; size /= 2) {
      a2 = alpha.map((v, i) => v + size * (to[i]! - v));
      f2 = mul(a2);
      seen = look(f2);
      gain = seen.ll - half(a2, f2) - best;
      if (gain >= 0) break;
    }
    if (gain < 0) break;
    alpha = a2;
    f = f2;
    p = seen.p;
    best += gain;
    if (gain < 1e-10) break;
  }
  const R = roots(p),
    L = shape(R);
  // how many directions the answers have pinned down: each counts from 0, nothing known, to 1, known
  let ways = M;
  for (let i = 0; i < M; i++) {
    const e = new Float64Array(M);
    e[i] = 1;
    const x = down(L, M, e);
    for (let j = i; j < M; j++) ways -= x[j]! ** 2;
  }
  return { pushes, qs, off, alpha, R, cut, L, M, now, ways };
}
/** One thing asked of the point: a direction, in one situation or on the whole. Its products with every answer so far, and with itself. */
interface Asked {
  k: Float64Array;
  self: number;
}
const lean = (pt: Point, a: Asked): number => a.k.reduce((s, v, i) => s + v * pt.alpha[i]!, 0);
const shrink = (pt: Point, k: Float64Array): Float64Array => {
  const o = new Float64Array(pt.M);
  pt.R.forEach((r, i) =>
    r.forEach((c, x) => c.forEach((w, a) => (o[pt.cut[i]! + a]! += w * k[pt.off[i]! + x]!))),
  );
  return down(pt.L, pt.M, o);
};
const between = (a: Float64Array, b: Float64Array): number => a.reduce((s, v, i) => s + v * b[i]!, 0);

/** Always the same draws, and each with its mirror image, so that two equal ways on come out exactly equal. */
const z = (() => {
  const r = rng(20261219);
  const half = Array.from({ length: 64 }, () =>
    Array.from({ length: 6 }, () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())),
  );
  return [...half, ...half.map((g) => g.map((x) => -x))];
})();
interface View {
  base: number[];
  m: number[];
  cov: number[][];
  /** the shrunken products, for asking how this bears on something else */ v: Float64Array[];
}
function view(pt: Point, s: Item, when = pt.now): View {
  const a = q(s);
  const n = pt.alpha.length;
  const ks = a.ids.map(() => new Float64Array(n));
  pt.qs.forEach((b, i) =>
    cross(a, b, ago(when, pt.pushes[i]!.ts)).forEach((r, x) =>
      r.forEach((v, y) => (ks[x]![pt.off[i]! + y] = v)),
    ),
  );
  const own = cross(a, a, 1);
  const v = ks.map((k) => shrink(pt, k));
  return {
    base: a.base,
    m: ks.map((k) => lean(pt, { k, self: 0 })),
    cov: own.map((r, i) => r.map((x, j) => x - between(v[i]!, v[j]!))),
    v,
  };
}
function draws(w: View): number[][] {
  const n = w.m.length;
  const L = chol(Float64Array.from(w.cov.flat().map((x, i) => x + (i % (n + 1) ? 0 : 1e-9))), n);
  return z.map((g) =>
    soft(
      w.m.map((m, i) => {
        let u = w.base[i]! + m;
        for (let j = 0; j <= i; j++) u += L[i * n + j]! * g[j]!;
        return u;
      }),
    ),
  );
}
/** What this person would pick, averaged over everything that is still unknown about them. */
export function chances(pt: Point, s: Item, when?: number): number[] {
  const d = draws(view(pt, s, when));
  return d[0]!.map((_, i) => d.reduce((a, p) => a + p[i]!, 0) / d.length);
}
/**
 * The same, had they started from somewhere else than where people in general stand: `starts` says where on the plain scales, in the measure of
 * `trait`. Their own answers are weighed anew from there, so the more of them there are the less the start matters. One list for each start.
 */
export function chancesFrom(
  pt: Point,
  s: Item,
  starts: readonly Readonly<Record<string, number>>[],
): number[][] {
  const pre = gram(pt.pushes);
  return starts.map((start) => {
    const on = Object.entries(start).map(
      ([key, m]) => [key, m / Math.sqrt(WHOLE * dot(only(key), only(key)))] as const,
    );
    const moved = (a: Q): number[] =>
      a.base.map((b, i) => b + on.reduce((t, [key, m]) => t + m * onScale(a.dir[i]!, a.at, key), 0));
    const from = settle(
      pt.pushes,
      pre,
      pt.qs.map((x) => ({ ...x, base: moved(x) })),
    );
    const d = draws({ ...view(from, s), base: moved(q(s)) });
    return d[0]!.map((_, i) => d.reduce((a, p) => a + p[i]!, 0) / d.length);
  });
}
const h = (p: number[]): number => -p.reduce((a, x) => a + (x > 1e-12 ? x * Math.log(x) : 0), 0);
/**
 * How much the answer to this would tell, in nats. Whatever it tells counts for something, and what it tells about
 * the scales somebody asked for counts for more.
 */
export function tells(pt: Point, s: Item, want: Partial<Record<Param, number>> = {}, any = 0.5): number {
  const w = view(pt, s);
  const d = draws(w);
  const mean = d[0]!.map((_, i) => d.reduce((a, p) => a + p[i]!, 0) / d.length);
  let t = any * (h(mean) - d.reduce((a, p) => a + h(p), 0) / d.length);
  const R = root(mean, 1);
  const m = mean.length - 1;
  const B = new Float64Array(m * m);
  for (let a = 0; a < m; a++)
    for (let b = 0; b < m; b++) {
      let x = +(a === b);
      for (let i = 0; i < mean.length; i++)
        for (let j = 0; j < mean.length; j++) x += R[i]![a]! * w.cov[i]![j]! * R[j]![b]!;
      B[a * m + b] = x;
    }
  chol(B, m);
  const a = q(s);
  for (const [p, k] of Object.entries(want)) {
    const g = scale(pt, p as Param);
    const c = a.dir.map((dir, i) => onScale(dir, a.at, p as Param) - between(w.v[i]!, g.v));
    const u = new Float64Array(m);
    for (let j = 0; j < m; j++) for (let i = 0; i < c.length; i++) u[j]! += R[i]![j]! * c[i]!;
    down(B, m, u);
    t += (k! / 2) * -Math.log(Math.max(1e-6, 1 - between(u, u) / g.left));
  }
  return t;
}

/** Ordinary situations, to say what somebody is like on the whole: every mixture of the things that matter most. */
const ORDINARY = (['self', 'other'] as const).flatMap((cost_bearer) =>
  (['easy', 'hard'] as const).flatMap((reversibility) =>
    (['low', 'high'] as const).flatMap((time_pressure) =>
      [true, false].map((observed) =>
        place({
          cost_bearer,
          reversibility,
          time_pressure,
          observed,
          stakes: 'medium',
          more_info_possible: true,
          can_ask: true,
        }),
      ),
    ),
  ),
);
const usual = (at: number[]): number => ORDINARY.reduce((a, o) => a + near(at, o), 0) / ORDINARY.length;
const WHOLE = K.general + (K.here * ORDINARY.reduce((a, o) => a + usual(o), 0)) / ORDINARY.length;
const pure = new Map<string, Vec>();
/** One reason by itself, at full strength. */
const only = (key: string): Vec => {
  let v = pure.get(key);
  if (!v) pure.set(key, (v = vecOf(new Map(directionOf(key)))));
  return v;
};
const onScale = (dir: Vec, at: number[], p: string): number =>
  (K.general + K.here * usual(at)) * dot(only(p), dir);
/** Its products with every answer so far. */
function along(pt: Point, key: string): Float64Array {
  const k = new Float64Array(pt.alpha.length);
  pt.qs.forEach((b, i) => {
    const t = ago(pt.now, pt.pushes[i]!.ts);
    b.dir.forEach((d, y) => (k[pt.off[i]! + y] = t * onScale(d, b.at, key)));
  });
  return k;
}
const scales = new WeakMap<Point, Map<string, { m: number; left: number; v: Float64Array }>>();
/** What one reason weighs for this person on the whole, and how much is still open about it. */
export function scale(pt: Point, key: string): { m: number; left: number; v: Float64Array } {
  let at = scales.get(pt);
  if (!at) scales.set(pt, (at = new Map()));
  let s = at.get(key);
  if (!s) {
    const k = along(pt, key);
    const v = shrink(pt, k);
    const self = WHOLE * dot(only(key), only(key));
    s = { m: lean(pt, { k, self }), left: Math.max(1e-6, self - between(v, v)), v };
    at.set(key, s);
  }
  return s;
}
/** The same, as a number on a scale where people in general are N(0, 1). */
export const trait = (pt: Point, key: string): { m: number; v: number } => {
  const self = WHOLE * dot(only(key), only(key));
  const s = scale(pt, key);
  return { m: s.m / Math.sqrt(self), v: s.left / self };
};
/** What a reason weighs in one situation: where people in general stand, what this person adds, and how sure that is. */
export function weight(pt: Point, key: string, s: Partial<Situation>): { m: number; sd: number } {
  const at = place(s);
  const r = only(key);
  const k = new Float64Array(pt.alpha.length);
  pt.qs.forEach((b, i) => {
    const g = ago(pt.now, pt.pushes[i]!.ts) * (K.general + K.here * near(at, b.at));
    b.dir.forEach((d, y) => (k[pt.off[i]! + y] = g * dot(r, d)));
  });
  const v = shrink(pt, k);
  return {
    m: lean(pt, { k, self: 0 }),
    sd: Math.sqrt(Math.max(1e-6, (K.general + K.here) * dot(r, r) - between(v, v))),
  };
}

/** What each answer put into the weight of one reason: the sum of these is the weight itself. */
export function rests(pt: Point, key: string): { push: number; by: number }[] {
  return pt.qs.map((b, i) => {
    const t = ago(pt.now, pt.pushes[i]!.ts);
    return {
      push: i,
      by: b.dir.reduce((a, d, y) => a + pt.alpha[pt.off[i]! + y]! * t * onScale(d, b.at, key), 0),
    };
  });
}
/** What one answer put into a guess: how far it alone moves this way on against the others. */
export function parts(pt: Point, s: Item, option: string): { push: number; by: number }[] {
  const a = q(s);
  const o = a.ids.indexOf(option);
  const rest = Math.max(1, a.ids.length - 1);
  return pt.qs.map((b, i) => {
    const c = cross(a, b, ago(pt.now, pt.pushes[i]!.ts));
    let by = 0;
    for (let y = 0; y < b.ids.length; y++) {
      const al = pt.alpha[pt.off[i]! + y]!;
      for (let x = 0; x < a.ids.length; x++) by += al * c[x]![y]! * (x === o ? 1 : -1 / rest);
    }
    return { push: i, by };
  });
}
/** The reason that speaks loudest for one way on, for this person, in this very situation. */
export function loudest(pt: Point, s: Item, option: string): { key: string; by: number }[] {
  const a = q(s);
  const o = a.ids.indexOf(option);
  const own = new Map(a.raw[o]!);
  for (const [i, r] of a.raw.entries())
    if (i !== o) for (const [k, w] of r) own.set(k, (own.get(k) ?? 0) - w / (a.ids.length - 1));
  return [...own]
    .map(([key, w]) => ({ key, by: w * weight(pt, key, s.situation ?? {}).m }))
    .sort((x, y) => y.by - x.by);
}
/** How hard each answer pushed: the length of its own arrow. */
export function pushed(pt: Point): number[] {
  return pt.qs.map((b, i) => {
    const c = cross(b, b, 1);
    let t = 0;
    for (let x = 0; x < b.ids.length; x++)
      for (let y = 0; y < b.ids.length; y++)
        t += pt.alpha[pt.off[i]! + x]! * c[x]![y]! * pt.alpha[pt.off[i]! + y]!;
    return Math.sqrt(Math.max(0, t));
  });
}
/** The product of two points, whoever they belong to: lengths, distances and angles all come from this. */
export function product(a: Point, b: Point): number {
  let t = 0;
  a.qs.forEach((x, i) =>
    b.qs.forEach((y, j) =>
      cross(x, y, ago(a.pushes[i]!.ts, b.pushes[j]!.ts)).forEach((r, u) =>
        r.forEach((v, w) => (t += a.alpha[a.off[i]! + u]! * v * b.alpha[b.off[j]! + w]!)),
      ),
    ),
  );
  return t;
}
/** How alike two people choose, from -1 to 1: the angle between their two points, seen from where everybody starts. */
export const alike = (a: Point, b: Point): number => {
  const l = Math.sqrt(product(a, a) * product(b, b));
  return l > 1e-9 ? product(a, b) / l : 0;
};
export interface Trail {
  /** after how many answers each station is */ stops: number[];
  /** which answer did the most on the way to each station, as its place among all of them */ by: number[];
  /** the direction it was pushed along the most on the way there, as a key and the end of it */ to: string[];
  /** the directions it is drawn along, with where it stood on each of them at every station */ sides: {
    key: string;
    m: number[];
  }[];
}
/** How much two reasons point the same way: 1 the same, 0 square to one another, -1 the opposite. */
export const alignment = (a: string, b: string): number =>
  dot(only(a), only(b)) / Math.sqrt(dot(only(a), only(a)) * dot(only(b), only(b)));
/**
 * The way the point has come. A sheet of paper has room for two directions at a time, so it is handed over along as many of
 * `sides` as there are, one after the other square to the ones before it, for the sheet to be turned.
 */
export function trail(
  all: Push[],
  keys: readonly string[],
  sides: readonly string[],
  most = 24,
): Trail | null {
  const use = kept(all);
  const n = use.length;
  if (n < 2) return null;
  const place = new Map(all.map((x, i) => [x, i]));
  const k = Math.min(n > 90 ? Math.min(most, 12) : most, n);
  const stops = Array.from({ length: k }, (_, i) => Math.round(((i + 1) * n) / k));
  const pre = gram(use);
  const pts = stops.map((i) => settle(use.slice(0, i), pre));
  const isScale = (key: string): boolean => (PARAMS as readonly string[]).includes(key);
  const stood = new Map(
    [...new Set([...keys, ...sides])].map((key) => {
      const one = Math.sqrt(WHOLE * dot(only(key), only(key)));
      return [key, pts.map((p) => lean(p, { k: along(p, key), self: 0 }) / one)];
    }),
  );
  const to = stops.map((_, i) => {
    let best = '',
      far = 1e-6;
    for (const [key, m] of stood) {
      const d = m[i]! - (i ? m[i - 1]! : 0);
      // only a scale has a name for its far end
      if (Math.abs(d) > far && (d > 0 || isScale(key))) {
        far = Math.abs(d);
        best = `${key}${d > 0 ? '+' : '-'}`;
      }
    }
    return best;
  });
  const end = (key: string): number => Math.abs(stood.get(key)?.at(-1) ?? 0);
  // somebody hardly known yet still gets a sheet, along the scales they have moved on the most
  const rest = [
    ...new Set([
      ...sides,
      ...(sides.length < 2 ? keys.filter(isScale).sort((x, y) => end(y) - end(x)) : []).slice(0, 2),
    ]),
  ];
  const row: string[] = [];
  while (rest.length) {
    const i = rest.findIndex((x) => row.slice(-2).every((o) => Math.abs(alignment(x, o)) < 0.3));
    if (i < 0) break;
    row.push(...rest.splice(i, 1));
  }
  const push = pushed(pts.at(-1)!);
  const by = stops.map((stop, i) => {
    let top = i ? stops[i - 1]! : 0;
    for (let j = top + 1; j < stop; j++) if (push[j]! > push[top]!) top = j;
    return place.get(use[top]!)!;
  });
  return { stops, by, to, sides: row.map((key) => ({ key, m: stood.get(key)! })) };
}

/** Where people in general stand, read off how they are expected to split on every question there is: the place everybody starts from. */
export function crowd(items: Item[]): (key: string, s: Partial<Situation>) => number {
  const qs = items.map(q);
  const off: number[] = [];
  let N = 0;
  for (const x of qs) {
    off.push(N);
    N += x.ids.length;
  }
  const A = new Float64Array(N * N);
  const y = new Float64Array(N);
  qs.forEach((a, i) => {
    const m = a.base.reduce((s, x) => s + x, 0) / a.base.length;
    a.base.forEach((b, x) => (y[off[i]! + x] = b - m));
    for (let j = 0; j <= i; j++)
      cross(a, qs[j]!, 1).forEach((r, x) =>
        r.forEach((v, w) => {
          A[(off[i]! + x) * N + off[j]! + w] = v;
          A[(off[j]! + w) * N + off[i]! + x] = v;
        }),
      );
    // a level for each question that says nothing about anybody, and a little doubt
    for (let x = 0; x < a.ids.length; x++)
      for (let w = 0; w < a.ids.length; w++) A[(off[i]! + x) * N + off[i]! + w]! += 4 + +(x === w) * 0.15;
  });
  chol(A, N);
  const al = up(A, N, down(A, N, y));
  return (key, s) => {
    const at = place(s);
    const r = only(key);
    let t = 0;
    qs.forEach((b, i) => {
      const g = K.general + K.here * near(at, b.at);
      b.dir.forEach((d, x) => (t += al[off[i]! + x]! * g * dot(r, d)));
    });
    return t;
  };
}
export const AXIS_KEYS: readonly string[] = PARAMS;
