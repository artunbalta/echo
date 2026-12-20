/**
 * The test on people (section 17, T3 and T4): ten friends, two days, and nothing invented.
 *
 *   npx tsx scripts/friends.ts <folder> [--weights weights/v1.json] [--out friends.json] [--who people] [--shuffle 1] [--cores 4]
 *
 * In the folder, one folder for each person, under any name, with two files in it whose names begin with 1 and 2: what they
 * saved on the first day and on another one (src/file.ts).
 *
 *   T3  Whose second day is this? Everybody's point is asked about it, and the one least surprised is named. It passes
 *       with five right of ten; with the names handed out at random that happens at most 37 times in ten thousand.
 *   T4  On the second day, where something changes, is their own point less surprised than people in general? It passes
 *       when that is so for nine of ten.
 *
 * Two more are printed, which decide nothing by themselves (docs/paper/ANALYSIS-PLAN.md). T4 AGAINST THE OTHERS: is their own
 * point less surprised than the mean of the other people's points? People in general were learned from invented walkers, so
 * anybody's point may beat them by what real people have in common; only this says that it is theirs. ALL TOGETHER: are all
 * the points less surprised by their own days than by one another's, when the days are handed round twenty thousand times?
 * It finds a weaker likeness than counting names does.
 *
 * EVERY POINT IS AS THE FIRST DAY LEFT IT. One that goes on learning is soon right about whoever the second day belongs
 * to, also where the first day was somebody else's: T4 asked that way passed ten times out of ten on invented walkers
 * whose second days had been handed round. How it does when it may go on learning is printed beside it and decides nothing.
 *
 * A file does not know whether somebody real walked it, and whoever runs this does: `--who people` says so in what is written
 * out, and the paper (docs/paper/fill.mjs) takes its numbers about people from nothing else.
 *
 * `--shuffle` hands the second days round before anything is read, so that nobody has their own. What comes out must then
 * be chance; if it is not, the test leaks and neither number means anything.
 *
 * ONLY WHAT THEY DID THEMSELVES. An echo may have kept their body for a while, and those ticks are in the same file, marked.
 * It walks as their point says, so a point asked about them would know itself again and T3 would pass on nothing: they are
 * neither learned from, nor asked about, nor counted as minutes.
 *
 * Fewer than ten people, or less than ten minutes of a day, and it says so in place of a verdict. Files that are not two
 * days of one person are refused before anything is read: a second day that begins before the first one ended or less than
 * twelve hours after it, or the same walk given twice.
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { HOURS_APART, LEAST_MINUTES, Net, askAbout, countFriends, friendsFile, handedRound, hoursApart, openWalk, pointOf, type SecondDay, type Walk } from "../src/index";

interface Task { i: number; first: string; second: string; points?: ArrayBuffer[] }
interface Found { i: number; point?: ArrayBuffer; day?: SecondDay }

const open = (f: string): Walk => openWalk(readFileSync(f));

if (!isMainThread) {
  const net = new Net(JSON.parse(readFileSync(workerData.weights, "utf8")));
  parentPort!.on("message", ({ i, first, second, points }: Task) =>
    parentPort!.postMessage((points ? { i, day: askAbout(net, i, open(first), open(second), points) } : { i, point: pointOf(net, open(first)) }) satisfies Found));
} else {
  const arg = (k: string, d = "") => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
  const from = process.argv[2], weights = arg("weights", join(import.meta.dirname, "../weights/v1.json")), shuffled = process.argv.includes("--shuffle"), t0 = Date.now();
  const names = readdirSync(from).filter((n) => statSync(join(from, n)).isDirectory()).sort(), n = names.length;
  const file = (name: string, day: number): string => {
    const f = readdirSync(join(from, name)).find((x) => x.startsWith(String(day)));
    if (!f) throw new Error(`${name}: no file of day ${day}`);
    return join(from, name, f);
  };
  // whose second day each is said to be: their own, or with --shuffle the next one's in a drawn order, so nobody has theirs
  const second = shuffled ? handedRound(n, Number(arg("shuffle", "1")) || 1) : names.map((_, i) => i);
  // is every pair two days, and nobody's walk given twice?
  const wrong: string[] = [], had = new Map<string, string>();
  for (const name of names) {
    const gap = hoursApart(open(file(name, 1)), open(file(name, 2)));
    if (!(gap >= HOURS_APART)) wrong.push(`${name}: the second day begins ${gap < 0 ? "before the first one ends" : `${gap.toFixed(1)} hours after the first, and another day is at least ${HOURS_APART}`}`);
    for (const d of [1, 2]) {
      const b = readFileSync(file(name, d)), h = createHash("sha256").update(b.subarray(b.indexOf(10) + 1)).digest("hex"), other = had.get(h);
      if (other) wrong.push(`${name}, day ${d}: the same walk as ${other}`);
      had.set(h, `${name}, day ${d}`);
    }
  }
  if (wrong.length) {
    console.error(`Not two days of ${n} people, so nothing was read:\n  ${wrong.join("\n  ")}`);
    process.exit(1);
  }
  const workers = Array.from({ length: Math.min(n, Number(arg("cores", "4"))) }, () => new Worker(new URL(import.meta.url), { workerData: { weights }, execArgv: ["--import", "tsx"] }));
  const all = (points?: ArrayBuffer[]) => new Promise<Found[]>((ok, no) => {
    const out: Found[] = [];
    let next = 0, done = 0;
    for (const w of workers) {
      w.removeAllListeners();
      const give = () => { if (next < n) w.postMessage({ i: next, first: file(names[next], 1), second: file(names[second[next]], 2), points } satisfies Task), next++; };
      w.on("message", (m: Found) => { out[m.i] = m; if (++done === n) ok(out); give(); });
      w.on("error", no);
      give();
    }
  });
  const points = (await all()).map((f) => f.point!), c = countFriends((await all(points)).map((f) => f.day!));
  await Promise.all(workers.map((w) => w.terminate()));

  const { t3, t4, enough } = c, plus = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(3)}`, wait = "Too few people or minutes for a verdict.";
  const short = names.filter((_, i) => Math.min(...c.rows[i].minutes) < LEAST_MINUTES);
  c.rows.forEach((r, i) => console.log(`${names[i].padEnd(14)} ${r.minutes.map((m) => m.toFixed(0)).join(" + ")} min   said to be ${(names[r.least] + (r.right ? "" : "  (wrong)")).padEnd(22)} at changes ${plus(r.changes)} bits over ${r.n}, ${plus(r.others)} against the others; had it gone on learning ${plus(r.learning)}`));
  console.log(`\nT3  ${t3.right} of ${n} right; chance is 1 of ${n}, and names handed out at random do this well ${(100 * t3.luck).toPrecision(2)} times in 100.  ${!enough ? wait : t3.passes ? "PASSES" : "FAILS: what is learned is not the person yet, and no skill is worth adding to it."}`);
  console.log(`T4  less surprised than people in general at changes: ${t4.up} of ${n}; luck ${(100 * t4.luck).toPrecision(2)} in 100.  ${!enough ? wait : t4.passes ? "PASSES" : "FAILS"}`);
  console.log(`    and less than the mean of the other people's points: ${t4.others} of ${n}; luck ${(100 * t4.othersLuck).toPrecision(2)} in 100.`);
  console.log(`    all together: days handed round at random fit as well as their own ${(100 * c.together.whole).toPrecision(2)} times in 100 (where something changes, ${(100 * c.together.changes).toPrecision(2)}).`);
  if (shuffled) console.log("The second days were handed round: both must look like chance, or worse.");
  if (short.length) console.log(`Under ten minutes: ${short.join(", ")}`);
  const out = arg("out");
  // numbers only: no name goes into the file
  if (out) writeFileSync(out, JSON.stringify(friendsFile(c, { who: arg("who", "not said"), net: JSON.parse(readFileSync(weights, "utf8")).version, shuffled }), null, 1));
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
