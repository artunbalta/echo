/**
 * A day of one of their worlds, as it is seen in the village (C145, C174, C180): a choice weighed on the green, news where it comes, the
 * evening it leaves behind, leaving by the water. Whoever is named in it is there under their own name, and nobody else is given one.
 * What nobody told of is in `happenings.ts`.
 */
import type { Pose } from '@/game/world/crowd';
import { benchSeat, blocked } from '@echo/planet';
import type { Spot } from './hinges';
import { behind, dir, from, walk, type Eye, type Land, type Site, type V } from './land';
import { air, moment, townOf, type Air } from './climate';
import { happen } from './happenings';
import { beatAt, DAY, SOON, type Beat, type World } from './lived';
import { palOf, type Plan } from './worlds';
import { either } from './tongue';

/** Who somebody is: `me`, `p0` one of theirs, `c0` a child, `u0` anybody. */
export type Actor = { who: string; at: V; /** The way they face, 0 east and a quarter turn north. */ to: number; act: Pose['activity']; go?: number; talk?: number; wave?: number; seat?: number; task?: Pose['task']; load?: Pose['load']; /** Metres they stand above the ground. */ on?: number; tag?: boolean };
/** Something standing on one of the old foundations; `g` is how far it has risen. */
export type Build = { form: string; site: Site; g: number };
export type Sign = { text: string; at: V; up: number; on?: boolean; /** Over somebody's head, like a name. */ soft?: boolean };
/** All there is to know to draw one window: `land` 0 is where they live now, 1 where they moved to. */
export type Shot = { id: string; land: 0 | 1; cut: string; build: Build[]; cast: Actor[]; eye: Eye; /** The camera slides this many metres to the side. */ slide: number; hour: number; mood: number; signs: Sign[]; /** The day it is and what it is like there; without one the sky is only how the year went. */ air?: Air };

export const clamp = (x: number) => Math.min(1, Math.max(0, x)), smooth = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const WALK = 1.45;
export const SIGNS: Record<Spot, string> = { ev: either('Home', 'Ev'), is: either('Work', 'İş'), yeni: either('New job', 'Yeni iş'), kampus: either('School', 'Okul'), dukkan: either('Your business', 'Kendi işin'), kafe: either('Your friends', 'Arkadaşların'), iskele: either('Leaving', 'Gitmek'), sahne: either('The stage', 'Sahne') };
/** The house grows with what is earned, against today. */
export const homeOf = (pay: number) => (pay < 0.9 ? 'ev0' : pay < 1.9 ? 'ev1' : 'ev2');
const spotOf = (land: Land, s: Spot): Site => (s === 'iskele' ? { ...land.leave().in, key: 'iskele', facing: land.leave().facing + Math.PI, depthM: 0, widthM: 2, door: 0 } : land.site(s));
/** Where one stands at the door of a place. */
export const doorOf = (land: Land, s: Spot): V => (s === 'iskele' ? land.leave().in : s === 'sahne' ? from(land.site(s), land.site(s).depthM / 2 + 1.6, 0) : land.door(land.site(s), 1.3));
const built = (land: Land, s: Spot, g = 1): Build => ({ form: s === 'ev' ? 'ev1' : s, site: land.site(s), g });
/** What stands in this village by picture `i` of this world: their home, the place friends meet, and whatever their days have gone to so far. */
export function standing(land: Land, w: World, i: number, here: boolean): Build[] {
  const now = weekOf(w, i), all = new Set<Spot>(['ev', 'kafe', w.work[now]]); if (here) { for (let t = 0; t <= now; t++) all.add(w.work[t]); for (const b of w.film.slice(0, i)) if (b.at !== 'sahne' && b.k !== 'olay') all.add(b.at); } return [...all].filter((s) => s !== 'iskele').map((s) => built(land, s));
}
const weekOf = (w: World, i: number) => Math.min(SOON - 1, Math.floor(w.film[i].day / 7));

/** A table with two on each side of it, in front of a house: where seat `i` is, and the way it looks. */
export const TABLE = 3.1; export const seatAt = (s: Site, i: number): { at: V; to: number } => ({ at: from(s, s.depthM / 2 + TABLE + (i < 2 ? -0.95 : 0.95), i % 2 ? 0.5 : -0.5), to: s.facing + (i < 2 ? 0 : Math.PI) });
export const sits = (who: string, p: { at: V; to: number }, talk: number, tag = true): Actor => ({ who, ...p, act: 'sit', seat: 0.3, talk, tag });
/** Talk goes round a table: one speaks, the rest listen. */
export const turnOf = (i: number, n: number, f: number) => Number(Math.floor(f * 9) % Math.max(1, n) === i);

/** `t` seconds into one of the worlds. `lands` are the two villages; the second is null while it is not built yet. */
export function shot(w: World, t: number, lands: [Land, Land | null], plan: Plan, now: number): Shot {
  const { b, i, k } = beatAt(w, t), leaves = w.film.findIndex((x) => x.k === 'varis'), gone = leaves >= 0 && i >= leaves, land = (gone && lands[1]) || lands[0], at: 0 | 1 = land === lands[1] ? 1 : 0, week = weekOf(w, i), hour = hourOf(b);
  const build = standing(land, w, i, !gone), sky = skyOf(at ? w.city : plan.home, new Date(now + b.day * DAY), hour), base = { id: w.id, land: at, build, hour: sky ? Math.min(0.765, Math.max(0.27, sky.light)) : LIGHT[hour], mood: w.mood[week], signs: [] as Sign[], slide: 0, ...(sky ? { air: sky } : {}) }, who = b.with.map((n) => palOf(plan.pals, n)).filter((x) => x >= 0).map((x) => 'p' + x);
  if (b.k === 'olay') { const x = happen(land, plan, b, who, k * b.s, w.work[week]), own = new Set((x.build ?? []).map((y) => y.site.key)); return { ...base, ...x, signs: x.signs ?? [], build: [...build.filter((y) => !own.has(y.site.key)), ...(x.build ?? [])] }; }
  // What is seen for the first time comes up out of the ground before their eyes.
  if (b.k !== 'karar' && b.at !== 'iskele' && !build.some((x) => x.form === b.at || (b.at === 'ev' && x.site.key === land.site('ev').key))) build.push(built(land, b.at, smooth((k * b.s) / 0.9)));
  if (b.k === 'karar') return weigh(land, w, b.turn!.at, b.turn!.side === 0, k, b.s, base, b.turn!.names);
  if (b.k === 'gidis') return { ...base, ...depart(land, who, k * b.s) }; if (b.k === 'varis') { const ev = build.find((x) => x.form.startsWith('ev')); if (ev) ev.g = smooth(k / 0.4); return { ...base, ...morning(land, plan, k * b.s, true) }; }
  if (b.k === 'satir' && (b.what === 'yuru' || ON_FOOT.test(b.text ?? ''))) return { ...base, ...stroll(land, who, k * b.s, b.s, RUNS.test(b.text ?? '')) };
  if (b.k === 'sabah') return { ...base, ...morning(land, plan, k * b.s) }; return { ...base, ...scene(land, plan, b.at, who, k * b.s, b.k === 'haber' ? 'haber' : b.k === 'is' ? 'is' : 'gun', b.k === 'is') };
}
/** The hour it is told in: what is said to be in the morning is, and an evening is an evening. */
type Hour = 8 | 12 | 16 | 18;
const LIGHT: Record<Hour, number> = { 8: 0.32, 12: 0.47, 16: 0.64, 18: 0.73 };
function hourOf(b: Beat): Hour { const t = b.text?.toLocaleLowerCase('tr-TR') ?? ''; return b.k === 'sabah' || /sabah|morning/.test(t) ? 8 : b.k === 'aksam' || /akşam|gece|evening|night/.test(t) ? 18 : (b.k === 'satir' || b.k === 'olay') && (b.at === 'ev' || b.at === 'kafe') ? 16 : 12; }
/** What that week of the year is like in their city; nothing where the city is not one we know. */
const skies = new Map<string, Air | null>();
function skyOf(city: string, d: Date, hour: Hour): Air | null { const day = Math.min(28, 1 + 7 * Math.floor(d.getDate() / 7)), k = city + d.getFullYear() + '.' + d.getMonth() + '.' + day + '.' + hour, had = skies.get(k); if (had !== undefined) return had; const t = city ? townOf(city) : undefined, a = t ? air(t, moment(t.zone, d.getFullYear(), d.getMonth() + 1, day, hour)) : null; if (skies.size > 900) skies.clear(); skies.set(k, a); return a; }
/** Somewhere with whoever is beside them: at a table in front of the place, on the bench by their own door, on the stage, by the water. */
export function scene(land: Land, plan: Plan, at: Spot, who: string[], s: number, cut: string, crew = false): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const f = s / 4.2, site = at === 'iskele' ? null : land.site(at); if (!site) return shore(land, who, s); if (at === 'ev') return home(land, plan, who, s); if (at === 'sahne') return { cut: 'sahne', slide: 0.9 * (f / 2 - 0.5), cast: onStage(site, s, ['me'], who), eye: land.eye('sahne', from(site, site.depthM / 2, 0), site.facing, [5, 3.3], [10.5, 8.5, 7], 3.2, 1.3) };
  const eye = at === 'kafe' ? land.eye('kafe', from(site, site.depthM / 2 + TABLE, 0), site.facing, [4.2, 2.8], [8.5, 7, 6], 2.5, 0.9, [0.95, -0.95, 1.2, -1.2, 0.6, -0.6]) : land.eye('gun' + at, from(site, site.depthM / 2 + 2.6, 0), site.facing, [4.6, 3], [9, 7.5, 6]);
  // An ordinary day has people of the place about, and none of them is given a name.
  const beside = who.slice(0, 3), others = crew && at !== 'dukkan' ? ['u2', 'u3'] : [], n = beside.length + others.length + 1;
  return { cut, slide: 0.8 * (f / 2 - 0.5), eye, cast: [sits('me', seatAt(site, 1), n > 1 ? turnOf(0, n, f) : 0), ...beside.map((x, i) => sits(x, seatAt(site, [0, 3, 2][i]), turnOf(i + 1, n, f))), ...others.map((x, i) => sits(x, seatAt(site, [0, 3][i]), turnOf(i + 1, n, f), false))] };
}
/** What is told on foot is seen on foot: "koştun", "yürüdünüz", "you walked"; not "yürüttün", which is a piece of work, nor "koşul". */
const RUNS = /(?<!\p{L})(koş(?!ul|uştur)|jog|ran(?!\p{L}| (?:out|into|late|over|through))|run(?!\p{L}| (?:out|into|late|over|through))|running(?! (?:out|into|late|low|over)))/iu, ON_FOOT = new RegExp(RUNS.source + '|(?<!\\p{L})(yürü(?!t)|dolaştı|gezindi|gezdi|tırman|walk|stroll|hik(?:ed|ing))', 'iu');
/** Along the road from their door to where friends sit, side by side where there is room. */
export function stroll(land: Land, who: string[], s: number, long: number, run: boolean): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const pace = WALK * (run ? 1.9 : 0.85), { way, start } = land.stroll(long * pace), me = walk(way, start + s * pace), look = walk(way, start + s * pace + 2), ahead = Math.hypot(look.x - me.x, look.y - me.y) > 0.4 ? dir(me, look) : me.to;
  const beside = who.slice(0, 2).map((x, i): Actor => { const m = i ? 0.95 : -0.95, at = { x: me.x - Math.sin(me.to) * m, y: me.y + Math.cos(me.to) * m }, late = walk(way, Math.max(0, start + s * pace - 1.05 * (i + 1))), here = blocked(land.graph, at) || land.height(at.x, at.y) <= 0 ? late : at; return { who: x, at: here, to: me.to, act: me.done ? 'stand' : 'walk', go: me.done ? 0 : run ? 1.6 : 0.9, talk: turnOf(i + 1, who.length + 1, s / 4), tag: true }; });
  return { cut: 'yaya', slide: 0, cast: [{ who: 'me', at: me, to: me.to, act: me.done ? 'stand' : 'walk', go: me.done ? 0 : run ? 1.6 : 0.9, talk: who.length ? turnOf(0, who.length + 1, s / 4) : 0, tag: true }, ...beside], eye: { from: behind(me, ahead), up: 3.1, aim: { x: me.x + Math.cos(ahead) * 5, y: me.y + Math.sin(ahead) * 5 }, high: 1.6, half: [5.4, 3.5] } };
}
/** By the water, with them or alone. */
export function shore(land: Land, who: string[], s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const l = land.leave(), u = l.facing, side = (m: number, a: number): V => ({ x: l.in.x + Math.cos(u) * a - Math.sin(u) * m, y: l.in.y + Math.sin(u) * a + Math.cos(u) * m }), me = walk([side(0.2, -4.2), side(0.2, -0.4)], s * WALK * 0.8), ahead = u + (who.length ? 0.9 : 0);
  return { cut: 'kiyi', slide: 0.6 * (s / 6 - 0.5), cast: [{ who: 'me', at: me, to: me.done ? ahead : me.to, act: me.done ? 'stand' : 'walk', go: me.done ? 0 : 0.8, load: who.length ? undefined : 'left', talk: me.done && who.length ? turnOf(0, who.length + 1, s / 4) : 0, tag: true }, ...who.slice(0, 2).map((x, i): Actor => { const at = side([1.5, -1.2][i], [-0.2, -0.1][i]); return { who: x, at, to: dir(at, me), act: 'stand', talk: turnOf(i + 1, who.length + 1, s / 4), wave: s < 1.6 ? 1 : 0, tag: true }; })], eye: { from: side(4.6, -6.5), up: 2.6, aim: side(0, 1.5), high: 1.1, half: [5.2, 3.3] } };
}

/** On the green: one, then the other, then off to the one they chose. */
function weigh(land: Land, w: World, at: [Spot, Spot], yes: boolean, k: number, long: number, base: Omit<Shot, 'cut' | 'cast' | 'eye'>, names: [string, string]): Shot {
  const [A, B] = at.map((s) => spotOf(land, s)), took = yes ? 0 : 1, C = took ? B : A, p = land.stand(A, B), a = dir(p, A), b = dir(p, B), c = dir(p, C), second = Math.atan2(Math.sin(b - a), Math.cos(b - a)), look = k < 0.55 ? a + second * smooth((k - 0.24) / 0.12) : mix(b, b + Math.atan2(Math.sin(c - b), Math.cos(c - b)), smooth((k - 0.55) / 0.12)), gone = Math.max(0, (k - 0.6) * long) * WALK;
  for (const [i, s] of at.entries()) { if (s === 'iskele' || s === 'ev' || s === 'kafe') continue; const had = base.build.find((x) => x.site.key === land.site(s).key), g = (had ? 1 : smooth((k - (i ? 0.2 : 0)) / 0.12)) * (i === took ? 1 : 1 - (had ? 0 : smooth((k - 0.66) / 0.2))); if (!had) base.build.push(built(land, s, g)); }
  const way = land.way(p, doorOf(land, at[took])), me = walk(way, gone), going = gone > 0.05, face = going ? me.to : look, eye: Eye = { from: behind(me, look), up: 3.3, aim: { x: me.x + Math.cos(look) * 8, y: me.y + Math.sin(look) * 8 }, high: 2.1, half: [7.2, 4.4] };
  const sign = (i: number): Sign => ({ text: names[i], at: i ? B : A, up: at[i] === 'iskele' ? 2.6 : 5.6, on: k > 0.6 && i === took });
  return { ...base, cut: 'karar', cast: [{ who: 'me', at: me, to: face, act: going ? 'walk' : 'stand', go: going ? 1 : 0, tag: true }], eye, slide: 0, signs: [sign(0), sign(1)] };
}
/** Leaving: whoever is close to them stays on the shore. */
export function depart(land: Land, who: string[], s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const l = land.leave(), u = l.facing, side = (m: number, a: number): V => ({ x: l.in.x + Math.cos(u) * a - Math.sin(u) * m, y: l.in.y + Math.sin(u) * a + Math.cos(u) * m }), me = walk([side(0, 1.2), l.out], s * WALK * 1.15);
  return { cut: 'gidis', slide: 0, cast: [{ who: 'me', at: me, to: me.to, act: me.done ? 'stand' : 'walk', go: me.done ? 0 : 1.1, load: 'left', tag: true }, ...who.slice(0, 3).map((x, i): Actor => { const at = side([-1.7, 1.6, -2.7][i], [-0.9, -1.3, -2.1][i]); return { who: x, at, to: dir(at, me), act: 'stand', wave: 0.5 + 0.5 * Math.sin(s * 1.7 + i * 2), tag: true }; })], eye: { from: side(4.6, -6.5), up: 2.6, aim: side(0, 5), high: 1.1, half: [5.6, 3.4] } };
}
/** Whoever they live with, and their children: under their own names where those were said. */
const mateOf = (plan: Plan) => (!plan.ground.pair ? null : plan.ground.mate && palOf(plan.pals, plan.ground.mate) >= 0 ? { who: 'p' + palOf(plan.pals, plan.ground.mate), tag: true } : { who: 'es', tag: false });
const youngOf = (plan: Plan, i: number) => { const name = plan.ground.young?.[i], x = name ? palOf(plan.pals, name) : -1; return x >= 0 ? { who: 'p' + x, tag: true } : { who: 'c' + i, tag: false }; };
/** Out of the door. */
export function morning(land: Land, plan: Plan, s: number, fresh = false): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const ev = land.site('ev'), door = land.door(ev, 0.9), out = from(ev, ev.depthM / 2 + 7.2, ev.door * 0.4), way = fresh ? [out, door] : [door, out], me = walk(way, Math.max(0, s - (fresh ? 0.6 : 0.5)) * WALK), cast: Actor[] = [{ who: 'me', at: me, to: me.to, act: me.done || s < 0.5 ? 'stand' : 'walk', go: me.done || s < 0.5 ? 0 : 1, tag: true, load: fresh ? 'left' : undefined }];
  const mate = mateOf(plan); if (mate && !fresh) { const at = from(ev, ev.depthM / 2 + 1, ev.door + (ev.door > 0 ? -1.5 : 1.5)); cast.push({ ...mate, at, to: dir(at, me), act: 'stand', wave: s > 0.8 && s < 3.4 ? 1 : 0 }); }
  return { cut: 'sabah', cast: [...cast, ...children(ev, plan, s)], slide: 0.5 * (s / 5 - 0.5), eye: land.eye('sabah' + ev.key, from(ev, ev.depthM / 2 + 3.2, 0), ev.facing, [5.6, 3.5]) };
}
/** They run about in front of the house. */
const children = (ev: Site, plan: Plan, s: number, but: string[] = []): Actor[] => Array.from({ length: Math.min(2, plan.ground.kids) }, (_, i) => { const a = s * 0.85 + i * 2.7, side = ev.door > 0 ? -1 : 1, at = from(ev, ev.depthM / 2 + 3.4 + Math.cos(a) * 1.2, side * (ev.widthM / 2 - 0.3) + Math.sin(a) * 1.4); return { ...youngOf(plan, i), at, to: ev.facing + Math.atan2(Math.cos(a) * 1.4, -Math.sin(a) * 1.2), act: 'play' as const, go: 1 }; }).filter((x) => !but.includes(x.who));
/** On the stage, whoever is on it; those who came for them stand in front, and people come to see. */
export function onStage(s: Site, sec: number, up: readonly string[] = ['me', 'p0', 'p1'], front: string[] = []): Actor[] {
  const on = (i: number): V => from(s, 0.6, [0, -1.5, 1.5][i]), crowd = [[2.6, -1.4], [3.1, 0.3], [2.5, 1.7], [4, -0.6], [4.1, 1.1]].map(([a, c]) => from(s, s.depthM / 2 + a, c)); return [...up.map((who, i): Actor => ({ who, at: on(i), to: s.facing, act: 'stand', on: 0.42, wave: 0.5 + 0.5 * Math.sin(sec * 2 + i * 1.9), talk: 0.4, tag: true })), ...crowd.map((at, i): Actor => ({ who: front[i] ?? 'u' + (i + 3), at, to: s.facing + Math.PI + (i - 2) * 0.1, act: 'stand', wave: i % 2 ? 0.5 + 0.5 * Math.sin(sec * 2.3 + i) : 0, tag: !!front[i] }))];
}
/** At home: on the bench by the door, with whoever is there. */
export function home(land: Land, plan: Plan, who: string[], s: number): Pick<Shot, 'cut' | 'cast' | 'eye' | 'slide'> {
  const ev = land.site('ev'), f = s / 4.2, c = stepSeat(ev), n = who.length + 1, seat = (i: number) => ({ at: from(ev, ev.depthM / 2 + 0.75, c + (i ? 0.5 : -0.5)), to: ev.facing }), third = from(ev, ev.depthM / 2 + 2.5, c - 0.2), cast: Actor[] = [sits('me', seat(0), n > 1 ? turnOf(0, n, f) : 0)];
  if (who[0]) cast.push(sits(who[0], seat(1), turnOf(1, n, f))); if (who[1]) cast.push({ who: who[1], at: third, to: dir(third, from(ev, ev.depthM / 2 + 0.75, c)), act: 'stand', talk: turnOf(2, n, f), tag: true });
  return { cut: 'ev', cast: [...cast, ...(who.length > 1 ? [] : children(ev, plan, s, who))], slide: 0.7 * (f / 2 - 0.5), eye: land.eye('ev' + ev.key, from(ev, ev.depthM / 2 + 1.6, c * 0.5), ev.facing, [4.7, 3], [9, 7.5, 6]) };
}
/** Nothing is known of them yet: they sit on the green, by themselves. */
export function alone(land: Land, s: number): Shot {
  const kafe = land.site('kafe'), b = land.plan.benches[0], p = b ? benchSeat(land.plan, b, 0) : { ...land.door(kafe), heading: kafe.facing }; return { id: 'bos', land: 0, cut: 'yalniz', build: [], hour: 0.4, mood: 70, signs: [], slide: 1.1 * Math.sin(s * 0.13), cast: [sits('me', { at: p, to: p.heading }, 0)], eye: land.eye('yalniz', p, p.heading, [6, 3.8], [12, 9.5, 7.5]) };
}
/** The bench by the door stands on the side of the house the door leaves free. */
export const stepSeat = (ev: Site) => (ev.door > 0 ? -1 : 1) * (ev.widthM / 2 - 1.2);
/** Everybody who is about while they walk in it themselves: friends at the table, whoever they live with at the door, people at work. */
export function around(land: Land, plan: Plan, work: Spot, stage: boolean, sec: number): Actor[] {
  const f = sec / 3.9, kafe = land.site('kafe'), ev = land.site('ev'), mate = mateOf(plan), sat = plan.ground.near.map((n) => palOf(plan.pals, n)).filter((x) => x >= 0).map((x) => 'p' + x).filter((x) => x !== mate?.who && !plan.ground.young?.some((_, i) => youngOf(plan, i).who === x)).slice(0, 3), out: Actor[] = sat.map((x, i) => sits(x, seatAt(kafe, [0, 3, 2][i]), turnOf(i, sat.length, f)));
  if (stage) out.push(...onStage(land.site('sahne'), sec, [])); if (mate) out.push(sits(mate.who, { at: from(ev, ev.depthM / 2 + 0.75, stepSeat(ev)), to: ev.facing }, 0, mate.tag)); out.push(...children(ev, plan, sec));
  if (work !== 'ev' && work !== 'kafe' && work !== 'iskele' && work !== 'sahne') { const at = land.site(work); if (work === 'dukkan') out.push({ who: 'u4', at: from(at, at.depthM / 2 + 3.5, -0.3), to: at.facing + Math.PI, act: 'stand', tag: false }); else out.push(sits('u2', seatAt(at, 0), turnOf(0, 2, f), false), sits('u3', seatAt(at, 3), turnOf(1, 2, f), false)); } return out;
}
/** What has to be standing for a choice to be walked to. */
export function wanted(land: Land, work: Spot, asked: Spot[]): Build[] { return [...new Set<Spot>(['ev', 'kafe', work, ...asked])].filter((s) => s !== 'iskele').map((s) => built(land, s)); }
