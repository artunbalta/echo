// Run from the newer apps/web with node --import tsx scripts/compareMixed.mts /absolute/path/to/older/apps/web [seed] [n].
// The simulator was originally written after Study 02. It is a regression suite for later releases.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const read = (root: string, file: string) =>
  import(pathToFileURL(resolve(root, "src/lib", file + ".ts")).href);
const older = await read(process.argv[2], "first/blindStudy");
const newer = await read(".", "first/blindStudy");
const { forecastNote } = await read(".", "knowable/visit");
const { storyLength } = await read(".", "knowable/notes");
const { ContextNet } = await read(".", "knowable/contextNet");
const { probes } = await read(".", "knowable/challenge");
assert.deepEqual(probes, (await read(process.argv[2], "knowable/challenge")).probes);
const n = Number(process.argv[4] ?? 8192),
  seed = Number(process.argv[3] ?? 1872706367);
assert.ok(Number.isSafeInteger(n) && n > 1 && Number.isSafeInteger(seed));
const archive = process.argv[5] === "--export" ? process.argv[6] : undefined;
const inputs: number[] = [];
let state = seed;
function draw() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return (state + 0.5) / 4294967296;
}
const normal = () => Math.sqrt(-2 * Math.log(draw())) * Math.cos(2 * Math.PI * draw());
const out = [],
  bins = Array.from({ length: 10 }, () => ({ n: 0, p: 0, y: 0 }));
for (let i = 0; i < n; i++) {
  const base = normal(),
    sensitivity = normal(),
    habit = 0.52 * normal(),
    drift = 0.55 * normal(),
    costs = [0.75 * normal(), 0.75 * normal(), 0.75 * normal()],
    topics = new Map();
  let prev = 0,
    anchor = 0,
    replacement = 0,
    oracle = 0;
  let mask = 0;
  const nowLoss: number[] = [],
    previousLoss: number[] = [];
  const shadow = new ContextNet();
  let a = older.startStudy(),
    b = newer.startStudy();
  for (let k = 0; k < 24; k++) {
    assert.deepEqual(a.current.options, b.current.options);
    const c = b.current.forecast?.cost ?? probes[k - 18][0];
    const t = b.current.topic ?? probes[k - 18]?.[1] ?? "unspecified";
    if (!topics.has(t)) topics.set(t, 0.65 * normal());
    const j = ["quick", "delay", "comfort"].indexOf(c);
    assert.ok(j >= 0);
    const value =
      base +
      costs[j] +
      topics.get(t) +
      (1 + 0.65 * sensitivity) * [0.52, -0.39, -0.13][j] +
      habit * prev +
      (drift * (k - 11.5)) / 11.5;
    const chance = 1 / (1 + Math.exp(-value));
    const y = draw() < chance ? 1 : 0;
    if (k < 18) {
      // These are genuinely next-decision forecasts before observing y.
      nowLoss.push((b.current.forecast.trial.p[0] - y) ** 2);
      previousLoss.push((a.current.forecast.trial.p[0] - y) ** 2);
    } else {
      // An unattainable reference. Knows latent parameters AND preceding hidden replies.
      // Only the simulator has access. Never an input to either forecast.
      oracle += (chance - y) ** 2 / 6;
    }
    if (k < 18) shadow.observe({ cost: c, topic: b.current.topic }, 1 - y);
    if (k >= 18) {
      // Keep the conditional-rate estimate and the same fallback. Replace
      // only the learned output with its statistical anchor.
      const q = shadow.anchor({ cost: c, topic: t }).p;
      const a0 = b.visit.challenge.late.echo[k - 18];
      const base = b.noNetworks[k - 18];
      const { p: active, mix } = forecastNote(b.visit, c, t, storyLength + k - 18).trial;
      assert.equal(active[0], a0);
      const v = (mix[0] + mix[1]) * base + (mix[2] + mix[3]) * q;
      anchor += (q - y) ** 2 / 6;
      replacement += (v - y) ** 2 / 6;
      const p = b.visit.challenge.late.echo[k - 18];
      const bin = bins[Math.floor(10 * p)];
      bin.n++;
      bin.p += p;
      bin.y += y;
    }
    mask |= (1 - y) << k;
    prev = 2 * y - 1;
    a = older.answerStudy(a, k, 1 - y);
    b = newer.answerStudy(b, k, 1 - y);
  }
  if (archive) inputs.push(mask);
  const { echo: before, early: beforeEarly, middle: beforeMiddle } = older.studyScores(a).losses;
  const avg = (a: number[], n: number) => a.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const { early, middle, echo, frequency, noNetworks, network } = newer.studyScores(b).losses;
  out.push({
    before,
    beforeEarly,
    beforeMiddle,
    first6: avg(nowLoss, 6),
    first12: avg(nowLoss, 12),
    previous6: avg(previousLoss, 6),
    previous12: avg(previousLoss, 12),
    gainFirst6: avg(previousLoss, 6) - avg(nowLoss, 6),
    gainFirst12: avg(previousLoss, 12) - avg(nowLoss, 12),
    gainEarly: beforeEarly - early,
    gainMiddle: beforeMiddle - middle,
    oracle,
    anchor,
    replacement,
    vsReplacement: replacement - echo,
    network,
    early,
    middle,
    echo,
    frequency,
    noNetworks,
    change: before - echo,
    learning: early - echo,
    vsFrequency: frequency - echo,
    net: noNetworks - echo,
  });
}
if (archive)
  writeFileSync(resolve(archive, "mixed.json"), JSON.stringify({ policy: "continuous", echo: inputs }));
const stats: Record<string, unknown> = {};
for (const name of Object.keys(out[0]) as (keyof (typeof out)[number])[]) {
  const mu = out.reduce((s, x) => s + x[name], 0) / n;
  const se = Math.sqrt(out.reduce((s, x) => s + (x[name] - mu) ** 2, 0) / (n * (n - 1)));
  stats[name] = { mean: mu, monteCarloSE: se };
}
console.log(
  JSON.stringify(
    {
      synthetic: true,
      seed,
      n,
      stats,
      calibrationDeciles: bins.map((b) => ({ n: b.n, p: b.p / b.n, y: b.y / b.n })),
    },
    null,
    2,
  ),
);
