/**
 * How much of somebody a signature holds (src/signature.ts): invented walkers the network never learned from, each learned
 * on two days apart from one another. Is the signature of one day nearest to the same walker's other day?
 *
 *   node --import tsx scripts/sign.ts <records> [--net weights/v1.json] [--people 40] [--cores 2]
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Live, Net, PACKED, newTick, rng, sights, signature, unpack } from "../src/index";

const here = import.meta.dirname, arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1]! : d; };
if (!isMainThread) {
  const net = new Net(JSON.parse(readFileSync(workerData.net as string, "utf8"))), probes = sights(net, JSON.parse(readFileSync(join(here, "../weights/moments.json"), "utf8")).moments);
  parentPort!.on("message", ({ file, key }: { file: string; key: string }) => {
    const b = readFileSync(file), d = new DataView(b.buffer, b.byteOffset, b.byteLength), row = newTick(), live = new Live({ weights: net, rand: rng(1), other: null });
    for (let i = 0; i + PACKED <= b.length; i += PACKED) unpack(d, i, row), live.step(row);
    const t0 = performance.now(), sig = signature((z) => (live.point.ask(z), live.point.lean()), probes);
    parentPort!.postMessage({ key, sig, ms: performance.now() - t0 });
  });
} else {
  interface Entry { file: string; seed: number; day: number; split: string }
  const from = process.argv[2]!, net = arg("net", join(here, "../weights/v1.json")), many = Number(arg("people", "40")), all = JSON.parse(readFileSync(join(from, "index.json"), "utf8"));
  const list: Entry[] = (all.records ?? all).filter((e: Entry) => e.split === "test"), seeds = [...new Set(list.map((e) => e.seed))].slice(0, many);
  const jobs = seeds.flatMap((s) => list.filter((e) => e.seed === s).sort((a, b) => a.day - b.day).slice(0, 2).map((e, i) => ({ file: join(from, basename(e.file)), key: `${s}:${i}` })));
  const got = new Map<string, number[]>(), t0 = Date.now();
  let next = 0, ms = 0;
  await Promise.all(Array.from({ length: Number(arg("cores", "2")) }, () => new Promise<void>((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { net }, execArgv: ["--import", "tsx"], argv: process.argv.slice(2) });
    const give = () => (next < jobs.length ? w.postMessage(jobs[next++]) : (void w.terminate(), ok()));
    w.on("message", (m: { key: string; sig: number[]; ms: number }) => (got.set(m.key, m.sig), (ms += m.ms), give()));
    w.on("error", no);
    give();
  })));
  const day = (i: number) => seeds.map((s) => got.get(`${s}:${i}`)!), mid = (l: number[][]) => l[0]!.map((_, j) => l.reduce((a, x) => a + x[j]!, 0) / l.length);
  const alike = (a: number[], b: number[]) => { let x = 0, y = 0, z = 0; a.forEach((v, j) => ((x += v * b[j]!), (y += v * v), (z += b[j]! * b[j]!))); return x / Math.sqrt(y * z); };
  // measured from the middle of these very walkers, as the question asked in the dark does it
  const [A, B] = [day(0), day(1)].map((l) => { const m = mid(l); return l.map((x) => x.map((v, j) => v - m[j]!)); }) as [number[][], number[][]];
  let first = 0, same = 0, other = 0;
  A.forEach((a, i) => { const s = B.map((b) => alike(a, b)); same += s[i]! / A.length; other += (s.reduce((x, y) => x + y, 0) - s[i]!) / (A.length * (A.length - 1)); if (s.every((v, j) => j === i || v < s[i]!)) first++; });
  console.log(`${A.length} invented walkers, each on two days of ${((jobs.length && readFileSync(jobs[0]!.file).length / PACKED / 600) || 0).toFixed(0)} minutes: the nearest signature of the other day is their own ${first} times in ${A.length} (by luck 1); alike to oneself ${same.toFixed(2)}, to others ${other.toFixed(2)}; ${(ms / jobs.length).toFixed(0)} ms a signature, ${((Date.now() - t0) / 1000).toFixed(0)} s in all`);
}
