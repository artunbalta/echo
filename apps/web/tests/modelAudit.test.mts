import { test } from "node:test";
import assert from "node:assert/strict";
import { replay } from "../src/lib/first/audit";
import { predict, decompose } from "../src/lib/first/model";
import type { Pick } from "../src/lib/first/story";

const path = (bits: number, n: number) => Array.from({ length: n }, (_, i) => ((bits >> i) & 1) as Pick);
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, a + " vs " + b);

test("all 30 histories reconstruct the sealed forecast and every sensitivity, with immutable inputs", () => {
  assert.throws(() => decompose([]));
  assert.throws(() => decompose([1, 0, 1, 0, 0]));
  for (let n = 1; n <= 4; n++) {
    for (let bits = 0; bits < 1 << n; bits++) {
      const history = Object.freeze(path(bits, n));
      const { baseline, p, call } = predict(history);
      const a = decompose(history);
      assert.equal(a.baseline, baseline);
      assert.equal(a.p, p);
      assert.equal(baseline + a.effects.reduce((sum, e) => sum + e.points, 0), p);
      assert.equal(Math.abs(a.strongest.points), Math.max(...a.effects.map(e => Math.abs(e.points))));
      let changes = 0;
      for (const { index, alternative } of a.effects) {
        const other = predict(path(bits ^ (1 << index), n));
        assert.deepEqual(alternative, other);
        if (call !== other.call) changes++;
      }
      assert.equal(a.reversals, changes);
    }
  }
});

test("independent order-by-order attribution using conditional probabilities of all complete histories", () => {
  // Obtain subset values via the tower property, with the rounding error
  // of sealed probabilities bounded separately from display rounding.
  function orders(indices: number[]): number[][] {
    if (indices.length === 0) return [[]];
    return indices.flatMap(i => orders(indices.filter(j => j !== i)).map(rest => [i, ...rest]));
  }
  for (let n = 1; n <= 4; n++) {
    const histories = Array.from({ length: 1 << n }, (_, bits) => {
      const h = path(bits, n);
      const weight = h.reduce<number>((prod, x, i) => {
        const p = predict(h.slice(0, i)).p / 10000;
        return prod * (x === 0 ? p : 1 - p);
      }, 1);
      return { bits, h, p: predict(h).p, weight };
    });
    const permutations = orders([...histories[0]!.h.keys()]);
    for (const { bits, h } of histories) {
      const values = histories.map(({ bits: mask }) => {
        const same = histories.filter(x => ((x.bits ^ bits) & mask) === 0);
        return same.reduce((s, x) => s + x.p * x.weight, 0) / same.reduce((s, x) => s + x.weight, 0);
      });
      const reference = Array(n).fill(0);
      for (const order of permutations) {
        let mask = 0;
        for (const i of order) {
          const next = mask | (1 << i);
          reference[i] += (values[next]! - values[mask]!) / permutations.length;
          mask = next;
        }
      }
      for (const e of decompose(h).effects) assert.ok(Math.abs(reference[e.index] - e.points) < 2);
    }
  }
});

test("all 16 replays are causal and the mixture joint likelihood is the mean of expert likelihoods", () => {
  assert.throws(() => replay([0, 1, 0]));
  assert.throws(() => replay([0, 0, 1, 2 as Pick]));
  const experts = ["scene", "personal", "frequency"] as const;
  const wins = new Set<boolean>();
  for (let bits = 0; bits < 16; bits++) {
    const rows = replay(path(bits, 4));
    for (const [i, row] of rows.entries()) {
      const other = replay(path(bits ^ (15 << (i + 1)), 4))[i]!;
      assert.deepEqual(row.weights, other.weights);
      near(row.weights.reduce((a, b) => a + b), 1);
      for (const key of [...experts, "average"] as const) {
        assert.equal(row[key].p, other[key].p);
        assert.ok(row[key].p > 0 && row[key].p < 1);
      }
    }
    const likelihood = (key: typeof experts[number] | "average") => 2 ** -rows.reduce((s, r) => s + r[key].bits, 0);
    near(likelihood("average"), experts.reduce((s, key) => s + likelihood(key), 0) / 3);
    wins.add(rows.reduce((s, r) => s + r.scene.brier - r.personal.brier, 0) > 0);
  }
  assert.equal(wins.size, 2);
});
