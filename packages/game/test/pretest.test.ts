import { createHash } from 'node:crypto';
import { ASKED, REVIEW_KINDS, forkOf } from '@forenod/taxonomy/reviews.ts';
import { describe, expect, it } from 'vitest';
import {
  LEAST,
  TOGETHER,
  askItem,
  askOf,
  askWay,
  choicesOf,
  estimateFor,
  pretest,
  through,
  together,
  type TestRow,
} from '../src/index.ts';
import { chances } from '../src/space.ts';

// Everybody here is invented: how far they lean, and to which side, is known, so what the test says of them can be checked.

const KINDS = Object.keys(ASKED) as (keyof typeof ASKED)[];
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
/** Somebody who asks for things as often as people in general do, except where they lean. */
function reviewer(lean: Partial<Record<keyof typeof ASKED, number>>, n: number, seed = 1): TestRow[] {
  const r = dice(seed);
  const w = KINDS.map((k) => ASKED[k]! * Math.exp(lean[k] ?? 0)),
    all = w.reduce((a, b) => a + b, 0);
  const rows: TestRow[] = [];
  for (let i = 0, change = 0, left = 0; i < n; i++) {
    if (!left) {
      change++;
      left = 1 + Math.floor(r() * 4);
    }
    left--;
    let u = r() * all,
      k = 0;
    while ((u -= w[k]!) > 0 && k < KINDS.length - 1) k++;
    const id = `${seed}.${i}`;
    rows.push({
      id,
      key: createHash('sha256').update(id).digest('hex').slice(0, 24),
      kind: KINDS[k]!,
      way: r() < forkOf(KINDS[k]!)!.often ? 'a' : 'b',
      at: new Date(Date.UTC(2026, 0, 5 + change) + i * 1000).toISOString(),
      change: `acme/shop#${change}`,
    });
  }
  return rows;
}

describe('the free test on somebody’s own past', () => {
  it('finds a leaning that was put there, and says how sure it is of it', () => {
    for (const seed of [1, 2, 3]) {
      const r = pretest(reviewer({ tests: 1.5, edges: -0.5 }, 220, seed));
      expect(r.say).toBe('better');
      expect(r.lead!.ci[0]).toBeGreaterThan(0);
      expect(r.right!.echo).toBeGreaterThan(r.right!.people);
      expect(r.guesses + r.first).toBe(r.asks);
    }
  }, 20_000);
  it('never says so of somebody who asks for what everybody asks for', () => {
    const said = Array.from({ length: 5 }, (_, i) => pretest(reviewer({}, 130, 100 + i)).say);
    expect(said).not.toContain('better');
  }, 20_000);
  it('is split by time: nothing later changes what was guessed before it', () => {
    const all = reviewer({ simple: 1, size: 1.5 }, 130, 7);
    const last = new Set(all.slice(-30).map((r) => r.change));
    const half = through(all.filter((r) => !last.has(r.change)));
    const whole = through(all);
    expect(half.echo.length).toBeGreaterThan(5);
    for (const k of ['echo', 'usual', 'people'] as const)
      expect(whole[k].slice(0, half[k].length)).toEqual(half[k]);
    // nor does the order the remarks were handed over in
    expect(through([...all].reverse())).toEqual(whole);
  });
  it('gives nothing away about a change: what was said on it first is not learnt from before the rest of it is guessed', () => {
    const all = reviewer({}, 90, 5);
    const at = (s: number) => new Date(Date.UTC(2027, 0, 1, 0, 0, s)).toISOString();
    const on = (kinds: string[]): TestRow[] =>
      kinds.map((kind, i) => ({
        id: `z${i}`,
        key: `${i}`.repeat(24),
        kind,
        way: 'a',
        at: at(i),
        change: 'acme/shop#last',
      }));
    // the last word on the change is the same; what came before it on that change is not
    const one = through([...all, ...on(['tests', 'tests', 'tests', 'names'])]).echo.at(-1)!;
    const two = through([...all, ...on(['names', 'names', 'names', 'names'])]).echo.at(-1)!;
    expect(one.at(-1)).toBe(two.at(-1));
  });
  it('has no score for a handful, and says how many are missing', () => {
    const r = pretest(reviewer({ tests: 2 }, 50));
    expect(r).toMatchObject({ say: 'few', right: null, lead: null, over: null });
    expect(r.first + r.guesses + r.need!).toBe(LEAST.first + LEAST.guesses);
    expect(pretest([])).toMatchObject({ asks: 0, say: 'few', need: LEAST.first + LEAST.guesses, from: null });
    // many of them, and all on a few changes: they rise and fall together, and the score would be of those few
    const few = reviewer({ tests: 2 }, 160).map((x, i) => ({
      ...x,
      change: `acme/shop#${Math.floor(i / 30)}`,
    }));
    expect(pretest(few).say).toBe('few');
  });
  it('holds a change that was held or let in for nothing: nobody has counted how people do', () => {
    const all = reviewer({ tests: 1 }, 130, 3);
    const held: TestRow[] = all.slice(0, 60).map((x) => ({ ...x, id: `v${x.id}`, kind: 'verdict' }));
    expect(pretest([...all, ...held]).asks).toBe(pretest(all).asks);
  });
});

describe('several people together', () => {
  const part = (guesses: number, echo: number, usual = 0.6, people = 0.55) => ({
    guesses,
    echo: guesses * echo,
    usual: guesses * usual,
    people: guesses * people,
  });
  it('has no total of fewer than three', () => {
    expect(TOGETHER).toBe(3);
    for (const parts of [[], [part(100, 0.7)], [part(100, 0.7), part(50, 0.6)]])
      expect(together(parts)).toMatchObject({ right: null, lead: null, over: null, say: 'few' });
  });
  it('counts each person the same, however much they have reviewed', () => {
    const r = together([part(1000, 0.9), part(50, 0.6), part(50, 0.6)]);
    expect(r.right!.echo).toBeCloseTo(0.7, 10);
    expect(r.lead!.by).toBeCloseTo(0.15, 10);
    expect(r.guesses).toBe(1100);
  });
  it('is only better when it is so over people, and not for one of them', () => {
    expect(together([part(400, 0.95), part(80, 0.55), part(80, 0.54)]).say).toBe('luck');
    expect(together([0.66, 0.68, 0.7, 0.65, 0.69].map((e) => part(120, e))).say).toBe('better');
    expect(together([0.4, 0.42, 0.41, 0.39].map((e) => part(120, e))).say).toBe('worse');
  });
  it('says how many people a lead of ten points would take to see, while it could not be seen', () => {
    const r = together([part(80, 0.9), part(80, 0.5), part(80, 0.6), part(80, 0.45)]);
    expect(r.say).toBe('luck');
    expect(r.need!).toBeGreaterThan(4);
    expect(together([0.56, 0.55, 0.54, 0.555].map((e) => part(80, e)))).toMatchObject({
      say: 'luck',
      need: null,
    });
  });
});

describe('what a remark says', () => {
  it('is one question for two kinds, whichever of them was asked for', () => {
    expect(askItem('tests', 'names')).toBe(askItem('names', 'tests'));
    expect(askItem('tests', 'tests')).toBeNull();
    expect(askItem('tests', 'verdict')).toBeTruthy();
    for (const [a, b] of [
      ['tests', 'names'],
      ['edges', 'exact'],
    ] as const) {
      const id = askItem(a, b)!.id;
      expect(askOf(id, askWay(a, b))).toBe(a);
      expect(askOf(id, askWay(b, a))).toBe(b);
    }
    expect(askOf('lrn_1', 'a')).toBeUndefined();
  });
  it('starts out by Bayes’ rule: of two kinds the commoner is a little more likely, since the other is never the same as theirs', () => {
    // counted out by hand over every pair of somebody who asks as people in general do
    for (const [a, b] of [
      ['edges', 'tests'],
      ['simple', 'secure'],
    ] as const) {
      const p = ASKED[a]!,
        q = ASKED[b]!,
        all = KINDS.reduce((s, k) => s + ASKED[k]!, 0);
      const first = p * (q / (all - p)),
        second = q * (p / (all - q));
      const e = askItem(a, b)!.expected!;
      expect(e[askWay(a, b)]! / e[askWay(b, a)]!).toBeCloseTo(first / second, 1);
    }
  });
  it('teaches a point what somebody asks for more than others do', () => {
    const { choices, read } = choicesOf(reviewer({ tests: 1.6 }, 200, 11));
    const { point } = estimateFor(choices.sort((a, b) => a.ts - b.ts));
    const p = (a: string, b: string) => chances(point, askItem(a, b)!)[askWay(a, b) === 'a' ? 0 : 1]!;
    expect(p('tests', 'simple')).toBeGreaterThan(0.6);
    expect(p('tests', 'explain')).toBeGreaterThan(0.6);
    expect(read).toBeLessThanOrEqual(200);
    expect(choices.every((c) => c.weight === 0.5)).toBe(true);
  });
  it('knows nothing of a kind that is gone from the rules', () => {
    expect(choicesOf([{ id: 'x', key: 'ab', kind: 'gone', way: 'a', at: '2026-01-01T00:00:00Z' }])).toEqual({
      choices: [],
      read: 0,
    });
    expect(KINDS.every((k) => REVIEW_KINDS.includes(k))).toBe(true);
  });
});
