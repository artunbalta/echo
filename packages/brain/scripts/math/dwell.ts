/**
 * Does a body that asks a one-second question twice a second, and takes the new answer half the time (src/act.ts), stand
 * and walk as long as the person does? (docs/MATH.md, 10.) Somebody who starts and stops by two constant rates is the one
 * case in which everything is known exactly, and the answer is: the same share of the time, in spells longer by
 * x / (1 - e^-x), x the two rates together. The network is asked how far a body comes in the second and not what it does when
 * the second is over, so it is made to say here what it would say of such a person, and `afterwards` (src/heads.ts) turns
 * that round again. Beside it what came out before 20 December 2026, when what it said was drawn with as it stood.
 *
 *   node --import tsx scripts/math/dwell.ts
 */
import { CHI, Net, Player, T, THINGS, afterwards, newSight, newTick, noGoal, rng } from "../../src/index";
import { W, keep, mean, round } from "./common";

const net = new Net(W), row = newTick(), chi = new Float32Array(THINGS * CHI);
for (let i = 0; i < 8; i++) row[T.free + i] = 10;
/** `set`, `rest`: how many times a second they set off, and stop. */
/** What the network says of a body at this speed that stands with the chance `p` when the second is over. */
function says(v: number, p: number): number {
  let lo = 0, hi = 1;
  for (let k = 0; k < 60; k++) {
    const q = new Float32Array(33), mid = (lo + hi) / 2;
    (q[0] = mid), (q[1] = 1 - mid), afterwards(q, v);
    q[0] < p ? (lo = mid) : (hi = mid);
  }
  return lo;
}
const GOES = 1.65;
function chain(set: number, rest: number, hours: number) {
  const x = set + rest, mu = Math.exp(-x), share = set / x, off = share * (1 - mu), halt = (1 - share) * (1 - mu), pl = new Player(net, rng(7)), s = newSight(), runs: [number[], number[]] = [[], []];
  s.goal.fill(-20), (s.goal[0] = 0), (s.jump = -20);
  const stays = says(0, 1 - off), stops = says(GOES, halt);
  let now = 0, len = 0, walked = 0;
  const N = hours * 7200;
  for (let i = 0; i < N; i++) {
    const p = now ? stops : stays;
    s.a.fill(-60), (s.a[0] = Math.log(p)), (s.a[1] = Math.log(1 - p)), (row[T.speed] = now * GOES);
    const next = pl.decide(row, s, chi, null, noGoal()).pace ? 1 : 0;
    if (next !== now) runs[now].push(len / 2), (len = 0), (now = next);
    len++, (walked += next);
  }
  const longer = x / (1 - mu);
  // drawn with as it was said: it would stop and set off with those chances
  const raw = { off: 1 - stays, halt: stops };
  return { set, rest, says: { stays: round(stays, 4), stops: round(stops, 4) }, asSaid: { walks: round(raw.off / (raw.off + raw.halt), 3), standsS: round(1 / raw.off, 2), walksS: round(1 / raw.halt, 2) }, walks: { person: round(share, 3), echo: round(walked / N, 3) }, standsS: { person: round(1 / set, 2), echo: round(mean(runs[0]), 2), expected: round(longer / set, 2) }, walksS: { person: round(1 / rest, 2), echo: round(mean(runs[1]), 2), expected: round(longer / rest, 2) } };
}
const rows = [[0.05, 0.08], [0.2, 0.3], [0.5, 0.5], [1, 1], [0.1, 1.5]].map(([a, b]) => chain(a, b, Number(process.argv.includes("--long") ? 200 : 60)));
for (const r of rows) console.log(`sets off ${r.set}/s, stops ${r.rest}/s: walks ${r.walks.echo} of the time (person ${r.walks.person}); stands ${r.standsS.echo} s (person ${r.standsS.person}, expected ${r.standsS.expected}); walks ${r.walksS.echo} s (person ${r.walksS.person}, expected ${r.walksS.expected}); with the answer drawn as it was said: walks ${r.asSaid.walks} of the time, ${r.asSaid.walksS} s`);
keep("dwell", rows, "nobody: rates that were set by hand, put through the player");
