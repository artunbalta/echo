import test from "node:test";
import assert from "node:assert/strict";
import {
  decideVisit,
  forecastVisit,
  visitResults,
  voyageExamples,
  type Visit,
  type Cost,
  type Choice,
} from "../src/lib/knowable/visit";

const empty = (): Visit => ({ initial: [], log: [] });
const reply = (s: Visit, key: Cost, choice: Choice | "echo") =>
  decideVisit(s, "local", s.log.length, forecastVisit(s, key), choice);

test("a new visitor has no call and delegation is unavailable", () => {
  const s = empty();
  assert.equal(forecastVisit(s, "quick").call, null);
  assert.equal(reply(s, "quick", "echo"), s);
  assert.deepEqual(visitResults(reply(s, "quick", 0)), {
    correct: 0,
    calls: 0,
    n: 0,
    brier: null,
    reference: null,
  });
  assert.deepEqual(voyageExamples([1, 0]), []);
});

test("personal decisions respond to the situation and diverge between visitors", () => {
  const visitor = (pick: Choice) => {
    let s = empty();
    for (let i = 0; i < 3; i++) s = reply(reply(s, "quick", pick), "delay", pick ? 0 : 1);
    return s;
  };
  for (const x of [0, 1] as const) {
    const s = visitor(x);
    assert.equal(forecastVisit(s, "quick").call, x);
    assert.equal(forecastVisit(s, "delay").call, 1 - x);
    assert.ok(Math.abs(forecastVisit(s, "quick").p - forecastVisit(s, "delay").p) > 0.32);
  }
});

test("an answer cannot enter its own prediction, even on double submission", () => {
  const s = reply(empty(), "delay", 1);
  const a = reply(s, "quick", 0),
    b = reply(s, "quick", 1);
  assert.deepEqual(a.log[1]!.forecast, b.log[1]!.forecast);
  assert.equal(visitResults(a).correct, 0);
  assert.equal(visitResults(b).correct, 1);
  assert.equal(decideVisit(a, "local", 1, forecastVisit(a, "quick"), 1), a);
  assert.ok(visitResults(a).brier! > visitResults(b).brier!);
});
test("delegated replies change the story, never the training evidence or scores", () => {
  const s = reply(empty(), "quick", 1);
  const delegated = reply(s, "delay", "echo");
  assert.equal(delegated.log[1]!.choice, 1);
  assert.deepEqual(forecastVisit(delegated, "comfort"), forecastVisit(s, "comfort"));
  assert.deepEqual(visitResults(s), visitResults(delegated));
});
test("ignore rebuilds future weights without rewriting past predictions", () => {
  const s = reply(reply(empty(), "quick", 0), "quick", 1);
  const corrected = { ...s, log: s.log.map((x, i) => ({ ...x, ignored: i === 0 })) };
  assert.deepEqual(visitResults(s), visitResults(corrected));
  assert.deepEqual(forecastVisit(corrected, "quick"), forecastVisit(reply(empty(), "quick", 1), "quick"));
});
test("all six-turn histories have finite, symmetric probabilities with positive uncertainty", () => {
  for (let bits = 0; bits < 64; bits++) {
    let a = empty(),
      b = empty();
    for (const cost of ["quick", "delay", "comfort", "quick", "delay", "comfort"] as const) {
      const pa = forecastVisit(a, cost),
        pb = forecastVisit(b, cost);
      assert.ok(pa.p > 0 && pa.p < 1 && Math.abs(pa.p + pb.p - 1) < 1e-12);
      const c = ((bits >> a.log.length) & 1) as Choice;
      a = reply(a, cost, c);
      b = reply(b, cost, c === 1 ? 0 : 1);
    }
    assert.equal(visitResults(a).n, 5);
  }
});
