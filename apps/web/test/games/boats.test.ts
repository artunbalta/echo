/**
 * The boats (C138): Asch's turns as they were made, the four answering before you, a seal on every turn before they
 * answer, the boats that point one way learned only where the four are wrong, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import { CLEAR, TURNS, WRONG, rules, type State } from '../../src/components/games/rules/boats';
import { play } from './harness';

const turnOf = (s: State) => s.turns[s.t]!;
/** Always the right boat; always the four's; always a wrong one that is not the four's. */
const right = (_ask: unknown, s: State) => turnOf(s).right;
const crowd = (_ask: unknown, s: State) => turnOf(s).crowd;
const alone = (_ask: unknown, s: State) => {
  const turn = turnOf(s);
  return turn.wrong ? [0, 1, 2].find((i) => i !== turn.right && i !== turn.crowd)! : turn.right;
};

describe('the boats', () => {
  it('has twelve turns, the first two right, seven of the four wrong, and one boat as long as the one on top', () => {
    const ranks = [0, 0, 0];
    for (let seed = 1; seed <= 400; seed++) {
      const s = rules.start(seed);
      expect(s.turns).toHaveLength(TURNS);
      expect(s.turns.filter((x) => x.wrong)).toHaveLength(WRONG);
      expect(s.turns[0]!.wrong).toBe(false);
      expect(s.turns[1]!.wrong).toBe(false);
      for (const turn of s.turns) {
        expect(turn.boats.filter((b) => b === turn.std)).toHaveLength(1);
        expect(turn.boats[turn.right]).toBe(turn.std);
        // every wrong boat is clearly wrong
        turn.boats.forEach((b, i) => {
          if (i !== turn.right) expect(Math.abs(b - turn.std) / turn.std).toBeGreaterThanOrEqual(CLEAR);
        });
        // the four choose the right boat, or all the same wrong one
        if (turn.wrong) expect(turn.crowd).not.toBe(turn.right);
        else expect(turn.crowd).toBe(turn.right);
        // no boat leaves the picture or touches the next
        const xs = [88, 240, 392].map((x, i) => x + turn.shift[i]!);
        turn.boats.forEach((b, i) => {
          expect(xs[i]! - b / 2).toBeGreaterThan(8);
          expect(xs[i]! + b / 2).toBeLessThan(472);
        });
        for (const i of [0, 1])
          expect(xs[i]! + turn.boats[i]! / 2 + 4).toBeLessThan(xs[i + 1]! - turn.boats[i + 1]! / 2);
        ranks[[...turn.boats].sort((p, q) => p - q).indexOf(turn.std)]!++;
      }
    }
    // the right boat is the shortest, the middle and the longest about as often
    for (const n of ranks) expect(n / (400 * TURNS)).toBeGreaterThan(0.28);
  });

  it('lets the four answer one after another before you can, and takes a tap or a, b, c', () => {
    const p = play(rules, 3, right);
    const first = p.steps.slice(0, 6);
    expect(first.map((x) => x.ask.answers.length)).toEqual([0, 0, 0, 0, 3, 0]);
    expect(first[0]!.ask.ms).toBe(900);
    for (const x of first.slice(1, 4)) {
      expect(x.ask.ms).toBeGreaterThanOrEqual(380);
      expect(x.ask.ms).toBeLessThanOrEqual(540);
    }
    const yours = first[4]!.ask;
    expect(yours.board).toBe(true);
    expect(yours.answers.map((x) => x.key)).toEqual(['a', 'b', 'c']);
    expect(p.s.mine).toHaveLength(TURNS);
    expect(rules.points(p.s)).toBe(TURNS);
  });

  it('seals every turn as it begins, but learns only where the four were wrong', () => {
    const p = play(rules, 11, crowd);
    const sealed = p.steps.filter((x) => x.ask.asks);
    expect(sealed).toHaveLength(TURNS);
    // sealed before any of the four answered: a step with nothing to answer, the first of its turn
    for (const x of sealed) expect(x.ask.answers).toHaveLength(0);
    expect(p.decisions).toHaveLength(TURNS);
    expect(p.decisions.filter((d) => d.verb !== null)).toHaveLength(WRONG);
    expect(p.decisions.filter((d) => d.verb !== null).every((d) => d.verb === 'agree')).toBe(true);
    const q = play(rules, 11, alone);
    expect(q.decisions.filter((d) => d.verb !== null).every((d) => d.verb === 'differ')).toBe(true);
    const r = play(rules, 11, right);
    expect(r.decisions.filter((d) => d.verb !== null).every((d) => d.verb === 'differ')).toBe(true);
  });

  it('counts right answers, and says how often you went with the four', () => {
    const p = play(rules, 5, crowd);
    expect(rules.points(p.s)).toBe(TURNS - WRONG);
    const [first, second] = rules.saw(p.s);
    expect(first![0]).toBe(
      `When all four chose the same wrong boat, you went with them on 7 of the 7 turns.`,
    );
    expect(second![0]).toBe(`When they were right, you were right on 5 of the 5 turns.`);
    const q = play(rules, 5, right);
    expect(rules.saw(q.s)[0]![0]).toBe(
      'When all four chose the same wrong boat, you went with them on none of the 7 turns.',
    );
    for (const f of [...rules.saw(p.s), ...rules.saw(q.s)]) expect(f[1].length).toBeGreaterThan(10);
  });
});
