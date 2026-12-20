/**
 * The ways people differ (C122): the half of the kernel that is learned from other people.
 *
 * The point lives in a space with no last dimension, and a new person's point could go any way in it. But people do not
 * differ in every way alike: some leanings go together, some are everybody's, and whoever has been learned from shows
 * which. So the kernel has two parts, and the space is that of their sum:
 *
 *   k(z, z') = D(z) S D(z')'  +  exp(-|z - z'|^2 / 2 l^2) I          D(z) c = M ((V c) * tanh(Q z)) + M0 c
 *
 * The second is the one without an end (point.ts): nobody is confined to the ways others differ in. The first is learned
 * with the shared network and from the same people: Q, V, M and M0 are whatever made a place found on one day foretell
 * the other day, and S is how far apart those people lay. It says which way to look first, and nothing about anybody.
 * Its ways have no names, and there is nowhere to put one.
 *
 * A PLACE FOR EACH QUESTION. How somebody walks, what they do, where they are headed and how they are with people each
 * have their own c, V and S, and D S D' is nothing between two questions. What is learned of one is never turned into a
 * guess about another: nobody's way with people is read off the way they walk. It is also what guesses best. With one
 * place for all, what the feet had taught moved the guesses about goals and people, and those ties between questions
 * were chance (docs/MATH.md has the numbers).
 *
 * `Place` is where somebody is along them, as far as is known: the mean and the spread of what it could be. Each moment
 * moves it by Bayes' rule, so the first minutes move it far and the hundredth hour hardly, and what was never seen stays
 * as unsure as it was.
 *
 *   P^-1 <- P^-1 + tau u' u'^T        u' = D(z)' (1[y'] - p), y' drawn from the guess itself
 *   c    <- c + tau P u               u  = D(z)' e, e the surprise
 *
 * u' u'^T stands for the curvature of the surprise, which it is on average; with the real surprise in its place whoever
 * always does what was thought likeliest would hardly become known, and whoever keeps surprising would pass for known
 * (docs/MATH.md, 14). tau is how much of a look one tick is: ten ticks a second are not ten looks, since each foretells
 * the same second as its neighbours.
 *
 * WHO THEY ARE AND HOW THEY ARE TODAY. Nobody is quite the same on two days, and a few acts of one evening say more about
 * the evening than about the person. Where the network was taught it, a place is the sum of what stays and what a day
 * brings, c = s + e: people lie S apart in the first for good, and anybody lies E from themselves in the second from
 * one day to another. Today's place moves by all that is seen today. When another day begins, what today says of who they
 * are is kept, as much of it as S is next to E, and how they were today is let go (`anotherDay`). It is Bayes' rule for
 * the two together, and nothing is asked twice.
 *
 * TIME goes towards not knowing: c fades to nothing and P back to what it was at first, never to more.
 */
import type { Net } from "./net.js";
import { PART, PARTS, type Part } from "./row.js";

/**
 * How much of a look at somebody one moment of each question is: ten ticks of the body foretell nearly the same
 * second; whether an act begins is asked of every tick anew, and the point process counts exactly; a goal is asked
 * about once a second and lasts about half a minute; what happens with people is asked once each time it happens.
 * `day` is how much of the first unsureness comes back in a day away; `free` how far people lie from one another in
 * what no way foretells, next to the ways themselves (per leaning).
 */
export const LOOK = { body: 0.1, act: 1, goal: 1 / 30, people: 1, day: 0.25, free: 0.02 } as const;
export type Look = { [K in keyof typeof LOOK]: number };

const Q = PARTS.length;
/** `f` once for each question; a network that was taught one place for all of them has the same for each. */
const each = (f: Float32Array, one: number): Float32Array => {
  if (f.length === Q * one) return f;
  const out = new Float32Array(Q * one);
  for (let q = 0; q < Q; q++) out.set(f, q * one);
  return out;
};

/** What people differ in: weights of the shared network, the same for everybody. */
export class Ways {
  /** Numbers in one question's place; turns a moment is read by; leanings in the row. */
  readonly k: number;
  readonly r: number;
  readonly out: number;
  /** For each question, one after another: V (r x k), and S (k x k), how far apart people lie for good. */
  readonly who: Float32Array;
  readonly spread: Float32Array;
  /** E (k x k), how far anybody lies from themselves from one day to another; null where the network was not taught to tell the two apart. */
  readonly day: Float32Array | null;
  /** S + E: how unsure anybody's place is on a day of which nothing was seen yet. */
  readonly first: Float32Array;
  private roots: Float64Array[] = [];
  private firsts: Float64Array[] = [];
  constructor(readonly q: Float32Array, readonly b: Float32Array, who: Float32Array, readonly M: Float32Array, readonly every: Float32Array, spread: Float32Array, day: Float32Array | null = null) {
    this.r = b.length;
    this.out = M.length / this.r;
    this.k = every.length / this.out;
    const { k, r } = this;
    this.who = each(who, k * r);
    this.spread = each(spread, k * k);
    this.day = day && each(day, k * k);
    this.first = this.day ? this.spread.map((v, i) => v + this.day![i]) : this.spread;
    if (!Number.isInteger(k) || this.out !== PART[PARTS[Q - 1]].to || this.who.length !== Q * k * r || this.first.length !== Q * k * k || (this.day && this.day.length !== Q * k * k)) throw new Error("not the ways people differ");
  }
  /** A network trained without them (a toy, an old one) has none. */
  static of(net: Net): Ways | null {
    const { w } = net;
    return (net.ways ??= w["ways.q.weight"] ? new Ways(w["ways.q.weight"], w["ways.q.bias"], w["ways.who.weight"], w["ways.out.weight"], w["ways.every.weight"], w["ways.spread"], w["ways.day"] ?? null) : null);
  }
  /** The root of one question's S: S = L L'; and of its S + E. */
  root(q: number): Float64Array {
    const { k } = this;
    return (this.roots[q] ??= chol(this.spread.subarray(q * k * k, (q + 1) * k * k), k));
  }
  rootFirst(q: number): Float64Array {
    const { k } = this;
    return this.day ? (this.firsts[q] ??= chol(this.first.subarray(q * k * k, (q + 1) * k * k), k)) : this.root(q);
  }
}

/** Where somebody is along them, and how sure that is. */
export class Place {
  /** Today's: one question's numbers after another's, k for each, and how unsure they are. */
  readonly c: Float32Array;
  readonly P: Float64Array;
  /** Who they are, as it stood when today began; null where the network tells no days apart. */
  readonly s: Float32Array | null;
  readonly Ps: Float64Array | null;
  /** tanh(Q z) at the moment last asked about. */
  private h: Float32Array;
  private v: Float32Array;
  private u: Float64Array;
  private Pu: Float64Array;
  constructor(readonly ways: Ways) {
    const { k, r, spread, first, day } = ways;
    this.c = new Float32Array(Q * k);
    this.P = Float64Array.from(first);
    this.s = day && new Float32Array(Q * k);
    this.Ps = day && Float64Array.from(spread);
    this.h = new Float32Array(r);
    this.v = new Float32Array(r);
    this.u = new Float64Array(k);
    this.Pu = new Float64Array(k);
  }

  ask(z: Float32Array): void {
    const { ways: { q, b, r }, h } = this, n = z.length;
    for (let i = 0, u = 0; i < r; i++) {
      let s = b[i];
      for (let j = 0; j < n; j++) s += q[u++] * z[j];
      h[i] = Math.tanh(s);
    }
  }

  /** D(z) c, from `from` to `to`, at the moment last asked about: added to `out`. */
  lean(from: number, to: number, out: Float32Array): void {
    const { ways: { who, M, every, k, r }, c, h, v } = this;
    for (let q = 0; q < Q; q++) {
      const part = PART[PARTS[q]], a = Math.max(from, part.from), b = Math.min(to, part.to), at = q * k;
      if (a >= b) continue;
      for (let i = 0, u = q * r * k; i < r; i++) {
        let s = 0;
        for (let j = 0; j < k; j++) s += who[u++] * c[at + j];
        v[i] = s * h[i];
      }
      for (let o = a; o < b; o++) {
        let s = 0;
        for (let i = 0, u = o * r; i < r; i++) s += M[u++] * v[i];
        for (let j = 0, u = o * k; j < k; j++) s += every[u++] * c[at + j];
        out[o] += s;
      }
    }
  }

  /** D(z)' e over outputs of question `q`: which way along its place a surprise points. */
  private back(q: number, e: Float32Array, from: number, to: number, out: Float64Array): void {
    const { ways: { who, M, every, k, r }, h, v } = this;
    v.fill(0);
    out.fill(0);
    for (let o = from; o < to; o++) {
      const x = e[o];
      if (!x) continue;
      for (let i = 0, u = o * r; i < r; i++) v[i] += x * M[u++];
      for (let j = 0, u = o * k; j < k; j++) out[j] += x * every[u++];
    }
    for (let i = 0, u = q * r * k; i < r; i++) {
      const x = v[i] * h[i];
      for (let j = 0; j < k; j++) out[j] += x * who[u++];
    }
  }

  /**
   * One moment, the one last asked about. `e` is the surprise; `drawn` the rows whose squares are how curved the loss is
   * there (guess.ts, `Dream`; null: nothing new was seen, as with "that is not me", and it gets no surer); `tau` how much
   * of a look this is.
   */
  push(part: Part, e: Float32Array, drawn: Float32Array | null, tau: number): void {
    const { c, P, u, Pu } = this, { k } = this.ways, q = PARTS.indexOf(part), { from, to } = PART[part], at = q * k, o = at * k;
    for (let r = 0; drawn && r < drawn.length; r += this.ways.out) {
      this.back(q, drawn.subarray(r, r + this.ways.out), from, to, u);
      const s = this.through(q, 1), g = tau / (1 + tau * s);
      for (let i = 0; i < k; i++) {
        const a = g * Pu[i];
        for (let j = 0; j <= i; j++) P[o + j * k + i] = P[o + i * k + j] -= a * Pu[j];
      }
    }
    this.back(q, e, from, to, u);
    this.through(q, tau);
    for (let i = 0; i < k; i++) c[at + i] += Pu[i];
  }
  /** Pu = f P u; returns u' P u. */
  private through(q: number, f: number): number {
    const { P, u, Pu } = this, { k } = this.ways;
    let s = 0;
    for (let i = 0, o = q * k * k; i < k; i++) {
      let a = 0;
      for (let j = 0; j < k; j++) a += P[o++] * u[j];
      Pu[i] = f * a;
      s += a * u[i];
    }
    return s;
  }

  /** Time went by: `f` of what was known is left. */
  fade(f: number): void {
    const { c, P, s, Ps } = this, { first, spread } = this.ways, g = f * f;
    for (let i = 0; i < c.length; i++) c[i] *= f;
    for (let i = 0; i < P.length; i++) P[i] = g * P[i] + (1 - g) * first[i];
    if (!s || !Ps) return;
    for (let i = 0; i < s.length; i++) s[i] *= f;
    for (let i = 0; i < Ps.length; i++) Ps[i] = g * Ps[i] + (1 - g) * spread[i];
  }
  /** Time away, where no days are told apart: the same person, but not quite as they were. `by` of the first unsureness comes back. */
  loosen(by: number): void {
    const { P } = this, { first } = this.ways;
    for (let i = 0; i < P.length; i++) P[i] += by * (first[i] - P[i]);
  }
  /**
   * Another day begins. What they were found to be today, beyond what was known of them this morning, is part who they are
   * and part the day; G is the first part, by how unsure the one was next to the other:
   *
   *   G = Ps (Ps + E)^-1        s <- s + G (c - s)        Ps <- Ps - G (Ps + E - P) G'        c = s,  P = Ps + E
   *
   * A day on which nothing was seen changes nothing. (docs/MATH.md, 14: it is all the days at once, one after another.)
   */
  anotherDay(): void {
    const { s, Ps, c, P, ways: { k, day } } = this;
    if (!s || !Ps || !day) return;
    for (let q = 0; q < Q; q++) {
      const o = q * k * k, at = q * k, { G, left } = this.part(Ps, q);
      const by = Float64Array.from({ length: k }, (_, i) => c[at + i] - s[at + i]);
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) s[at + i] += G[i * k + j] * by[j];
      Ps.set(left, o);
      for (let i = 0; i < k; i++) c[at + i] = s[at + i];
      for (let i = 0; i < k * k; i++) P[o + i] = Ps[o + i] + day[o + i];
    }
  }
  /** Today's place is the sum of two, unsure by Ps and by E this morning. Of one of them, A: how much of what is seen of the sum is its, G, and how unsure it is now. */
  private part(A: ArrayLike<number>, q: number): { G: Float64Array; left: Float64Array } {
    const { Ps, P, ways: { k, day } } = this, o = q * k * k, F = Float64Array.from({ length: k * k }, (_, i) => Ps![o + i] + day![o + i]), L = chol(F, k);
    const G = new Float64Array(k * k), y = new Float64Array(k), GD = new Float64Array(k * k), left = new Float64Array(k * k);
    // a row of G is what F makes into a row of A
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) y[j] = A[o + i * k + j];
      down(L, k, y);
      up(L, k, y);
      G.set(y, i * k);
    }
    for (let i = 0; i < k * k; i++) F[i] -= P[o + i];
    for (let i = 0; i < k; i++)
      for (let m = 0; m < k; m++) {
        const g = G[i * k + m];
        for (let j = 0; j < k; j++) GD[i * k + j] += g * F[m * k + j];
      }
    for (let i = 0; i < k; i++)
      for (let j = 0; j <= i; j++) {
        let a = A[o + i * k + j];
        for (let m = 0; m < k; m++) a -= GD[i * k + m] * G[j * k + m];
        left[i * k + j] = left[j * k + i] = a;
      }
    return { G, left };
  }
  /** The same, as it will be when another day begins: where they are whatever day it is, as far as is known by now. */
  lasting(): Place {
    const p = new Place(this.ways);
    p.c.set(this.c), p.P.set(this.P), p.s?.set(this.s!), p.Ps?.set(this.Ps!);
    p.anotherDay();
    return p;
  }

  /** In how many ways there is evidence of how they are today, whatever of it stays: tr(I - P (S + E)^-1), over the questions. */
  known(): number {
    const { k } = this.ways;
    return PARTS.reduce((s, _, q) => s + counted(this.P.subarray(q * k * k, (q + 1) * k * k), this.ways.rootFirst(q), k), 0);
  }
  /**
   * The two it is the sum of, each against how unsure it was before they were ever seen: in how many ways there is
   * evidence of who they are, and of what today brought. On the first day they add up to `known`; on later ones who they
   * are has the other days' evidence as well. Null where no days are told apart.
   */
  apart(): { who: number; today: number } | null {
    const { Ps, ways } = this, { k, day } = ways;
    if (!Ps || !day) return null;
    let who = 0, today = 0;
    for (let q = 0; q < Q; q++) (who += counted(this.part(Ps, q).left, ways.root(q), k)), (today += counted(this.part(day, q).left, chol(day.subarray(q * k * k, (q + 1) * k * k), k), k));
    return { who, today };
  }
  /** c' (S + E)^-1 c: how far from people in general, measured by how far people lie from them. About as many as there are numbers, for anybody who is fully known. */
  far(): number {
    const { k } = this.ways;
    return PARTS.reduce((s, _, q) => {
      const y = Float64Array.from(this.c.subarray(q * k, (q + 1) * k));
      down(this.ways.rootFirst(q), k, y);
      return s + y.reduce((a, v) => a + v * v, 0);
    }, 0);
  }
  /** How unsure a leaning is here, over all of them, at first and now: mean of D (S + E) D' and of D P D'. Not for the loop. */
  unsure(): { first: number; now: number } {
    const { k, out, first: spread } = this.ways, e = new Float32Array(out), d = new Float64Array(k);
    let first = 0, now = 0;
    PARTS.forEach((part, q) => {
      for (let o = PART[part].from; o < PART[part].to; o++) {
        e[o] = 1;
        this.back(q, e, o, o + 1, d);
        e[o] = 0;
        for (let i = 0, u = q * k * k; i < k; i++) for (let j = 0; j < k; j++, u++) (first += d[i] * spread[u] * d[j]), (now += d[i] * this.P[u] * d[j]);
      }
    });
    return { first: first / out, now: now / out };
  }

  /**
   * c and P, then s and Ps where days are told apart, then for each question what share of its ways there is evidence in
   * (which only this network could say): of who they are, where that is told apart, and else of all of it.
   */
  save(): Float32Array {
    const { c, P, s, Ps, ways } = this, { k } = ways, n = c.length + P.length, out = new Float32Array(n * (s ? 2 : 1) + Q);
    out.set(c);
    out.set(P, c.length);
    if (s && Ps) out.set(s, n), out.set(Ps, n + c.length);
    out.set(PARTS.map((_, q) => counted(Ps ? this.part(Ps, q).left : P.subarray(q * k * k, (q + 1) * k * k), ways.root(q), k) / k), out.length - Q);
    return out;
  }
  /** What was saved under a network that told no days apart, and now does, was all seen today. */
  static of(ways: Ways, f: Float32Array): Place {
    const p = new Place(ways), m = p.c.length, n = m + p.P.length, both = p.s && f.length === 2 * n + Q;
    if (f.length === n + Q || both) p.c.set(f.subarray(0, m)), p.P.set(f.subarray(m, n));
    if (both) p.s!.set(f.subarray(n, n + m)), p.Ps!.set(f.subarray(n + m, 2 * n));
    return p;
  }

  /**
   * The same somebody under a new shared network, whose ways are others: the place from which they lean, at the moments
   * kept, as they did (`z` those moments as the new network sees them, `lean` how they leant there, `n` how often each
   * was seen). Least squares with how people lie for a prior. Old evidence cannot grow by being read again: it ends as
   * sure as it was, `was` being what it was saved as. `stays`: whether that is how they lean whatever day it is, or how
   * they leant on the day it was saved.
   */
  static fit(ways: Ways, z: Float32Array, lean: Float32Array, n: ArrayLike<number>, was: Float32Array, stays = false, noise = 0.3): Place {
    const p = new Place(ways), { k, out, day } = ways, many = n.length, Z = many ? z.length / many : 0;
    const [m0, P0, first] = stays && p.s ? [p.s, p.Ps!, ways.spread] : [p.c, p.P, ways.first], root = (q: number) => (first === ways.first ? ways.rootFirst(q) : ways.root(q));
    const G = PARTS.map((_, q) => inverse(root(q), k)), R = PARTS.map(() => new Float64Array(k)), e = new Float32Array(out), d = new Float64Array(k);
    for (let m = 0; m < many; m++) {
      p.ask(z.subarray(m * Z, (m + 1) * Z));
      const w = Math.min(50, n[m]) / 50 / (noise * noise);
      PARTS.forEach((part, q) => {
        for (let o = PART[part].from; o < PART[part].to; o++) {
          e[o] = 1;
          p.back(q, e, o, o + 1, d);
          e[o] = 0;
          const y = w * lean[m * out + o];
          for (let i = 0, u = 0; i < k; i++) {
            const a = w * d[i];
            R[q][i] += y * d[i];
            for (let j = 0; j < k; j++) G[q][u++] += a * d[j];
          }
        }
      });
    }
    PARTS.forEach((_, q) => {
      const P = inverse(chol(G[q], k), k), share = Math.max(0, Math.min(1, was[was.length - Q + q] || 0));
      for (let i = 0; i < k; i++) {
        let s = 0;
        for (let j = 0; j < k; j++) s += P[i * k + j] * R[q][j];
        m0[q * k + i] = s;
      }
      for (let i = 0, o = q * k * k; i < k * k; i++, o++) P0[o] = share * P[i] + (1 - share) * first[o];
    });
    if (m0 === p.s) p.c.set(m0), p.P.set(P0.map((v, i) => v + day![i]));
    return p;
  }
}

// ── small linear algebra ────────────────────────────────────────────────────────
function chol(S: ArrayLike<number>, n: number): Float64Array {
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = S[i * n + j];
      for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k];
      L[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / L[j * n + j];
    }
  return L;
}
/** tr(I - P S^-1), S by its root: in how many ways less is known of somebody who is S from others than of one who is known to P. */
function counted(P: ArrayLike<number>, L: Float64Array, k: number): number {
  const y = new Float64Array(k);
  let t = 0;
  for (let c = 0; c < k; c++) {
    for (let i = 0; i < k; i++) y[i] = P[i * k + c];
    down(L, k, y);
    up(L, k, y);
    t += y[c];
  }
  return Math.max(0, k - t);
}
/** y <- L^-1 y, and y <- L'^-1 y. */
function down(L: Float64Array, n: number, y: Float64Array): void {
  for (let i = 0; i < n; i++) {
    let s = y[i];
    for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k];
    y[i] = s / L[i * n + i];
  }
}
function up(L: Float64Array, n: number, y: Float64Array): void {
  for (let i = n - 1; i >= 0; i--) {
    let s = y[i];
    for (let k = i + 1; k < n; k++) s -= L[k * n + i] * y[k];
    y[i] = s / L[i * n + i];
  }
}
/** (L L')^-1. */
function inverse(L: Float64Array, n: number): Float64Array {
  const out = new Float64Array(n * n), y = new Float64Array(n);
  for (let c = 0; c < n; c++) {
    y.fill(0);
    y[c] = 1;
    down(L, n, y);
    up(L, n, y);
    for (let i = 0; i < n; i++) out[i * n + c] = y[i];
  }
  return out;
}
/** A draw from how people lie: somebody who could be, and is nobody. */
export function somewhere(ways: Ways, gauss: () => number): Float32Array {
  const { k } = ways, c = new Float32Array(Q * k);
  for (let q = 0; q < Q; q++) {
    const L = ways.root(q), x = Float64Array.from({ length: k }, gauss);
    for (let i = 0; i < k; i++) for (let j = 0; j <= i; j++) c[q * k + i] += L[i * k + j] * x[j];
  }
  return c;
}

/**
 * Two directions across a place, for a drawing and for nothing else: in each question those along which people lie
 * furthest apart, every question counting alike and each direction measured by how far apart people lie along it. What
 * is drawn by them is a shadow of the point and has to be called one: most of where somebody is does not show in it.
 */
export function shadow(ways: Ways): (c: ArrayLike<number>) => [number, number] {
  const { k } = ways, along = [new Float64Array(Q * k), new Float64Array(Q * k)];
  for (let q = 0; q < Q; q++) {
    const S = Float64Array.from(ways.spread.subarray(q * k * k, (q + 1) * k * k));
    for (let a = 0; a < 2; a++) {
      let v = Float64Array.from({ length: k }, (_, i) => Math.cos(1 + i * (a + 1))), len = 1;
      for (let n = 0; n < 400; n++) {
        const w = new Float64Array(k);
        for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) w[i] += S[i * k + j] * v[j];
        len = Math.hypot(...w) || 1;
        v = w.map((x) => x / len);
      }
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) S[i * k + j] -= len * v[i] * v[j];
      // its sign is nobody's, so it is fixed here
      const sign = v[v.reduce((m, x, i) => (Math.abs(x) > Math.abs(v[m]) ? i : m), 0)] < 0 ? -1 : 1;
      for (let i = 0; i < k; i++) along[a][q * k + i] = (sign * v[i]) / Math.sqrt(len * Q);
    }
  }
  return (c) => along.map((v) => v.reduce((s, x, i) => s + x * c[i], 0)) as [number, number];
}
