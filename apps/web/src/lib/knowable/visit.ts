/** A short-lived, opt-in prediction game. A forecast is fixed when the
 * question is presented. Only a person's own subsequent answer can test it.
 * There is deliberately no clock, identifier, storage, network or telemetry. */
export type Cost = "quick" | "delay" | "comfort";
export type Choice = 0 | 1; // 0 = take on the cost. Independent of button position.
export type Example = { cost: Cost; choice: Choice };
export type Forecast = {
  cost: Cost;
  p: number;
  baseline: number;
  call: Choice | null;
  history: number;
  similar: number;
};
export type Decision = Example & {
  speaker: string;
  scene: number;
  forecast: Forecast;
  delegated: boolean;
  ignored?: boolean;
};
export type Visit = { initial: Example[]; log: Decision[] };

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

export function forecastVisit(state: Visit, cost: Cost): Forecast {
  const data = state.initial.map((x) => ({ ...x, weight: 0.5 }));
  // Rebuild from the retained evidence after corrections. Never replace
  // a historical forecast with a hindsight estimate.
  const weights = [0.15, 0.25, 0.4, 0.2];
  const opinions = (key: Cost) => [0.5, frequency(data), frequency(data, key), frequency(data, undefined, 0.6)];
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
  const p = q.reduce((sum, value, i) => sum + weights[i]! * value, 0);
  return {
    cost,
    p,
    baseline: q[1]!,
    call: Math.abs(p - 0.5) < 1e-9 ? null : p > 0.5 ? 0 : 1,
    history: data.length,
    similar: data.filter((x) => x.cost === cost).length,
  };
}

export function decideVisit(
  state: Visit,
  speaker: string,
  scene: number,
  forecast: Forecast,
  action: Choice | "echo",
): Visit {
  if (state.log.some((x) => x.scene === scene)) return state;
  const choice = action === "echo" ? forecast.call : action;
  if (choice === null) return state;
  const entry = { speaker, scene, cost: forecast.cost, forecast, choice, delegated: action === "echo" };
  return { ...state, log: [...state.log, entry] };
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
