/**
 * How far apart the invented people are, next to how far apart one's own days are.
 *
 *   node --import tsx scripts/apart.ts <folder with index.json> [--people 300]
 *
 * For each number (how fast they go, how long they stop, how the eye moves...): the spread between people, the spread
 * between two days of one person in two villages, and the share of all spread that is the person (`icc`: 0 nothing, 1 all).
 * With all the numbers together: whose second day is this, asked of everybody's first, the nearest one; by chance one in
 * as many as there are.
 *
 * And the two that say whether there is anybody to learn: HOW THE BODY GOES and HOW THE EYE GOES, each in bits a moment.
 * The network's own questions (`Labels`: which way and how fast a second from now; how far the eye has turned by then),
 * answered by a table of what people in general do in such a moment; then again by the same table bent towards what this
 * one did on their OTHER day more often or less often than people do. What the second saves is what one day of somebody
 * says about another, in another village. A table this plain sees less of the moment than the network does, so it is a
 * measure to set one set of walkers against another by, and not a ceiling.
 *
 * WHAT IT SAID of the 300 people and 600 days of twelve minutes that the first networks were trained on (20 December 2026;
 * between people next to within one, and the person's share of it all): standing .081/.083 of the time (.49), running
 * .125/.099 of the going (.62), a pause .34/.23 in logs (.68), stops a minute 2.3/1.4 (.73), a swing of the eye .21/.12 in
 * logs (.76), walking speed, which the keys do not leave much of, .03/.04 m/s (.35), talks .10/.20 a minute (.19). So people
 * lie about as far apart as one's own two days do: they overlap, as they should. Whose second day it is comes out right for 68
 * of 300 (23 %; by chance 1), and within the first five for 45 %. How the body goes: 1.485 bits a moment, .0083 ± .0011 fewer
 * with the other day known (fewer for 217 of 300); how the eye goes: 2.173, .0384 ± .0035 fewer (226 of 300). With the habits
 * of the feet two thirds as wide and every one of them drawn by itself it had been .0029 for the body, next to nothing.
 * Whether real people lie this far apart, nobody has measured: none has played yet.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { A, B, G, HEAD, Labels, O, PACKED, SIZE, T, groupOf, newTick, unpack } from "@echo/brain";

const from = process.argv[2], most = Number(process.argv[process.argv.indexOf("--people") + 1] || Infinity) || Infinity;
const index: { file: string; seed: number; day: number }[] = JSON.parse(readFileSync(join(from, "index.json"), "utf8")).records;
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
const mid = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);

/** What a day comes to, in numbers anybody could read off its ticks. */
export function numbers(file: string): Record<string, number> {
  const buf = readFileSync(file), d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), n = buf.length / PACKED, r = newTick();
  const going: number[] = [], pauses: number[] = [], legs: number[] = [], swings: number[] = [], pitch: number[] = [], off: number[] = [], zoom: number[] = [], near: number[] = [], turn: number[] = [], bends: number[] = [];
  let still = 0, run = 0, eyeStand = 0, eyeGo = 0, jumps = 0, acts = 0, talks = 0, seated = 0, wasJump = 0, stand = 0, go = 0, idle = 0, swing = 0, wait: number[] = [], asked = -1, wasT = 0, dist = 0, last = 0, spell = 0, wasHeld = 0, keys = 0, novel = 0;
  for (let k = 0; k < n; k++) {
    unpack(d, k * PACKED, r);
    const goes = r[T.speed] > 0.15, free = !r[T.act] && !r[T.seated];
    dist += r[T.speed] / 10;
    novel += r[T.novelty];
    if (goes) {
      go++;
      if (last > 0 && free) pauses.push(Math.log(last / 10));
      last = 0;
      spell++;
      eyeGo += Math.abs(r[T.dYaw]);
      if (r[T.run]) run++;
      else if (!r[T.holding]) going.push(r[T.speed]);
      off.push(Math.abs(r[T.yawRel]));
      turn.push(r[T.turn] ** 2);
    } else {
      still++;
      if (spell > 5) legs.push(Math.log(spell / 10));
      spell = 0;
      if (free) last++, stand++, (eyeStand += Math.abs(r[T.dYaw]));
      else last = 0;
    }
    if (Math.abs(r[T.dYaw]) > 0.004) swing += r[T.dYaw];
    else if (swing) swings.push(Math.log(Math.abs(swing) + 1e-3)), (swing = 0);
    if (r[T.jump] && !wasJump) jumps++;
    wasJump = r[T.jump];
    if (r[T.begunVerb]) acts++;
    if (r[T.talking] && !wasT) talks++;
    wasT = r[T.talking];
    if (r[T.seated]) seated++;
    if (r[T.idleS] > 1) idle++;
    if (r[T.awaited] && asked < 0) asked = k;
    else if (!r[T.awaited] && asked >= 0) wait.push(Math.log((k - asked) / 10)), (asked = -1);
    const held = Math.hypot(r[T.inF], r[T.inR]) > 0.1 ? 1 : 0;
    if (held && !wasHeld) keys++;
    wasHeld = held;
    pitch.push(r[T.pitch]);
    zoom.push(Math.log(r[T.zoom]));
    for (let i = 0; i < r[T.n]; i++) {
      const q = HEAD + i * SIZE, g = groupOf(r[q + O.kind]);
      if ((g === G.villager || g === G.person) && r[q + O.distM] < 6) { near.push(r[q + O.distM]); break; }
    }
    void bends;
  }
  const min = n / 600;
  return {
    "walking speed, m/s": mean(going), "way covered, m/min": dist / min, "standing, share": still / n, "running, share of going": run / Math.max(1, go),
    "a pause, log s": mean(pauses), "pauses, spread": sd(pauses), "stops a minute": pauses.length / min, "a stretch, log s": mean(legs),
    "eye while going, rad/s": (eyeGo / Math.max(1, go)) * 10, "eye while standing, rad/s": (eyeStand / Math.max(1, stand)) * 10, "a swing, log rad": mean(swings), "swings a minute": swings.length / min,
    "pitch, rad": mean(pitch), "camera behind, log m": mean(zoom), "eye off the way, rad": mean(off), "turning, rad": Math.sqrt(mean(turn)),
    "jumps a minute": jumps / min, "acts a minute": acts / min, "talks a minute": talks / min, "seated, share": seated / n, "an answer, log s": wait.length ? mean(wait) : NaN, "hands off, share": idle / n,
    "key presses a minute": keys / min, "from people, m": mid(near), "new ground": novel / n,
  };
}

// ── one moment, as a table knows it ────────────────────────────────────────────

const step = (v: number, e: readonly number[]): number => { let i = 0; while (i < e.length && v >= e[i]) i++; return i; };
/** In what kind of moment: what one does now, for how long already; and the few kinds one's own habits are kept for. */
const LONG = [0.3, 0.7, 1.5, 3, 6, 12, 30], BODY_OF = { fine: 3 * 8 + 32 * 4 * 4, kinds: 5 }, EYE_OF = { fine: 2 * 4 * 45 * 2, kinds: 4 };
interface Asked { ctx: Uint16Array; kind: Uint8Array; y: Uint8Array; n: number }
const asked = (n: number): Asked => ({ ctx: new Uint16Array(n), kind: new Uint8Array(n), y: new Uint8Array(n), n: 0 });
/** Every moment of a day: the body's and the eye's, and what came of each a second later. */
function moments(file: string): [Asked, Asked] {
  const buf = readFileSync(file), d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), n = buf.length / PACKED, r = newTick(), body = asked(n), eye = asked(n);
  const put = (q: Asked, ctx: number, kind: number, y: number) => ((q.ctx[q.n] = ctx), (q.kind[q.n] = kind), (q.y[q.n++] = y));
  const labels = new Labels({
    soon: (_i, t, m) => {
      const o = m.row, busy = o[T.talking] ? 2 : o[T.act] || o[T.seated] ? 1 : 0;
      if (m.curA === 0) put(body, busy * 8 + step(o[T.stillS], LONG), busy ? 3 + (busy - 1) : 0, t.a);
      else {
        // how near what one might stop at is, and for how long one has been going
        let near = 99;
        for (let i = 0; i < o[T.n]; i++) { const q = HEAD + i * SIZE; if (Math.abs(o[q + O.bearing]) < 0.4 && groupOf(o[q + O.kind]) !== G.tree) near = Math.min(near, o[q + O.distM]); }
        put(body, 24 + ((m.curA - 1) * 4 + step(o[T.goingS], [1, 3, 8])) * 4 + step(near, [2, 5, 12]), o[T.run] ? 2 : 1, t.a);
      }
      put(eye, ((m.curA ? 1 : 0) * 4 + step(Math.abs(o[T.yawRel]), [0.15, 0.6, 1.5])) * 90 + m.curB * 2 + (Math.abs(o[T.dYaw]) > 0.004 ? 1 : 0), busy ? 3 : m.curA ? 1 : 0, t.b);
    },
    act() {}, goal() {}, people() {}, hold() {},
  });
  for (let k = 0; k < n; k++) unpack(d, k * PACKED, r), labels.push(r);
  return [body, eye];
}
/**
 * The bits a moment of a day costs people in general, and how many fewer it costs the same table bent by the other day:
 * what was done in each kind of moment, over what people would have done in the very same moments, drawn towards one by
 * `m` moments' worth of nothing known. `m` is one number for everybody, the best of a few; `give` is how unsure the mean is.
 */
function known(days: Asked[][], fine: number, kinds: number, Y: number): { general: number; saved: number; give: number; better: number; m: number } {
  const all = new Float64Array(fine * Y), own = days.map((p) => p.map((d) => { const c = new Float64Array(fine * Y); for (let i = 0; i < d.n; i++) c[d.ctx[i] * Y + d.y[i]]++; return c; }));
  const any = new Float64Array(kinds * Y), kindAt = new Uint8Array(fine);
  for (const p of own) for (const c of p) for (let i = 0; i < c.length; i++) all[i] += c[i];
  for (const p of days) for (const d of p) for (let i = 0; i < d.n; i++) any[d.kind[i] * Y + d.y[i]]++, (kindAt[d.ctx[i]] = d.kind[i]);
  const best = { general: 0, saved: -Infinity, give: 0, better: 0, m: 0 };
  const tries = [30, 100, 300, 1000, 3000], saved = tries.map(() => [] as number[]), general: number[] = [];
  days.forEach((p, who) => {
    // what people do in each kind of moment, without this one
    const pop = new Float64Array(fine * Y);
    for (let c = 0; c < fine; c++) {
      let s = 0, k = 0;
      for (let y = 0; y < Y; y++) (pop[c * Y + y] = all[c * Y + y] - own[who][0][c * Y + y] - own[who][1][c * Y + y]), (s += pop[c * Y + y]), (k += any[kindAt[c] * Y + y]);
      for (let y = 0; y < Y; y++) pop[c * Y + y] = (pop[c * Y + y] + (40 * (any[kindAt[c] * Y + y] + 0.5)) / (k + 0.5 * Y)) / (s + 40);
    }
    // each of the two days, with the other one known
    const was = [0, 0], now = [tries.map(() => 0), tries.map(() => 0)], n = [0, 0];
    for (const q of [0, 1]) {
      const did = new Float64Array(kinds * Y), would = new Float64Array(kinds * Y), one = own[who][q], g = own[who][1 - q];
      for (let c = 0; c < fine; c++) {
        let s = 0;
        for (let y = 0; y < Y; y++) s += one[c * Y + y];
        if (s) for (let y = 0; y < Y; y++) (did[kindAt[c] * Y + y] += one[c * Y + y]), (would[kindAt[c] * Y + y] += s * pop[c * Y + y]);
      }
      for (let c = 0; c < fine; c++) for (let y = 0; y < Y; y++) if (g[c * Y + y]) (was[q] -= g[c * Y + y] * Math.log2(pop[c * Y + y])), (n[q] += g[c * Y + y]);
      tries.forEach((m, j) => {
        const bend = did.map((v, i) => (v + m * 0.1) / (would[i] + m * 0.1));
        for (let c = 0; c < fine; c++) {
          let s = 0;
          for (let y = 0; y < Y; y++) s += pop[c * Y + y] * bend[kindAt[c] * Y + y];
          for (let y = 0; y < Y; y++) if (g[c * Y + y]) now[q][j] -= g[c * Y + y] * Math.log2((pop[c * Y + y] * bend[kindAt[c] * Y + y]) / s);
        }
      });
    }
    general.push((was[0] + was[1]) / (n[0] + n[1]));
    tries.forEach((_, j) => saved[j].push((was[0] + was[1] - now[0][j] - now[1][j]) / (n[0] + n[1])));
  });
  saved.forEach((v, j) => mean(v) > best.saved && ((best.saved = mean(v)), (best.give = sd(v) / Math.sqrt(v.length)), (best.better = v.filter((q) => q > 0).length), (best.m = tries[j])));
  best.general = mean(general);
  return best;
}

const by = new Map<number, Record<string, number>[]>();
const told = new Map<number, [Asked, Asked][]>();
for (const e of index) {
  if (!by.has(e.seed) && by.size >= most) continue;
  by.set(e.seed, [...(by.get(e.seed) ?? []), numbers(join(from, e.file))]);
  told.set(e.seed, [...(told.get(e.seed) ?? []), moments(join(from, e.file))]);
}
const people = [...by.values()].filter((d) => d.length >= 2), names = Object.keys(people[0][0]);
console.log(`${people.length} invented people, ${people[0].length} days each\n`);
console.log("                               mean  between   within    icc    from 5 in 100 ... to 95 in 100 people");
const z: number[][][] = people.map(() => [[], []]);
for (const n of names) {
  const ok = people.filter((p) => p.every((q) => !Number.isNaN(q[n]))), a = ok.map((p) => p[0][n]), b = ok.map((p) => p[1][n]), all = [...a, ...b], m = mean(all);
  const each = a.map((v, i) => (v + b[i]) / 2).sort((x, y) => x - y);
  const within = mean(a.map((v, i) => (v - b[i]) ** 2 / 2)), total = 2 * a.reduce((s, v, i) => s + ((v + b[i]) / 2 - m) ** 2, 0) / Math.max(1, a.length - 1), person = Math.max(0, (total - within) / 2);
  console.log(`${n.padEnd(27)} ${m.toFixed(3).padStart(7)} ${Math.sqrt(person).toFixed(3).padStart(9)} ${Math.sqrt(within).toFixed(3).padStart(8)} ${(person / (person + within)).toFixed(2).padStart(6)}   ${each[Math.floor(each.length * 0.05)].toFixed(3).padStart(8)} ... ${each[Math.floor(each.length * 0.95)].toFixed(3)}${ok.length < people.length ? `  (${ok.length} people)` : ""}`);
  people.forEach((p, i) => [0, 1].forEach((k) => z[i][k].push((Number.isNaN(p[k][n]) ? 0 : p[k][n] - m) / Math.sqrt(within + 1e-9))));
}
let first = 0, five = 0;
people.forEach((_, i) => {
  const far = people.map((_, j) => Math.hypot(...z[i][1].map((v, k) => Math.max(-4, Math.min(4, v - z[j][0][k])))));
  const rank = far.filter((v) => v < far[i]).length;
  if (rank === 0) first++;
  if (rank < 5) five++;
});
console.log(`\nwhose second day is it: right ${first} of ${people.length} (${((100 * first) / people.length).toFixed(0)} %, by chance ${(100 / people.length).toFixed(1)} %), among the first five ${((100 * five) / people.length).toFixed(0)} % (by chance ${(500 / people.length).toFixed(0)} %)`);
const whole = [...told.values()].filter((d) => d.length >= 2);
for (const [what, q, of, Y] of [["how the body goes", 0, BODY_OF, A], ["how the eye goes", 1, EYE_OF, B]] as const) {
  const k = known(whole.map((d) => d.map((m) => m[q])), of.fine, of.kinds, Y);
  console.log(`${what}: ${k.general.toFixed(3)} bits a moment for people in general, ${k.saved.toFixed(4)} ± ${k.give.toFixed(4)} fewer with their other day known (${((100 * k.saved) / k.general).toFixed(1)} %), fewer for ${k.better} of ${whole.length}`);
}
