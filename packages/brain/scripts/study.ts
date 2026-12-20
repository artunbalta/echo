/**
 * The study on invented people (docs/paper): the test that is planned for ten friends (friends.ts), asked of walkers who
 * are known to be themselves on both days. NOBODY IN IT IS REAL. It says whether the instrument works, how much play it
 * needs and which part of it does the work; it can never stand in for T3 or T4 (section 17).
 *
 *   node --import tsx scripts/study.ts --records <folder> --keep <folder> [--weights weights/v1.json] [--people 60]
 *        [--cores 3] [--out ../../docs/paper/numbers.json]
 *
 * Everybody in it was kept apart from the training. Three steps, each kept in --keep, so a run goes on where it stopped:
 *   learn   everybody's first day, by the point as it is (and as it stood after 1, 3 and 6 minutes) and by three that
 *           lack something;
 *   judge   every second day asked of everybody's points, each as its first day left it (src/whose.ts);
 *   after   every second day lived through: by its own point held still, by its own going on learning, and by a
 *           stranger's going on learning.
 * Then it is counted. Intervals are 95 %, over people: a person is drawn, not a moment.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isMainThread } from "node:worker_threads";
import { join } from "node:path";
import { ASKED, HZ, Live, Net, Whose, byLuck, fnv, rng, together, type Hyper } from "../src/index";
import { CORES, PEOPLE, W, arg, day, round, share } from "./math/common";

const KEEP = join(arg("keep", ""), fnv(JSON.stringify(W)).toString(36)), OUT = arg("out", join(import.meta.dirname, "../../../docs/paper/numbers.json"));
if (!arg("keep", "")) throw new Error("--keep: a folder for what is learned on the way");

/** The rates each plain part was found best at when it was all there was (math/alone.ts: the frozen point, body and eye together). */
const ALONE: Partial<Hyper> = { slow: 0.015, fast: 0.003, every: 0.0006, act: 0.5, goal: 0.1, people: 1 };
const KINDS: Record<string, { bare?: true; hyper: Partial<Hyper>; minutes: number[] }> = {
  whole: { hyper: {}, minutes: [1, 3, 6, 12] },
  ways: { hyper: { slow: 0, fast: 0, every: 0 }, minutes: [12] }, // only along the ways people differ
  free: { bare: true, hyper: ALONE, minutes: [12] }, // only the half without a last dimension
  flat: { bare: true, hyper: { ...ALONE, slow: 0, fast: 0, every: 0.003 }, minutes: [12] }, // one leaning, the same at every moment
};
const nets = new Map<string, Net>();
const netOf = (kind: string): Net => {
  const k = KINDS[kind];
  if (!nets.has(kind)) nets.set(kind, new Net({ ...W, hyper: { ...W.hyper, ...k.hyper }, mats: k.bare ? Object.fromEntries(Object.entries(W.mats).filter(([n]) => !n.startsWith("ways."))) : W.mats }));
  return nets.get(kind)!;
};
const pointFile = (kind: string, seed: number, minutes: number): string => join(KEEP, `${kind}-${seed}-${minutes}.point`);
const NIGHT = 86400;
/** Somebody's point as that much of their first day left it, after a night. */
const left = (kind: string, seed: number, minutes: number, o: Partial<ConstructorParameters<typeof Live>[0]> = {}): Live => {
  const b = readFileSync(pointFile(kind, seed, minutes));
  const live = new Live({ weights: netOf(kind), rand: rng(1), saved: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, learns: false, ...o });
  live.point.leave(NIGHT);
  return live;
};

/** [question]: bits of people in general and of everybody's point, in the order of PEOPLE; over all moments, and over which change it was. */
interface Judged { asked: number[]; changed: number[]; bits: number[][]; changes: number[][] }
/** For each question: moments, surprise of the point, of people in general, of the copycat; then the same four where something changed. */
type Lived = number[][];
type Job = { step: "learn"; kind: string; seed: number } | { step: "judge"; kind: string; minutes: number; seed: number } | { step: "after"; who: "still" | "on" | "stranger"; seed: number };

const held: { of: string; who: ((z: Float32Array) => Float32Array | null)[] } = { of: "", who: [] };
const work = (j: Job): boolean => (writeFileSync(file(j), JSON.stringify(done(j))), true);
const done = (j: Job): unknown => {
  if (j.step === "learn") {
    const live = new Live({ weights: netOf(j.kind), rand: rng(1) }), { minutes } = KINDS[j.kind];
    let n = 0;
    const keep = (m: number) => writeFileSync(pointFile(j.kind, j.seed, m), new Uint8Array(live.save()));
    for (const r of day(j.seed, 0)) {
      live.step(r);
      const m = ++n / (60 * HZ);
      if (m < minutes.at(-1)! && minutes.includes(m)) keep(m);
    }
    return keep(minutes.at(-1)!), n;
  }
  if (j.step === "judge") {
    const of = `${j.kind}-${j.minutes}`;
    if (held.of !== of) (held.of = of), (held.who = [() => null, ...PEOPLE.map((s) => { const p = left(j.kind, s, j.minutes).point; if (!p.hyper.slow && !p.hyper.fast) p.n = 0; /* it holds moments and says nothing at any of them */ return (z: Float32Array) => (p.ask(z), p.lean()); })]);
    const w = new Whose(netOf(j.kind), held.who), per = (a: Float64Array): number[][] => held.who.map((_, i) => ASKED.map((_, q) => round(a[i * ASKED.length + q], 3)));
    for (const r of day(j.seed, 1)) w.step(r);
    return { asked: [...w.asked], changed: [...w.changed], bits: per(w.bits), changes: per(w.changes) } satisfies Judged;
  }
  const sum: Lived = ASKED.map(() => [0, 0, 0, 0, 0, 0, 0, 0]), from = j.who === "stranger" ? PEOPLE[(PEOPLE.indexOf(j.seed) + 1) % PEOPLE.length] : j.seed;
  const live = left("whole", from, 12, { learns: j.who !== "still", onScore: (q, all, which) => {
    const a = sum[ASKED.indexOf(q)];
    a[0]++, (a[1] += all[0]), (a[2] += all[1]), (a[3] += all[2]);
    if (which) a[4]++, (a[5] += which[0]), (a[6] += which[1]), (a[7] += which[2]);
  } });
  for (const r of day(j.seed, 1)) live.step(r);
  return sum.map((a) => a.map((v) => round(v, 3)));
};

const file = (j: Job): string => join(KEEP, j.step === "learn" ? `${j.kind}-${j.seed}.learnt.json` : j.step === "judge" ? `${j.kind}-${j.minutes}-${j.seed}.of${PEOPLE.length}.json` : `${j.who}-${j.seed}.json`);
if (!isMainThread) await share(import.meta.url, () => [] as Job[], work);
mkdirSync(KEEP, { recursive: true });
const t0 = Date.now(), jobs: Job[] = [];
const had = <T>(j: Job): T => JSON.parse(readFileSync(file(j), "utf8"));
const run = async (all: Job[]): Promise<void> => {
  const todo = all.filter((j) => !existsSync(file(j)));
  if (todo.length) await share(import.meta.url, () => todo, work);
  console.log(`${all[0].step}: ${all.length} (${todo.length} now), ${((Date.now() - t0) / 1000).toFixed(0)} s on ${CORES} cores`);
};
await run(Object.keys(KINDS).flatMap((kind) => PEOPLE.map((seed) => ({ step: "learn", kind, seed }) as Job)));
for (const [kind, k] of Object.entries(KINDS)) for (const minutes of k.minutes) jobs.push(...PEOPLE.map((seed) => ({ step: "judge", kind, minutes, seed }) as Job));
await run(jobs);
await run((["still", "on", "stranger"] as const).flatMap((who) => PEOPLE.map((seed) => ({ step: "after", who, seed }) as Job)));

// ── counting ─────────────────────────────────────────────────────────────────────

type Table = number[][]; // [whose day][whose point]: bits
const N = PEOPLE.length, ALL = ASKED.map((_, q) => q);
const judged = (kind: string, minutes: number): Judged[] => PEOPLE.map((seed) => had<Judged>({ step: "judge", kind, minutes, seed }));
const over = (row: readonly number[], qs: readonly number[]): number => qs.reduce((s, q) => s + row[q], 0);
const table = (d: readonly Judged[], of: "bits" | "changes", qs = ALL): Table => d.map((x) => x[of].slice(1).map((r) => over(r, qs)));
const mean = (a: readonly number[]): number => a.reduce((s, v) => s + v, 0) / a.length;
/** Student's t, two-sided 95 %, for ten or more. */
const t975 = (df: number): number => { const z = 1.959964; return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df * df); };
interface Told { mean: number; low: number; high: number; up: number }
/** A number for each person: its mean, its interval over people, and for how many it is above nothing. */
const told = (a: readonly number[], d = 5): Told => {
  const m = mean(a), w = t975(a.length - 1) * Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1) / a.length);
  return { mean: round(m, d), low: round(m - w, d), high: round(m + w, d), up: a.filter((v) => v > 0).length };
};

/** Of ten people drawn from these, how many second days their own point fits best: the mean over all ways to draw nine others, exactly. */
const ofTen = (t: Table, ten = 10): number => {
  const n = t.length, g = Math.min(ten, n);
  return (g / n) * t.reduce((s, row, i) => {
    const better = row.filter((v, j) => j !== i && v <= row[i]).length;
    let p = 1;
    for (let k = 0; k < g - 1; k++) p *= Math.max(0, n - 1 - better - k) / (n - 1 - k);
    return s + p;
  }, 0);
};
/** T3 over these people: of ten, how many (with the interval one gets by leaving out one person after another), how often a group of ten passes, and of all of them at once. */
const known = (t: Table) => {
  const n = t.length, all = ofTen(t), less = t.map((_, k) => ofTen(t.filter((_, i) => i !== k).map((row) => row.filter((_, j) => j !== k)))), m = mean(less), w = t975(n - 1) * Math.sqrt(((n - 1) / n) * less.reduce((s, v) => s + (v - m) ** 2, 0));
  const r = rng(1), DRAWS = 20000, order = t.map((_, i) => i);
  let pass = 0;
  for (let d = 0; n >= 10 && d < DRAWS; d++) {
    for (let i = 0; i < 10; i++) { const j = i + Math.floor(r() * (n - i)); [order[i], order[j]] = [order[j], order[i]]; }
    const g = order.slice(0, 10);
    if (g.filter((i) => g.every((j) => j === i || t[i][j] > t[i][i])).length >= 5) pass++;
  }
  const least = t.map((row) => row.indexOf(Math.min(...row))), right = least.filter((j, i) => j === i).length, rank = t.map((row, i) => row.filter((v) => v < row[i]).length);
  return { people: n, ofTen: round(all, 2), low: round(Math.max(0, all - w), 2), high: round(Math.min(10, all + w), 2), pass: n < 10 ? null : round(pass / DRAWS, 3), right, among: n, firstFive: rank.filter((k) => k < 5).length, luck: Number(byLuck(least, right).toPrecision(2)), together: Number(together(t).toPrecision(2)) };
};
/** Of these many, so many are up: how often are at least nine of ten drawn from them? */
const nine = (up: number, n = N): number => { const c = (a: number, b: number): number => { let v = 1; for (let i = 0; i < b; i++) v *= (a - i) / (b - i); return a < b ? 0 : v; }; return round((c(up, 9) * (n - up) + c(up, 10)) / c(n, 10), 3); };

const lived = (who: "still" | "on" | "stranger"): Lived[] => PEOPLE.map((seed) => had<Lived>({ step: "after", who, seed }));
const still = lived("still"), on = lived("on"), stranger = lived("stranger"), whole = judged("whole", 12);
const gain = (d: readonly Lived[], qs: readonly number[], at: 0 | 4, rival: 2 | 3 = 2): Told => told(d.map((x) => { let n = 0, s = 0; for (const q of qs) (n += x[q][at]), (s += x[q][at + rival] - x[q][at + 1]); return s / Math.max(1, n); }));
const ratio = (d: readonly Lived[], q: number, at: 0 | 4, which: 1 | 2 | 3): number => round(d.reduce((s, x) => s + x[q][at + which], 0) / d.reduce((s, x) => s + x[q][at], 0), 4);
const questions = Object.fromEntries(ASKED.map((name, q) => [name, {
  moments: round(mean(still.map((x) => x[q][0])), 1), changes: round(mean(still.map((x) => x[q][4])), 1),
  bits: { copycat: ratio(still, q, 0, 3), general: ratio(still, q, 0, 2), still: ratio(still, q, 0, 1), on: ratio(on, q, 0, 1) },
  which: { copycat: ratio(still, q, 4, 3), general: ratio(still, q, 4, 2), still: ratio(still, q, 4, 1), on: ratio(on, q, 4, 1) },
  gain: { still: gain(still, [q], 0), on: gain(on, [q], 0), stranger: gain(stranger, [q], 0) },
  gainWhich: { still: gain(still, [q], 4), on: gain(on, [q], 4), stranger: gain(stranger, [q], 4) },
}]));
/** T4 as friends.ts asks it: where something changed, all questions together. And against the mean of the others' points. */
const t4 = (a: Told) => ({ ...a, of: N, share: round(a.up / N, 3), pass: nine(a.up) });
const against = (d: readonly Judged[], qs = ALL): Told => { const t = table(d, "changes", qs); return told(t.map((row, i) => (mean(row.filter((_, j) => j !== i)) - row[i]) / Math.max(1, over(d[i].changed, qs)))); };
const handed = (d: readonly Judged[]): number => { let up = 0; const t = table(d, "changes"); d.forEach((x, i) => t[i].forEach((v, j) => { if (j !== i && v < over(x.changes[0], ALL)) up++; })); return round(up / (N * (N - 1)), 3); };
const ownAtChanges = (d: readonly Judged[]): Told => { const t = table(d, "changes"); return told(d.map((x, i) => (over(x.changes[0], ALL) - t[i][i]) / Math.max(1, over(x.changed, ALL)))); };
const ownAll = (d: readonly Judged[], q: number): Told => told(d.map((x) => (x.bits[0][q] - x.bits[PEOPLE.indexOf(PEOPLE[d.indexOf(x)]) + 1][q]) / Math.max(1, x.asked[q])));
const one = (kind: string, minutes: number) => { const d = judged(kind, minutes); return { t3: known(table(d, "bits")), t4: t4(ownAtChanges(d)), others: t4(against(d)), gain: Object.fromEntries(ASKED.map((q, i) => [q, ownAll(d, i)])) }; };

const index: { seed: number; day: number; cell: string; hand: string; minutes: number }[] = JSON.parse(readFileSync(join(arg("records", ""), "index.json"), "utf8")).records;
const handOf = (s: number): string => { const h = new Set(index.filter((e) => e.seed === s).map((e) => e.hand)); return h.size === 1 ? [...h][0] : "both"; };
const among = (keep: (seed: number) => boolean) => { const i = PEOPLE.flatMap((s, k) => (keep(s) ? [k] : [])), t = table(whole, "bits"); return known(i.map((a) => i.map((b) => t[a][b]))); };
/** The pace of the half without an end was chosen on these twelve (math/rates.ts, 20 December 2026), so the rest are counted by themselves as well. */
const free = PEOPLE.filter((_, i) => N < 60 || i < 12 || i >= 24), only = <X>(d: readonly X[]): X[] => d.filter((_, i) => free.includes(PEOPLE[i]));
const atChanges = told(only(still).map((x) => ALL.reduce((s, q) => s + x[q][6] - x[q][5], 0) / Math.max(1, ALL.reduce((s, q) => s + x[q][4], 0))));
const sim = {
  network: { version: W.version, made: W.made, from: W.from, hyper: W.hyper, size: netOf("whole").size, measured: (W as { measured?: unknown }).measured ?? null },
  people: N, minutes: mean(index.filter((e) => PEOPLE.includes(e.seed)).map((e) => e.minutes)), villages: new Set(index.filter((e) => PEOPLE.includes(e.seed)).map((e) => e.cell)).size,
  questions,
  t3: { ...known(table(whole, "bits")), byQuestion: Object.fromEntries(ASKED.map((q, i) => [q, known(table(whole, "bits", [i]))])), changesOnly: known(table(whole, "changes")), sameHand: { keys: among((s) => handOf(s) === "keys"), thumb: among((s) => handOf(s) === "thumb") } },
  t4: { own: t4(gain(still, ALL, 4)), others: t4(against(whole)), handedRound: handed(whole), learningOn: t4(gain(on, ALL, 4)), strangerLearningOn: t4(gain(stranger, ALL, 4)) },
  notChosenOn: { people: free.length, t3: among((s) => free.includes(s)), t4: { ...atChanges, of: free.length, share: round(atChanges.up / free.length, 3) } },
  minutesOfDayOne: Object.fromEntries(KINDS.whole.minutes.map((m) => [m, one("whole", m)])),
  lacking: Object.fromEntries(Object.keys(KINDS).map((k) => [k, one(k, 12)])),
};
const before = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
mkdirSync(join(OUT, ".."), { recursive: true });
writeFileSync(OUT, JSON.stringify({ ...before, sim, math: JSON.parse(readFileSync(join(import.meta.dirname, "math/measured.json"), "utf8")) }, null, 1) + "\n");
const pm = (x: Told) => `${x.mean.toFixed(4)} [${x.low.toFixed(4)}, ${x.high.toFixed(4)}] up ${x.up}`;
console.log(`T3 ${JSON.stringify(sim.t3, (k, v) => (k === "byQuestion" || k === "sameHand" ? undefined : v))}`);
for (const q of ASKED) console.log(`${q.padEnd(7)} general ${questions[q].bits.general}  copycat ${questions[q].bits.copycat}  still ${pm(questions[q].gain.still)}  on ${pm(questions[q].gain.on)}  T3 by it alone ${sim.t3.byQuestion[q].ofTen}`);
console.log(`T4 own ${JSON.stringify(sim.t4.own)}\n   others ${JSON.stringify(sim.t4.others)}\n   anybody's ${sim.t4.handedRound}; learning on ${JSON.stringify(sim.t4.learningOn)}; a stranger's learning on ${JSON.stringify(sim.t4.strangerLearningOn)}`);
for (const [k, v] of [...Object.entries(sim.minutesOfDayOne).map(([m, v]) => [`${m} min`, v] as const), ...Object.entries(sim.lacking)]) console.log(`${k.padEnd(8)} of ten ${v.t3.ofTen} [${v.t3.low}, ${v.t3.high}] passes ${v.t3.pass}  T4 ${v.t4.up}/${N}  others ${v.others.up}/${N}  at changes ${pm(v.t4)}`);
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
