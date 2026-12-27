/**
 * A delivery, day by day, as it is seen in the village (C163): whoever's hours go to it that day sits at the work, whoever takes it over
 * walks up to the table, two who talk it through sit down together, and where nobody can, the table is empty. The days come from the count and nothing
 * here changes them.
 */
import { SEP, type View, type Way } from './deals';
import { from, walk, type Land } from './land';
import { homeOf, seatAt, sits, TABLE, turnOf, type Actor, type Shot } from './scenes';

/** Seconds a working day takes on the screen. */
export const DAY = 3.2;
export type Crew = { id: string; w: Way; v: View; /** Who is who on the screen: `me` and `p0`…, by their id. */ as: Record<string, string>; /** What is written above the house. */ sign: (n: number, over: boolean) => { text: string; on?: boolean } };
export const lastOf = (v: View, w: Way): number => Math.max(w.end.n ?? 0, ...w.run.used.filter((u) => u.deal === v.deal.id || u.deal === v.deal.id + SEP + 'ek').map((u) => u.n));
/** `t` is in days: 1.5 is noon of the first. */
export function crew(o: Crew, t: number, land: Land): Shot {
  const n = Math.max(1, Math.floor(t)), f = Math.min(0.999, Math.max(0, t - n)), site = land.site('is'), last = lastOf(o.v, o.w), ours = (k: number) => [...new Set(o.w.run.used.filter((u) => u.n === k && (u.deal === o.v.deal.id || u.deal === o.v.deal.id + SEP + 'ek')).map((u) => u.hand))], today = ours(n), over = n > last || (n === last && f > 0.72), before = ours(n - 1), sec = (t - 1) * DAY, talk = today.length > 1, all = Object.values(o.as);
  const base = { id: o.id, land: 0 as const, build: [{ form: 'is', site, g: 1 }, { form: homeOf(1), site: land.site('ev'), g: 1 }, { form: 'kafe', site: land.site('kafe'), g: 1 }], hour: over && n > last ? 0.5 : 0.36 + 0.3 * f, mood: o.v.deal.due && o.w.end.day && o.w.end.day > o.v.deal.due.day ? 62 : 80, slide: 0.7 * Math.sin(sec / 7), eye: land.eye('gunis', from(site, site.depthM / 2 + 2.6, 0), site.facing, [4.6, 3], [9, 7.5, 6]), signs: [{ ...o.sign(n, over), at: site, up: 5.6 }] };
  // Done: all who had a part in it stand in front of the house.
  if (over) return { ...base, cut: 'bitti', cast: all.slice(0, 5).map((who, i): Actor => ({ who, at: from(site, site.depthM / 2 + 1.7, (i - (Math.min(5, all.length) - 1) / 2) * 1.05), to: site.facing, act: 'stand', wave: 0.5 + 0.5 * Math.sin(sec * 1.8 + i * 1.7), tag: true })) };
  return { ...base, cut: 'is', cast: today.slice(0, 4).flatMap((h, i): Actor[] => { const who = o.as[h]; if (!who) return []; const seat = seatAt(site, [1, 0, 3, 2][i]); if (!before.includes(h) && f < 0.42) { const side = i % 2 ? 1 : -1, p = walk([from(site, site.depthM / 2 + TABLE + 3.4, side * 2.2), from(site, site.depthM / 2 + TABLE + 1.9, side * 0.9)], f * DAY * 1.45); return [{ who, at: p, to: p.to, act: p.done ? 'stand' : 'walk', go: p.done ? 0 : 1, tag: true }]; } return [sits(who, seat, talk ? turnOf(i, today.length, sec / 3.7) : 0)]; }) };
}
