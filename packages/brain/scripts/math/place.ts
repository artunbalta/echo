/**
 * How much of what a point learns is the village and not the person? (docs/MATH.md, 9.) If ten friends each come back to
 * their own village, whoever is least surprised by a second day may be recognising the place. Handing the days round does
 * not show it: the place goes round with the day. So here everybody's second day is walked in the village in which
 * SOMEBODY ELSE learned, and the point of whoever walked is set against the points of whoever learned there.
 *
 *   node --import tsx scripts/math/place.ts --records <folder> --keep <folder> [--weights <file>] [--people 40] [--cores 3]
 *
 * The new days are walked by the simulator (packages/sim, which must be built) and kept in --keep.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACKED, Whose, newTick, rng, unpack } from "../../src/index";
import { recordDay } from "../../../sim/src/record";
import { PEOPLE, W, arg, day, keep, liveWith, netWith, round, share } from "./common";

const KEEP = arg("keep", "");
if (!KEEP) throw new Error("--keep: a folder for the days walked");
const cells = new Map((JSON.parse(readFileSync(join(arg("records", ""), "index.json"), "utf8")).records as { seed: number; day: number; cell: string }[]).filter((e) => e.day === 1).map((e) => [e.seed, e.cell]));
/** Where each second day is walked: the village of the next one in the list who learned in another. */
const host = PEOPLE.map((s, i) => { for (let k = 1; k < PEOPLE.length; k++) { const o = PEOPLE[(i + k) % PEOPLE.length]; if (cells.get(o) !== cells.get(s)) return o; } throw new Error("one village only"); });
const walk = (s: number, at: number): string => join(KEEP, `p${s}-at-${at}.bin`);
type Job = { step: "walk" | "learn" | "judge"; i: number };
const point = (s: number): string => join(KEEP, `${W.version}-${s}.point`);
const held: ((z: Float32Array) => Float32Array)[] = [];
await (async () => {
  const work = ({ step, i }: Job): number[] => {
    const s = PEOPLE[i];
    if (step === "walk") return existsSync(walk(s, host[i])) || writeFileSync(walk(s, host[i]), recordDay(s, 3, 12, cells.get(host[i])!).bytes), [];
    if (step === "learn") {
      const live = liveWith();
      for (const r of day(s, 0)) live.step(r);
      return writeFileSync(point(s), new Uint8Array(live.save())), [];
    }
    const net = netWith();
    if (!held.length) for (const o of PEOPLE) { const b = readFileSync(point(o)), live = liveWith({ weights: net, learns: false, saved: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer }), p = live.point; p.leave(86400), held.push((z) => (p.ask(z), p.lean())); }
    const w = new Whose(net, held), b = readFileSync(walk(s, host[i])), d = new DataView(b.buffer, b.byteOffset, b.byteLength), r = newTick();
    for (let o = 0; o + PACKED <= b.length; o += PACKED) unpack(d, o, r), w.step(r);
    return PEOPLE.map((_, j) => w.total(j));
  };
  mkdirSync(KEEP, { recursive: true });
  const all = (step: Job["step"]) => share<Job, number[]>(import.meta.url, () => PEOPLE.map((_, i) => ({ step, i })), work);
  await all("walk"), await all("learn");
  const t = await all("judge"), n = PEOPLE.length, mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  // each day: how much less surprised than everybody who is neither, was the point of whoever walked, and were those that learned there
  const of = t.map((row, i) => {
    const here = cells.get(host[i])!, there = PEOPLE.flatMap((p, j) => (j !== i && cells.get(p) === here ? [j] : [])), rest = PEOPLE.flatMap((p, j) => (j !== i && cells.get(p) !== here ? [j] : []));
    return { i, there, rest, person: mean(rest.map((j) => row[j])) - row[i], village: mean(rest.map((j) => row[j])) - mean(there.map((j) => row[j])) };
  });
  // and of ten points (whoever walked, one who learned there, eight others): which fits best?
  const r = rng(1), DRAWS = 400;
  let own = 0, place = 0;
  for (const o of of) for (let d = 0; d < DRAWS; d++) {
    const pick = new Set<number>();
    while (pick.size < 8) pick.add(o.rest[Math.floor(r() * o.rest.length)]);
    const v = o.there[Math.floor(r() * o.there.length)], g = [o.i, v, ...pick], least = g.reduce((a, b) => (t[o.i][b] < t[o.i][a] ? b : a));
    if (least === o.i) own++;
    else if (least === v) place++;
  }
  const tell = (a: number[]) => { const m = mean(a), se = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1) / n); return { bitsADay: round(m, 1), se: round(se, 1), up: a.filter((v) => v > 0).length }; };
  const found = { people: n, person: tell(of.map((o) => o.person)), village: tell(of.map((o) => o.village)), ofTen: { whoeverWalked: round(own / DRAWS / n, 3), whoeverLearnedThere: round(place / DRAWS / n, 3), luck: 0.1 } };
  console.log(JSON.stringify(found, null, 1));
  keep("place", found);
})();
