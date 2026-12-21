/**
 * Sorting (C138): Nelson's deck, the rule that changes after six right without a word, and the test's own measures.
 */
import { describe, expect, it } from 'vitest';
import {
  CARDS,
  CLEAR,
  KEYS,
  RULES,
  RUN,
  by,
  rules,
  type Dim,
  type State,
} from '../../src/components/games/rules/sorting';
import { play } from './harness';

/** Sorts by the rule on now; after a change, `late` more cards by the one before. */
const keeper =
  (late = 0) =>
  (_ask: unknown, s: State) => {
    const since = s.sorts.filter((x) => x.rule === s.rule).length,
      d: Dim = s.rule > 0 && since < late ? RULES[s.rule - 1]! : RULES[s.rule]!;
    return by(s.deck[s.i]!, d);
  };

describe('sorting', () => {
  it('deals only cards that go with a different key card by each rule, never a key card itself', () => {
    expect(CLEAR).toHaveLength(24);
    for (const c of CLEAR) {
      const keys = (['fill', 'shape', 'number'] as const).map((d) => by(c, d));
      expect(new Set(keys).size).toBe(3);
      for (const k of KEYS) expect(c.n === k.n && c.shape === k.shape && c.fill === k.fill).toBe(false);
    }
    expect(KEYS.map((k) => [k.n, k.shape, k.fill])).toEqual([
      [1, 0, 0],
      [2, 1, 1],
      [3, 2, 2],
      [4, 3, 3],
    ]);
  });

  it('deals 64, every 24 of them once each, never the same card twice running', () => {
    for (const seed of [1, 2, 3, 99, 4096]) {
      const { deck } = rules.start(seed);
      expect(deck).toHaveLength(CARDS);
      const key = (c: { n: number; shape: number; fill: number }) => `${c.n}${c.shape}${c.fill}`;
      expect(new Set(deck.slice(0, 24).map(key)).size).toBe(24);
      expect(new Set(deck.slice(24, 48).map(key)).size).toBe(24);
      for (let k = 1; k < deck.length; k++) expect(key(deck[k]!)).not.toBe(key(deck[k - 1]!));
    }
    expect(JSON.stringify(rules.start(5).deck)).not.toBe(JSON.stringify(rules.start(6).deck));
  });

  it('changes the rule after six right in a row, fill, shape, number and round again, and ends at six', () => {
    const p = play(rules, 7, keeper());
    expect(p.over).toBe(true);
    expect(p.s.sorts).toHaveLength(RULES.length * RUN);
    expect(
      p.s.sorts.map((x: { rule: number }) => RULES[x.rule]).filter((_: unknown, k: number) => k % RUN === 0),
    ).toEqual([...RULES]);
    expect(rules.points(p.s)).toBe(36);
    const facts = rules.saw(p.s).map((f) => f[0]);
    expect(facts).toEqual([
      'You found all 6 rules, in 36 cards; it cannot be done in fewer than 36.',
      'After the rule changed, no card went by the old one.',
    ]);
  });

  it('counts the cards that went by the old rule after a change: the test’s perseverative errors', () => {
    const p = play(rules, 8, keeper(3));
    expect(p.s.rule).toBe(RULES.length);
    expect(p.s.sorts).toHaveLength(RUN + 5 * (3 + RUN));
    expect(p.s.sorts.filter((x: { old: boolean }) => x.old)).toHaveLength(15);
    const facts = rules.saw(p.s);
    expect(facts[0]![0]).toBe('You found all 6 rules, in 51 cards; it cannot be done in fewer than 36.');
    expect(facts[1]![0]).toBe('After the rule changed, 15 cards still went by the old one.');
    expect(facts[1]![1]).toBe('Kural değiştikten sonra 15 kartı hâlâ eskisine göre koydun.');
  });

  it('says how often a rule was lost after five right, and what was being looked for when the cards ran out', () => {
    // five right, then one by shape, under the first rule only; after that, always one short of finding it
    let slips = 0;
    const p = play(rules, 9, (_ask, s: State) => {
      const card = s.deck[s.i]!;
      if (s.run === RUN - 1 && slips < 11) {
        slips++;
        return by(card, s.rule === 0 ? 'shape' : 'fill');
      }
      return by(card, RULES[s.rule]!);
    });
    expect(p.s.sorts).toHaveLength(CARDS);
    expect(p.s.rule).toBe(0);
    const facts = rules.saw(p.s);
    expect(facts[0]![0]).toBe('You did not find the first rule in the 64 cards: it went by fill.');
    expect(facts[1]![0]).toBe('Your cards went by fill 54 times and by shape 10.');
    expect(facts[1]![1]).toBe('Kartlarını 54 kez dolguya, 10 kez şekle göre koydun.');
    expect(facts[2]![0]).toBe('10 times you had five right in a row and then lost the rule.');
  });

  it('says what the cards went by when no rule was found', () => {
    const p = play(rules, 10, (_ask, s: State) => by(s.deck[s.i]!, 'number'));
    expect(p.s.rule).toBe(0);
    expect(rules.points(p.s)).toBe(0);
    const facts = rules.saw(p.s);
    expect(facts[1]![0]).toBe('Your cards went by number 64 times.');
    expect(facts[1]![1]).toBe('Kartlarını 64 kez sayıya göre koydun.');
  });

  it('names the rule being looked for when some were found', () => {
    // the first two rules found, then always by fill
    const p = play(rules, 11, (_ask, s: State) => by(s.deck[s.i]!, s.rule < 2 ? RULES[s.rule]! : 'fill'));
    expect(p.s.rule).toBe(2);
    expect(rules.saw(p.s)[0]![0]).toBe(
      'You found 2 of the 6 rules in the 64 cards; the one you were looking for went by number.',
    );
    expect(rules.saw(p.s)[0]![1]).toBe(
      '64 kartta 6 kuralın 2 tanesini buldun; aradığın kural sayıya göreydi.',
    );
  });
});
