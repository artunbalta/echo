import layers from "./villageWeights.json";
import { encode } from "./villageContext";
import type { Visit, Cost } from "./visit";
import type { Domain } from "./habits";
import type { Trial } from "./learning";

function forward(x: number[]) {
  for (const [i, layer] of layers.entries()) {
    x = layer.w.map((row, j) => {
      let y = layer.b[j];
      for (let k = 0; k < x.length; k++) y += x[k] * row[k];
      return i === layers.length - 1 ? y : y / (1 + Math.exp(-y));
    });
  }
  return x[0];
}

const bound = (v: number, max: number) => Math.max(-max, Math.min(max, v));
const correct = (p: number, y: number) => (y === 0 ? p : 1 - p);
// Separate evidence about the same person from more tentative associations
// with movement, attention and timing. A player can contradict either one.
export function contextWeight(s: Visit) {
  let who = 0,
    other = 0;
  for (const x of s.log) {
    if (x.ignored || x.delegated) continue;
    const c = x.forecast.trial?.local;
    if (!c) continue;
    const compare = (p: number, q: number) => Math.log(correct(p, x.choice) / correct(q, x.choice));
    who = bound(0.94 * who + compare(c.familiar, c.base), 4);
    other = bound(0.94 * other + compare(c.candidate, c.familiar), 4);
  }
  return {
    direct: 0.95 / (1 + Math.exp(-(0.95 + 2 * who))),
    indirect: 0.93 / (1 + Math.exp(-(0.05 + 2.8 * other))),
  };
}
export function villageForecast(s: Visit, trial: Trial, cost: Cost, topic?: Domain, speaker?: string): Trial {
  if (!s.areas) return trial;
  const { base: x, places, people, pace } = encode(s, cost, topic, speaker);
  const cues = [...places, ...people, ...pace];
  if (!cues.some(Boolean)) return trial;
  // Mask cue groups while holding all earlier answers and the query fixed.
  const masked = forward([...x, ...cues.map(() => 0)]);
  const direct = forward([...x, ...places.map(() => 0), 0, 0, ...people.slice(2), ...pace.map(() => 0)]);
  const full = forward([...x, ...cues]);
  const base = trial.p[0];
  const link = (shift: number) => 1 / (1 + Math.exp(Math.log((1 - base) / base) - bound(shift, 1.3)));
  const familiar = link(direct - masked);
  const candidate = link(full - masked);
  const weights = contextWeight(s);
  const w = weights.indirect + (1 - weights.indirect) * weights.direct;
  const contribution = weights.indirect * candidate + (1 - weights.indirect) * weights.direct * familiar;
  const mix = trial.mix.map((a) => a * (1 - w));
  const weight = mix[2] + w;
  const head = (mix[2] * trial.neural[0] + contribution) / weight;
  mix[2] = weight;
  const p = (1 - w) * base + contribution;
  return { ...trial, mix, neural: [head, 1 - head], p: [p, 1 - p], local: { base, familiar, candidate } };
}

export function contextScore(s: Visit) {
  let n = 0,
    before = 0,
    after = 0;
  for (const row of s.log) {
    const t = row.forecast.trial;
    if (!t?.local || row.delegated || row.ignored) continue;
    n++;
    before -= Math.log(correct(t.local.base, row.choice));
    after -= Math.log(correct(t.p[0], row.choice));
  }
  return n ? { n, before: before / n, after: after / n } : undefined;
}
