import test from "node:test";
import assert from "node:assert/strict";
import { ContextNet } from "../src/lib/knowable/contextNet";
import { answerStudy, startStudy } from "../src/lib/first/blindStudy";
import { forecastNote } from "../src/lib/knowable/visit";
import { probes } from "../src/lib/knowable/challenge";
import { storyLength } from "../src/lib/knowable/notes";
import { notePrompt } from "../src/lib/knowable/learning";
import { Policy, type Prompt } from "../src/lib/knowable/network";

test("sealed questions use the actual distance from each checkpoint without changing ordinary horizons", () => {
  // Independently replay the no-trace branch. This exercises the actual
  // combined probability without patching prototypes across module loaders.
  const net = new ContextNet(),
    online = new Policy();
  function check(q: Prompt, observed: number, expected: number) {
    const value = 0.015 * online.predict(q)[0] + 0.985 * expected;
    assert.ok(Math.abs(observed - value) < 1e-12, observed + " vs " + value);
  }
  let s = startStudy();
  for (let step = 1; step <= 18; step++) {
    const f = s.current!.forecast!;
    const q = notePrompt(f.slot!, f.cost, s.current!.topic);
    if (step > 1) {
      const expected = step <= 6 ? net.opening(q)! : net.predict(q, 1)!;
      check(q, f.trial!.ablated[0], expected);
    }
    const choice = step % 3 === 0 ? 0 : 1;
    net.observe(q, choice);
    online.update(q, choice);
    s = answerStudy(s, step - 1, choice);
    if (step % 6 !== 0) continue;
    const predicted = probes.map(([c, t], j) => {
      const query = notePrompt(storyLength + j, c, t);
      const forecast = forecastNote(s.visit, c, t, storyLength + j);
      check(query, forecast.trial!.ablated[0], net.predict(query, 19 - step + j)!);
      return forecast.p;
    });
    const saved =
      step === 6 ? s.visit.challenge!.early.echo : step === 12 ? s.middle : s.visit.challenge!.late!.echo;
    assert.deepEqual(predicted, saved);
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
