import { describe, expect, test } from 'vitest';
import { learn, soon, still, waits, within, type Beat, type Wait } from '../src/rhythm.ts';

/** Numbers that fall the same way every time. */
const dice = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
/** Somebody who answers quickly while they are looking, and slowly once they have turned to something else. */
const person = (n: number, seed = 5): Wait[] => {
  const d = dice(seed);
  return Array.from({ length: n }, () => ({
    w: -Math.log(1 - d()) * (d() < 0.7 ? 6 : 400),
    ended: true,
  }));
};
const middle = (v: number[], share = 0.5) => [...v].sort((a, b) => a - b)[Math.floor(v.length * share)]!;

describe('what is learned from times', () => {
  test('how long they take, and that a wait gone long will go on', () => {
    const all = person(4000),
      r = learn(all),
      half = middle(all.map((x) => x.w));
    expect(within(r, 0.5)! / half).toBeGreaterThan(0.85);
    expect(within(r, 0.5)! / half).toBeLessThan(1.15);
    // an answer is a matter of seconds at the start, and after two minutes without one it is not
    expect(soon(r, 0, 10)).toBeGreaterThan(0.5);
    expect(soon(r, 120, 10)).toBeLessThan(0.1);
    expect(still(r, 0)).toBe(1);
  });
  test('a wait nobody ended is no answer, and is not thrown away either', () => {
    // they take a minute, and the agent is stopped after twenty seconds every other time
    const d = dice(9),
      full = Array.from({ length: 4000 }, () => -Math.log(1 - d()) * 60),
      cut = full.map((w, i) => (i % 2 && w > 20 ? { w: 20, ended: false } : { w, ended: true }));
    const naive = middle(cut.filter((x) => x.ended).map((x) => x.w)),
      right = middle(full);
    expect(within(learn(cut), 0.5)! / right).toBeGreaterThan(0.85);
    expect(within(learn(cut), 0.5)! / right).toBeLessThan(1.15);
    expect(naive / right).toBeLessThan(0.85);
  });
  test('with little to go on it leans on one rate, and with nothing it says nothing', () => {
    const r = learn([{ w: 10, ended: true }]);
    expect(new Set(r.rate.map((x) => x.toFixed(3))).size).toBeLessThan(6);
    expect(within(learn([]), 0.5)).toBeNull();
    expect(within(learn([{ w: 50, ended: false }]), 0.5)).toBeNull();
  });
  test('it is their own: two people who answer differently are told apart by their waits', () => {
    const quick = learn(person(60)),
      slow = learn(person(60, 11).map((x) => ({ ...x, w: x.w * 5 })));
    const said = (r: ReturnType<typeof learn>, w: number) =>
      Math.log(Math.max(1e-12, still(r, w * 0.95) - still(r, w * 1.05)));
    const more = person(60, 17).reduce((s, x) => s + said(quick, x.w) - said(slow, x.w), 0);
    expect(more).toBeGreaterThan(10);
  });
});

const b = (t: number, k: Beat['k'], w?: number, s = 'a'): Beat => ({
  t: t * 1000,
  k,
  s,
  ...(w === undefined ? {} : { w: w * 1000 }),
});
test('the waits in a record: answers, the next message, a stop, a file left alone', () => {
  const got = waits(
    [
      b(0, 'said'),
      b(9, 'yes', 4),
      b(12, 'wrote'),
      b(13, 'wrote'),
      b(20, 'done'),
      b(50, 'hand', 38),
      b(60, 'said'),
      b(75, 'stop'),
      b(76, 'left', 11),
      // another session at the same time is another conversation
      b(61, 'said', undefined, 'b'),
      b(90, 'done', undefined, 'b'),
      // when, nobody could tell: it is counted and not timed
      b(91, 'no', undefined, 'b'),
    ],
    100_000,
  );
  expect(got.answer).toEqual([
    { w: 4, ended: true },
    { w: 11, ended: false },
  ]);
  expect(got.next).toEqual([{ w: 40, ended: true }]);
  expect(got.stop).toEqual([
    { w: 20, ended: false },
    { w: 15, ended: true },
    { w: 29, ended: false },
  ]);
  expect(got.hand).toEqual([
    { w: 38, ended: true },
    { w: 64, ended: false },
  ]);
});

test('a window that was closed: what was waited for did not come, and that counts', () => {
  const day = 86_400;
  const got = waits(
    [
      b(0, 'said'),
      b(10, 'done'),
      b(15, 'end'),
      // closed in the middle of the work
      b(0, 'said', undefined, 'b'),
      b(30, 'end', undefined, 'b'),
      // never closed, for all this program knows: left, and how long it was waited for nobody can say
      b(0, 'said', undefined, 'c'),
      b(20, 'done', undefined, 'c'),
      // and one that is open now: they may still write
      b(day - 60, 'said', undefined, 'd'),
      b(day - 30, 'done', undefined, 'd'),
    ],
    day * 1000,
  );
  expect(got.next).toEqual([
    { w: 5, ended: false },
    { w: 0, ended: false },
  ]);
  expect(got.stop).toEqual([
    { w: 10, ended: false },
    { w: 30, ended: false },
    { w: 20, ended: false },
    { w: 30, ended: false },
  ]);
});
