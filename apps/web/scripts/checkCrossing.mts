// Offline sensitivity check. Each row uses the same village replies for
// both releases and four simulated ferry decisions. Nothing is uploaded.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import type { Visit, Choice } from "../src/lib/knowable/visit";
import { startStudy, answerStudy } from "../src/lib/first/blindStudy";
import { probes } from "../src/lib/knowable/challenge";
type Engine = typeof import("../src/lib/knowable/visit");
const model = (dir: string): Promise<Engine> =>
  import(pathToFileURL(resolve(dir, "src/lib/knowable/visit.ts")).href);
const [previous, current] = await Promise.all([model(process.argv[2]), model(".")]);
const n = Number(process.argv[3] ?? 8192);
const seed = Number(process.argv[4] ?? 802327045);
assert.ok(Number.isSafeInteger(n) && n > 1 && Number.isSafeInteger(seed));
function rng(s: number) {
  const draw = () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) + 0.5) / 4294967296;
  return {
    draw,
    normal: () => Math.sqrt(-2 * Math.log(draw())) * Math.cos(2 * Math.PI * draw()),
  };
}
const village = rng(seed),
  ferry = rng(seed ^ 0x4c19a21);
const q: Array<{
  cost: Visit["log"][number]["cost"];
  slot: number;
  topic: Visit["log"][number]["topic"];
}> = [];
let study = startStudy();
for (let j = 0; j < 18; j++) {
  const t = study.current!;
  q.push({ cost: t.forecast!.cost, slot: t.forecast!.slot!, topic: t.topic });
  study = answerStudy(study, j, 0);
}
// Cache only identical prefix states. Key 1 is empty and higher bits
// disambiguate prefixes with leading zero answers.
function predictor(engine: Engine) {
  const cache = new Map<number, { state: Visit; values: number[] }>();
  return function lookup(initial: number, mask: number) {
    let state: Visit = {
      initial:
        initial < 0
          ? []
          : engine.voyageExamples(Array.from({ length: 4 }, (_, k) => ((initial >> k) & 1) as Choice)),
      log: [],
    };
    let prefix = 1;
    const out: number[][] = [];
    for (let j = 0; j < 12; j++) {
      const key = (initial + 1) * 4096 + prefix;
      const pick = ((mask >> j) & 1) as Choice;
      const edge = key * 2 + pick;
      prefix = 2 * prefix + pick;
      const saved = cache.get(edge);
      if (saved) {
        state = saved.state;
        out.push(saved.values);
        continue;
      }
      const { cost, slot, topic } = q[j];
      const f = engine.forecastNote(state, cost, topic, slot);
      const { prior, baseline, mix } = f.trial!;
      const off = (prior[0] * mix[0] + baseline[0] * mix[1]) / (mix[0] + mix[1]);
      const values = [f.p, off];
      out.push(values);
      state = engine.decideVisit(state, "village", j, f, pick, topic);
      if (j < 8) cache.set(edge, { state, values });
    }
    return out;
  };
}
const before = predictor(previous),
  after = predictor(current);
const levels = [1, 0.5, 0, -0.5];
const rows = levels.map(() => [] as number[][]);
const depth = [0.52, -0.39, -0.13];
for (let i = 0; i < n; i++) {
  const { normal, draw } = village;
  const base = normal(),
    sensitivity = normal(),
    habit = 0.52 * normal(),
    drift = 0.55 * normal();
  const costs = [0.75 * normal(), 0.75 * normal(), 0.75 * normal()];
  const topics = new Map<string, number>();
  let prev = 0,
    mask = 0;
  // Consume a full simulated session, just as compareMixed does.
  for (let j = 0; j < 24; j++) {
    const { cost, topic } = j < 18 ? q[j] : { cost: probes[j - 18][0], topic: probes[j - 18][1] };

    const key = topic ?? "unspecified";
    if (!topics.has(key)) topics.set(key, 0.65 * normal());
    const k = ["quick", "delay", "comfort"].indexOf(cost);
    const v =
      base +
      costs[k] +
      topics.get(key)! +
      (1 + 0.65 * sensitivity) * depth[k] +
      habit * prev +
      (drift * (j - 11.5)) / 11.5;
    prev = draw() < 1 / (1 + Math.exp(-v)) ? 1 : -1;
    if (prev < 0) mask |= 1 << j;
  }
  const raw = [base, sensitivity, ...costs],
    alt = raw.map(() => ferry.normal());
  const scene = [0, 1, 2, 1].map((k) => ({
    k,
    u: ferry.draw(),
    eps: 0.65 * ferry.normal(),
  }));
  const cold = after(-1, mask);
  for (let l = 0; l < levels.length; l++) {
    const r = levels[l];
    const a = raw.map((v, j) => v * r + Math.sqrt(1 - r * r) * alt[j]);
    let initial = 0;
    scene.forEach(({ k, u, eps }, j) => {
      if (u >= 1 / (1 + Math.exp(-(a[0] + a[2 + k] + (1 + 0.65 * a[1]) * depth[k] + eps)))) initial |= 1 << j;
    });
    const prior = before(initial, mask),
      next = after(initial, mask);
    const step = next.map(([p, off], j) => {
      assert.ok(Math.abs(off - prior[j][1]) < 1e-12);
      return [p, prior[j][0], off, cold[j][0]].map((v) => (v - (1 - ((mask >> j) & 1))) ** 2);
    });
    rows[l].push(
      [6, 12].flatMap((m) => step[0].map((_, k) => step.slice(0, m).reduce((s, v) => s + v[k], 0) / m)),
    );
  }
}
function average(a: number[]) {
  return a.reduce((s, x) => s + x, 0) / a.length;
}
console.log(
  JSON.stringify(
    {
      seed,
      n,
      synthetic: true,
      conditions: rows.map((runs, i) => ({
        correlation: levels[i],
        windows: [6, 12].map((choices, k) => {
          const losses = Array.from({ length: 4 }, (_, j) => runs.map((v) => v[k * 4 + j]));
          const score = average(losses[0]);
          return {
            choices,
            score,
            ...Object.fromEntries(
              ["v6", "networksOff", "noFerry"].map((key, r) => {
                const old = average(losses[r + 1]);
                const d = losses[r + 1].map((v, j) => v - losses[0][j]);
                const se = Math.sqrt(average(d.map((x) => (x - old + score) ** 2)) / (n - 1));
                return [key, { old, reduction: 1 - score / old, pairedSE: se }];
              }),
            ),
          };
        }),
      })),
    },
    null,
    2,
  ),
);
