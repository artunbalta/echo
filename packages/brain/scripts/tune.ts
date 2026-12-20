/**
 * How fast the point should move, found on people kept apart from the training (section 9).
 *
 *   npx tsx scripts/tune.ts <records> --people 12 --tries 24 --cores 3 [--weights weights/v1.json]
 *   ... --list '[{"slow":0.02},{"look":{"body":0.2}}]'     these instead of random ones, each laid over the network's own
 *   ... --around '{...}'                                    random ones near this one
 *
 * Each try plays every person's two days through the live loop, leaving in between, and is judged by the second day
 * alone: how much less surprised the point was than people in general, over whole guesses and over which change it was
 * where something changed (guess.ts). What is maximised is the mean, over questions and both readings, of the gain as a
 * share of the surprise of people in general there, so no question counts more because its numbers are bigger.
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { ASKED, Live, Net, PACKED, rng, type Asked, type Hyper } from "../src/index";

interface Entry { file: string; seed: number; day: number; split: string }
interface Job { id: number; hyper: Hyper; seed: number; files: string[] }
/** Per question, over whole guesses and over changes: how many, and the surprise of me, general, copycat. */
interface Found { id: number; seed: number; gain: Record<Asked, number[]>; n: number }

if (!isMainThread) {
  const { weights } = workerData as { weights: string };
  const w = JSON.parse(readFileSync(weights, "utf8"));
  parentPort!.on("message", (j: Job) => {
    const net = new Net({ ...w, hyper: j.hyper }), live = new Live({ weights: net });
    const sum = Object.fromEntries(ASKED.map((q) => [q, new Array(8).fill(0)])) as Found["gain"];
    j.files.forEach((f, day) => {
      const b = readFileSync(f), d = new DataView(b.buffer, b.byteOffset, b.byteLength);
      if (day) live.point.leave();
      if (day === j.files.length - 1)
        (live as { on: unknown }).on = (q: Asked, all: Float64Array, which: Float64Array | null) => {
          const s = sum[q];
          s[0]++, (s[1] += all[0]), (s[2] += all[1]), (s[3] += all[2]);
          if (which) s[4]++, (s[5] += which[0]), (s[6] += which[1]), (s[7] += which[2]);
        };
      for (let i = 0; i + PACKED <= b.length; i += PACKED) live.tick(d, i);
    });
    parentPort!.postMessage({ id: j.id, seed: j.seed, gain: sum, n: live.point.n } satisfies Found);
  });
} else {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
  const from = process.argv[2], weights = arg("weights", join(import.meta.dirname, "../weights/v1.json")), cores = Number(arg("cores", "3")), tries = Number(arg("tries", "24"));
  const all = JSON.parse(readFileSync(join(from, "index.json"), "utf8")), list: Entry[] = (all.records ?? all).filter((e: Entry) => e.split === arg("split", "test"));
  const people = [...new Set(list.map((e) => e.seed))].slice(Number(arg("skip", "0"))).slice(0, Number(arg("people", "12")));
  const files = (s: number) => list.filter((e) => e.seed === s).sort((a, b) => a.day - b.day).map((e) => join(from, basename(e.file)));
  const base: Hyper = JSON.parse(readFileSync(weights, "utf8")).hyper, dice = rng(Number(arg("seed", "5")));
  const between = (a: number, b: number) => a * (b / a) ** dice();
  const hypers: Hyper[] = [base];
  if (process.argv.includes("--list")) hypers.push(...(JSON.parse(arg("list", "[]")) as Partial<Hyper>[]).map((h) => ({ ...base, ...h, look: { ...base.look, ...h.look } })));
  else if (process.argv.includes("--around")) {
    const c: Hyper = JSON.parse(arg("around", "{}"));
    hypers[0] = c;
    while (hypers.length < tries) hypers.push({ l2: c.l2 * between(0.7, 1.4), s2: 1, slow: c.slow * between(0.6, 1.6), fast: c.fast * between(0.4, 2), every: c.every * between(0.5, 2), act: c.act * between(0.5, 2), goal: c.goal * between(0.5, 2), people: c.people * between(0.5, 2) });
  } else while (hypers.length < tries) hypers.push({ l2: between(8, 120), s2: 1, slow: between(0.003, 0.3), fast: between(0.001, 0.1), every: between(0.0003, 0.03), act: between(0.1, 4), goal: between(0.01, 0.6), people: between(0.2, 5) });
  const jobs: Job[] = hypers.flatMap((hyper, id) => people.map((seed) => ({ id, hyper, seed, files: files(seed) })));
  const found: Found[] = [], t0 = Date.now();
  let next = 0, done = 0;
  const show = () => {
    const rows = hypers.map((h, id) => {
      const f = found.filter((x) => x.id === id), per: Record<string, { gain: number; share: number; copy: number; better: number; of: number }> = {};
      let score = 0, qs = 0;
      for (const q of ASKED)
        for (const o of [0, 4]) {
          const s = [0, 0, 0, 0];
          let better = 0, of = 0;
          for (const x of f) { const g = x.gain[q]; for (let i = 0; i < 4; i++) s[i] += g[o + i]; if (g[o] > 5) of++, (better += g[o + 2] > g[o + 1] ? 1 : 0); }
          if (!s[0] || (q === "people" && o)) continue;
          const share = (s[2] - s[1]) / s[2];
          per[q + (o ? "/which" : "")] = { gain: (s[2] - s[1]) / s[0], share, copy: (s[3] - s[1]) / s[0], better, of };
          if (q !== "people") (score += share), qs++;
        }
      return { h, per, score: score / qs, n: f.reduce((a, x) => a + x.n, 0) / f.length };
    }).sort((a, b) => b.score - a.score);
    for (const r of rows.slice(0, Number(arg("show", "8"))))
      console.log(`${(100 * r.score).toFixed(2)}%  ${Object.entries(r.per).map(([q, v]) => `${q} ${v.gain >= 0 ? "+" : ""}${v.gain.toFixed(3)} ${(100 * v.share).toFixed(0)}% ${v.better}/${v.of}`).join("  ")}  held ${r.n.toFixed(0)}  ${JSON.stringify(Object.fromEntries(Object.entries(r.h).map(([k, v]) => [k, typeof v === "number" ? +v.toPrecision(3) : v])))}`);
    console.log(`${people.length} invented people, ${hypers.length} tries, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  };
  for (let c = 0; c < cores; c++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { weights }, execArgv: ["--import", "tsx"] });
    const give = () => (next < jobs.length ? w.postMessage(jobs[next++]) : w.terminate());
    w.on("message", (m: Found) => { found.push(m); if (++done === jobs.length) show(); give(); });
    w.on("error", (e) => { throw e; });
    give();
  }
}
