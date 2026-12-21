/**
 * The orchard (C138): the Experiential Discounting Task's waits and its amount that moves with each choice, the wait
 * really waited, what ten apples after a wait were worth now and the area under their curve, the seed offered at every
 * choice, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import {
  DELAYS,
  FIRST,
  LATER,
  Q,
  apples,
  area,
  offerOf,
  rules,
  worth,
  type State,
} from '../../src/components/games/rules/orchard';
import { play } from './harness';

/** Choose by the wait and the amount on offer: 0 now, 1 the tree. */
const choosing = (by: (delay: number, offer: number) => 0 | 1) => (_ask: unknown, s: State) =>
  by(s.delays[s.k]!, offerOf(s) / Q);

describe('the orchard', () => {
  it('asks each wait three times, in rounds of the three, never the same wait twice in a row', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { delays } = rules.start(seed);
      expect(delays).toHaveLength(9);
      for (let round = 0; round < 3; round++)
        expect([...delays.slice(3 * round, 3 * round + 3)].sort()).toEqual([14, 3, 7]);
      for (let k = 1; k < 9; k++) expect(delays[k]).not.toBe(delays[k - 1]);
    }
    // and not always in the same order
    expect(
      new Set(Array.from({ length: 20 }, (_, k) => rules.start(k + 1).delays.join())).size,
    ).toBeGreaterThan(5);
  });

  it('offers five first, then moves the amount up after a wait and down after taking, by 2½ and then 1¼', () => {
    const p = play(
      rules,
      3,
      choosing((d) => (d === 3 ? 1 : d === 7 ? 0 : 1)),
    );
    const at = (d: number) =>
      p.s.choices.filter((c: { delay: number }) => c.delay === d).map((c: { offer: number }) => c.offer / Q);
    expect(at(3)).toEqual([5, 7.5, 8.75]);
    expect(at(7)).toEqual([5, 2.5, 1.25]);
    expect(at(14)).toEqual([5, 7.5, 8.75]);
    expect(FIRST / Q).toBe(5);
  });

  it('settles on the last amount and half its step: the middle of what the choices left open', () => {
    // every way the three choices at a wait can go
    for (let m = 0; m < 8; m++) {
      const ways = [m & 1, (m >> 1) & 1, (m >> 2) & 1] as (0 | 1)[];
      const p = play(rules, 17, (_ask, s: State) => {
        const done = s.choices.filter((c) => c.delay === s.delays[s.k]).length;
        return ways[done]!;
      });
      // what the choices leave open: above every amount waited for, below every amount taken
      for (const d of DELAYS) {
        const cs = p.s.choices.filter((c: { delay: number }) => c.delay === d);
        const low = Math.max(
          0,
          ...cs.filter((c: { waited: boolean }) => c.waited).map((c: { offer: number }) => c.offer / Q),
        );
        const high = Math.min(
          LATER,
          ...cs.filter((c: { waited: boolean }) => !c.waited).map((c: { offer: number }) => c.offer / Q),
        );
        expect(worth(p.s, d)).toBeCloseTo((low + high) / 2, 12);
      }
    }
    // never waiting, and always waiting: the two ends
    const now = play(
      rules,
      5,
      choosing(() => 0),
    );
    const later = play(
      rules,
      5,
      choosing(() => 1),
    );
    for (const d of DELAYS) {
      expect(worth(now.s, d)).toBe(0.625);
      expect(worth(later.s, d)).toBe(9.375);
    }
  });

  it('waits the wait for real: the tree takes its seconds, and nothing can be done meanwhile', () => {
    let s = rules.start(9);
    const d = s.delays[0]!;
    expect(rules.ask(s)!.answers.map((x) => x.say[0])).toEqual(['5 now', `10 in ${d} s`]);
    expect(rules.ask(s)!.answers.map((x) => x.say[1])).toEqual(['5 şimdi', `${d} sn sonra 10`]);
    s = rules.answer(s, 1);
    expect(rules.ask(s)).toEqual({ answers: [], ms: d * 1000 });
    expect(s.basket).toBe(0);
    s = rules.answer(s, -1);
    expect(s.basket).toBe(LATER * Q);
    expect(rules.ask(s)!.answers).toHaveLength(0);
    s = rules.answer(s, -1);
    expect(s.k).toBe(1);
    expect(s.phase).toBe('choose');
    // taking: the apples go to the basket at once
    const t = rules.answer(rules.start(9), 0);
    expect(t.basket).toBe(5 * Q);
    expect(rules.ask(t)).toEqual({ answers: [], ms: 700 });
  });

  it('puts in the basket what was shown, to the quarter, and counts it as the score', () => {
    const p = play(
      rules,
      23,
      choosing((d, offer) => (offer >= 6 ? 0 : d === 14 ? 0 : 1)),
    );
    const got = p.s.choices.reduce(
      (n: number, c: { waited: boolean; offer: number }) => n + (c.waited ? LATER * Q : c.offer),
      0,
    );
    expect(p.s.basket).toBe(got);
    expect(rules.points(p.s)).toBe(got / Q);
    expect(rules.progress(p.s)).toEqual([9, 9]);
    expect(apples(0)).toBe('0');
    expect(apples(5)).toBe('1¼');
    expect(apples(10)).toBe('2½');
    expect(apples(3)).toBe('¾');
    expect(apples(35)).toBe('8¾');
    expect(apples(40)).toBe('10');
  });

  it('measures the area under the curve of worths, from (0, 1), the waits as parts of 14 and the worths of ten', () => {
    const later = play(
      rules,
      5,
      choosing(() => 1),
    );
    // every worth 9.375: a flat line at .9375 after the first stretch from 1
    expect(area(later.s)).toBeCloseTo(((1 + 0.9375) / 2) * (3 / 14) + 0.9375 * (11 / 14), 12);
    const now = play(
      rules,
      5,
      choosing(() => 0),
    );
    expect(area(now.s)).toBeCloseTo(((1 + 0.0625) / 2) * (3 / 14) + 0.0625 * (11 / 14), 12);
    expect(area(rules.start(5))).toBeNull();
  });

  it('asks the seed offered at every choice: taking it now, or planting it', () => {
    const p = play(
      rules,
      31,
      choosing((d) => (d === 7 ? 1 : 0)),
    );
    expect(p.steps.filter((x) => x.ask.asks)).toHaveLength(9);
    expect(p.decisions.map((d) => d.verb)).toEqual(
      p.s.delays.map((d: number) => (d === 7 ? 'plant' : 'now')),
    );
  });

  it('says what ten apples after the longest and the shortest wait were worth, and how long was waited', () => {
    const p = play(
      rules,
      40,
      choosing((d, offer) => (d === 14 ? (offer < 6 ? 1 : 0) : 1)),
    );
    const [long, short, waited] = rules.saw(p.s);
    const w14 = worth(p.s, 14)!;
    expect(long![0]).toBe(
      `Ten apples in 14 seconds were worth about ${Math.round(w14 * 10) / 10} apples now to you.`,
    );
    expect(long![1]).toContain(`yaklaşık ${String(Math.round(w14 * 10) / 10).replace('.', ',')} elma`);
    expect(short![0]).toBe('Ten apples in 3 seconds were worth about 9.4 now.');
    expect(short![1]).toContain('yaklaşık 9,4 elma');
    const waits = p.s.choices.filter((c: { waited: boolean }) => c.waited);
    const secs = waits.reduce((n: number, c: { delay: number }) => n + c.delay, 0);
    expect(waited![0]).toBe(`You waited ${waits.length} of 9 times, ${secs} seconds in all.`);
    const never = play(
      rules,
      40,
      choosing(() => 0),
    );
    expect(rules.saw(never.s)[2]![0]).toBe('You never waited: all 9 times you took the apples now.');
  });
});
