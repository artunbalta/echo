/**
 * Lanterns (C138): Corsi's board, the rows and their lengths, the rule that moves the row on or ends it, and what the
 * end says.
 */
import { describe, expect, it } from 'vitest';
import {
  AT,
  DARK_MS,
  FIRST,
  LAST,
  LIT_MS,
  rowOf,
  rules,
  type State,
} from '../../src/components/games/rules/lanterns';
import { play } from './harness';

/** A hand that taps the row right up to length `most`, and beyond it goes wrong at lantern `at` (1 = the first). */
const upTo =
  (most: number, at = 3) =>
  (_ask: unknown, s: State) => {
    const row = rowOf(s),
      k = s.taps.length;
    if (row.length <= most || k + 1 < at) return row[k]!;
    // a lantern that is not the next one
    return row[k] === 0 ? 1 : 0;
  };

describe('lanterns', () => {
  it('stands the nine where Corsi’s blocks stand: apart, in reading order, inside the picture', () => {
    expect(AT).toHaveLength(9);
    for (let a = 0; a < 9; a++) {
      const [x, y] = AT[a]!;
      expect(x).toBeGreaterThan(40);
      expect(x).toBeLessThan(440);
      expect(y).toBeGreaterThan(30);
      expect(y).toBeLessThan(260);
      if (a) expect(y).toBeGreaterThan(AT[a - 1]![1]);
      for (let b = a + 1; b < 9; b++)
        expect(Math.hypot(x - AT[b]![0], y - AT[b]![1])).toBeGreaterThanOrEqual(70);
    }
  });

  it('rolls two rows of each length from two to nine, each of different lanterns, never the same twice running', () => {
    for (const seed of [1, 2, 3, 99, 4096]) {
      const s = rules.start(seed);
      expect(s.rolls).toHaveLength((LAST - FIRST + 1) * 2);
      s.rolls.forEach((row, k) => {
        expect(row).toHaveLength(FIRST + Math.floor(k / 2));
        expect(new Set(row).size).toBe(row.length);
        for (const x of row) expect(x >= 0 && x < 9).toBe(true);
        if (k % 2) expect(row.join()).not.toBe(s.rolls[k - 1]!.join());
      });
    }
    expect(JSON.stringify(rules.start(7))).not.toBe(JSON.stringify(rules.start(8)));
  });

  it('shows a row a lantern at a time, 600 ms lit and 250 ms dark, then waits for the taps', () => {
    let s = rules.start(5);
    const clocks: number[] = [];
    while (rules.ask(s)!.ms !== undefined) {
      clocks.push(rules.ask(s)!.ms!);
      s = rules.answer(s, -1);
    }
    // the first row: a moment to get ready, then two lanterns
    expect(clocks.slice(1)).toEqual([LIT_MS, DARK_MS, LIT_MS, DARK_MS]);
    expect(rules.ask(s)).toMatchObject({ board: true });
    expect(rules.ask(s)!.answers).toHaveLength(9);
  });

  it('goes all the way to nine when every row is right, and pays each row its length', () => {
    const p = play(rules, 11, upTo(LAST));
    expect(p.over).toBe(true);
    expect(p.s.done).toHaveLength(16);
    expect(rules.points(p.s)).toBe(2 * (2 + 3 + 4 + 5 + 6 + 7 + 8 + 9));
    const facts = rules.saw(p.s).map((f) => f[0]);
    expect(facts).toEqual([
      'The longest row you held was 9 lanterns.',
      'You lit all 16 rows in the right order.',
      'You went all the way to nine, the longest row there is.',
    ]);
  });

  it('ends a row at its first wrong tap, and the game when both rows of a length are wrong', () => {
    const p = play(rules, 12, upTo(5, 3));
    expect(p.over).toBe(true);
    // rows of 2 to 5 right, both of 6 wrong at the third lantern
    expect(p.s.done.map((x: { right: boolean }) => x.right)).toEqual([...Array(8).fill(true), false, false]);
    for (const x of p.s.done.slice(-2)) expect(x.taps).toHaveLength(3);
    expect(rules.points(p.s)).toBe(2 * (2 + 3 + 4 + 5));
    const facts = rules.saw(p.s);
    expect(facts[0]![0]).toBe('The longest row you held was 5 lanterns.');
    expect(facts[1]![0]).toBe('You lit 8 of the 10 rows in the right order.');
    expect(facts[2]![0]).toBe('Both rows of 6 broke at the third lantern.');
    expect(facts[2]![1]).toBe('6 fenerlik iki sıranın ikisi de 3. fenerde bozuldu.');
  });

  it('goes on when one of the two rows of a length is right', () => {
    // the first row of each length wrong at its first lantern, the second right
    const p = play(rules, 13, (_ask, s: State) => {
      const row = rowOf(s);
      return s.trial === 0 && s.taps.length === 0 ? (row[0] === 0 ? 1 : 0) : row[s.taps.length]!;
    });
    expect(p.s.done).toHaveLength(16);
    expect(p.s.done.filter((x: { right: boolean }) => x.right)).toHaveLength(8);
    expect(rules.saw(p.s)[0]![0]).toBe('The longest row you held was 9 lanterns.');
  });

  it('says plainly when not even a row of two was held', () => {
    const p = play(rules, 14, (_ask, s: State) => (rowOf(s)[0] === 0 ? 1 : 0));
    expect(p.s.done).toHaveLength(2);
    const facts = rules.saw(p.s);
    // one sentence: nothing held, and where the two rows of two broke
    expect(facts).toHaveLength(1);
    expect(facts[0]![0]).toBe(
      'Neither row of two came back in the right order: both broke at the first lantern.',
    );
    expect(facts[0]![1]).toBe(
      'İki fenerlik iki sıranın ikisi de doğru sırayla yanmadı: ikisi de 1. fenerde bozuldu.',
    );
    expect(rules.points(p.s)).toBe(0);
  });
});
