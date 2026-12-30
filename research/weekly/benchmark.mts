/** Synthetic only. Run from apps/web with node --import tsx ../../research/weekly/benchmark.mts */
import assert from 'node:assert/strict';
import {
  compare,
  fitWeek,
  DAY,
  type Moment,
  type Context,
} from '../../apps/web/src/app/(village)/dashboard/personalWeek.ts';
import { mean, brier, type Guess, type Offer } from '../../apps/web/src/app/(village)/dashboard/weekScores.ts';
import { trial, interval } from './cohort.mts';

const make = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const logit = (z: number) => 1 / (1 + Math.exp(-z));
const bit = (v: boolean) => (v ? (1 as const) : (0 as const));
const labels = {
  state: 'reported',
  mature: true,
  changed: null,
  regret: null,
  displaced: null,
  revised: false,
  hours: 48,
} as const;
function prediction(personal: boolean) {
  const rng = make(851208);
  const groups: (Guess & { truth: number })[][] = [];
  let error = 0,
    swaps = 0;
  for (let i = 0; i < 120; i++) {
    const intercept = (rng() - 0.5) * 3.6,
      travel = -0.9 + (rng() - 0.5) * 1.6;
    const past: Moment[] = [],
      rows: (Guess & { truth: number })[] = [];
    for (let j = 0; j < 24; j++) {
      const at = Date.UTC(2024, 0, 1) + j * 7 * DAY;
      const need = 60 * Math.ceil(1 + 9 * rng()),
        free = Math.floor(need * (0.85 + 1.55 * rng()));
      const cost = Math.floor(30 + 150 * rng());
      const a: Context = { need, free: Math.max(free - cost, 10), span: 2880, travel: true, longest: 60 };
      const b: Context = { need, free, span: 2880, travel: false, longest: 180 };
      a.longest = Math.min(a.longest!, a.free);
      b.longest = Math.min(b.longest!, b.free);
      const pick = rng() < 0.5 ? 0 : 1;
      const truth = (x: Context) => {
        const capacity = 0.25 + 1.35 * Math.max(-2, Math.min(2, Math.log2((x.free + 30) / (x.need + 30))));
        return logit(capacity + (personal ? intercept + Number(x.travel) * travel - 0.35 * Number(x.need >= 420) : 0));
      };
      const f = fitWeek(past, at),
        pair = compare(f, [a, b]);
      assert.equal(pair.count, j);
      if (j === 15) {
        const reverse = compare(f, [b, a]);
        assert.ok(Math.abs(reverse.delta.mean + pair.delta.mean) < 1e-10);
        assert.deepEqual(compare(f, [a, a]).delta, { mean: 0, low: 0, high: 0 });
        swaps++;
      }
      error += Math.abs(pair.delta.mean - (truth(a) - truth(b)));
      const x = pick === 0 ? a : b,
        r = pair.paths[pick],
        p = truth(x);
      // A synthetic overconfident estimator. It is deliberately not a human.
      const self = Math.max(0.01, Math.min(0.99, 0.5 * (p + r.calendar) + 0.07 + (rng() - 0.5) * 0.4));
      const y = rng() < p;
      rows.push({
        id: i + '-' + j,
        day: 7 * j,
        ...labels,
        mode: 'forecast',
        y: bit(y),
        self,
        truth: p,
        model: r.p,
        adaptive: r.adaptive,
        rate: r.rate,
        base: r.base,
        calendar: r.calendar,
        historyDays: j,
      });
      past.push({ x, created: at, observed: at + 3 * DAY, finished: y });
    }
    groups.push(rows);
  }
  const stats = (first: number, last: number) => {
    const select = groups.map((g) => g.slice(first, last));
    const loss = (key: 'truth' | 'self' | 'model' | 'base' | 'calendar' | 'rate') =>
      mean(select.flat().map((r) => brier(r[key], r.y!)));
    const paired = (key: 'self' | 'base' | 'calendar') =>
      interval(select.map((g) => ({ n: 1, sum: mean(g.map((r) => brier(r[key], r.y!) - brier(r.model, r.y!)))! })));
    return {
      n: select.flat().length,
      model: loss('model'),
      timeOnly: loss('calendar'),
      history: loss('rate'),
      simple: loss('base'),
      syntheticSelf: loss('self'),
      oracle: loss('truth'),
      vsSimple95: paired('base'),
      vsTime95: paired('calendar'),
      vsSyntheticSelf95: paired('self'),
    };
  };
  return {
    all: stats(0, 24),
    first8: stats(0, 8),
    last8: stats(16, 24),
    counterfactualMAE: error / (120 * 24),
    symmetryChecks: swaps,
  };
}

function demo(effect: number, missing: boolean) {
  const rng = make(290312);
  const groups: Offer[][] = [];
  for (let i = 0; i < 320; i++) {
    const p = 0.25 + 0.5 * rng();
    const rows: Offer[] = [];
    for (let j = 0; j < 16; j++) {
      const arm = bit(rng() < 0.5),
        y = bit(rng() < p + effect * arm);
      const seen = rng() < 0.85,
        used = seen && rng() < (y ? 0.8 : 0.2);
      const lost = missing && rng() < (arm === 1 && y === 0 ? 0.6 : 0.08);
      rows.push({
        id: i + '-' + j,
        day: j * 7,
        ...labels,
        mode: 'offer',
        y: lost ? null : y,
        state: lost ? 'missing' : 'reported',
        arm,
        probability: 0.5,
        shown: seen,
        used,
      });
    }
    groups.push(rows);
  }
  const r = trial(groups);
  const acceptance = (used: boolean) =>
    mean(
      groups
        .flat()
        .filter((x) => x.used === used && x.y !== null)
        .map((x) => x.y!),
    )!;
  return {
    effect,
    missing,
    events: r.assignments,
    assigned: [r.standard.assigned, r.personal.assigned],
    unanswered: r.personal.missing + r.standard.missing,
    naiveByAcceptance: acceptance(true) - acceptance(false),
    rawAmongResponders: r.responderDifference,
    estimate: r.adjustedITT,
    extremes: r.missingScoreRange,
    cluster95Envelope: r.cluster95Envelope,
  };
}

// Fixed number of independent simulated participants, repeated randomized
// opportunities within participant. Approximate cluster t test, 1.96 cutoff.
function operating(people: number, effect: number) {
  const rng = make(23000 + people);
  let rejects = 0,
    meanEstimate = 0,
    coverage = 0;
  const runs = 1000;
  for (let run = 0; run < runs; run++) {
    let s = 0,
      sq = 0;
    for (let i = 0; i < people; i++) {
      let v = 0;
      const p = 0.25 + 0.5 * rng();
      for (let j = 0; j < 12; j++) {
        const a = bit(rng() < 0.5),
          y = bit(rng() < p + a * effect);
        v += (2 * a - 1) * (2 * y - 1);
      }
      s += v / 12;
      sq += (v / 12) ** 2;
    }
    const avg = s / people,
      rad = 1.96 * Math.sqrt((sq / people - avg * avg) / (people - 1));
    meanEstimate += avg;
    if (Math.abs(avg) > rad) rejects++;
    if (Math.abs(avg - effect) <= rad) coverage++;
  }
  return {
    people,
    opportunities: 12,
    runs,
    effect,
    meanEstimate: meanEstimate / runs,
    rejectZero: rejects / runs,
    coverage: coverage / runs,
  };
}
const out = {
  source: 'Synthetic only. No user observations.',
  personal: prediction(true),
  timeOnlyTruth: prediction(false),
  randomized: [demo(0, false), demo(0.05, false), demo(-0.05, false), demo(0, true)],
  operating: [60, 150, 260, 350].flatMap((n) => [operating(n, 0), operating(n, 0.05)]),
};
console.log(JSON.stringify(out, (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v), 2));
