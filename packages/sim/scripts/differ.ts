/**
 * Do villagers differ from one another by about as much as invented people do (C121)?
 *
 *   node --import tsx packages/sim/scripts/differ.ts villagers <network.json>      about 40 s
 *   node --import tsx packages/sim/scripts/differ.ts walkers [how many, 64] [s]    about 2 min
 *
 * The same seven numbers are read off both while they are on their way somewhere: how often they stop, how much of the
 * time they stand, how long a stop lasts, how far the head is off the way, how much it swings, how much the body turns
 * and how uneven the pace is. Then how far apart people lie is set next to how far apart one person's days lie, and
 * everybody's other day is looked for among all the others. A villager has a plan to keep and a walker has none, so their
 * averages are not alike; what is asked is whether one can be told from another as well. A villager is on their way for
 * a few minutes of a day and a walker for most of it, and the longer somebody is watched the better they are known: the
 * last number watches each walker for only so many seconds of a day's walking, as long as a villager is to be seen.
 */
import { readFileSync } from "node:fs";
import { Net, T, newTick } from "@echo/brain";
import { CELLS, Lives, groundOf, invent, openVillage, sceneOf } from "../src/index.js";
import { Count, NAMES, dayOf, mean, whose, type Day } from "./count.js";

const what = process.argv[2], people: Day[][] = [], walked: number[] = [];
if (what === "villagers") {
  const net = new Net(JSON.parse(readFileSync(process.argv[3], "utf8")));
  for (const cell of [CELLS[0], CELLS[3], CELLS[7]]) {
    const by = new Map<string, Day[]>();
    let was: Lives | null = null;
    for (let day = 12480; day < 12484; day++) {
      const sc = sceneOf(groundOf(cell, day), "echo-dev", day), L: Lives = new Lives(sc, net, null, was);
      was = L;
      sc.plans.forEach((p, i) => {
        if (!by.has(p.person)) by.set(p.person, []);
        const day = dayOf(sc, L, i, (n) => void (n >= 600 && walked.push(n)));
        by.get(p.person)!.push(day);
      });
    }
    people.push(...by.values());
  }
} else {
  const row = newTick(), most = 10 * Number(process.argv[4] ?? Infinity);
  for (let seed = 5001; seed < 5001 + Number(process.argv[3] ?? 64); seed++)
    people.push([0, 1].map((d) => {
      const v = openVillage({ cell: CELLS[(seed * 7 + d * 3) % CELLS.length], day: 12480 + ((seed * 37 + d * 91) % 365), hour: 7 + ((seed * 7.3 + d * 5) % 11), seed }), b = v.body(), w = invent(seed).in(b, String(d)), c = new Count();
      for (let n = 0; n < 7200; n++) {
        v.tick();
        b.sense(row);
        w.tick(row);
        if (c.walk >= most) break;
        if (w.state === "go" && !b.aboard) c.tick(row[T.speed], b.heading, Math.max(-1.3, Math.min(1.3, row[T.yawRel])));
        else c.cut();
      }
      walked.push(c.walk);
      return c.out();
    }));
}

console.log(what, people.length, `on their way for ${(walked.sort((a, b) => a - b)[walked.length >> 1] / 10).toFixed(0)} s of a day, half of them longer`);
for (let q = 0; q < NAMES.length; q++) {
  let W = 0, free = 0;
  const means: number[] = [], ns: number[] = [];
  for (const p of people) {
    const v = p.map((d) => (d ? d[q] : NaN)).filter((x) => x === x);
    if (v.length < 2) continue;
    const m = mean(v);
    means.push(m), ns.push(v.length);
    for (const x of v) W += (x - m) ** 2;
    free += v.length - 1;
  }
  const within = Math.sqrt(W / free), m = mean(means), all = means.reduce((a, b) => a + (b - m) ** 2, 0) / (means.length - 1), between = Math.sqrt(Math.max(0, all - within ** 2 / mean(ns)));
  console.log(`  ${NAMES[q].padEnd(26)} mean ${m.toFixed(3).padStart(7)}   people apart ${between.toFixed(3)}   one person's days apart ${within.toFixed(3)}   ratio ${(between / within).toFixed(2)}   n ${means.length}`);
}
const w = whose(people);
console.log(`  whose other day it is: right ${w.right} of ${w.n}, among the first five ${w.five}, on average further than ${(100 * w.rank).toFixed(0)} in 100 of the others (chance: 50)`);
