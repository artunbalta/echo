/**
 * What is counted about ten friends (src/friends.ts): on somebody invented, small and quick. Whether the test finds people is asked of
 * invented walkers in scripts/study.ts; here only whether it counts rightly, and whether it can be fooled.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Net, PACKED, SOURCE, T, askAbout, countFriends, friendsFile, handedRound, hoursApart, luckOf, minutesOf, openWalk, pack, pointOf, saveWalk, somebody, type SecondDay, type Walk } from "../src/index";

const net = new Net(JSON.parse(readFileSync(new URL("../weights/v1.json", import.meta.url), "utf8")));
/** Somebody's walk of so many ticks, as a file would hold it. */
const walk = (seed: number, day: number, began: string, n: number, source: number = SOURCE.person): Walk => {
  const b = new Uint8Array(n * PACKED);
  let i = 0;
  for (const row of somebody(seed, n, day, source)) pack(row, new DataView(b.buffer, i++ * PACKED, PACKED));
  return openWalk(saveWalk("2026-12-21", [{ began, ticks: b }]));
};
const ONE = "2026-12-20T10:00:00Z", TWO = "2026-12-21T10:00:00Z";

test("hours lie between the end of one day and the beginning of the next, and only what they played themselves is minutes", () => {
  const a = walk(1, 0, ONE, 600), b = walk(1, 1, "2026-12-20T22:01:00Z", 600);
  assert.equal(hoursApart(a, b), 12);
  assert.ok(hoursApart(b, a) < 0);
  assert.equal(minutesOf(a), 1);
  assert.equal(minutesOf(walk(1, 0, ONE, 600, SOURCE.echo)), 0, "what an echo walked is nobody's minute");
});

test("a day ends with the last they did in it: not earlier for an hour out of sight, nor later for a village left open", () => {
  /** Ten minutes of it, then as many ticks again from `t` seconds on, as of `source`. */
  const then = (t: number, source: number): Walk => {
    const b = new Uint8Array(1200 * PACKED);
    let i = 0;
    for (const from of [0, t]) for (const row of somebody(1, 600, 0, from ? source : SOURCE.person)) (row[T.t] += from), pack(row, new DataView(b.buffer, i++ * PACKED, PACKED));
    return openWalk(saveWalk("2026-12-21", [{ began: ONE, ticks: b }]));
  };
  const next = walk(1, 1, "2026-12-21T02:00:00Z", 600);
  assert.equal(hoursApart(then(3 * 3600 - 60, SOURCE.person), next), 13, "three hours with the tab out of sight in the middle of it");
  assert.equal(hoursApart(then(3 * 3600 - 60, SOURCE.away), next), 16 - 1 / 60, "three hours with nobody in front of it");
});

test("a second day is asked under every point as the first day left it, and the answer does not hang on the order of the people", () => {
  const first = [1, 2, 3].map((s) => walk(s, 0, ONE, 900)), points = first.map((w) => pointOf(net, w)), two = walk(2, 1, TWO, 900);
  const day = askAbout(net, 1, first[1], two, points), turned = askAbout(net, 0, first[1], two, [points[1], points[2], points[0]]);
  assert.equal(day.bits.length, 3);
  assert.ok(day.bits.every((b) => b > 0) && day.general > 0);
  assert.deepEqual(turned.bits, [day.bits[1], day.bits[2], day.bits[0]], "the points are asked the same wherever they stand");
  assert.deepEqual(turned.changes, day.changes);
  assert.ok(day.changes[1] > 0);
  // and nothing was learned meanwhile: asked again it says the same
  assert.deepEqual(askAbout(net, 1, first[1], two, points), day);
});

test("what an echo walked on the second day is not asked about", () => {
  const first = [1, 2].map((s) => walk(s, 0, ONE, 600)), points = first.map((w) => pointOf(net, w));
  const day = askAbout(net, 0, first[0], walk(1, 1, TWO, 600, SOURCE.echo), points);
  assert.deepEqual(day.bits, [0, 0]);
  assert.deepEqual(day.minutes, [1, 0]);
});

/** A second day as the count takes it: so many bits under each point. */
const day = (bits: number[], own: number, o: Partial<SecondDay> = {}): SecondDay => ({ minutes: [20, 20], bits, which: bits.map((b) => b / 10), general: 100, changes: [own, 10], learning: [own, 10], ...o });
const right = (n: number, k: number) => Array.from({ length: n }, (_, i) => day(Array.from({ length: n }, (_, j) => (j === (i < k ? i : (i + 1) % n) ? 50 : 60 + j)), i < 9 ? 1 : -1));

test("five of ten pass T3 and four do not; nine of ten pass T4 and eight do not", () => {
  assert.deepEqual([countFriends(right(10, 5)).t3.right, countFriends(right(10, 5)).t3.passes, countFriends(right(10, 4)).t3.passes], [5, true, false]);
  assert.equal(countFriends(right(10, 10)).t4.up, 9);
  assert.ok(countFriends(right(10, 10)).t4.passes);
  const eight = right(10, 10).map((d, i) => ({ ...d, changes: [i < 8 ? 1 : -1, 10] as [number, number] }));
  assert.ok(!countFriends(eight).t4.passes);
  assert.ok(Math.abs(luckOf(9, 10, 0.5) - 0.0107) < 1e-4);
  assert.equal(luckOf(0, 10, 0.5), 1);
});

test("there is no verdict with nine people, nor where somebody played under ten minutes", () => {
  assert.ok(countFriends(right(10, 10)).enough);
  assert.ok(!countFriends(right(9, 9)).enough);
  const short = right(10, 10);
  short[3] = { ...short[3], minutes: [20, 9.9] };
  assert.ok(!countFriends(short).enough);
});

test("handed round, nobody has their own second day, whoever draws", () => {
  for (let n = 2; n <= 20; n++)
    for (let s = 1; s <= 20; s++) {
      const whose = handedRound(n, s);
      assert.ok(whose.every((k, i) => k !== i), `${n} people, order ${s}`);
      assert.equal(new Set(whose).size, n);
    }
});

test("what is written out has numbers in it and no word of who they were", () => {
  const f = friendsFile(countFriends(right(10, 7)), { who: "people", net: "v1", made: "2027-01-05" });
  assert.deepEqual([f.who, f.net, f.made, f.people, f.shuffled, f.enough, f.t3.right, f.rows.length], ["people", "v1", "2027-01-05", 10, false, true, 7, 10]);
  assert.ok(!("passes" in f.t3) && !("passes" in f.t4));
  assert.ok(f.rows.every((r) => Object.values(r).every((v) => typeof v !== "string")));
});
