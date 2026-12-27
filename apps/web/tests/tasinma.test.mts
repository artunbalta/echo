/**
 * A move, day by day (C159): what was said is kept apart from what was taken to be so, the same moment is the same picture however it was come to, nobody
 * is in two cities or behind a door they have no key to, and the year goes by where on the earth it is. Everybody here is made up.
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createSceneHeight, createTangentPatch, DEFAULT_REGION_OPTIONS, DEFAULT_SCENE_OPTIONS, villageAt, worldClock, worldDayIndex, WORLD_EPOCH, type SettledParcel } from '@echo/planet';
import { air, apart, clockOf, later, local, moment, said, sun, townOf, towns, unknown } from '../src/app/(village)/dashboard/climate';
import { along, dayOf, doing, events, inWords, legAt, plusMonths, stateAt, stops, type Life } from '../src/app/(village)/dashboard/days';
import { Land, villagesOf } from '../src/app/(village)/dashboard/land';
import { empty, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { cash, dayIn, gaps, moveName, moves, nights, staying, supposed, type Plan } from '../src/app/(village)/dashboard/move';
import { houseOf, manifest, stands, street, streetAround, villageOf } from '../src/app/(village)/dashboard/street';
const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { planet } = await import('../src/lib/planet');

const NOW = Date.UTC(2026, 11, 27, 18), MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const told = (texts: string[]): Profile => { const p = empty('Deniz'); texts.forEach((text, i) => p.items.push({ id: 'g' + i, kind: 'journal', src: 'Günlük', title: 'Gün', text, at: new Date(NOW - (texts.length - i) * DAY).toISOString(), links: ['me'] } as unknown as Item)); return p; };
const of = (texts: string[], home = 'İstanbul') => moves(told(texts), NOW, home), FULL = ['1 Mart’ta Londra’ya taşınıyorum. Anahtarı 3 Mart’ta alıyorum.', 'Londra’daki işe 8 Mart’ta başlıyorum. Kira ayda 1450 pound, depozito 1670 pound.'];
const lived = (texts = FULL, more: Partial<Life> = {}, home = 'İstanbul'): Life => ({ plan: of(texts, home)[0], way: 'tasin', works: true, friends: ['Selda Er'], ...more });

test('four days are kept as four, and nothing unsaid is passed off as said', () => {
  const [p] = of(FULL); assert.equal(moveName(p), 'Londra’ya taşınma'); assert.deepEqual([dayIn(p.from, p.leave), dayIn(p.to, p.key), dayIn(p.to, p.work!.at)], ['1 Mart', '3 Mart', '8 Mart']); assert.equal(p.lease, undefined); assert.deepEqual(p.guess, { saat: true, yol: true });
  assert.deepEqual(supposed(p), ['Saatini söylemedin, 10.00 saydım.', 'Yolu 7 saat 15 dakika saydım.']); assert.equal(nights(p), 2); assert.match(gaps(p)[0], /1 Mart günü varıyorsun, anahtar 3 Mart günü\. Arada 2 gece var/);
  assert.deepEqual([cash(p.rent!), cash(p.deposit!)], ['£1.450', '£1.670']); for (const f of p.facts) assert.ok(FULL.some((t) => t.includes(f.quote.replace(/[.]$/, ''))) && f.page, f.quote);
  const month = of(['Mart’ta Londra’ya taşınıyorum.'])[0]; assert.ok(month.guess.gun && month.guess.anahtar); assert.match(supposed(month)[0], /^Yalnız ayı söyledin/); assert.equal(nights(month), 0); assert.deepEqual(gaps(month), []);
});
test('what belongs to somebody else, a journey and a thing given up are no move', () => {
  for (const t of [['Kardeşim Londra’ya taşınıyor.'], ['Hafta sonu İzmir’e gidiyorum.'], ['Kira yine arttı, 30000 lira oldu.'], ['1 Mart’ta Londra’ya taşınıyorum.', 'Londra’ya taşınmaktan vazgeçtim.']]) assert.deepEqual(of(t), [], t.join());
  const thought = of(['Berlin’e taşınsam mı diye düşünüyorum.']); assert.equal(thought.length, 1); assert.equal(thought[0].sure, false);
  const p = told(FULL), id = moves(p, NOW, 'İstanbul')[0].id; assert.deepEqual(moves({ ...p, deaf: { [id]: NOW } }, NOW, 'İstanbul'), []);
  assert.deepEqual(moves({ ...p, items: p.items.map((n) => ({ ...n, filled: true }) as Item) }, NOW, 'İstanbul'), []);
  // What was known on an evening is all there was on that evening.
  assert.equal(moves(p, NOW - 1.5 * DAY, 'İstanbul')[0].work, undefined);
});
test('where they live is not taken to be where they go', () => {
  const a = of(['12 Ocak’ta İstanbul’a taşınıyorum.'], 'İstanbul')[0]; assert.equal(a.same, false); assert.equal(a.from.city, 'Şimdiki şehrin'); assert.match(supposed(a)[0], /nerede yaşadığını söylemedin/);
  const b = of(['12 Ocak’ta Londra’ya taşınıyorum.'], '')[0]; assert.equal(b.from.city, 'İstanbul'); assert.ok(b.guess.nereden);
  const c = of(['Kadıköy’e taşınıyoruz, 15 Ocak’ta.'])[0]; assert.ok(c.same); assert.equal(moveName(c), 'Kadıköy’e taşınma');
});
test('who stays is who the pages say lives there', () => {
  const p = told([]), put = (id: string, kind: string, title: string, ties?: object[]) => p.items.push({ id, kind, src: 'Günlük', title, text: '', at: new Date(NOW).toISOString(), links: ['me'], ...(ties ? { ties } : {}) } as unknown as Item);
  put('a', 'people', 'Selda Er'); put('b', 'people', 'Tuna Er'); put('y', 'places', 'İstanbul', [{ a: 'a', b: 'y', as: 'yaşıyor', quote: '' }, { a: 'b', b: 'y', as: 'gezdi', quote: '' }]); assert.deepEqual(staying(p, townOf('İstanbul')!), ['Selda Er']); assert.deepEqual(staying(p, townOf('Londra')!), []);
});

test('between two cities they are in neither, and a door opens only to whoever has its key', () => {
  const l = lived(), p = l.plan; for (let t = p.leave - 3 * DAY; t < p.key + 9 * DAY; t += 10 * MIN) {
    const s = stateAt(l, t), why = new Date(t).toISOString() + ' ' + s.leg.doing; assert.ok(t >= s.leg.from && t < s.leg.to, why); if (t >= p.leave && t < p.arrive) { assert.equal(s.town, null, why); assert.equal(s.home, null, why); assert.equal(s.leg.doing, 'yolda', why); } else assert.ok(s.town, why);
    if (t >= p.arrive && t < p.key) { assert.equal(s.home, null, why); assert.ok(!['sofra', 'ev', 'uyku', 'yerles'].includes(s.leg.doing), why); } if (t >= p.key) assert.equal(s.home, 'yeni', why); if (t < p.leave) assert.equal(s.home, 'eski', why); assert.ok(doing(l, s), why);
    if (s.leg.doing === 'is' && s.home === 'yeni') assert.ok(t >= p.work!.at, why);
  }
  assert.equal(stateAt(l, moment('Europe/London', 2027, 3, 8, 11)).leg.doing, 'is'); assert.equal(stateAt({ ...l, way: 'kal' }, p.key + DAY).town!.city, 'İstanbul'); assert.deepEqual(events({ ...l, way: 'kal' }), []);
});
test('a walk is as far along as its time is', () => {
  const l = lived(), g = legAt(l, l.plan.leave - 15 * MIN); assert.equal(g.doing, 'yuru'); assert.equal(along(g, l.plan.leave - 15 * MIN), 0.25); assert.equal(along(g, l.plan.leave - 30 * MIN), 0); assert.equal(along(g, l.plan.leave + HOUR), 1);
});

const { field, calibration, commons, world } = planet(), day = worldDayIndex(worldClock(WORLD_EPOCH), Date.now());
const at = (cell: string) => { const v = villageAt(world.seed, cell, field, calibration, world.radiusKm, { commons: commons.cells, day }) as SettledParcel; return new Land(v, createSceneHeight(createTangentPatch(cell, world.radiusKm), field, calibration, { heightScaleM: DEFAULT_SCENE_OPTIONS.heightScaleM, resolution: DEFAULT_REGION_OPTIONS.resolution })); };
const ROADS = [lived(), lived(['12 Ocak’ta Erzurum’a taşınıyorum. Anahtarı 12 Ocak’ta alıyorum.']), lived(['15 Ocak’ta Kadıköy’e taşınıyoruz. Anahtarı 16 Ocak’ta alıyoruz.']), lived(['5 Şubat’ta Sidney’e taşınıyorum. İşimi uzaktan yapmaya devam edeceğim.'])], pair = (l: Life): [Land, Land] => { const [a, b] = villagesOf(l.plan.from.city, l.plan.to.city); return [at(a), at(b)]; }, PAIRS = ROADS.map(pair);

test('played slowly, played fast or gone to straight away, a moment is the same picture', () => {
  ROADS.forEach((l, i) => {
    const goal = l.plan.key + 26 * HOUR, look = (t: number) => { const s = street(l, t, PAIRS[i])!; return manifest(s, t, stateAt(l, t).town).revision; }, straight = look(goal);
    for (const step of [7 * MIN, 41 * MIN, 5 * HOUR]) { let last = ''; for (let t = l.plan.leave - 2 * DAY; t < goal; t += step) last = look(t); assert.ok(last); assert.equal(look(goal), straight, l.plan.id + ' ' + step); }
    // Another machine, with villages of its own: the same.
    const s = street(l, goal, pair(l))!; assert.equal(manifest(s, goal, stateAt(l, goal).town).revision, straight); assert.notEqual(look(l.plan.leave - DAY), straight);
  });
});
test('snow on the ground is what fell, whichever day one comes from', () => {
  // Two readers of the year that share nothing: one walks there from the summer, one goes straight to the day.
  const file = require_.resolve('../src/app/(village)/dashboard/climate.ts'), read = () => { delete require_.cache[file]; return require_(file) as typeof import('../src/app/(village)/dashboard/climate'); }, fresh = read(), walker = read(); assert.notEqual(fresh.air, walker.air);
  for (const city of ['Erzurum', 'Oslo', 'Londra', 'Sidney']) { const t = townOf(city)!, goal = Date.UTC(2027, 2, 9, 12); for (let d = 230; d > 0; d--) walker.air(t, goal - d * DAY); assert.deepEqual(walker.air(t, goal), fresh.air(t, goal), city); }
});
test('twenty changes of mind leave no trace: what stands, who is there and the sky go by the way that is looked at', () => {
  const l = lived(), k: Life = { ...l, way: 'kal' }, days = stops(l, NOW).map((x) => x.at), look = (x: Life, t: number) => JSON.stringify(manifest(street(x, t, PAIRS[0])!, t, stateAt(x, t).town)), was = new Map(days.flatMap((t) => [[t + 'a', look(l, t)], [t + 'b', look(k, t)]]));
  for (let i = 0; i < 40; i++) { const t = days[(i * 3) % days.length], x = i % 2 ? k : l; assert.equal(look(x, t), was.get(t + (i % 2 ? 'b' : 'a'))); }
  // Before anything has parted them the two ways are one street under one sky; who one becomes changes no wall of it.
  const early = NOW + DAY, a = street(l, early, PAIRS[0])!, b = street(k, early, PAIRS[0])!; assert.deepEqual(a.build.map((x) => [x.form, x.site.key]), b.build.map((x) => [x.form, x.site.key])); assert.deepEqual(a.air, b.air); assert.equal(houseOf(l, 'eski'), houseOf(k, 'eski'));
});
test('the other village is never stood in for', () => {
  const l = lived(), t = l.plan.key + DAY; assert.equal(street(l, t, [PAIRS[0][0], null]), null); assert.equal(streetAround(l, t, [PAIRS[0][0], null], 0), null); assert.ok(street(l, l.plan.leave - DAY, [PAIRS[0][0], null])); assert.ok(street({ ...l, way: 'kal' }, t, [PAIRS[0][0], null]));
});
test('nobody stands in a wall or nowhere, on any day of any of these moves', () => {
  let n = 0; ROADS.forEach((road, i) => { for (const way of ['tasin', 'kal'] as const) { const l = { ...road, way }; for (let t = l.plan.leave - 4 * DAY; t < l.plan.key + 8 * DAY; t += 17 * MIN) {
    const s = street(l, t, PAIRS[i])!, st = stateAt(l, t), land = PAIRS[i][s.land], why = `${l.plan.id} ${way} ${new Date(t).toISOString()} ${s.cut}`; n++; assert.equal(s.land, villageOf(l, st), why);
    for (const x of [s.eye.from.x, s.eye.from.y, s.eye.up, s.eye.aim.x, s.eye.aim.y, s.eye.high, ...s.eye.half, s.slide, s.hour]) assert.ok(Number.isFinite(x), why); assert.equal(new Set(s.cast.map((a) => a.who)).size, s.cast.length, why); assert.equal(new Set(stands(l, st, land).map((b) => b.site.key)).size, s.build.filter((b) => b.form !== 'bavul').length, why);
    const me = s.cast.find((a) => a.who === 'me'), g = st.leg.doing; if (['yolda', 'uyku', 'gece'].includes(g)) assert.ok(!me, why); else assert.ok(me || s.signs.length, why); if (!me) continue; assert.ok([me.at.x, me.at.y, me.to].every(Number.isFinite), why);
    for (const b of s.build) if (b.site.depthM) assert.ok(!Land.within(b.site, me.at, -0.25), `${why} inside ${b.form}`); assert.ok(land.height(me.at.x, me.at.y) > 0 || s.cut === 'iskele', why + ' in the water');
  } } }); assert.ok(n > 5000, String(n));
});

test('the clock on the wall is that of the city', () => {
  const l = lived(), p = l.plan; assert.equal(inWords(l, p.leave - MIN).clock, '09.59'); assert.equal(inWords(l, p.arrive).clock, clockOf('Europe/London', p.arrive)); assert.equal(inWords(l, p.leave + HOUR).city, 'Yolda');
  // The night the clock goes on in London, and the one it goes back: twenty-three hours and twenty-five.
  const m = (mo: number, d: number) => dayOf(l, moment('Europe/London', 2027, mo, d, 9)), H = (r: [number, number]) => (r[1] - r[0]) / HOUR; assert.deepEqual([H(m(3, 28)), H(m(10, 31)), H(m(6, 1))], [23, 25, 24]);
  assert.equal(clockOf('Europe/London', Date.UTC(2027, 9, 31, 0, 30)), '01.30 (UTC+1)'); assert.equal(clockOf('Europe/London', Date.UTC(2027, 9, 31, 1, 30)), '01.30 (UTC+0)'); assert.equal(local('Europe/London', moment('Europe/London', 2027, 3, 28, 1, 30)).h, 2);
  // A day there is a day on the calendar, not twenty-four hours.
  assert.equal(later('Europe/London', moment('Europe/London', 2027, 3, 27, 10), 1), moment('Europe/London', 2027, 3, 28, 10)); assert.equal(moment('Europe/London', 2027, 3, 28, 10) - moment('Europe/London', 2027, 3, 27, 10), 23 * HOUR);
});
test('the last of a month and the day that comes every four years', () => {
  const t = townOf('İstanbul')!, on = (y: number, m: number, d: number) => moment(t.zone, y, m, d, 12); assert.deepEqual(plusMonths(t, on(2027, 8, 31), 6), [2028, 2, 29]); assert.deepEqual(plusMonths(t, on(2026, 8, 31), 6), [2027, 2, 28]); assert.deepEqual(plusMonths(t, on(2027, 1, 31), 1), [2027, 2, 28]);
  assert.deepEqual([local(t.zone, later(t.zone, on(2028, 2, 28), 1)).d, local(t.zone, later(t.zone, on(2027, 2, 28), 1)).d], [29, 1]);
});
test('December is not winter everywhere, and no snow falls where none does', () => {
  assert.deepEqual(unknown(), []); const dec = Date.UTC(2026, 11, 20, 11), jul = Date.UTC(2027, 6, 15, 11), s = (c: string, t: number) => air(townOf(c)!, t).season; assert.deepEqual([s('Ankara', dec), s('Sidney', dec), s('Ankara', jul), s('Sidney', jul)], ['kış', 'yaz', 'yaz', 'kış']);
  for (const city of ['İzmir', 'Sidney', 'Dubai', 'Singapur', 'Hong Kong', 'Barselona']) for (let d = 0; d < 730; d += 1) { const a = air(townOf(city)!, dec + d * DAY); assert.ok(a.kind !== 'kar' && a.snow === 0, city + ' ' + d); }
  const snowy = (c: string) => Array.from({ length: 90 }, (_, d) => air(townOf(c)!, Date.UTC(2026, 11, 1, 12) + d * DAY)).filter((a) => a.snow > 0.1).length; assert.ok(snowy('Erzurum') > 60, String(snowy('Erzurum'))); assert.ok(snowy('Londra') < 15, String(snowy('Londra')));
  // Rain that turns to snow does not take away the snow that lies there.
  const e = townOf('Erzurum')!; for (let d = 1; d < 60; d++) { const a = air(e, Date.UTC(2026, 11, 1, 12) + (d - 1) * DAY), b = air(e, Date.UTC(2026, 11, 1, 12) + d * DAY); if (b.warm < 0) assert.ok(b.snow >= a.snow - 0.05, String(d)); }
});
test('every city has a day, a weather and words for them, at every hour of the year', () => {
  for (const t of towns()) for (let d = 0; d < 366; d += 23) { const a = air(t, NOW + d * DAY + (d % 24) * HOUR); for (const x of [a.light, a.fall, a.cloud, a.wind, a.fog, a.wet, a.snow, a.turn, a.bare, a.dry]) assert.ok(x >= 0 && x <= 1, t.id + JSON.stringify(a)); assert.ok(said(a)); const s = sun(t, NOW + d * DAY); if (s.up) assert.ok(s.up < s.noon && s.noon < s.down!, t.id); }
  assert.ok(Math.abs(apart(townOf('İstanbul')!, townOf('Londra')!) - 2500) < 60);
});
test('what is said of it is said plainly', () => {
  for (const l of ROADS) { const p: Plan = l.plan; for (const x of [moveName(p), ...supposed(p), ...gaps(p), ...stops(l, NOW).flatMap((s) => { const w = inWords(l, s.at); return [s.name, w.day, w.clock, w.city, w.doing, w.sky]; })]) assert.doesNotMatch(x, /undefined|NaN|—|Invalid/); const at = stops(l, NOW).map((s) => s.at); assert.deepEqual(at, [...at].sort((a, b) => a - b)); }
});
