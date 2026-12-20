/**
 * The shared network: what people in general do next (section 6). Forward only, plain loops, no library, so the
 * browser's worker, the room server and the headless village compute the same numbers. It never changes while
 * someone plays: what learns live is the point (point.ts). It is trained by train/train.py, and tests/parity.test.ts
 * holds the two to 1e-5 of each other.
 *
 *   body and eye, now and six times back ─► 96 ─► 64 ┐
 *   hour, weather, ground ─► 32 ─► 16                ├─► 128 (SiLU) ─► 64 (tanh) = z, "what kind of moment this is"
 *   things ─► shared 48 ─► 32 ─► two looks over them ┘
 *
 * From z: where the body is in a second (A), where the eye goes and to what (B), the rate of every act that could
 * begin now (C), where it is headed (D), and how it is with people (E).
 */
import type { Compiled } from "./compile.js";
import { BODY, NUM, PLACE, type Enc } from "./encode.js";
import { A, B, E, PAIRS, SECTORS } from "./heads.js";
import { ACT_PSI, GROUP_COUNT, PSI, actNo, groupOf } from "./kinds.js";
import { HEAD, O, SIZE, THINGS } from "./tick.js";
import type { Look, Ways } from "./ways.js";

export const Z = 64;
const TOK = 32;
const KIND_EMB = 8;
export const TOKEN_IN = GROUP_COUNT + KIND_EMB + NUM;
/** What is said of a goal: sine and cosine of the way to it, two nearnesses, and that there is one. */
export const GOAL = 5;

export interface Weights {
  version: string;
  /** What it was trained on, in plain words; shown wherever its numbers are. */
  from: string;
  made: string;
  mats: Record<string, { shape: number[]; data: string }>;
  /** The kernel's width, found on people kept apart from the training; and how fast the half without an end goes: Bayes' first step for people who lie `LOOK.free` apart in it (docs/MATH.md, 14.10). */
  hyper: Hyper;
  measured?: unknown;
  /** The copy of the point of somebody invented it never learned from (scripts/other.ts): whom a person's own point has to beat before anything is said of knowing them. */
  other?: Compiled;
}
/**
 * See point.ts for what each does. The last three say how much faster or slower a question teaches than the body does:
 * a goal lasts half a minute, so thirty moments in a row have one answer between them and each must count for less.
 */
export interface Hyper {
  l2: number;
  s2: number;
  slow: number;
  fast: number;
  every: number;
  act: number;
  goal: number;
  people: number;
  /** Where the network was trained to know how people differ: other values than `LOOK` (ways.ts), if better ones were found. */
  look?: Partial<Look>;
}

const decode = (s: string): Float32Array => {
  const b = atob(s), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new Float32Array(u.buffer);
};
export const encodeF32 = (a: Float32Array): string => {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = "";
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};

/** What the network says of one moment. Kept in rings and written again: nothing here is allocated per tick. */
export interface Sight {
  /** The moment, and the same made even (mean 0, spread 1) for the kernel. */
  z: Float32Array;
  zn: Float32Array;
  /** Things as the network sees them, and as the point does. */
  tok: Float32Array;
  n: number;
  /** In general: scores, not yet probabilities. */
  a: Float32Array;
  jump: number;
  b: Float32Array;
  /** Look: none, then each thing. */
  look: Float32Array;
  /** Acts that could begin now: log rates per second, which thing, which act. */
  pairs: number;
  rate: Float32Array;
  pairThing: Uint8Array;
  pairAct: Uint16Array;
  /** Goals: the sectors, then each thing. */
  goal: Float32Array;
  e: Float32Array;
}
export const newSight = (): Sight => ({
  z: new Float32Array(Z), zn: new Float32Array(Z), tok: new Float32Array(THINGS * TOK), n: 0,
  a: new Float32Array(A), jump: 0, b: new Float32Array(B), look: new Float32Array(1 + THINGS),
  pairs: 0, rate: new Float32Array(PAIRS), pairThing: new Uint8Array(PAIRS), pairAct: new Uint16Array(PAIRS),
  goal: new Float32Array(SECTORS + THINGS), e: new Float32Array(E),
});

const silu = (v: number): number => v / (1 + Math.exp(-v));

export class Net {
  readonly version: string;
  readonly from: string;
  readonly hyper: Hyper;
  readonly w: Record<string, Float32Array> = {};
  /** What people differ in, if it was trained to know (ways.ts); read once, by `Ways.of`. */
  ways?: Ways | null;
  /** What the last moment seen left in it, layer by layer: for pictures (picture.ts). */
  readonly held = { body: new Float32Array(BODY), body1: new Float32Array(96), join: new Float32Array(64 + 16 + 2 * TOK), trunk: new Float32Array(128), z: new Float32Array(Z), weighed: new Float32Array(THINGS) };
  private h1 = this.held.body1;
  private h2 = new Float32Array(64);
  private p1 = new Float32Array(32);
  private t1 = new Float32Array(48);
  private tin = new Float32Array(TOKEN_IN);
  private join = this.held.join;
  private k1 = this.held.trunk;
  private q = new Float32Array(2 * TOK);
  private s1 = new Float32Array(48);
  private pin = new Float32Array(Z + TOK + PSI);
  private gin = new Float32Array(Z + GOAL);
  private zc = new Float32Array(48);

  constructor(readonly weights: Weights) {
    this.version = weights.version;
    this.from = weights.from;
    this.hyper = weights.hyper;
    for (const [k, m] of Object.entries(weights.mats)) {
      const a = decode(m.data);
      if (a.length !== m.shape.reduce((x, y) => x * y, 1)) throw new Error(`weights ${k}: ${a.length} numbers for ${m.shape}`);
      this.w[k] = a;
    }
  }

  /** out = x W' + b; W is kept row by row for each output, as the trainer writes it. */
  private lin(name: string, x: Float32Array, nIn: number, out: Float32Array, nOut: number): void {
    const W = this.w[name + ".weight"], b = this.w[name + ".bias"];
    let j = 0;
    // eight rows side by side: each is still added up in its own order, so every number is the same to the last bit,
    // and a moment is seen in not much more than half the time
    for (; j + 8 <= nOut; j += 8) {
      const o = j * nIn, o1 = o + nIn, o2 = o1 + nIn, o3 = o2 + nIn, o4 = o3 + nIn, o5 = o4 + nIn, o6 = o5 + nIn, o7 = o6 + nIn;
      let a = b[j], c = b[j + 1], d = b[j + 2], e = b[j + 3], f = b[j + 4], g = b[j + 5], h = b[j + 6], k = b[j + 7];
      for (let i = 0; i < nIn; i++) {
        const v = x[i];
        a += W[o + i] * v;
        c += W[o1 + i] * v;
        d += W[o2 + i] * v;
        e += W[o3 + i] * v;
        f += W[o4 + i] * v;
        g += W[o5 + i] * v;
        h += W[o6 + i] * v;
        k += W[o7 + i] * v;
      }
      out[j] = a;
      out[j + 1] = c;
      out[j + 2] = d;
      out[j + 3] = e;
      out[j + 4] = f;
      out[j + 5] = g;
      out[j + 6] = h;
      out[j + 7] = k;
    }
    for (let u = j * nIn; j < nOut; j++) {
      let s = b[j];
      for (let i = 0; i < nIn; i++) s += W[u++] * x[i];
      out[j] = s;
    }
  }
  private act(x: Float32Array, n: number): void {
    for (let i = 0; i < n; i++) x[i] = silu(x[i]);
  }

  /**
   * See one moment. `row` gives the acts that can be begun now (each thing's verb bits). `goals` false: where they would
   * head is not asked, which is a quarter of the work, for whoever has their way already (a villager, C121).
   */
  see(e: Enc, row: Float32Array, s: Sight, goals = true): Sight {
    const { h1, h2, p1, t1, tin, join, k1, q, s1, pin } = this;
    this.held.body.set(e.body);
    this.held.weighed.fill(0);
    this.lin("body.0", e.body, BODY, h1, 96);
    this.act(h1, 96);
    this.lin("body.2", h1, 96, h2, 64);
    this.act(h2, 64);
    for (let i = 0; i < 64; i++) join[i] = h2[i];
    this.lin("place.0", e.place, PLACE, p1, 32);
    this.act(p1, 32);
    const place = join.subarray(64, 80);
    this.lin("place.2", p1, 32, place, 16);
    this.act(place, 16);

    // things: one small network for all of them, then two looks over what it made, asked by the body
    const n = (s.n = e.n), emb = this.w["kind.weight"], tok = s.tok;
    for (let i = 0; i < n; i++) {
      const k = e.kinds[i], g = groupOf(k);
      for (let j = 0; j < GROUP_COUNT; j++) tin[j] = j === g ? 1 : 0;
      for (let j = 0; j < KIND_EMB; j++) tin[GROUP_COUNT + j] = emb[k * KIND_EMB + j];
      for (let j = 0; j < NUM; j++) tin[GROUP_COUNT + KIND_EMB + j] = e.things[i * NUM + j];
      this.lin("thing.0", tin, TOKEN_IN, t1, 48);
      this.act(t1, 48);
      const o = tok.subarray(i * TOK, (i + 1) * TOK);
      this.lin("thing.2", t1, 48, o, TOK);
      this.act(o, TOK);
    }
    this.lin("ask", h2, 64, q, 2 * TOK);
    for (let a = 0; a < 2; a++) {
      const o = 80 + a * TOK;
      join.fill(0, o, o + TOK);
      if (!n) continue;
      let top = -Infinity, sum = 0;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let j = 0; j < TOK; j++) v += q[a * TOK + j] * tok[i * TOK + j];
        this.att[i] = v / Math.sqrt(TOK);
        if (this.att[i] > top) top = this.att[i];
      }
      for (let i = 0; i < n; i++) sum += this.att[i] = Math.exp(this.att[i] - top);
      for (let i = 0; i < n; i++) {
        const v = this.att[i] / sum;
        this.held.weighed[i] += v / 2;
        for (let j = 0; j < TOK; j++) join[o + j] += v * tok[i * TOK + j];
      }
    }
    this.lin("trunk.0", join, join.length, k1, 128);
    this.act(k1, 128);
    const z = s.z;
    this.lin("trunk.2", k1, 128, z, Z);
    const mean = this.w["z.mean"], sd = this.w["z.sd"];
    for (let i = 0; i < Z; i++) {
      z[i] = Math.tanh(z[i]);
      s.zn[i] = (z[i] - mean[i]) / sd[i];
    }
    this.held.z.set(z);

    this.lin("a", z, Z, s.a, A);
    this.lin("jump", z, Z, this.one, 1);
    s.jump = this.one[0];
    this.lin("b", z, Z, s.b, B);
    this.lin("e", z, Z, s.e, E);

    // pointers: a score for each thing, against "none of them" or against places
    for (let j = 0; j < Z; j++) pin[j] = z[j];
    this.lin("look.none", z, Z, s.look, 1);
    if (goals) this.lin("goal.place", z, Z, s.goal, SECTORS);
    else s.goal.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < TOK; j++) pin[Z + j] = tok[i * TOK + j];
      this.lin("look.0", pin, Z + TOK, s1, 32);
      this.act(s1, 32);
      this.lin("look.2", s1, 32, this.one, 1);
      s.look[1 + i] = this.one[0];
      if (!goals) continue;
      this.lin("goal.0", pin, Z + TOK, s1, 32);
      this.act(s1, 32);
      this.lin("goal.2", s1, 32, this.one, 1);
      s.goal[SECTORS + i] = this.one[0];
    }

    // acts: every verb of every thing that can be done now has a rate
    s.pairs = 0;
    for (let i = 0; i < n; i++) {
      const bits = row[HEAD + i * SIZE + O.verbs];
      if (!bits) continue;
      const k = e.kinds[i];
      for (let j = 0; j < TOK; j++) pin[Z + j] = tok[i * TOK + j];
      for (let v = 0; v < 8 && s.pairs < PAIRS; v++) {
        if (!((bits >> v) & 1)) continue;
        const act = actNo(k, v);
        if (!act) continue;
        for (let j = 0; j < PSI; j++) pin[Z + TOK + j] = ACT_PSI[(act - 1) * PSI + j];
        this.lin("act.0", pin, Z + TOK + PSI, s1, 48);
        this.act(s1, 48);
        this.lin("act.2", s1, 48, this.one, 1);
        s.rate[s.pairs] = this.one[0];
        s.pairThing[s.pairs] = i;
        s.pairAct[s.pairs++] = act;
      }
    }
    return s;
  }
  private att = new Float32Array(THINGS);
  private one = new Float32Array(1);

  /**
   * How knowing where one is going bends the next second (10.1: the target is drawn given the goal). Added to A's
   * scores. `bearing` is to the next corner of the way there, `distM` to the goal itself.
   */
  bend(z: Float32Array, bearing: number, distM: number, out: Float32Array): Float32Array {
    const g = this.gin;
    for (let i = 0; i < Z; i++) g[i] = z[i];
    g[Z] = Math.sin(bearing);
    g[Z + 1] = Math.cos(bearing);
    g[Z + 2] = Math.exp(-distM / 3);
    g[Z + 3] = Math.exp(-distM / 15);
    g[Z + 4] = 1;
    this.lin("bend.0", g, Z + GOAL, this.zc, 48);
    this.act(this.zc, 48);
    this.lin("bend.2", this.zc, 48, out, A);
    return out;
  }

  /** How many numbers the shared network has. */
  get size(): number {
    let n = 0;
    for (const [k, m] of Object.entries(this.w)) if (!k.startsWith("z.")) n += m.length;
    return n;
  }
}

/** An untrained network of the right shape: for tests, and for measuring what training adds. */
export function blankWeights(seed = 1): Weights {
  const mats: Weights["mats"] = {};
  let a = seed >>> 0;
  const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5) * 2;
  const put = (k: string, shape: number[], scale: number) => {
    mats[k] = { shape, data: encodeF32(Float32Array.from({ length: shape.reduce((x, y) => x * y, 1) }, () => r() * scale)) };
  };
  const lin = (k: string, i: number, o: number) => (put(k + ".weight", [o, i], Math.sqrt(3 / i)), put(k + ".bias", [o], 0));
  lin("body.0", BODY, 96), lin("body.2", 96, 64), lin("place.0", PLACE, 32), lin("place.2", 32, 16);
  put("kind.weight", [256, KIND_EMB], 0.3);
  lin("thing.0", TOKEN_IN, 48), lin("thing.2", 48, TOK), lin("ask", 64, 2 * TOK), lin("trunk.0", 144, 128), lin("trunk.2", 128, Z);
  put("z.mean", [Z], 0);
  mats["z.sd"] = { shape: [Z], data: encodeF32(new Float32Array(Z).fill(1)) };
  lin("a", Z, A), lin("jump", Z, 1), lin("b", Z, B), lin("e", Z, E), lin("look.none", Z, 1), lin("goal.place", Z, SECTORS);
  lin("look.0", Z + TOK, 32), lin("look.2", 32, 1), lin("goal.0", Z + TOK, 32), lin("goal.2", 32, 1);
  lin("act.0", Z + TOK + PSI, 48), lin("act.2", 48, 1), lin("bend.0", Z + GOAL, 48), lin("bend.2", 48, A);
  return { version: "blank", from: "nothing: random numbers", made: "", mats, hyper: { l2: 40, s2: 1, slow: 0.05, fast: 0.01, every: 0.002, act: 0.5, goal: 0.1, people: 1 } };
}
