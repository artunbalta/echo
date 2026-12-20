/**
 * How far apart the rows of two answers to one question can lie (docs/MATH.md, 6): that, squared, is what the cost of a step
 * grows with. Two classes are sqrt(2) apart; two things or two acts as far as their descriptions are.
 *
 *   node --import tsx scripts/math/rows.ts [--records <folder> --weights <file>]
 */
import { ACT_PSI, CHI, PSI } from "../../src/index";
import { PEOPLE, keep, mean, moments, netWith, pct, round } from "./common";

const net = netWith(), all: Record<"look" | "goal" | "act", number[]> = { look: [], goal: [], act: [] };
for (const seed of PEOPLE) for (const { sight: s, chi } of moments(net, seed, 0, 50)) {
  const thing = (i: number) => chi.subarray(i * CHI, (i + 1) * CHI), act = (i: number) => ACT_PSI.subarray((s.pairAct[i] - 1) * PSI, s.pairAct[i] * PSI);
  const apart = (a: Float32Array, b: Float32Array) => { let d = 0; for (let j = 0; j < a.length; j++) d += (a[j] - b[j]) ** 2; return d; }, long = (a: Float32Array) => { let d = 0; for (const v of a) d += v * v; return d; };
  const widest = (n: number, row: (i: number) => Float32Array) => { let m = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) m = Math.max(m, apart(row(i), row(j))); return m; };
  if (s.n) { let w = widest(s.n, thing); for (let i = 0; i < s.n; i++) w = Math.max(w, 1 + long(thing(i))); all.look.push(w), all.goal.push(Math.max(2, w)); }
  if (s.pairs > 1) all.act.push(widest(s.pairs, act));
}
const found = Object.fromEntries(Object.entries(all).map(([q, v]) => [q, { moments: v.length, mean: round(mean(v), 1), of95: round(pct(v, 0.95), 1), most: round(Math.max(...v), 1) }]));
for (const [q, v] of Object.entries(found)) console.log(q, `the widest two rows lie ${v.mean} apart, squared, on average; ${v.of95} at the 95th of a hundred moments; ${v.most} at most (two classes: 2)`);
keep("rows", found);
