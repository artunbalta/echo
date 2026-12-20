/**
 * A night (section 11.7): the echoes live in villages while nobody plays, what went wrong and right is learned from, and
 * in the morning there is a new skill, or the old one and the reason.
 *
 *   npx tsx packages/sim/scripts/night.ts --net packages/brain/weights/v1.json --people people.json --out night/ \
 *       [--rounds 60] [--cores 4] [--villages 64] [--bodies 16] [--seconds 30] [--minutes 0] [--exam-only skill.json]
 *
 * people.json is a list of `Who` (src/night/rooms.ts): compiled copies of points of those who allowed it, or names to
 * invent somebody from. Runs on the owner's machine; needs python3 with torch for the half that learns.
 */
import { fork, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { CELLS } from "../src/cells";
import { choose, type ExamJob, type ExamRow } from "../src/night/exam";
import { LEASHES } from "../src/night/rooms";
import type { Tally } from "../src/night/took";

const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1]! : d; };
const netFile = resolve(arg("net", join(import.meta.dirname, "../../brain/weights/v1.json"))), people = resolve(arg("people", "people.json")), out = resolve(arg("out", "night"));
const rounds = Number(arg("rounds", "60")), cores = Number(arg("cores", "4")), villages = Number(arg("villages", "64")), bodies = Number(arg("bodies", "16")), seconds = Number(arg("seconds", "30")), minutes = Number(arg("minutes", "0"));
const seed = arg("seed", "night"), only = arg("exam-only", "");
/** The last four places are never learned in: the exam is there. */
const LEARN = CELLS.slice(0, -4), EXAM = CELLS.slice(-4);
mkdirSync(out, { recursive: true });
const net = JSON.parse(readFileSync(netFile, "utf8")) as { version: string }, many = (JSON.parse(readFileSync(people, "utf8")) as unknown[]).length;
const t0 = Date.now(), at = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`.padStart(7);

interface Told { ms?: number; rows?: string; tally?: { leash: number; old: boolean; tally: Tally }[]; exam?: ExamRow[]; ready?: boolean }
class Core {
  private p: ChildProcess;
  private wait: ((m: Told) => void) | null = null;
  ready: Promise<Told>;
  constructor() {
    this.p = fork(join(import.meta.dirname, "night-core.ts"), { execArgv: ["--import", "tsx"], stdio: ["ignore", "inherit", "inherit", "ipc"] });
    this.ready = new Promise((r) => (this.wait = r));
    this.p.on("message", (m) => this.wait?.(m as Told));
    this.p.on("exit", (code) => { if (code) console.error(`a core ended with ${code}`), process.exit(1); });
  }
  ask(m: object): Promise<Told> {
    return new Promise((r) => ((this.wait = r), this.p.send(m)));
  }
  end(): void {
    this.p.removeAllListeners("exit");
    this.p.kill();
  }
}
const all = Array.from({ length: cores }, () => new Core());
await Promise.all(all.map((c) => c.ready));
/** Give the jobs out as the cores come free. */
async function share<J extends object>(jobs: J[]): Promise<Told[]> {
  const told: Told[] = [];
  let next = 0;
  await Promise.all(all.map(async (c) => { while (next < jobs.length) { const i = next++; told[i] = await c.ask(jobs[i]!); } }));
  return told;
}

let skill = only && resolve(only);
if (!only) {
  const py = spawn("python3", [join(import.meta.dirname, "../night/learn.py"), "--net", net.version, "--from", arg("from", "invented people's echoes in villages without a screen; nobody real"), ...(arg("start", "") ? ["--start", arg("start", "")] : [])], { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: py.stdout! })[Symbol.asyncIterator]();
  const learn = async (m: object) => (py.stdin!.write(JSON.stringify(m) + "\n"), JSON.parse((await lines.next()).value as string) as Record<string, number>);
  await lines.next();
  skill = join(out, "now.json");
  await learn({ do: "write", to: skill });
  const first = join(out, "r0.json"), olds = [first];
  await learn({ do: "write", to: first });
  const names = Array.from({ length: villages }, (_, i) => `v${i}`);
  await Promise.all(all.map((c, i) => c.ask({ do: "open", net: netFile, people, rooms: names.filter((_, k) => k % cores === i), plan: { cells: LEARN, bodies, seed } })));
  console.log(`${at()}  ${villages} villages open, ${bodies} bodies in each, ${many} people to be`);
  let before: Record<string, Tally> = {};
  const log: object[] = [];
  for (let r = 1; r <= rounds && (!minutes || Date.now() - t0 < minutes * 60000); r++) {
    const told = await Promise.all(all.map((c, i) => c.ask({ do: "play", seconds, skill, olds, to: join(out, `rows-${i}.f32`) })));
    const l = await learn({ do: "learn", rows: told.map((t) => t.rows), to: skill });
    if (r % 10 === 0) { const f = join(out, `r${r}.json`); await learn({ do: "write", to: f }); olds.push(f); if (olds.length > 6) olds.splice(1, 1); }
    // what happened in this round alone, whoever's skill was the newest
    const sum = told.flatMap((t) => t.tally!).filter((t) => !t.old).reduce((a, t) => { for (const k of Object.keys(t.tally) as (keyof Tally)[]) a[k] = (a[k] ?? 0) + t.tally[k]; return a; }, {} as Record<keyof Tally, number>);
    const was = before.sum as unknown as Record<keyof Tally, number> | undefined, d = (k: keyof Tally) => Math.max(0, sum[k] - (was?.[k] ?? 0)), fresh = !was || sum.seconds < was.seconds;
    before = { sum: sum as unknown as Tally };
    const row = { round: r, stuckS: (3600 * d("stuckS")) / d("headed"), arrived: d("arrived") / (d("arrived") + d("letGo")), rough: (3600 * (d("into") + d("inTheWay"))) / d("seconds"), ...l };
    log.push(row);
    if (r % 5 === 0 || r === 1) console.log(`${at()}  ${String(r).padStart(4)}  ${fresh ? "(opened anew)" : `stuck ${row.stuckS.toFixed(0)} s/h  arrived ${(100 * row.arrived).toFixed(0)}%  rough ${row.rough.toFixed(0)}/h`}  rows ${l.rows}  reward ${l.reward!.toFixed(3)}  from the person ${l.kl_person!.toFixed(4)}  explained ${l.explained!.toFixed(2)}`);
  }
  py.stdin!.write('{"do":"stop"}\n');
  for (let i = 0; i < cores; i++) rmSync(join(out, `rows-${i}.f32`), { force: true });
  writeFileSync(join(out, "log.json"), JSON.stringify(log));
}

// ── the exam ────────────────────────────────────────────────────────────────────
const seats = Math.min(many, Number(arg("seats", "6")));
/** What each part of the exam asks, of how many halls of six, and for how many seconds (exam.ts). */
const PARTS = [
  { name: "exam", among: Math.min(many, 10), halls: Number(arg("asked", "60")), seconds: 600, day: 12800 },
  { name: "walked", among: 0, halls: 12, seconds: Number(arg("walked", "3600")), day: 13700 },
];
const jobs = [0, ...LEASHES].flatMap((leash) => PARTS.flatMap(({ name, among, halls, seconds, day }) =>
  Array.from({ length: halls }, (_, i) => ({
    do: "exam" as const, net: netFile, people, skill: leash ? skill : null,
    job: { id: 0, leash, among, seconds, cell: EXAM[i % EXAM.length]!, day: day + 37 * Math.floor(i / EXAM.length), hour: 7 + ((i * 5) % 13), seed: `${name}/${i}`, who: Array.from({ length: seats }, (_, k) => (i * seats + k) % many) } satisfies ExamJob,
  }))));
jobs.forEach((j, i) => (j.job.id = i));
const rows = (await share(jobs)).flatMap((t) => t.exam!);
for (const c of all) c.end();
const { use, all: verdicts } = choose(rows, LEASHES);
for (const v of verdicts)
  console.log(`${at()}  leash ${v.leash}: stuck ${v.stuckWithout.toFixed(1)} -> ${v.stuckWith.toFixed(1)} s/h, arrived ${(100 * v.arrivedWithout).toFixed(0)} -> ${(100 * v.arrivedWith).toFixed(0)}%, rough ${v.roughWithout.toFixed(1)} -> ${v.roughWith.toFixed(1)}/h, themselves ${(100 * v.ownWithout).toFixed(0)} -> ${(100 * v.ownWith).toFixed(0)}% of ${v.echoes}, ${v.hours.toFixed(0)} h walked: ${v.passes ? "passes" : v.why}`);
writeFileSync(join(out, "exam.json"), JSON.stringify({ net: net.version, people: many, verdicts, rows }));
if (use) {
  const s = JSON.parse(readFileSync(skill, "utf8"));
  writeFileSync(join(out, "skill.json"), JSON.stringify({ ...s, version: arg("version", `s-${net.version}`), leash: use.leash, measured: { on: "invented people's echoes, in villages it was never in", ...use } }));
  console.log(`new skill, leash ${use.leash}: ${join(out, "skill.json")}`);
} else {
  writeFileSync(join(out, "kept.txt"), `The old skill stays.\n${verdicts.map((v) => `leash ${v.leash}: ${v.why}`).join("\n")}\n`);
  console.log("the old skill stays");
}
process.exit(0);
