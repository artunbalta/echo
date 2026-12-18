// Offline diagnostic, never called by the app. No player records or fixtures.
// Run with node --import tsx tests/learningBench.mts from apps/web.
import { decideVisit, forecastNote, nextNote, type Visit, type Choice } from "../src/lib/knowable/visit";
import { remember, toHabit } from "../src/lib/knowable/habits";
import { learningRows } from "../src/lib/knowable/learning";
import { scenes, story } from "../src/lib/knowable/notes";

const modes = [
  "constant",
  "depends on cost",
  "depends on last walk",
  "reverses at 24",
  "independent coin",
] as const;
const sessions = 24;
console.log("Synthetic only. Mean pre-choice log loss (nats). Each condition uses 24 x 48 notes.");
console.log("Rule | Echo | Frequency | Network | No trace | Network first 8 | Network last 8");
for (const mode of modes) {
  const all: (ReturnType<typeof learningRows>[number] & {i:number})[] = [];
  for (let seed = 0; seed < sessions; seed++) {
    let bits = Math.imul(seed + 1, 0x9e3779b9);
    const coin = () => {
      bits ^= bits << 13;
      bits ^= bits >>> 17;
      bits ^= bits << 5;
      return (bits >>> 31) as Choice;
    };
    let s: Visit = { initial: [], log: [] };
    for (let i = 0; i < 48; i++) {
      const run = coin();
      if (mode === "depends on last walk") s = remember(s, toHabit(run ? "run" : "stroll", "path"));
      const slot = nextNote(s);
      const { cost, topic } = story(slot, false, true, scenes(false, true));
      const f = forecastNote(s, cost, topic, slot);
      const preference = seed % 2;
      const bit =
        mode === "constant"
          ? 0
          : mode === "depends on cost"
            ? Number(cost === "delay")
            : mode === "depends on last walk"
              ? run
              : mode === "reverses at 24"
                ? Number(i >= 24)
                : coin();
      s = decideVisit(s, "synthetic", i, f, (bit ^ preference) as Choice, topic);
    }
    all.push(...learningRows(s).map((r, i) => ({ ...r, i })));
  }
  function mean(k: "loss" | "neuralLoss" | "baselineLoss" | "ablatedLoss", start = 0, end = 48) {
    const rows = all.filter((x) => x.i >= start && x.i < end);
    return (rows.reduce((sum, x) => sum + x[k], 0) / rows.length).toFixed(4);
  }
  console.log(
    [
      mode,
      mean("loss"),
      mean("baselineLoss"),
      mean("neuralLoss"),
      mean("ablatedLoss"),
      mean("neuralLoss", 0, 8),
      mean("neuralLoss", 40),
    ].join(" | "),
  );
}
