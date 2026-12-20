import { describe, expect, it } from 'vitest';
import { SCENES, estimateFor, itemFor, keysOf, known, nameOf, trail } from '@forenod/game';
import { rng } from '@forenod/model';
import { box, mineAt, scaleOf, sheet, signs } from '../src/components/game/map';

const W = 440,
  H = 316;
/** Somebody made up, who answers in a way of their own. */
function somebody(seed: number, n: number) {
  const r = rng(seed);
  const want = new Map<string, number>();
  const pull = (k: string): number => {
    if (!want.has(k)) want.set(k, (r() - 0.5) * 3);
    return want.get(k)!;
  };
  const left = [...SCENES].sort(() => r() - 0.5).slice(0, n);
  const choices = left.map((s, i) => {
    const item = itemFor(s);
    const score = (o: (typeof item.options)[number]): number =>
      Object.entries({ ...o.evidence, ...o.reasons }).reduce((a, [k, v]) => a + pull(k) * (v ?? 0), 0);
    const option = [...item.options].sort((a, b) => score(b) - score(a))[0]!.id;
    return { scene: s.id, option, ts: i * 60_000, weight: 1 };
  });
  const e = estimateFor(choices as never, {}, 'en');
  const way = trail(
    e.point.pushes,
    keysOf(e.point),
    known(e, 'en').map((x) => x.key),
  )!;
  return way.sides.map((x) => ({
    hi: nameOf(x.key, true, 'en'),
    lo: /^P\d+$/.test(x.key) ? nameOf(x.key, false, 'en') : '',
    m: x.m,
  }));
}
const hit = (a: number[], b: number[]): boolean =>
  a[0]! < b[2]! && a[2]! > b[0]! && a[1]! < b[3]! && a[3]! > b[1]!;

describe('the map of somebody', () => {
  it('keeps every name on the sheet and off the others, whoever it is and however it is turned', () => {
    let names = 0,
      on = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const sides = somebody(seed, seed % 2 ? 13 : 34);
      const k = scaleOf(sides);
      for (let s = 0; s < sides.length - 1; s++) {
        const [a, b] = sheet(s);
        const pts = [0, ...sides[0]!.m].map((_, j): [number, number] => [
          W / 2 + (j ? sides[a]!.m[j - 1]! : 0) * k,
          H / 2 - (j ? sides[b]!.m[j - 1]! : 0) * k,
        ]);
        for (const [x, y] of pts) {
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(W);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThan(H);
        }
        const ring = pts[Math.max(0, pts.length - 4)]!;
        const { start, ends } = signs(pts, sides[a]!, sides[b]!, 'everybody', ring);
        const all = [
          box(mineAt(pts, pts.length - 1, ring), 22),
          box(start, 20),
          ...ends.map((g) => box(g, 15)),
        ];
        all.forEach((p, i) => {
          names++;
          expect(p[0], `${seed}/${s}`).toBeGreaterThanOrEqual(0);
          expect(p[2], `${seed}/${s}`).toBeLessThanOrEqual(W);
          on += all.slice(i + 1).filter((q) => hit(p, q)).length;
        });
      }
    }
    expect(names).toBeGreaterThan(1000);
    // two names may touch now and then when the way fills a corner, and no more than that
    expect(on / names).toBeLessThan(0.01);
  });
  it('turns one direction at a time, until each has been seen', () => {
    expect([0, 1, 2, 3].map(sheet)).toEqual([
      [0, 1],
      [2, 1],
      [2, 3],
      [4, 3],
    ]);
  });
  it('puts the name of the point where neither the way nor the ring lies', () => {
    // coming in from the right: the outer side is taken, so the name goes to the other one
    const from: [number, number][] = [
      [220, 158],
      [380, 100],
      [300, 100],
    ];
    expect(mineAt(from, 2).side).not.toBe('start');
    expect(
      mineAt(
        [
          [220, 158],
          [300, 100],
        ],
        1,
      ).side,
    ).toBe('start');
    expect(
      mineAt(
        [
          [220, 158],
          [300, 100],
        ],
        1,
        [318, 100],
      ).side,
    ).not.toBe('start');
  });
});
