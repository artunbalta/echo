// Run from apps/web with the V2 and V6 web directories and a scratch directory.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import type { StudySession } from "../../src/lib/first/blindStudy";
const [old, frozen, out] = process.argv.slice(2);
const lib = (dir: string, name: string) => import(pathToFileURL(resolve(dir, "src/lib", name + ".ts")).href);
const { ContextNet } = await lib(frozen, "knowable/contextNet");
const { notePrompt } = await lib(frozen, "knowable/learning");
const schedule: unknown[] = [];
for (const [name, dir] of [
  ["v2", old],
  ["v6", frozen],
]) {
  const { startStudy, answerStudy } = await lib(dir, "first/blindStudy");
  const rows: unknown[] = [];
  function walk(s: StudySession, i: number) {
    const n = s.count,
      f = s.current!.forecast!,
      trial = f.trial!;
    const index = (1 << n) + i - 1;
    const request = { cost: f.cost, topic: s.current!.topic };
    if (!schedule[n]) schedule.push(request);
    assert.deepEqual(schedule[n], request);
    if (name === "v2") rows[index] = f.p;
    else {
      const ctx = new ContextNet();
      for (const a of s.visit.log) ctx.observe(notePrompt(a.forecast.slot, a.cost, a.topic), a.choice);
      const q = notePrompt(f.slot, f.cost, s.current!.topic);
      const base = n ? (ctx.opening(q) ?? ctx.predict(q, 1)) : 0.5;
      const off =
        (trial.prior[0] * trial.mix[0] + trial.baseline[0] * trial.mix[1]) / (trial.mix[0] + trial.mix[1]);
      rows[index] = { base, off, p: f.p, x: n ? [...ctx.features(q, 1), base - 0.5] : [] };
    }
    if (n < 11) for (const b of [0, 1]) walk(answerStudy(s, n, b), i + (b << n));
  }
  walk(startStudy(), 0);
  assert.equal(rows.length, 4095);
  writeFileSync(resolve(out, name + ".json"), JSON.stringify(rows));
}
writeFileSync(resolve(out, "schedule.json"), JSON.stringify(schedule));
