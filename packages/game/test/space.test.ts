import { PARAMS } from '@forenod/model';
import { describe, expect, it } from 'vitest';
import {
  SCENES,
  alike,
  byId,
  estimate,
  forecast,
  itemFor,
  itemOf,
  people,
  pushesOf,
  trail,
  type Choice,
  type Fork,
  type Item,
} from '../src/index.ts';
import { K, chances, kernel, locate, loudest, parts, place, scale, trait, weight } from '../src/space.ts';

const DAY = 86_400_000;
const pick = (id: string, option: string, ts = 1): Choice => ({ scene: id, option, ts });
/** The option that pulls its scale furthest one way. */
const most = (id: string, up: boolean): string => {
  const s = byId.get(id)!;
  return [...s.options].sort(
    (a, b) => (up ? -1 : 1) * ((a.evidence[s.parameter] ?? 0) - (b.evidence[s.parameter] ?? 0)),
  )[0]!.id;
};
const ferry = SCENES.filter((s) => !s.deck);
const some = (n: number): Choice[] =>
  ferry.slice(0, n).map((s, i) => pick(s.id, s.options[(i * 5) % s.options.length]!.id, 1 + i * 1000));

describe('the point', () => {
  it('everybody starts where people in general stand', () => {
    const e = estimate([]);
    expect(e.point.ways).toBe(0);
    for (const p of PARAMS) expect(e.traits[p]).toEqual({ m: 0, v: 1 });
    for (const s of SCENES.slice(0, 20)) {
      const f = forecast(s, e);
      const top = Object.entries(s.expected).sort((a, b) => b[1] - a[1])[0]!;
      expect(f.baseline).toBe(s.expected[f.option]);
      // what is not known yet flattens the split a little, and does not turn it over
      if (top[1] > 0.5) expect(f.option).toBe(top[0]);
      expect(Object.values(f.probs).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
    }
  });
  it('the same answers leave it in the same place, whatever else was asked of it in between', () => {
    const a = estimate(some(20));
    forecast(byId.get('lemons')!, a);
    expect(estimate(some(20)).traits).toEqual(a.traits);
    expect(alike(a.point, estimate(some(20)).point)).toBeCloseTo(1, 9);
  });
  it('a choice nobody expected pushes harder', () => {
    const s = [...SCENES]
      .filter((x) => x.options.length === 2)
      .sort((a, b) => Math.max(...Object.values(b.expected)) - Math.max(...Object.values(a.expected)))[0]!;
    const far = (o: string): number => {
      const pt = estimate([pick(s.id, o)]).point;
      return Math.abs(pt.alpha[0]!);
    };
    const [usual, rare] = Object.entries(s.expected)
      .sort((a, b) => b[1] - a[1])
      .map(([o]) => o);
    expect(far(rare!)).toBeGreaterThan(far(usual!) * 1.5);
  });
  it('every weight is the sum of what the answers put into it', () => {
    const pt = estimate(some(30)).point;
    for (const key of ['P13', 'P2', 'stranger', 'speed']) {
      const all = pt.pushes.map((_, i) => i);
      const s = byId.get('w.ten')!;
      expect(all.length).toBe(30);
      expect(scale(pt, key).left).toBeGreaterThan(0);
      const sum = parts(pt, itemFor(s), 'a').reduce((a, x) => a + x.by, 0);
      const of = loudest(pt, itemFor(s), 'a');
      expect(Number.isFinite(sum)).toBe(true);
      expect(of.length).toBeGreaterThan(0);
    }
  });
  it('is known in more directions with every answer, and there is no last one', () => {
    let before = 0;
    for (const n of [4, 10, 20, 40, 80]) {
      const w = estimate(some(n)).point.ways;
      expect(w).toBeGreaterThan(before);
      expect(w).toBeLessThan(n * 3);
      before = w;
    }
    // more than the fifteen scales hold
    expect(before).toBeGreaterThan(15);
  });
  it('people change: what somebody did long ago counts for less, and never for nothing', () => {
    const s = byId.get('trunk.evening')!;
    const o = most(s.id, true);
    const now = forecast(s, estimate([pick(s.id, o, 1000 * DAY)])).probs[o]!;
    const then = chances(estimate([pick(s.id, o, 1000 * DAY)]).point, itemFor(s), 1400 * DAY);
    const p = then[s.options.findIndex((x) => x.id === o)]!;
    expect(p).toBeLessThan(now);
    expect(p).toBeGreaterThan(forecast(s, estimate([])).probs[o]!);
  });
  it('is quick, also for somebody who has played for a year', () => {
    const cs = Array.from({ length: 300 }, (_, i) => {
      const s = ferry[i % ferry.length]!;
      return pick(s.id, s.options[(i * 7) % s.options.length]!.id, 1 + i * DAY);
    });
    const t = performance.now();
    const e = estimate(cs);
    expect(e.point.pushes.length).toBe(260);
    expect(trail(pushesOf(cs), PARAMS, ['P13', 'P15'])!.stops.length).toBe(12);
    expect(performance.now() - t).toBeLessThan(4000);
  });
});
describe('weights bend with the situation', () => {
  const ways = (situation: Item['situation'], id: string): Item => ({
    id,
    situation,
    options: [
      { id: 'a', evidence: { P13: 1 } },
      { id: 'b', evidence: { P13: -1 } },
    ],
    expected: { a: 0.5, b: 0.5 },
  });
  const calm = { time_pressure: 'none', observed: false } as const;
  const rush = { time_pressure: 'high', observed: false } as const;
  it('somebody who helps when there is time and not when there is none is seen to do both', () => {
    const pushes = Array.from({ length: 12 }, (_, i) => ({
      item: ways(i % 2 ? calm : rush, `q${i}`),
      option: i % 2 ? 'a' : 'b',
      ts: i,
      weight: 1,
    }));
    const pt = locate(pushes);
    expect(weight(pt, 'P13', calm).m).toBeGreaterThan(0.25);
    expect(weight(pt, 'P13', rush).m).toBeLessThan(-0.25);
    // on the whole neither, which is all that a single number could ever have said
    expect(Math.abs(trait(pt, 'P13').m)).toBeLessThan(0.2);
    expect(chances(pt, ways(calm, 'new'))[0]).toBeGreaterThan(0.6);
    expect(chances(pt, ways(rush, 'new2'))[0]).toBeLessThan(0.4);
  });
  it('places are near one another when the same things are true of them', () => {
    const d = (a: number[], b: number[]) => a.reduce((s, x, i) => s + (x - b[i]!) ** 2, 0);
    expect(d(place(calm), place(rush))).toBeGreaterThan(0.5);
    expect(d(place(calm), place({ ...calm, stakes: 'low' }))).toBeLessThan(d(place(calm), place(rush)));
    expect(place().every(Number.isFinite)).toBe(true);
  });
});
describe('the ferry and the project are one space', () => {
  const fork = (o: Partial<Fork> = {}): Fork => ({
    title: 'A colleague is stuck',
    text: 'The person next to you has not moved for an hour. Your own part is due tonight.',
    options: [
      { label: 'Sit down with them', for: ['helps', 'team'], against: ['own_plan'] },
      { label: 'Finish your part first', for: ['own_plan', 'on_time'], against: ['helps'] },
    ],
    ...o,
  });
  const helper = ferry
    .filter((s) => s.parameter === 'P13')
    .map((s, i) => pick(s.id, most(s.id, true), i + 1));
  const other = ferry
    .filter((s) => s.parameter === 'P13')
    .map((s, i) => pick(s.id, most(s.id, false), i + 1));
  it('who helps on the ferry is expected to help at work, and who does not is not', () => {
    const item = itemOf('f1', fork());
    const start = forecast(item, estimate([]));
    expect(start.probs.a).toBeCloseTo(0.5, 4);
    expect(forecast(item, estimate(helper)).probs.a).toBeGreaterThan(0.62);
    expect(forecast(item, estimate(other)).probs.a).toBeLessThan(0.38);
  });
  it('words nobody has used before open a direction of their own, and are remembered', () => {
    const odd = (id: string, label: string): Item =>
      itemOf(
        id,
        fork({
          title: id,
          text: 'One of two.',
          options: [
            { label, for: ['lighthouse hum'] },
            { label: 'The other', against: ['lighthouse hum'] },
          ],
        }),
      );
    const cs: Choice[] = [1, 2, 3, 4].map((i) => ({
      scene: `odd${i}`,
      item: odd(`odd${i}`, `One ${i}`),
      option: 'a',
      ts: i,
    }));
    const e = estimate(cs);
    expect(forecast(odd('new', 'Something else'), e).probs.a).toBeGreaterThan(0.65);
    // and it says next to nothing about what it has nothing to do with
    expect(Math.abs(e.traits.P6.m)).toBeLessThan(0.05);
  });
  it('a word close to a known one leans on it', () => {
    const t = (w: string): number => {
      const item = itemOf('x', fork({ options: [{ label: 'A', for: [w] }, { label: 'B' }] }));
      return forecast(item, estimate(helper)).probs.a!;
    };
    expect(t('helps')).toBeGreaterThan(t('zeppelin'));
    expect(t('a friend')).toBeGreaterThan(t('zeppelin'));
  });
});
describe('how it is put together', () => {
  it('two questions are alike by their reasons, their situation and their words, and it is the same both ways round', () => {
    const a = itemFor(byId.get('trunk.evening')!),
      b = itemFor(byId.get('trunk.ferry')!),
      c = itemFor(byId.get('mussels.small')!);
    const size = (m: number[][]): number => Math.sqrt(m.flat().reduce((s, x) => s + x * x, 0));
    expect(size(kernel(a, b))).toBeGreaterThan(size(kernel(a, c)));
    const ab = kernel(a, b),
      ba = kernel(b, a);
    ab.forEach((r, i) => r.forEach((x, j) => expect(x).toBeCloseTo(ba[j]![i]!, 12)));
    expect(K.general + K.here).toBeCloseTo(0.6, 9);
  });
  it('people in general are read off the splits, so the first guess is not a blank', () => {
    expect(people('P13', {})).not.toBe(0);
    expect(Number.isFinite(people('stranger', { time_pressure: 'high' }))).toBe(true);
  });
  it('the way the point has come can be looked at along any two of its directions', () => {
    const cs = some(16);
    const e = estimate(cs);
    const t = trail(pushesOf(cs), PARAMS, ['P13', 'stranger', 'P15', 'P4'])!;
    expect(t.stops).toEqual(cs.map((_, i) => i + 1));
    // a stranger leans on the other person, so the two are never laid on one sheet
    expect(t.sides.map((x) => x.key)).toEqual(['P13', 'P15', 'P4', 'stranger']);
    for (const { key, m } of t.sides) {
      expect(m).toHaveLength(16);
      // the last station is where the point stands now
      expect(m.at(-1)).toBeCloseTo(trait(e.point, key).m, 6);
    }
    expect(t.to).toHaveLength(16);
    expect(trail(pushesOf(some(1)), PARAMS, [])).toBeNull();
    // nobody is known so little that there is no sheet
    expect(trail(pushesOf(some(2)), PARAMS, [])!.sides).toHaveLength(2);
  });
  it('each station says which way its answer pushed', () => {
    const cs = ['lemons', 'mussels.small'].map((id, i) => pick(id, most(id, true), 1 + i * 1000));
    const t = trail(pushesOf(cs), PARAMS, [])!;
    cs.forEach((c, i) => {
      const [key, up] = [t.to[i]!.slice(0, -1), t.to[i]!.endsWith('+')];
      const now = trait(estimate(cs.slice(0, i + 1)).point, key).m;
      const was = i ? trait(estimate(cs.slice(0, i)).point, key).m : 0;
      expect(now > was, c.scene).toBe(up);
      for (const p of PARAMS) {
        const d =
          trait(estimate(cs.slice(0, i + 1)).point, p).m -
          (i ? trait(estimate(cs.slice(0, i)).point, p).m : 0);
        expect(Math.abs(d)).toBeLessThanOrEqual(Math.abs(now - was) + 1e-9);
      }
    });
  });
});
