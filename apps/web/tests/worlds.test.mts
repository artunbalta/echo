/**
 * Twenty lives at once, and the village they are lived in (C145).
 *
 * THE LIVES. The twenty are the likeliest of everything that was lived, the shares and the rest make a whole, and the same
 * diary gives the same twenty. What is chosen in one of them moves the leaning, and a game that is deleted is forgotten.
 *
 * THE VILLAGE. Every picture the desk can show, of all twenty lives and of the five-year film, in all four villages: nobody
 * stands in a wall, in the water or nowhere, and there is somewhere to look from.
 *
 * Run:  node --import tsx --test tests/worlds.test.mts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { blocked, createSceneHeight, createTangentPatch, villageAt, worldClock, worldDayIndex, WORLD_EPOCH, type SettledParcel } from '@echo/planet';
import { DEFAULT_REGION_OPTIONS, DEFAULT_SCENE_OPTIONS } from '@echo/planet';
import { listen } from '../src/app/(village)/dashboard/ahead';
import { empty, example, type Profile } from '../src/app/(village)/dashboard/memory';
import type { Bundle } from '../src/app/(village)/dashboard/weigh';
import { Deal, homeCity, lean, nameOf, picksOf, roads, TURNS, Walk, type Dealt } from '../src/app/(village)/dashboard/worlds';
import { gap, INLAND, Land, SEA, SPOTS, villagesOf } from '../src/app/(village)/dashboard/land';
import { LAST, shot, wanted, doorOf, YEAR, type Shot } from '../src/app/(village)/dashboard/scenes';
import { above, citiesOf, named, scene } from '../src/app/(village)/dashboard/life/scene';
import type { Film } from '../src/app/(village)/dashboard/life/story';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { planet } = await import('../src/lib/planet');

const file = (p: string) => JSON.parse(readFileSync(new URL('../public/life/' + p, import.meta.url), 'utf8'));
const book = file('yol.json') as Bundle, film = file('kerem.json') as Film, now = Date.now();
const deal = (p: Profile, n = 12): Dealt => { const l = listen(p, now), d = new Deal(book, l, lean(p, l, now), now); for (let k = 1; k <= n; k++) d.pour(2000, k); return d.top(); };

// ── the lives ─────────────────────────────────────────────────────────────────────────
const sample = example(), dealt = deal(sample);
test('twenty worlds, the likeliest first, and with the rest they are everything that was lived', () => {
  for (const d of [dealt, deal(empty('Ben'))]) {
    assert.equal(d.worlds.length, 20); assert.equal(new Set(d.worlds.map((w) => w.id)).size, 20); assert.ok(d.lives > 23_000, String(d.lives));
    d.worlds.forEach((w, i) => assert.ok(!i || w.p <= d.worlds[i - 1].p)); assert.ok(Math.abs(d.worlds.reduce((s, w) => s + w.p, 0) + d.rest - 1) < 1e-9);
    for (const w of d.worlds) {
      for (const k of ['place', 'pay', 'mood', 'pair', 'kids'] as const) { assert.equal(w[k].length, LAST + 1); assert.ok(w[k].every(Number.isFinite), w.id + ' ' + k); }
      assert.ok(w.mood.every((m) => m >= 0 && m <= 100)); assert.ok(w.name && w.says); assert.doesNotMatch([w.name, w.sub, w.says, ...w.events.map((e) => e.text)].join(' '), /undefined|NaN|—/); assert.ok(w.events.every((e, i) => !i || e.h >= w.events[i - 1].h));
    }
  }
});
test('the same diary gives the same twenty', () => assert.deepEqual(deal(sample, 2).worlds.map((w) => [w.id, w.p]), deal(sample, 2).worlds.map((w) => [w.id, w.p])));
test('every plan the diary talks of comes true in at least one of them, so it can be watched', () => {
  for (const t of listen(sample, now).thoughts) assert.ok(dealt.worlds.some((w) => w.events.some((e) => e.d === t.wish && e.yes)), t.wish);
});
test('the odds of a first road make a whole, and lean the way they lean', () => {
  const l = listen(sample, now), k = lean(sample, l, now), r = roads(l, k); assert.ok(Math.abs(r.reduce((s, x) => s + x[1], 0) - 1) < 1e-9);
  const more = roads(l, { ...k, p: { ...k.p, doktora: 0.8 } }), of = (x: typeof r) => x.find(([w]) => w === 'doktora')![1]; assert.ok(of(more) > of(r));
});
const played = (p: Profile, yes: boolean, id = 'oyun'): Profile => {
  const l = listen(p, now), g = new Walk(book, l, lean(p, l, now), null, 0, 7, now); while (!g.over) g.choose(g.next(), yes, now);
  return { ...p, items: [...p.items, { id, kind: 'decisions', title: 'Oyun', text: 'Kendi dünyanda oynadın.', at: new Date(now).toISOString(), links: [], picks: g.picks } as unknown as Profile['items'][number]] };
};
test('what they choose moves the echo, and a game that is deleted is forgotten', () => {
  const l = listen(sample, now), before = lean(sample, l, now), bold = played(sample, true), shy = played(sample, false), up = lean(bold, l, now), down = lean(shy, l, now);
  assert.equal(before.n, 0); assert.equal(up.n, TURNS); assert.equal(picksOf(bold).length, 1);
  for (const x of picksOf(bold)[0].picks!) assert.ok(up.p[x.d as 'is'] > before.p[x.d as 'is'], x.d); for (const x of picksOf(shy)[0].picks!) assert.ok(down.p[x.d as 'is'] < before.p[x.d as 'is'], x.d);
  assert.deepEqual(lean({ ...bold, items: bold.items.filter((n) => n.id !== 'oyun') }, l, now), before);
});
test('a life walked in is six decisions, asked before they are answered', () => {
  for (const [w, h] of [[null, 0], [dealt.worlds[0], 0], [dealt.worlds[4], 6]] as const) for (const seed of [1, 2, 3]) {
    const l = listen(sample, now), g = new Walk(book, l, lean(sample, l, now), w, h, seed, now); let n = 0, year = g.h;
    while (!g.over) { const q = g.next(); assert.ok(q.p > 0 && q.p < 1); assert.notEqual(q.yes.at, q.no.at, q.d + ' at one door'); const s = g.choose(q, (n + seed) % 2 === 0, now); assert.ok(g.h > year || g.h >= LAST, 'time stands still'); year = g.h; assert.doesNotMatch([q.ask, s.did, ...s.then, nameOf(q.d)].join(' '), /undefined|NaN/); n++; }
    assert.equal(n, TURNS); assert.equal(g.picks.length, TURNS);
  }
});
test('the sample lives inland and may move to the sea', () => { const l = listen(sample, now), [here, there] = villagesOf(homeCity(sample, l), dealt.away); assert.ok((INLAND as readonly string[]).includes(here)); assert.ok((SEA as readonly string[]).includes(there)); for (const [a, b] of [['İzmir', 'İstanbul'], ['Ankara', 'Konya'], ['', '']]) assert.notEqual(...(villagesOf(a, b) as [string, string])); });

// ── the village ───────────────────────────────────────────────────────────────────────
const { field, calibration, commons, world } = planet(), day = worldDayIndex(worldClock(WORLD_EPOCH), now);
const lands = [...INLAND, ...SEA].map((cell) => {
  const v = villageAt(world.seed, cell, field, calibration, world.radiusKm, { commons: commons.cells, day }) as SettledParcel; assert.ok(v, cell);
  const h = createSceneHeight(createTangentPatch(cell, world.radiusKm), field, calibration, { heightScaleM: DEFAULT_SCENE_OPTIONS.heightScaleM, resolution: DEFAULT_REGION_OPTIONS.resolution }); return { cell, v, land: new Land(v, h) };
});
const [i0, i1, s0, s1] = lands;
test('there is a foundation for everything a life may build, and a sea where there should be one', () => {
  for (const { cell, land } of lands) { assert.ok(land.free.length >= SPOTS.length, cell + ' ' + land.free.length); assert.ok(land.homes.length > 0, cell); assert.equal(land.sea, (SEA as readonly string[]).includes(cell), cell); const at = SPOTS.map((s) => land.site(s).key); assert.equal(new Set(at).size, SPOTS.length); assert.equal(at.filter((k) => land.homes.some((s) => s.key === k)).length, 0); }
});
/** Everybody in a picture is somewhere a person can be. */
function sound(s: Shot, of: typeof lands, why: string) {
  const { land, v } = of[s.land], plan = land.graph;
  for (const n of [s.eye.from.x, s.eye.from.y, s.eye.up, s.eye.aim.x, s.eye.aim.y, s.eye.high, ...s.eye.half, s.slide, s.hour, s.mood]) assert.ok(Number.isFinite(n), why + ' eye');
  assert.ok(s.cast.length && s.cast.some((a) => a.who === 'me'), why + ' nobody'); assert.equal(new Set(s.cast.map((a) => a.who)).size, s.cast.length, why + ' twice: ' + s.cast.map((a) => a.who));
  for (const a of s.cast) {
    assert.ok([a.at.x, a.at.y, a.to].every(Number.isFinite), why + ' ' + a.who); if (a.on || s.cut === 'gidis' || s.cut === 'kiyi') continue;
    assert.ok(land.height(a.at.x, a.at.y) > 0, `${why} ${a.who} in the water`); if (a.seat) continue;
    assert.ok(!blocked(plan, a.at), `${why} ${a.who} in a wall`); for (const b of s.build) assert.ok(!Land.within({ ...b.site, depthM: b.site.depthM - 0.6, widthM: b.site.widthM - 0.6 }, a.at, 0), `${why} ${a.who} inside ${b.form}`);
  }
  void v;
}
test('every picture of all twenty lives, in every village they may be lived in', () => {
  let n = 0; for (const of of [[i0, s0], [i0, i1], [s0, s1]]) for (const w of dealt.worlds) for (let t = 0; t < LAST + 1; t += 0.9 / YEAR) { const s = shot(w, t, [of[0].land, of[1].land]); sound(s, of, `${of[s.land].cell} ${w.id} ${t.toFixed(2)} ${s.cut}`); n++; } assert.ok(n > 9000, String(n));
});
test('a body stands a little way off from both doors it is asked to choose between, and can walk to them', () => {
  for (const { cell, land } of lands) for (const [a, b] of [['kampus', 'is'], ['dukkan', 'is'], ['iskele', 'ev'], ['sahne', 'kafe'], ['yeni', 'is'], ['ev', 'kafe']] as const) {
    const A = doorOf(land, a), B = doorOf(land, b), p = land.stand(A, B), why = cell + ' ' + a + '/' + b; assert.ok(!blocked(land.graph, p), why); assert.ok(land.height(p.x, p.y) > 0, why); assert.ok(gap(A, B) > 4.2, why + ' one door');
    for (const q of [A, B]) assert.ok(land.way(p, q).length >= 2 && land.way(p, q).every((x) => Number.isFinite(x.x + x.y)), why);
    const up = wanted(land, { place: 0, pay: 1 }, [a, b]); assert.equal(new Set(up.map((x) => x.site.key)).size, up.length, why + ' two houses on one spot');
  }
});
test('every entry of the five-year film is a picture', () => {
  const who = named(film), cities = citiesOf(film), of = [s0, i0], both: [Land, Land] = [s0.land, i0.land]; assert.ok(film.frames.length > 100); const seen = new Set<string>();
  sound(above(film, who, 1, both, cities), of, 'above'); film.frames.forEach((_, i) => { for (const sec of [0, 1.3, 2.6]) { const s = scene(film, who, i, sec, 2.7, both, cities); seen.add(s.cut); sound(s, of, `film ${i} ${sec} ${s.cut}`); } }); assert.ok(seen.size >= 7, [...seen].join());
});
