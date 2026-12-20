/** The night's exam: what it takes for a skill to be used, said of rows made by hand (src/night/exam.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { choose, judge, type ExamRow } from "../src/night/exam";

const tally = (stuckS: number) => ({ seconds: 3600, headed: 3600, arrived: 97, letGo: 3, stuck: 0, stuckS, into: 5, inTheWay: 0, broken: 0 });
/** `own` of ten echoes taken for their own person, and ten hours in which somebody stood against something for `stuckS` an hour. */
const rows = (leash: number, stuckS: number, own: number): ExamRow[] => [
  ...Array.from({ length: 10 }, (_, i) => ({ job: i, leash, who: 1, tally: tally(999), taken: i < own ? 1 : 0, by: 1, bits: [1, 2], asked: [1] })),
  ...Array.from({ length: 10 }, (_, i) => ({ job: 10 + i, leash, who: 1, tally: tally(stuckS), taken: -1, by: 0, bits: [], asked: [] })),
];

test("the seconds are counted on the long walks, and whose it is on those that were asked about", () => {
  const v = judge([...rows(0, 8, 5), ...rows(0.2, 4, 4)], 0.2);
  assert.equal(v.stuckWithout, 8);
  assert.equal(v.stuckWith, 4);
  assert.equal(v.ownWithout, 0.5);
  assert.equal(v.ownWith, 0.4);
  assert.equal(v.echoes, 10);
  assert.equal(v.hours, 10);
  assert.ok(v.passes, v.why);
});

test("it passes only if both are so, and what was missing is said", () => {
  assert.match(judge([...rows(0, 8, 5), ...rows(0.2, 5, 5)], 0.2).why, /not halved/);
  assert.match(judge([...rows(0, 8, 5), ...rows(0.2, 1, 3)], 0.2).why, /more than ten points lost/);
});

test("of the leashes that pass the tightest is used, and none is used when none passes", () => {
  const without = rows(0, 8, 5);
  assert.equal(choose([...without, ...rows(0.5, 5, 5), ...rows(0.2, 4, 5), ...rows(0.06, 1, 5)], [0.02, 0.06, 0.2, 0.5].slice(1)).use?.leash, 0.2);
  assert.equal(choose([...without, ...rows(0.5, 5, 5), ...rows(0.2, 1, 2)], [0.2, 0.5]).use, null);
});
