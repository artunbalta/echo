import { test } from "node:test";
import assert from "node:assert/strict";
import { predict, explain } from "../src/lib/first/model";
import { FERRY_STOPS, type Pick } from "../src/lib/first/story";

test("context alone is invariant to past answers and equals the mixture over possible histories", () => {
  // Integrate each earlier binary choice using the same published probabilities.
  // A coherent sequential model must recover its prior (up to rounding).
  let paths: { past: Pick[]; weight: number }[] = [{ past: [], weight: 1 }];
  const priors = [5000, 4650, 4796, 4528, 4164];
  for (const i of FERRY_STOPS.keys()) {
    const next: typeof paths = [];
    let integrated = 0;
    for (const { past, weight } of paths) {
      const { p, call, spread, baseline } = predict(past);
      assert.equal(baseline, priors[i]);
      assert.equal(call, p >= 5000 ? 0 : 1);
      assert.ok(p > 0 && p < 10000);
      assert.ok(spread > 0 && spread < 5000);
      integrated += weight * p;
      next.push({ past: [...past, 0], weight: weight * (p / 10000) });
      next.push({ past: [...past, 1], weight: weight * (1 - p / 10000) });
    }
    assert.ok(Math.abs(integrated - priors[i]!) < 1);
    paths = next;
  }
  assert.throws(() => predict([0, 1, 1, 0, 1]));
  assert.throws(() => predict([9 as Pick]));
});

test("the largest one-answer change is reproducible, sometimes earlier than the last choice", () => {
  assert.throws(() => explain([]));
  assert.equal(explain([0, 0, 0]).index, 1);
  assert.equal(explain([1, 0, 1]).index, 2);
  let sameCall = false;
  let changedCall = false;
  for (let size = 1; size <= 4; size++) {
    for (let x = 0; x < 2 ** size; x++) {
      const past = Object.freeze(Array.from({ length: size }, (_, j) => ((x >> j) & 1) as Pick));
      const original = predict(past);
      const { index, alternative, delta } = explain(past);
      const shifts = past.map(
        (_, i) => predict(past.map((p, k) => (i === k ? ((1 - p) as Pick) : p))).p - original.p,
      );
      assert.equal(alternative.p, original.p + shifts[index]!);
      assert.equal(delta, shifts[index]);
      assert.equal(Math.abs(delta), Math.max(...shifts.map(Math.abs)));
      assert.equal(alternative.baseline, original.baseline);
      sameCall ||= original.call === alternative.call;
      changedCall ||= original.call !== alternative.call;
    }
  }
  assert.ok(sameCall && changedCall);
});
