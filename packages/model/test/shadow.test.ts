import { describe, expect, it } from 'vitest';
import { PARAMS, rng, shadow } from '../src/index.ts';
import { tOf } from '../src/share.ts';

// How much play says about work, found from numbers where the answer is known. Everybody here is invented: dice, and nobody's play or work.
const dice = (seed: number) => {
  const r = rng(seed);
  return { r, g: () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()) };
};
const KEYS = PARAMS;
/** People whose play says `link` of how they decide, who lie `far` apart and all `off` to one side, and of whose places at work `open` is still open. */
function invent(
  n: number,
  link: number,
  o: { open?: number; off?: number; far?: number; seed?: number } = {},
) {
  const { open = 0.5, off = 0, far = 1, seed = 1 } = o;
  const { g } = dice(seed);
  const D = 24;
  const B = KEYS.map(() => Array.from({ length: D }, g));
  return Array.from({ length: n }, () => {
    const sig = Array.from({ length: D }, g);
    const truth = KEYS.map(
      (_, k) =>
        off +
        far *
          ((Math.sqrt(link) * B[k]!.reduce((s, b, j) => s + b * sig[j]!, 0)) / Math.sqrt(D) +
            Math.sqrt(1 - link) * g()),
    );
    const work = Object.fromEntries(
      KEYS.map((k, i) => {
        const seen = truth[i]! + g() * Math.sqrt(open / (1 - open));
        return [k, { m: seen * (1 - open), v: open }];
      }),
    );
    return { sig, truth, work };
  });
}
const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
const found = (n: number, link: number, o = {}): number =>
  mean([1, 2, 3, 4].map((seed) => shadow.learn(invent(n, link, { ...o, seed }), KEYS).rho));

describe('how much of somebody at work their play says', () => {
  it('is found where it is, and is near nothing where there is nothing', () => {
    expect(found(80, 0)).toBeLessThan(0.1);
    expect(found(80, 0.5)).toBeGreaterThan(0.35);
    expect(found(80, 0.5)).toBeLessThan(0.65);
    expect(found(80, 0.9)).toBeGreaterThan(0.75);
    // people who all lie to one side of people in general are no link
    expect(found(80, 0, { off: 1.5 })).toBeLessThan(0.1);
    // nor is it one that they lie less far apart than people in general are taken to
    expect(found(80, 0, { far: 0.4 })).toBeLessThan(0.15);
    expect(found(80, 0.5, { far: 0.4 })).toBeGreaterThan(0.3);
  }, 30_000);
  it('is said to be anything at all while there are few', () => {
    const l = shadow.learn(invent(5, 0, { seed: 3 }), KEYS);
    expect(l.between[1] - l.between[0]).toBeGreaterThan(0.5);
    for (const n of [0, 1, 2]) {
      const none = shadow.learn(invent(n, 0.9), KEYS);
      expect(none).toMatchObject({ people: n, rho: 0, between: [0, 0] });
      expect(none.play).toEqual(Array.from({ length: n }, () => ({})));
    }
  });
  it('makes a better start than what all of them share, and only where there is a link', () => {
    const off = (link: number): { all: number; play: number } => {
      const l = [1, 2, 3].map((seed) => {
        const p = invent(80, link, { off: 0.6, seed });
        const got = shadow.learn(p, KEYS);
        const err = (s: shadow.Start[]): number =>
          mean(p.flatMap((x, i) => KEYS.map((k, j) => (x.truth[j]! - s[i]![k]!) ** 2)));
        return { all: err(got.all), play: err(got.play) };
      });
      return { all: mean(l.map((x) => x.all)), play: mean(l.map((x) => x.play)) };
    };
    const none = off(0),
      half = off(0.5);
    expect(half.play).toBeLessThan(0.95 * half.all);
    expect(none.play).toBeGreaterThan(0.99 * none.all);
    // and what they share is found: without it the 0.6 would be left, 0.36 more
    expect(none.all).toBeLessThan(1.15);
  });
  it('says of everybody what the others say, and nothing of what they said themselves', () => {
    const p = invent(14, 0.6, { seed: 5 });
    const one = shadow.learn(p, KEYS);
    // whatever the fourth one does at work, where a guess about them starts does not move
    const far = p.map((x, i) =>
      i === 3 ? { ...x, work: Object.fromEntries(KEYS.map((k) => [k, { m: 3, v: 0.2 }])) } : x,
    );
    const two = shadow.learn(far, KEYS);
    for (const k of KEYS) {
      expect(two.all[3]![k]!).toBeCloseTo(one.all[3]![k]!, 9);
      expect(two.play[3]![k]!).toBeCloseTo(one.play[3]![k]!, 9);
    }
    // while the others do start elsewhere then
    expect(two.all[0]!.P1!).toBeGreaterThan(one.all[0]!.P1! + 0.05);
  });
  it('is the same number as leaving each one out and working it out again', () => {
    // one scale, the long way: the mean of the others for every size people may lie apart by, and how likely that size makes what the others said
    const p = invent(7, 0, { seed: 8 });
    const got = shadow.learn(p, ['P1']).all;
    const sizes = shadow.SIZES;
    p.forEach((_, out) => {
      const rest = p.filter((_, i) => i !== out).map((x) => x.work.P1!);
      const y = rest.map((x) => x.m / (1 - x.v));
      const each = sizes.map((size) => {
        // y = shared + own + noise, all normal: own `size`, noise v/(1-v), and the shared part N(0, 1), put in one after the other
        let m = 0,
          v = 1,
          log = 0;
        rest.forEach((x, i) => {
          const s = size + x.v / (1 - x.v);
          log -= (Math.log(v + s) + (y[i]! - m) ** 2 / (v + s)) / 2;
          const k = v / (v + s);
          m += k * (y[i]! - m);
          v *= 1 - k;
        });
        return { m, w: Math.exp(log) };
      });
      const sum = each.reduce((a, x) => a + x.w, 0);
      expect(got[out]!.P1!).toBeCloseTo(
        each.reduce((a, x) => a + (x.w * x.m) / sum, 0),
        9,
      );
    });
  });
  it('takes no notice of scales nothing is known about', () => {
    const p = invent(20, 0.5, { seed: 2 });
    const blank = p.map((x) => ({ ...x, work: { ...x.work, P2: { m: 0.4, v: 0.99 } } }));
    const got = shadow.learn(blank, ['P2']);
    for (const s of got.play) expect(Math.abs(s.P2!)).toBeLessThan(1e-3);
    expect(got.rho).toBeCloseTo(mean([...shadow.RHOS]), 2); // nobody can tell: every share is as likely as any other
  });
});

describe('how alike people play', () => {
  it('is measured from their own middle, and is one with oneself on average', () => {
    const p = invent(9, 0);
    const K = shadow.alikeness(p.map((x) => x.sig));
    expect(mean(p.map((_, i) => K[i * 9 + i]!))).toBeCloseTo(1, 9);
    const moved = shadow.alikeness(p.map((x) => x.sig.map((v) => v + 40)));
    moved.forEach((v, i) => expect(v).toBeCloseTo(K[i]!, 6));
    expect([
      ...shadow.alikeness([
        [1, 2],
        [1, 2],
      ]),
    ]).toEqual([0, 0, 0, 0]); // nobody differs
  });
});

describe('whether it helps', () => {
  it('is one number a person, and the bound nineteen times in twenty', () => {
    // Student's t with five in a hundred above it, from the tables
    for (const [df, t] of [
      [5, 2.015],
      [9, 1.833],
      [19, 1.729],
      [99, 1.66],
    ] as const)
      expect(tOf(df, 1.644854)).toBeCloseTo(t, 2);
    const own = [0.1, 0.2, 0.3];
    const g = shadow.gainOf(own.map((x) => Array.from({ length: 5 }, () => x)))!;
    expect(g.by).toBeCloseTo(0.2, 9);
    expect(g.low).toBeCloseTo(0.2 - (tOf(2, 1.644854) * 0.1) / Math.sqrt(3), 9);
    // a thousand answers of one person weigh what five do
    const many = shadow.gainOf([
      Array.from({ length: 1000 }, () => 0.1),
      ...own.slice(1).map((x) => Array.from({ length: 5 }, () => x)),
    ])!;
    expect(many.by).toBeCloseTo(g.by, 9);
    expect(shadow.gainOf([[1, 1, 1, 1]])).toBeNull(); // four are too few
    expect(shadow.gainOf([[1, 1, 1, 1, 1]])).toBeNull(); // and one person is nobody to measure by
  });
  it('is never said of fewer than ten people, nor where one of the two is not shown', () => {
    const g = (low: number, people = 10) => ({ by: 1, low, people });
    expect(shadow.shown(g(0.1), g(0.1))).toBe(true);
    expect(shadow.shown(g(0.1, 9), g(0.1, 9))).toBe(false);
    expect(shadow.shown(g(0), g(0.1))).toBe(false);
    expect(shadow.shown(g(0.1), g(-0.1))).toBe(false);
    expect(shadow.shown(null, null)).toBe(false);
  });
  it('is said about one time in twenty where there is nothing, for one look', () => {
    const { g } = dice(12);
    let said = 0;
    const times = 4000;
    for (let i = 0; i < times; i++)
      if (shadow.gainOf(Array.from({ length: 12 }, () => Array.from({ length: 5 }, g)))!.low > 0) said++;
    expect(said / times).toBeGreaterThan(0.035);
    expect(said / times).toBeLessThan(0.065);
  });
});
