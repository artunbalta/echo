/**
 * Does an echo move like the one it learned from? (docs/MATH.md, 10.) packages/sim/scripts/alike.ts lets echoes live and writes
 * nine plain facts of every walk: somebody's first day, their next day, their own echo's and the echo's of people in general.
 * Here they are counted, with what chance gives and how far the count can be trusted: people are left out one after another.
 *
 *   node --import tsx scripts/math/alike.ts --from <the file it wrote> [--mended 24]
 *
 * --mended: the first so many walkers are those the player was looked at and mended on; the rest are counted by themselves too.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { rng } from "../../src/index";
import { arg, keep, mean, round } from "./common";

interface Out { seed: number; first: number[]; next: number[]; echo: number[]; general: number[] }
const file = arg("from", ""), { made, names, people } = JSON.parse(readFileSync(file, "utf8")) as { made: string; names: string[]; people: Out[] };
type Of = (p: Out) => number[];
const sd = names.map((_, q) => { const x = people.map((p) => p.next[q]), m = mean(x); return Math.sqrt(mean(x.map((v) => (v - m) ** 2))) || 1; });
const far = (a: readonly number[], b: readonly number[], of: readonly number[]) => of.reduce((s, q) => s + ((a[q] - b[q]) / sd[q]) ** 2, 0);
const ALL = names.map((_, q) => q);
/** [whose next day][whose walk]: how far apart. */
const table = (of: Of, qs: readonly number[] = ALL) => people.map((p) => people.map((o) => far(of(o), p.next, qs)));
/** Of their own and one other's, how often is their own the nearer to somebody's next day? */
const nearer = (t: readonly (readonly number[])[], at = t.map((_, i) => i)): number => {
  let won = 0;
  for (const i of at) for (const j of at) if (j !== i) won += t[i][i] < t[i][j] ? 1 : t[i][i] === t[i][j] ? 0.5 : 0;
  return won / (at.length * (at.length - 1));
};
const told = (t: readonly (readonly number[])[]) => {
  const n = t.length, at = t.map((_, i) => i), share = nearer(t), less = at.map((k) => nearer(t, at.filter((i) => i !== k))), m = mean(less), w = 2.0 * Math.sqrt(((n - 1) / n) * less.reduce((s, v) => s + (v - m) ** 2, 0));
  // the walks handed round: how often is the share then at least as large?
  const r = rng(7), DRAWS = 4000;
  let as = 1;
  for (let d = 0; d < DRAWS; d++) {
    const to = at.slice();
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [to[i], to[j]] = [to[j], to[i]]; }
    let won = 0;
    for (const i of at) for (const j of at) if (j !== i) won += t[i][to[i]] < t[i][to[j]] ? 1 : 0;
    if (won / (n * (n - 1)) >= share - 1e-12) as++;
  }
  return { share: round(share, 3), low: round(share - w, 3), high: round(share + w, 3), luck: round(as / (DRAWS + 1), 5) };
};
const echo = told(table((p) => p.echo)), own = told(table((p) => p.first)), MENDED = Number(arg("mended", "24"));
const rest = people.flatMap((_, i) => (i >= MENDED ? [i] : [])), among = (of: Of) => { const t = table(of); return told(rest.map((i) => rest.map((j) => t[i][j]))); };
const found = {
  made, from: basename(file), facts: names.length, people: people.length, echo, own,
  nearerThanGeneral: people.filter((p) => far(p.echo, p.next, ALL) < far(p.general, p.next, ALL)).length,
  notMendedOn: { people: rest.length, echo: among((p) => p.echo), own: among((p) => p.first), nearerThanGeneral: rest.filter((i) => far(people[i].echo, people[i].next, ALL) < far(people[i].general, people[i].next, ALL)).length },
  each: Object.fromEntries(names.map((name, q) => [name, { person: round(mean(people.map((p) => p.next[q])), 3), echo: round(mean(people.map((p) => p.echo[q])), 3), general: round(mean(people.map((p) => p.general[q])), 3), nearer: { echo: round(nearer(table((p) => p.echo, [q])), 3), own: round(nearer(table((p) => p.first, [q])), 3) } }])),
};
console.log(`of two echoes their own is the nearer ${(100 * echo.share).toFixed(0)} in 100 [${(100 * echo.low).toFixed(0)}, ${(100 * echo.high).toFixed(0)}] (by chance as much: ${echo.luck}); of two people's first days ${(100 * own.share).toFixed(0)} [${(100 * own.low).toFixed(0)}, ${(100 * own.high).toFixed(0)}]; nearer than people in general ${found.nearerThanGeneral} of ${people.length}`);
console.log(`the ${rest.length} the player was not mended on: ${JSON.stringify(found.notMendedOn)}`);
for (const [k, v] of Object.entries(found.each)) console.log(`${k.padEnd(22)} people ${v.person}  echoes ${v.echo}  in general ${v.general}   their own is nearer: echo ${(100 * v.nearer.echo).toFixed(0)}, first day ${(100 * v.nearer.own).toFixed(0)}`);
keep("alike", found, "invented people of packages/sim, kept apart from the training, and the echoes of their points");
