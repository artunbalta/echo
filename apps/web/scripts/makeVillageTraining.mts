// Offline training only. Usage: node --import tsx scripts/makeVillageTraining.mts /tmp/visits.bin
import { writeFileSync } from "node:fs";
import { emptyAreas, encode, areas } from "../src/lib/knowable/villageContext";
import { story, scenes } from "../src/lib/knowable/notes";
import type { Visit } from "../src/lib/knowable/visit";

let seed = 219473301;
const draw = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) + 0.5) / 4294967296;
const normal = () => Math.sqrt(-2 * Math.log(draw())) * Math.cos(2 * Math.PI * draw());
function sample(logits: number[]) {
  const w = logits.map(Math.exp);
  let x = draw() * w.reduce((s, v) => s + v, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]) <= 0) return i;
  return w.length - 1;
}
const schedule = Array.from({ length: 18 }, (_, j) => story(j, false, false, scenes(false, false)));
const players = 56000;
const data = new Float32Array(players * 18 * 27);
let at = 0;
for (let i = 0; i < players; i++) {
  const a = emptyAreas();
  const s: Visit = { initial: [], log: [], areas: a, actions: [] };
  const cost = {
    quick: 0.5 + 0.68 * normal(),
    delay: -0.4 + 0.68 * normal(),
    comfort: -0.1 + 0.68 * normal(),
  };
  const taste = Array.from({ length: 8 }, normal);
  const order = Array.from({ length: 8 }, normal);
  const habit = 0.4 * normal(),
    base = 1.25 * normal(),
    speed = 0.48 * normal();
  const relation = draw() < 0.22 ? 0 : 0.55 + 0.65 * draw();
  const leisure = 0.84 * normal(),
    social = relation * base + 0.6 * normal();
  const landscape = [
    social,
    0.8 * social,
    -0.6 * social + leisure,
    -0.4 * social - leisure,
    -0.45 * social,
    -0.55 * social,
  ].map((x) => x + 0.68 * normal());
  const bias = draw() < 0.24 ? 0 : 0.5 + 0.85 * draw();
  const dialogue = taste.map((v, j) => 0.45 * order[j] + bias * v);
  const tie = 0.6 + 0.72 * draw();
  const topics = new Map<string, number>();
  const confidence = draw() < 0.22 ? 0 : 0.55 + 0.4 * draw();
  let person = 0,
    prev = 0;
  for (let j = 0; j < 18; j++) {
    const { cost: k, topic: t } = schedule[j];
    if (!topics.has(t ?? "")) topics.set(t ?? "", 0.58 * normal());
    if (j % 2 === 0) {
      const places = Math.floor(draw() * (j === 0 ? 9 : 3));
      for (let z = 0; z < places; z++) a[areas[sample(landscape)]]++;
      const talks = Math.floor(draw() * (j === 0 ? 8 : 4));
      for (let z = 0; z < talks; z++)
        s.actions!.push({
          domain: "people",
          kind: "conversation",
          verb: "ask",
          resident: "r" + sample(dialogue),
        });
      person = draw() < 0.48 ? sample(dialogue) : Math.floor(draw() * 8);
    }
    const speaker = "r" + person;
    const { base: x, places, people, pace } = encode(s, k, t, speaker);
    const mask = draw() < 0.15;
    for (const v of x) data[at++] = v;
    for (const group of [places, people, pace]) {
      const hide = mask || draw() < 0.22;
      for (const v of group) data[at++] = hide ? 0 : v;
    }
    const utility = base + cost[k] + topics.get(t ?? "")! + habit * prev + tie * taste[person];
    const r = draw();
    const evidence = utility + Math.log(r / (1 - r));
    const y = Number(evidence > 0);
    data[at++] = y;
    prev = 2 * y - 1;
    const hesitation = 0.4 + speed + 0.58 * normal() - confidence * Math.log(1 + Math.abs(evidence));
    const band = hesitation < -0.56 ? 0 : hesitation < 0.48 ? 1 : 2;
    s.log.push({
      cost: k,
      topic: t,
      speaker,
      scene: j,
      choice: y ? 0 : 1,
      band,
      delegated: false,
      forecast: { cost: k, history: j, similar: 0, p: 0.5, baseline: 0.5, call: null },
    });
  }
}
if (at !== data.length) throw Error("Update feature schema");
writeFileSync(process.argv[2], data);
