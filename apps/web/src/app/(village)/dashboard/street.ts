/**
 * A moment of a move, as it is seen in the village (C159). What stands, who is where and what the sky is like come from `days.ts` and `climate.ts`
 * and from nothing else: this file only says where in the village each of them is. A city by the sea is the village by the sea, and the city moved to
 * is the other village. The same moment is always the same picture, on a telephone and on a desk alike; what a machine cannot keep up with is drawn
 * less finely and is never another thing.
 */
import { benchSeat } from '@echo/planet';
import { lot, type Air, type Kind, type Town } from './climate';
import { along, inWords, stateAt, type Life, type Place, type State } from './days';
import { dir, from, gap, walk, Land, type Eye, type Site, type V } from './land';
import { seatAt, sits, stepSeat, TABLE, turnOf, type Actor, type Build, type Shot } from './scenes';
import { either } from './tongue';

/** The houses there are to live in, each of what is built with where such weather is: stone under tiles, plaster under slates, timber under a steep roof, and reed. */
export const HOUSES = ['evtas', 'evsiva', 'evahsap', 'evsaz'] as const;
export type House = (typeof HOUSES)[number];
const BUILT: Record<Kind, House> = { akdeniz: 'evtas', kurak: 'evtas', marmara: 'evtas', okyanus: 'evsiva', karasal: 'evsiva', soguk: 'evahsap', tropik: 'evsaz', muson: 'evsaz', ilik: 'evsaz' };
/** Which house it is goes by the city, and for a second one in the same city by its own name: the way one lives it does not change it, nor does what one earns. */
export function houseOf(l: Life, which: 'eski' | 'yeni'): House { const a = BUILT[l.plan.from.kind]; if (which === 'eski') return a; if (!l.plan.same) return BUILT[l.plan.to.kind]; const rest = HOUSES.filter((h) => h !== a && h !== 'evsaz'); return rest[Math.floor(lot('ev/1/' + l.plan.id) * rest.length)]; }
/** Too cold, too wet or too dark to sit outside. Under a roof of cloth the rain and the dark are no matter. */
export const inside = (a: Air, roof = false) => a.kind === 'kar' || a.snow > 0.3 || a.warm < (roof ? 4 : 9) || (!roof && (a.fall > 0 || a.light > 0.755 || a.light < 0.245));
const siteOf = (land: Land, p: Place): Site => land.site(p === 'yeni' ? 'yeni' : p === 'is' ? 'is' : p === 'kafe' ? 'kafe' : 'ev');
/** Where each of them has the new home: in another village it is where a first home stands. */
const homeAt = (l: Life, land: Land, which: 'eski' | 'yeni'): Site => siteOf(land, which === 'yeni' && l.plan.same ? 'yeni' : 'eski');
const bench = (land: Land): { at: V; to: number } => { const b = land.plan.benches[0], p = b ? benchSeat(land.plan, b, 0) : { ...land.door(land.site('kafe')), heading: land.site('kafe').facing }; return { at: { x: p.x, y: p.y }, to: p.heading }; };
const spot = (l: Life, land: Land, p: Place): V => (p === 'iskele' ? land.leave().in : p === 'meydan' ? (() => { const b = bench(land); return { x: b.at.x + Math.cos(b.to) * 0.9, y: b.at.y + Math.sin(b.to) * 0.9 }; })() : p === 'eski' || p === 'yeni' ? land.door(homeAt(l, land, p), 0.9) : from(siteOf(land, p), siteOf(land, p).depthM / 2 + 1.5, 0.9));
const long = (w: V[]) => w.reduce((s, p, i) => (i ? s + gap(p, w[i - 1]) : 0), 0);
/** Something that lies about: it has a place and takes none of the old foundations. */
const thing = (form: 'kutular' | 'bavul', at: V, to: number): Build => ({ form, g: 1, site: { key: form + Math.round(at.x * 10) + '.' + Math.round(at.y * 10), x: at.x, y: at.y, facing: to, depthM: 0, widthM: 0, door: 0 } });
/** What stands in the village at that moment. */
export function stands(l: Life, s: State, land: Land): Build[] {
  const put = (form: string, site: Site): Build => ({ form, site, g: 1 }), here = !l.plan.same && s.clock.id === l.plan.to.id && l.way === 'tasin' ? 'yeni' : 'eski', out: Build[] = [put(houseOf(l, here), homeAt(l, land, here))];
  if (l.plan.same) out.push(put(houseOf(l, 'yeni'), land.site('yeni'))); if (l.friends.length && s.clock.id === l.plan.from.id) out.push(put('kafe', land.site('kafe')));
  // An office is there where one is known of, whether or not anybody is at it.
  if (here === 'eski' ? l.works || (l.plan.same && !!l.plan.work) : !!l.plan.work) out.push(put('is', land.site('is')));
  if (s.packed || s.boxes) { const e = homeAt(l, land, s.packed ? 'eski' : 'yeni'), side = e.door > 0 ? 1 : -1; out.push(thing('kutular', from(e, e.depthM / 2 + 1.1, e.door + side * 1.25), e.facing)); }
  return out;
}
/** Metres a second on foot, as fast as it can be shown without running. */
export const PACE = 2.1;
/** How many seconds of the screen a while of it takes. */
export function lasts(l: Life, at: number, land: Land | null): number { const s = stateAt(l, at), g = s.leg; return g.road && land ? Math.max(4, long(land.way(spot(l, land, g.road[0]), spot(l, land, g.road[1]))) / PACE) : g.doing === 'uyku' || g.doing === 'gece' ? 2 : g.doing === 'yolda' ? 4 : 5; }
/** Where, out of the two villages, a moment of it is: the second is the city moved to. */
export const villageOf = (l: Life, s: State): 0 | 1 => (!l.plan.same && l.way === 'tasin' && s.clock.id === l.plan.to.id ? 1 : 0);
/** One moment. Nothing where the village it is in is not built yet: another place is never shown for it. */
export function street(l: Life, at: number, lands: readonly [Land, Land | null]): Shot | null {
  const s = stateAt(l, at), n = villageOf(l, s), land = lands[n]; if (!land) return null; const w = inWords(l, at), g = s.leg, sky = w.air ?? inWords({ ...l, way: 'kal' }, at).air!, sec = along(g, at) * lasts(l, at, land), f = sec / 3.7;
  const base = { id: l.way + l.plan.id, land: n, build: stands(l, s, land), hour: sky.light, mood: 78, slide: g.road ? 0 : 0.7 * (along(g, at) - 0.5), signs: [] as Shot['signs'], air: sky }, home = homeAt(l, land, s.home ?? 'yeni');
  const seat = (e: Site, cut: string, cast: Actor[], signs: Shot['signs'] = []): Shot => ({ ...base, cut, cast, signs, eye: land.eye('masa' + e.key, from(e, e.depthM / 2 + TABLE, 0), e.facing, [4.4, 2.9], [9, 7.5, 6], 2.5, 1, [0.95, -0.95, 0.6, -0.6, 1.2, -1.2]) }), front = (e: Site, cut: string, cast: Actor[], text = ''): Shot => ({ ...base, cut, cast, signs: text ? [{ text, at: e, up: 5.4 }] : [], eye: land.eye('sabah' + e.key, from(e, e.depthM / 2 + 1.8, 0), e.facing, [5.2, 3.3], [10, 8.5, 7]) });
  if (g.road) {
    const road = land.way(spot(l, land, g.road[0]), spot(l, land, g.road[1])), all = long(road), m = along(g, at) * all, p = walk(road, m), done = m >= all - 0.02, me: Actor = { who: 'me', at: p, to: p.to, act: done ? 'stand' : 'walk', go: done ? 0 : 1, tag: true, ...(g.bag ? { load: 'left' as const } : {}) }, ends = [g.road[0], g.road[1]].map((x) => spot(l, land, x)), near = gap(p, ends[1]) < 6 ? 1 : gap(p, ends[0]) < 6 ? 0 : null, place = near === null ? null : g.road[near];
    // At a door one is watched from in front of it; on the way, from behind.
    if (place && place !== 'iskele' && place !== 'meydan') return { ...front(place === 'eski' || place === 'yeni' ? homeAt(l, land, place) : siteOf(land, place), 'kapi' + near, [me]) }; if (place === 'iskele') return { ...base, cut: 'iskele', cast: [me], eye: dock(land) };
    return { ...base, cut: 'yolda' + Number(m > all / 2), cast: [me], eye: follow(land, base.build, p, Math.floor(m / 2.5)) };
  }
  if (g.doing === 'yolda') return { ...base, cut: 'yok', cast: [], eye: dock(land) };
  if (g.doing === 'uyku') return front(home, 'uyku', [], either('Asleep', 'Uyuyor'));
  if (g.doing === 'gece') return { ...base, cut: 'gece', cast: [], eye: green(land) };
  if (g.doing === 'sofra' || g.doing === 'uzaktan') return inside(sky) ? front(home, 'icerde', [], g.doing === 'sofra' ? either('Inside, at breakfast', 'İçeride kahvaltıda') : either('Inside, working', 'İçeride çalışıyor')) : seat(home, 'sofra', [sits('me', seatAt(home, 1), 0)]);
  if (g.doing === 'ev') { if (inside(sky)) return front(home, 'icerde', [], either('At home', 'Evde')); const c = stepSeat(home); return { ...base, cut: 'ev', cast: [sits('me', { at: from(home, home.depthM / 2 + 0.75, c), to: home.facing }, 0)], eye: land.eye('ev' + home.key, from(home, home.depthM / 2 + 1.6, c * 0.5), home.facing, [4.7, 3], [9, 7.5, 6]) }; }
  if (g.doing === 'is') { const e = land.site('is'); if (inside(sky)) return front(e, 'icerde', [], p2(l, s) ? either('At school', 'Okulda') : either('At work', 'İşte')); return seat(e, 'is', [sits('me', seatAt(e, 1), turnOf(0, 3, f)), sits('u2', seatAt(e, 0), turnOf(1, 3, f), false), sits('u3', seatAt(e, 3), turnOf(2, 3, f), false)]); }
  if (g.doing === 'arkadas') { const e = land.site('kafe'), who = l.friends.slice(0, 3).map((_, i) => 'p' + i); if (inside(sky, true)) return front(e, 'icerde', [], either('Inside, with friends', 'İçeride arkadaşlarıyla')); return seat(e, 'arkadas', [sits('me', seatAt(e, 1), turnOf(0, who.length + 1, f)), ...who.map((x, i) => sits(x, seatAt(e, [0, 3, 2][i]), turnOf(i + 1, who.length + 1, f)))]); }
  if (g.doing === 'topla' || g.doing === 'yerles') { const side = home.door > 0 ? 1 : -1, box = from(home, home.depthM / 2 + 1.1, home.door + side * 1.25), a = land.door(home, 0.7), b = from(home, home.depthM / 2 + 1.5, home.door + side * 0.7), k = (sec / 2.4) % 2, back = k > 1, m = back ? 2 - k : k, p = { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m }, far = m > 0.12 && m < 0.88; return front(home, g.doing, [{ who: 'me', at: p, to: far ? (back ? dir(b, a) : dir(a, b)) : back ? dir(a, b) : dir(p, box), act: far ? 'walk' : 'stand', go: far ? 0.7 : 0, tag: true, ...((g.doing === 'topla') === back ? {} : { load: 'both' as const }) }]); }
  const b = bench(land); return { ...base, build: g.bag ? [...base.build, thing('bavul', { x: b.at.x - Math.sin(b.to) * 0.85, y: b.at.y + Math.cos(b.to) * 0.85 }, b.to)] : base.build, cut: 'meydan', cast: [sits('me', b, 0)], eye: green(land) };
}
/** What they do for a living there is learning. */
const p2 = (l: Life, s: State) => s.home === 'yeni' && l.plan.work?.what === 'okul';
const green = (land: Land): Eye => { const b = bench(land); return land.eye('yalniz', b.at, b.to, [6, 3.8], [12, 9.5, 7.5]); };
const PROPS = ['kutular', 'bavul'];
/** From behind them where that can be seen from; otherwise over the other shoulder, nearer, from ahead or from above. It is looked for again every few steps. */
function follow(land: Land, build: Build[], p: V & { to: number }, step: number): Eye {
  const u = p.to, off = (back: number, side: number): V => ({ x: p.x - Math.cos(u) * back - Math.sin(u) * side, y: p.y - Math.sin(u) * back + Math.cos(u) * side }), free = (q: V) => build.every((b) => PROPS.includes(b.form) || (!Land.within(b.site, q, 0.9) && gap(from(b.site, b.site.depthM / 2 + TABLE, 0), q) > 2.5)), key = [land.centre.x, build.map((b) => b.form + b.site.key), step, u.toFixed(1), p.x.toFixed(0), p.y.toFixed(0)].join();
  let i = seen.get(key); if (i === undefined) { i = VIEWS.findIndex(([back, side, up]) => { const q = off(back, side), way = [0.25, 0.5, 0.75].map((k) => ({ x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k })); return free(q) && way.every((w) => build.every((b) => PROPS.includes(b.form) || !Land.within(b.site, w, 0))) && land.clear(q, up, p, 1.2); }); if (seen.size > 2000) seen.clear(); seen.set(key, i); }
  const [back, side, up] = VIEWS[i < 0 ? VIEWS.length - 1 : i], ahead = back > 0 ? 5 : -1.5; return { from: off(back, side), up, aim: { x: p.x + Math.cos(u) * ahead, y: p.y + Math.sin(u) * ahead }, high: 1.5, half: [6, 3.8] };
}
/** How far behind, how far to the side, how high. */
const VIEWS = [[6.4, 1.5, 3.2], [6.4, -1.5, 3.2], [4.4, 1.2, 2.8], [4.4, -1.2, 2.8], [-6.4, 1.8, 2.6], [-6.4, -1.8, 2.6], [5, 0, 5.2], [3.2, 0.4, 3.4]] as const, seen = new Map<string, number>();
const dock = (land: Land): Eye => { const l = land.leave(), u = l.facing, side = (m: number, a: number): V => ({ x: l.in.x + Math.cos(u) * a - Math.sin(u) * m, y: l.in.y + Math.sin(u) * a + Math.cos(u) * m }); return { from: side(4.6, -6.5), up: 2.6, aim: side(0, 5), high: 1.1, half: [5.6, 3.4] }; };
/** Everybody and everything of it while they walk in it themselves. */
export function streetAround(l: Life, at: number, lands: readonly [Land, Land | null], time: number, /** The friends of the city are at their table. */ met = false): Shot | null {
  const s = stateAt(l, at), n = villageOf(l, s), land = lands[n], w = inWords(l, at); if (!land || !w.air) return null; const sky = w.air, build = stands(l, s, land), cast: Actor[] = [], f = time / 3.7, e = land.site('is'), k = land.site('kafe'), c = land.centre;
  if (build.some((b) => b.form === 'is') && s.leg.doing === 'is') cast.push(sits('u2', seatAt(e, 0), turnOf(0, 2, f), false), sits('u3', seatAt(e, 3), turnOf(1, 2, f), false)); if (met || s.leg.doing === 'arkadas') l.friends.slice(0, 3).forEach((_, i, all) => cast.push(sits('p' + i, seatAt(k, [0, 3, 2][i]), turnOf(i, all.length, f))));
  return { id: l.way + l.plan.id, land: n, cut: 'oyun', build, cast, eye: { from: c, up: 5, aim: c, high: 1, half: [5, 3] }, slide: 0, hour: sky.light, mood: 78, signs: [], air: sky };
}

// ── what a picture is, apart from how it is drawn ─────────────────────────────────────
const mm = (x: number) => Math.round(x * 1000), mdeg = (a: number) => Math.round((((a * 180) / Math.PI) % 360 + 360) % 360 * 1000) % 360000;
export type Thing = { id: string; asset: string; at: [number, number]; yaw: number; pose?: string };
export type Manifest = { key: { life: string; at: number; village: string }; things: Thing[]; air: Record<string, number | string>; signs: string[]; revision: string };
/** The list of what is there, in whole millimetres and in a settled order: two pictures are the same if this is. */
export function manifest(s: Shot, at: number, town: Town | null): Manifest {
  const things: Thing[] = [...s.build.filter((b) => b.g > 0).map((b) => ({ id: 'yer:' + b.site.key + ':' + b.form, asset: b.form, at: [mm(b.site.x), mm(b.site.y)] as [number, number], yaw: mdeg(b.site.facing) })), ...s.cast.map((a) => ({ id: 'kisi:' + a.who, asset: 'kisi', at: [mm(a.at.x), mm(a.at.y)] as [number, number], yaw: mdeg(a.to), pose: a.act + (a.load ?? '') }))].sort((a, b) => (a.id < b.id ? -1 : 1));
  const air = Object.fromEntries(Object.entries(s.air ?? {}).filter(([k]) => k !== 'at').sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) : v])), body = { key: { life: s.id, at, village: s.land + '/' + (town?.id ?? 'yol') }, things, air, signs: s.signs.map((x) => x.text) }; const text = JSON.stringify(body); return { ...body, revision: [0, 1, 2].map((i) => Math.floor(lot(i + text) * 0xffffffff).toString(16).padStart(8, '0')).join('') };
}
