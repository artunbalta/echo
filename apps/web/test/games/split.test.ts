/**
 * Split (C138): the ultimatum game's own arithmetic in both roles, neighbours rolled as people were, the rude bump asked
 * only where a split is put to you, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import {
  FISH,
  GIVES,
  LEAST,
  YOU_SPLIT,
  rules,
  six,
  type State,
} from '../../src/components/games/rules/split';
import { hand, play } from './harness';

const at = (s: State) => s.rounds[s.r]!;

/** Offer `give(least)` when you split, and take what is offered when `take(n)`. */
const by =
  (give: (least: number) => number, take: (n: number) => boolean) =>
  (_ask: unknown, s: State): number =>
    s.phase === 'offer' ? give(at(s).n) - 1 : take(at(s).n) ? 0 : 1;

describe('split', () => {
  it('has twelve rounds in blocks of three, you first, each with a neighbour of their own', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const s = rules.start(seed);
      expect(s.rounds.map((r) => r.you)).toEqual([...YOU_SPLIT]);
      expect(new Set(s.rounds.map((r) => `${r.mark} ${r.tall}`)).size).toBe(12);
      for (let k = 1; k < 12; k++) expect(s.rounds[k]!.mark).not.toBe(s.rounds[k - 1]!.mark);
      for (const r of s.rounds) (expect(r.n).toBeGreaterThanOrEqual(1), expect(r.n).toBeLessThanOrEqual(5));
    }
  });

  it('rolls the neighbours as people were, and every game holds a low offer', () => {
    const least = [0, 0, 0, 0, 0],
      gives = [0, 0, 0, 0, 0];
    const n = 4000;
    for (let seed = 1; seed <= n; seed++) {
      const s = rules.start(seed);
      for (const r of s.rounds) (r.you ? least : gives)[r.n - 1]!++;
      // one draw from each sixth of the spread: the lowest sixth of the offers is always 1 or 2
      expect(Math.min(...s.rounds.filter((r) => !r.you).map((r) => r.n))).toBeLessThanOrEqual(2);
    }
    least.forEach((c, k) => expect(c / (6 * n)).toBeCloseTo(LEAST[k]!, 2));
    gives.forEach((c, k) => expect(c / (6 * n)).toBeCloseTo(GIVES[k]!, 2));
    // six draws of a spread are six of its values
    const r = hand(5);
    for (let k = 0; k < 50; k++) expect(six(r, LEAST).every((v) => v >= 1 && v <= 5)).toBe(true);
  });

  it('pays a split taken, and nobody anything for a split refused', () => {
    const s0 = rules.start(7);
    // offer exactly what each will take, and take every offer: every round pays
    const fair = play(
      rules,
      7,
      by(
        (least) => least,
        () => true,
      ),
    );
    const want = s0.rounds.reduce((sum, r) => sum + (r.you ? FISH - r.n : r.n), 0);
    expect(fair.s.fish).toBe(want);
    expect(fair.s.done.every((d: { taken: boolean }) => d.taken)).toBe(true);
    // offer one less than each will take, and refuse every offer: nothing at all
    const mean = play(
      rules,
      7,
      by(
        (least) => Math.max(1, least - 1),
        () => false,
      ),
    );
    const lowest = s0.rounds.filter((r) => r.you && r.n === 1).length;
    expect(mean.s.fish).toBe(lowest * (FISH - 1));
  });

  it('asks the rude bump only where a split is put to you: take is sorry, refuse is back', () => {
    const p = play(
      rules,
      11,
      by(
        () => 4,
        (n) => n >= 3,
      ),
    );
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(6);
    for (const x of asked) expect(x.ask.answers.map((y) => y.verb)).toEqual(['sorry', 'back']);
    const s0 = rules.start(11);
    expect(p.decisions.map((d) => d.verb)).toEqual(
      s0.rounds.filter((r) => !r.you).map((r) => (r.n >= 3 ? 'sorry' : 'back')),
    );
    // the offers you make are buttons 1 to 5, and none of them asks anything
    const offers = p.steps.filter((x) => x.ask.answers.length === 5);
    expect(offers).toHaveLength(6);
    for (const x of offers) expect(x.ask.asks).toBeFalsy();
  });

  it('says what was offered and taken, and what refusing cost', () => {
    const p = play(
      rules,
      5,
      by(
        () => 3,
        (n) => n >= 4,
      ),
    );
    const facts = rules.saw(p.s);
    const s0 = rules.start(5),
      taken = s0.rounds.filter((r) => r.you && r.n <= 3).length;
    expect(facts[0]![0]).toContain(`You offered 3 fish on average, and ${taken} of your 6 offers`);
    const put = s0.rounds.filter((r) => !r.you).map((r) => r.n),
      took = put.filter((n) => n >= 4),
      refused = put.filter((n) => n < 4);
    if (took.length && refused.length) {
      expect(facts[1]![0]).toBe(
        `The lowest offer you took was ${Math.min(...took)}, and the highest you refused was ${Math.max(...refused)}.`,
      );
      const lost = refused.reduce((a, b) => a + b, 0);
      expect(facts[2]![0]).toBe(
        `Your refusals cost you ${lost} fish, and the neighbours who offered them ${refused.length * FISH - lost}.`,
      );
    }
    const all = play(
      rules,
      5,
      by(
        () => 5,
        () => true,
      ),
    );
    expect(rules.saw(all.s)[1]![0]).toBe(`You took every offer; the lowest was ${Math.min(...put)}.`);
    expect(rules.saw(all.s)).toHaveLength(2);
    for (const f of [...facts, ...rules.saw(all.s)]) expect(f[1].length).toBeGreaterThan(10);
  });
});
