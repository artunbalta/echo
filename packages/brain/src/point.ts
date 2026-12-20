/**
 * The point: a person, as one place in a space with no last dimension (section 7, C118).
 *
 *   what they do  =  what people in general do  +  b  +  h(z)
 *
 * h is a FUNCTION: for every kind of moment z, which way and how far this person leans from people in general. It
 * lives in the Hilbert space of the Gaussian kernel k(z, z') = exp(-|z - z'|^2 / 2 l^2), which has infinitely many
 * dimensions, none of which has a name. The whole person is one point of that space; "people in general" is zero.
 * There is no list of traits here, and there is nowhere to put one.
 *
 * h is the sum of two, as its kernel is (ways.ts): what other people have shown that people differ in, where a few
 * minutes say much, and the part without an end, which this file keeps, where anybody can go any way at all.
 *
 * HOW IT MOVES. Each moment is guessed, then seen, and the surprise e (what happened, less what was expected) pushes
 * the point by e times the function k(z, .): towards having expected it, here and in moments like this one, and
 * hardly at all in moments unlike it. That is gradient descent on the (weighted) surprise in the space itself, one step
 * a moment (docs/MATH.md, 3 proves it and 6 bounds what it can lose). No surprise, no movement.
 *
 * WHAT THE COMPUTER HOLDS. Infinitely many numbers cannot be kept; a sum of the moments that pushed can:
 * h = sum_j alpha_j k(z_j, .), at most CAP of them. A new moment that is nearly an old one (k > 0.8) adds its push to
 * that one, shrunk by k, which is the nearest that one can come to it by itself. When there is no room, whoever loses
 * least by leaving leaves, and leaves its share with its nearest. The space is endless, the evidence is not: the point
 * can go any way, and has gone only the ways something was seen.
 *
 * TWO SPEEDS. `slow` is who they are (half of it fades in 120 days), `fast` is today (half in 20 minutes, gone when
 * they leave). They add up.
 */
import { Z, type Hyper } from "./net.js";
import { AT, OUT, PART, type Part } from "./row.js";
import { LOOK, Place, type Ways } from "./ways.js";

export { AT, OUT, PART, type Part };

export const POINT = {
  cap: 512,
  /** Nearer than this, a new moment is an old one. */
  same: 0.8,
  slowHalfLifeS: 120 * 86400,
  fastHalfLifeS: 20 * 60,
  /** How unsure one second of one moment leaves us about a leaning there, squared: one look at an answer of chance p tells p (1 - p) of it, and 1/5 is that where p is between a quarter and three quarters. For `settle`. */
  noise: 5,
  /** A moment moves less the oftener it was seen, rate / sqrt(1 + n / wear): 0.7 of it after this many times, half after three times as many. */
  wear: 120,
  /** Away for longer than this, and when they come back it is another day. */
  nightS: 4 * 3600,
} as const;

const COUNTS = 4, DAY_S = 86400;

export interface SavedPoint {
  n: number;
  cap: number;
  seen: number;
  /** Version of the shared network z is written in: under another one these moments mean nothing. */
  net: string;
  z: Float32Array;
  slow: Float32Array;
  every: Float32Array;
  counts: Float32Array;
  /** Where they are along the ways people differ, how sure that is, and how they leant by it at each moment kept: whatever day it is, where days are told apart (`stays`). */
  place?: Float32Array;
  leant?: Float32Array;
  stays?: boolean;
}

export class Point {
  n = 0;
  /** Ticks learned from. */
  seen = 0;
  readonly cap: number;
  readonly z: Float32Array;
  readonly slow: Float32Array;
  readonly fast: Float32Array;
  /** slow + fast, kept added up: it is read on every tick. */
  private both: Float32Array;
  /** b: the leaning that is the same everywhere; its slow and fast halves and their sum. */
  readonly every = new Float32Array(OUT);
  private everyFast = new Float32Array(OUT);
  private everyBoth = new Float32Array(OUT);
  readonly counts: Float32Array;
  /** k(z, z_j) for the moment last asked about, and the nearest of them. */
  readonly k: Float32Array;
  near = -1;
  private inv: Float32Array | null = null;
  private invN = 0;
  /** tr(K (K + S)^-1), and the same along the ways people differ: in how many directions there is evidence. */
  ways = 0;
  /** Of who they are and of how they are today, each by itself; null where the network tells no days apart. */
  apart: { who: number; today: number } | null = null;
  private q2: number;
  private row = new Float32Array(OUT);
  /** Once the room has been full: how near each remembered moment's nearest other is, and which that is. */
  private beside: { k: Float32Array; at: Int32Array } | null = null;
  /** The half of the point that lies along the ways people differ; null under a network that was not taught them. */
  place: Place | null;

  constructor(readonly hyper: Hyper, cap: number = POINT.cap, ways: Ways | null = null) {
    this.cap = cap;
    this.place = ways && new Place(ways);
    this.z = new Float32Array(cap * Z);
    this.slow = new Float32Array(cap * OUT);
    this.fast = new Float32Array(cap * OUT);
    this.both = new Float32Array(cap * OUT);
    this.counts = new Float32Array(cap * COUNTS);
    this.k = new Float32Array(cap);
    this.q2 = 1 / (2 * hyper.l2);
  }

  /** How like each remembered moment this one is. */
  ask(z: Float32Array): void {
    const { n, k, q2 } = this, Zs = this.z;
    let best = -1, top = -1;
    for (let j = 0, u = 0; j < n; j++) {
      let d = 0;
      for (let i = 0; i < Z; i++) {
        const e = Zs[u++] - z[i];
        d += e * e;
      }
      const v = Math.exp(-d * q2);
      k[j] = v;
      if (v > top) (top = v), (best = j);
    }
    this.near = best;
    this.place?.ask(z);
  }

  /** The leanings at the moment last asked about, from `from` to `to`. Valid until the next call. */
  lean(from = 0, to: number = OUT): Float32Array {
    const row = this.own(from, to);
    this.place?.lean(from, to, row);
    return row;
  }
  /** The part of them that is this person's own way, and no way people in general differ. */
  own(from = 0, to: number = OUT): Float32Array {
    const { n, k, both, row } = this;
    for (let c = from; c < to; c++) row[c] = this.everyBoth[c];
    for (let j = 0; j < n; j++) {
      const v = k[j] * this.hyper.s2;
      if (v < 1e-4) continue;
      const o = j * OUT;
      for (let c = from; c < to; c++) row[c] += v * both[o + c];
    }
    return row;
  }

  /**
   * One step: e is the surprise along the part's leanings, at the moment `z` that was last asked about. `w` is how
   * much it weighs; `drawn` the rows that say how curved the loss is here, for the place's spread. Returns the
   * remembered moment it went into, for whoever keeps what belongs to it.
   */
  push(z: Float32Array, e: Float32Array, part: Part, w = 1, drawn: Float32Array | null = null): { at: number; fresh: boolean } {
    this.place?.push(part, e, drawn, w * (this.hyper.look?.[part] ?? LOOK[part]));
    const { from, to, count } = PART[part], h = this.hyper, gain = part === "body" ? 1 : h[part];
    const { slow, fast, both, every, everyFast, everyBoth } = this;
    let j = this.near, kk = j < 0 ? 0 : this.k[j], fresh = false;
    if (kk < POINT.same) {
      let free = this.n;
      if (free === this.cap) {
        let s = 0;
        for (let c = from; c < to; c++) s += e[c] * e[c];
        free = this.giveWay(s * ((h.slow + h.fast) * gain * w) ** 2 * (1 - kk * kk));
      } else this.n++;
      if (free >= 0) {
        (fresh = true), (kk = 1), (j = free);
        this.z.set(z, j * Z);
        slow.fill(0, j * OUT, (j + 1) * OUT);
        fast.fill(0, j * OUT, (j + 1) * OUT);
        both.fill(0, j * OUT, (j + 1) * OUT);
        this.counts.fill(0, j * COUNTS, (j + 1) * COUNTS);
        this.settleIn(j);
        this.near = j;
        this.k[j] = 1;
      }
    }
    const seen = this.counts[j * COUNTS + count]++;
    const rs = gain * h.slow * w * kk / Math.sqrt(1 + seen / POINT.wear), rf = gain * h.fast * w * kk, rb = gain * h.every * w;
    for (let c = from, o = j * OUT; c < to; c++) {
      const v = e[c];
      if (v === 0) continue;
      slow[o + c] += rs * v;
      fast[o + c] += rf * v;
      both[o + c] += (rs + rf) * v;
      every[c] += rb * v;
      everyFast[c] += rb * 0.5 * v;
      everyBoth[c] += rb * 1.5 * v;
    }
    return { at: j, fresh };
  }

  /**
   * There is no room for a moment unlike the others: somebody gives way. Whoever leaves leaves its share with its
   * nearest neighbour, shrunk by how near that is, so |alpha| sqrt(1 - k^2) is lost and no more (docs/MATH.md, 5). Whoever
   * loses least by it goes, and that may be the newcomer (`its`: what it would lose, squared), whose push then goes to
   * its own nearest. (Throwing out whoever holds least threw out the newest, again and again: after nine minutes in the
   * village a new kind of moment was remembered for a fifth of a second.) Returns the free place, or -1.
   */
  private giveWay(its: number): number {
    const { n, both, slow, fast, counts } = this, b = (this.beside ??= this.pairs());
    let least = its, j = -1;
    for (let i = 0; i < n; i++) {
      const lone = 1 - b.k[i] * b.k[i];
      let s = 0;
      for (let c = i * OUT, t = c + OUT; c < t; c++) s += both[c] * both[c];
      if (s * lone < least) (least = s * lone), (j = i);
    }
    if (j < 0) return -1;
    const to = b.at[j], f = b.k[j];
    for (let c = 0, o = j * OUT, q = to * OUT; c < OUT; c++) (slow[q + c] += f * slow[o + c]), (fast[q + c] += f * fast[o + c]), (both[q + c] += f * both[o + c]);
    for (let c = 0; c < COUNTS; c++) counts[to * COUNTS + c] += counts[j * COUNTS + c];
    return j;
  }
  private like(i: number, j: number): number {
    const { z } = this;
    let d = 0;
    for (let c = 0; c < Z; c++) d += (z[i * Z + c] - z[j * Z + c]) ** 2;
    return Math.exp(-d * this.q2);
  }
  private nearestOf(i: number, b: { k: Float32Array; at: Int32Array }): void {
    (b.k[i] = 0), (b.at[i] = i ? 0 : 1);
    for (let j = 0; j < this.n; j++) {
      if (j === i) continue;
      const v = this.like(i, j);
      if (v > b.k[i]) (b.k[i] = v), (b.at[i] = j);
    }
  }
  private pairs(): { k: Float32Array; at: Int32Array } {
    const b = { k: new Float32Array(this.cap), at: new Int32Array(this.cap) };
    for (let i = 0; i < this.n; i++) this.nearestOf(i, b);
    return b;
  }
  /** Somebody new sits at `j`, as like the others as `ask` has just found: who is whose nearest now. */
  private settleIn(j: number): void {
    const { beside: b, k, n } = this;
    if (!b) return;
    (b.k[j] = 0), (b.at[j] = j ? 0 : 1);
    for (let i = 0; i < n; i++) {
      if (i === j) continue;
      if (k[i] > b.k[j]) (b.k[j] = k[i]), (b.at[j] = i);
      if (b.at[i] === j) this.nearestOf(i, b);
      else if (k[i] > b.k[i]) (b.k[i] = k[i]), (b.at[i] = j);
    }
  }

  /** Time went by: both halves fade, each at its own rate. Call now and then; `seconds` since the last call. */
  fade(seconds: number): void {
    const s = 2 ** (-seconds / POINT.slowHalfLifeS), f = 2 ** (-seconds / POINT.fastHalfLifeS);
    for (let i = 0, m = this.n * OUT; i < m; i++) this.both[i] = (this.slow[i] *= s) + (this.fast[i] *= f);
    for (let c = 0; c < OUT; c++) this.everyBoth[c] = (this.every[c] *= s) + (this.everyFast[c] *= f);
    if (seconds) this.place?.fade(s);
  }
  /**
   * They were away for `seconds`: today is over, and they are the same person, though not quite as they were. Where the
   * network knows how much a day brings, another day begins after a night (ways.ts); where it does not, the longer it was
   * the less sure their place is.
   */
  leave(seconds: number = DAY_S): void {
    if (!this.place?.s) this.place?.loosen(1 - (1 - (this.hyper.look?.day ?? LOOK.day)) ** (Math.max(0, seconds) / DAY_S));
    else if (seconds >= POINT.nightS) this.place.anotherDay();
    this.fast.fill(0);
    this.everyFast.fill(0);
    this.fade(0);
  }

  /**
   * The Bayes side: K + S, S the noise each moment's number of visits leaves (the body's, which are nearly all of them),
   * inverted. From it, in how many directions there is evidence, and (`sure`) how well a kind of moment is known: near
   * enough for a picture and for holding back, not a promise (docs/MATH.md, 7). Some tens of milliseconds at 512: for
   * idle time, not for the loop.
   */
  settle(): number {
    const n = this.n;
    this.invN = n;
    const along = this.place?.known() ?? 0;
    this.apart = this.place?.apart() ?? null;
    if (!n) return (this.inv = null), (this.ways = along);
    // against how far people differ in this half: 1 where it is all there is, little where the ways say most of it
    const M = new Float64Array(n * n), noise = new Float64Array(n), Zs = this.z, apart = this.place ? (this.hyper.look?.free ?? LOOK.free) : 1;
    for (let i = 0; i < n; i++) {
      noise[i] = POINT.noise / apart / Math.max(1, this.counts[i * COUNTS] / 10);
      for (let j = 0; j <= i; j++) {
        let d = 0;
        for (let c = 0; c < Z; c++) d += (Zs[i * Z + c] - Zs[j * Z + c]) ** 2;
        M[i * n + j] = Math.exp(-d * this.q2);
      }
      M[i * n + i] += noise[i];
    }
    // M = L L', then L^-1 in place, then M^-1 = L^-T L^-1
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) {
        let s = M[i * n + j];
        for (let c = 0; c < j; c++) s -= M[i * n + c] * M[j * n + c];
        M[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / M[j * n + j];
      }
    for (let i = 0; i < n; i++) {
      const d = 1 / M[i * n + i];
      for (let j = 0; j < i; j++) {
        let s = 0;
        for (let c = j; c < i; c++) s -= M[i * n + c] * M[c * n + j];
        M[i * n + j] = s * d;
      }
      M[i * n + i] = d;
    }
    const inv = new Float32Array(n * n);
    let t = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) {
        let s = 0;
        for (let c = i; c < n; c++) s += M[c * n + i] * M[c * n + j];
        inv[i * n + j] = inv[j * n + i] = s;
        if (i === j) t += s * noise[i];
      }
    this.inv = inv;
    return (this.ways = along + n - t);
  }
  /**
   * How well moments like this one are known, 0..1: what of the first unsureness about somebody's leanings here is
   * gone. Near 0 the echo does as people in general do. The two halves count by how much people differ in each.
   */
  sure(z: Float32Array): number {
    this.ask(z);
    const own = this.sureOwn();
    if (!this.place) return own;
    const { first, now } = this.place.unsure(), free = this.hyper.look?.free ?? LOOK.free;
    return Math.max(0, Math.min(1, 1 - (now + free * (1 - own)) / (first + free)));
  }
  private sureOwn(): number {
    if (!this.inv) return 0;
    const n = this.invN, { k, inv } = this;
    let s = 0;
    for (let i = 0; i < n; i++) {
      if (k[i] < 1e-3) continue;
      let q = 0;
      for (let j = 0, o = i * n; j < n; j++) q += inv[o + j] * k[j];
      s += k[i] * q;
    }
    return Math.max(0, Math.min(1, s));
  }

  /**
   * How far the point is from people in general, in the space's own measure: |h|, where |h|^2 is the sum over its two
   * halves, each measured by how far apart people lie in it; the one leaning that is the same everywhere is left out. No
   * unit, no name, no meaning beyond "further".
   */
  size(): number {
    const n = this.n;
    let s = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) {
        let d = 0, a = 0;
        for (let c = 0; c < Z; c++) d += (this.z[i * Z + c] - this.z[j * Z + c]) ** 2;
        const k = Math.exp(-d * this.q2);
        if (k < 1e-3) continue;
        for (let c = 0; c < OUT; c++) a += this.both[i * OUT + c] * this.both[j * OUT + c];
        s += (i === j ? 1 : 2) * k * a;
      }
    return Math.sqrt(Math.max(0, s) / (this.place ? this.hyper.look?.free ?? LOOK.free : 1) + (this.place?.far() ?? 0));
  }

  /** A short name for exactly this point: two points have the same one only if every number is the same. */
  hash(): string {
    let a = 0x811c9dc5, b = 0x1b873593;
    const eat = (f: Float32Array, n: number) => {
      const u = new Uint32Array(f.buffer, f.byteOffset, n);
      for (let i = 0; i < n; i++) (a = Math.imul(a ^ u[i], 0x01000193)), (b = Math.imul(b ^ (u[i] >>> 7) ^ u[i], 0x85ebca6b) ^ (b >>> 13));
    };
    eat(this.z, this.n * Z), eat(this.slow, this.n * OUT), eat(this.fast, this.n * OUT), eat(this.every, OUT), eat(this.everyFast, OUT), eat(this.counts, this.n * COUNTS);
    // not the shares at the end of it, which are worked out from the rest and round differently once it has been written down
    if (this.place) eat(this.place.save(), (this.place.c.length + this.place.P.length) * (this.place.s ? 2 : 1));
    return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
  }

  /** What is kept: the slow half. Today is not (7.5). */
  save(net: string): SavedPoint {
    return { n: this.n, cap: this.cap, seen: this.seen, net, z: this.z.slice(0, this.n * Z), slow: this.slow.slice(0, this.n * OUT), every: this.every.slice(), counts: this.counts.slice(0, this.n * COUNTS), ...(this.place ? { place: this.place.save(), leant: this.leant(this.place.lasting()), stays: !!this.place.s } : {}) };
  }
  /** How a place leans at every moment kept: all that can be carried to another shared network, whose ways are others. */
  private leant(place: Place): Float32Array {
    const out = new Float32Array(this.n * OUT);
    for (let j = 0; j < this.n; j++) place.ask(this.z.subarray(j * Z, (j + 1) * Z)), place.lean(0, OUT, out.subarray(j * OUT, (j + 1) * OUT));
    return out;
  }
  /** `same`: whether the network is the one it was saved under. If not, `z` has been read again through the new one. */
  static of(s: SavedPoint, hyper: Hyper, cap: number = s.cap, ways: Ways | null = null, same = true): Point {
    const p = new Point(hyper, cap, ways);
    if (ways && s.place) p.place = same ? Place.of(ways, s.place) : Place.fit(ways, s.z, s.leant!, Float32Array.from({ length: s.n }, (_, j) => s.counts[j * COUNTS]), s.place, s.stays);
    p.n = Math.min(cap, s.n);
    p.seen = s.seen;
    p.z.set(s.z.subarray(0, p.n * Z));
    p.slow.set(s.slow.subarray(0, p.n * OUT));
    p.every.set(s.every);
    p.counts.set(s.counts.subarray(0, p.n * COUNTS));
    p.fade(0);
    return p;
  }
}
