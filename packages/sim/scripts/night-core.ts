/** One core of a night: keeps its villages open between rounds and answers one message at a time (scripts/night.ts). */
import { readFileSync, writeFileSync } from "node:fs";
import { Net, type SkillWeights } from "@echo/brain";
import { sit, type ExamJob } from "../src/night/exam";
import { Room, leanOf, type RoomPlan, type Who } from "../src/night/rooms";

export type Ask =
  | { do: "open"; net: string; people: string; rooms: string[]; plan: RoomPlan }
  | { do: "play"; seconds: number; skill: string; olds: string[]; to: string }
  | { do: "exam"; net: string; people: string; skill: string | null; job: ExamJob };

const read = <T>(f: string): T => JSON.parse(readFileSync(f, "utf8")) as T;
const kept = new Map<string, unknown>();
const once = <T>(f: string, make: () => T): T => (kept.has(f) ? (kept.get(f) as T) : (kept.set(f, make()), kept.get(f) as T));
let rooms: Room[] = [];

process.on("message", (m: Ask) => {
  const at = performance.now();
  if (m.do === "open") {
    const net = new Net(read(m.net)), people = read<Who[]>(m.people);
    rooms = m.rooms.map((name) => new Room(name, net, m.plan, people, (w) => leanOf(net, w)));
    process.send!({ ms: performance.now() - at });
  } else if (m.do === "play") {
    const skill = read<SkillWeights>(m.skill), olds = m.olds.map((f) => once(f, () => read<SkillWeights>(f)));
    const rows = rooms.flatMap((r) => r.play(m.seconds, skill, olds));
    writeFileSync(m.to, Buffer.concat(rows.map((r) => Buffer.from(r.buffer, r.byteOffset, r.byteLength))));
    process.send!({ ms: performance.now() - at, rows: m.to, tally: rooms.flatMap((r) => r.tally()) });
  } else {
    const net = once(m.net, () => new Net(read(m.net))), people = once(m.people, () => read<Who[]>(m.people));
    process.send!({ ms: performance.now() - at, exam: sit(net, people, m.skill ? once(m.skill, () => read<SkillWeights>(m.skill!)) : null, m.job) });
  }
});
process.send?.({ ready: true });
