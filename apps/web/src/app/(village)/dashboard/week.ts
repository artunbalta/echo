/**
 * A week of something that asks for days on the spot, day by day in the village (C156): the walk to it on the days it has to be, their own table on the
 * others. Only how many days is known, not which: they are spread over the working week, and that is said beside it.
 */
import { from, walk, type Land } from './land';
import { homeOf, seatAt, sits, stepSeat, TABLE, turnOf, type Actor, type Build, type Shot } from './scenes';
import { either } from './tongue';

export const WEEK = 7, /** Seconds a day takes. */ ADAY = 3, NAMES = either(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar']);
const SPREAD: number[][] = [[], [2], [1, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
/** Which days of the week they would be there. */
export const daysOf = (n: number): number[] => SPREAD[Math.min(7, Math.max(0, Math.round(n)))];
export type Doing = 'orada' | 'evden' | 'bos';
export const doingOn = (n: number, day: number): Doing => (daysOf(n).includes(day) ? 'orada' : day < 5 ? 'evden' : 'bos');
export type Week = { id: string; /** Days on the spot; none where it is all done from home. */ days: number; /** More than they can make: the days over it are seen to be too many. */ most?: number };
const stands = (land: Land): Build[] => (['ev', 'kampus', 'kafe'] as const).map((s) => ({ form: s === 'ev' ? homeOf(1) : s, site: land.site(s), g: 1 }));
export function week(o: Week, t: number, land: Land): Shot {
  const at = ((t % WEEK) + WEEK) % WEEK, day = Math.min(6, Math.floor(at)), k = at - day, sec = at * ADAY, f = sec / 3.7, doing = doingOn(o.days, day), past = daysOf(o.days).filter((d) => d <= day).length, over = o.most !== undefined && doing === 'orada' && past > o.most, base = { id: o.id, land: 0 as const, build: stands(land), slide: 0.5 * Math.sin(sec / 6), hour: 0.36 + 0.3 * k, mood: over ? 55 : 74 }, sign = (text: string, at: Shot['signs'][0]['at'], up: number, on = false): Shot['signs'] => [{ text, at, up, on }];
  if (doing === 'orada') {
    const c = land.site('kampus'), road = land.way(land.door(land.site('ev'), 0.9), land.door(c, 1.6)), long = road.reduce((a, p, i) => (i ? a + Math.hypot(p.x - road[i - 1].x, p.y - road[i - 1].y) : 0), 0), eye = land.eye('hafta-kampus', from(c, c.depthM / 2 + 2.8, 0), c.facing, [5, 3.2], [10, 8, 6.5]), text = over ? either(`${NAMES[day]}: over your limit`, `${NAMES[day]}: sınırını aşıyor`) : either(`${NAMES[day]}: there`, `${NAMES[day]}: orada`), others: Actor[] = [sits('u6', seatAt(c, 0), turnOf(0, 3, f), false), sits('u7', seatAt(c, 3), turnOf(1, 3, f), false)];
    // The last steps of the way there, then a seat among the others.
    if (k < 0.34) { const p = walk(road, Math.max(0, long - 0.34 * ADAY * 1.35) + k * ADAY * 1.35); return { ...base, cut: 'gidis', eye, cast: [{ who: 'me', at: p, to: p.to, act: 'walk', go: 1, tag: true }, ...others], signs: sign(text, c, 5.8, over) }; }
    return { ...base, cut: 'orada', eye, cast: [sits('me', seatAt(c, 1), turnOf(2, 3, f)), ...others], signs: sign(text, c, 5.8, over) };
  }
  if (doing === 'evden') { const s = land.site('kafe'); return { ...base, cut: 'evden', eye: land.eye('hafta-ev', from(s, s.depthM / 2 + TABLE, 0), s.facing, [4.2, 2.8], [8.5, 7, 6], 2.5, 0.9), cast: [sits('me', seatAt(s, 1), 0)], signs: sign(either(`${NAMES[day]}: from home`, `${NAMES[day]}: uzaktan`), s, 5.4) }; }
  const ev = land.site('ev'), c = stepSeat(ev); return { ...base, cut: 'bos', eye: land.eye('hafta-bos' + ev.key, from(ev, ev.depthM / 2 + 1.6, c * 0.5), ev.facing, [4.7, 3], [9, 7.5, 6]), cast: [sits('me', { at: from(ev, ev.depthM / 2 + 0.75, c - 0.5), to: ev.facing }, 0)], signs: sign(either(`${NAMES[day]}: free`, `${NAMES[day]}: boş`), ev, 5.2) };
}
