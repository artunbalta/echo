/**
 * The balloon (C138): the Balloon Analogue Risk Task's own arithmetic, the bet a balloon is, and what the end says.
 */
import { describe, expect, it } from 'vitest';
import { MOST, PLAIN, STRIPED, betOf, rules } from '../../src/components/games/rules/balloon';
import { play } from './harness';

/** Pump each balloon to `to(kind)` pumps, then bank. */
const upTo =
  (to: (kind: 'plain' | 'striped') => number) =>
  (_ask: unknown, s: { balloons: { kind: 'plain' | 'striped' }[]; b: number; n: number }) =>
    s.n >= to(s.balloons[s.b]!.kind) ? 1 : 0;

describe('the balloon', () => {
  it('has twelve plain and six striped balloons, the first two plain, each bursting where it can', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const s = rules.start(seed);
      expect(s.balloons.filter((b) => b.kind === 'plain')).toHaveLength(PLAIN);
      expect(s.balloons.filter((b) => b.kind === 'striped')).toHaveLength(STRIPED);
      expect(s.balloons[0]!.kind).toBe('plain');
      expect(s.balloons[1]!.kind).toBe('plain');
      for (const b of s.balloons) {
        expect(b.burst).toBeGreaterThanOrEqual(1);
        expect(b.burst).toBeLessThanOrEqual(MOST[b.kind]);
      }
    }
  });

  it('pays what was banked and nothing for a burst, and a burst comes on its own pump', () => {
    const p = play(
      rules,
      7,
      upTo(() => 1000),
    );
    // never banked: every balloon bursts, on the pump it was rolled to burst on
    expect(p.s.jar).toBe(0);
    expect(p.s.done.every((d: { burst: boolean }) => d.burst)).toBe(true);
    const s0 = rules.start(7);
    expect(p.s.done.map((d: { n: number }) => d.n)).toEqual(s0.balloons.map((b) => b.burst));
    const q = play(
      rules,
      7,
      upTo(() => 1),
    );
    // one pump and bank: a balloon that bursts on its first pump pays nothing
    expect(q.s.jar).toBe(s0.balloons.filter((b) => b.burst > 1).length);
  });

  it('cannot bank an empty balloon', () => {
    const s = rules.start(3);
    expect(rules.answer(s, 1)).toBe(s);
  });

  it('calls a balloon by how far it went of how far it can go, and learns nothing from an early burst', () => {
    expect(betOf('plain', 8, false)).toBe('bet-safe');
    expect(betOf('plain', 9, false)).toBe('bet-even');
    expect(betOf('plain', 16, false)).toBe('bet-even');
    expect(betOf('plain', 17, false)).toBe('bet-long');
    expect(betOf('striped', 3, false)).toBe('bet-safe');
    expect(betOf('striped', 6, false)).toBe('bet-even');
    expect(betOf('striped', 7, false)).toBe('bet-long');
    expect(betOf('plain', 10, true)).toBeNull();
    expect(betOf('plain', 20, true)).toBe('bet-long');
  });

  it('asks the fisher once a balloon, at its first pump, and opens it when the balloon is done', () => {
    const p = play(
      rules,
      11,
      upTo((k) => (k === 'plain' ? 12 : 4)),
    );
    expect(p.decisions).toHaveLength(PLAIN + STRIPED);
    const asked = p.steps.filter((x) => x.ask.asks);
    expect(asked).toHaveLength(PLAIN + STRIPED);
    for (const d of p.decisions) expect([null, 'bet-even', 'bet-long']).toContain(d.verb);
  });

  it('says the study’s own measure: pumps on the balloons that were banked, and what a burst did', () => {
    const p = play(
      rules,
      5,
      upTo((k) => (k === 'plain' ? 10 : 3)),
    );
    const [first, second] = rules.saw(p.s);
    const banked = p.s.done.filter((d: { kind: string; burst: boolean }) => d.kind === 'plain' && !d.burst);
    if (banked.length) expect(first![0]).toContain('banked at 10 pumps on average');
    expect(second![0]).toMatch(/^\d+ of 18 burst\./);
    for (const f of rules.saw(p.s)) expect(f[1].length).toBeGreaterThan(10);
  });
});
