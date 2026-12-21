/**
 * Black or white (C138): the Information Sampling Task's rounds and prizes, how sure the boxes opened make a colour
 * (by the game's own rule, and by the study's formula), the lookout rock asked at every look, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import {
  COST,
  FEWEST,
  KINDS,
  LOSS,
  MOST,
  N,
  START,
  WIN,
  choose,
  clark,
  closed,
  rules,
  sure,
  type State,
} from '../../src/components/games/rules/boxes';
import { dice, shuffle } from '../../src/components/games/core';
import { play } from './harness';

/** Open `n(kind)` boxes, then say the colour seen more (black when even). */
const opening =
  (n: (kind: 'free' | 'costly') => number) =>
  (_ask: unknown, s: State): number => {
    const round = s.rounds[s.r]!;
    if (s.open.length < n(round.kind) && closed(s).length) return 2;
    const black = s.open.filter((j) => round.black[j]).length;
    return black * 2 >= s.open.length ? 0 : 1;
  };
const majority = (s: State, r: number) => s.rounds[r]!.black.filter(Boolean).length * 2 > N;

describe('black or white', () => {
  it('has eight rounds, two of a kind at a time and free first, each with 13 to 17 of one colour', () => {
    expect(KINDS).toEqual(['free', 'free', 'costly', 'costly', 'free', 'free', 'costly', 'costly']);
    const counts = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      const s = rules.start(seed);
      expect(s.rounds.map((r) => r.kind)).toEqual(KINDS);
      for (const r of s.rounds) {
        expect(r.black).toHaveLength(N);
        const black = r.black.filter(Boolean).length,
          most = Math.max(black, N - black);
        expect(most).toBeGreaterThanOrEqual(FEWEST);
        expect(most).toBeLessThanOrEqual(MOST);
        counts.add(most);
      }
    }
    expect([...counts].sort()).toEqual([13, 14, 15, 16, 17]);
  });

  it('shows a round’s kind first, opens a box at a time, and shows every box after saying', () => {
    let s = rules.start(3);
    expect(rules.ask(s)).toEqual({ answers: [], ms: 1000 });
    s = rules.answer(s, -1);
    const ask = rules.ask(s)!;
    expect(ask.board).toBe(true);
    expect(ask.answers).toHaveLength(2 + N);
    expect(ask.answers.slice(0, 2).map((x) => x.key)).toEqual(['ArrowLeft', 'ArrowRight']);
    // the space bar opens the first box still covered
    expect(ask.answers[2]!.key).toBe(' ');
    s = rules.answer(s, 2 + 4);
    expect(s.open).toEqual([4]);
    expect(rules.ask(s)!.answers).toHaveLength(2 + N - 1);
    expect(rules.ask(s)!.answers[2 + 4]!.say[0]).toBe('Open box 6');
    s = rules.answer(s, 0);
    expect(s.phase).toBe('shown');
    expect(rules.ask(s)).toEqual({ answers: [], ms: 1500 });
    s = rules.answer(s, -1);
    expect(s.r).toBe(1);
    expect(s.phase).toBe('intro');
    expect(s.open).toEqual([]);
  });

  it('pays 100 right and takes 100 wrong in a free round; a costly round pays 250 less 10 a box', () => {
    // always right: say the majority after opening some boxes
    const right = play(rules, 9, (ask, s: State) => {
      if (s.open.length < (s.rounds[s.r]!.kind === 'free' ? 7 : 3)) return 2;
      return majority(s, s.r) ? 0 : 1;
    });
    expect(right.s.said.every((x: { right: boolean }) => x.right)).toBe(true);
    expect(right.s.points).toBe(4 * WIN + 4 * (START - 3 * COST));
    expect(rules.points(right.s)).toBe(right.s.points);
    // always wrong
    const wrong = play(rules, 9, (ask, s: State) => (majority(s, s.r) ? 1 : 0));
    expect(wrong.s.points).toBe(-8 * LOSS);
    expect(rules.progress(wrong.s)).toEqual([8, 8]);
  });

  it('knows how sure the boxes make a colour, by the game’s own rule', () => {
    expect(sure(0, 0)).toBeCloseTo(0.5, 12);
    expect(sure(13, 0)).toBe(1);
    expect(sure(0, 13)).toBe(0);
    for (let a = 0; a <= 12; a++)
      for (let b = 0; b <= 12; b++) {
        expect(sure(a, b) + sure(b, a)).toBeCloseTo(1, 12);
        if (a > b) expect(sure(a, b)).toBeGreaterThan(0.5);
        // as the boxes say: each count of the colour weighed by the chance of drawing what was drawn
        let yes = 0,
          all = 0;
        for (let c = N - MOST; c <= MOST; c++) {
          const w = (choose(c, a) * choose(N - c, b)) / choose(N, a + b);
          all += w;
          if (c > N / 2) yes += w;
        }
        expect(sure(a, b)).toBeCloseTo(yes / all, 10);
      }
  });

  it('is as sure as the game turns out to be: what a seen count says comes true that often', () => {
    // open the boxes of many rounds in a random order, and at each count seen keep whether the colour seen more won
    const r = dice(4242),
      at = new Map<string, { n: number; won: number }>();
    for (let seed = 1; seed <= 800; seed++)
      for (const round of rules.start(seed).rounds) {
        const order = shuffle(
          r,
          Array.from({ length: N }, (_, j) => j),
        );
        const more = round.black.filter(Boolean).length * 2 > N;
        let b = 0,
          w = 0;
        for (const j of order.slice(0, 9)) {
          if (round.black[j]) b++;
          else w++;
          const key = `${b},${w}`,
            k = at.get(key) ?? { n: 0, won: 0 };
          at.set(key, { n: k.n + 1, won: k.won + (more ? 1 : 0) });
        }
      }
    let checked = 0;
    for (const [key, { n, won }] of at) {
      if (n < 400) continue;
      const [b, w] = key.split(',').map(Number) as [number, number];
      expect(Math.abs(won / n - sure(b, w)), key).toBeLessThan(0.06);
      checked++;
    }
    expect(checked).toBeGreaterThan(25);
  });

  it('keeps the study’s own formula too, which says less than the boxes do (Bennett et al., 2017)', () => {
    expect(clark(0, 0)).toBeCloseTo(0.5, 12);
    expect(clark(3, 0)).toBeCloseTo(0.7383, 4);
    expect(clark(13, 2)).toBe(1);
    expect(clark(2, 13)).toBe(0);
    for (const [a, b] of [
      [3, 0],
      [5, 1],
      [6, 3],
      [8, 4],
    ] as const)
      expect(sure(a, b)).toBeGreaterThan(clark(a, b));
  });

  it('asks the lookout rock at every look and every saying while a box is covered: looking out, or sitting down', () => {
    const p = play(
      rules,
      12,
      opening((k) => (k === 'free' ? 6 : 2)),
    );
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(4 * 7 + 4 * 3);
    expect(p.decisions.filter((d) => d.verb === 'look-out')).toHaveLength(4 * 6 + 4 * 2);
    expect(p.decisions.filter((d) => d.verb === 'sit')).toHaveLength(8);
    // with every box open there is nothing to look at: saying is asked nothing
    const all = play(
      rules,
      12,
      opening(() => N),
    );
    expect(all.decisions.filter((d) => d.verb === 'sit')).toHaveLength(0);
    expect(all.s.said.every((x: { p: number }) => x.p === 0 || x.p === 1)).toBe(true);
  });

  it('says how many boxes were opened in each kind of round, how sure they made you, and how many were right', () => {
    const p = play(
      rules,
      5,
      opening((k) => (k === 'free' ? 9 : 4)),
    );
    const [opened, how, right] = rules.saw(p.s);
    expect(opened![0]).toBe(
      'Before saying you opened 9 boxes on average in the free rounds, and 4 in the costly ones.',
    );
    expect(opened![1]).toBe('Söylemeden önce ücretsiz turlarda ortalama 9 kutu açtın, ücretli turlarda 4.');
    const p100 = Math.round((100 * p.s.said.reduce((n: number, x: { p: number }) => n + x.p, 0)) / 8);
    expect(how![0]).toBe(
      `On average, when you said, the boxes you had opened gave you a ${p100} in 100 chance of being right.`,
    );
    const n = p.s.said.filter((x: { right: boolean }) => x.right).length;
    expect(right![0]).toBe(`You were right in ${n} of 8 rounds.`);
    // one decimal, with a Turkish comma
    const q = play(rules, 5, (ask, s: State) => (s.open.length < (s.r % 2 ? 3 : 4) ? 2 : 0));
    expect(rules.saw(q.s)[0]![1]).toContain('ortalama 3,5 kutu');
  });
});
