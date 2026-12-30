/** Paired negative control. Same outcomes under either choice, different selection mechanisms. */
import assert from 'node:assert/strict';
import { fitWeek, compare, DAY, type Moment } from '../../apps/web/src/app/(village)/dashboard/personalWeek.ts';
import { brier, mean } from '../../apps/web/src/app/(village)/dashboard/weekScores.ts';
import { interval } from './cohort.mts';

function experiment(selective: boolean) {
  let seed = 670233;
  const rng = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
  const a = { need: 240, free: 240, span: 2880, longest: 180, travel: true },
    b = { ...a, travel: false };
  const people = Array.from({ length: 240 }, () => {
    const past: Moment[] = [];
    const rows = [];
    for (let j = 0; j < 32; j++) {
      const at = Date.UTC(2023, 0, 1) + 7 * j * DAY;
      const busy = rng() < 0.5,
        trip = rng() < (selective ? (busy ? 0.9 : 0.1) : 0.5);
      const success = rng() < (busy ? 0.2 : 0.8);
      if (j >= 24) {
        const pair = compare(fitWeek(past, at), [a, b]);
        const observed = pair.paths[trip ? 0 : 1];
        rows.push({
          trip,
          y: Number(success),
          gap: pair.delta.mean,
          excludesZero: Number(pair.delta.low > 0 || pair.delta.high < 0),
          brier: brier(observed.p, Number(success)),
          time: brier(observed.calendar, Number(success)),
        });
      }
      past.push({ created: at, observed: at + 3 * DAY, x: trip ? a : b, finished: success });
    }
    return rows;
  });
  const test = people.flat();
  const rate = (flag: boolean) => mean(test.filter((r) => r.trip === flag).map((r) => r.y))!;
  return {
    selective,
    causalContrast: 0,
    expectedAssociation: selective ? -0.48 : 0,
    observed: rate(true) - rate(false),
    n: test.length,
    predicted: mean(test.map((r) => r.gap)),
    predictedCluster95: interval(people.map((g) => ({ sum: mean(g.map((r) => r.gap))!, n: 1 }))),
    excludesZero: mean(test.map((r) => r.excludesZero)),
    modelBrier: mean(test.map((r) => r.brier)),
    calendarBrier: mean(test.map((r) => r.time)),
  };
}
const control = experiment(false),
  selection = experiment(true);
assert.ok(Math.abs(control.observed) < 0.08 && Math.abs(selection.observed + 0.48) < 0.08);
console.log(
  JSON.stringify(
    { source: 'Synthetic negative control only', control, selection },
    (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
    2,
  ),
);
