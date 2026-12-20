export const phases = ["Still", "Turn", "Walk"] as const;
export const warmup = 3000;
export const interval = 5000;
export const duration = warmup + phases.length * interval;
export function distribution(samples: number[]) {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const total = sorted.reduce((a, b) => a + b, 0);
  return {
    fps: Math.round((1e4 * samples.length) / total) / 10,
    p95: Math.round(10 * sorted[Math.ceil(samples.length * 0.95) - 1]!) / 10,
    stalls: sorted.filter((ms) => ms > 50).length,
    frames: sorted.length,
  };
}
export type TestResults = {
  rows: ReturnType<typeof distribution>[];
  width: number;
  height: number;
  min: number;
  max: number;
};
export const fixed = (x: number) => x.toFixed(2);
export function resultsText(result: TestResults) {
  const { rows, width, height, min, max } = result;
  return [
    "ECHO / Village 01",
    width + " × " + height + " CSS px, render scale " + fixed(min) + "–" + fixed(max),
    ...rows.map(
      (row, i) =>
        (phases[i] ?? "Total") +
        (row
          ? " · " +
            row.fps +
            " FPS · p95 " +
            row.p95 +
            " ms · " +
            row.stalls +
            " over 50 ms · " +
            row.frames +
            " frames"
          : " · no frames"),
    ),
  ].join("\n");
}
