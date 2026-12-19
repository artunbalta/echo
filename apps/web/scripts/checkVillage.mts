// Offline, paired replay on a *different* population from makeVillageTraining.
// node --import tsx scripts/checkVillage.mts /path/to/v7/apps/web 8192 582103971 linked
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { forecastNote, decideVisit, nextNote, type Visit } from "../src/lib/knowable/visit";
import { scenes, story } from "../src/lib/knowable/notes";
import { arrive, emptyAreas, responseBand } from "../src/lib/knowable/villageContext";
import { remember, toHabit } from "../src/lib/knowable/habits";
import { villageForecast } from "../src/lib/knowable/villageNet";
const old: typeof import("../src/lib/knowable/visit") = await import(
  pathToFileURL(resolve(process.argv[2], "src/lib/knowable/visit.ts")).href
);
const size = Number(process.argv[3]),
  seed = Number(process.argv[4]),
  mode = process.argv[5];
assert(Number.isSafeInteger(size) && size > 1 && Number.isSafeInteger(seed));
assert(["linked", "unrelated", "reversed", "sparse"].includes(mode));
let state = seed;
const draw = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) + 0.5) / 4294967296;
const z = () => Math.sqrt(-2 * Math.log(draw())) * Math.cos(2 * Math.PI * draw());
const chance = (a: number) => 1 / (1 + Math.exp(-a));
const conditions = ["v7", "v8", "noPlaces", "noContacts", "noTime"];
const rows: number[][][] = [];
const scripts = scenes(false, false);
for (let i = 0; i < size; i++) {
  // A different prompt path for one player cannot change another player's draws.
  state = (seed + Math.imul(0x9e3779b1, i)) >>> 0;
  const base = 1.15 * z(),
    urgency = 0.63 * z(),
    habit = 0.48 * z(),
    drift = 0.59 * z();
  const costs = { quick: 0.52 + 0.77 * z(), delay: -0.39 + 0.77 * z(), comfort: -0.13 + 0.77 * z() };
  const relation = Array.from({ length: 5 }, z);
  const topics = new Map<string | undefined, number>();
  const mood = z(),
    speed = 0.46 * z();
  const preference = mode === "unrelated" ? mood : mode === "reversed" ? -base : base;
  const bond = relation.map((v) => {
    const independent = z();
    return mode === "reversed" ? -v : mode === "unrelated" ? independent : v;
  });
  let s: Visit = { initial: [], log: [], areas: emptyAreas() },
    last = 0;
  const variants = conditions.map(() => s);
  const losses = conditions.map(() => 0);
  const brier = conditions.map(() => 0);
  const hits = conditions.map(() => 0);
  const row: number[][] = [];
  let id = 0;
  for (let j = 0; j < 12; j++) {
    if (j % 2 === 0) {
      id = Math.floor(draw() * 5);
      const stops = Math.floor((j ? 3 : 8) * draw());
      // An independent trip process, no utility, picks or durations as inputs.
      for (let a = 0; a < stops; a++) {
        const k =
          draw() < chance(1.45 * preference + 0.5 * z())
            ? draw() < 0.48
              ? "green"
              : "homes"
            : draw() < 0.32
              ? "pier"
              : draw() < 0.5
                ? "trail"
                : "fields";
        if (mode !== "sparse" || (a === 0 && j === 4)) s = arrive(s, k);
      }
      const chats = Math.floor((j ? 3 : 7) * draw());
      for (let a = 0; a < chats; a++) {
        const p = Math.floor(draw() * 5),
          q = Math.floor(draw() * 5);
        const r = draw() < chance(1.55 * (bond[p] - bond[q])) ? p : q;
        if (mode !== "sparse")
          s = remember(s, { ...toHabit("ask-work", "conversation"), resident: "npc-" + r });
      }
    }
    const speaker = "npc-" + id;
    const slot = nextNote(s),
      { cost, topic } = story(slot, false, false, scripts);
    const ref = old.forecastNote({ ...s, areas: undefined }, cost, topic, slot);
    const f = forecastNote(s, cost, topic, slot, speaker);
    assert.equal(ref.p, f.trial!.local?.base ?? f.p);
    const forecasts = [ref, f];
    for (let v = 2; v < conditions.length; v++) {
      const context = { ...s, log: variants[v].log };
      if (v === 2) context.areas = emptyAreas();
      if (v === 3) context.actions = [];
      const trial = villageForecast(context, ref.trial!, cost, topic, v === 3 ? undefined : speaker);
      forecasts.push({ ...ref, trial, p: trial.p[0] });
    }
    // Draw response and reading time only after every probability is frozen.
    if (!topics.has(topic)) topics.set(topic, 0.68 * z());
    const value =
      base +
      costs[cost] +
      topics.get(topic)! +
      urgency * (cost === "quick" ? 0.52 : -0.25) +
      habit * last +
      (mode === "unrelated" ? 0 : 1.1 * relation[id]) +
      (drift * (j - 5.5)) / 6;
    const y = Number(draw() < chance(value));
    last = 2 * y - 1;
    const noise = z();
    const confidence = mode === "unrelated" ? noise : mode === "reversed" ? -last * value : last * value;
    const ms = 6800 * Math.exp(speed + 0.78 * z() - 0.45 * confidence);
    const band = responseBand(ms);
    for (let v = 0; v < conditions.length; v++) {
      const forecast = forecasts[v],
        p = forecast.p;
      if (v > 1)
        variants[v] = {
          ...variants[v],
          log: [
            ...variants[v].log,
            {
              scene: j,
              speaker,
              cost,
              topic,
              choice: y ? 0 : 1,
              delegated: false,
              forecast,
              band: v === 4 ? undefined : band,
            },
          ],
        };
      losses[v] -= Math.log(y ? p : 1 - p);
      brier[v] += (y - p) ** 2;
      hits[v] += Math.abs(p - 0.5) < 1e-9 ? 0.5 : Number(p > 0.5 === !!y);
    }
    s = decideVisit(s, speaker, j, f, y ? 0 : 1, topic, band);
    if (j === 5 || j === 11) row.push([...losses, ...brier, ...hits].map((v) => v / (j + 1)));
  }
  rows.push(row);
}
const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / size;
const report = [0, 1].map((t) => {
  const a = rows.map((row) => row[t]);
  const metrics = (k: number) =>
    Object.fromEntries(conditions.map((key, i) => [key, avg(a.map((r) => r[k * conditions.length + i]))]));
  const loss = metrics(0),
    delta = a.map((r) => r[0] - r[1]);
  const d = avg(delta),
    half = 1.96 * Math.sqrt(avg(delta.map((v) => (v - d) ** 2)) / (size - 1));
  return {
    through: (t + 1) * 6,
    loss,
    brier: metrics(1),
    accuracy: metrics(2),
    relative: (100 * d) / loss.v7,
    difference: d,
    ci: [d - half, d + half],
    win: avg(delta.map((v) => Number(v > 0))),
  };
});
console.log(JSON.stringify({ mode, size, seed, report }, null, 2));
