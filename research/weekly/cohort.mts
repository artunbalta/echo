/** Offline only. No identifiers or row-level records in the result. */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MIN_HISTORY, VERSION } from '../../apps/web/src/app/(village)/dashboard/personalWeek.ts';
import { PROTOCOL } from '../../apps/web/src/app/(village)/dashboard/weekStudy.ts';
import {
  armStats,
  bounds,
  brier,
  mean,
  methods,
  scoreboard,
  progress,
  type File,
  type Guess,
  type Offer,
} from '../../apps/web/src/app/(village)/dashboard/weekScores.ts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const prob = (x: unknown) => typeof x === 'number' && x >= 0 && x <= 1;
function requireValid(x: unknown, why: string): asserts x {
  if (!x) throw Error(why);
}
function only(x: object, names: string) {
  const keys = names.split(' ');
  return Object.keys(x).every((k) => keys.includes(k)) && keys.every((k) => Object.hasOwn(x, k));
}
export function validate(input: unknown[]): File[] {
  const people = new Set(),
    records = new Set();
  for (const item of input) {
    const f = item as File;
    requireValid(
      f &&
        only(f, 'protocol version participant mode rows') &&
        f.protocol === PROTOCOL &&
        f.version === VERSION &&
        ['forecast', 'offer', 'both'].includes(f.mode) &&
        uuid.test(f.participant) &&
        Array.isArray(f.rows),
      'Invalid file, version or participant',
    );
    requireValid(!people.has(f.participant), 'Multiple files for one participant. Supply one final export only.');
    people.add(f.participant);
    const days = new Set<number>();
    for (const r of f.rows) {
      requireValid(
        r &&
          (r.mode === f.mode || f.mode === 'both') &&
          (r.mode === 'forecast' || r.mode === 'offer') &&
          only(
            r,
            'mode id day hours revised y state mature changed regret displaced ' +
              (f.mode === 'both' ? 'useful ' : '') +
              (r.mode === 'offer' ? 'arm probability shown used' : 'self model adaptive calendar base rate historyDays'),
          ),
        'Unexpected or missing fields',
      );
      requireValid(uuid.test(r.id) && !records.has(r.id), 'Invalid or duplicate observation');
      records.add(r.id);
      requireValid(
        Number.isInteger(r.day) &&
          r.day >= 0 &&
          Number.isInteger(r.hours) &&
          r.hours >= 1 &&
          r.hours <= 168 &&
          typeof r.mature === 'boolean' &&
          typeof r.revised === 'boolean',
        'Invalid study time',
      );
      requireValid(
        [0, 1, null].includes(r.y) &&
          r.state === (r.y === null ? (r.mature ? 'missing' : 'waiting') : 'reported') &&
          [r.changed, r.regret, r.displaced, ...(f.mode === 'both' ? [r.useful] : [])].every(
            (x) => x === null || (r.y !== null && typeof x === 'boolean'),
          ),
        'Invalid outcome',
      );
      if (r.mode === 'forecast') {
        requireValid(
          methods.every((m) => prob(r[m])) && Number.isInteger(r.historyDays) && r.historyDays >= 0,
          'Invalid probabilities',
        );
      } else {
        requireValid(
          (r.arm === 0 || r.arm === 1) &&
            r.probability === 0.5 &&
            typeof r.shown === 'boolean' &&
            typeof r.used === 'boolean' &&
            (!r.used || r.shown),
          'Invalid assignment',
        );
        requireValid(!days.has(r.day), 'Duplicate randomization day. Check parallel sessions.');
        days.add(r.day);
      }
    }
  }
  return (input as File[]).slice().sort((a, b) => a.participant.localeCompare(b.participant));
}

// Resample participants, never separate the rows of one person. A cluster
// holds a numerator and denominator for the target weighted mean.
type Cluster = { sum: number; n: number };
export function interval(groups: Cluster[], seed = 74567) {
  const k = groups.length;
  if (k < 30) return null;
  const sims: number[] = [];
  for (let i = 0; i < 2000; i++) {
    let sum = 0,
      n = 0;
    for (let j = 0; j < k; j++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const g = groups[Math.floor((seed / 4294967296) * k)];
      sum += g.sum;
      n += g.n;
    }
    if (n > 0) sims.push(sum / n);
  }
  sims.sort((a, b) => a - b);
  return [sims[49], sims[1949]];
}
const avg = (gs: Cluster[]) => (gs.length ? gs.reduce((s, g) => s + g.sum, 0) / gs.reduce((s, g) => s + g.n, 0) : null);
function predictive(groups: Guess[][]) {
  const rows = groups.flat(),
    obs = groups.map((g) => g.filter((r) => r.y !== null)).filter((g) => g.length);
  const stats = scoreboard(rows);
  function contrast(key: 'self' | 'base' | 'calendar' | 'rate' | 'adaptive') {
    const difference = (r: Guess, y: number) => brier(r[key], y) - brier(r.model, y);
    const paired = obs.map((g) => ({ sum: mean(g.map((r) => difference(r, r.y!)))!, n: 1 }));
    const extreme = (fn: typeof Math.min) =>
      mean(
        groups.map((g) => mean(g.map((r) => (r.y === null ? fn(difference(r, 0), difference(r, 1)) : difference(r, r.y))))!),
      );
    return { gain: avg(paired), cluster95: interval(paired), includingMissing: [extreme(Math.min), extreme(Math.max)] };
  }
  return {
    participants: groups.length,
    withAnyAnswer: obs.length,
    paired: stats.paired,
    unknown: stats.missing,
    equalPersonBrier: Object.fromEntries(
      methods.map((k) => [k, mean(obs.map((g) => mean(g.map((r) => brier(r[k], r.y!)))!))]),
    ),
    vsSelf: contrast('self'),
    vsAdaptive: contrast('adaptive'),
    vsSimple: contrast('base'),
    vsCalendar: contrast('calendar'),
    vsHistory: contrast('rate'),
    pooledModelCalibration: stats.bands.filter((b) => b.n > 0),
  };
}

// For fair coins and binary outcomes the centred inverse propensity score
// 2*(2A-1)*(Y-.5) has expectation E[Y(1)-Y(0)] given pre-assignment history.
// Target = mean per eligible assignment, participant cluster uncertainty.
// A missing label's score can be either -1 or +1. Never impute it as failure.
export function trial(groups: Offer[][]) {
  const rows = groups.flat();
  const a = armStats(rows, 0),
    b = armStats(rows, 1);
  const rates = (key: 'used' | 'changed' | 'regret' | 'displaced') =>
    [0, 1].map((arm) => {
      const answers = rows.filter((r) => r.arm === arm && r[key] !== null);
      return { n: answers.length, rate: mean(answers.map((r) => Number(r[key]))) };
    });
  const estimate = (missing: -1 | 1) =>
    groups.map((g) => ({
      n: g.length,
      sum: g.reduce((s, r) => s + (r.y === null ? missing : 2 * (2 * r.arm - 1) * (r.y - 0.5)), 0),
    }));
  const low = estimate(-1),
    high = estimate(1);
  const l = interval(low),
    h = interval(high);
  const complete = rows.length > 0 && rows.every((r) => r.y !== null);
  const identified = !!(a.assigned && b.assigned);
  return {
    participants: groups.length,
    assignments: rows.length,
    standard: a,
    personal: b,
    adjustedITT: complete && identified ? avg(low) : null,
    missingScoreRange: identified ? [avg(low), avg(high)] : null,
    cluster95Envelope: identified && l && h ? [l[0], h[1]] : null,
    responderDifference: a.observed !== null && b.observed !== null ? b.observed - a.observed : null,
    rawRateRange: bounds(rows) ?? null,
    secondary: { added: rates('used'), changed: rates('changed'), regret: rates('regret'), displaced: rates('displaced') },
  };
}
function cut<T>(groups: T[][], keep: (x: T) => boolean) {
  return groups.map((g) => g.filter(keep)).filter((g) => g.length);
}
function longitudinal(groups: Guess[][]) {
  const comparisons = groups.map(progress);
  const metric = (name: 'vsSelf' | 'vsTime' | 'helpful') => {
    const pairs = comparisons.flatMap((c) => (c[name] === null ? [] : [{ sum: c[name], n: 1 }]));
    return {
      included: pairs.length,
      excluded: comparisons.length - pairs.length,
      meanChange: avg(pairs),
      cluster95: interval(pairs),
    };
  };
  const counts = (phase: 'early' | 'late') =>
    comparisons.reduce(
      (total, c) => ({
        plans: total.plans + c[phase].plans,
        paired: total.paired + c[phase].paired,
        rated: total.rated + c[phase].rated,
      }),
      { plans: 0, paired: 0, rated: 0 },
    );
  return {
    early: counts('early'),
    late: counts('late'),
    vsSelf: metric('vsSelf'),
    vsTime: metric('vsTime'),
    helpful: metric('helpful'),
  };
}
export function analyse(input: unknown[]) {
  const data = validate(input);
  const groups = data.map((f) => f.rows);
  const pred = groups.map((g) => g.filter((r): r is Guess => r.mode === 'forecast' && r.mature)).filter((g) => g.length);
  const offers = groups.map((g) => g.filter((r): r is Offer => r.mode === 'offer' && r.mature)).filter((g) => g.length);
  return {
    protocol: PROTOCOL,
    version: VERSION,
    files: data.length,
    noPlans: groups.filter((g) => g.length === 0).length,
    notMature: groups.flat().filter((r) => !r.mature).length,
    prediction: predictive(pred),
    historyGrowth: longitudinal(pred),
    afterFiveDays: predictive(cut(pred, (r) => r.historyDays >= MIN_HISTORY)),
    offers: trial(offers),
    firstWeek: trial(cut(offers, (r) => r.day < 7)),
    later: trial(cut(offers, (r) => r.day >= 7)),
    caveat:
      'Pilot only. Positive Brier gain favours Forenod. Secondary rates are [standard, personal]. An absent ITT estimate is not a zero effect.',
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error('Supply consented JSON exports, one file per participant.');
  const rows = process.argv.slice(2).map((path) => JSON.parse(readFileSync(path, 'utf8')));
  console.log(JSON.stringify(analyse(rows), null, 2));
}
