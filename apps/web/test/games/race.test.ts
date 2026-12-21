/**
 * The race (C138): the sums and their near misses, a round's clock of 25 seconds counted from the answers' own times,
 * the pay of each round and of the guess, ties by lot, the narrow way asked once, at round 3's choice, and what the end
 * says.
 */
import { describe, expect, it } from 'vitest';
import {
  GUESS,
  PACE,
  PRIZE,
  ROUND_MS,
  placeOf,
  placesOf,
  rightIn,
  rules,
  sumNow,
  type State,
} from '../../src/components/games/rules/race';
import { play } from './harness';

/** A hand for the race: right or wrong as `right(round, k)` says, each sum taking `ms`; then a guess and a choice. */
const hand =
  (o: { right?: (round: number, k: number) => boolean; ms?: number; guess?: number; race?: boolean }) =>
  (_ask: unknown, s: State): number | readonly [number, number] => {
    if (s.phase === 'work') {
      const sum = sumNow(s),
        k = s.tally[s.round]!.length,
        right = o.right ? o.right(s.round, k) : true;
      return [right ? sum.right : (sum.right + 1) % 4, o.ms ?? 2500];
    }
    if (s.phase === 'guess') return (o.guess ?? 1) - 1;
    if (s.phase === 'choose') return o.race ? 1 : 0;
    return 0;
  };

describe('the race', () => {
  it('asks three numbers from 10 to 49, with the sum among four, the others near it', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const s = rules.start(seed);
      for (const round of s.sums)
        for (const sum of round) {
          for (const v of sum.n) (expect(v).toBeGreaterThanOrEqual(10), expect(v).toBeLessThanOrEqual(49));
          const total = sum.n[0] + sum.n[1] + sum.n[2];
          expect(sum.choices[sum.right]).toBe(total);
          expect(new Set(sum.choices).size).toBe(4);
          const off = sum.choices.map((c) => c - total).filter((d) => d !== 0);
          for (const d of off) expect([1, 2, 9, 10, 11, 20]).toContain(Math.abs(d));
          // one with the same last digit, one a step or two off: a sum has to be done, not guessed at
          expect(off.some((d) => d % 10 === 0)).toBe(true);
          expect(off.some((d) => Math.abs(d) <= 2)).toBe(true);
        }
    }
  });

  it('rolls the three from how many such sums people do in 25 seconds', () => {
    const all: number[] = [];
    for (let seed = 1; seed <= 3000; seed++) all.push(...rules.start(seed).others);
    for (const x of all) expect(Number.isInteger(x) && x >= PACE.least).toBe(true);
    const m = all.reduce((a, b) => a + b, 0) / all.length,
      sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length);
    expect(m).toBeCloseTo(PACE.mean, 0);
    expect(Math.abs(sd - PACE.sd)).toBeLessThan(0.25);
  });

  it('gives each round 25 seconds of the answers’ own time, and ends it when its clock runs out', () => {
    const tens = play(rules, 4, hand({ ms: 2500 }));
    expect(tens.over).toBe(true);
    expect(tens.s.tally.map((t: boolean[]) => t.length)).toEqual([10, 10, 10]);
    const nines = play(rules, 4, hand({ ms: 3000 }));
    expect(nines.s.tally.map((t: boolean[]) => t.length)).toEqual([9, 9, 9]);
    // each sum is asked with what is left of the round, and the clock's own answer ends it
    const asks = tens.steps.filter((x) => x.ask.timeout === 4).map((x) => x.ask.ms);
    expect(asks.slice(0, 3)).toEqual([ROUND_MS, ROUND_MS - 2500, ROUND_MS - 5000]);
    const two = play(rules, 4, (ask, s: State) =>
      s.phase === 'work' && s.tally[s.round]!.length >= 2 ? (ask.timeout ?? 0) : hand({})(ask, s),
    );
    expect(two.s.tally.map((t: boolean[]) => t.length)).toEqual([2, 2, 2]);
  });

  it('takes three seconds off the round for a wrong sum, so pressing at random is slower than adding', () => {
    // a sum every second, every one wrong: each costs 1 + 3 seconds, so the round ends after 7 of them (28 s ≥ 25 s)
    const allWrong = play(rules, 4, hand({ right: () => false, ms: 1000 }));
    expect(allWrong.s.tally[0]!.length).toBe(7);
    // the same pace, every one right: 25 sums fit
    const allRight = play(rules, 4, hand({ right: () => true, ms: 1000 }));
    expect(allRight.s.tally[0]!.length).toBe(25);
  });

  it('settles places by sums right, and ties by lot', () => {
    expect(placesOf([9, 7, 8, 6], [0, 1, 2, 3])).toEqual([1, 3, 2, 4]);
    expect(placesOf([7, 7, 8, 6], [1, 0, 2, 3])).toEqual([3, 2, 1, 4]);
    expect(placesOf([7, 7, 8, 6], [0, 1, 2, 3])).toEqual([2, 3, 1, 4]);
    expect(placeOf(10, [9, 9, 9], [3, 0, 1, 2])).toBe(1);
    expect(placeOf(9, [9, 9, 9], [3, 0, 1, 2])).toBe(4);
  });

  it('pays 1 a sum, 4 a sum to the race’s winner and nothing to the rest, and 2 for a right guess', () => {
    for (const seed of [1, 2, 3, 5, 8, 13, 21]) {
      for (const race of [true, false])
        for (const guess of [1, 2, 3, 4]) {
          // right every time but the third sum of each round, 2.2 seconds a sum: with the wrong one's three
          // seconds, ten sums take the round's 25 exactly, so 9 right of 10
          const p = play(rules, seed, hand({ right: (_r, k) => k !== 2, guess, race, ms: 2200 }));
          const s0 = rules.start(seed),
            n = [0, 1, 2].map((r) => rightIn(p.s, r));
          expect(n).toEqual([9, 9, 9]);
          const place2 = placeOf(9, s0.others, s0.lots[0]),
            place3 = placeOf(9, s0.others, s0.lots[1]);
          const want =
            9 +
            (place2 === 1 ? PRIZE * 9 : 0) +
            (guess === place2 ? GUESS : 0) +
            (race ? (place3 === 1 ? PRIZE * 9 : 0) : 9);
          expect(rules.points(p.s), `seed ${seed} race ${race} guess ${guess}`).toBe(want);
        }
    }
  });

  it('asks the narrow way once, at round 3’s choice: the race is first, the sum is aside', () => {
    const p = play(rules, 9, hand({ race: true }));
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(1);
    expect(asked[0]!.ask.answers.map((x) => x.verb)).toEqual(['aside', 'first']);
    expect(p.decisions).toEqual([{ moment: 0, verb: 'first' }]);
    expect(play(rules, 9, hand({ race: false })).decisions).toEqual([{ moment: 0, verb: 'aside' }]);
  });

  it('says round 3’s choice beside what the other would have paid, the guess beside the place, and the sums', () => {
    const seed = 6;
    const s0 = rules.start(seed);
    const p = play(rules, seed, hand({ ms: 2500, guess: 2, race: false }));
    const [choice, guess, sums] = rules.saw(p.s);
    const place3 = placeOf(10, s0.others, s0.lots[1]),
      place2 = placeOf(10, s0.others, s0.lots[0]);
    expect(choice![0]).toBe(
      `In round 3 you chose to be paid by the sum and got 10 right: the race would have paid ${place3 === 1 ? 40 : 'nothing'}.`,
    );
    const words = ['first', 'second', 'third', 'fourth'];
    expect(guess![0]).toBe(
      place2 === 2
        ? 'You guessed you finished second in the race, and you did.'
        : `You guessed you finished second in the race; you finished ${words[place2 - 1]}.`,
    );
    expect(sums![0]).toBe('Sums right: 10 in round 1, 10 in the race, 10 in round 3.');
    const none = play(rules, seed, hand({ right: (r) => r < 2, race: true }));
    expect(rules.saw(none.s)[0]![0]).toBe(
      'In round 3 you chose the race and got none right, so neither would have paid.',
    );
    for (const f of [...rules.saw(p.s), ...rules.saw(none.s)]) expect(f[1].length).toBeGreaterThan(10);
  });
});
