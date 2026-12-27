/**
 * A small reader, asked the same thing twice, says nearly the same thing twice (C163). What it says once in three times is where it is wrong, so a
 * sentence is read three times over and only what most of the readings say is kept. Where they agree that there is a piece of work but not on whose it is
 * or how long it takes, that is left open: a question on the page is better than a day that is wrong.
 */
import { alike, days, minutes } from '@/app/(village)/dashboard/said';
import type { Line } from '@/lib/desk/people';
import { flat } from './mind';

const NOW = +new Date(2027, 0, 6, 9), KIN: Partial<Record<Line['sort'], string>> = { is: 'is', kalan: 'is' }, kin = (s: Line['sort']) => KIN[s] ?? s, near = (a: string, b: string) => (!a && !b) || !a || !b || alike(a, b) > 0 || flat(a) === flat(b);
const dayKey = (w: string) => (w ? JSON.stringify(days(w, NOW)) + (days(w, NOW).length ? '' : flat(w)) : ''), timed = (l: Line) => l.sort === 'yok' || l.sort === 'teslim';
/** Two readings speak of the same thing. */
const twin = (a: Line, b: Line): boolean => kin(a.sort) === kin(b.sort) && near(a.deal, b.deal) && (a.sort === 'yok' ? dayKey(a.when) === dayKey(b.when) : a.sort === 'gun' || a.sort === 'teslim' || (!!a.what === !!b.what && near(a.what, b.what)));
/** What most of them say, by what it comes to; nothing where each says another thing. */
function most(all: Line[], key: (l: Line) => string, word: (l: Line) => string): string { const n = new Map<string, number>(); for (const l of all) n.set(key(l), (n.get(key(l)) ?? 0) + 1); const [k, c] = [...n].sort((a, b) => b[1] - a[1])[0]; return c > all.length / 2 ? word(all.find((l) => key(l) === k)!) : ''; }

export function agree(readings: Line[][], teller: string): Line[] {
  if (readings.length < 3) return readings[0] ?? [];
  const me = flat(teller).split(' ')[0], who = (l: Line) => { const w = flat(l.who).split(' ')[0] ?? ''; return w === me ? 'ben' : w; }, long = (l: Line) => (timed(l) || l.sort === 'bekle' ? flat(l.long) : String(minutes(l.long) ?? '')), groups: { at: number; of: { r: number; l: Line }[] }[] = [];
  readings.forEach((lines, r) => lines.forEach((l, i) => { const fit = groups.filter((g) => !g.of.some((x) => x.r === r) && g.of.some((x) => twin(x.l, l))), g = fit.find((x) => x.of.some((y) => who(y.l) === who(l) && long(y.l) === long(l))) ?? fit[0]; if (g) g.of.push({ r, l }); else groups.push({ at: i, of: [{ r, l }] }); }));
  const out: Line[] = [];
  for (const g of groups.filter((x) => x.of.length > readings.length / 2).sort((a, b) => a.at - b.at)) {
    const all = g.of.map((x) => x.l), l: Line = { ...all[0], sort: (most(all, (x) => x.sort, (x) => x.sort) || all[0].sort) as Line['sort'], deal: most(all, (x) => flat(x.deal), (x) => x.deal) || (all.find((x) => x.deal)?.deal ?? ''), what: most(all, (x) => flat(x.what), (x) => x.what) || (all.find((x) => x.what)?.what ?? ''), who: most(all, who, (x) => x.who), long: most(all, long, (x) => x.long), when: most(all, (x) => dayKey(x.when), (x) => x.when), after: '' };
    const wants = [...new Set(all.flatMap((x) => x.after.split(/,| ve /).map((a) => a.trim())).filter(Boolean))]; l.after = wants.filter((a, i) => wants.findIndex((b) => alike(a, b) > 0) === i && all.filter((x) => alike(x.after, a) > 0).length > all.length / 2).join(', ');
    if ((timed(l) && !l.when) || ((l.sort === 'gun' || l.sort === 'kalan' || l.sort === 'birlikte') && !l.long)) continue; out.push(l);
  }
  return out;
}
