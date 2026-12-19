import type { Areas, Band } from "./villageContext";
import { villageForecast } from "./villageNet";
import { probes, type Challenge, type Snapshot } from "./challenge";
import { nextSequence, notePrompt, predictTrial, type Trial } from "./learning";
import { story, storyLength } from "./notes";
import { contextEvidence, replyLimit, type Domain, type Habit } from "./habits";
export type Cost = "quick" | "delay" | "comfort";
export type Choice = 0 | 1; // 0 = take on the cost. Independent of button position.
export type Example = { cost: Cost; choice: Choice };
export type Forecast = {
  trial?: Trial;
  slot?: number;
  cost: Cost;
  p: number;
  baseline: number;
  call: Choice | null;
  history: number;
  similar: number;
};
export type Decision = Example & {
  seq?: number;
  speaker: string;
  band?: Band;
  topic?: Domain;
  scene: number;
  forecast: Forecast;
  delegated: boolean;
  ignored?: boolean;
};
export type Visit = {
  challenge?: Challenge;
  actions?: Habit[];
  areas?: Areas;
  offset?: number;
  initial: Example[];
  log: Decision[];
};

export function voyageExamples(choices: readonly Choice[]): Example[] {
  const costs: Cost[] = ["quick", "delay", "comfort", "delay"];
  return choices.length === costs.length ? choices.map((choice, i) => ({ cost: costs[i]!, choice })) : [];
}

// Bernoulli posterior means. Pseudocounts prevent one answer from
// determining the next. Earlier ferry answers get half the local weight.
function frequency(history: readonly (Example & { weight: number })[], cost?: Cost, decay = 1) {
  let a = 1,
    b = 1,
    relevance = 1;
  for (let i = history.length - 1; i >= 0; i--) {
    const x = history[i]!;
    if (!cost || x.cost === cost) {
      if (x.choice === 0) a += x.weight * relevance;
      else b += x.weight * relevance;
    }
    relevance *= decay;
  }
  return a / (a + b);
}

export function forecastVisit(state: Visit, cost: Cost, topic?: Domain): Forecast {
  const data = state.initial.map((x) => ({ ...x, weight: 0.5 }));
  // Rebuild from the retained evidence after corrections. Never replace
  // a historical forecast with a hindsight estimate.
  const weights = [0.15, 0.25, 0.4, 0.2];
  const opinions = (key: Cost) => [
    0.5,
    frequency(data),
    frequency(data, key),
    frequency(data, undefined, 0.6),
  ];
  for (const x of state.log) {
    if (x.ignored || x.delegated) continue;
    const q = opinions(x.cost);
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      const probability = x.choice === 0 ? q[i]! : 1 - q[i]!;
      sum += weights[i] = weights[i]! * probability;
    }
    for (let i = 0; i < weights.length; i++) weights[i] = weights[i]! / sum;
    data.push({ cost: x.cost, choice: x.choice, weight: 1 });
  }
  const q = opinions(cost);
  const prior = q.reduce((sum, value, i) => sum + weights[i]! * value, 0);
  const evidence = contextEvidence(state, cost, topic);
  const nearby = data.filter((x) => x.cost === cost).length;
  const strength = 2 + Math.sqrt(nearby);
  const p = evidence.mass ? (prior * strength + evidence.support) / (strength + evidence.mass) : prior;
  return {
    cost,
    p,
    baseline: q[1]!,
    call: Math.abs(p - 0.5) < 1e-9 ? null : p > 0.5 ? 0 : 1,
    history: data.length + (evidence.mass > 0 ? 1 : 0),
    similar: nearby,
  };
}

// Preview estimates and measured decisions share a policy. Only actual
// choices with a frozen menu are allowed to become a measured example.
export function forecastNote(s: Visit, cost: Cost, topic?: Domain, slot = -1, speaker?: string): Forecast {
  const f = forecastVisit(s, cost, topic);
  const raw = predictTrial(s, notePrompt(slot, cost, topic), [f.p, 1 - f.p]);
  // Frozen test probes are identical to Study 07.
  const trial = slot < storyLength ? villageForecast(s, raw, cost, topic, speaker) : raw;
  const p = trial.p[0];
  return {
    ...f,
    history: trial.local ? Math.max(1, f.history) : f.history,
    p,
    call: Math.abs(p - 0.5) < 1e-9 ? null : p > 0.5 ? 0 : 1,
    ...(slot >= 0 ? { slot, trial } : {}),
  };
}
// Hold the opening arc fixed. Keep each two-part exchange together, and
// never offer the same pair twice in a round. Only reorder unplayed pairs.
export function nextNote(s: Visit): number {
  const i = (s.offset ?? 0) + s.log.length;
  const pos = i % storyLength;
  if (pos % 2 === 1) return (s.log.at(-1)?.forecast.slot ?? pos - 1) + 1;
  if (pos < 8) return pos;
  const used = new Set(s.log.slice(-pos).map((row) => row.forecast.slot ?? row.scene % storyLength));
  let best = pos,
    high = -Infinity;
  const entropy = (v: number) => -v * Math.log(v) - (1 - v) * Math.log(1 - v);
  for (let slot = 8; slot < storyLength; slot += 2) {
    if (used.has(slot)) continue;
    const meta = story(slot, false, false, []);
    const f = forecastNote(s, meta.cost, meta.topic, slot);
    const a = f.trial!.neural[0],
      b = f.trial!.ablated[0];
    const disagreement = entropy((a + b) / 2) - (entropy(a) + entropy(b)) / 2;
    const value = disagreement + 0.2 * entropy(f.p);
    if (value > high) {
      best = slot;
      high = value;
    }
  }
  return best;
}
export function decideVisit(
  state: Visit,
  speaker: string,
  scene: number,
  forecast: Forecast,
  action: Choice | "echo",
  topic?: Domain,
  band?: Band,
): Visit {
  if (scene !== (state.offset ?? 0) + state.log.length) return state;
  const choice = action === "echo" ? forecast.call : action;
  if (choice === null) return state;
  const delegated = action === "echo";
  const entry = {
    seq: nextSequence(state),
    speaker,
    ...(state.areas && !delegated && band !== undefined ? { band } : {}),
    scene,
    topic,
    cost: forecast.cost,
    forecast: delegated ? { ...forecast, trial: undefined } : forecast,
    choice,
    delegated,
  };
  // Roll old pairs out together. The absolute scene number never goes backwards.
  const next: Visit =
    state.log.length >= replyLimit
      ? { ...state, offset: (state.offset ?? 0) + 2, log: [...state.log.slice(2), entry] }
      : { ...state, log: [...state.log, entry] };
  if (delegated || !forecast.trial || state.challenge?.late) return next;
  const n = scoredNotes(next);
  if (!state.challenge && n === 6) next.challenge = { early: checkpoint(next), answers: [] };
  if (state.challenge && n === 18) next.challenge = { ...state.challenge, late: checkpoint(next) };
  return next;
}

export function scoredNotes(s: Visit) {
  return s.log.filter((x) => x.forecast.trial && !x.delegated).length;
}
function checkpoint(s: Visit): Snapshot {
  const forecasts = probes.map(([cost, topic], i) => forecastNote(s, cost, topic, storyLength + i).trial!);
  return {
    echo: forecasts.map((t) => t.p[0]),
    neural: forecasts.map((t) => t.neural[0]),
    frequency: forecasts.map((t) => t.baseline[0]),
  };
}

export function visitResults({ log }: Visit) {
  // Keep all past tests (including a correction) in the historical record.
  // A tie counts for probability loss but has no directional call.
  let correct = 0,
    calls = 0,
    n = 0,
    brier = 0,
    reference = 0;
  for (const x of log) {
    if (x.delegated || !x.forecast.history) continue;
    const target = x.choice === 0 ? 1 : 0;
    n++;
    brier += (x.forecast.p - target) ** 2;
    reference += (x.forecast.baseline - target) ** 2;
    if (x.forecast.call !== null) {
      calls++;
      if (x.forecast.call === x.choice) correct++;
    }
  }
  return { correct, calls, n, brier: n ? brier / n : null, reference: n ? reference / n : null };
}
