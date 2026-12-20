/**
 * A copy of the point that can leave the device (section 14): for an echo that keeps its person's place in a room, and
 * only with that permission.
 *
 * The point itself says which moments somebody had: each thing it holds is a moment that happened. The copy holds none
 * of them. It is the same function written in another way, as a sum over random waves that are the same for everybody:
 *
 *   k(z, z') = exp(-|z - z'|^2 / 2 l^2)  is about  phi(z) . phi(z'),   phi(z) = sqrt(2/D) cos(W z + w)
 *
 * W drawn once from the kernel's own spectrum (Rahimi and Recht 2007), so the whole point becomes one table of D rows.
 * The table is fitted, not summed: at the moments the point holds and at probes between them it must lean as the point
 * does (least squares with a little weight decay). Then it is cut to as few directions as keep every answer within KL
 * of the point's own, and written in half numbers. `apart` measures what is left, in the only currency that matters:
 * how different the answers are.
 *
 * Where they are along the ways people differ (ways.ts) goes with it as it is: numbers that everything they did has
 * moved and that say no moment of it.
 *
 * NOT A LIST OF MOMENTS IS NOT THE SAME AS SAYING NOTHING OF THEM. Where the function is far from nothing, they have
 * been: whoever holds a copy and the network can look for such places and will find kinds of moments they had, though hardly
 * more of them than in somebody else's copy. And it is like them: two copies of one person can be told to be of one person,
 * by the place in them alone. It is as much theirs as the point is (docs/MATH.md, 12).
 */
import { E_AT, E_N, A, B, SECTORS } from "./heads.js";
import { guess, newGuess, type Guess } from "./guess.js";
import { gauss, rng, fnv } from "./kinds.js";
import { Z, type Net, type Sight } from "./net.js";
import { OUT, type Point } from "./point.js";
import { Place, Ways } from "./ways.js";

export const WAVES = 512;
/**
 * The most the copy's answers may differ from the point's, nats, averaged over the probes: the document's 0.01, and
 * never more than this share of what sets the person apart from people in general. Someone who has played for a quarter
 * of an hour is not yet far from them, and a copy 0.01 off could have lost half of what there is.
 */
export const KL_MOST = 0.01;
export const KL_SHARE = 0.03;
/** And never more directions than fit in the 64 KB a room takes: 2 KB each. Before there were learned ways an hour's play needed about fifteen; beside them twelve minutes need one. */
export const RANK_MOST = 32;

/** The waves everybody shares: they belong to the network and to no one. */
export class Waves {
  readonly w: Float32Array;
  readonly b: Float32Array;
  readonly out: Float32Array;
  constructor(readonly d: number, l2: number, seed: string) {
    const r = rng(fnv("waves:" + seed)), s = 1 / Math.sqrt(l2);
    this.w = Float32Array.from({ length: d * Z }, () => gauss(r) * s);
    this.b = Float32Array.from({ length: d }, () => r() * 2 * Math.PI);
    this.out = new Float32Array(d);
  }
  /** phi(z), valid until the next call. */
  at(z: Float32Array, o = 0): Float32Array {
    const { d, w, b, out } = this, c = Math.sqrt(2 / d);
    // four at a time, each added up in its own order: the same numbers to the last bit, sooner
    let i = 0;
    for (; i + 4 <= d; i += 4) {
      const u = i * Z, u1 = u + Z, u2 = u1 + Z, u3 = u2 + Z;
      let p = b[i], q = b[i + 1], r = b[i + 2], s = b[i + 3];
      for (let j = 0; j < Z; j++) {
        const v = z[o + j];
        p += w[u + j] * v;
        q += w[u1 + j] * v;
        r += w[u2 + j] * v;
        s += w[u3 + j] * v;
      }
      out[i] = c * Math.cos(p);
      out[i + 1] = c * Math.cos(q);
      out[i + 2] = c * Math.cos(r);
      out[i + 3] = c * Math.cos(s);
    }
    for (; i < d; i++) {
      let s = b[i];
      for (let j = 0, u = i * Z; j < Z; j++) s += w[u++] * z[o + j];
      out[i] = c * Math.cos(s);
    }
    return out;
  }
}

export interface Compiled {
  kind: "echo.copy/1";
  /** The shared network it belongs to: under another one it means nothing. */
  net: string;
  waves: number;
  rank: number;
  /** waves x rank, rank x OUT, and the leaning that is the same everywhere: half numbers, base64. */
  left: string;
  right: string;
  every: string;
  /** Where they are along the ways people differ, where the network knows them. */
  place?: string;
  /** How they write (`Pen` in @echo/shared), where they said yes to that: for how long their echo takes over an answer (C129). */
  pen?: readonly number[];
  /** How far its answers were from the point's, nats, and over how many moments. */
  kl: number;
  probes: number;
}

/** A moment to be tried on: what the network saw, and the things described. */
export interface Probe {
  sight: Sight;
  chi: Float32Array;
}

const kl = (p: Float32Array, q: Float32Array, from: number, n: number): number => {
  let s = 0;
  for (let i = from; i < from + n; i++) if (p[i] > 1e-9) s += p[i] * Math.log(p[i] / Math.max(1e-9, q[i]));
  return s;
};
const two = (p: number, q: number): number => (p > 1e-9 ? p * Math.log(p / Math.max(1e-9, q)) : 0) + (p < 1 - 1e-9 ? (1 - p) * Math.log((1 - p) / Math.max(1e-9, 1 - q)) : 0);
/** How different two answers to one moment are, every question together: nats. */
export function apartAt(p: Guess, q: Guess, s: Sight): number {
  let v = kl(p.a, q.a, 0, A) + two(p.jump, q.jump) + kl(p.b, q.b, 0, B) + kl(p.look, q.look, 0, 1 + s.n) + kl(p.goal, q.goal, 0, SECTORS + s.n);
  for (let i = 0; i < 4; i++) v += kl(p.e, q.e, E_AT[i], E_N[i]);
  if (s.pairs) v += two(p.none, q.none) + (1 - p.none) * kl(p.rate.map((r) => r / p.total), q.rate.map((r) => r / q.total), 0, s.pairs);
  return v;
}

export function compile(point: Point, net: Net, probes: readonly Probe[]): Compiled {
  const waves = new Waves(WAVES, net.hyper.l2, net.version), D = WAVES, held = point.n, n = held + probes.length;
  // what the copy must say: at every moment the point holds, and at the probes
  const X = new Float64Array(n * D), Y = new Float64Array(n * OUT);
  for (let i = 0; i < n; i++) {
    const z = i < held ? point.z.subarray(i * Z, (i + 1) * Z) : probes[i - held].sight.zn;
    X.set(waves.at(z), i * D);
    point.ask(z);
    const g = point.own();
    for (let c = 0; c < OUT; c++) Y[i * OUT + c] = g[c];
  }
  const every = new Float32Array(OUT);
  {
    const far = new Float32Array(Z).fill(1e6);
    point.ask(far);
    every.set(point.own());
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < OUT; c++) Y[i * OUT + c] -= every[c];

  // ridge: (X'X + r I) M = X'Y
  const G = new Float64Array(D * D), R = new Float64Array(D * OUT);
  for (let i = 0; i < n; i++) {
    const o = i * D;
    for (let a = 0; a < D; a++) {
      const v = X[o + a];
      for (let b = 0; b <= a; b++) G[a * D + b] += v * X[o + b];
      for (let c = 0; c < OUT; c++) R[a * OUT + c] += v * Y[i * OUT + c];
    }
  }
  for (let a = 0; a < D; a++) G[a * D + a] += 1e-4;
  solve(G, D, R, OUT);

  // M = Q (Q'M) with Q the strongest directions of M'M, as few as will do
  const { vec, val } = directions(R, D, OUT);
  const full = probes.length ? probes.map((p) => (point.ask(p.sight.zn), clone(guess(p.sight, p.chi, point.lean(), newGuess())))) : [];
  let far = 0;
  const nobody = newGuess();
  probes.forEach((p, i) => (far += apartAt(full[i], guess(p.sight, p.chi, null, nobody), p.sight)));
  const most = Math.min(KL_MOST, (KL_SHARE * far) / Math.max(1, probes.length));
  const make = (rank: number): Compiled => {
    const left = new Float32Array(D * rank), right = new Float32Array(rank * OUT);
    for (let r = 0; r < rank; r++) for (let c = 0; c < OUT; c++) right[r * OUT + c] = vec[c * OUT + r];
    for (let a = 0; a < D; a++)
      for (let r = 0; r < rank; r++) {
        let s = 0;
        for (let c = 0; c < OUT; c++) s += R[a * OUT + c] * right[r * OUT + c];
        left[a * rank + r] = s;
      }
    return { kind: "echo.copy/1", net: net.version, waves: D, rank, left: half(left), right: half(right), every: half(every), ...(point.place ? { place: half(point.place.c) } : {}), kl: NaN, probes: probes.length };
  };
  const tried = (rank: number): Compiled => {
    const c = make(rank), copy = new Copy(c, net, waves), g = newGuess();
    let s = 0;
    probes.forEach((p, i) => (s += apartAt(full[i], guess(p.sight, p.chi, copy.lean(p.sight.zn), g), p.sight)));
    c.kl = probes.length ? s / probes.length : NaN;
    return c;
  };
  let some = 0;
  while (some < OUT && val[some] > 1e-10 * (val[0] || 1)) some++;
  let lo = 1, hi = Math.max(1, Math.min(RANK_MOST, some)), best = tried(hi);
  if (probes.length)
    while (lo < hi) {
      const mid = (lo + hi) >> 1, c = tried(mid);
      if (c.kl <= most) (hi = mid), (best = c);
      else lo = mid + 1;
    }
  return best;
}

/** The copy at work: it leans as the point does, and holds none of its moments. */
export class Copy {
  private left: Float32Array;
  private right: Float32Array;
  private every: Float32Array;
  private mid: Float32Array;
  private out = new Float32Array(OUT);
  readonly waves: Waves;
  private place: Place | null = null;
  constructor(readonly c: Compiled, net: Net, waves?: Waves) {
    if (c.net !== net.version) throw new Error(`a copy for ${c.net} under ${net.version}`);
    this.waves = waves ?? new Waves(c.waves, net.hyper.l2, c.net);
    const ways = Ways.of(net);
    if (c.place && ways) (this.place = new Place(ways)).c.set(whole(c.place));
    this.left = whole(c.left);
    this.right = whole(c.right);
    this.every = whole(c.every);
    if (this.left.length !== c.waves * c.rank || this.right.length !== c.rank * OUT || this.every.length !== OUT) throw new Error("not a copy of a point");
    this.mid = new Float32Array(c.rank);
  }
  lean(z: Float32Array): Float32Array {
    const { left, right, mid, out, every } = this, { rank, waves: D } = this.c, phi = this.waves.at(z);
    mid.fill(0);
    for (let a = 0, u = 0; a < D; a++) {
      const v = phi[a];
      for (let r = 0; r < rank; r++) mid[r] += v * left[u++];
    }
    out.set(every);
    for (let r = 0, u = 0; r < rank; r++) {
      const v = mid[r];
      for (let c = 0; c < OUT; c++) out[c] += v * right[u++];
    }
    if (this.place) this.place.ask(z), this.place.lean(0, OUT, out);
    return out;
  }
  /** Nothing of it is left here: the numbers are written over, and it leans no way at all. What it was made from, its text, is dropped with it. */
  forget(): void {
    const { c, left, right, every, mid, out, place } = this;
    for (const a of [left, right, every, mid, out, place?.c]) a?.fill(0);
    c.left = c.right = c.every = "";
    delete c.place;
    this.place = null;
  }
}

/** Mean difference of a copy's answers from the point's over fresh moments, nats. */
export function apart(point: Point, copy: Copy, probes: readonly Probe[]): number {
  const p = newGuess(), q = newGuess();
  let s = 0;
  for (const m of probes) {
    point.ask(m.sight.zn);
    guess(m.sight, m.chi, point.lean(), p);
    guess(m.sight, m.chi, copy.lean(m.sight.zn), q);
    s += apartAt(p, q, m.sight);
  }
  return s / probes.length;
}

const clone = (g: Guess): Guess => ({ ...g, a: g.a.slice(), b: g.b.slice(), look: g.look.slice(), pair: g.pair.slice(), rate: g.rate.slice(), goal: g.goal.slice(), e: g.e.slice() });

/** G x = R in place (Cholesky); G is the lower half of a matrix that is positive. */
function solve(G: Float64Array, n: number, R: Float64Array, m: number): void {
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = G[i * n + j];
      for (let k = 0; k < j; k++) s -= G[i * n + k] * G[j * n + k];
      G[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / G[j * n + j];
    }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) {
      const v = G[i * n + k];
      if (v) for (let c = 0; c < m; c++) R[i * m + c] -= v * R[k * m + c];
    }
    for (let c = 0, d = 1 / G[i * n + i]; c < m; c++) R[i * m + c] *= d;
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) {
      const v = G[k * n + i];
      if (v) for (let c = 0; c < m; c++) R[i * m + c] -= v * R[k * m + c];
    }
    for (let c = 0, d = 1 / G[i * n + i]; c < m; c++) R[i * m + c] *= d;
  }
}

/** Eigenvectors (columns) and values of M'M, largest first, by Jacobi's turns. */
function directions(M: Float64Array, rows: number, n: number): { vec: Float64Array; val: Float64Array } {
  const S = new Float64Array(n * n), V = new Float64Array(n * n);
  for (let a = 0; a < rows; a++) for (let i = 0; i < n; i++) { const v = M[a * n + i]; if (v) for (let j = 0; j < n; j++) S[i * n + j] += v * M[a * n + j]; }
  for (let i = 0; i < n; i++) V[i * n + i] = 1;
  let scale = 0;
  for (let i = 0; i < n; i++) scale += S[i * n + i];
  for (let sweep = 0; sweep < 12; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        const x = S[p * n + q];
        off += x * x;
        if (Math.abs(x) < 1e-15 * scale) continue;
        const th = (S[q * n + q] - S[p * n + p]) / (2 * x), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const a = S[k * n + p], b = S[k * n + q]; S[k * n + p] = c * a - s * b; S[k * n + q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = S[p * n + k], b = S[q * n + k]; S[p * n + k] = c * a - s * b; S[q * n + k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = V[k * n + p], b = V[k * n + q]; V[k * n + p] = c * a - s * b; V[k * n + q] = s * a + c * b; }
      }
    if (off < 1e-18 * scale * scale) break;
  }
  const at = Array.from({ length: n }, (_, i) => i).sort((a, b) => S[b * n + b] - S[a * n + a]);
  const vec = new Float64Array(n * n), val = new Float64Array(n);
  at.forEach((from, to) => {
    val[to] = S[from * n + from];
    for (let k = 0; k < n; k++) vec[k * n + to] = V[k * n + from];
  });
  return { vec, val };
}

// ── half numbers, as text ───────────────────────────────────────────────────────
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
function toHalf(v: number): number {
  f32[0] = v;
  const x = u32[0], sign = (x >>> 16) & 0x8000, e = (x >>> 23) & 255, m = x & 0x7fffff;
  if (e === 255) throw new Error("not a number in a point");
  const h = e - 112;
  if (h >= 31) return sign | 0x7bff;
  if (h <= 0) return h < -10 ? sign : sign | ((m | 0x800000) >> (14 - h)) + (((m | 0x800000) >> (13 - h)) & 1);
  return (sign | (h << 10) | (m >> 13)) + ((m >> 12) & 1);
}
function fromHalf(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  return e === 0 ? s * m * 2 ** -24 : s * (1 + m / 1024) * 2 ** (e - 15);
}
export function half(a: Float32Array): string {
  let s = "";
  const part = new Uint8Array(8192);
  for (let i = 0; i < a.length; ) {
    let n = 0;
    for (; i < a.length && n < 8192; i++) { const h = toHalf(a[i]); part[n++] = h & 255; part[n++] = h >> 8; }
    s += String.fromCharCode(...part.subarray(0, n));
  }
  return btoa(s);
}
export function whole(t: string): Float32Array {
  const b = atob(t), out = new Float32Array(b.length >> 1);
  for (let i = 0; i < out.length; i++) out[i] = fromHalf(b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8));
  return out;
}
