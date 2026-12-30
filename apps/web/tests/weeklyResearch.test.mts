import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { empty, type Profile } from '../src/app/(village)/dashboard/memory';
import { blank, plusDay, report, simulate, prunePlans, type Branch } from '../src/app/(village)/dashboard/decision';
import {
  fitWeek,
  compare,
  conditions,
  challenge,
  observations,
  stress,
  DAY,
  type Moment,
  type Context,
} from '../src/app/(village)/dashboard/personalWeek';
import {
  enrollment,
  joinStudy,
  stopStudy,
  measured,
  savePlan,
  offerText,
  offerEvent,
  extraFits,
  targetChanged,
  originalResult,
  opportunity,
  type PlanInput,
  type Mode,
} from '../src/app/(village)/dashboard/weekStudy';
import {
  extract,
  scoreboard,
  armStats,
  bounds,
  type File,
  type Offer,
  type Guess,
} from '../src/app/(village)/dashboard/weekScores';
import { joined, seen } from '../src/app/(village)/dashboard/joined';
import { withoutItem } from '../src/app/(village)/dashboard/journal';
import { Decide } from '../src/app/(village)/dashboard/Decide';
import { CompareOdds } from '../src/app/(village)/dashboard/WeekResearch';
import { analyse, validate, interval } from '../../../research/weekly/cohort.mts';

const now = +new Date(2027, 0, 4, 8),
  due = plusDay(now, 2, 18);
const at = (d: number, h = 9) => plusDay(now, d, h);
const x: Context = { free: 360, need: 240, span: 2000, longest: 140, travel: false };
const alt: Context = { ...x, free: 240, travel: true };
const history = (n: number, win: boolean): Moment[] =>
  Array.from({ length: n }, (_, i) => ({ created: now - (i + 2) * DAY, observed: now - (i + 1) * DAY, x, finished: win }));
const sample = (mode: Mode) => joinStudy(empty('Test Account'), mode, now - 1000);
const scenario = (id = 'private-id'): PlanInput => {
  const d = blank(now);
  d.goal = 'Private target';
  d.due = due;
  d.need = 420;
  d.trip = true;
  d.basis = 'secret meeting';
  d.ways[0].name = 'Secret location';
  return { id, draft: d, pick: 1, block: { start: at(0), minutes: 120 }, review: due };
};
const req = (p: Profile) => ({ token: enrollment(p)!.token, lowRisk: true as const, self: 0.42 });
const enrolled = (mode: Mode, arm: Branch = 0) => {
  const p = sample(mode),
    q = savePlan(p, scenario(), now, req(p), () => arm);
  assert.ok(q);
  return q;
};
const one = (p: Profile) => measured(p)[0].entry;
const answer = (p: Profile, finished = true) =>
  report(p, 'private-id', {
    at: due + 60000,
    actual: 1,
    finished,
    minutes: 460,
    regret: false,
    displaced: false,
    changed: true,
    note: 'secret result',
  });
const view = (p: Profile, at: number, guest = false) =>
  renderToStaticMarkup(
    createElement(Decide, {
      profile: p,
      now: at,
      sample: guest,
      options: [],
      focus: 'private-id',
      change: () => false,
      calendar: () => {},
    }),
  );

test('forecast only sees prior explicit outcomes, never unresolved work, future answers or play', () => {
  const q = answer(enrolled('forecast'));
  assert.equal(observations(q, due + 60000).length, 0);
  assert.equal(observations(q, due + 60001).length, 1);
  assert.equal(observations(q, due + DAY, 'private-id').length, 0);
  assert.equal(observations({ ...q, items: q.items.map((n) => ({ ...n, kind: 'plays' })) }, due + DAY).length, 0);
  const later = answer(enrolled('forecast'), false);
  assert.deepEqual(challenge(later, [x, alt], now), challenge(q, [x, alt], now));
  assert.deepEqual(
    fitWeek(history(4, true), now),
    fitWeek([...history(4, true), { ...history(1, false)[0], observed: now + 1 }], now),
  );
});
test('past outcomes move the model in the right direction, and a repeated day has bounded influence', () => {
  const cold = compare(fitWeek([], now), [x, alt]);
  const up = compare(fitWeek(history(15, true), now), [x, alt]),
    down = compare(fitWeek(history(15, false), now), [x, alt]);
  assert.ok(up.paths[0].p > cold.paths[0].p && down.paths[0].p < cold.paths[0].p);
  const repeat = compare(fitWeek(Array(30).fill(history(1, true)[0]), now), [x, alt]);
  assert.equal(repeat.days, 1);
  assert.ok(repeat.weight <= 1);
  assert.ok(Math.abs(repeat.paths[0].p - compare(fitWeek(history(1, true), now), [x, alt]).paths[0].p) < 1e-9);
  assert.ok(fitWeek(history(2, true), now + 95 * DAY).weight < 1);
});
test('travel sensitivity comes from confirmed behaviour; fitted context is not just a fixed travel penalty', () => {
  const obs = history(70, true).map((r, i) => ({ ...r, x: { ...x, travel: !!(i % 2) }, finished: !!(i % 2) }));
  const a = compare(fitWeek(obs, now), [{ ...x, travel: true }, x]);
  const b = compare(
    fitWeek(
      obs.map((r) => ({ ...r, finished: !r.finished })),
      now,
    ),
    [{ ...x, travel: true }, x],
  );
  assert.ok(a.delta.mean > 0.2 && b.delta.mean < -0.2);
});
test('paired draws are deterministic, finite, symmetric and precisely zero on identical paths', () => {
  const f = fitWeek(history(12, false), now),
    a = compare(f, [x, alt]),
    b = compare(f, [alt, x]);
  assert.deepEqual(compare(f, [x, x]).delta, { low: 0, high: 0, mean: 0 });
  assert.deepEqual(a.paths[0], b.paths[1]);
  assert.deepEqual(a, compare(f, [x, alt]));
  assert.ok(Math.abs(a.delta.low + b.delta.high) < 1e-10 && Math.abs(a.delta.mean + b.delta.mean) < 1e-10);
  for (const r of a.paths) assert.ok(0 < r.low && r.low < r.high && r.high < 1);
});
test('more capacity cannot lower predicted probability at fixed context; shock is paired and never mutates a plan', () => {
  const f = fitWeek(history(6, true), now);
  const a = compare(f, [x, { ...x, free: x.free + 60 }]);
  assert.ok(a.delta.mean < 0);
  const result = stress([x, alt], 60, 25);
  assert.deepEqual(
    result.map((r) => r.gap),
    [0, 120],
  );
  assert.equal(x.free, 360);
  assert.throws(() => stress([x, alt], -1, 0));
});
test('adaptive comparison only uses predictions stored before their results', () => {
  const old = history(12, true);
  assert.equal(fitWeek(old, now).personalWeight, 0.5);
  const good = old.map((r) => ({ ...r, expert: { p: 0.9, calendar: 0.4, adaptive: 0.5 } }));
  assert.ok(fitWeek(good, now).personalWeight > 0.9);
  const m = fitWeek(
    good.map((r) => ({ ...r, finished: false })),
    now,
  );
  assert.ok(m.personalWeight < 0.1);
  const r = compare(m, [x, alt]).paths[0];
  assert.ok(r.adaptive >= Math.min(r.p, r.calendar) && r.adaptive <= Math.max(r.p, r.calendar));
});
test('no research by default, and a per-plan choice is needed even after enrolling', () => {
  for (const p of [empty('A'), sample('forecast'), sample('offer')]) {
    const q = savePlan(p, scenario(), now, undefined, () => assert.fail('no draw permitted'))!;
    assert.equal(measured(q).length, 0);
    assert.ok(q.items[0].decision?.experts);
  }
  assert.equal(savePlan(empty('guest'), scenario(), now, { token: 't', lowRisk: true, self: 0.5 }), undefined);
  assert.equal(extract(empty('x'), now), undefined);
});
test('the person and model compete on the same frozen target and the model cannot see the person’s number', () => {
  const p = sample('forecast');
  const run = (self: number) => savePlan(p, scenario(), now, { ...req(p), self });
  for (const v of [NaN, -0.1, 1.1, Infinity]) assert.equal(run(v), undefined);
  const a = run(0)!,
    b = run(1)!;
  assert.deepEqual(one(a).pair, one(b).pair);
  const g = extract(answer(a), due + 15 * DAY)!.rows[0] as Guess;
  assert.deepEqual(scoreboard([g]).calibration, { self: 0, actual: 1, model: g.model });
  assert.equal(g.self, 0);
  assert.equal(g.model, one(a).pair.paths[1].p);
  assert.equal(scoreboard([g]).scores.self, 1);
  assert.deepEqual(one(answer(a)).pair, one(a).pair);
});
test('correction updates personal history, preserves first study report and marks unknown outcomes separately', () => {
  const p = enrolled('forecast'),
    q = answer(p);
  const corrected = report(q, 'private-id', { at: due + DAY, actual: 'other', finished: false });
  assert.equal(originalResult(corrected.items[0].decision!, due + 2 * DAY), true);
  assert.equal(observations(corrected, due + 2 * DAY)[0].finished, false);
  const late = report(p, 'private-id', { at: due + 15 * DAY, actual: 1, finished: true });
  assert.equal(extract(late, due + 20 * DAY)!.rows[0].state, 'missing');
  assert.equal(extract(q, now + 1)!.rows[0].state, 'waiting');
  assert.equal(analyse([extract(q, due + DAY)]).prediction.paired, 0);
  assert.equal(analyse([extract(q, due + 15 * DAY)]).prediction.paired, 1);
});
test('postponement cannot convert the original missed deadline to success and never rerandomizes', () => {
  const p = enrolled('offer', 1),
    original = one(p);
  const i = scenario();
  i.existing = p.items[0].decision;
  i.draft.due += DAY;
  i.review += DAY;
  const revised = savePlan(p, i, now + 1, undefined, () => assert.fail('no second assignment'))!;
  assert.equal(targetChanged(revised.items[0].decision!), true);
  assert.deepEqual(one(revised), original);
  assert.equal(extraFits(revised, i.id, now + 2), false);
  const q = report(revised, i.id, { at: i.review, actual: 1, finished: true, original: false });
  assert.equal(extract(q, i.review + 15 * DAY)!.rows[0].y, 0);
  assert.equal(savePlan(p, i, now + 1, req(p)), undefined);
});
test('both messages have identical calendar options and different text, without premature booking', () => {
  const p = sample('offer'),
    i = scenario();
  const a = savePlan(p, i, now, req(p), () => 0)!,
    b = savePlan(p, i, now, req(p), () => 1)!;
  const x = one(a),
    y = one(b);
  assert.ok(x.mode === 'offer' && y.mode === 'offer');
  assert.deepEqual(x.extra, y.extra);
  assert.equal(x.probability, 0.5);
  assert.notEqual(offerText(a.items[0].decision!, 120), offerText(b.items[0].decision!, 120));
  assert.equal(a.items.length, 1);
  assert.equal(x.shown, undefined);
  assert.equal(x.used, undefined);
  assert.equal(armStats(extract(a, now)!.rows as Offer[], 0).assigned, 1);
});
test('at most one draw per day, no overlapping trials, no repeated job, and only feasible extra blocks', () => {
  const p = enrolled('offer', 1),
    i = scenario('two');
  i.draft.goal = 'Another goal';
  assert.deepEqual(opportunity(p, i, now + 10), { reason: 'today' });
  assert.deepEqual(opportunity(p, i, now + DAY + 1), { reason: 'overlap' });
  i.draft.goal = 'PRIVATE target!';
  assert.deepEqual(opportunity(p, i, now + 10), { reason: 'repeat' });
  const a = sample('offer'),
    tiny = scenario();
  tiny.draft.need = tiny.block.minutes + 20;
  assert.deepEqual(opportunity(a, tiny, now), { reason: 'noRoom' });
  tiny.draft.due = now + 8 * DAY;
  assert.deepEqual(opportunity(a, tiny, now), { reason: 'window' });
  assert.equal(
    savePlan(a, tiny, now, req(a), () => assert.fail('ineligible draw')),
    undefined,
  );
});
test('view and booking are distinct, idempotent and linked to the original event', () => {
  const p = enrolled('offer'),
    id = scenario().id,
    x = one(p);
  const seen = offerEvent(p, id, x.event, now + 1, 'shown');
  assert.equal(offerEvent(seen, id, x.event, now + 2, 'shown'), seen);
  assert.equal(offerEvent(seen, id, 'wrong', now + 2, 'use'), seen);
  const used = offerEvent(seen, id, x.event, now + 2, 'use');
  assert.equal(used.items.length, 2);
  assert.equal(offerEvent(used, id, x.event, now + 3, 'use'), used);
  assert.equal(used.items[0].extraFor, id);
  const r = extract(used, now + 3)!.rows[0] as Offer;
  assert.ok(r.used && r.shown);
  assert.equal(prunePlans(withoutItem(used, id)).items.length, 0);
});
test('new calendar conflict invalidates the offer without losing the randomized row', () => {
  const p = enrolled('offer'),
    x = one(p);
  assert.ok(x.mode === 'offer');
  const q = {
    ...p,
    items: [...p.items, { ...p.items[0], id: 'late', decision: undefined, at: new Date(x.extra.start).toISOString() }],
  };
  assert.equal(extraFits(q, scenario().id, now), false);
  assert.equal(offerEvent(q, scenario().id, x.event, now, 'use'), q);
  assert.equal(extract(q, due + 15 * DAY)!.rows.length, 1);
});
test('withdrawing removes study fields and cannot be undone by a stale sync, including on another device', () => {
  const p = answer(enrolled('forecast')),
    saved = seen(p);
  const stopped = stopStudy(p, due + DAY);
  const late = joined({ ...p, updated: due + 3 * DAY }, { ...stopped, updated: due + DAY }, saved)!;
  for (const profile of [stopped, late]) {
    assert.equal(enrollment(profile), undefined);
    assert.equal(extract(profile, due + 4 * DAY), undefined);
    assert.equal(profile.items[0].decision!.study, undefined);
    assert.equal(profile.items[0].decision!.outcome!.regret, undefined);
    assert.equal(profile.items[0].decision!.outcome!.finished, true);
  }
  assert.equal(savePlan(stopped, scenario('late'), now, req(p)), undefined);
  assert.equal(enrollment(joined(p, { ...empty('B'), wiped: due + 2 * DAY })!), undefined);
});
test('coded export excludes private data and rejects unknown fields, duplicate people, invalid probabilities and bad versions', () => {
  const f = extract(answer(enrolled('forecast')), due + 15 * DAY)!;
  assert.doesNotMatch(JSON.stringify(f), /Private|secret|location|Account|2027-01-|private-id|Zaman|Test/i);
  validate([f]);
  assert.throws(() => validate([f, f]));
  assert.throws(() => validate([{ ...f, version: 'test' }]));
  assert.throws(() => validate([{ ...f, rows: [{ ...f.rows[0], name: 'A' }] }]));
  assert.throws(() => validate([{ ...f, rows: [{ ...f.rows[0], model: -1 }] }]));
});
function many(f: File, n: number, patch: object): File {
  return {
    ...f,
    participant: randomUUID(),
    rows: Array.from({ length: n }, (_, day) => ({ ...f.rows[0], ...patch, id: randomUUID(), day: day * 7 })),
  };
}
test('per-person scoring prevents a prolific user from dominating the comparison', () => {
  const f = extract(answer(enrolled('forecast')), due + 15 * DAY)!;
  const r = analyse([many(f, 100, { model: 0, self: 1 }), many(f, 1, { model: 1, self: 0 })]);
  assert.equal(r.prediction.paired, 101);
  assert.equal(r.prediction.vsSelf.gain, 0);
  assert.equal(r.prediction.vsSelf.cluster95, null);
  assert.equal(r.prediction.equalPersonBrier.model, 0.5);
  assert.deepEqual(interval(Array(30).fill({ sum: 0.25, n: 1 })), [0.25, 0.25]);
});
test('ITT counts non-clickers, absentee outcomes give sensitivity bounds rather than false failures', () => {
  const f = extract(answer(enrolled('offer')), due + 15 * DAY)!;
  const a = many(f, 10, { arm: 0, y: 0 }),
    b = many(f, 10, { arm: 1, y: 1 });
  const full = analyse([a, b]).offers;
  assert.equal(full.assignments, 20);
  assert.equal(full.adjustedITT, 1);
  assert.equal(full.personal.used, 0);
  const absent = extract(enrolled('offer', 1), due + 15 * DAY)!;
  const partial = analyse([a, absent]).offers;
  assert.equal(partial.adjustedITT, null);
  assert.deepEqual(partial.rawRateRange, { low: 0, high: 1 });
  assert.equal(bounds(a.rows as Offer[]), undefined);
  assert.equal(partial.personal.missing, 1);
});
test('rendered controls honour blinding, guest isolation, late results, and cold start', () => {
  const p = enrolled('forecast');
  assert.match(view(p, now), /İlk sonuca kadar/);
  assert.doesNotMatch(view(p, now), /Senin tahminin|%42/);
  assert.match(view(answer(p), due + DAY), /Senin tahminin/);
  assert.match(view(enrolled('offer'), now), /Bir çalışma bloğu daha/);
  assert.doesNotMatch(view(empty('Demo'), now, true), /deneye katıl|Forenod’u kendi planlarında sına/);
  const d = scenario().draft;
  const pair = conditions(d, simulate(p, d, now).results, now);
  const content = renderToStaticMarkup(
    createElement(CompareOdds, { profile: p, now, draft: d, pair, hide: false, revealed: true, reveal: () => {} }),
  );
  assert.match(content, /0\/5/);
  assert.doesNotMatch(content, /model aralığı/);
});

test('different features at equal capacity preserve draw-by-draw uncertainty about the gap', () => {
  const a = { ...x, free: x.need },
    b = { ...a, travel: true };
  const paired = compare(fitWeek([], now), [a, b]);
  // With no travel outcomes, marginal rank matching could spuriously narrow this interval.
  assert.ok(paired.delta.low < -0.18 && paired.delta.high > 0.18);
});
test('two devices keep the first study answer, even if a later correction wins in the planner', () => {
  for (const mode of ['offer', 'forecast'] as const) {
    const p = enrolled(mode),
      first = answer(p, true);
    const second = report(p, 'private-id', { at: due + DAY, actual: 0, finished: false });
    for (const [a, b] of [
      [first, second],
      [second, first],
    ]) {
      const merged = joined(a, b, seen(p))!;
      assert.equal(one(merged).label!.onTime, true);
      assert.equal(merged.items[0].decision!.outcome!.finished, false);
    }
    const t = stopStudy(p, due + 1);
    const stale = report(t, 'private-id', {
      at: due + DAY,
      actual: 1,
      finished: true,
      regret: true,
      original: false,
      displaced: true,
    });
    assert.deepEqual(stale.items[0].decision!.outcome, { at: due + DAY, actual: 1, finished: true });
  }
});

test('erasing the desk also removes future appointments from stale copies of past plans', () => {
  const p = enrolled('offer', 1);
  const old = offerEvent(p, 'private-id', one(p).event, now + 1, 'use');
  assert.equal(old.items.length, 2);
  const clean = { ...empty('desk'), wiped: now + 1000 };
  for (const q of [joined(old, clean), joined(clean, old)]) {
    assert.equal(q?.items.length, 0);
    assert.equal(q?.weekStudy, undefined);
  }
});
test('the comparison explains the non-causal travel gap only with support for both paths', () => {
  const p = answer(enrolled('forecast'));
  const items = Array.from({ length: 8 }, (_, i) => {
    const n = structuredClone(p.items[0]);
    n.id = String(i);
    n.decision!.created -= i * DAY;
    n.decision!.pick = i % 2 === 0 ? 0 : 1;
    return n;
  });
  const content = renderToStaticMarkup(
    createElement(CompareOdds, {
      profile: { ...p, items },
      now: due + DAY,
      draft: scenario().draft,
      pair: [alt, x],
      hide: false,
      revealed: true,
      reveal: () => {},
    }),
  );
  assert.match(content, /Yalnız süreye/);
  assert.match(content, /Yoğun haftalarda/);
  assert.match(content, /model aralığı/);
});

test('one pilot participant can collect both measures, on separate plans, and withdraw both', () => {
  const p = sample('both');
  assert.equal(savePlan(p, scenario(), now, req(p)), undefined);
  const one = savePlan(p, scenario(), now, { ...req(p), mode: 'forecast' })!;
  assert.equal(one.items[0].decision!.study?.mode, 'forecast');
  const two = scenario('second');
  two.draft.goal = 'Second job';
  assert.deepEqual(opportunity(one, two, now + 1, 'offer'), { reason: 'overlap' });
  const first = report(one, 'private-id', { at: due + 1000, actual: 1, finished: true, useful: true });
  two.block.start = at(7);
  two.review = two.draft.due = at(9, 18);
  const q = savePlan(first, two, at(7, 8), { token: enrollment(p)!.token, lowRisk: true, mode: 'offer' }, () => 0)!;
  assert.ok(q);
  const end = report(q, 'second', { at: two.review, actual: 1, finished: false, useful: false });
  const f = extract(end, at(25))!;
  assert.deepEqual(
    f.rows.map((r) => [r.mode, r.useful]),
    [
      ['forecast', true],
      ['offer', false],
    ],
  );
  const summary = analyse([f]);
  assert.equal(summary.prediction.paired, 1);
  assert.equal(summary.offers.assignments, 1);
  assert.equal(summary.historyGrowth.vsSelf.included, 0);
  assert.equal(mergedBoth(end, first).length, 2);
  const stopped = stopStudy(end, at(26));
  assert.equal(measured(stopped).length, 0);
  assert.equal(stopped.items[0].decision!.outcome?.useful, false);
  assert.doesNotMatch(JSON.stringify(stopped), new RegExp(f.participant));
  assert.throws(() => analyse([{ ...f, mode: 'offer' }]));
  assert.throws(() => analyse([{ ...f, rows: [{ ...f.rows[0], useful: 'text' }] }]));
  function mergedBoth(a: Profile, b: Profile) {
    return measured(joined(a, b)!);
  }
});
test('growth compares the same participant across fixed windows with more prior history and explicit replies', () => {
  const x = extract(answer(enrolled('forecast')), due + 15 * DAY)!;
  const f = many(x, 8, { y: 1, self: 0.5, calendar: 0.5 });
  f.mode = 'both';
  f.rows = f.rows.map((r, i) => ({ ...r, historyDays: i, model: i < 4 ? 0 : 1, useful: i >= 4 }));
  const a = analyse([f]).historyGrowth;
  assert.equal(a.vsSelf.meanChange, 1);
  assert.equal(a.vsTime.meanChange, 1);
  assert.equal(a.helpful.meanChange, 1);
  assert.equal(a.vsTime.cluster95, null);
  const noHelp = { ...f, rows: f.rows.map((r) => ({ ...r, useful: null })) };
  assert.equal(analyse([noHelp]).historyGrowth.helpful.meanChange, null);
  const flat = { ...f, rows: f.rows.map((r) => ({ ...r, historyDays: 3 })) };
  assert.equal(analyse([flat]).historyGrowth.vsSelf.meanChange, null);
  const masked = { ...f, rows: f.rows.map((r, i) => ({ ...r, mature: i < 5 })) };
  assert.equal(analyse([masked]).historyGrowth.vsSelf.meanChange, null);
});
