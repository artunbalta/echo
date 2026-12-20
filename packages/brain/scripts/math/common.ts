/**
 * What the measurements of docs/MATH.md have in common: who is walking, who does the counting, where the numbers go.
 *
 *   node --import tsx scripts/math/<name>.ts [--records <folder>] [--weights weights/v1.json] [--people 12] [--cores 2]
 *
 * With `--records`, the days of the invented people of packages/sim (scripts/walk.ts) who were kept apart from the
 * training; without, the walkers of the flat field (src/toy.ts), so anybody can run it with nothing else. Nobody in
 * either is real. What is found is printed and kept in measured.json beside these files, each under its script's name
 * with what it was measured on.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Worker, isMainThread, parentPort } from "node:worker_threads";
import { ASKED, CHI, HZ, History, Live, Net, PACKED, THINGS, describe, newEnc, newSight, newTick, rng, somebody, unpack, type Asked, type Hyper, type LiveOptions, type Point, type Probe, type Weights } from "../../src/index";

export const arg = (k: string, d: string): string => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
export const CORES = Number(arg("cores", "2"));
const RECORDS = arg("records", ""), BRAIN = join(import.meta.dirname, "../..");
const NEWEST = ["v1", "v0"].map((v) => join(BRAIN, `weights/${v}.json`)).find(existsSync)!;
export const W: Weights = JSON.parse(readFileSync(arg("weights", NEWEST), "utf8"));
export const netWith = (h: Partial<Hyper> = {}): Net => new Net({ ...W, hyper: { ...W.hyper, ...h } });

interface Entry { file: string; seed: number; day: number; split: string }
const LIST: Entry[] = RECORDS ? ((j) => j.records ?? j)(JSON.parse(readFileSync(join(RECORDS, "index.json"), "utf8"))) : [];
/** Seeds of people nobody was trained on. */
export const PEOPLE: number[] = RECORDS
  ? [...new Set(LIST.filter((e) => e.split === arg("split", "test")).map((e) => e.seed))].slice(Number(arg("skip", "0"))).slice(0, Number(arg("people", "12")))
  : Array.from({ length: Number(arg("people", "12")) }, (_, i) => 3001 + i);
/** The ticks of one day of somebody. `minutes` only counts where the day is made here and not read. */
export function* day(seed: number, which: number, minutes = 12): Generator<Float32Array> {
  if (!RECORDS) return yield* somebody(seed, minutes * 60 * HZ, which);
  const e = LIST.filter((x) => x.seed === seed).sort((a, b) => a.day - b.day)[which], b = readFileSync(join(RECORDS, basename(e.file))), d = new DataView(b.buffer, b.byteOffset, b.byteLength), r = newTick();
  for (let i = 0; i + PACKED <= b.length; i += PACKED) unpack(d, i, r), yield r;
}
export const liveWith = (o: Partial<LiveOptions> & { hyper?: Partial<Hyper> } = {}): Live => new Live({ weights: netWith(o.hyper), rand: rng(1), ...o });

/** Every `step`th moment of a day, as a point is asked about it. */
export function moments(net: Net, seed: number, which: number, step: number, most = 1e9): Probe[] {
  const out: Probe[] = [], h = new History();
  let i = 0;
  for (const r of day(seed, which)) {
    h.push(r);
    if (i++ % step) continue;
    const e = newEnc(), s = newSight(), chi = new Float32Array(THINGS * CHI);
    h.encode(r, e), net.see(e, r, s), describe(e, chi);
    out.push({ sight: s, chi });
    if (out.length >= most) break;
  }
  return out;
}

/** How much less surprised the point was than people in general, bits: over every moment, and over which change it was. */
export type Gain = Record<Asked, [n: number, me: number, general: number, changes: number, me: number, general: number]>;
export const noGain = (): Gain => Object.fromEntries(ASKED.map((q) => [q, [0, 0, 0, 0, 0, 0]])) as unknown as Gain;
export function tally(live: Live, into: Gain, when: () => boolean = () => true): void {
  (live as { on: LiveOptions["onScore"] }).on = (q, all, which) => {
    if (!when()) return;
    const a = into[q];
    a[0]++, (a[1] += all[0]), (a[2] += all[1]);
    if (which) a[3]++, (a[4] += which[0]), (a[5] += which[1]);
  };
}
/**
 * One day is learned from and the next is judged, in two ways: by the point as the first day left it, which is what that day
 * says of the person; and by the same point going on learning, which is what somebody sees who plays. `prepare` may change
 * how the point works before anything is learned, and `each` what belongs to the loop around it and not to the point.
 */
export interface TwoDays { still: Gain; on: Gain }
export function twoDays(seed: number, o: Partial<LiveOptions> & { hyper?: Partial<Hyper> } = {}, prepare?: (live: Live) => void, each?: (live: Live) => void): TwoDays & { live: Live } {
  const net = o.weights instanceof Net ? o.weights : netWith(o.hyper), first = liveWith({ ...o, weights: net });
  prepare?.(first), each?.(first);
  for (const r of day(seed, 0)) first.step(r);
  first.point.leave();
  const still = noGain(), on = noGain();
  let live = first;
  for (const [gain, learns] of [[still, false], [on, true]] as const) {
    live = liveWith({ ...o, weights: net, learns });
    (live as { point: Point }).point = first.point;
    each?.(live), tally(live, gain);
    for (const r of day(seed, 1)) live.step(r);
  }
  return { still, on, live };
}
/** The same added up over people, for printing and for keeping. */
export const both = (f: readonly TwoDays[]): { still: Record<string, [number, number]>; on: Record<string, [number, number]> } => ({ still: perMoment(add(f.map((x) => x.still))), on: perMoment(add(f.map((x) => x.on))) });
export const lines = (f: readonly TwoDays[]): string => `\n   as day one left it  ${line(add(f.map((x) => x.still)))}\n   learning on         ${line(add(f.map((x) => x.on)))}`;
export const add = (g: readonly Gain[]): Gain => { const s = noGain(); for (const x of g) for (const q of ASKED) x[q].forEach((v, i) => (s[q][i] += v)); return s; };
/** Two numbers a question: bits a moment, and bits a change. */
export const perMoment = (g: Gain): Record<string, [number, number]> => Object.fromEntries(ASKED.map((q) => { const a = g[q]; return [q, [round((a[2] - a[1]) / Math.max(1, a[0])), round((a[5] - a[4]) / Math.max(1, a[3]))]]; }));
export const line = (g: Gain): string => Object.entries(perMoment(g)).map(([q, v]) => `${q} ${v[0].toFixed(4)}/${v[1].toFixed(4)}`).join("  ");

export const round = (v: number, d = 5): number => Number(v.toFixed(d));
export const mean = (a: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };
export const pct = (a: readonly number[], q: number): number => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];

/** The same file in several workers: each job done by `work`, the answers in the order of the jobs. */
export function share<J, R>(self: string, jobs: () => J[], work: (j: J) => R): Promise<R[]> {
  if (!isMainThread) {
    parentPort!.on("message", (j: J) => parentPort!.postMessage(work(j)));
    return new Promise(() => {});
  }
  const all = jobs(), out: R[] = new Array(all.length);
  let next = 0, left = all.length;
  return new Promise((done, no) => {
    for (let c = 0; c < Math.min(CORES, all.length); c++) {
      const w = new Worker(new URL(self), { argv: process.argv.slice(2), execArgv: ["--import", "tsx"] });
      let at = -1;
      const give = () => (next < all.length ? w.postMessage(all[(at = next++)]) : void w.terminate());
      w.on("message", (r: R) => ((out[at] = r), --left || done(out), give()));
      w.on("error", no);
      give();
    }
  });
}

/** Keep what was found, under the script's name, with what it was found on. `who`, where it was not the walkers asked for with --records. */
export function keep(name: string, found: unknown, who = ""): void {
  const f = join(import.meta.dirname, "measured.json"), all = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {};
  const on = who ? { who } : { who: RECORDS ? "invented people of packages/sim, kept apart from the training" : "walkers of the flat field (src/toy.ts)", people: PEOPLE.length };
  all[name] = { on: { ...on, weights: W.version, from: W.from, hyper: W.hyper, args: process.argv.slice(2).filter((a) => !a.includes("/")).join(" ") }, found };
  writeFileSync(f, JSON.stringify(all, null, 1) + "\n");
}
