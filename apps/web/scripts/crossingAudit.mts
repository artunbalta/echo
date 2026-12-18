import { replay } from "../src/lib/first/audit";
import type { Pick } from "../src/lib/first/story";

// Run from apps/web with node --import tsx scripts/crossingAudit.mts.
// Output is deterministic. No user records, telemetry or network requests.
const fixed = (value: number) => value.toFixed(5);
const methods = ["scene", "personal", "frequency", "average"] as const;
const paths = Array.from({ length: 16 }, (_, i) => {
  const path = i.toString(2).padStart(4, "0");
  const answers = Array.from(path, bit => Number(bit) as Pick);
  const rows = replay(answers);
  const scores = methods.map(method => ({
    brier: rows.reduce((sum, row) => sum + row[method].brier, 0) / rows.length,
    bits: rows.reduce((sum, row) => sum + row[method].bits, 0),
  }));
  return { path, scores };
});
const wins = (index: number) => paths.filter(p => p.scores[1]!.brier < p.scores[index]!.brier).length;
const report = [
  "# The last ferry · forecast audit",
  "",
  "These are the 16 possible answer sequences. No player data was used. Rows have no assumed frequency.",
  "",
  "0 means stopping to help. The first answer is a warm-up. Each other answer is scored against four forecasts made from earlier answers alone. The separate return ticket is excluded.",
  "",
  "The personalized forecast has lower mean Brier loss than the scene prior in " + wins(0) +
    " sequences and lower loss than a simple preference estimate in " + wins(2) + ". This count is not an estimate of player accuracy.",
  "",
  "The frequency model uses a Jeffreys prior on a constant probability of helping. The mixture begins with equal weights on the three models. Each model’s weight is multiplied by the probability it gave the observed choice, then normalized for the following prediction. Only the personalized forecast is shown as ECHO’s guess.",
];
for (const key of ["brier", "bits"] as const) {
  report.push("", "## " + (key === "brier" ? "Mean Brier loss" : "Total log loss in bits"), "",
    "Lower is better. Gain is scene loss minus personal loss. Negative values favor the scene prior.", "",
    "| Choices | Scene | Personal | Frequency | Mixture | Gain |", "|:---|---:|---:|---:|---:|---:|");
  for (const { path, scores } of paths) {
    const gain = scores[0]![key] - scores[1]![key];
    report.push("| " + path + " | " + [...scores.map(s => s[key]), gain].map(fixed).join(" | ") + " |");
  }
}
console.log(report.join("\n"));
