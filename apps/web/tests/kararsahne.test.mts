/**
 * The ways of a choice, lived in the village (C155): the minutes on the screen are the sums and nothing else, the same minute is the same
 * picture however it was come to, and nobody stands in a wall, in the water or nowhere, in any of the four villages.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { blocked, createSceneHeight, createTangentPatch, DEFAULT_REGION_OPTIONS, DEFAULT_SCENE_OPTIONS, villageAt, worldClock, worldDayIndex, WORLD_EPOCH, type SettledParcel } from '@echo/planet';
import { ends, gap, most, wayName, withWhom, type Window } from '../src/app/(village)/dashboard/choice';
import { course, left, legAt, LONG, outing, whereOf, type Outing, type Where } from '../src/app/(village)/dashboard/course';
import { INLAND, Land, SEA } from '../src/app/(village)/dashboard/land';
const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { planet } = await import('../src/lib/planet');

const WINDOWS: Window[] = [{ capacity: 180, need: 180, taken: 0 }, { capacity: 180, need: 180, taken: 60 }, { capacity: 180, need: 180, taken: 60, travel: 20 }, { capacity: 240, need: 60, taken: 60 }, { capacity: 45, need: 120, taken: 0, travel: 60 }, { capacity: 600, need: 90, taken: 0 }], WAYS = [0, 15, 60, 120, 240];

test('what the screen leaves undone at the end is what the sums leave short', () => {
  for (const w of WINDOWS) for (const m of WAYS.filter((x) => x <= w.capacity)) {
    const c = course(w, m), why = JSON.stringify([w, m]); assert.equal(c[0].from, 0, why); assert.equal(c[c.length - 1].to, w.capacity, why); c.forEach((l, i) => { assert.ok(l.to > l.from, why); if (i) assert.equal(l.from, c[i - 1].to, why); });
    // Where the going alone takes longer than there is, the work left is all of it and no more.
    assert.equal(left(w, m, w.capacity), Math.min(gap(w, m), Math.max(0, w.need - w.taken)), why); assert.equal(left(w, m, 0), Math.max(0, w.need - w.taken), why);
    let was = Infinity; for (let t = 0; t <= w.capacity; t += 5) { const x = left(w, m, t); assert.ok(x <= was, why); was = x; assert.ok(legAt(c, t), why); }
  }
});
test('the guide’s own numbers, said', () => {
  const w = WINDOWS[1]; assert.deepEqual([0, 60, 120].map((m) => ends(w, m)), ['İş yetişir', 'İş yetişir', '1 saat eksik kalır']); assert.equal(most(w), 60);
  assert.deepEqual([withWhom('Selda'), withWhom('Mert'), withWhom('kızım'), withWhom('Nergize')], ['Selda’yla', 'Mert’le', 'kızımla', 'Nergize’yle']); assert.equal(wayName({ who: ['Selda'] }, 60), 'Selda’yla 1 saat'); assert.equal(wayName({ who: [] }, 0), 'Yalnız iş');
});
test('where it is done follows from what they want to do', () => assert.deepEqual(['kahve içelim', 'konsere gidelim', 'biraz dinlenmek istiyorum', 'pazar yürüyelim', 'annemi görmek'].map(whereOf), ['masa', 'sahne', 'kapi', 'yol', 'yol']));

const { field, calibration, commons, world } = planet(), day = worldDayIndex(worldClock(WORLD_EPOCH), Date.now());
const lands = [...INLAND, ...SEA].map((cell) => { const v = villageAt(world.seed, cell, field, calibration, world.radiusKm, { commons: commons.cells, day }) as SettledParcel, h = createSceneHeight(createTangentPatch(cell, world.radiusKm), field, calibration, { heightScaleM: DEFAULT_SCENE_OPTIONS.heightScaleM, resolution: DEFAULT_REGION_OPTIONS.resolution }); return { cell, land: new Land(v, h) }; });
test('every minute of every way, in every village it may be lived in', () => {
  let n = 0; for (const { cell, land } of lands) for (const where of ['masa', 'sahne', 'kapi', 'yol'] as Where[]) for (const w of WINDOWS) for (const min of WAYS.filter((x) => x <= w.capacity)) for (const mate of [true, false]) for (let i = 0; i <= 24; i++) {
    const t = (w.capacity * i) / 24, o: Outing = { id: 'k', w, min, where, mate, help: w.taken }, s = outing(o, t, land), why = `${cell} ${where} ${min}/${w.capacity} ${t} ${s.cut}`; n++;
    for (const x of [s.eye.from.x, s.eye.from.y, s.eye.up, s.eye.aim.x, s.eye.aim.y, s.eye.high, ...s.eye.half, s.slide, s.hour, s.mood]) assert.ok(Number.isFinite(x), why + ' eye');
    assert.ok(s.cast.some((a) => a.who === 'me'), why); assert.equal(new Set(s.cast.map((a) => a.who)).size, s.cast.length, why); assert.equal(s.cast.some((a) => a.who === 'p0'), mate && legAt(course(w, min), t).doing === 'orada', why);
    for (const a of s.cast) { assert.ok([a.at.x, a.at.y, a.to].every(Number.isFinite), why + ' ' + a.who); if (a.on) continue; assert.ok(land.height(a.at.x, a.at.y) > 0 || where === 'yol' || s.cut !== 'orada', `${why} ${a.who} in the water`); if (a.seat || a.act === 'walk') continue; assert.ok(!blocked(land.graph, a.at), `${why} ${a.who} in a wall`); }
    for (const g of s.signs) assert.doesNotMatch(g.text, /undefined|NaN|—/);
  }
  assert.equal(n, 19_200);
});
test('the same minute is the same picture, gone to straight away or played through', () => {
  const { land } = lands[0], o: Outing = { id: 'k', w: WINDOWS[2], min: 60, where: 'yol', mate: true, help: 60 };
  for (const t of [0, 7, 40, 75, 95, 130, 180]) { const once = outing(o, t, land); for (let s = 0; s <= t; s += 1) outing(o, s, land); assert.deepEqual(outing(o, t, land), once); } assert.ok(LONG > 0);
});
test('every day of a week with some of it on the spot, in every village', async () => {
  const { daysOf, doingOn, week, WEEK } = await import('../src/app/(village)/dashboard/week'); let n = 0;
  for (let d = 0; d <= 7; d++) { assert.equal(daysOf(d).length, d); assert.equal(new Set(daysOf(d)).size, d); assert.equal([0, 1, 2, 3, 4, 5, 6].filter((x) => doingOn(d, x) === 'orada').length, d); }
  for (const { cell, land } of lands) for (const [days, most] of [[0, undefined], [2, 2], [3, 2], [5, 5]] as const) for (let i = 0; i < 140; i++) { const t = (i * WEEK) / 140;
    const s = week({ id: 'h', days, ...(most !== undefined ? { most } : {}) }, t, land), why = `${cell} ${days} ${t.toFixed(2)} ${s.cut}`; n++; for (const x of [s.eye.from.x, s.eye.from.y, s.eye.up, s.eye.aim.x, s.eye.aim.y, s.slide, s.hour]) assert.ok(Number.isFinite(x), why);
    for (const a of s.cast) { assert.ok(land.height(a.at.x, a.at.y) > 0, why + ' water'); if (!a.seat && a.act !== 'walk') assert.ok(!blocked(land.graph, a.at), why + ' wall'); } assert.equal(/aşıyor/.test(s.signs[0].text), days === 3 && Math.floor(t) === 4, why);
  } assert.equal(n, 4 * 4 * 140); assert.deepEqual(week({ id: 'h', days: 2 }, 1.5, lands[0].land), week({ id: 'h', days: 2 }, 1.5 + WEEK, lands[0].land));
});
