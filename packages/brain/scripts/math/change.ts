/**
 * Learning more from changes without bending the chances (docs/MATH.md, 4). Done rightly, the weight 0.6 leaves nearly
 * nothing of itself where hardly anything changes. What the owner's instruction wants, that a change teaches more, can be
 * had another way: a surprise is the sum of WHETHER something changed and WHICH change it was, each of which is nothing
 * on average where the guess is right. So the second may count `times` as much, and the chances stay true.
 *
 *   node --import tsx scripts/math/change.ts [--records <folder> --weights <file>]
 */
import { A, AT, B, SAME_W, type Live, type Part } from "../../src/index";
import { PEOPLE, both, keep, lines, share, twoDays, type TwoDays } from "./common";

const TIMES = [1, 2, 3];
const found = await share<{ times: number; seed: number }, TwoDays>(import.meta.url, () => TIMES.flatMap((times) => PEOPLE.map((seed) => ({ times, seed }))), ({ times, seed }) => {
  const { still, on } = twoDays(seed, {}, undefined, (live) => counting(live, times));
  return { still, on };
});

/** From here on, which change it was counts so many times as much as whether there was one. */
function counting(live: Live, times: number): void {
  const p = live.point, push = Object.getPrototypeOf(p).push.bind(p) as typeof p.push;
  // the rows of the body and of the turns of the eye are classes: their surprise can be taken apart after the fact.
  // e = rho (whether) + (which); the class "as it was" holds -rho p_c (changed) or rho (1 - p_c) (not), and "which" is nothing there
  const apart = (e: Float32Array, from: number, n: number, cur: number, p1: Float32Array): void => {
    const q = 1 - p1[cur], rho = SAME_W / (1 - (1 - SAME_W) * p1[cur]), changed = e[from + cur] < 0;
    if (!changed) return;
    for (let i = 0; i < n; i++) if (i !== cur) { const whether = rho * (1 - q) * (p1[i] / q); e[from + i] = whether + times * (e[from + i] - whether); }
  };
  if (times !== 1) {
    const labels = (live as unknown as { labels: { on: { soon: (i: number, t: unknown, w: { curA: number; curB: number }) => void } } }).labels, soon = labels.on.soon;
    let cur = { curA: 0, curB: 0 };
    labels.on.soon = (i, t, w) => ((cur = w), soon(i, t, w));
    p.push = (z: Float32Array, e: Float32Array, part: Part, w = 1, drawn: Float32Array | null = null) => {
      if (part === "body") { const g = (live as unknown as { scratch: { a: Float32Array; b: Float32Array } }).scratch; apart(e, AT.a, A, cur.curA, g.a), apart(e, AT.b, B, cur.curB, g.b); }
      return push(z, e, part, w, drawn);
    };
  }
}
const of = (i: number) => found.slice(i * PEOPLE.length, (i + 1) * PEOPLE.length);
TIMES.forEach((times, i) => console.log(`which change it was, counted ${times} times` + lines(of(i))));
keep("change", TIMES.map((times, i) => ({ times, ...both(of(i)) })));
