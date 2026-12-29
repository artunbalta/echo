/**
 * A day of somebody else's life, in the village (C142, C145): what they wrote they did, where they did it, with whom. Whoever
 * they named lives in one of the village's houses and is at their own door when they are not with them; whoever lives in
 * another city is in the other village. Nothing is there that the diary did not say.
 */
import { benchSeat } from '@echo/planet';
import { dir, from, walk, type Eye, type Land, type Site, type V } from '../land';
import { clamp, onStage, seatAt, sits, smooth, stepSeat, TABLE, turnOf, type Actor, type Build, type Shot, type Sign } from '../scenes';
import { either } from '../tongue';
import type { Film, Frame } from './story';

type World = NonNullable<Frame['w']>;
type Cut = Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'>;
/** Everybody they ever named, in the order they came: `p3` is the fourth. */
export function named(film: Film): string[] { const all = new Set<string>(film.know.people.map((p) => p.name)); for (const f of film.frames) for (const p of f.w?.p ?? []) if (p[1] !== 'kedi') all.add(p[0]); return [...all]; }
export const citiesOf = (film: Film) => [...new Set([film.know.city, ...film.frames.flatMap((f) => (f.w ? [f.w.c] : []))])];
/** What was known at entry `i`. */
export function known(film: Film, i: number): World { for (let k = i; k >= 0; k--) if (film.frames[k].w) return film.frames[k].w!; return { c: film.know.city, p: film.know.people.map((p) => [p.name, p.role, 'var', p.city ?? film.know.city]), y: film.know.places.map((p) => [p.name, p.kind, 0]) }; }
/** The entry out of a run of them that is worth a picture: something happened, or somebody was there. */
export function best(film: Film, a: number, b: number): number { let at = a, top = -1; for (let i = a; i < Math.min(b, film.frames.length); i++) { const f = film.frames[i], s = f.n.length * 6 + Math.max(0, ...f.a.map((x) => Math.min(3, x[1].length) + 1)) + Math.abs(f.m - 3); if (s > top) { top = s; at = i; } } return at; }

const HOUR: Record<string, number> = { icki: 0.755, konser: 0.755, gec: 0.79, dizi: 0.76, gitar: 0.73, uyku: 0.76, yemek: 0.72, kosu: 0.33, bisiklet: 0.4, salon: 0.7, bulusma: 0.62 };
const OUT = ['kosu', 'yuruyus', 'bisiklet'], TABLES = ['bulusma', 'icki', 'yemek'];
const SPOT: Record<string, string> = { ev: 'ev', is: 'is', kafe: 'kafe', salon: 'yeni', hastane: 'kampus', sahne: 'sahne' };

/** `sec` seconds into entry `i`; `long` is how long it is on the screen. */
export function scene(film: Film, who: string[], i: number, sec: number, long: number, lands: [Land, Land | null], cities: string[]): Shot {
  const f = film.frames[i], w = known(film, i), was = i ? known(film, i - 1) : w, moving = w.c !== was.c && sec < Math.min(3.4, long * 0.55), city = moving ? was.c : w.c, second = cities.indexOf(city) > 0 && !!lands[1], land = second ? lands[1]! : lands[0], acts = f.a.length ? f.a : ([['', [], '']] as Frame['a']), [act, with_, place] = acts[Math.min(acts.length - 1, Math.floor((sec / long) * Math.min(acts.length, Math.max(1, Math.round(long / 3.2)))))];
  const ill = f.n.find((n) => n.ne === 'hastalandi'), met = f.n.find((n) => ['tanistim', 'baristik', 'sevgili_olduk', 'evlendik', 'dogdu'].includes(n.ne) && n.kim !== 'ben')?.kim, here = (p: World['p'][number]) => p[1] !== 'kedi' && (p[2] === 'var' || p[2] === 'uzakta' || p[2] === 'küstünüz') && p[3] === city, id = (n: string) => who.findIndex((x) => x === n || x.startsWith(n + ' ')), pals = [...new Set([...(met ? [met] : []), ...with_])].filter((n) => id(n) >= 0 && w.p.some((p) => p[0] === who[id(n)] && here(p))).map((n) => 'p' + id(n)).slice(0, 5);
  const open = (kind: string) => w.y.filter((y) => y[1] === kind && !y[2]).at(-1)?.[0], site = (k: string) => land.site(SPOT[k]), build: Build[] = [], signs: Sign[] = [], add = (kind: string, form: string, name: string | undefined, always = false) => { if (!name && !always) return; const s = site(kind), first = !!name && i > 0 && !was.y.some((y) => y[0] === name); build.push({ form, site: s, g: first ? smooth(sec / Math.min(1.3, long * 0.4)) : 1 }); if (name) signs.push({ text: name, at: s, up: form === 'is' || form === 'hastane' || form === 'ev2' ? 7.4 : 5.2 }); };
  const cut: Cut = moving ? leaving(land, sec, pals) : ill && !['konser', 'gezi'].includes(act) ? sick(land, site('hastane'), sec, id(ill.kim) >= 0 ? 'p' + id(ill.kim) : null) : act === 'konser' ? concert(land, site('sahne'), sec, pals) : act === 'halisaha' ? pitch(land, sec, pals) : act === 'gezi' || act === 'yuzme' ? shore(land, sec, pals, act === 'gezi') : OUT.includes(act) ? out(land, sec, long, pals, act) : TABLES.includes(act) || (pals.length > 1 && !act) ? table(land, site('kafe'), sec, pals) : act === 'gec' ? desk(land, site('is'), sec) : act === 'salon' ? gym(land, site('salon'), sec, pals) : park(place) && !pals.length ? bench(land, sec) : home(land, site('ev'), sec, pals);
  add('ev', 'ev1', undefined, true); add('is', 'is', open('is'), cut.cut === 'gec'); add('kafe', 'kafe', open('kafe'), cut.cut === 'masa'); add('salon', 'salon', open('salon'), cut.cut === 'salon'); if (cut.cut === 'hastane') add('hastane', 'hastane', either('Hospital', 'Hastane'), true); if (cut.cut === 'sahne') add('sahne', 'sahne', undefined, true);
  // Whoever is not with them is at their own door.
  const busy = new Set(cut.cast.map((a) => a.who)), at = new Map<number, number>(); for (const p of w.p) { const k = id(p[0]); if (!here(p) || k < 0 || busy.has('p' + k) || !land.homes.length || ['es', 'sevgili', 'bebek'].includes(p[1])) continue; const n = (k * 5 + 2) % land.homes.length, s = land.homes[n], m = at.get(n) ?? 0; at.set(n, m + 1); const spot = from(s, s.depthM / 2 + 1.5, 1.4 - m * 1.1); cut.cast.push({ who: 'p' + k, at: spot, to: s.facing + 0.5 - m, act: 'stand', tag: true }); }
  return { id: film.name, land: second ? 1 : 0, ...cut, build, signs, hour: moving ? 0.4 : (HOUR[act] ?? 0.5) + 0.004 * sec, mood: f.m * 20 };
}
const park = (p: string) => /park|orman/i.test(p);
/** The village from above, before anything has begun. */
export function above(film: Film, who: string[], sec: number, lands: [Land, Land | null], cities: string[]): Shot {
  const s = scene(film, who, 0, 9, 9, lands, cities), L = lands[0], out = dir(L.leave().out, L.centre), a = out + Math.PI + 0.5 + sec * 0.012, c = L.centre; return { ...s, cut: 'uzaktan', slide: 0, hour: 0.42, mood: 80, eye: { from: { x: c.x + Math.cos(a) * 46, y: c.y + Math.sin(a) * 46 }, up: 21, aim: c, high: 1, half: [24, 15] } };
}
const me = (at: V, to: number, act: Actor['act'], go = 0): Actor => ({ who: 'me', at, to, act, go, tag: true });
function home(land: Land, s: Site, sec: number, pals: string[]): Cut {
  const c = stepSeat(s), f = sec / 3.8, seat = (k: number) => ({ at: from(s, s.depthM / 2 + 0.75, c + (k ? 0.5 : -0.5)), to: s.facing }), n = Math.min(2, pals.length + 1), stand = (k: number) => from(s, s.depthM / 2 + 2.5, c + (k ? 0.9 : -0.7));
  return { cut: 'ev', slide: 0.7 * (f - 0.5), eye: land.eye('film/ev', from(s, s.depthM / 2 + 1.6, c * 0.5), s.facing, [4.9, 3.1], [10, 8, 6.5]), cast: [sits('me', seat(0), pals.length ? turnOf(0, n, f) : 0), ...pals.slice(0, 3).map((p, k) => (k ? { who: p, at: stand(k - 1), to: dir(stand(k - 1), seat(0).at), act: 'stand' as const, talk: 0, tag: true } : sits(p, seat(1), turnOf(1, n, f))))] };
}
function table(land: Land, s: Site, sec: number, pals: string[]): Cut {
  const f = sec / 3.8, n = pals.length + 1, stand = (k: number) => from(s, s.depthM / 2 + TABLE + 0.2 + k * 0.5, k ? 2 : -2.1);
  return { cut: 'masa', slide: 0.9 * (f - 0.5), eye: land.eye('film/kafe', from(s, s.depthM / 2 + TABLE, 0), s.facing, [4.4, 2.9], [9, 7.5, 6], 2.5, 0.9, [0.95, -0.95, 1.2, -1.2, 0.6, -0.6]), cast: [sits('me', seatAt(s, 1), turnOf(0, n, f)), ...pals.map((p, k) => (k < 3 ? sits(p, seatAt(s, [0, 3, 2][k]), turnOf(k + 1, n, f)) : { who: p, at: stand(k - 3), to: dir(stand(k - 3), from(s, s.depthM / 2 + TABLE, 0)), act: 'stand' as const, talk: turnOf(k + 1, n, f), tag: true }))] };
}
/** Late: alone at the table outside work. */
function desk(land: Land, s: Site, sec: number): Cut { return { cut: 'gec', slide: 0.6 * (sec / 3.8 - 0.5), eye: land.eye('film/is', from(s, s.depthM / 2 + 2.6, 0), s.facing, [4.6, 3], [9, 7.5, 6]), cast: [sits('me', seatAt(s, 1), 0)] }; }
function gym(land: Land, s: Site, sec: number, pals: string[]): Cut { const at = (k: number) => from(s, s.depthM / 2 + 3, (k - pals.length / 2) * 1.6); return { cut: 'salon', slide: 0.6 * (sec / 3.8 - 0.5), eye: land.eye('film/salon', at(0), s.facing, [4.8, 3.1], [9.5, 7.5, 6]), cast: [{ ...me(at(0), s.facing, 'work'), task: 'haul' }, ...pals.map((p, k): Actor => ({ who: p, at: at(k + 1), to: s.facing, act: 'work', task: 'haul', tag: true }))] }; }
function sick(land: Land, s: Site, sec: number, p: string | null): Cut { const seat = { at: from(s, s.depthM / 2 + 0.75, stepSeat(s)), to: s.facing }, at = from(s, s.depthM / 2 + 1.1, stepSeat(s) + (stepSeat(s) > 0 ? -1.5 : 1.5)); return { cut: 'hastane', slide: 0.5 * (sec / 3.8 - 0.5), eye: land.eye('film/hastane', from(s, s.depthM / 2 + 1.8, stepSeat(s) * 0.6), s.facing, [4.9, 3.2], [10, 8, 6.5]), cast: p ? [sits(p, seat, 0), me(at, dir(at, seat.at), 'stand')] : [sits('me', seat, 0)] }; }
/** A band on the boards, and them in front of it with their arms up. */
function concert(land: Land, s: Site, sec: number, pals: string[]): Cut {
  const band = onStage(s, sec, ['p0', 'p1']).filter((a) => a.on).map((a, k) => ({ ...a, who: 'u' + (20 + k), tag: false, wave: 0.3 + 0.3 * Math.sin(sec * 6 + k * 2), talk: 1 })), row = ['me', ...pals].map((p, k): Actor => { const at = from(s, s.depthM / 2 + 2.6 + (k % 2) * 0.9, (k - pals.length / 2) * 1.1); return { who: p, at, to: s.facing + Math.PI, act: 'stand', wave: 0.5 + 0.5 * Math.sin(sec * 4 + k * 1.7), tag: true }; }), rest = Array.from({ length: 5 }, (_, k): Actor => ({ who: 'u' + (30 + k), at: from(s, s.depthM / 2 + 4.4 + (k % 2) * 0.8, (k - 2) * 1.35), to: s.facing + Math.PI, act: 'stand', wave: k % 2 ? 0.5 + 0.5 * Math.sin(sec * 4.4 + k) : 0, tag: false }));
  return { cut: 'sahne', slide: 1.2 * (sec / 3.8 - 0.5), cast: [...band, ...row, ...rest], eye: land.eye('film/sahne', from(s, s.depthM / 2 + 1.6, 0), s.facing, [5.4, 3.5], [11, 9, 7], 4.2, 1.2, [0.75, -0.75, 1, -1, 0.5, -0.5]) };
}
/** A game on the green: everybody runs after what everybody runs after. */
function pitch(land: Land, sec: number, pals: string[]): Cut {
  const c = land.plan.clearings[0] ?? land.centre, m = { x: land.centre.x + (c.x - land.centre.x) * 0.1, y: land.centre.y + (c.y - land.centre.y) * 0.1 }, R = land.plan.greenRadiusM * 0.62, all = ['me', ...pals, ...['u40', 'u41', 'u42', 'u43'].slice(0, Math.max(1, 6 - pals.length))], pos = (k: number, t: number): V => { const a = (k / all.length) * 6.283 + 0.55 * Math.sin(t * 0.9 + k * 1.9) + t * 0.12, r = R * (0.72 + 0.26 * Math.sin(t * 1.3 + k * 2.3)); return { x: m.x + Math.cos(a) * r, y: m.y + Math.sin(a) * r }; };
  return { cut: 'saha', slide: 1.4 * (sec / 3.8 - 0.5), cast: all.map((p, k): Actor => { const at = pos(k, sec), next = pos(k, sec + 0.1); return { who: p, at, to: dir(at, next), act: 'walk', go: clamp(Math.hypot(next.x - at.x, next.y - at.y) * 6) * 1.5, tag: p[0] !== 'u' }; }), eye: land.eye('film/saha', m, dir(m, land.leave().in), [7.6, 4.8], [15, 13, 11], 6, 0.8) };
}
/** At the water, or where the road goes. */
function shore(land: Land, sec: number, pals: string[], away: boolean): Cut {
  const l = land.leave(), u = l.facing, all = ['me', ...pals.slice(0, 3)], end = land.sea ? l.out : l.in, side = (m: number, a: number): V => ({ x: end.x + Math.cos(u) * a - Math.sin(u) * m, y: end.y + Math.sin(u) * a + Math.cos(u) * m }), way = [side(0, land.sea ? -11 : -14), side(0, -2.2)];
  return { cut: 'kiyi', slide: 0.8 * (sec / 3.8 - 0.5), eye: { from: side(5.4, -13), up: 2.8, aim: side(0, -3.5), high: 1, half: [5.4, 3.4] }, cast: all.map((p, k): Actor => { if (away) { const q = walk(way, 2.2 + sec * 1.5 - k * 1.25), o = (k % 2 ? -0.4 : 0.4) * Number(k > 0); return { who: p, at: { x: q.x - Math.sin(u) * o, y: q.y + Math.cos(u) * o }, to: q.to, act: q.done ? 'stand' : 'walk', go: q.done ? 0 : 1.05, load: k ? undefined : 'left', tag: true }; } return { who: p, at: side((k - (all.length - 1) / 2) * 0.75, -1.4), to: u, act: 'sit', seat: 0.02, talk: turnOf(k, all.length, sec / 3.8), tag: true }; }) };
}
/** Out for a run, a ride or a walk: down the village road, past whoever is watching. */
function out(land: Land, sec: number, long: number, pals: string[], act: string): Cut {
  const a = land.plan.arrival, far = { x: a.x + (land.centre.x - a.x) * 0.12, y: a.y + (land.centre.y - a.y) * 0.12 }, way = land.way(far, land.door(land.site('ev'), 5)), v = act === 'yuruyus' ? 1.45 : 3, len = way.reduce((s, q, k) => s + (k ? Math.hypot(q.x - way[k - 1].x, q.y - way[k - 1].y) : 0), 0), start = Math.max(0, len * 0.5 - (v * long) / 2), mid = walk(way, len * 0.5), all = ['me', ...pals.slice(0, 3)];
  return { cut: 'yol', slide: 0, eye: land.eye('film/yol' + (v > 2), { x: mid.x, y: mid.y }, mid.to, [6.2, 3.9], [12, 10, 8], 2.8, 1, [0.6, -0.6, 0.9, -0.9, 0.35, -0.35]), cast: all.map((p, k): Actor => { const q = walk(way, start + sec * v - k * 0.9), o = k % 2 ? 0.75 : -0.1; return { who: p, at: { x: q.x - Math.sin(q.to) * o, y: q.y + Math.cos(q.to) * o }, to: q.to, act: 'walk', go: v > 2 ? 1.6 : 1, talk: v > 2 ? 0 : turnOf(k, all.length, sec / 3.8), tag: true }; }) };
}
function bench(land: Land, sec: number): Cut { const b = land.plan.benches[0], p = b ? benchSeat(land.plan, b, 0) : { ...land.centre, heading: 0 }; return { cut: 'park', slide: 1.1 * (sec / 3.8 - 0.5), cast: [sits('me', { at: p, to: p.heading }, 0)], eye: land.eye('film/park', p, p.heading, [6, 3.8], [12, 9.5, 7.5]) }; }
function leaving(land: Land, sec: number, pals: string[]): Cut {
  const l = land.leave(), u = l.facing, side = (m: number, a: number): V => ({ x: l.in.x + Math.cos(u) * a - Math.sin(u) * m, y: l.in.y + Math.sin(u) * a + Math.cos(u) * m }), q = walk([side(0, 1.2), l.out], sec * 1.65), eye: Eye = { from: side(4.6, -6.5), up: 2.6, aim: side(0, 5), high: 1.1, half: [5.6, 3.4] };
  return { cut: 'gidis', slide: 0, eye, cast: [{ ...me(q, q.to, q.done ? 'stand' : 'walk', q.done ? 0 : 1.1), load: 'left' }, ...pals.slice(0, 3).map((p, k): Actor => { const at = side([-1.7, 1.6, -2.7][k], [-0.9, -1.3, -2.1][k]); return { who: p, at, to: dir(at, q), act: 'stand', wave: 0.5 + 0.5 * Math.sin(sec * 1.7 + k * 2), tag: true }; })] };
}
