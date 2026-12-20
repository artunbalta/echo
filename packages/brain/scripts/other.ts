/**
 * Whom a person's own point has to beat before anything is said of knowing them, until somebody lends theirs: the copy
 * of one invented walker's point, put into the network's own file as `other` (src/live.ts).
 *
 *   node --import tsx scripts/other.ts <weights.json> <records> [--people 8] [--out <file>]
 *
 * Of a few walkers the network never learned from, it is the one whose point says most about the OTHERS: the hardest of
 * them to beat, because a rival who is easy to beat would make the claim cheap. It is nobody, and to beat it does not
 * show that somebody is told apart from everybody else: only several real people's points can show that (T3).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { ASKED, CHI, HZ, History, Live, Net, PACKED, THINGS, Whose, compile, describe, newEnc, newSight, newTick, rng, unpack, type Probe, type Weights } from "../src/index";

const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const [file, from] = process.argv.slice(2), W: Weights = JSON.parse(readFileSync(file, "utf8")), net = new Net(W);
interface Entry { file: string; seed: number; day: number; split: string }
const all = JSON.parse(readFileSync(join(from, "index.json"), "utf8")), list: Entry[] = (all.records ?? all).filter((e: Entry) => e.split === "test");
const people = [...new Set(list.map((e) => e.seed))].slice(0, Number(arg("people", "8")));
const days = people.map((s) => list.filter((e) => e.seed === s).sort((a, b) => a.day - b.day).map((e) => readFileSync(join(from, basename(e.file)))));
function* ticks(b: Buffer): Generator<Float32Array> {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), r = newTick();
  for (let i = 0; i + PACKED <= b.length; i += PACKED) unpack(d, i, r), yield r;
}

const points = days.map((d) => {
  const live = new Live({ weights: net, rand: rng(1), other: null });
  for (const day of d) { for (const r of ticks(day)) live.step(r); live.point.leave(); }
  return live.point;
});
// everybody's second day, asked of everybody's point: how much less surprised than people in general, as a share
const says = new Float64Array(people.length);
days.forEach((d, i) => {
  const w = new Whose(net, [() => null, ...points.map((p) => (z: Float32Array) => (p.ask(z), p.lean()))]);
  for (const r of ticks(d.at(-1)!)) w.step(r);
  const Q = ASKED.length, share = (j: number) => { let s = 0, n = 0; for (let q = 0; q < Q; q++) if (w.bits[q]) (s += 1 - w.bits[(j + 1) * Q + q] / w.bits[q]), n++; return s / n; };
  points.forEach((_, j) => { if (j !== i) says[j] += share(j) / (people.length - 1); });
});
const best = says.indexOf(Math.max(...says));

// moments of all of them to try the copy on
const probes: Probe[] = [];
for (const d of days) {
  const h = new History();
  let i = 0;
  for (const r of ticks(d[0])) {
    h.push(r);
    if (i++ % (10 * HZ)) continue;
    const e = newEnc(), s = newSight(), chi = new Float32Array(THINGS * CHI);
    h.encode(r, e), net.see(e, r, s), describe(e, chi), probes.push({ sight: s, chi });
  }
}
const other = compile(points[best], net, probes.slice(0, 400));
writeFileSync(arg("out", file), JSON.stringify({ ...W, other }));
console.log(`walker ${people[best]} of ${people.length}: less surprised at the others than people in general by ${(100 * says[best]).toFixed(1)}% (the least: ${(100 * Math.min(...says)).toFixed(1)}%); copy of ${(JSON.stringify(other).length / 1024).toFixed(0)} KB, rank ${other.rank}, ${other.kl.toExponential(1)} nats off`);
