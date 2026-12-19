import test from "node:test";
import assert from "node:assert/strict";
import { ContextNet } from "../src/lib/knowable/contextNet";
import { answerStudy, startStudy } from "../src/lib/first/blindStudy";
import { forecastNote } from "../src/lib/knowable/visit";
import { probes } from "../src/lib/knowable/challenge";
import { storyLength } from "../src/lib/knowable/notes";
import type { Prompt } from "../src/lib/knowable/network";

test("sealed questions use the actual distance from each checkpoint without changing ordinary horizons", () => {
  const log: number[] = [];
  const original = ContextNet.prototype.predict;
  ContextNet.prototype.predict = function (q, h) {
    log.push(h);
    return original.call(this, q, h);
  };
  try {
    let s = startStudy();
    for (let step = 1; step <= 18; step++) {
      log.length = 0;
      s = answerStudy(s, step - 1, step % 3 === 0 ? 0 : 1);
      if (step % 6 !== 0) continue;
      const expected = Array.from({ length: 6 }, (_, k) => 19 - step + k);
      assert.deepEqual(log.slice(0, 6), expected);
      log.length = 0;
      const predicted = probes.map(([c, t], j) => forecastNote(s.visit, c, t, storyLength + j).p);
      assert.deepEqual(log, expected);
      const saved =
        step === 6 ? s.visit.challenge!.early.echo : step === 12 ? s.middle : s.visit.challenge!.late!.echo;
      assert.deepEqual(predicted, saved);
      log.length = 0;
      forecastNote(s.visit, "quick", undefined, 0);
      assert.deepEqual(log, [1]);
    }
  } finally {
    ContextNet.prototype.predict = original;
  }
});

test("retained context is bounded, well defined at extremes and independent of prompt IDs", () => {
  const p: Prompt = {
    kind: "story",
    cost: "delay",
    topic: "animals",
    key: "example",
    choices: ["accept", "decline"],
  };
  const keep = new ContextNet(),
    full = new ContextNet();
  for (let n = 0; n < 50; n++) {
    full.observe(p, n < 26 ? 1 : n % 2);
    if (n >= 26) keep.observe(p, n % 2);
    if (n < 2) assert.equal(full.predict(p, 1), undefined);
    else
      for (let h = 1; h <= 18; h++) {
        const f = full.features(p, h);
        assert.equal(f.length, 66);
        assert.ok(f.every(Number.isFinite));
        const value = full.predict(p, h)!;
        assert.ok(value > 0 && value < 1);
      }
  }
  for (let h = 1; h <= 18; h++) assert.equal(keep.predict({ ...p, key: "another" }, h), full.predict(p, h));
});
