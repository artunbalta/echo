/**
 * Two lakes (C138): the Horizon task's own design (the days, the casts made for you, the casts of your own), what a
 * lake gives, the dark cleft asked where the lakes are known unequally, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import {
  BASES,
  CASTS,
  DAYS,
  FORCED,
  GAPS,
  dayOf,
  lessKnown,
  rules,
  today,
  type State,
} from '../../src/components/games/rules/lakes';
import { play } from './harness';

/** Cast where `to` says: 0 the left lake, 1 the right. */
const casting = (to: (s: State) => 0 | 1) => (_ask: unknown, s: State) => to(s);
/** The lake whose casts so far today have averaged more (the left one when even). */
const ahead = (s: State) => {
  const avg = (l: 0 | 1) => {
    const xs = today(s).filter((c) => c.lake === l);
    return xs.reduce((n, c) => n + c.fish, 0) / xs.length;
  };
  return avg(1) > avg(0) ? 1 : 0;
};

describe('two lakes', () => {
  it('has ten days: eight known three and one, half with one cast to come and half with six, and two known two and two', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const s = rules.start(seed);
      expect(s.days).toHaveLength(DAYS);
      const unequal = s.days.filter((d) => lessKnown(d) !== null),
        equal = s.days.filter((d) => lessKnown(d) === null);
      expect(unequal.filter((d) => d.free === 1)).toHaveLength(4);
      expect(unequal.filter((d) => d.free === 6)).toHaveLength(4);
      expect(equal.map((d) => d.free).sort()).toEqual([1, 6]);
      // the first day is two and two with six casts, to learn the lakes on
      expect(lessKnown(s.days[0]!)).toBeNull();
      expect(s.days[0]!.free).toBe(6);
      for (const d of s.days) {
        expect(d.forced).toHaveLength(FORCED);
        const left = d.forced.filter((l) => l === 0).length;
        expect([1, 2, 3]).toContain(left);
        // one lake's average is 40 or 60, the other's 4, 8, 12 or 20 away
        const [a, b] = d.mean;
        expect(BASES.includes(a as 40 | 60) || BASES.includes(b as 40 | 60)).toBe(true);
        expect(GAPS).toContain(Math.abs(a - b) as 4 | 8 | 12 | 20);
        for (const xs of d.fish)
          for (const x of xs) expect(x >= 1 && x <= 99 && Number.isInteger(x)).toBe(true);
      }
    }
  });

  it('catches spread about eight either side of their lake’s average', () => {
    const xs: number[] = [];
    for (let seed = 1; seed <= 60; seed++)
      for (const d of rules.start(seed).days)
        d.fish.forEach((f, l) => f.forEach((x) => xs.push(x - d.mean[l]!)));
    const m = xs.reduce((a, b) => a + b, 0) / xs.length,
      sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
    expect(Math.abs(m)).toBeLessThan(0.5);
    expect(sd).toBeGreaterThan(7.5);
    expect(sd).toBeLessThan(8.5);
  });

  it('shows the four casts made for you one at a time, in their order, before any of yours', () => {
    const s0 = rules.start(5);
    let s = s0;
    // the new day's lakes, then each cast made for you for a moment of its own
    expect(rules.ask(s)).toEqual({ answers: [], ms: 700 });
    for (let k = 0; k < FORCED; k++) {
      s = rules.answer(s, -1);
      expect(s.phase).toBe('shown');
      expect(today(s).map((c) => c.lake)).toEqual(s0.days[0]!.forced.slice(0, k + 1));
      expect(rules.ask(s)?.answers).toHaveLength(0);
    }
    s = rules.answer(s, -1);
    expect(s.phase).toBe('free');
    expect(today(s).every((c) => !c.mine)).toBe(true);
    expect(rules.ask(s)?.board).toBe(true);
    expect(s.fish).toBe(0);
  });

  it('gives each lake’s own catches in order, whoever casts, and counts only yours', () => {
    const p = play(
      rules,
      8,
      casting(() => 0),
    );
    const s0 = rules.start(8);
    p.s.days.forEach((day: State['days'][number], d: number) => {
      const left = p.s.casts.filter((c: { day: number; lake: number }) => c.day === d && c.lake === 0);
      expect(left.map((c: { fish: number }) => c.fish)).toEqual(s0.days[d]!.fish[0].slice(0, left.length));
      expect(left.filter((c: { mine: boolean }) => c.mine)).toHaveLength(day.free);
    });
    const mine = p.s.casts.filter((c: { mine: boolean }) => c.mine);
    expect(mine).toHaveLength(35);
    expect(p.s.fish).toBe(mine.reduce((n: number, c: { fish: number }) => n + c.fish, 0));
    expect(rules.points(p.s)).toBe(p.s.fish);
    expect(rules.progress(p.s)).toEqual([CASTS, CASTS]);
    expect(CASTS).toBe(75);
  });

  it('asks the dark cleft once a day known unequally, at your first cast: the lake known less is going in', () => {
    const p = play(
      rules,
      11,
      casting(() => 1),
    );
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(8);
    expect(p.decisions).toHaveLength(8);
    const s0 = rules.start(11);
    const unequal = s0.days.filter((d) => lessKnown(d) !== null);
    // always the right lake: going in where the right lake was the one known from one cast
    expect(p.decisions.map((d) => d.verb)).toEqual(
      unequal.map((d) => (lessKnown(d) === 1 ? 'go-in' : 'stay-out')),
    );
    for (const x of asked) {
      expect(x.ask.answers.map((y) => y.verb).sort()).toEqual(['go-in', 'stay-out']);
      expect(x.ask.answers.map((y) => y.key)).toEqual(['ArrowLeft', 'ArrowRight']);
    }
  });

  it('says how often the first cast went to the lake known less, with six to come and with one', () => {
    const toLess = play(
      rules,
      21,
      casting((s) => lessKnown(s.days[s.d]!) ?? 0),
    );
    const [first] = rules.saw(toLess.s);
    expect(first![0]).toBe(
      'With six casts to come, your first cast went to the lake you knew less on 4 of 4 days; with one cast to come, on 4 of 4.',
    );
    expect(first![1]).toContain('4 günün hepsinde az bildiğin göle attın');
    const toMore = play(
      rules,
      21,
      casting((s) => {
        const less = lessKnown(s.days[s.d]!);
        return less === null ? 0 : less === 0 ? 1 : 0;
      }),
    );
    expect(rules.saw(toMore.s)[0]![0]).toContain('on 0 of 4 days; with one cast to come, on 0 of 4.');
    expect(rules.saw(toMore.s)[0]![1]).toContain('4 günün hiçbirinde');
  });

  it('says the fish caught against what the better lake gives on average, and how often the first cast went where the catch had been better', () => {
    const p = play(
      rules,
      33,
      casting((s) => (today(s).some((c) => c.mine) ? 0 : ahead(s))),
    );
    const facts = rules.saw(p.s);
    expect(facts).toHaveLength(3);
    const best = p.s.days.reduce(
      (n: number, d: State['days'][number]) => n + d.free * Math.max(...d.mean),
      0,
    );
    expect(facts[1]![0]).toBe(
      `You caught ${p.s.fish} fish. Always casting into the lake that was truly better would have caught about ${best}.`,
    );
    const evens = p.s.days
      .map((_: unknown, d: number) => dayOf(p.s, d))
      .filter((x: { ahead: unknown }) => x.ahead !== null).length;
    expect(facts[2]![0]).toBe(
      `Your first cast of a day went to the lake that had done better so far on ${evens} of ${evens} days.`,
    );
    for (const f of facts) expect(f[1].length).toBeGreaterThan(20);
  });

  it('tells each lake’s average only once the day is over', () => {
    let s = rules.start(4);
    while (s.phase !== 'dusk') s = rules.answer(s, rules.ask(s)!.answers.length ? 0 : -1);
    expect(rules.ask(s)).toEqual({ answers: [], ms: 1600 });
    s = rules.answer(s, -1);
    expect(s.d).toBe(1);
    expect(s.phase).toBe('dawn');
    expect(today(s)).toHaveLength(0);
  });
});
