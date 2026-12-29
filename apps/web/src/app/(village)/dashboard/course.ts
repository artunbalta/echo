/**
 * One way of spending the hours, minute by minute, and how it is seen in the village (C155). They go out first, because whoever asked is
 * waiting, and come back to the work; where the hours end before the work does, it is seen to be left there. The minutes come from the sums in
 * `choice.ts` and nothing here changes them. The same minute of the same way is always the same picture, played through or gone to straight away.
 */
import { gap, spell, type Fact, type Window } from './choice';
import { from, walk, type Land, type V } from './land';
import { homeOf, seatAt, sits, stepSeat, TABLE, turnOf, type Actor, type Build, type Shot } from './scenes';
import { either } from './tongue';

export type Doing = 'gidis' | 'orada' | 'donus' | 'is' | 'bos';
export type Leg = { doing: Doing; from: number; to: number };
/** What the minutes go to, in order, up to the last of them. */
export function course(w: Window, min: number): Leg[] {
  const way = min ? (w.travel ?? 0) : 0, own = Math.max(0, w.need - w.taken), out: Leg[] = []; let t = 0;
  for (const [doing, long] of [['gidis', way / 2], ['orada', min], ['donus', way / 2], ['is', own], ['bos', Infinity]] as [Doing, number][]) { const to = Math.min(w.capacity, t + long); if (to > t) out.push({ doing, from: t, to }); t = to; }
  return out;
}
export const legAt = (all: Leg[], t: number): Leg => all.find((l) => t < l.to) ?? all[all.length - 1];
/** How much of the work is still to be done at a minute of it. */
export const left = (w: Window, min: number, t: number): number => Math.max(0, w.need - w.taken) - course(w, min).filter((l) => l.doing === 'is').reduce((s, l) => s + Math.max(0, Math.min(t, l.to) - l.from), 0);

/** Where what they want to do is done: at a table, in front of the stage, at their own door, or walking. */
export type Where = 'masa' | 'sahne' | 'kapi' | 'yol';
export const whereOf = (want: string): Where => (/(kahve|çay|yeme[kğ]|kahvaltı|sofra|rakı|balık|mangal|börek|sohbet|dertleş|otur)/iu.test(want) ? 'masa' : /(konser|tiyatro|sinema|film|maç|gösteri|düğün|parti)/iu.test(want) ? 'sahne' : /(dinlen|uzan|uyu|yat|oku(?!l)|evde)/iu.test(want) ? 'kapi' : 'yol');
/** Seconds the hours take on the screen. */
export const LONG = 21;
const PACE = 1.35, wave = (s: number, long: number) => { const k = (s / long) % 2; return k < 1 ? { m: k * long, back: false } : { m: (2 - k) * long, back: true }; }, turned = (p: V & { to: number }, back: boolean) => (back ? { ...p, to: p.to + Math.PI } : p);
/** The last stretch of the way to the sea, or out of the village: where people walk. */
const STROLL = 9;
export type Outing = { id: string; w: Window; min: number; where: Where; /** Whether somebody comes along, and whether somebody sits down to the work with them. */ mate: boolean; help: number };
/** Everything that stands in the village on such a day. */
export function stands(land: Land, o: Pick<Outing, 'where'>): Build[] { const b = (form: string, s: string): Build => ({ form, site: land.site(s), g: 1 }); return [b(homeOf(1), 'ev'), b('is', 'is'), b('kafe', 'kafe'), ...(o.where === 'sahne' ? [b('sahne', 'sahne')] : [])]; }
export function outing(o: Outing, t: number, land: Land): Shot {
  const legs = course(o.w, o.min), min = Math.max(0, Math.min(o.w.capacity, t)), leg = legAt(legs, min), done = min >= o.w.capacity, sec = (min / o.w.capacity) * LONG, s = sec - (leg.from / o.w.capacity) * LONG, f = sec / 3.7, short = gap(o.w, o.min);
  const base = { id: o.id, land: 0 as const, build: stands(land, o), slide: 0, hour: 0.4 + 0.26 * (min / o.w.capacity), mood: short ? 60 : 78, signs: [] as Shot['signs'] }, me = (p: V & { to: number }, go: boolean): Actor => ({ who: 'me', at: p, to: p.to, act: go ? 'walk' : 'stand', go: go ? 1 : 0, tag: true });
  /* A step behind and to the side, so that neither hides the other. */ const beside = (p: V & { to: number }, m = 0.6, back = 0.95): V => ({ x: p.x - Math.sin(p.to) * m - Math.cos(p.to) * back, y: p.y + Math.cos(p.to) * m - Math.sin(p.to) * back });
  if (leg.doing === 'gidis' || leg.doing === 'donus') {
    const ev = land.site('ev'), road = land.way(land.door(ev, 0.9), land.leave().in), at = walk(leg.doing === 'gidis' ? road : [...road].reverse(), leg.doing === 'gidis' ? s * PACE : Math.max(0, road.reduce((a, p, i) => (i ? a + Math.hypot(p.x - road[i - 1].x, p.y - road[i - 1].y) : 0), 0) - ((leg.to - leg.from) / o.w.capacity) * LONG * PACE) + s * PACE);
    return { ...base, cut: leg.doing, cast: [me(at, true)], eye: land.eye('sabah' + ev.key, from(ev, ev.depthM / 2 + 3.2, 0), ev.facing, [5.6, 3.5]) };
  }
  if (leg.doing === 'is') {
    const site = land.site('is'), rest = left(o.w, o.min, min), helped = s < (o.help / o.w.capacity) * LONG || (done && !!o.help), n = helped ? 2 : 1;
    return { ...base, cut: 'is', slide: 0.7 * Math.sin(sec / 7), eye: land.eye('gunis', from(site, site.depthM / 2 + 2.6, 0), site.facing, [4.6, 3], [9, 7.5, 6]), cast: [sits('me', seatAt(site, 1), helped ? turnOf(0, n, f) : 0), ...(helped ? [sits('p1', seatAt(site, 0), turnOf(1, n, f))] : [])], signs: [{ text: rest > 0 ? either((done ? '' : 'Work left: ') + spell(Math.ceil(rest / 5) * 5) + (done ? ' of work left' : ''), (done ? '' : 'Kalan iş: ') + spell(Math.ceil(rest / 5) * 5) + (done ? ' iş kaldı' : '')) : either('Work done', 'İş bitti'), at: site, up: 5.6, on: done || rest <= 0 }] };
  }
  if (leg.doing === 'bos' || o.where === 'kapi') {
    const ev = land.site('ev'), c = stepSeat(ev), at = from(ev, ev.depthM / 2 + 0.75, c - 0.5), mate = leg.doing === 'orada' && o.mate; const over = leg.doing === 'bos';
    return { ...base, cut: leg.doing, slide: 0.7 * Math.sin(sec / 7), cast: [sits('me', { at, to: ev.facing }, mate ? turnOf(0, 2, f) : 0), ...(mate ? [sits('p0', { at: from(ev, ev.depthM / 2 + 0.75, c + 0.5), to: ev.facing }, turnOf(1, 2, f))] : [])], eye: land.eye('ev' + ev.key, from(ev, ev.depthM / 2 + 1.6, c * 0.5), ev.facing, [4.7, 3], [9, 7.5, 6]), signs: over ? [{ text: either('Work done, time to spare', 'İş bitti, vaktin kaldı'), at: ev, up: 5.2, on: true }] : [] };
  }
  if (o.where === 'masa') { const k = land.site('kafe'); return { ...base, cut: 'orada', slide: 0.7 * Math.sin(sec / 7), cast: [sits('me', seatAt(k, 1), o.mate ? turnOf(0, 2, f) : 0), ...(o.mate ? [sits('p0', seatAt(k, 0), turnOf(1, 2, f))] : [])], eye: land.eye('kafe', from(k, k.depthM / 2 + TABLE, 0), k.facing, [4.2, 2.8], [8.5, 7, 6], 2.5, 0.9, [0.95, -0.95, 1.2, -1.2, 0.6, -0.6]) }; }
  if (o.where === 'sahne') { const k = land.site('sahne'), see = (a: number, c: number) => ({ at: from(k, k.depthM / 2 + a, c), to: k.facing + Math.PI }); return { ...base, cut: 'orada', slide: 0.7 * Math.sin(sec / 7), cast: [{ who: 'u6', at: from(k, 0.6, -0.8), to: k.facing, act: 'stand', on: 0.42, wave: 0.5 + 0.5 * Math.sin(sec * 2), talk: 1 }, { who: 'u7', at: from(k, 0.6, 0.9), to: k.facing, act: 'stand', on: 0.42, wave: 0.5 - 0.5 * Math.sin(sec * 2) }, { who: 'me', ...see(2.8, -0.5), act: 'stand', tag: true }, ...(o.mate ? [{ who: 'p0', ...see(2.8, 0.6), act: 'stand' as const, tag: true }] : []), { who: 'u8', ...see(4.1, 1.7), act: 'stand' }, { who: 'u9', ...see(3.9, -1.9), act: 'stand' }], eye: land.eye('sahne', from(k, k.depthM / 2, 0), k.facing, [5, 3.3], [10.5, 8.5, 7], 3.2, 1.3) }; }
  // Up and down by the water, the two of them side by side.
  const road = land.way(land.centre, land.leave().in), long = road.reduce((a, p, i) => (i ? a + Math.hypot(p.x - road[i - 1].x, p.y - road[i - 1].y) : 0), 0), span = Math.min(STROLL, long), step = wave(s * PACE, span), at = turned(walk(road, long - span + step.m), step.back), mid = walk(road, long - span / 2);
  return { ...base, cut: 'orada', cast: [me(at, true), ...(o.mate ? [{ who: 'p0', at: beside(at), to: at.to, act: 'walk' as const, go: 1, talk: turnOf(0, 2, f), tag: true }] : [])], slide: 0, eye: land.eye('yuruyus', mid, mid.to + Math.PI / 2, [5.2, 3], [9.5, 8, 6.5], 2.6, 1.1) };
}
/** The outing a way stands for. */
export const outingOf = (id: string, w: Window, min: number, facts: Fact[], sure = true): Outing => { const want = facts.find((f) => f.part === 'want'); return { id: id + '.' + min, w, min, where: whereOf((want?.what ?? '') + ' ' + (want?.quote ?? '')), mate: !!want?.who, help: sure ? w.taken : 0 }; };
