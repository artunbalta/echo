import { describe, expect, it } from 'vitest';
import { bitsLost, metrics, scored, spread, weekly, type Decision, type Scored } from '../src/index.ts';

const HOUR = 3_600_000,
  DAY = 24 * HOUR,
  START = Date.parse('2027-01-04T09:00:00Z');
let count = 0;
const decision = (o: Partial<Decision> = {}): Decision => ({
  id: `evt_${++count}`,
  ts: START,
  type: 'shell.test',
  y: 1,
  outcome: 'approved',
  p: 0.9,
  b: 0.8,
  sealedBy: 'server',
  f: {},
  ...o,
});
/** `per` questions in each of so many stretches of work, a day apart */
const work = (stretches: number, per: number, o: (i: number) => Partial<Decision> = () => ({})): Decision[] =>
  Array.from({ length: stretches * per }, (_, i) =>
    decision({ ts: START + Math.floor(i / per) * DAY + (i % per) * 60_000, ...o(i) }),
  );

describe('which guesses are counted', () => {
  const ds = [
    decision(),
    decision({ sealedBy: 'local' }),
    decision({ sealedBy: null }),
    decision({ y: null, outcome: 'interrupted' }),
    decision({ auto: true, sealedBy: 'local' }),
    decision({ p: null }),
  ];
  it('a figure we publish holds only what our server sealed, and the person’s own report what their computer sealed too', () => {
    expect(scored(ds)).toHaveLength(1);
    expect(scored(ds, true)).toHaveLength(2);
  });
  it('the report says how many were sealed where, and an automatic answer never counts as a guess that came true', () => {
    const r = weekly(ds, START - 1, START + DAY);
    expect(r).toMatchObject({ decisions: 4, sealed: 2, server: 1, local: 1, right: 2, saved: 1 });
    expect(r.rows).toEqual([{ type: 'shell.test', n: 4, approved: 4, scored: 2, right: 2, baseline: 2 }]);
  });
});

describe('the range a number could have had', () => {
  const xs = (stretches: number, per: number, right: (i: number) => boolean): Scored[] =>
    scored(work(stretches, per, (i) => ({ y: right(i) ? 1 : 0 })));
  it('is not given for a handful of guesses, nor for many that were asked in the same few hours', () => {
    expect(spread(xs(9, 1, () => true))).toBeNull();
    expect(spread(xs(2, 50, (i) => i % 5 > 0))).toBeNull();
    expect(metrics(xs(2, 50, (i) => i % 5 > 0)).ci).toBeNull();
    expect(spread(xs(5, 2, () => true))).not.toBeNull();
  });
  it('holds the number it belongs to, for every measure', () => {
    const some = xs(20, 4, (i) => i % 7 > 0),
      m = metrics(some),
      s = spread(some)!;
    for (const k of ['accuracy', 'logLoss', 'brier', 'lift'] as const) {
      expect(s[k][0], k).toBeLessThanOrEqual(m[k]);
      expect(s[k][1], k).toBeGreaterThanOrEqual(m[k]);
    }
    expect(m.ci).toEqual(s.lift);
    expect(spread(some)).toEqual(s); // the same guesses always give the same range
  });
  it('is wider when the misses came together, because they say less than misses spread out', () => {
    const wide = (s: { accuracy: [number, number] }) => s.accuracy[1] - s.accuracy[0];
    const apart = spread(xs(20, 5, (i) => i % 5 > 0))!,
      together = spread(xs(20, 5, (i) => i >= 20))!;
    expect(metrics(xs(20, 5, (i) => i % 5 > 0)).accuracy).toBeCloseTo(
      metrics(xs(20, 5, (i) => i >= 20)).accuracy,
      10,
    );
    expect(wide(together)).toBeGreaterThan(wide(apart) + 0.1);
  });
});

describe('the measures', () => {
  it('are the ones the report names', () => {
    const m = metrics([
      { y: 1, p: 0.8, b: 0.5, type: 'a', ts: 0 },
      { y: 0, p: 0.8, b: 0.5, type: 'a', ts: 0 },
    ]);
    expect(m.accuracy).toBe(0.5);
    expect(m.logLoss).toBeCloseTo((bitsLost(0.8, 1) + bitsLost(0.8, 0)) / 2, 12);
    expect(m.baselineLogLoss).toBeCloseTo(1, 12);
    expect(m.brier).toBeCloseTo((0.04 + 0.64) / 2, 12);
    expect(m.calibration).toBeCloseTo(0.3, 12);
    expect(bitsLost(0.5, 1)).toBe(1);
  });
});

describe('the week', () => {
  const week = (o: (i: number) => Partial<Decision> = () => ({})) => work(6, 5, o);
  it('measures each kind with ten guesses or more, and everything together', () => {
    const r = weekly(
      [
        ...week((i) => ({ y: i % 10 ? 1 : 0 })),
        ...Array.from({ length: 9 }, (_, i) => decision({ type: 'git.commit', ts: START + i * HOUR })),
      ],
      START - 1,
      START + 7 * DAY,
    );
    expect(r.kinds.map((k) => k.type)).toEqual(['shell.test']);
    expect(r.kinds[0]).toMatchObject({ n: 30, accuracy: 0.9 });
    expect(r.spread!.accuracy[0]).toBeLessThan(r.metrics.accuracy);
  });
  it('checks how sure it was on the guesses that were 85 to 97% sure, and on no others', () => {
    const r = weekly(
      week((i) => ({ p: i % 2 ? 0.9 : 0.99, y: i % 2 && i < 10 ? 0 : 1 })),
      START - 1,
      START + 7 * DAY,
    );
    expect(r.calibration!.n).toBe(15);
    expect(r.calibration!.said).toBeCloseTo(0.9, 10);
    expect(r.calibration!.did).toBeCloseTo(10 / 15, 10);
  });
  it('sets itself beside the language model only on the questions both had answered in time', () => {
    const r = weekly(
      week((i) => ({ lm: i < 10 ? (i < 5 ? 0.9 : 0.1) : null })),
      START - 1,
      START + 7 * DAY,
    );
    expect(r.llm).toEqual({ n: 10, right: 5, forenod: 10, situation: 10 });
    expect(weekly(week(), START - 1, START + 7 * DAY).llm).toBeNull();
  });
  it('compares itself with the week before, when there was enough of one', () => {
    const before = week((i) => ({ y: i % 2 ? 1 : 0 })).map((d) => ({ ...d, ts: d.ts - 7 * DAY }));
    const r = weekly([...before, ...week()], START - 1, START - 1 + 7 * DAY);
    expect(r.before).toEqual({ decisions: 30, n: 30, accuracy: 0.5 });
    expect(r.change).toBeCloseTo(0.5, 10);
    expect(weekly([...before.slice(0, 9), ...week()], START - 1, START - 1 + 7 * DAY)).toMatchObject({
      before: null,
      change: null,
    });
  });
  it('says how often the later questions of a run are refused, next to the first ones', () => {
    const r = weekly(
      week((i) => ({ f: { prompt_streak: i % 5 }, y: i % 5 === 4 ? 0 : 1 })).concat(
        week((i) => ({ f: { prompt_streak: 5 }, y: i % 2 ? 1 : 0 })),
      ),
      START - 1,
      START + 7 * DAY,
    );
    expect(r.fatigue!.early).toBe(0);
    expect(r.fatigue!.late).toBeGreaterThan(0.5);
  });
});
