/**
 * The worlds of one person, and the village they are lived in (C174, C180).
 *
 * THE WORLDS. Nobody who told nothing has one. What waits for another thing comes only after it, the same desk gives the same worlds,
 * tomorrow as well as today, and what they decide themselves, in play or for real, moves the leaning. A game that is deleted is forgotten.
 * How often things happen in them, and how the twenty are chosen, is in `yasanan.test.mts`.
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
import type { Hinge, Kit, Line, Side } from '../src/app/(village)/dashboard/hinges';
import { empty, example, type Profile } from '../src/app/(village)/dashboard/memory';
import { DAYS, lasts, lived, NOT, startOf, type Beat, type Lived, type World } from '../src/app/(village)/dashboard/lived';
import { KINDS } from '../src/app/(village)/dashboard/rates';
import { SAY } from '../src/app/(village)/dashboard/says';
import { Walk, WRITES } from '../src/app/(village)/dashboard/stepin';
import { chance, holds, homeCity, known, lean, picksOf, plan, weighs, whenOf } from '../src/app/(village)/dashboard/worlds';
import { gap, INLAND, Land, SEA, SPOTS, villagesOf } from '../src/app/(village)/dashboard/land';
import { alone, shot, wanted, doorOf, type Shot } from '../src/app/(village)/dashboard/scenes';
import { above, citiesOf, named, scene } from '../src/app/(village)/dashboard/life/scene';
import type { Film } from '../src/app/(village)/dashboard/life/story';
import { NOW, planOf } from './yasanan.fixture.mts';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { planet } = await import('../src/lib/planet');

const file = (p: string) => JSON.parse(readFileSync(new URL('../public/life/' + p, import.meta.url), 'utf8'));
const film = file('kerem.json') as Film, now = Date.parse('2026-12-28T12:00:00Z'), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ' + b);

// ── the worlds ────────────────────────────────────────────────────────────────────────
const sample = example(), today = Date.now(), all = plan(sample, today)!, few = 3000, live = (p: Profile, at = now): Lived => lived(plan(p, at)!, at, 1, few), L = lived(all, today, 1, few);
const side = (name: string, x: Partial<Side> = {}): Side => ({ name, then: name + ' oldu.', at: 'ev', ...x }), hinge = (id: string, when: string, p: number, x: Partial<Hinge> = {}): Hinge => ({ id, ask: id + ' olur mu?', by: 'baska', when, a: side(id + ' evet', { at: 'is' }), b: side(id + ' hayır'), p, shifts: [], with: [], why: '', first: '', bold: 0, work: 0, on: [{ page: 's', quote: 'Söyledi.' }], ...x });
/** Somebody invented, with these things open in their life. */
const desk = (list: Hinge[], more: Partial<Profile> = {}): Profile => ({ ...empty('Lale'), items: [{ id: 's', kind: 'journal', story: true, title: 'Geçmişim', text: 'Söyledi.', src: 'El ile', at: new Date(now).toISOString(), links: [] }], hinges: { at: now, of: 'x', pages: ['s'], ground: { days: 'kampus', city: 'Izmir', pair: false, kids: 0, near: ['Nil'] }, list, shut: [] }, ...more });
test('nobody who told nothing has a world, and none is made up where nothing is open', () => { assert.equal(plan(empty('Ben'), now), null); assert.equal(plan(desk([]), now), null); assert.equal(plan(desk([hinge('uzak', '2028-05', 0.5)]), now), null); const x = desk([hinge('is', '2027-02', 0.5)]); assert.ok(plan(x, now)); assert.equal(plan({ ...x, deaf: { 'uc.is': now } }, now), null, 'one they took off is not so'); });
test('the ways it can go are a whole, the likeliest first, and every world says what is its own', () => {
  assert.equal(L.shown.length, 20); assert.equal(new Set(L.shown.map((w) => w.id)).size, 20); L.stories.forEach((s, i) => assert.ok(!i || s.share <= L.stories[i - 1].share)); const sum = L.stories.reduce((a, s) => a + s.share, 0); assert.ok(sum > 0.8 && sum <= 1, String(sum));
  for (const s of L.stories) assert.doesNotMatch(s.name, /undefined|NaN|%|—|,$/); for (const w of [...L.shown, ...L.rare.map((r) => r.world)]) { assert.ok(w.name); assert.doesNotMatch([w.name, w.sub, w.says, ...w.film.map((b) => b.text ?? '')].join(' '), /undefined|NaN|%|—/); assert.ok(w.mood.every((m) => m >= 0 && m <= 100)); assert.ok(w.film.every((b, i) => b.s > 0 && b.day >= 0 && b.day < DAYS && (!i || b.day >= w.film[i - 1].day))); assert.ok(w.turns.every((t, i) => !i || t.day >= w.turns[i - 1].day)); }
  const two = live(desk([hinge('a', '2027-02', 0.7), hinge('b', '2027-03', 0.6)])); assert.deepEqual(two.stories.map((s) => s.name), ['a evet oldu. b evet oldu.', 'a evet oldu. b hayır oldu.', 'a hayır oldu. b evet oldu.', 'a hayır oldu. b hayır oldu.']); two.stories.forEach((s, i) => assert.ok(Math.abs(s.share - [0.42, 0.28, 0.18, 0.12][i]) < 0.04, s.name + ' ' + s.share)); assert.equal(plan(desk([hinge('a', '2027-02', 0.7)]), now)!.home, 'Izmir');
});
test('the same desk gives the same worlds, and what waits in one of them is still there tomorrow', () => {
  const again = lived(plan(sample, today)!, today, 1, few), plain = (x: Lived) => JSON.stringify([x.stories, x.rare, x.often]); assert.equal(plain(again), plain(L));
  // What nobody told of falls on the same day of the calendar when it is looked at a day later.
  const p = desk([hinge('is', '2027-04', 0.5)]), days = (at: number) => { const x = live(p, at).lives, out = new Map<string, number>(); for (let w = 0; w < 300; w++) { const log: { day: number; k: number; t: number }[] = []; x.live(w, log); for (const e of log) if (e.day > 14 && e.day < 60) out.set(w + '.' + e.k + '.' + (e.day + Math.round((at - now) / 864e5)), 1); } return out; }, a = days(now), b = days(now + 864e5), kept = [...a.keys()].filter((k) => b.has(k) || b.has(k.replace(/\d+$/, (d) => String(+d + 1))) || b.has(k.replace(/\d+$/, (d) => String(+d - 1)))).length; assert.ok(a.size > 200, String(a.size)); assert.ok(kept / a.size > 0.7, kept + ' of ' + a.size);
});
test('what waits for another thing comes only after it, and one outcome changes the next', () => {
  const p = desk([hinge('kabul', '2027-01-20', 0.4), hinge('git', '2027-02', 0.5, { by: 'ben', if: ['kabul', 0], a: side('Git', { at: 'iskele', city: 'Porto', from: '2027-03' }) }), hinge('is', '2027-05', 0.5, { shifts: [{ id: 'kabul', side: 0, p: 0.2 }, { id: 'kabul', side: 1, p: 0.9 }] })]), x = live(p), at = (id: string) => x.lives.ends.findIndex((e) => e.x.id === id), n = { got: 0, both: 0, no: 0, not: 0, git: 0 };
  for (let w = 0; w < few; w++) { const got = x.lives.side(w, at('kabul')) === 1, is = x.lives.side(w, at('is')) === 1; assert.equal(x.lives.side(w, at('git')) !== 0, got); if (got) { n.got++; n.both += Number(is); n.git += Number(x.lives.side(w, at('git')) === 1); } else { n.no++; n.not += Number(is); } }
  for (const [is, want] of [[n.got / few, 0.4], [n.both / n.got, 0.2], [n.not / n.no, 0.9], [n.git / n.got, 0.5]]) assert.ok(Math.abs(is - want) < 0.05, is + ' ' + want); assert.equal(plan(p, now)!.away, 'Porto'); near(plan(p, now)!.hinges.find((h) => h.id === 'git')!.comes, 0.4);
  for (const w of x.shown) { const went = w.turns.find((t) => t.id === 'git'), k = w.turns.find((t) => t.id === 'kabul')!; assert.equal(w.moved < NOT, went?.side === 0); if (went) assert.ok(went.day > k.day); assert.equal(w.film.some((b) => b.k === 'gidis'), went?.side === 0 && w.moved < DAYS); }
});
const line = (text: string, x: Partial<Line & { on: string }> = {}): Line & { on?: string } => ({ text, at: 'ev', with: [], ...x }), kit = (days: (Line & { on?: string })[]): Kit => ({ at: now, of: '', days, may: {}, met: [], outs: [] });
test('a day written for all of them is not told in the world it is not true of, and one that has a date keeps it', () => {
  const p = desk([hinge('git', '2027-01-12', 0.5, { by: 'ben', a: side('Zürih’e git', { city: 'Zürih', at: 'iskele' }), b: side('Ankara’da kal') })]); p.hinges!.ground.city = 'Ankara'; p.hinges!.kit = kit([line('Zürih’teki hocaya yazdın.'), line('Bavulunu topladın.'), line('Annenle uzun uzun konuştun.'), line('Yılbaşını evde karşıladınız.', { on: '2027-01-01' })]);
  const seen = (w: World) => w.film.filter((b) => b.k === 'satir').map((b) => b.text!), all = live(p).shown, went = all.filter((w) => w.city === 'Zürih'), stayed = all.filter((w) => !w.city); assert.ok(went.length && stayed.length);
  assert.ok(went.some((w) => seen(w).includes('Zürih’teki hocaya yazdın.'))); assert.ok(stayed.every((w) => !seen(w).some((x) => /Zürih|Bavul/.test(x)))); assert.ok(stayed.some((w) => seen(w).includes('Annenle uzun uzun konuştun.'))); for (const w of all) assert.equal(w.film.find((b) => b.text?.startsWith('Yılbaşını'))?.day, 4);
});
test('a course or a savings account makes no story of its own', () => {
  const p = live(desk([hinge('is', '2027-02', 0.6, { size: 3 }), hinge('kurs', '2027-03', 0.5, { size: 1 })])); assert.deepEqual(p.stories.map((s) => s.name), ['is evet oldu.', 'is hayır oldu.']); assert.ok(p.shown.every((w) => w.turns.length === 2), 'it is still in every one of them'); assert.ok(Math.abs(p.stories[0].share - 0.6) < 0.04);
  assert.equal(live(desk([hinge('kurs', '2027-03', 0.5, { size: 1 })])).stories.length, 2, 'where there is nothing else it does'); assert.ok(live(desk([hinge('uzak', '2027-09', 0.5)])).stories.every((s) => !/uzak/.test(s.name)), 'nor does what is known only after what is seen'); const list = [hinge('x', '2027-02', 0.5, { by: 'ben' }), hinge('y', '2027-03', 0.5, { if: ['x', 0] })]; assert.equal(weighs(list[0], list), true); assert.equal(weighs(list[0], [list[0]]), false);
});
const played = (p: Profile, yes: boolean, id = 'oyun'): Profile => { const w = plan(p, today)!, x = lived(w, today, 1, few), g = new Walk(w, x, x.shown[0], 0); for (let q = g.next(); q; q = g.next()) g.choose(q, yes, today); return { ...p, items: [...p.items, { id, kind: 'plays', title: 'Dünyanda oynadın', src: 'Oyun', text: '', at: new Date(today).toISOString(), links: [], rehearsal: 'intent', picks: [...g.picks] }] }; };
test('only stated intentions move the echo, and a game that is deleted is forgotten', () => {
  const legacy = played(sample, true);
  delete legacy.items.find(n => n.id === 'oyun')!.rehearsal;
  assert.equal(picksOf(legacy).length, 0);
  assert.deepEqual(plan(legacy, today)!.hinges, all.hinges);
  const none = lean(sample, today), mine = [WRITES, ...sample.hinges!.list.filter((h) => h.by === 'ben')], up = lean(played(sample, true), today), down = lean(played(sample, false), today); assert.equal(none.n, 0); assert.ok(up.n > 0 && mine.length > 0); assert.equal(picksOf(played(sample, true)).length, 1);
  for (const x of picksOf(played(sample, true))[0].picks!) { const h = { ...mine.find((m) => 'uc.' + m.id === x.d)!, shifts: [] }; assert.ok(chance(h, new Map(), up) > chance(h, new Map(), none), x.d); assert.ok(chance(h, new Map(), down) < chance(h, new Map(), none), x.d); }
  const back = played(sample, true); assert.deepEqual(plan({ ...back, items: back.items.filter((n) => n.id !== 'oyun') }, today)!.hinges, all.hinges);
  // What they really did counts for more than what they chose in play, and only what was theirs to decide.
  const bold = hinge('atla', '2027-05', 0.5, { by: 'ben', bold: 1 }), shut = (by: Hinge['by']) => desk([bold], { hinges: { ...desk([bold]).hinges!, shut: [{ id: 'once', ask: '', name: '', was: 0, p: 0.5, at: now, by, q: 0.5, bold: 1, work: 0 }] } }); assert.ok(chance(bold, new Map(), lean(shut('ben'), now)) > 0.55); assert.equal(chance(bold, new Map(), lean(shut('baska'), now)), 0.5);
});
test('a world stepped into asks for their own choices only, before it says what it expected', () => {
  let wrote = 0; for (const w of [...L.shown.slice(0, 6), ...L.rare.map((r) => r.world)]) for (const day of [0, 40]) for (const first of [true, false]) {
    const g = new Walk(all, L, w, day), most = g.most; let last = -1, n = 0;
    for (let q = g.next(); q; q = g.next()) { if (q.id === WRITES.id) wrote++; else assert.equal(all.hinges.find((x) => x.id === q!.id)!.by, 'ben'); assert.ok(q.day >= last && q.p > 0 && q.p < 1); last = q.day; assert.notEqual(q.yes.at, q.no.at, q.id + ' at one door'); const s = g.choose(q, (n % 2 === 0) === first, today); assert.ok(s.then.length); assert.doesNotMatch([q.ask, ...q.news, s.did, ...s.then].join(' '), /undefined|NaN/); for (const k of KINDS) if (k.hard) assert.ok(!q.news.some((x) => x.endsWith(k.name + '.')), 'nothing hard is sprung on them: ' + k.name); n++; assert.ok(n < 12); }
    assert.ok(most > 0 || !n); assert.equal(g.picks.length, n); assert.ok(g.rest().length <= 3);
  } assert.ok(wrote > 0, 'somebody they met is written to or not');
});
test('what they choose changes what hangs on it, and nothing else', () => {
  const p = desk([hinge('kabul', '2027-01-20', 0.5), hinge('git', '2027-02-10', 0.5, { by: 'ben', if: ['kabul', 0], a: side('Git', { at: 'kampus' }), b: side('Kal') }), hinge('para', '2027-03-10', 0.5)]), pl = plan(p, now)!, x = lived(pl, now, 1, few), w = x.shown.find((y) => y.turns.find((t) => t.id === 'kabul')?.side === 0)!; const go = (yes: boolean) => { const g = new Walk(pl, x, w, 0), said: string[] = []; for (let q = g.next(); q; q = g.next()) { said.push(...q.news); if (q.id === 'git') g.choose(q, yes, now); else g.choose(q, false, now); } return [...said, ...g.rest()].filter((s) => /kabul|para/.test(s)); }; assert.deepEqual(go(true), go(false)); assert.equal(go(true).length, 2);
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
test('somebody of whom only two things are known has six kinds of picture in each world all the same', () => {
  for (const [n, p] of [['okul', planOf({ days: 'kampus', age: 22, studies: true, works: false, love: 'yok' }, [hinge('yuksek', '2027-02-10', 0.4)])], ['yalniz', planOf({ days: 'ev', age: 60, works: false, near: [] }, [hinge('kredi', '2027-01-20', 0.65)])]] as const) for (const w of lived(p, NOW, 1, few).shown) { const f = new Set(w.film.map((_, i) => shot(w, startOf(w, i) + 0.5, [i0.land, s0.land], p, NOW).cut)); assert.ok(f.size >= 6, n + ' ' + w.no + ' ' + [...f].join()); }
});
test('every picture of all of these worlds, in every village they may be lived in', () => {
  // 7 of `URUN.md`: six kinds of picture in each of the twenty, fourteen in all of them.
  const forms = L.shown.map((w) => new Set(w.film.map((_, i) => shot(w, startOf(w, i) + 0.5, [i0.land, s0.land], all, today).cut))); for (const [i, f] of forms.entries()) assert.ok(f.size >= 6, L.shown[i].no + ' ' + [...f].join()); assert.ok(new Set(forms.flatMap((f) => [...f])).size >= 14, [...new Set(forms.flatMap((f) => [...f]))].join());
  let n = 0; const cuts = new Set<string>(), list = [...L.shown.slice(0, 12), ...L.rare.map((r) => r.world)]; for (const of of [[i0, s0], [i0, i1], [s0, s1]]) for (const w of list) for (let t = 0; t < lasts(w); t += 1.7) { const s = shot(w, t, [of[0].land, of[1].land], all, today); cuts.add(s.cut); sound(s, of, `${of[s.land].cell} ${w.id} ${t.toFixed(1)} ${s.cut}`); n++; } assert.ok(n > 2000, String(n)); assert.ok(cuts.size >= 9, [...cuts].join());
});
/** One world with one thing in it, on the day and after it. */
const only = (what: string, x: Partial<Beat> = {}): World => { const day = { s: 6, day: 9, at: KINDS.find((k) => k.id === what)?.at ?? ('kafe' as const), with: [] as string[], k: 'olay' as const, what, text: SAY[what]?.[0][0] ?? 'Bir akşam çıktınız.', ...x }; return { ...L.shown[0], film: [{ k: 'sabah', s: 3, day: 0, at: 'ev', with: [] }, day, { ...day, day: 16, then: true, text: SAY[what]?.[0][1] ?? 'Sonra dağıldınız.' }], work: L.shown[0].work.map(() => 'is' as const) }; };
test('everything that can happen without being told of is a picture in every village, on its day and after it, with and without somebody beside them', () => {
  const kinds = [...KINDS.map((k) => k.id), 'tanis', 'etkinlik'], forms = new Set<string>(); for (const what of kinds) for (const of of [[i0, s0], [i1, s1], [s0, i0], [s1, i1]]) for (const beside of [[], all.pals.slice(0, 1).map((x) => x.name), all.pals.slice(0, 3).map((x) => x.name)]) { const w = only(what, { with: beside }); for (const i of [1, 2]) for (const at of [0.05, 1.4, 3.1, 5.6]) { const s = shot(w, startOf(w, i) + at, [of[0].land, of[1].land], all, today); forms.add(s.cut); sound(s, of, `${what} ${i} ${at} ${of[0].cell} ${beside.length}`); } } assert.ok(forms.size >= 10, [...forms].join());
});
test('what is told on foot is seen on foot', () => {
  const see = (text: string, of = [i0, s0]) => { const d = desk([hinge('is', '2027-03', 0.5)]), p = plan({ ...d, hinges: { ...d.hinges!, kit: kit([line(text, { with: ['Nil'], at: 'kafe', on: '2027-01-03' })]) } }, now)!, w = lived(p, now, 1, 400).shown[0], i = w.film.findIndex((b) => b.text === text); assert.ok(i >= 0, text); const out = [0.4, 1.9, 3.4].map((t) => shot(w, startOf(w, i) + t, [of[0].land, of[1].land], p, now)); for (const s of out) sound(s, of, text); return out.at(-1)!; };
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
