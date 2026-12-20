/**
 * Records of invented people, for trying the pipeline with (S0): nobody real is in them.
 *
 *   node --import tsx scripts/walk.ts <out folder> [--people 300] [--from 1] [--days 2] [--minutes 12] [--jobs 3]
 *
 * One file a day, `p<seed>-d<day>.bin`, 400 bytes a tick, and `index.json`, written again whenever somebody's days are
 * done, so whoever reads the folder can begin with what is there. Every fifth person is for testing: `split` goes by the
 * person, never by the day. Running it again adds to what is there; `--again` writes it anew.
 */
import { fork } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { recordDay, type DayOf } from "../src/index";

type Entry = DayOf & { file: string; split: "train" | "test" };
const arg = (k: string, d: number) => { const i = process.argv.indexOf("--" + k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const out = process.argv[2], people = arg("people", 300), from = arg("from", 1), days = arg("days", 2), minutes = arg("minutes", 12), jobs = arg("jobs", 3);
const put = (file: string, data: Uint8Array | string) => (writeFileSync(`${file}.part`, data), renameSync(`${file}.part`, file));

if (process.send) {
  process.on("message", (seed: number) => {
    const made: Entry[] = [];
    for (let day = 1; day <= days; day++) {
      const { of, bytes } = recordDay(seed, day, minutes), file = `p${seed}-d${day}.bin`;
      put(join(out, file), bytes);
      made.push({ file, ...of, split: seed % 5 ? "train" : "test" });
    }
    process.send!(made);
  });
  process.send("ready");
} else {
  if (!out || out.startsWith("--")) throw new Error("where to? scripts/walk.ts <out folder>");
  mkdirSync(out, { recursive: true });
  const path = join(out, "index.json"), t0 = performance.now();
  const had: Entry[] = existsSync(path) && !process.argv.includes("--again") ? JSON.parse(readFileSync(path, "utf8")).records : [];
  const all = new Map(had.map((e) => [e.file, e])), done = new Set(had.map((e) => e.seed));
  const todo = Array.from({ length: people }, (_, i) => from + i).filter((s) => !done.has(s));
  let now = 0;
  const write = () => put(path, JSON.stringify({ about: "Invented people (S0), each a seed. Nobody real. Every fifth is for testing.", packed: 400, hz: 10, records: [...all.values()].sort((a, b) => a.seed - b.seed || a.day - b.day) }, null, 1));
  await Promise.all(
    Array.from({ length: Math.min(jobs, todo.length) }, () => new Promise<void>((ok, no) => {
      const c = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { execArgv: ["--import", "tsx"] });
      c.on("message", (m: "ready" | Entry[]) => {
        if (m !== "ready") {
          for (const e of m) all.set(e.file, e);
          write();
          if (all.size / days % 20 === 0) console.log(`${all.size / days} people, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
        }
        if (now < todo.length) c.send(todo[now++]);
        else c.disconnect();
      });
      c.on("error", no);
      c.on("exit", (code) => (code ? no(new Error(`a writer stopped: ${code}`)) : ok()));
    })),
  );
  console.log(`${todo.length} people, ${todo.length * days} days, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
