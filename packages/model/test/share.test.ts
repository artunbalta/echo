import { describe, expect, it } from 'vitest';
import { ahead, apart, gap, lnGamma, rng, tOf, wilson } from '../src/index.ts';

describe('how far a counted share could be off', () => {
  it('is Wilson’s interval', () => {
    const near = (x: [number, number] | null, lo: number, hi: number) => {
      expect(x![0]).toBeCloseTo(lo, 3);
      expect(x![1]).toBeCloseTo(hi, 3);
    };
    near(wilson(5, 7), 0.3589, 0.9178);
    near(wilson(15, 30), 0.3315, 0.6685);
    near(wilson(81, 263), 0.2553, 0.3662);
  });
  it('says nothing about nothing, and is not fooled by a clean sheet', () => {
    expect(wilson(0, 0)).toBeNull();
    const all = wilson(3, 3)!;
    expect(all[0]).toBeCloseTo(0.4385, 3);
    expect(all[1]).toBe(1);
    expect(wilson(0, 3)![0]).toBe(0);
  });
  it('holds the true share about 95 times in a hundred, for small numbers too', () => {
    // worked out exactly, not by drawing: every count there could be, with how likely it is
    const held = (p: number, n: number): number => {
      let sum = 0;
      for (let k = 0; k <= n; k++) {
        const [lo, hi] = wilson(k, n)!;
        if (lo <= p && p <= hi)
          sum += Math.exp(
            lnGamma(n + 1) -
              lnGamma(k + 1) -
              lnGamma(n - k + 1) +
              k * Math.log(p) +
              (n - k) * Math.log(1 - p),
          );
      }
      return sum;
    };
    for (const n of [7, 10, 20, 40]) {
      const each = Array.from({ length: 81 }, (_, i) => held(0.1 + i / 100, n));
      const mean = each.reduce((a, x) => a + x, 0) / each.length;
      expect(mean, `${n} on average`).toBeGreaterThan(0.94);
      expect(mean, `${n} on average`).toBeLessThan(0.965);
      expect(Math.min(...each), `${n} at worst`).toBeGreaterThan(0.87);
    }
  });
});
describe('two shares counted on different things', () => {
  it('is Newcombe’s tenth way, on the examples he gives', () => {
    // Statistics in Medicine 17 (1998), 873–890: the first less the second there, the second less the first here
    for (const [a, m, b, n, lo, hi] of [
      [56, 70, 48, 80, 0.0524, 0.3339],
      [9, 10, 3, 10, 0.1705, 0.809],
      [6, 7, 2, 7, 0.0582, 0.8062],
      [5, 56, 0, 29, -0.0381, 0.1926],
      [0, 10, 0, 20, -0.1611, 0.2775],
      [0, 10, 0, 10, -0.2775, 0.2775],
      [10, 10, 0, 20, 0.6791, 1],
      [10, 10, 0, 10, 0.6075, 1],
    ] as const) {
      const d = apart(b, n, a, m)!;
      expect(d.by, `${a}/${m} and ${b}/${n}`).toBeCloseTo(a / m - b / n, 9);
      expect(d.ci[0], `${a}/${m} and ${b}/${n}`).toBeCloseTo(lo, 3);
      expect(d.ci[1], `${a}/${m} and ${b}/${n}`).toBeCloseTo(hi, 3);
      // the other way round is the same, turned over
      const e = apart(a, m, b, n)!;
      expect([-e.ci[1], -e.ci[0]]).toEqual([d.ci[0], d.ci[1]].map((x) => expect.closeTo(x, 9)));
    }
  });
  it('says nothing when one of the two is empty', () => {
    expect(apart(0, 0, 3, 10)).toBeNull();
    expect(apart(3, 10, 0, 0)).toBeNull();
  });
  it('calls two like shares different no more than about five times in a hundred', () => {
    // worked out exactly: every pair of counts there could be, with how likely it is
    const C = (n: number, k: number, p: number): number =>
      Math.exp(
        lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p),
      );
    for (const [n, m] of [
      [20, 20],
      [25, 60],
      [80, 80],
    ] as const)
      for (const p of [0.2, 0.45, 0.7]) {
        let wrong = 0;
        for (let i = 0; i <= n; i++)
          for (let j = 0; j <= m; j++) {
            const [lo, hi] = apart(i, n, j, m)!.ci;
            if (lo > 0 || hi < 0) wrong += C(n, i, p) * C(m, j, p);
          }
        expect(wrong, `${n}, ${m}, ${p}`).toBeLessThan(0.06);
      }
  });
});
describe('two guessers on the same questions', () => {
  it('counts only where one of them alone was right', () => {
    const g = gap([{ of: 20, n: 20, first: 9, second: 1 }])!;
    expect(g.by).toBeCloseTo(0.4, 6);
    expect(g.ci[0]).toBeGreaterThan(0);
    // eight against two in twenty can still be chance
    expect(gap([{ of: 20, n: 20, first: 8, second: 2 }])!.ci[0]).toBeLessThan(0);
    const same = gap([{ of: 20, n: 20, first: 4, second: 4 }])!;
    expect(same.by).toBe(0);
    expect(same.ci[0]).toBeCloseTo(-same.ci[1], 6);
  });
  it('weighs each kind by how many there were, not by how many were checked', () => {
    // one in three of the answers is checked, and all of what was passed on
    const g = gap([
      { of: 30, n: 10, first: 5, second: 0 },
      { of: 10, n: 10, first: 1, second: 1 },
    ])!;
    expect(g.by).toBeCloseTo(0.75 * 0.5, 6);
  });
  it('says nothing about the whole when a kind was never checked', () => {
    expect(
      gap([
        { of: 30, n: 10, first: 5, second: 0 },
        { of: 4, n: 0, first: 0, second: 0 },
      ]),
    ).toBeNull();
    expect(gap([])).toBeNull();
    expect(gap([{ of: 0, n: 0, first: 0, second: 0 }])).toBeNull();
  });
  it('holds the true difference about 95 times in a hundred', () => {
    const r = rng(7);
    // how often only the first, only the second is right, in the two kinds; how many there are; how likely each is checked
    const KINDS = [
      { a: 0.4, b: 0.06, of: 40, seen: 1 / 3 },
      { a: 0.2, b: 0.15, of: 20, seen: 0.8 },
    ];
    const all = 60,
      true_ = KINDS.reduce((s, k) => s + (k.of / all) * (k.a - k.b), 0);
    let held = 0,
      n = 0;
    for (let i = 0; i < 4000; i++) {
      const g = gap(
        KINDS.map((k) => {
          const x = { of: k.of, n: 0, first: 0, second: 0 };
          for (let j = 0; j < k.of; j++) {
            const u = r();
            if (r() >= k.seen) continue;
            x.n++;
            if (u < k.a) x.first++;
            else if (u < k.a + k.b) x.second++;
          }
          return x;
        }),
      );
      if (!g) continue;
      n++;
      held += +(g.ci[0] <= true_ && true_ <= g.ci[1]);
    }
    expect(n).toBeGreaterThan(3990);
    expect(held / n).toBeGreaterThan(0.93);
    expect(held / n).toBeLessThan(0.985);
  });
});

describe('how far ahead, when the guesses come in bunches', () => {
  it('goes by Student’s t, which is wider for a few', () => {
    // from the printed tables, 97.5 per cent
    for (const [df, t] of [
      [3, 3.182],
      [5, 2.571],
      [10, 2.228],
      [30, 2.042],
      [120, 1.98],
    ] as const)
      expect(tOf(df)).toBeCloseTo(t, 1.9);
  });
  it('is the plain interval of a mean when each bunch is one', () => {
    const x = [0.1, 0.3, -0.1, 0.2, 0.4, 0];
    const m = x.reduce((a, b) => a + b, 0) / x.length;
    const sd = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1));
    const r = ahead(x.map((v) => [v]))!;
    expect(r.by).toBeCloseTo(m, 12);
    expect(r.half).toBeCloseTo((tOf(5) * sd) / Math.sqrt(6), 12);
  });
  it('is not made any surer by the same guess said many times over', () => {
    const x = [0.1, 0.3, -0.1, 0.2, 0.4, 0];
    const once = ahead(x.map((v) => [v]))!;
    const often = ahead(x.map((v) => Array<number>(50).fill(v)))!;
    expect(often.half).toBeCloseTo(once.half, 12);
    expect(often.by).toBeCloseTo(once.by, 12);
  });
  it('says nothing about one bunch, and leaves out the empty ones', () => {
    expect(ahead([])).toBeNull();
    expect(ahead([[1, 1, 1], []])).toBeNull();
    expect(ahead([[0.2], [], [0.4]])!.by).toBeCloseTo(0.3, 12);
  });
  it('holds the true lead about 95 times in a hundred', () => {
    const r = rng(7);
    const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    let held = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      // twelve people, who differ, with eight guesses each, which differ too
      const g = Array.from({ length: 12 }, () => {
        const own = 0.1 + 0.08 * normal();
        return Array.from({ length: 8 }, () => own + 0.2 * normal());
      });
      const { ci } = ahead(g)!;
      if (ci[0] <= 0.1 && 0.1 <= ci[1]) held++;
    }
    expect(held / N).toBeGreaterThan(0.93);
    expect(held / N).toBeLessThan(0.97);
  });
});
