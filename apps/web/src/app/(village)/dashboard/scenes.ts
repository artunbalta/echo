/**
 * A year of a life, as it is seen in the village (C145): a choice weighed on the green or a morning at the door, the day's
 * work, and the evening with whoever is still around. What happened comes from the simulated life; who turns up follows from
 * it by plain rules: heavy years leave fewer friends at the table, somebody out of work is called on at home, and after a
 * move the old friends are a visit now and then.
 */
import type { Pose } from '@/game/world/crowd';
import { benchSeat } from '@echo/planet';
import { behind, dir, from, walk, type Eye, type Land, type Site, type V } from './land';
import type { Air } from './climate';
import { NONE, type Spot, type World } from './worlds';

/** How long a year lasts on the screen, in seconds. */
export const YEAR = 13, LAST = 10;
/** Who somebody is: `me`, `es` beside them, `c0` a child, `p0` a friend, `y0` somebody met since, `u0` anybody. */
export type Actor = { who: string; at: V; /** The way they face, 0 east and a quarter turn north. */ to: number; act: Pose['activity']; go?: number; talk?: number; wave?: number; seat?: number; task?: Pose['task']; load?: Pose['load']; /** Metres they stand above the ground. */ on?: number; tag?: boolean };
/** Something standing on one of the old foundations; `g` is how far it has risen. */
export type Build = { form: string; site: Site; g: number };
export type Sign = { text: string; at: V; up: number; on?: boolean };
/** All there is to know to draw one window: `land` 0 is where they live now, 1 where they moved to. */
export type Shot = { id: string; land: 0 | 1; cut: string; build: Build[]; cast: Actor[]; eye: Eye; /** The camera slides this many metres to the side. */ slide: number; hour: number; mood: number; signs: Sign[]; /** The day it is and what it is like there; without one the sky is only how the year went. */ air?: Air };

export const clamp = (x: number) => Math.min(1, Math.max(0, x)), smooth = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const WALK = 1.45, WORKS: Spot[] = ['is', 'kampus', 'kampus', 'dukkan', 'ev'];
export const SIGNS: Record<Spot, string> = { ev: 'Ev', is: 'İş', yeni: 'Yeni iş', kampus: 'Okul', dukkan: 'Kendi işin', kafe: 'Arkadaşların', iskele: 'Gitmek', sahne: 'Yarışma' };
/** The house grows with what is earned, against today. */
export const homeOf = (pay: number) => (pay < 0.9 ? 'ev0' : pay < 1.9 ? 'ev1' : 'ev2');
/** How many of the three old friends are at the table this year. */
export const mates = (place: number, mood: number, moved: number, h: number) => ({ old: moved < h ? Number((h - moved) % 3 === 2) : place === 4 ? 1 : Math.max(0, 3 - Number(place === 2 || place === 3) - Number(mood < 62)), met: moved < h ? Math.min(2, h - moved) : 0 });
const company = (w: World, h: number) => mates(w.place[h], w.mood[h], w.moved, h);
const spotOf = (land: Land, s: Spot): Site => (s === 'iskele' ? { ...land.leave().in, key: 'iskele', facing: land.leave().facing + Math.PI, depthM: 0, widthM: 2, door: 0 } : land.site(s));
/** Where one stands at the door of a place. */
export const doorOf = (land: Land, s: Spot): V => (s === 'iskele' ? land.leave().in : s === 'sahne' ? from(land.site(s), land.site(s).depthM / 2 + 1.6, 0) : land.door(land.site(s), 1.3));
/** What stands in this village in year `h` of this life. */
export function standing(land: Land, w: World, h: number, here: boolean): Build[] { const b = (form: string, s: Spot): Build => ({ form, site: land.site(s), g: 1 }), work = WORKS[w.place[h]]; return [b(homeOf(w.pay[h]), 'ev'), b('kafe', 'kafe'), ...(work !== 'ev' && here ? [b(work, work)] : [])]; }

/** A table with two on each side of it, in front of a house: where seat `i` is, and the way it looks. */
export const TABLE = 3.1; export const seatAt = (s: Site, i: number): { at: V; to: number } => ({ at: from(s, s.depthM / 2 + TABLE + (i < 2 ? -0.95 : 0.95), i % 2 ? 0.5 : -0.5), to: s.facing + (i < 2 ? 0 : Math.PI) });
export const sits = (who: string, p: { at: V; to: number }, talk: number, tag = true): Actor => ({ who, ...p, act: 'sit', seat: 0.3, talk, tag });
/** Talk goes round a table: one speaks, the rest listen. */
export const turnOf = (i: number, n: number, f: number) => Number(Math.floor(f * 9) % Math.max(1, n) === i);

/** `t` years into one of the worlds. `lands` are the two villages; `here` is false while the second is not built yet. */
export function shot(w: World, t: number, lands: [Land, Land | null]): Shot {
  const h = Math.min(LAST, Math.floor(t)), f = Math.min(0.9999, t - h), e = w.events.find((x) => x.h === h && x.at), goes = w.moved === h, gone = w.moved < h || (goes && f >= 0.42), land = (gone && lands[1]) || lands[0], at: 0 | 1 = land === lands[1] ? 1 : 0;
  const build = standing(land, w, h, true), base = { id: w.id, land: at, build, hour: 0.34 + 0.38 * f, mood: w.mood[h], signs: [] as Sign[], slide: 0 };
  if (f < 0.42) { if (e) return goes && f > 0.2 ? { ...base, ...depart(land, w, (f - 0.2) * YEAR) } : weigh(land, w, e.at!, !!e.yes, f / (goes ? 0.2 : 0.42), (goes ? 0.2 : 0.42) * YEAR, base); return { ...base, ...morning(land, w, h, f * YEAR) }; }
  if (goes && f < 0.7) { build[0].g = smooth((f - 0.43) / 0.09); return { ...base, ...morning(land, w, h, (f - 0.42) * YEAR, true) }; }
  if (f < 0.7 && w.contest === h && e?.d === 'yarisma') { const s = land.site('sahne'); build.push({ form: 'sahne', site: s, g: 1 }); return { ...base, ...contest(land, s, (f - 0.42) * YEAR) }; }
  return { ...base, ...(f < 0.7 ? work(land, w, h, (f - 0.42) * YEAR) : evening(land, w, h, (f - 0.7) * YEAR)) };
}

/** On the green: one, then the other, then off to the one they chose. */
function weigh(land: Land, w: World, at: [Spot, Spot], yes: boolean, k: number, long: number, base: Omit<Shot, 'cut' | 'cast' | 'eye'>): Shot {
  const [A, B] = at.map((s) => spotOf(land, s)), took = yes ? 0 : 1, C = took ? B : A, p = land.stand(A, B), a = dir(p, A), b = dir(p, B), c = dir(p, C), second = Math.atan2(Math.sin(b - a), Math.cos(b - a)), look = k < 0.55 ? a + second * smooth((k - 0.24) / 0.12) : mix(b, b + Math.atan2(Math.sin(c - b), Math.cos(c - b)), smooth((k - 0.55) / 0.12)), gone = Math.max(0, (k - 0.6) * long) * WALK;
  for (const [i, s] of at.entries()) { if (s === 'iskele' || s === 'ev' || s === 'kafe') continue; const had = base.build.find((x) => x.site.key === land.site(s).key), g = (had ? 1 : smooth((k - (i ? 0.2 : 0)) / 0.12)) * (i === took ? 1 : 1 - (had ? 0 : smooth((k - 0.66) / 0.2))); if (had) had.g = i === took && WORKS.includes(s) && !(k > 0.1) ? smooth(k / 0.1) : 1; else base.build.push({ form: s, site: land.site(s), g }); }
  const way = land.way(p, doorOf(land, at[took])), me = walk(way, gone), going = gone > 0.05, face = going ? me.to : look, eye: Eye = { from: behind(me, look), up: 3.3, aim: { x: me.x + Math.cos(look) * 8, y: me.y + Math.sin(look) * 8 }, high: 2.1, half: [7.2, 4.4] };
  const sign = (i: number): Sign => ({ text: at[i] === 'iskele' ? w.city || 'Başka şehir' : at[i] === 'ev' && at[0] === 'iskele' ? 'Burada kalmak' : SIGNS[at[i]], at: i ? B : A, up: at[i] === 'iskele' ? 2.6 : 5.6, on: k > 0.6 && i === took });
  return { ...base, cut: 'karar', cast: [{ who: 'me', at: me, to: face, act: going ? 'walk' : 'stand', go: going ? 1 : 0, tag: true }], eye, slide: 0, signs: [sign(0), sign(1)] };
}
/** Leaving: their friends stay on the shore. */
function depart(land: Land, w: World, s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const l = land.leave(), u = l.facing, side = (m: number, a: number): V => ({ x: l.in.x + Math.cos(u) * a - Math.sin(u) * m, y: l.in.y + Math.sin(u) * a + Math.cos(u) * m }), way = [side(0, 1.2), l.out], me = walk(way, s * WALK * 1.15), n = w.pair[Math.max(0, w.moved)] ? 1 : 0;
  const cast: Actor[] = [{ who: 'me', at: me, to: me.to, act: me.done ? 'stand' : 'walk', go: me.done ? 0 : 1.1, load: 'left', tag: true }, ...[0, 1, 2].map((i): Actor => { const at = side([-1.7, 1.6, -2.7][i], [-0.9, -1.3, -2.1][i]); return { who: 'p' + i, at, to: dir(at, me), act: 'stand', wave: 0.5 + 0.5 * Math.sin(s * 1.7 + i * 2), tag: true }; })]; if (n) { const q = walk(way, Math.max(0, s * WALK * 1.15 - 1.3)); cast.push({ who: 'es', at: { x: q.x - Math.sin(u) * 0.5, y: q.y + Math.cos(u) * 0.5 }, to: q.to, act: 'walk', go: 1.1, tag: false }); }
  return { cut: 'gidis', cast, slide: 0, eye: { from: side(4.6, -6.5), up: 2.6, aim: side(0, 5), high: 1.1, half: [5.6, 3.4] } };
}
/** Out of the door. */
function morning(land: Land, w: World, h: number, s: number, fresh = false): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const ev = land.site('ev'), door = land.door(ev, 0.9), out = from(ev, ev.depthM / 2 + 7.2, ev.door * 0.4), way = fresh ? [out, door] : [door, out], me = walk(way, Math.max(0, s - (fresh ? 0.6 : 0.5)) * WALK), cast: Actor[] = [{ who: 'me', at: me, to: me.to, act: me.done || s < 0.5 ? 'stand' : 'walk', go: me.done || s < 0.5 ? 0 : 1, tag: true, load: fresh ? 'left' : undefined }];
  if (w.pair[h] && !fresh) { const at = from(ev, ev.depthM / 2 + 1, ev.door + (ev.door > 0 ? -1.5 : 1.5)); cast.push({ who: 'es', at, to: dir(at, me), act: 'stand', wave: s > 0.8 && s < 3.4 ? 1 : 0, tag: false }); }
  return { cut: 'sabah', cast: [...cast, ...children(ev, w.kids[h], s)], slide: 0.5 * (s / 5 - 0.5), eye: land.eye('sabah' + ev.key, from(ev, ev.depthM / 2 + 3.2, 0), ev.facing, [5.6, 3.5]) };
}
/** They run about in front of the house. */
const children = (ev: Site, n: number, s: number): Actor[] => Array.from({ length: Math.min(2, n) }, (_, i) => { const a = s * 0.85 + i * 2.7, side = ev.door > 0 ? -1 : 1, at = from(ev, ev.depthM / 2 + 3.4 + Math.cos(a) * 1.2, side * (ev.widthM / 2 - 0.3) + Math.sin(a) * 1.4); return { who: 'c' + i, at, to: ev.facing + Math.atan2(Math.cos(a) * 1.4, -Math.sin(a) * 1.2), act: 'play', go: 1, tag: false }; });
/** The day's work. */
function work(land: Land, w: World, h: number, s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const place = w.place[h], spot = WORKS[place], site = land.site(spot), f = s / 3.6, aim = from(site, site.depthM / 2 + 2.6, 0), eye = land.eye('gun' + spot, aim, site.facing, [4.6, 3], [9, 7.5, 6]), slide = 0.8 * (f - 0.5);
  if (place === 4) return { ...home(land, w, h, s, true), cut: 'evde' };
  if (place === 3) { const at = from(site, site.depthM / 2 + 1.15, 0.1), come = walk([from(site, site.depthM / 2 + 6.4, 2.6), from(site, site.depthM / 2 + 3.5, -0.3)], s * WALK), sold = come.done; return { cut: 'dukkan', slide, eye, cast: [{ who: 'me', at, to: site.facing, act: 'work', task: 'serve', talk: sold ? 1 : 0, tag: true }, { who: 'u' + (h % 5), at: come, to: sold ? site.facing + Math.PI : come.to, act: sold ? 'stand' : 'walk', go: sold ? 0 : 1, talk: 0, tag: false }, ...(w.pay[h] > 1.4 ? [{ who: 'u9', at: from(site, site.depthM / 2 + 1.2, 2.1), to: site.facing, act: 'work' as const, task: 'haul' as const, tag: false }] : [])] }; }
  if (place) { const teach = from(site, site.depthM / 2 + 5.1, -0.2); return { cut: 'okul', slide, eye, cast: [sits('me', seatAt(site, 1), turnOf(0, 3, f)), sits('u1', seatAt(site, 0), turnOf(2, 3, f), false), { who: 'hoca', at: teach, to: site.facing + Math.PI, act: 'stand', talk: turnOf(1, 3, f), tag: false }] }; }
  return { cut: 'is', slide, eye, cast: [sits('me', seatAt(site, 1), turnOf(0, 3, f)), sits('u2', seatAt(site, 0), turnOf(1, 3, f), false), sits('u3', seatAt(site, 3), turnOf(2, 3, f), false)] };
}
/** On the stage, with two of their friends beside them and people come to see. */
export function onStage(s: Site, sec: number, me: boolean): Actor[] {
  const up = (i: number): V => from(s, 0.6, [0, -1.5, 1.5][i]), crowd = [[2.6, -1.4], [3.1, 0.3], [2.5, 1.7], [4, -0.6], [4.1, 1.1]].map(([a, c]) => from(s, s.depthM / 2 + a, c)); return [...(me ? ['me', 'p0', 'p1'] : ['p0', 'p1']).map((who, i): Actor => ({ who, at: up(me ? i : i + 1), to: s.facing, act: 'stand', on: 0.42, wave: 0.5 + 0.5 * Math.sin(sec * 2 + i * 1.9), talk: 0.4, tag: true })), ...crowd.map((at, i): Actor => ({ who: 'u' + (i + 3), at, to: s.facing + Math.PI + (i - 2) * 0.1, act: 'stand', wave: i % 2 ? 0.5 + 0.5 * Math.sin(sec * 2.3 + i) : 0, tag: false }))];
}
function contest(land: Land, s: Site, sec: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> { return { cut: 'sahne', slide: 0.9 * (sec / 3.6 - 0.5), cast: onStage(s, sec, true), eye: land.eye('sahne', from(s, s.depthM / 2, 0), s.facing, [5, 3.3], [10.5, 8.5, 7], 3.2, 1.3) }; }
/** At home: on the bench by the door, with whoever lives there. */
function home(land: Land, w: World, h: number, s: number, idle = false): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const ev = land.site('ev'), f = s / 3.8, c = stepSeat(ev), seat = (i: number) => ({ at: from(ev, ev.depthM / 2 + 0.75, c + (i ? 0.5 : -0.5)), to: ev.facing }), guest = idle && company(w, h).old > 0, cast: Actor[] = [sits('me', seat(0), guest || w.pair[h] ? turnOf(0, 2, f) : 0)];
  if (guest) cast.push(sits('p0', seat(1), turnOf(1, 2, f))); else if (w.pair[h] && !idle) cast.push(sits('es', seat(1), turnOf(1, 2, f), false)); return { cut: 'ev', cast: [...cast, ...children(ev, idle ? 0 : w.kids[h], s)], slide: 0.7 * (f - 0.5), eye: land.eye('ev' + ev.key, from(ev, ev.depthM / 2 + 1.6, c * 0.5), ev.facing, [4.7, 3], [9, 7.5, 6]) };
}
/** The bench by the door stands on the side of the house the door leaves free. */
export const stepSeat = (ev: Site) => (ev.door > 0 ? -1 : 1) * (ev.widthM / 2 - 1.2);
function evening(land: Land, w: World, h: number, s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const { old, met } = company(w, h), n = old + met, f = s / 3.9; if (w.place[h] === 4 || (w.pair[h] && (h % 2 === 0 || !n))) return home(land, w, h, s);
  const kafe = land.site('kafe'), eye = land.eye('kafe', from(kafe, kafe.depthM / 2 + TABLE, 0), kafe.facing, [4.2, 2.8], [8.5, 7, 6], 2.5, 0.9, [0.95, -0.95, 1.2, -1.2, 0.6, -0.6]);
  if (n) { const who = [...Array.from({ length: old }, (_, i) => 'p' + i), ...Array.from({ length: met }, (_, i) => 'y' + i)].slice(0, 3); return { cut: 'aksam', slide: 0.9 * (f - 0.5), eye, cast: [sits('me', seatAt(kafe, 1), turnOf(0, who.length + 1, f)), ...who.map((x, i) => sits(x, seatAt(kafe, [0, 3, 2][i]), turnOf(i + 1, who.length + 1, f)))] }; }
  // Nobody came: a bench on the green, alone.
  const b = land.plan.benches[0], p = b ? benchSeat(land.plan, b, 0) : { ...land.door(kafe), heading: kafe.facing }; return { cut: 'yalniz', slide: 1.2 * (f - 0.5), cast: [sits('me', { at: p, to: p.heading }, 0)], eye: land.eye('yalniz', p, p.heading, [6, 3.8], [12, 9.5, 7.5]) };
}
/** Everybody of this life who is about while they walk in it themselves: at the table, at the door, at work. */
export function around(land: Land, w: { place: number; mood: number; moved: number; h: number; pair: number; kids: number }, stage: boolean, sec: number): Actor[] {
  const { old, met } = mates(w.place, w.mood, w.moved, w.h), kafe = land.site('kafe'), ev = land.site('ev'), f = sec / 3.9, out: Actor[] = [], who = [...Array.from({ length: old }, (_, i) => 'p' + i), ...Array.from({ length: met }, (_, i) => 'y' + i)].slice(0, 3), sat = stage ? who.filter((x) => x === 'p2' || x[0] === 'y') : who;
  sat.forEach((x, i) => out.push(sits(x, seatAt(kafe, [0, 3, 2][i]), turnOf(i, sat.length, f)))); if (stage) out.push(...onStage(land.site('sahne'), sec, false)); if (w.pair) out.push(sits('es', { at: from(ev, ev.depthM / 2 + 0.75, stepSeat(ev)), to: ev.facing }, 0, false)); out.push(...children(ev, w.kids, sec));
  const work = land.site(WORKS[w.place]); if (w.place === 0) out.push(sits('u2', seatAt(work, 0), turnOf(0, 2, f), false), sits('u3', seatAt(work, 3), turnOf(1, 2, f), false)); if (w.place === 1 || w.place === 2) out.push(sits('u1', seatAt(work, 0), turnOf(1, 2, f), false), { who: 'hoca', at: from(work, work.depthM / 2 + 5.1, -0.2), to: work.facing + Math.PI, act: 'stand', talk: turnOf(0, 2, f), tag: false }); if (w.place === 3) out.push({ who: 'u4', at: from(work, work.depthM / 2 + 3.5, -0.3), to: work.facing + Math.PI, act: 'stand', tag: false }); return out;
}
/** What has to be standing for a choice to be walked to. */
export function wanted(land: Land, w: { place: number; pay: number }, asked: Spot[]): Build[] { const b = (form: string, s: Spot): Build => ({ form, site: land.site(s), g: 1 }), all = new Set<Spot>([WORKS[w.place], ...asked]); return [b(homeOf(w.pay), 'ev'), b('kafe', 'kafe'), ...[...all].filter((s) => !['ev', 'kafe', 'iskele'].includes(s)).map((s) => b(s, s))]; }
