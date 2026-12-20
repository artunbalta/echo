/**
 * The three tests with people in section 17 of the owner's document, and what luck alone would give them (docs/MATH.md, 9).
 * Everything here is counted; nothing is drawn by dice.
 *
 *   T3  of ten people's second days, how many are known again by the points of their first day? at least 5
 *   T4  in how many of ten people is the second day guessed better by their own point than by people in general? at least 9
 *   T5  a friend is shown two echoes and says which of them is the person: more often right than a coin, by a one-sided
 *       95 % bound (exact, over the friends' answers; one friend, one answer)
 *
 *   node --import tsx scripts/math/luck.ts
 */
import { keep, round } from "./common";

const choose = (n: number, k: number): number => { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); return c; };
const fact = (n: number): number => (n < 2 ? 1 : n * fact(n - 1));
const atLeast = (n: number, k: number, p: number): number => { let s = 0; for (let i = k; i <= n; i++) s += choose(n, i) * p ** i * (1 - p) ** (n - i); return s; };

// T3. Every second day has picked one point; shuffle whose day is whose. `parts`: how many days picked each point.
const rooks = (parts: number[]) => parts.reduce((e, m) => e.map((v, j) => v + (j ? e[j - 1] * m : 0)), [1, ...new Array(parts.length).fill(0)] as number[]);
const matched = (parts: number[], need: number, n: number): number => { const e = rooks(parts); let s = 0; for (let h = need; h <= parts.length; h++) for (let j = h; j <= parts.length; j++) s += (-1) ** (j - h) * Math.round(choose(j, h)) * e[j] * fact(n - j); return s; };
const partitions = (n: number, most = n): number[][] => (n ? Array.from({ length: Math.min(n, most) }, (_, i) => i + 1).flatMap((m) => partitions(n - m, m).map((p) => [m, ...p])) : [[]]);
const worst = (n: number, need: number): number => Math.max(...partitions(n).map((p) => matched(p, need, n))) / fact(n);
const t3 = { shuffled: Object.fromEntries([3, 4, 5, 6].map((k) => [k, round(worst(10, k), 7)])), coins: Object.fromEntries([3, 4, 5, 6].map((k) => [k, round(atLeast(10, k, 0.1), 7)])), power: Object.fromEntries([0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((p) => [p, round(atLeast(10, 5, p), 3)])) };
// with more people: the fewest that luck gives at most once in a hundred
const more = [12, 15, 20].map((n) => { let need = 1; while (worst(n, need) > 0.01) need++; return { people: n, need, luck: round(worst(n, need), 5), power: Object.fromEntries([0.2, 0.3, 0.5].map((p) => [p, round(atLeast(n, need, p), 3)])) }; });
// T4
const t4 = { chance: round(atLeast(10, 9, 0.5), 5), power: Object.fromEntries([0.6, 0.7, 0.8, 0.9, 0.95, 0.98].map((p) => [p, round(atLeast(10, 9, p), 3)])) };
// T5
const t5 = [10, 15, 20, 30, 40, 50, 60, 80, 100].map((n) => { let k = 0; while (atLeast(n, k, 0.5) > 0.05) k++; return { friends: n, atLeast: k, power: Object.fromEntries([0.6, 0.7, 0.8].map((p) => [p, round(atLeast(n, k, p), 3)])) }; });
console.log("T3, at least k of 10 by shuffling:", t3.shuffled, " as ten coins of 1 in 10:", t3.coins, "\n   shown at a true share of", t3.power, "\n   more people:", JSON.stringify(more));
console.log("T4, at least 9 of 10 by luck:", t4.chance, " shown at a true share of", t4.power);
console.log("T5, so many friends right to say they can tell:", JSON.stringify(t5));
keep("luck", { t3, more, t4, t5 }, "nobody: worked out, or drawn by lot");
