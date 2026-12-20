/**
 * What the figures of the paper are drawn from (docs/paper/figures.py). Nobody in it is real.
 *
 *   node --import tsx scripts/figures.ts --records <folder> --keep <the folder of study.ts>
 *
 * Out come two small files beside the figures: everybody's second day asked of everybody's point (matrix.json), and one
 * moment of one invented walker at which the point says something else than people in general (moment.json). That moment
 * is looked for, among those where the walker then did what the point leaned to: it shows how the two are put together,
 * and is no measure of anything. The measures are in numbers.json.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { A, ASKED, Live, Net, HZ, rng } from "../src/index";
import { PEOPLE, W, arg, day } from "./math/common";

const KEEP = arg("keep", ""), OUT = arg("out", join(import.meta.dirname, "../../../docs/paper/figures"));
const files = readdirSync(KEEP), kept = (f: string) => JSON.parse(readFileSync(join(KEEP, f), "utf8"));
const N = PEOPLE.length, judged = PEOPLE.map((s) => files.find((f) => f.startsWith(`whole-12-${s}.of`))!);
const matrix = judged.map((f) => { const b: number[][] = kept(f).bits.slice(1), row = b.map((q) => q.reduce((s, v) => s + v, 0)), least = Math.min(...row); return row.map((v) => Math.round(v - least)); });
writeFileSync(join(OUT, "matrix.json"), JSON.stringify({ who: `${N} invented walkers whom the network had never seen`, network: W.version, rows: "second days", columns: "points, as the first day left them", unit: "bits more than the least surprised point of that day", bits: matrix }));
console.log("first in its row:", matrix.filter((r, i) => r[i] === 0).length, "of", N);

let best: { gap: number; of: object } | null = null;
for (const seed of PEOPLE.slice(0, 6)) {
  const b = readFileSync(join(KEEP, `whole-${seed}-12.point`));
  const live = new Live({ weights: new Net(W), rand: rng(1), saved: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, learns: false });
  live.point.leave(86400);
  let t = 0;
  for (const r of day(seed, 1)) {
    live.step(r), t++;
    if (t % 5 || t < 60 * HZ) continue;
    const due = live.report().due;
    if (!due || due.did < 1) continue;
    const gap = Math.log2(due.me[due.did] / due.general[due.did]), most = due.me.indexOf(Math.max(...due.me)), general = due.general.indexOf(Math.max(...due.general));
    if (most === due.did && general !== due.did && due.general[due.did] > 0.04 && due.general[0] < 0.5 && (!best || gap > best.gap)) best = { gap, of: { seed, second: t / HZ, did: due.did, me: [...due.me].map((v) => +v.toFixed(4)), general: [...due.general].map((v) => +v.toFixed(4)) } };
  }
}
if (!best) throw new Error("no such moment");
writeFileSync(join(OUT, "moment.json"), JSON.stringify({ who: "one invented walker, second day", classes: `${A}: standing, 16 ways to walk from straight ahead clockwise, 16 to run`, asked: ASKED[0], bitsLess: +best.gap.toFixed(2), ...best.of }));
console.log("a moment:", JSON.stringify(best));
