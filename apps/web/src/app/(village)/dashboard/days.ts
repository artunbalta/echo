/**
 * Where somebody is and what they do at any moment before and after a move (C159). One list of what happens, in order, is folded up to the moment
 * asked for; the same moment gives the same answer whether one played up to it or went to it straight away, and nothing that is drawn ever changes it.
 * Between leaving and arriving they are in neither city. Until the key is theirs they have no home to go into. The hours of a day nobody told of are
 * an example, and are said to be one.
 */
import { air, clockOf, later, local, moment, said, type Air, type Town } from './climate';
import type { Plan } from './move';
import { either, locale } from './tongue';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5, WAY = 20 * MIN;
export type Way = 'tasin' | 'kal';
export type Doing = 'sofra' | 'ev' | 'is' | 'uzaktan' | 'meydan' | 'arkadas' | 'topla' | 'yerles' | 'bekle' | 'gece' | 'uyku' | 'yuru' | 'yolda';
export type Place = 'eski' | 'yeni' | 'is' | 'meydan' | 'kafe' | 'iskele';
/** Something they do from one moment to another. On foot, `road` is from where to where, and how far along they are is how much of the time has gone. */
export type Leg = { doing: Doing; from: number; to: number; town: Town | null; road?: [Place, Place]; /** What they carry is a suitcase. */ bag?: true; at?: Place };
export type Event = { at: number; what: 'cikis' | 'varis' | 'anahtar' | 'kontrat' | 'is'; /** Said by them, or taken to be so. */ said: boolean };
export type Life = { plan: Plan; way: Way; /** They work where they live now: said, not supposed. */ works: boolean; /** Who lives in the city they would leave. */ friends: string[] };
/** What happens, in order. Two things at one moment go in the order they are written here. */
export function events(l: Life): Event[] {
  if (l.way === 'kal') return []; const p = l.plan, g = p.guess, out: Event[] = [{ at: p.leave, what: 'cikis', said: !g.gun }, { at: p.arrive, what: 'varis', said: !g.gun && !g.yol }, ...(p.lease !== undefined ? [{ at: p.lease, what: 'kontrat' as const, said: true }] : []), { at: p.key, what: 'anahtar', said: !g.anahtar }, ...(p.work ? [{ at: p.work.at, what: 'is' as const, said: true }] : [])];
  return out.map((e, i) => ({ e, i })).sort((a, b) => a.e.at - b.e.at || a.i - b.i).map((x) => x.e);
}
export type State = { at: number; town: Town | null; /** Whose clock the hour is told by; on the road it is that of where they left. */ clock: Town; home: 'eski' | 'yeni' | null; /** What they can open. */ key: 'eski' | 'yeni' | null; work: boolean; packed: boolean; boxes: boolean; done: Event['what'][]; leg: Leg };
/** Everything that has happened by then, and nothing that has not. */
export function stateAt(l: Life, at: number): State {
  const p = l.plan, s: Omit<State, 'leg'> = { at, town: p.from, clock: p.from, home: 'eski', key: 'eski', work: l.works, packed: false, boxes: false, done: [] };
  for (const e of events(l)) {
    if (e.at > at) break; s.done.push(e.what);
    if (e.what === 'cikis') { s.home = s.key = null; s.town = p.same ? p.from : null; s.work = p.remote || (p.same && l.works); } else if (e.what === 'varis') { s.town = s.clock = p.to; } else if (e.what === 'anahtar') s.home = s.key = 'yeni'; else if (e.what === 'is') s.work = true;
  }
  s.packed = l.way === 'tasin' && at < p.leave && at >= later(p.from.zone, p.leave, -3); s.boxes = s.home === 'yeni' && at < later(p.to.zone, p.key, 4); return { ...s, leg: legAt(l, at) };
}
/** One ordinary day there. What they do for a living comes into it only where they said they do it. */
function ordinary(l: Life, t: Town, home: 'eski' | 'yeni', at: number, busy: 'topla' | 'yerles' | null, fresh: boolean): Leg[] {
  const d = local(t.zone, at), on = (h: number, m = 0) => moment(t.zone, d.y, d.m, d.d, h, m), p = l.plan, p2 = home === 'yeni', job = p2 ? (p.work ? at >= moment(t.zone, ...ymd(t, p.work.at)) : p.same && l.works) : l.works, far = p2 && p.remote && !job, weekday = d.week < 5, meets = !!l.friends.length && (!fresh || p.same) && [2, 4, 5].includes(d.week), out: Leg[] = [];
  let was = on(0); const go = (doing: Doing, to: number, more: Partial<Leg> = {}) => { if (to > was) out.push({ doing, from: was, to, town: t, ...more }); was = Math.max(was, to); }, walk = (a: Place, b: Place) => go('yuru', was + WAY, { road: [a, b] });
  go('uyku', on(7, 30)); go('sofra', on(9));
  if (job && weekday) { walk(home, 'is'); go('is', on(17, 30)); walk('is', home); if (busy) go(busy, on(21)); } else if (busy) go(busy, on(18)); else if (far && weekday) go('uzaktan', on(17, 30)); else if (air(t, on(11, 30)).fall > 0 || air(t, on(11, 30)).warm < 2) go('ev', on(13)); else { go('ev', on(10, 30)); walk(home, 'meydan'); go('meydan', on(12, 30)); walk('meydan', home); }
  go('ev', on(18, 40)); if (meets) { walk(home, 'kafe'); go('arkadas', on(21, 30)); walk('kafe', home); } go('ev', on(23)); const n = local(t.zone, on(12) + DAY); go('uyku', moment(t.zone, n.y, n.m, n.d)); return out;
}
const ymd = (t: Town, at: number): [number, number, number] => { const d = local(t.zone, at); return [d.y, d.m, d.d]; };
const within = (legs: Leg[], at: number, a: number, b: number): Leg => { const x = legs.find((q) => at < q.to) ?? legs[legs.length - 1]; return x.road ? x : { ...x, from: Math.max(a, x.from), to: Math.min(b, x.to) }; };
/** What they are in the middle of at a moment. */
export function legAt(l: Life, at: number): Leg {
  const p = l.plan, old = (b: number) => { const z = p.from.zone, busy = l.way === 'tasin' && at >= later(z, p.leave, -3) && at < p.leave, x = within(ordinary(l, p.from, 'eski', at, busy ? 'topla' : null, false), at, -Infinity, b); return x.to > b ? { ...x, to: b } : x; };
  if (l.way === 'kal' || at < p.leave - (p.same ? 0 : WAY)) return old(l.way === 'kal' ? Infinity : p.leave - (p.same ? 0 : WAY));
  // The same city: from one door to the other, or to wait where the key is given.
  if (p.same) { if (at < p.arrive) return { doing: 'yuru', from: p.leave, to: p.arrive, town: p.from, road: ['eski', p.key > p.arrive ? 'meydan' : 'yeni'], bag: true }; } else {
    if (at < p.leave) return { doing: 'yuru', from: p.leave - WAY, to: p.leave, town: p.from, road: ['eski', 'iskele'], bag: true };
    if (at < p.arrive) return { doing: 'yolda', from: p.leave, to: p.arrive, town: null, bag: true };
    if (at < p.arrive + WAY) return { doing: 'yuru', from: p.arrive, to: p.arrive + WAY, town: p.to, road: ['iskele', p.key > p.arrive ? 'meydan' : 'yeni'], bag: true };
  }
  const in1 = p.arrive + (p.same ? 0 : WAY), waits = p.key > p.arrive;
  if (waits && at < p.key) { const d = local(p.to.zone, at), day = d.h >= 9 && d.h < 21, [a, b] = day ? [moment(p.to.zone, d.y, d.m, d.d, 9), moment(p.to.zone, d.y, d.m, d.d, 21)] : d.h < 9 ? [later(p.to.zone, moment(p.to.zone, d.y, d.m, d.d, 21), -1), moment(p.to.zone, d.y, d.m, d.d, 9)] : [moment(p.to.zone, d.y, d.m, d.d, 21), later(p.to.zone, moment(p.to.zone, d.y, d.m, d.d, 9), 1)]; return { doing: day ? 'bekle' : 'gece', from: Math.max(a, in1), to: Math.min(b, p.key), town: p.to, at: 'meydan', bag: true }; }
  if (waits && at < p.key + WAY) return { doing: 'yuru', from: p.key, to: p.key + WAY, town: p.to, road: ['meydan', 'yeni'], bag: true };
  const from = waits ? p.key + WAY : in1, z = p.to.zone; return within(ordinary(l, p.to, 'yeni', at, at < later(z, p.key, 3) ? 'yerles' : null, true), at, from, Infinity);
}
/** How far along the way they are, from none to all of it. */
export const along = (g: Leg, at: number) => Math.min(1, Math.max(0, (at - g.from) / (g.to - g.from || 1)));

// ── in words ──────────────────────────────────────────────────────────────────────────
const PLACE: Record<Place, string> = { eski: 'eve', yeni: 'yeni eve', is: 'işe', meydan: 'meydana', kafe: 'arkadaşlarına', iskele: 'yola' };
/** What they are doing, in a few words. */
export function doing(l: Life, s: State): string {
  const g = s.leg, p = l.plan; if (g.road) return g.road[1] === 'iskele' ? either('Setting off', 'Yola çıkıyor') : g.road[0] === 'iskele' && g.road[1] === 'meydan' ? either('Has arrived, without keys', 'Vardı, anahtarı yok') : g.road[1] === 'yeni' && g.bag ? (g.road[0] === 'eski' ? either('Going to the new home', 'Yeni evine gidiyor') : either('Entering the new home', 'Yeni evine giriyor')) : (g.road[1] === 'eski' || g.road[1] === 'yeni' ? either('Going home', 'Eve dönüyor') : either('Going ' + { eski: 'home', yeni: 'to the new home', is: 'to work', meydan: 'to the square', kafe: 'to friends', iskele: 'away' }[g.road[1]], PLACE[g.road[1]][0].toLocaleUpperCase('tr-TR') + PLACE[g.road[1]].slice(1) + ' gidiyor'));
  return { sofra: either('At breakfast', 'Kahvaltıda'), ev: either('At home', 'Evinde'), is: p.work?.what === 'okul' && s.home === 'yeni' ? either('At school', 'Okulda') : either('At work', 'İşte'), uzaktan: either('Working from home', 'Evden çalışıyor'), meydan: either('In the square', 'Meydanda'), arkadas: either('With friends', 'Arkadaşlarıyla'), topla: either('Packing boxes', 'Kutuları topluyor'), yerles: either('Unpacking boxes', 'Kutuları açıyor'), bekle: either('Waiting for the keys', 'Anahtarı bekliyor'), gece: either('I do not know where they will stay', 'Nerede kalacağını bilmiyorum'), uyku: either('Asleep', 'Uyuyor'), yuru: '', yolda: either(`Between ${p.from.city} and ${p.to.city}`, `${p.from.city} ile ${p.to.city} arasında`) }[g.doing];
}
/** From one midnight there to the next: twenty-three hours, twenty-four or twenty-five. */
export function dayOf(l: Life, at: number): [number, number] { const z = stateAt(l, at).clock, d = local(z.zone, at), a = moment(z.zone, d.y, d.m, d.d), n = new Date(Date.UTC(d.y, d.m - 1, d.d + 1)); return [a, moment(z.zone, n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate())]; }
export const NAMES: Record<Event['what'], string> = { cikis: either('Setting off', 'Yola çıkış'), varis: either('Arrival', 'Varış'), kontrat: either('Start of the lease', 'Kontratın başı'), anahtar: either('Keys', 'Anahtar'), is: either('First day at work', 'İlk iş günü') };
/** The days worth going to: what happens, and how it stands a week and six months after. */
export function stops(l: Life, now: number): { at: number; name: string; said?: boolean }[] {
  const p = l.plan, q = { ...l, way: 'tasin' as const }, on = (t: Town, at: number, h: number) => moment(t.zone, ...ymd(t, at), h), seen = new Set<string>(), out: { at: number; name: string; said?: boolean }[] = [{ at: now, name: either('Today', 'Bugün') }, ...(now > p.leave - DAY ? [{ at: p.leave - DAY, name: either('The day before', 'Bir gün önce') }] : [])];
  for (const e of events(q)) { if (e.what === 'varis' && (p.same || p.key === p.arrive)) continue; if (e.what === 'anahtar' && p.guess.anahtar) { out.push({ at: e.at + WAY / 2, name: p.same ? either('New home', 'Yeni ev') : either('Arrival', 'Varış'), said: e.said }); continue; } out.push({ at: e.what === 'cikis' ? e.at - (p.same ? -5 : 8) * MIN : e.what === 'kontrat' ? on(p.to, e.at, 9) : e.what === 'is' ? moment(p.to.zone, ...ymd(p.to, e.at), 11) : e.at + WAY / 2, name: e.what === 'is' && p.work?.what === 'okul' ? either('First day at school', 'Okulun ilk günü') : e.what === 'cikis' && p.same ? either('The move', 'Taşınma') : NAMES[e.what], said: e.said }); }
  out.push({ at: on(p.to, later(p.to.zone, p.key, 7), 8), name: either('A week later', 'Bir hafta sonra') }, { at: moment(p.to.zone, ...plusMonths(p.to, p.key, 6), 8), name: either('Six months later', 'Altı ay sonra') }); return out.filter((x) => !seen.has(x.name) && seen.add(x.name)).sort((a, b) => a.at - b.at);
}
/** So many months on, and where that month is shorter, its last day. */
export function plusMonths(t: Town, at: number, n: number): [number, number, number] { const d = local(t.zone, at), end = new Date(Date.UTC(d.y, d.m - 1 + n + 1, 0)); return [end.getUTCFullYear(), end.getUTCMonth() + 1, Math.min(d.d, end.getUTCDate())]; }
/** Everything a window shows, in words: for whoever listens to it, and for where it cannot be drawn. */
export function inWords(l: Life, at: number): { day: string; clock: string; city: string; doing: string; sky: string; air: Air | null } {
  const s = stateAt(l, at), a = s.town ? air(s.town, at) : null, d = local(s.clock.zone, at); return { day: new Date(Date.UTC(d.y, d.m - 1, d.d)).toLocaleDateString(locale(), { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }), clock: clockOf(s.clock.zone, at), city: s.town ? (l.plan.same && l.plan.place && s.home === 'yeni' ? l.plan.place : s.town.city) : either('On the way', 'Yolda'), doing: doing(l, s), sky: a ? said(a) : '', air: a };
}
