import test from "node:test";
import assert from "node:assert/strict";
import { ContextNet } from "../src/lib/knowable/contextNet";
import { answerStudy, startStudy } from "../src/lib/first/blindStudy";
import { forecastNote, voyageExamples, decideVisit, type Visit } from "../src/lib/knowable/visit";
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
        assert.equal(f.length, 65);
        assert.ok(f.every(Number.isFinite));
        const value = full.predict(p, h)!;
        assert.ok(value > 0 && value < 1);
      }
  }
  for (let h = 1; h <= 18; h++) assert.equal(keep.predict({ ...p, key: "another" }, h), full.predict(p, h));
});

test("neural forecasts are invariant to renaming subjects and changing display order", () => {
  const left = new ContextNet(),
    right = new ContextNet();
  const prompt = (i: number, alias: boolean): Prompt => ({
    kind: "story",
    cost: (["quick", "delay", "comfort"] as const)[i % 3],
    topic: (alias ? "alias-" : "name-") + (i % 4),
    key: String(alias ? i + 300 : i),
    choices: alias ? ["decline", "accept"] : ["accept", "decline"],
  });
  for (let i = 0; i < 24; i++) {
    const pick = i % 5 < 2 ? 0 : 1;
    left.observe(prompt(i, false), pick);
    right.observe(prompt(i, true), pick);
    const a = prompt(i + 2, false),
      b = prompt(i + 2, true);
    assert.deepEqual(left.features(a, 1), right.features(b, 1));
    const p = left.opening(a) ?? left.predict(a, 1)!;
    assert.ok(Number.isFinite(p) && p > 0 && p < 1);
    assert.equal(p, right.opening(b) ?? right.predict(b, 1));
  }
});

test("the sealed prediction cannot depend on any of the six answers that follow it", () => {
  let s = startStudy();
  for (let i = 0; i < 18; i++) s = answerStudy(s, i, i % 5 === 0 ? 0 : 1);
  const original = structuredClone([s.visit.challenge!.early.echo, s.middle, s.visit.challenge!.late!.echo]);
  for (let mask = 0; mask < 64; mask++) {
    let run = s;
    for (let i = 0; i < 6; i++) run = answerStudy(run, 18 + i, ((mask >> i) & 1) as 0 | 1);
    assert.deepEqual(
      [run.visit.challenge!.early.echo, run.middle, run.visit.challenge!.late!.echo],
      original,
    );
  }
});

test("every first-six path has a finite forecast and an unchanged neutral starting point", () => {
  let count = 0;
  const walk = (s: ReturnType<typeof startStudy>) => {
    if (s.count === 6) {
      count++;
      return;
    }
    const p = s.current!.forecast!.trial!.p[0];
    if (!s.count) assert.equal(p, 0.5);
    assert.ok(p > 0 && p < 1);
    walk(answerStudy(s, s.count, 0));
    walk(answerStudy(s, s.count, 1));
  };
  walk(startStudy());
  assert.equal(count, 64);
});

test("optional ferry transfer stays local and leaves the blind study neutral", () => {
  const forecast = (visit: Visit) => forecastNote(visit, "quick", undefined, 0);
  const cold: Visit = { initial: [], log: [] };
  const yes = { ...cold, initial: voyageExamples([0, 0, 0, 0]) };
  const no = { ...cold, initial: voyageExamples([1, 1, 1, 1]) };
  const a = forecast(yes);
  const b = forecast(no);
  assert.ok(a.p > 0.5 && b.p < 0.5);
  assert.equal(forecast(cold).p, 0.5);
  assert.deepEqual(a.trial!.baseline, [0.5, 0.5]);
  assert.equal(yes.log.length, 0);
  assert.equal(startStudy().current!.forecast!.p, 0.5);
  const delegated = decideVisit(yes, "guest", 0, a, "echo");
  assert.equal(forecast(delegated).p, a.p);
  assert.equal(forecast({ ...delegated, initial: [] }).p, 0.5);
});

test("the crossing head retires after twelve observed decisions and cannot affect sealed neural scores", () => {
  const s = startStudy();
  let run = s;
  for (let j = 0; j < 12; j++) {
    run = answerStudy(run, j, j % 3 === 1 ? 1 : 0);
    if (j !== 5 && j !== 11) continue;
    const visit = run.visit;
    const warm = { ...visit, initial: voyageExamples([0, 0, 1, 0]) };
    const compare = (
      cost: Visit["log"][number]["cost"],
      topic: Visit["log"][number]["topic"],
      slot: number,
    ) =>
      assert.deepEqual(
        forecastNote(warm, cost, topic, slot).trial!.neural,
        forecastNote(visit, cost, topic, slot).trial!.neural,
      );
    probes.forEach(([cost, topic], k) => compare(cost, topic, storyLength + k));
    if (j === 11) compare("delay", "animals", 12);
  }
});

test("inconsistent local choices progressively discount ferry transfer", () => {
  const model = new ContextNet();
  const q = notePrompt(0, "quick");
  const earlier = voyageExamples([0, 0, 0, 0]);
  assert.equal(model.fromCrossing(q, []), undefined);
  assert.equal(model.fromCrossing(q, earlier)!.weight, 1);
  for (let i = 1; i <= 12; i++) {
    model.observe(q, 1);
    if (i === 2) assert.equal(model.fromCrossing(q, earlier)!.weight, 0.5);
    if (i === 6) assert.equal(model.fromCrossing(q, earlier)!.weight, 0.1);
  }
  assert.equal(model.fromCrossing(q, earlier), undefined);
});
