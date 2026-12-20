/**
 * What the front page says was measured (apps/web/src/lib/brain/shown.json), taken from the runs themselves so that no
 * number on it was ever typed by hand.
 *
 *   node --import tsx scripts/shown.ts <friends.json> [<friends.json> ...] [--alike <alike.json>] [--exam <night>/exam.json] --out <shown.json>
 *
 * The first are what scripts/friends.ts wrote for rooms of invented walkers the network never learned from; `alike` is what
 * packages/sim/scripts/alike.ts wrote: of two echoes, whose is nearer to somebody's next day; the exam is
 * the night's (packages/sim/scripts/night.ts), and is only told when a skill passed it. The page says whom they are of.
 */
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2), at = (k: string) => { const i = args.indexOf("--" + k); return i < 0 ? "" : args.splice(i, 2)[1]; };
const out = at("out"), exam = at("exam"), alike = at("alike");
const rooms = args.map((f) => JSON.parse(readFileSync(f, "utf8")));
if (!out || !rooms.length || rooms.some((r) => r.shuffled || !r.enough || r.net !== rooms[0].net || r.people !== rooms[0].people)) throw new Error("rooms of the same size, of one network, nobody's days handed round, and somewhere to write");
const sum = (f: (r: (typeof rooms)[0]) => number) => rooms.reduce((s, r) => s + f(r), 0), people = sum((r) => r.people);
const first = rooms.flatMap((r) => r.rows.map((w: { minutes: number[] }) => w.minutes[0])).sort((a, b) => a - b);
let night: { before: number; after: number; own: [number, number] } | null = null;
if (exam) {
  const { verdicts } = JSON.parse(readFileSync(exam, "utf8")), use = verdicts.filter((v: { passes: boolean }) => v.passes).sort((a: { leash: number }, b: { leash: number }) => b.leash - a.leash)[0];
  if (use) night = { before: Math.round(use.stuckWithout), after: Math.round(use.stuckWith), own: [use.ownWithout, use.ownWith].map((v: number) => Math.round(100 * v)) as [number, number] };
}
let echo: { people: number; of: number; themselves: number } | null = null;
if (alike) {
  const { people: all, two } = JSON.parse(readFileSync(alike, "utf8"));
  echo = { people: all.length, of: Math.round(100 * two.echo), themselves: Math.round(100 * two.own) };
}
writeFileSync(out, JSON.stringify({ net: rooms[0].net, whose: { people, right: sum((r) => r.t3.right), among: rooms[0].people, minutes: Math.round(first[first.length >> 1]), luck: Math.round(people / rooms[0].people) }, better: { people, of: sum((r) => r.t4.up) }, echo, night }) + "\n");
console.log(readFileSync(out, "utf8").trim());
