import { describe, expect, it } from 'vitest';
import { chancesFrom, estimateFor, forecast, itemOf, type Choice, type Item } from '../src/index.ts';

// The same answers weighed anew from another start (space.ts, `chancesFrom`): what a guess in the dark is made of. Everybody here is invented.
const item = (id: string, up: number): Item => ({
  id,
  situation: { place: 'work' },
  options: [
    { id: 'a', evidence: { P1: 0.7 * up } },
    { id: 'b', evidence: { P1: -0.7 * up } },
  ],
  expected: { a: 0.5, b: 0.5 },
});
const answers = (n: number): Choice[] =>
  Array.from({ length: n }, (_, i) => ({
    scene: `s${i}`,
    item: item(`s${i}`, i % 2 ? 1 : -1),
    option: i % 3 ? 'a' : 'b',
    rt_ms: 4000,
    ts: i * 1000,
  }));
const asked = item('next', 1);
const work = itemOf('fork', {
  title: 'Cover it with a test now?',
  text: 'It works when tried by hand.',
  situation: {},
  options: [
    { label: 'Write the test first', for: ['proof'], against: ['speed'] },
    { label: 'Ship it', for: ['speed'], against: ['proof'] },
    { label: 'Ask the owner', for: ['ask_who_knows'] },
  ],
});

describe('a guess from another start', () => {
  it('is the guess itself where the start is where people in general stand', () => {
    for (const n of [0, 1, 9, 40])
      for (const q of [asked, work]) {
        const e = estimateFor(answers(n), {}, 'en');
        const real = Object.values(forecast(q, e).probs);
        const [from, zero] = chancesFrom(e.point, q, [{}, { P1: 0, P5: 0 }]);
        real.forEach((p, i) => {
          expect(from![i]!).toBeCloseTo(p, 3);
          expect(zero![i]!).toBeCloseTo(from![i]!, 12);
        });
      }
  });
  it('leans where the start leans, less the more they have answered, and leaves the point as it was', () => {
    const gap = (n: number): number => {
      const e = estimateFor(answers(n), {}, 'en');
      const before = JSON.stringify([...e.point.alpha]);
      const [low, high] = chancesFrom(e.point, asked, [{ P1: -1.5 }, { P1: 1.5 }]);
      expect(JSON.stringify([...e.point.alpha])).toBe(before);
      for (const p of [low!, high!]) expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      return high![0]! - low![0]!;
    };
    const [none, some, many] = [gap(0), gap(12), gap(60)];
    expect(none).toBeGreaterThan(0.2);
    expect(some).toBeLessThan(none);
    expect(many).toBeLessThan(some);
    expect(many).toBeGreaterThan(0);
  });
  it('says nothing about a question the scales do not bear on', () => {
    const e = estimateFor(answers(5), {}, 'en');
    const q: Item = {
      ...asked,
      options: [
        { id: 'a', evidence: {} },
        { id: 'b', evidence: {} },
      ],
    };
    const [p] = chancesFrom(e.point, q, [{ P1: 2 }]);
    expect(p![0]!).toBeCloseTo(0.5, 6);
  });
});
