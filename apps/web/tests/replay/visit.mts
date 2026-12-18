// Exhaustive algebraic fixture, with no accounts, player data or network.
import { decideVisit, forecastVisit, type Cost, type Visit } from "../../src/lib/knowable/visit";
const costs: Cost[] = ["quick", "delay", "comfort", "quick", "delay", "comfort"];

function replay(picks: string) {
  let state: Visit = { initial: [], log: [] };
  const total = [0, 0, 0, 0, 0];
  const path: number[] = [];
  costs.forEach((key, i) => {
    const x = picks[i] === "+" ? 0 : 1;
    const forecast = forecastVisit(state, key);
    path.push(+forecast.p.toFixed(4));
    if (i > 0) {
      const history = state.log.filter((x) => x.cost === key);
      const local = (1 + history.filter((x) => x.choice === 0).length) / (2 + history.length);
      const last = state.log[i - 1]!.choice === 0 ? 2 / 3 : 1 / 3;
      const estimates = [0.5, forecast.baseline, local, last, forecast.p];
      estimates.forEach((p, j) => {
        total[j]! += (Number(x === 0) - p) ** 2 / 5;
      });
    }
    state = decideVisit(state, "test", i, forecast, x);
  });
  return { total, path };
}
function average(name: string, list: string[]) {
  const outcomes = list.map(replay);
  const mean = outcomes[0]!.total.map((_, i) => outcomes.reduce((a, b) => a + b.total[i]!, 0) / list.length);
  console.log([name, ...mean.map((p) => p.toFixed(4))].join("  "));
}
const all = Array.from({ length: 64 }, (_, i) =>
  i.toString(2).padStart(6, "0").replaceAll("0", "+").replaceAll("1", "-"),
);
console.log("scenario  50/50  pooled  context  last  mixture");
average("stable", ["++++++", "------"]);
average(
  "context",
  all.filter((x) => x.slice(0, 3) === x.slice(3) && new Set(x).size === 2),
);
average("reversal", ["+++---", "---+++"]);
average("uniform", all);
console.log("example", replay("+--+--").path);
