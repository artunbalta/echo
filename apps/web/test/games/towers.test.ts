/**
 * Towers (C138): the 36 ways the balls stand, each problem exactly its least moves away, what a move is and is not,
 * when a problem is given up, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import {
  ALL,
  BEST,
  LEAST,
  ROOM,
  SOLVED,
  far,
  key,
  most,
  moved,
  rules,
  type Pegs,
  type State,
} from '../../src/components/games/rules/towers';
import { play } from './harness';

/** The shortest way from `from` to `to`: the moves, as (peg lifted from, peg put on). */
function way(from: Pegs, to: Pegs): [number, number][] {
  const prev = new Map<string, readonly [string, number, number] | null>([[key(from), null]]);
  const queue: Pegs[] = [from];
  for (let q = 0; q < queue.length && !prev.has(key(to)); q++) {
    const at = queue[q]!;
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const next = moved(at, a, b);
        if (!next || prev.has(key(next))) continue;
        prev.set(key(next), [key(at), a, b]);
        queue.push(next);
      }
  }
  const out: [number, number][] = [];
  for (let k = key(to), p = prev.get(k); p; k = p[0], p = prev.get(k)) out.unshift([p[1], p[2]]);
  return out;
}

/** A hand that always takes a shortest way: lift the ball the way moves first, put it where the way puts it. */
const best = (_ask: unknown, s: State) => {
  if (!s.held) return way(s.pegs, s.goal)[0]![0];
  const back = s.pegs.map((x, j) => (j === s.held!.peg ? [...x, s.held!.ball] : x));
  return way(back, s.goal)[0]![1];
};

/**
 * A hand that moves one ball back and forth between two pegs: never more than one move from where a problem began,
 * so never at its goal, which is at least two away.
 */
function shuttle() {
  let a = 0,
    b = 0;
  return (_ask: unknown, s: State) => {
    if (s.moves % 2 === 0) {
      if (!s.held) return (a = s.pegs.findIndex((x) => x.length > 0));
      return (b = [0, 1, 2].find((j) => j !== a && s.pegs[j]!.length < ROOM[j]!)!);
    }
    return s.held ? a : b;
  };
}

describe('towers', () => {
  it('knows the 36 ways three balls stand on pegs of three, two and one', () => {
    expect(ALL).toHaveLength(36);
    expect(new Set(ALL.map(key)).size).toBe(36);
    for (const p of ALL) {
      expect(p.flat().sort()).toEqual([0, 1, 2]);
      p.forEach((peg, j) => expect(peg.length).toBeLessThanOrEqual(ROOM[j]!));
    }
  });

  it('counts the least moves both ways, and has a problem of every length from every arrangement', () => {
    for (const a of ALL) {
      const d = far(a);
      expect(d.size).toBe(36);
      for (const n of new Set(LEAST))
        expect([...d.values()].filter((x) => x === n).length).toBeGreaterThan(0);
      for (const b of ALL.slice(0, 6)) expect(d.get(key(b))).toBe(far(b).get(key(a)));
    }
    // the farthest any two can be is eight moves
    expect(Math.max(...far(ALL[0]!).values())).toBe(8);
  });

  it('sets twelve problems of 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6 least moves, each exactly that far', () => {
    for (const seed of [1, 2, 3, 99, 4096]) {
      const p = play(rules, seed, best);
      expect(p.over).toBe(true);
      expect(p.s.done.map((x: { least: number }) => x.least)).toEqual([...LEAST]);
      // a shortest way, taken, is exactly the least: every problem in the fewest moves
      for (const x of p.s.done) {
        expect(x.solved).toBe(true);
        expect(x.moves).toBe(x.least);
      }
      expect(rules.points(p.s)).toBe(12 * BEST);
      // each begins where the last ended: the next goal is its least away from the last goal
      const s0 = rules.start(seed);
      expect(far(s0.pegs).get(key(s0.goal))).toBe(LEAST[0]);
      for (let k = 1; k < LEAST.length; k++)
        expect(far(p.s.done[k - 1]!.goal).get(key(p.s.done[k]!.goal))).toBe(LEAST[k]);
    }
    expect(JSON.stringify(rules.start(5))).toBe(JSON.stringify(rules.start(5)));
    expect(key(rules.start(5).goal)).not.toBe(key(rules.start(6).goal) + 'x');
  });

  it('lifts only a ball there is, puts it only where there is room, and a ball put back is no move', () => {
    const s = rules.start(8);
    const empty = s.pegs.findIndex((x) => !x.length),
      full = s.pegs.findIndex((x, j) => x.length === ROOM[j]),
      some = s.pegs.findIndex((x) => x.length > 0);
    if (empty >= 0) expect(rules.answer(s, empty, 500).held).toBeNull();
    const up = rules.answer(s, some, 500);
    expect(up.held).toEqual({ peg: some, ball: s.pegs[some]!.at(-1) });
    expect(up.pegs[some]).toHaveLength(s.pegs[some]!.length - 1);
    const back = rules.answer(up, some, 500);
    expect(back.pegs).toEqual(s.pegs);
    expect(back.moves).toBe(0);
    if (full >= 0 && full !== some) expect(rules.answer(up, full, 500)).toBe(up);
    const other = [0, 1, 2].find((j) => j !== some && up.pegs[j]!.length < ROOM[j]!)!;
    expect(rules.answer(up, other, 500).moves).toBe(1);
  });

  it('gives a problem up after twice its least and four more, without solving it', () => {
    // one ball back and forth between two pegs: never more than a move from where the problem began
    const p = play(rules, 12, shuttle());
    expect(p.over).toBe(true);
    for (const x of p.s.done) {
      expect(x.solved).toBe(false);
      expect(x.moves).toBe(most(x.least));
    }
    expect(rules.points(p.s)).toBe(0);
  });

  it('pays ten for the fewest moves and five for more', () => {
    // the first problem begun with a move off every shortest way, then the shortest way from there
    const s0 = rules.start(21);
    let off: number[] = [];
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const next = moved(s0.pegs, a, b);
        if (next && !off.length && far(next).get(key(s0.goal))! >= s0.least) off = [a, b];
      }
    expect(off).toHaveLength(2);
    let n = 0;
    const p = play(rules, 21, (ask, s: State) => (s.k === 0 && n < 2 ? off[n++]! : best(ask, s)));
    expect(p.s.done[0]!.solved).toBe(true);
    expect(p.s.done[0]!.moves).toBeGreaterThan(p.s.done[0]!.least);
    expect(rules.points(p.s)).toBe(11 * BEST + SOLVED);
    const facts = rules.saw(p.s);
    expect(facts[0]![0]).toBe(
      'You solved 11 of the 12 in the fewest moves there are, and one other in more moves.',
    );
    expect(facts[0]![1]).toBe(
      '12 problemin 11 tanesini olabilecek en az hamleyle çözdün; 1 tanesini de daha çok hamleyle.',
    );
    const made = p.s.done.reduce((x: number, d: { moves: number }) => x + d.moves, 0);
    expect(facts.at(-1)![0]).toBe(
      `You made ${made} moves in all, where ${LEAST.reduce((a, b) => a + b, 0)} would have done.`,
    );
  });

  it('says the task’s own measures: fewest-move problems and the time before the first move', () => {
    // four seconds before the first ball on the long problems, a second and a half on the short ones
    const p = play(rules, 33, (ask, s: State) => [best(ask, s), s.lifted ? 300 : s.least >= 5 ? 4000 : 1500]);
    const facts = rules.saw(p.s);
    expect(facts[0]![0]).toBe('You solved all 12 in the fewest moves there are.');
    expect(facts[0]![1]).toBe('12 problemin hepsini olabilecek en az hamleyle çözdün.');
    expect(facts[1]![0]).toContain(
      'you thought for 4 seconds on the five- and six-move problems, and 1.5 on',
    );
    expect(facts[1]![1]).toContain('4 saniye');
    expect(facts[1]![1]).toContain('1,5 saniye');
    // every problem in the fewest moves: the moves in all would say it twice
    expect(facts).toHaveLength(2);
    for (const f of facts) expect(f[1].length).toBeGreaterThan(10);
    // and nothing solved, said as such
    const q = play(rules, 12, shuttle());
    expect(rules.saw(q.s)[0]![0]).toBe('You solved none of the 12 in the fewest moves there are.');
  });
});
