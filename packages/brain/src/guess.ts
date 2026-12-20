/**
 * From scores to a guess, from what happened to a surprise (sections 6, 7.2, 8).
 *
 * `guess` adds the point's leanings to the shared network's scores and turns them into distributions. `teach` is the
 * other way round: it compares a guess with what then happened and gives the surprise, along the point's own
 * leanings, for `Point.push`.
 *
 * CHANGE WEIGHS MORE, WITHOUT LYING ABOUT IT. Ten times a second the next moment is nearly always the last one
 * again, so moments in which something changed count 1 and the rest 0.6 (8.3). Done plainly, that teaches the point
 * that the odds of a change are 1/0.6 times what they are. So the same weights go into the guess the surprise is taken
 * from: p~_k = w_k p_k / sum, e = w_y (1[y] - p~). The place where the expected push is zero is then exactly the true
 * distribution, weights or no weights (docs/MATH.md, 4).
 */
import { NUM, type Enc } from "./encode.js";
import { A, B, B_STILL, CHI, E, E_AT, E_N, PAIRS, SECTORS } from "./heads.js";
import { ACT_PSI, GROUP_COUNT, KIND_HASH, KIND_NAME, PSI, groupOf } from "./kinds.js";
import type { Sight } from "./net.js";
import { AT, OUT } from "./point.js";
import { DT, THINGS } from "./tick.js";

/** Things as the point knows them: the group, eight plain facts, the kind's random name. */
export function describe(e: Enc, out: Float32Array): void {
  for (let i = 0; i < e.n; i++) {
    const o = i * CHI, t = i * NUM, k = e.kinds[i], g = groupOf(k), f = e.things;
    for (let j = 0; j < GROUP_COUNT; j++) out[o + j] = j === g ? 1 : 0;
    out[o + 14] = f[t + 4];
    out[o + 15] = f[t + 5];
    out[o + 16] = f[t + 12];
    out[o + 17] = f[t + 8];
    out[o + 18] = f[t + 15];
    out[o + 19] = f[t + 13];
    out[o + 20] = f[t + 10];
    out[o + 21] = f[t + 1];
    for (let j = 0; j < KIND_HASH; j++) out[o + 22 + j] = KIND_NAME[k * KIND_HASH + j] * 0.7;
  }
}

export interface Guess {
  a: Float32Array;
  jump: number;
  b: Float32Array;
  /** none, then each thing */
  look: Float32Array;
  /** Chance that nothing begins in this tick, then of each pair. */
  none: number;
  pair: Float32Array;
  /** Rate of each pair, per second, and their sum: for acting. */
  rate: Float32Array;
  total: number;
  goal: Float32Array;
  e: Float32Array;
}
export const newGuess = (): Guess => ({
  a: new Float32Array(A), jump: 0, b: new Float32Array(B), look: new Float32Array(1 + THINGS), none: 1, pair: new Float32Array(PAIRS),
  rate: new Float32Array(PAIRS), total: 0, goal: new Float32Array(SECTORS + THINGS), e: new Float32Array(E),
});

/** Scores to chances, in place, over [from, from + n). */
export function soft(p: Float32Array, from: number, n: number): void {
  let m = -Infinity, s = 0;
  for (let i = from; i < from + n; i++) if (p[i] > m) m = p[i];
  for (let i = from; i < from + n; i++) s += p[i] = Math.exp(p[i] - m);
  for (let i = from; i < from + n; i++) p[i] /= s;
}
const dot = (x: Float32Array, o: number, y: Float32Array, q: number, n: number): number => {
  let s = 0;
  for (let i = 0; i < n; i++) s += x[o + i] * y[q + i];
  return s;
};

/** The guess for one moment: people in general (`g` null), or this person (`g` the point's leanings there). */
export function guess(s: Sight, chi: Float32Array, g: Float32Array | null, out: Guess): Guess {
  for (let i = 0; i < A; i++) out.a[i] = s.a[i] + (g ? g[AT.a + i] : 0);
  soft(out.a, 0, A);
  out.jump = 1 / (1 + Math.exp(-(s.jump + (g ? g[AT.jump] : 0))));
  for (let i = 0; i < B; i++) out.b[i] = s.b[i] + (g ? g[AT.b + i] : 0);
  soft(out.b, 0, B);
  out.look[0] = s.look[0] + (g ? g[AT.lookNone] : 0);
  for (let i = 0; i < s.n; i++) out.look[1 + i] = s.look[1 + i] + (g ? dot(g, AT.look, chi, i * CHI, CHI) : 0);
  soft(out.look, 0, 1 + s.n);

  let total = 0;
  for (let k = 0; k < s.pairs; k++) total += out.rate[k] = Math.exp(Math.min(3, s.rate[k] + (g ? g[AT.rate] + dot(g, AT.act, ACT_PSI, (s.pairAct[k] - 1) * PSI, PSI) : 0)));
  out.total = total;
  out.none = Math.exp(-DT * total);
  for (let k = 0; k < s.pairs; k++) out.pair[k] = ((1 - out.none) * out.rate[k]) / total;

  for (let i = 0; i < SECTORS; i++) out.goal[i] = s.goal[i] + (g ? g[AT.place + i] : 0);
  for (let i = 0; i < s.n; i++) out.goal[SECTORS + i] = s.goal[SECTORS + i] + (g ? dot(g, AT.goal, chi, i * CHI, CHI) : 0);
  soft(out.goal, 0, SECTORS + s.n);

  for (let i = 0; i < E; i++) out.e[i] = s.e[i] + (g ? g[AT.e + i] : 0);
  for (let i = 0; i < 4; i++) soft(out.e, E_AT[i], E_N[i]);
  return out;
}

/** What happened, as far as it is known. -1 is "not known", and neither scored nor learned from. */
export interface Truth {
  a: number;
  jump: number;
  b: number;
  look: number;
  /** -1 unknown, 0 nothing begun, else the pair + 1 */
  act: number;
  goal: number;
  /** distance, side, wait, end */
  e: Int8Array;
}
export const newTruth = (): Truth => ({ a: -1, jump: -1, b: -1, look: -1, act: -1, goal: -1, e: new Int8Array(4).fill(-1) });

const FLOOR = 1e-6;
const bits = (p: number): number => -Math.log2(p > FLOOR ? p : FLOOR);
/** Surprise in bits, question by question. They are never added up across questions (8.2). */
export const bitsBody = (g: Guess, t: Truth): number => bits(g.a[t.a]) + bits(t.jump ? g.jump : 1 - g.jump);
export const bitsEye = (g: Guess, t: Truth): number => bits(g.b[t.b]) + bits(g.look[t.look]);
export const bitsAct = (g: Guess, t: Truth): number => bits(t.act ? g.pair[t.act - 1] : g.none);
export const bitsGoal = (g: Guess, t: Truth): number => bits(g.goal[t.goal]);
export const bitsPeople = (g: Guess, t: Truth): number => {
  let s = 0;
  for (let i = 0; i < 4; i++) if (t.e[i] >= 0) s += bits(g.e[E_AT[i] + t.e[i]]);
  return s;
};

/**
 * WHERE SOMETHING CHANGED, THE QUESTION IS WHICH CHANGE (8.3). Picking out the moments in which something changed and
 * scoring the whole guess there would be unfair to whoever is right: it rewards saying "change!" all the time, because
 * the moments in which that was wrong have been left out (the forecaster's dilemma; Lerch and others 2017). So the
 * surprise is split where it splits by itself,
 *
 *   -log p(y) = -log P(a change, or none)  +  [it changed] * -log p(y | it changed),
 *
 * and at a change only the second part is asked: given that they did something else, was it this? When it would come
 * is judged over all moments, where nothing is left out.
 */
const given = (p: Float32Array, n: number, y: number, cur: number): number => {
  let s = 0;
  for (let i = 0; i < n; i++) if (i !== cur) s += p[i];
  return -Math.log2(Math.max(FLOOR, p[y] / Math.max(1e-12, s)));
};
export const whichBody = (g: Guess, t: Truth, curA: number): number => given(g.a, A, t.a, curA);
export const whichEye = (g: Guess, t: Truth, n: number, curB: number, curLook: number): number =>
  (t.b !== curB ? given(g.b, B, t.b, curB) : 0) + (t.look !== curLook ? given(g.look, 1 + n, t.look, curLook) : 0);
export const whichAct = (g: Guess, t: Truth): number => bits(g.pair[t.act - 1] / Math.max(1e-12, 1 - g.none));
export const whichGoal = (g: Guess, t: Truth, n: number): number => given(g.goal, SECTORS + n, t.goal, 0);

/** What a moment in which nothing changed counts for. */
export const SAME_W = 0.6;

/**
 * For the spread of a place (ways.ts): rows of leanings whose squares add up to how curved the loss is. The body, the eye
 * and the acts are asked about ten times a second, and the surprise there would have been had one of the guess's own draws
 * come true is enough, one row: on average it is the same. A goal, and what happens with people, are asked about so
 * seldom that there is no average, and there every answer has its row, each by its chance: that is the curvature itself.
 */
export interface Dream {
  out: Float32Array;
  rand: () => number;
  tmp: Float32Array;
  /** Room for as many rows as any question has answers. */
  room: Float32Array;
}
export const newDream = (): Dream => {
  const room = new Float32Array(Math.max(SECTORS + THINGS, E) * OUT);
  return { out: room.subarray(0, OUT), rand: () => 0.5, tmp: new Float32Array(1 + THINGS + 64), room };
};
/** sqrt(p_y) (1[y] - p) over one softmax, for every answer y with a chance worth a row: their squares add up to diag p - p p'. */
function* answersOf(p: Float32Array, from: number, n: number, tmp: Float32Array): Generator<Float32Array> {
  for (let y = 0; y < n; y++) {
    const f = Math.sqrt(p[from + y]);
    if (f < 3e-3) continue;
    for (let i = 0; i < n; i++) tmp[i] = -f * p[from + i];
    tmp[y] += f;
    yield tmp;
  }
}

/**
 * e = w_y (1[y] - p~) over one softmax; `cur` is the class that would be "as it was". Returns w_y. `dream`, beginning
 * at `there`, gets sqrt(w_y) (1[y'] - p~) with y' drawn from p~: on average its square is the curvature of the loss.
 */
export function surprise(p: Float32Array, from: number, n: number, y: number, cur: number, out: Float32Array, at: number, dream?: Float32Array, there = at, u = 0): number {
  const wy = y === cur ? SAME_W : 1;
  const sum = cur >= 0 && cur < n ? 1 - (1 - SAME_W) * p[from + cur] : 1;
  for (let i = 0; i < n; i++) out[at + i] = -wy * ((i === cur ? SAME_W : 1) * p[from + i]) / sum;
  if (dream) {
    const f = 1 / Math.sqrt(wy);
    let k = 0, left = u * wy;
    while (k < n - 1 && (left += out[at + k]) > 0) k++;
    for (let i = 0; i < n; i++) dream[there + i] = f * out[at + i];
    dream[there + k] += wy * f;
  }
  out[at + y] += wy;
  return wy;
}

/** The surprise of the body and the eye, a second later. `curA`, `curB`, `curLook`: what going on as it was would have been. */
export function teachSoon(g: Guess, t: Truth, chi: Float32Array, n: number, curA: number, curB: number, curLook: number, out: Float32Array, tmp: Float32Array, dream?: Dream): void {
  const d = dream && (dream.out = dream.room.subarray(0, OUT)), r = dream?.rand ?? zero;
  out.fill(0, AT.a, AT.rate);
  d?.fill(0, AT.a, AT.rate);
  surprise(g.a, 0, A, t.a, curA, out, AT.a, d, AT.a, r());
  out[AT.jump] = t.jump - g.jump;
  if (d) d[AT.jump] = (r() < g.jump ? 1 : 0) - g.jump;
  surprise(g.b, 0, B, t.b, curB, out, AT.b, d, AT.b, r());
  surprise(g.look, 0, 1 + n, t.look, curLook, tmp, 0, dream?.tmp, 0, r());
  spread(tmp, 0, n, chi, out, AT.lookNone, AT.look);
  if (d) spread(dream!.tmp, 0, n, chi, d, AT.lookNone, AT.look);
}
const zero = (): number => 0;
/** The surprise over things, along the numbers a thing is described by. `none` is where the answer before the things goes, or -1. */
function spread(v: Float32Array, at: number, n: number, chi: Float32Array, out: Float32Array, none: number, to: number): void {
  if (none >= 0) out[none] = v[at++];
  for (let i = 0; i < n; i++) {
    const x = v[at + i];
    if (x) for (let j = 0; j < CHI; j++) out[to + j] += x * chi[i * CHI + j];
  }
}
/**
 * The surprise of an act, or of none: the gradient of the point process (6.1). Nothing begun says, for every act that
 * could have been, that its rate is a little lower than thought: forty seconds beside a well without drawing water are
 * four hundred such moments.
 */
export function teachAct(g: Guess, s: Sight, t: Truth, out: Float32Array, dream?: Dream): boolean {
  if (!s.pairs) return false;
  out.fill(0, AT.rate, AT.place);
  if (dream) {
    // nearly every tick nothing begins, and a draw would nearly always say so: instead the act that was likeliest to
    // begin, by its share, with the weight the whole tick has. On average it is the same curvature, with less chance in it.
    const d = (dream.out = dream.room.subarray(0, OUT)), f = Math.sqrt(DT * g.total);
    let k = 0, u = dream.rand() * g.total;
    while (k < s.pairs - 1 && (u -= g.rate[k]) > 0) k++;
    d.fill(0, AT.rate, AT.place);
    d[AT.rate] = f;
    for (let j = 0, o = (s.pairAct[k] - 1) * PSI; j < PSI; j++) d[AT.act + j] = f * ACT_PSI[o + j];
  }
  const q = 1 - g.none;
  for (let k = 0; k < s.pairs; k++) {
    const r = DT * g.rate[k];
    const v = t.act ? (t.act - 1 === k ? 1 : 0) - g.rate[k] / g.total + (q > 1e-12 ? (r * g.none) / q : g.rate[k] / g.total) : -r;
    out[AT.rate] += v;
    const o = (s.pairAct[k] - 1) * PSI;
    for (let j = 0; j < PSI; j++) out[AT.act + j] += v * ACT_PSI[o + j];
  }
  return true;
}
export function teachGoal(g: Guess, t: Truth, chi: Float32Array, n: number, out: Float32Array, tmp: Float32Array, dream?: Dream): void {
  const put = (v: Float32Array, to: Float32Array, o = 0): void => {
    to.fill(0, o + AT.place, o + AT.e);
    for (let i = 0; i < SECTORS; i++) to[o + AT.place + i] = v[i];
    spread(v, SECTORS, n, chi, to, -1, o + AT.goal);
  };
  surprise(g.goal, 0, SECTORS + n, t.goal, -1, tmp, 0);
  put(tmp, out);
  if (!dream) return;
  let rows = 0;
  for (const v of answersOf(g.goal, 0, SECTORS + n, dream.tmp)) put(v, dream.room, rows++ * OUT);
  dream.out = dream.room.subarray(0, rows * OUT);
}
export function teachPeople(g: Guess, t: Truth, out: Float32Array, dream?: Dream): void {
  out.fill(0, AT.e, OUT);
  let rows = 0;
  for (let i = 0; i < 4; i++) {
    if (t.e[i] < 0) continue;
    surprise(g.e, E_AT[i], E_N[i], t.e[i], -1, out, AT.e + E_AT[i]);
    if (!dream) continue;
    for (const v of answersOf(g.e, E_AT[i], E_N[i], dream.tmp)) {
      const o = rows++ * OUT;
      dream.room.fill(0, o + AT.e, o + OUT);
      for (let k = 0; k < E_N[i]; k++) dream.room[o + AT.e + E_AT[i] + k] = v[k];
    }
  }
  if (dream) dream.out = dream.room.subarray(0, rows * OUT);
}
export { B_STILL };
