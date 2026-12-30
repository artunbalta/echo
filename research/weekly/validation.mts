import {
  compare,
  fitWeek,
  DAY,
  type Moment,
  type Context,
} from '../../apps/web/src/app/(village)/dashboard/personalWeek.ts';
import { brier, mean } from '../../apps/web/src/app/(village)/dashboard/weekScores.ts';
import { interval } from './cohort.mts';

function experiment(seed: number, regime: 'personal' | 'time' | 'reversal') {
  let s = seed;
  const u = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) + 0.5) / 4294967296;
  };
  const groups = Array.from({ length: 160 }, () => {
    const past: Moment[] = [],
      trait = (u() - 0.5) * 3.8,
      travel = (u() - 0.65) * 3;
    return Array.from({ length: 32 }, (_, j) => {
      const at = Date.UTC(2020, 0, 1) + 7 * j * DAY;
      const need = 30 * (3 + Math.floor(17 * u())),
        free = Math.round((0.45 + 1.7 * u()) * need);
      const a: Context = { need, free, travel: u() < 0.35, span: 4320, longest: Math.min(free, 60 + 120 * u()) };
      const b = { ...a, travel: !a.travel };
      const ratio = Math.max(-2, Math.min(2, Math.log2((free + 30) / (need + 30))));
      const bias = regime === 'time' ? 0 : (trait + Number(a.travel) * travel) * (regime === 'reversal' && j >= 16 ? -1 : 1);
      const prob = 1 / (1 + Math.exp(-(0.25 + 1.35 * ratio + bias)));
      const fitted = fitWeek(past, at);
      const r = compare(fitted, [a, b]).paths[0];
      const y = Number(u() < prob);
      past.push({
        created: at,
        observed: at + 4 * DAY,
        finished: !!y,
        x: a,
        expert: { p: r.p, calendar: r.calendar, adaptive: r.adaptive },
      });
      return {
        week: j,
        weight: fitted.personalWeight,
        model: brier(r.p, y),
        time: brier(r.calendar, y),
        mix: brier(r.adaptive, y),
      };
    });
  });
  const score = (first: number) => {
    const part = groups.map((g) => g.slice(first)),
      rows = part.flat();
    const contrast = (key: 'model' | 'time') =>
      interval(part.map((g) => ({ sum: mean(g.map((x) => x[key] - x.mix))!, n: 1 })));
    return {
      n: rows.length,
      personal: mean(rows.map((r) => r.model)),
      time: mean(rows.map((r) => r.time)),
      adaptive: mean(rows.map((r) => r.mix)),
      weight: mean(rows.map((r) => r.weight)),
      gainOverPersonal95: contrast('model'),
      gainOverTime95: contrast('time'),
    };
  };
  return { seed, regime, all: score(0), last8: score(24) };
}
console.log(
  JSON.stringify(
    {
      source: 'Fixed synthetic holdout only',
      runs: [150921, 593583].flatMap((seed) => (['personal', 'time', 'reversal'] as const).map((r) => experiment(seed, r))),
    },
    (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
    2,
  ),
);
