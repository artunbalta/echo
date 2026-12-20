/**
 * Does an echo move like the one it learned from, and like nobody else? (section 10, and T5 without a friend's eye.)
 *
 *   node --import tsx packages/sim/scripts/alike.ts --records <folder of scripts/walk.ts> [--net v1.json] [--skill skill.json]
 *        [--people 24] [--minutes 12] [--cores 6] [--out alike.json]
 *
 * Somebody kept apart from the training plays one day. The point learned in it is stilled, and the echo lives for as long in
 * another village by that point. Then the same nine numbers are read off three walks: the day it learned from is not one of
 * them, they are the same somebody's next day, the echo's, and the echo's that has no point and is people in general. They are
 * plain facts of a walk (how often it stops, how long, how far the eye is off the way ...) and no measure of a person.
 *
 * OF TWO ECHOES, WHICH? What a friend is asked (T5), asked of the numbers: somebody's next day, their own echo and the echo of
 * one of the others; which of the two is nearer? By luck half. The same is asked of the people's own first days, since no echo
 * can be expected to be more like somebody than they are. What all echoes have in common falls out of this, as it does for the
 * friend, who is shown two of them; so how echoes as a whole differ from people is in the table above it and not in here.
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Live, Net, PACKED, Skill, T, newTick, rng, unpack, type SkillWeights } from "@echo/brain";
import { CELLS } from "../src/cells.js";
import { Lived } from "../src/echo.js";
import { openVillage } from "../src/village.js";

const NAMES = ["stops a minute", "share standing", "log stop length", "pace", "share running", "eye off the way", "eye's swing a second", "turning a second", "jumps a minute"];

/** The nine numbers of a walk, from its ticks: only what the body does on its own feet. */
class Walk {
  private n = 0;
  private go = 0;
  private stops = 0;
  private long = 0;
  private on = 0;
  private way = 0;
  private run = 0;
  private off = 0;
  private swing = 0;
  private turn = 0;
  private jumps = 0;
  private yaw = NaN;
  private up = false;
  tick(r: Float32Array): void {
    if (r[T.act] > 0 || r[T.seated] > 0 || r[T.talking] > 0 || r[T.aboard] > 0) {
      (this.on = 0), (this.yaw = NaN);
      return;
    }
    const v = r[T.speed], s = v < 0.2;
    this.n++;
    if (s) this.on++;
    else {
      if (this.on >= 3) this.stops++, (this.long += Math.log(this.on / 10));
      (this.on = 0), this.go++, (this.way += v), (this.off += Math.abs(r[T.yawRel]));
      if (v > 2.6) this.run++;
      this.turn += Math.abs(r[T.turn]);
    }
    const jump = r[T.jump] > 0;
    if (jump && !this.up) this.jumps++;
    this.up = jump;
    // the eye against the world: the body's turn and its own
    if (this.yaw === this.yaw) this.swing += Math.abs(wrap(r[T.yawRel] - this.yaw + r[T.turn]));
    this.yaw = r[T.yawRel];
  }
  out(): number[] {
    const { n, go, stops } = this, min = Math.max(1, go) / 600;
    return [stops / min, 1 - go / n, stops ? this.long / stops : 0, this.way / Math.max(1, go), this.run / Math.max(1, go), this.off / Math.max(1, go), (10 * this.swing) / n, (10 * this.turn) / Math.max(1, go), this.jumps / min];
  }
}
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1]! : d; };

if (!isMainThread) {
  const { net: path, skill: sk, minutes } = workerData as { net: string; skill: string; minutes: number };
  const net = new Net(JSON.parse(readFileSync(path, "utf8"))), skill = sk ? (JSON.parse(readFileSync(sk, "utf8")) as SkillWeights) : null;
  const of = (f: string, live: Live | null) => {
    const b = readFileSync(f), d = new DataView(b.buffer, b.byteOffset, b.byteLength), row = newTick(), w = new Walk();
    for (let i = 0; i + PACKED <= b.length; i += PACKED) unpack(d, i, row), live?.step(row), w.tick(row);
    return w.out();
  };
  parentPort!.on("message", ({ files, seed }: { files: string[]; seed: number }) => {
    const live = new Live({ weights: net, rand: rng(1), other: null }), first = of(files[0]!, live), next = of(files[1]!, null);
    const walks = [(z: Float32Array) => (live.point.ask(z), live.point.lean()), () => null].map((lean, k) => {
      const v = openVillage({ cell: CELLS[(seed * 5 + 3) % CELLS.length]!, day: 12480 + ((seed * 53) % 365), hour: 7 + ((seed * 3.7) % 11), seed: `alike/${seed}` }), b = v.body({ ...v.somewhere(`alike/${seed}`), seed: `alike/${seed}` });
      const e = new Lived(b, { net, lean, skill: skill && !k ? new Skill(skill) : null, rand: rng(seed * 31 + k) }), w = new Walk();
      // its own row: sensing a body twice in one tick would take what happened in it for nothing
      for (let t = minutes * 600; t > 0; t--) v.tick(), e.tick(), w.tick(e.row);
      return w.out();
    });
    parentPort!.postMessage({ seed, first, next, echo: walks[0], general: walks[1] });
  });
} else {
  type Out = { seed: number; first: number[]; next: number[]; echo: number[]; general: number[] };
  const from = arg("records", ""), many = Number(arg("people", "24")), t0 = Date.now(), index = JSON.parse(readFileSync(join(from, "index.json"), "utf8"));
  const seeds = [...new Set(((index.records ?? index) as { seed: number; split: string }[]).filter((e) => e.split === "test").map((e) => e.seed))].slice(Number(arg("skip", "0"))).slice(0, many), out: Out[] = [];
  let next = 0;
  for (let c = 0; c < Number(arg("cores", "6")); c++) {
    const w = new Worker(new URL(import.meta.url), { workerData: { net: arg("net", join(import.meta.dirname, "../../brain/weights/v1.json")), skill: arg("skill", ""), minutes: Number(arg("minutes", "12")) }, execArgv: ["--import", "tsx"] });
    const give = () => (next < seeds.length ? w.postMessage({ seed: seeds[next], files: [1, 2].map((d) => join(from, basename(`p${seeds[next]}-d${d}.bin`))) }) && void 0 : void w.terminate(), next++);
    w.on("message", (m: Out) => {
      if (out.push(m) === seeds.length) tell(out.sort((a, b) => a.seed - b.seed));
      give();
    });
    w.on("error", (e) => { throw e; });
    give();
  }
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const tell = (all: Out[]) => {
    const sd = NAMES.map((_, q) => { const x = all.map((p) => p.next[q]!), m = mean(x); return Math.sqrt(mean(x.map((y) => (y - m) ** 2))) || 1; });
    const go = (a: number[], b: number[]) => NAMES.reduce((s, _, q) => s + ((a[q]! - b[q]!) / sd[q]!) ** 2, 0);
    const r = (x: number[], y: number[]) => { const a = mean(x), b = mean(y); return mean(x.map((v, i) => (v - a) * (y[i]! - b))) / (Math.sqrt(mean(x.map((v) => (v - a) ** 2)) * mean(y.map((v) => (v - b) ** 2))) || 1); };
    console.log(`${"".padEnd(22)}  the people   their echoes   people in general     alike: day with day, echo with its person`);
    NAMES.forEach((n, q) => console.log(`${n.padEnd(22)}  ${mean(all.map((p) => p.next[q]!)).toFixed(2).padStart(10)}   ${mean(all.map((p) => p.echo[q]!)).toFixed(2).padStart(12)}   ${mean(all.map((p) => p.general[q]!)).toFixed(2).padStart(17)}     ${r(all.map((p) => p.first[q]!), all.map((p) => p.next[q]!)).toFixed(2).padStart(6)}  ${r(all.map((p) => p.echo[q]!), all.map((p) => p.next[q]!)).toFixed(2).padStart(6)}`));
    // of the first days (or echoes) of two people, how often their own is the nearer one to their next day
    const two = (of: (p: Out) => number[]) => { let won = 0, n = 0; for (const p of all) for (const o of all) if (o !== p) n++, (won += go(of(p), p.next) < go(of(o), p.next) ? 1 : 0); return won / n; };
    // and how often at least so much would come of it, were echoes handed round at random
    const luck = (of: (p: Out) => number[], got: number) => { const r = rng(7), d = all.map((p) => all.map((o) => go(of(o), p.next))); let as = 0; for (let k = 0; k < 4000; k++) { const at = all.map((_, i) => i); for (let i = at.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [at[i], at[j]] = [at[j]!, at[i]!]; } let won = 0; for (let p = 0; p < all.length; p++) for (let o = 0; o < all.length; o++) if (o !== p) won += d[p]![at[p]!]! < d[p]![at[o]!]! ? 1 : 0; if (won / (all.length * (all.length - 1)) >= got - 1e-12) as++; } return (as + 1) / 4001; };
    const own = two((p) => p.first), echo = two((p) => p.echo), nearer = all.filter((p) => go(p.echo, p.next) < go(p.general, p.next)).length, p1 = luck((p) => p.first, own), p2 = luck((p) => p.echo, echo);
    console.log(`of two echoes their own is the nearer to a person's next day ${(100 * echo).toFixed(0)} times in 100 (luck 50; as much by chance ${(100 * p2).toFixed(2)} in 100); of two people's first days, ${(100 * own).toFixed(0)} (${(100 * p1).toFixed(2)})`);
    console.log(`nearer to its person than an echo of people in general: ${nearer} of ${all.length}`);
    console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (arg("out", "")) writeFileSync(arg("out", ""), JSON.stringify({ made: new Date().toISOString().slice(0, 10), names: NAMES, people: all, two: { own, echo, luck: { own: p1, echo: p2 } }, nearer }));
  };
}
