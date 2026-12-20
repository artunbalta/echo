import { describe, expect, it } from 'vitest';
import { SCENES, steadiness, type Choice } from '../src/index.ts';

/** In every scene, the answer that pulls its parameter up (or down) as far as it goes. */
const answer = (id: string, up: boolean, ts: number): Choice => {
  const s = SCENES.find((x) => x.id === id)!;
  const o = [...s.options].sort((a, b) => (b.evidence[s.parameter] ?? 0) - (a.evidence[s.parameter] ?? 0))[
    up ? 0 : s.options.length - 1
  ]!;
  return { scene: id, option: o.id, ts };
};
const paired = SCENES.filter((s) => s.pair);
/** The stops of the crossing and the days at work are left out: each of them is the only one of its question. */
const kin = SCENES.filter((s) => !s.time && !s.deck);
/** Which side of the first thing its family varies a scene is on. */
const side = (id: string): boolean => {
  const s = SCENES.find((x) => x.id === id)!;
  const k = SCENES.find((x) => x.family === s.family && x.pair)!.pair!.differs;
  return ['hard', 'irreversible', 'high', true, 'other'].includes(s.situation[k] as never);
};
/** The same for everything the family varies: only scenes alike in all of it ask the same thing. */
const sides = (id: string): string => {
  const s = SCENES.find((x) => x.id === id)!;
  const ks = new Set(SCENES.filter((x) => x.family === s.family && x.pair).map((x) => x.pair!.differs));
  return [...ks]
    .map((k) => +['hard', 'irreversible', 'high', true, 'other'].includes(s.situation[k] as never))
    .join('');
};

describe('how steady somebody is', () => {
  it('a pair answered differently is not a contradiction: that is what the pair is for', () => {
    // up on one side of every family's difference, down on the other, in every one of its stories
    expect(steadiness(kin.map((s, i) => answer(s.id, side(s.id), i)))).toBe(1);
  });
  it('the same question in two stories answered two ways is one', () => {
    const seen = new Map<string, number>();
    const cs = kin.map((s, i) => {
      const k = `${s.family}|${sides(s.id)}`;
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      return answer(s.id, n % 2 === 0, i);
    });
    expect(steadiness(cs)).toBeLessThan(0.4);
  });
  it('the four stops are four questions, so none of them can contradict another', () => {
    const four = SCENES.filter((s) => s.time);
    expect(four).toHaveLength(4);
    expect(steadiness(four.map((s, i) => answer(s.id, i % 2 === 0, i)))).toBeNull();
  });
  it('says nothing until there is something to compare', () => {
    expect(steadiness(paired.slice(0, 2).map((s, i) => answer(s.id, true, i)))).toBeNull();
  });
});
