import { predict } from "./model";
import type { Pick } from "./story";

// Offline replay. No changes to sealed forecasts, field events or score.
// Fit each expert's relative weight on earlier outcomes only. The first
// answer is a warm-up and sets no expert's initial odds.
export function replay(answers: readonly Pick[]) {
  if (answers.length !== 4 || answers.some(x => x !== 0 && x !== 1)) throw Error("crossing");
  const likelihood = [1, 1, 1];
  return answers.slice(1).map((answer, i) => {
    const history = answers.slice(0, i + 1);
    const sealed = predict(history);
    const scene = sealed.baseline / 10000;
    const personal = sealed.p / 10000;
    // Exchangeable Bernoulli predictor under Jeffreys' prior. Ignores
    // context completely but can capture a consistent answer preference.
    const frequency = (history.filter(x => x === 0).length + 0.5) / (history.length + 1);
    const experts = [scene, personal, frequency];
    const total = likelihood.reduce((a, b) => a + b);
    const weights = likelihood.map(w => w / total);
    const average = experts.reduce((sum, p, j) => sum + weights[j]! * p, 0);
    const y = Number(answer === 0);
    const probability = (p: number) => y ? p : 1 - p;
    const score = (p: number) => ({ p, brier: (y - p) ** 2, bits: -Math.log2(probability(p)) });
    experts.forEach((p, j) => { likelihood[j] = likelihood[j]! * probability(p); });
    return { scene: score(scene), personal: score(personal), frequency: score(frequency), average: score(average), weights };
  });
}
