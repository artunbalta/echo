import { FERRY_STOPS, type Pick } from "./story";

export const MODEL_VERSION = 2 as const;

// Authored log-odds, NOT population estimates. See MODEL.md. Option zero
// always means stopping to help. Higher loadings connect similar situations.
type Context = readonly [offset: number, readiness: number, time: number, physical: number];
const contexts: Record<(typeof FERRY_STOPS)[number], Context> = {
  lemons: [0, 0.9, 0.1, 0.25],
  cart: [-0.18, 1.35, 0.85, 0.35],
  rain: [-0.1, 1.2, 0, 0.8],
  hat: [-0.24, 1.25, 0.5, 0.85],
  ticket: [-0.45, 1.35, 1.2, 0],
};

// Independent, zero-centred prior masses 1:2:1. Integrate all 27 possible
// states. Never select one to label the person or carry it across stories.
const axis = [-1, 0, 1];
const mass = (x: number) => (x === 0 ? 2 : 1);
const hypotheses = axis.flatMap((r) =>
  axis.flatMap((t) =>
    axis.map((e) => ({
      prior: (mass(r) * mass(t) * mass(e)) / 64,
      p: FERRY_STOPS.map((key) => {
        const [offset, readiness, time, physical] = contexts[key];
        const logOdds = offset + readiness * r + time * t + physical * e;
        return 1 / (1 + Math.exp(-logOdds));
      }),
    })),
  ),
);

const bp = (x: number) => Math.round(10000 * x);

/** Only answers already made in this run can change the next probabilities.
 * Both predictions target the same scene. No fitting to the current outcome. */
export function predict(past: readonly Pick[]) {
  const target = past.length;
  if (!FERRY_STOPS[target] || !past.every((x) => x === 0 || x === 1)) throw Error("history");
  let total = 0,
    first = 0,
    second = 0,
    priorMean = 0;
  for (const { prior, p } of hypotheses) {
    let weight = prior;
    for (const [i, answer] of past.entries()) weight *= answer === 0 ? p[i]! : 1 - p[i]!;
    const q = p[target]!;
    priorMean += prior * q;
    total += weight;
    first += weight * q;
    second += weight * q * q;
  }
  const mean = first / total;
  const p = bp(mean);
  return {
    p,
    call: (p >= 5000 ? 0 : 1) as Pick,
    baseline: bp(priorMean),
    // Posterior SD of state probabilities in bp, not a confidence interval.
    spread: bp(Math.sqrt(Math.max(0, second / total - mean * mean))),
  };
}

/** Replay one changed answer at a time, holding every other earlier answer
 * fixed. Sensitivity of the forecast only, never a claim about motives. */
export function explain(past: readonly Pick[]) {
  if (!past.length) throw Error("history");
  const original = predict(past);
  const flips = past.map((answer, index) => {
    const changed = [...past];
    changed[index] = answer === 0 ? 1 : 0;
    const alternative = predict(changed);
    return { index, alternative, delta: alternative.p - original.p };
  });
  return flips.reduce((best, f) => (Math.abs(f.delta) > Math.abs(best.delta) ? f : best));
}
