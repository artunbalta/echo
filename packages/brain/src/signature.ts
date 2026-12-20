/**
 * A short signature of a point (section 13.2): how it answers 256 moments that are the same for everybody, in 64 numbers.
 *
 * WHAT IT IS FOR. One question asked in the dark: does how somebody plays say anything about how they decide at work
 * (`@forenod/model` shadow.ts, docs/MODEL.md)? For that two people's points have to be laid side by side somewhere else
 * than in their browsers, and a point itself never goes anywhere for it.
 *
 * HOW. At each moment the point's answers are set beside those of people in general: for every chance p that becomes p',
 * sqrt(p') - sqrt(p). Squared and added up that is how far two answers lie apart in the one way that does not depend on
 * what they are answers to (Hellinger's), and no single answer, however unlikely, outweighs the rest. The thousands of
 * differences are then added up with signs drawn once and the same for everybody, which keeps how near and how far people
 * lie from one another and drops the rest (Johnson and Lindenstrauss 1984).
 *
 * NOTHING IN IT HAS A NAME, and somebody in general has nothing but zeros. It is as much theirs as the point is: two of one
 * person lie nearer than two of two (scripts/sign.ts measures how much), so whoever held two could tell that they are of
 * one person. It leaves the device only with a yes of its own and is gone with the no.
 *
 * The moments are invented walkers' (weights/moments.json, made by scripts/moments.ts): no tick of anybody real is in them.
 */
import type { Probe } from "./compile.js";
import { describe, guess, newGuess, type Guess } from "./guess.js";
import { CHI } from "./heads.js";
import { fnv, rng } from "./kinds.js";
import { readMoment } from "./moment.js";
import { newSight, type Net } from "./net.js";
import { THINGS } from "./tick.js";

export const MOMENTS = 256;
export const SIGNS = 64;
/** Signs are drawn for as many answers as there can be at one moment. */
const MOST = 512;

/** The fixed moments as this network sees them. */
export function sights(net: Net, moments: readonly string[]): Probe[] {
  return moments.map((text) => {
    const m = readMoment(text);
    if (!m) throw new Error("not a moment");
    const sight = newSight(), chi = new Float32Array(THINGS * CHI);
    net.see(m.enc, m.row, sight);
    describe(m.enc, chi);
    return { sight, chi };
  });
}

const signs: { [n: number]: Int8Array } = {};
/** +1 or -1 for each answer at one of the moments and each of the numbers: drawn from the moment's place in the list, for good. */
function signsOf(i: number): Int8Array {
  return (signs[i] ??= ((r) => Int8Array.from({ length: MOST * SIGNS }, () => (r() < 0.5 ? -1 : 1)))(rng(fnv(`signature:${i}`))));
}

/** The signature of whoever leans like this (`Point.ask` and `lean`, or a `Copy`'s `lean`). */
export function signature(lean: (z: Float32Array) => Float32Array, probes: readonly Probe[]): number[] {
  const out = new Float64Array(SIGNS), p = newGuess(), q = newGuess();
  probes.forEach(({ sight: s, chi }, i) => {
    const sign = signsOf(i);
    let at = 0;
    const add = (a: number, b: number) => {
      const d = Math.sqrt(Math.max(0, a)) - Math.sqrt(Math.max(0, b)), o = at++ * SIGNS;
      if (d) for (let j = 0; j < SIGNS; j++) out[j] += sign[o + j]! * d;
    };
    guess(s, chi, lean(s.zn), p), guess(s, chi, null, q);
    each(p, q, s.n, s.pairs, add);
  });
  const scale = 1 / Math.sqrt(SIGNS * Math.max(1, probes.length));
  return Array.from(out, (v) => Math.round(v * scale * 1e6) / 1e6);
}
/** Every chance there is in an answer, one after the other, beside the same one of the other answer. */
function each(p: Guess, q: Guess, n: number, pairs: number, add: (a: number, b: number) => void): void {
  for (let i = 0; i < p.a.length; i++) add(p.a[i]!, q.a[i]!);
  add(p.jump, q.jump), add(1 - p.jump, 1 - q.jump);
  for (let i = 0; i < p.b.length; i++) add(p.b[i]!, q.b[i]!);
  for (let i = 0; i <= n; i++) add(p.look[i]!, q.look[i]!);
  for (let i = 0; i < p.goal.length - THINGS + n; i++) add(p.goal[i]!, q.goal[i]!);
  for (let i = 0; i < p.e.length; i++) add(p.e[i]!, q.e[i]!);
  // which act, given that one begins: whether one does in this very tenth of a second is nearly always no
  for (let k = 0; k < pairs; k++) add(p.rate[k]! / p.total, q.rate[k]! / q.total);
}
