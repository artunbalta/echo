/**
 * The worlds of one person, and the village they are lived in (C174).
 *
 * THE WORLDS. They are made of what the person told and of nothing else: nobody who told nothing has one. Together the ways
 * things can go make a whole, what waits for another thing comes only after it, the same desk gives the same worlds, and what
 * they decide themselves, in play or for real, moves the leaning. A game that is deleted is forgotten.
 *
 * THE VILLAGE. Every picture the desk can show, of all of these worlds and of the five-year film, in all four villages: nobody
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
import { monthsFrom, type Hinge, type Side } from '../src/app/(village)/dashboard/hinges';
import { empty, example, type Profile } from '../src/app/(village)/dashboard/memory';
import { chance, holds, homeCity, known, lean, NONE, picksOf, plan, SHOWN, Walk, weighs, whenOf, type World } from '../src/app/(village)/dashboard/worlds';
import { gap, INLAND, Land, SEA, SPOTS, villagesOf } from '../src/app/(village)/dashboard/land';
import { alone, LAST, shot, wanted, doorOf, type Shot } from '../src/app/(village)/dashboard/scenes';
import { above, citiesOf, named, scene } from '../src/app/(village)/dashboard/life/scene';
import type { Film } from '../src/app/(village)/dashboard/life/story';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { planet } = await import('../src/lib/planet');

const file = (p: string) => JSON.parse(readFileSync(new URL('../public/life/' + p, import.meta.url), 'utf8'));
const film = file('kerem.json') as Film, now = Date.parse('2026-12-28T12:00:00Z'), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ' + b);

// ── the worlds ────────────────────────────────────────────────────────────────────────
const sample = example(), today = Date.now(), all = plan(sample, today)!;
const side = (name: string, x: Partial<Side> = {}): Side => ({ name, then: name + ' oldu.', at: 'ev', ...x }), hinge = (id: string, when: string, p: number, x: Partial<Hinge> = {}): Hinge => ({ id, ask: id + ' olur mu?', by: 'baska', when, a: side(id + ' evet', { at: 'is' }), b: side(id + ' hayır'), p, shifts: [], with: [], why: '', first: '', bold: 0, work: 0, on: [{ page: 's', quote: 'Söyledi.' }], ...x });
/** Somebody invented, with these things open in their life. */
const desk = (list: Hinge[], more: Partial<Profile> = {}): Profile => ({ ...empty('Lale'), items: [{ id: 's', kind: 'journal', story: true, title: 'Geçmişim', text: 'Söyledi.', src: 'El ile', at: new Date(now).toISOString(), links: [] }], hinges: { at: now, of: 'x', pages: ['s'], ground: { days: 'kampus', city: 'Izmir', pair: false, kids: 0, near: ['Nil'] }, list, shut: [] }, ...more });
test('nobody who told nothing has a world, and none is made up where nothing is open', () => { assert.equal(plan(empty('Ben'), now), null); assert.equal(plan(desk([]), now), null); assert.equal(plan(desk([hinge('uzak', '2028-05', 0.5)]), now), null); const x = desk([hinge('is', '2027-02', 0.5)]); assert.ok(plan(x, now)); assert.equal(plan({ ...x, deaf: { 'uc.is': now } }, now), null, 'one they took off is not so'); });
test('the ways it can go are a whole, the likeliest first, and every world says what is its own', () => {
  assert.ok(all.worlds.length > 3 && all.worlds.length <= SHOWN, String(all.worlds.length)); assert.equal(new Set(all.worlds.map((w) => w.id)).size, all.worlds.length); all.worlds.forEach((w, i) => assert.ok(!i || w.p <= all.worlds[i - 1].p)); const sum = all.worlds.reduce((s, w) => s + w.p, 0); assert.ok(sum > 0.8 && sum < 1 + 1e-9, String(sum));
  for (const w of all.worlds) { assert.equal(w.months.length, LAST + 1); assert.ok(w.months.every((m) => m.length && m.every((b) => b.s > 0))); assert.ok(w.name && w.says); assert.doesNotMatch([w.name, w.sub, w.says, ...w.months.flat().map((b) => b.text ?? '')].join(' '), /undefined|NaN|%|—/); assert.ok(w.mood.every((m) => m >= 0 && m <= 100)); assert.ok(w.turns.every((t, i) => !i || t.h >= w.turns[i - 1].h)); }
  const two = plan(desk([hinge('a', '2027-02', 0.7), hinge('b', '2027-03', 0.6)]), now)!; assert.deepEqual(two.worlds.map((w) => Number(w.p.toFixed(4))), [0.42, 0.28, 0.18, 0.12]); assert.equal(two.home, 'Izmir');
});
test('the same desk gives the same worlds', () => assert.deepEqual(plan(sample, today)!.worlds, all.worlds));
test('what waits for another thing comes only after it, and one outcome changes the next', () => {
  const p = plan(desk([hinge('kabul', '2027-03', 0.4), hinge('git', '2027-04', 0.5, { by: 'ben', if: ['kabul', 0], a: side('Git', { at: 'iskele', city: 'Porto', from: '2027-09' }) }), hinge('is', '2027-05', 0.5, { shifts: [{ id: 'kabul', side: 0, p: 0.2 }, { id: 'kabul', side: 1, p: 0.9 }] })]), now)!;
  for (const w of p.worlds) { const got = w.turns.find((t) => t.id === 'kabul')!.side === 0; assert.equal(w.turns.some((t) => t.id === 'git'), got, w.id); assert.equal(w.moved < NONE, w.turns.some((t) => t.id === 'git' && t.side === 0)); }
  const of = (a: number, b: number) => p.worlds.filter((w) => w.turns.find((t) => t.id === 'kabul')!.side === a && w.turns.find((t) => t.id === 'is')!.side === b).reduce((s, w) => s + w.p, 0); near(of(0, 0) / (of(0, 0) + of(0, 1)), 0.2); near(of(1, 0), 0.6 * 0.9); near(p.hinges.find((h) => h.id === 'git')!.comes, 0.4); assert.equal(p.away, 'Porto');
});
test('a month written for all of them is not told in the world it is not true of', () => {
  const months = monthsFrom(now), at = months[4], line = (text: string) => ({ text, at: 'ev' as const, with: [] }), list = [hinge('git', at, 0.5, { by: 'ben', a: side('Zürih’e git', { city: 'Zürih' }), b: side('Ankara’da kal') })], p = desk(list); p.hinges!.ground.city = 'Ankara'; p.hinges!.life = { months: { [months[2]]: line('Zürih’teki hocaya yazdın.'), [months[6]]: line('Zürih’te ev aradın.'), [months[7]]: line('Bavulunu topladın.'), [months[8]]: line('Annenle uzun uzun konuştun.') }, ways: {}, folk: {} } as never;
  const seen = (w: World) => w.months.flatMap((m, h) => m.filter((b) => b.k === 'satir').map(() => h)).filter((h) => [2, 6, 7, 8].includes(h)), all = plan(p, now)!.worlds, went = all.find((w) => w.city === 'Zürih')!, stayed = all.find((w) => !w.city)!; assert.deepEqual(seen(went), [2, 6, 7, 8]); assert.deepEqual(seen(stayed), [2, 8]);
});
test('a course or a savings account makes no world of its own', () => {
  const p = plan(desk([hinge('is', '2027-02', 0.6, { size: 3 }), hinge('kurs', '2027-03', 0.5, { size: 1 })]), now)!; assert.equal(p.worlds.length, 2); assert.ok(p.worlds.every((w) => w.turns.length === 2), 'it is still in every one of them'); near(p.worlds[0].p, 0.6);
  assert.equal(plan(desk([hinge('kurs', '2027-03', 0.5, { size: 1 })]), now)!.worlds.length, 2, 'where there is nothing else it does'); const list = [hinge('x', '2027-02', 0.5, { by: 'ben' }), hinge('y', '2027-03', 0.5, { if: ['x', 0] })]; assert.equal(weighs(list[0], list), true); assert.equal(weighs(list[0], [list[0]]), false);
});
const played = (p: Profile, yes: boolean, id = 'oyun'): Profile => { const w = plan(p, today)!, g = new Walk(w, w.worlds[0], 0, 7); for (let q = g.next(); q; q = g.next()) g.choose(q, yes, today); return { ...p, items: [...p.items, { id, kind: 'plays', title: 'Dünyanda oynadın', src: 'Oyun', text: '', at: new Date(today).toISOString(), links: [], picks: [...g.picks] }] }; };
test('what they choose moves the echo, and a game that is deleted is forgotten', () => {
  const none = lean(sample, today), mine = sample.hinges!.list.filter((h) => h.by === 'ben'), up = lean(played(sample, true), today), down = lean(played(sample, false), today); assert.equal(none.n, 0); assert.ok(up.n > 0 && mine.length > 0); assert.equal(picksOf(played(sample, true)).length, 1);
  for (const x of picksOf(played(sample, true))[0].picks!) { const h = mine.find((m) => 'uc.' + m.id === x.d)!; assert.ok(chance(h, new Map(), up) > chance(h, new Map(), none), x.d); assert.ok(chance(h, new Map(), down) < chance(h, new Map(), none), x.d); }
  const back = played(sample, true); assert.deepEqual(plan({ ...back, items: back.items.filter((n) => n.id !== 'oyun') }, today)!.worlds, all.worlds);
  // What they really did counts for more than what they chose in play, and only what was theirs to decide.
  const bold = hinge('atla', '2027-05', 0.5, { by: 'ben', bold: 1 }), shut = (by: Hinge['by']) => desk([bold], { hinges: { ...desk([bold]).hinges!, shut: [{ id: 'once', ask: '', name: '', was: 0, p: 0.5, at: now, by, q: 0.5, bold: 1, work: 0 }] } }); assert.ok(chance(bold, new Map(), lean(shut('ben'), now)) > 0.55); assert.equal(chance(bold, new Map(), lean(shut('baska'), now)), 0.5);
});
test('a world stepped into asks for their own choices only, before it says what it expected', () => {
  for (const w of [all.worlds[0], all.worlds.at(-1)!]) for (const h of [0, 4]) for (const seed of [1, 2, 3]) { const g = new Walk(all, w, h, seed); let last = -1, n = 0; for (let q = g.next(); q; q = g.next()) { assert.equal(all.hinges.find((x) => x.id === q!.id)!.by, 'ben'); assert.ok(q.h >= last && q.p > 0 && q.p < 1); last = q.h; assert.notEqual(q.yes.at, q.no.at, q.id + ' at one door'); const s = g.choose(q, (n + seed) % 2 === 0, today); assert.doesNotMatch([q.ask, ...q.news, s.did, ...s.then].join(' '), /undefined|NaN/); n++; } assert.ok(n > 0 && n <= g.most + 0.5); assert.equal(g.picks.length, n); }
});
test('how sure it is is said in words, and what has ended is counted', () => {
  const h = { a: side('Evet'), b: side('Hayır') }; assert.deepEqual([0.95, 0.75, 0.6, 0.5, 0.42, 0.2].map((p) => holds(h, p)).map((x) => x.sure + ' ' + x.name), ['Neredeyse kesin Evet', 'Büyük ihtimalle Evet', 'Biraz daha olası Evet', 'Başa baş Evet ya da Hayır', 'Biraz daha olası Hayır', 'Büyük ihtimalle Hayır']); assert.equal(whenOf('2027-01-15'), '15 Ocak'); assert.equal(whenOf('2027-06'), 'Haziran 2027');
  const s = (p: number) => ({ id: 'q' + p, ask: '', name: '', was: 0 as const, p, at: now, by: 'baska' as const, q: p, bold: 0, work: 0 }), k = known(desk([], { hinges: { ...desk([]).hinges!, shut: [s(0.8), s(0.3)] } })); assert.deepEqual([k.n, k.hit], [2, 1]);
});
test('the sample lives inland and may move to the sea', () => { const l = listen(sample, today), [here, there] = villagesOf(homeCity(sample, l), all.away); assert.ok((INLAND as readonly string[]).includes(here)); assert.ok((SEA as readonly string[]).includes(there)); for (const [a, b] of [['İzmir', 'İstanbul'], ['Ankara', 'Konya'], ['', '']]) assert.notEqual(...(villagesOf(a, b) as [string, string])); });

// ── the village ───────────────────────────────────────────────────────────────────────
const { field, calibration, commons, world } = planet(), day = worldDayIndex(worldClock(WORLD_EPOCH), today);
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
test('every picture of all of these worlds, in every village they may be lived in', () => {
  let n = 0; const cuts = new Set<string>(); for (const of of [[i0, s0], [i0, i1], [s0, s1]]) for (const w of all.worlds) for (let t = 0; t < LAST + 1; t += 0.06) { const s = shot(w, t, [of[0].land, of[1].land], all); cuts.add(s.cut); sound(s, of, `${of[s.land].cell} ${w.id} ${t.toFixed(2)} ${s.cut}`); n++; } assert.ok(n > 2000, String(n)); assert.ok(cuts.size >= 5, [...cuts].join());
});
test('what is told on foot is seen on foot', () => {
  const life = (text: string) => ({ months: { '2026-12': { text, with: ['Nil'], at: 'kafe' as const } }, ways: {} }), see = (text: string, of = [i0, s0]) => { const d = desk([hinge('is', '2027-02', 0.5)]), p = plan({ ...d, hinges: { ...d.hinges!, life: life(text) } }, now)!, w = p.worlds[0], out = [0.7, 0.85, 0.97].map((t) => shot(w, t, [of[0].land, of[1].land], p)); for (const s of out) sound(s, of, text); return out.at(-1)!; };
  for (const x of ['Nil’le sahilde yürüdünüz.', 'Bir sabah koştun.', 'Çarşamba akşamı Nil’le tırmandınız.', 'You walked home with Nil.', 'You ran before work.']) for (const of of [[i0, s0], [i1, s1], [s0, i0], [s1, i1]]) { const s = see(x, of); assert.equal(s.cut, 'yaya', x); assert.ok(s.cast.some((a) => a.who === 'p0'), x); }
  for (const x of ['Projeyi Nil’le yürüttünüz.', 'Koşulları konuştunuz.', 'You ran out of milk.', 'You were running late.']) assert.notEqual(see(x).cut, 'yaya', x);
});
test('somebody who has no world yet is in the village all the same, alone', () => { for (const x of lands) for (const t of [0, 3, 9]) { const s = alone(x.land, t); assert.equal(s.cast.length, 1); sound(s, [x], x.cell + ' alone'); } });
test('a body stands a little way off from both doors it is asked to choose between, and can walk to them', () => {
  for (const { cell, land } of lands) for (const [a, b] of [['kampus', 'is'], ['dukkan', 'is'], ['iskele', 'ev'], ['sahne', 'kafe'], ['yeni', 'is'], ['ev', 'kafe']] as const) {
    const A = doorOf(land, a), B = doorOf(land, b), p = land.stand(A, B), why = cell + ' ' + a + '/' + b; assert.ok(!blocked(land.graph, p), why); assert.ok(land.height(p.x, p.y) > 0, why); assert.ok(gap(A, B) > 4.2, why + ' one door');
    for (const q of [A, B]) assert.ok(land.way(p, q).length >= 2 && land.way(p, q).every((x) => Number.isFinite(x.x + x.y)), why);
    const up = wanted(land, 'is', [a, b]); assert.equal(new Set(up.map((x) => x.site.key)).size, up.length, why + ' two houses on one spot');
  }
});
test('every entry of the five-year film is a picture', () => {
  const who = named(film), cities = citiesOf(film), of = [s0, i0], both: [Land, Land] = [s0.land, i0.land]; assert.ok(film.frames.length > 100); const seen = new Set<string>();
  sound(above(film, who, 1, both, cities), of, 'above'); film.frames.forEach((_, i) => { for (const sec of [0, 1.3, 2.6]) { const s = scene(film, who, i, sec, 2.7, both, cities); seen.add(s.cut); sound(s, of, `film ${i} ${sec} ${s.cut}`); } }); assert.ok(seen.size >= 7, [...seen].join());
});
