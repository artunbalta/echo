/** How somebody writes (C129): the measure that says how long a line takes them, and never what it said. */
import assert from "node:assert/strict";
import test from "node:test";

import { addWritten, penOf, readPen, readWritten, typingMs, writingMs, type PenSums, type Written } from "../src/index";

/** Dice that fall the same way every time. */
const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const middle = (f: (d: () => number) => number, n = 4001) => {
  const d = dice(7), v = Array.from({ length: n }, () => f(d)).sort((a, b) => a - b);
  return v[n >> 1]!;
};
const LINE = "I was going to the well anyway.";
const lines = (n: number, w: Written): PenSums => Array.from({ length: n }).reduce<PenSums | null>((p) => addWritten(p, w), null)!;

test("with no line of theirs it is as long as people take, which is how long a villager takes", () => {
  const own = middle((d) => writingMs(LINE, penOf(null), d)), all = middle((d) => typingMs(LINE, d));
  assert.ok(Math.abs(own / all - 1) < 0.1, `${own.toFixed(0)} and ${all.toFixed(0)} ms`);
});

test("after a dozen lines it is as long as they take, and after one hardly", () => {
  // six seconds before the first letter, a fifth of a second a key, a stop of two seconds, five letters taken back
  const slow: Written = [6, 8.2, 2, 31, 5], theirs = 1000 * (6 + 8.2 + 2), people = middle((d) => writingMs(LINE, penOf(null), d));
  const after = (n: number) => middle((d) => writingMs(LINE, penOf(lines(n, slow)), d));
  assert.ok(Math.abs(after(40) / theirs - 1) < 0.15, `${after(40).toFixed(0)} of ${theirs} ms`);
  assert.ok(after(12) > 0.6 * theirs && after(12) < theirs, `${after(12).toFixed(0)} of ${theirs} ms`);
  assert.ok(after(1) - people < 0.25 * (theirs - people), `${after(1).toFixed(0)} ms, where people take ${people.toFixed(0)}`);
  // and somebody quick is quick
  const quick = middle((d) => writingMs(LINE, penOf(lines(40, [0.6, 1.2, 0, 31, 0])), d));
  assert.ok(Math.abs(quick / 1800 - 1) < 0.15, `${quick.toFixed(0)} of 1800 ms`);
});

test("nobody is waited for longer than whoever waits will wait", () => {
  const pen = penOf(lines(50, [60, 900, 60, 400, 400]));
  for (let k = 1; k < 200; k++) assert.ok(writingMs("x".repeat(400), pen, dice(k)) <= 20_000);
});

test("somebody slow does not answer after exactly as long every time", () => {
  // a thumb, and a long answer: most of them would take longer than anybody waits
  const pen = penOf(lines(40, [2.5, 0.28 * 60, 2, 60, 0])), d = dice(7), all = Array.from({ length: 4000 }, () => writingMs("x".repeat(90), pen, d));
  assert.ok(all.filter((ms) => ms >= 15_000).length > 2000, "this test tests nothing");
  const often = new Map<number, number>();
  for (const ms of all) often.set(Math.round(ms), (often.get(Math.round(ms)) ?? 0) + 1);
  assert.ok(Math.max(...often.values()) < 12, `${Math.max(...often.values())} of 4000 after the same number of milliseconds`);
});

test("what is kept is eight sums whatever was written, the same in whatever order it came", () => {
  const a: Written = [1, 2, 0, 20, 1], b: Written = [4, 9, 3, 60, 0], c: Written = [2, 3, 0, 9, 2];
  const one = [a, b, c].reduce<PenSums | null>(addWritten, null)!, two = [c, a, b].reduce<PenSums | null>(addWritten, null)!;
  assert.equal(one.length, 8);
  one.forEach((v, i) => assert.ok(Math.abs(v - two[i]!) < 1e-9));
});

test("what is not a line, or not a way anybody writes, is none", () => {
  for (const bad of [null, {}, [1, 2, 3, 4], [1, 2, 3, 0, 0], [1, 2, -3, 4, 0], [1, 2, NaN, 4, 0], [1, 2, "3", 4, 0]]) assert.equal(readWritten(bad), null);
  assert.deepEqual(readWritten([1, 2, 3, 4, 0]), [1, 2, 3, 4, 0]);
  const pen = [...penOf(lines(3, [2, 3, 0, 30, 2]))];
  assert.deepEqual(readPen(JSON.parse(JSON.stringify(pen))), pen);
  for (const bad of [null, {}, pen.slice(1), [...pen, 0], [99, ...pen.slice(1)], [...pen.slice(0, 5), -1], [pen[0], 9, ...pen.slice(2)], [null, ...pen.slice(1)]]) assert.equal(readPen(bad), null);
});
