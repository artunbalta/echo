/**
 * Who lives in the night's villages: copies of points, each made from the two days of one invented walker the shared
 * network never learned from. What the night asks for (night.ts, `--people`) until somebody lends theirs (C103).
 *
 *   npx tsx packages/sim/scripts/people.ts --net <weights.json> --records <folder>[,<folder>] [--people 64] [--skip 0] [--cores 4] --out people.json
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { CHI, HZ, History, Live, Net, PACKED, THINGS, compile, describe, newEnc, newSight, newTick, rng, unpack, type Compiled, type Probe } from "@echo/brain";

interface Entry { file: string; seed: number; day: number; split: string }

if (!isMainThread) {
  const net = new Net(JSON.parse(readFileSync(workerData.net as string, "utf8")));
  parentPort!.on("message", ({ files }: { files: string[] }) => {
    const live = new Live({ weights: net, rand: rng(1), other: null }), row = newTick(), probes: Probe[] = [], h = new History();
    let n = 0;
    files.forEach((f, day) => {
      if (day) live.point.leave();
      const b = readFileSync(f), d = new DataView(b.buffer, b.byteOffset, b.byteLength);
      for (let i = 0; i + PACKED <= b.length; i += PACKED) {
        unpack(d, i, row);
        live.step(row);
        h.push(row);
        if (n++ % (25 * HZ)) continue;
        // moments of their own to try the copy on
        const e = newEnc(), s = newSight(), chi = new Float32Array(THINGS * CHI);
        h.encode(row, e), net.see(e, row, s), describe(e, chi), probes.push({ sight: s, chi });
      }
    });
    parentPort!.postMessage(compile(live.point, net, probes));
  });
} else {
  const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1]! : d; };
  const net = arg("net", join(import.meta.dirname, "../../brain/weights/v1.json")), many = Number(arg("people", "64")), t0 = Date.now();
  const all = arg("records", "").split(",").flatMap((from) => {
    const l = JSON.parse(readFileSync(join(from, "index.json"), "utf8")), list: Entry[] = (l.records ?? l).filter((e: Entry) => e.split === "test");
    return [...new Set(list.map((e) => e.seed))].map((s) => list.filter((e) => e.seed === s).sort((a, b) => a.day - b.day).map((e) => join(from, basename(e.file))));
  });
  const skip = Number(arg("skip", "0")), each = Math.max(1, Math.floor((all.length - skip) / many)), list = Array.from({ length: Math.min(many, all.length - skip) }, (_, i) => all[skip + i * each]!), out: Compiled[] = [];
  let next = 0, done = 0;
  for (let c = 0; c < Number(arg("cores", "4")); c++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { net }, execArgv: ["--import", "tsx"] });
    let mine = 0;
    const give = () => (next < list.length ? ((mine = next++), w.postMessage({ files: list[mine] })) : void w.terminate());
    w.on("message", (m: Compiled) => {
      out[mine] = m;
      if (++done === list.length) {
        writeFileSync(arg("out", "people.json"), JSON.stringify(out.map((copy) => ({ copy }))));
        const kl = out.map((p) => p.kl);
        console.log(`${out.length} copies, ${(JSON.stringify(out).length / 1024 / out.length).toFixed(0)} KB each, ${(kl.reduce((a, b) => a + b) / kl.length).toFixed(4)} nats off their points, the worst ${Math.max(...kl).toFixed(4)}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      }
      give();
    });
    w.on("error", (e) => { throw e; });
    give();
  }
}
