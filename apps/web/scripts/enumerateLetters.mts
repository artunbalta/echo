// Offline reference for scores over *all* semantic histories, without an API.
// Invoke from apps/web. Pass a checkout's apps/web and output path, in that order.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const [root, output] = process.argv.slice(2);
assert.ok(root && output);
const source = (name: string) => pathToFileURL(resolve(root, "src/lib", name + ".ts")).href;
const { startStudy, answerStudy }: typeof import("../src/lib/first/blindStudy") = await import(
  source("first/blindStudy")
);
const { probes }: typeof import("../src/lib/knowable/challenge") = await import(source("knowable/challenge"));
const schedule = [];
let s = startStudy();
for (let i = 0; i < 18; i++) {
  schedule.push({ cost: s.current!.forecast!.cost, topic: s.current!.topic });
  s = answerStudy(s, i, 0);
}
for (const [cost, topic] of probes) schedule.push({ cost, topic });
const late = new Float64Array((1 << 18) * 6),
  early = new Float64Array(64 * 6),
  middle = new Float64Array(4096 * 6);
const next = new Float64Array(4096);
function replay(run: ReturnType<typeof startStudy>, mask: number) {
  const i = run.count;
  if (i < 12) next[(1 << i) + mask] = run.current!.forecast!.trial!.p[0];
  if (i === 6) early.set(run.visit.challenge!.early.echo, mask * 6);
  if (i === 12) middle.set(run.middle!, mask * 6);
  if (i === 18) {
    late.set(run.visit.challenge!.late!.echo, mask * 6);
    return;
  }
  for (const pick of [0, 1] as const) replay(answerStudy(run, i, pick), mask + (pick << i));
}
replay(startStudy(), 0);
for (const vector of [next.subarray(1), early, middle, late]) assert.ok(vector.every((p) => p > 0 && p < 1));
writeFileSync(output, new Uint8Array(late.buffer));
writeFileSync(
  output + ".json",
  JSON.stringify({ schedule, next: Array.from(next), early: Array.from(early), middle: Array.from(middle) }),
);
