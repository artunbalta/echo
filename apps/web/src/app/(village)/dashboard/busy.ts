/**
 * What the company may be told of somebody's own calendar (C163): that they cannot, and when. What it is, with whom and where never leaves
 * the desk: the sentence is made of a day and two hours and of nothing else of the page.
 */
import type { Company } from '@/lib/desk/people';
import { works } from '@/lib/desk/teslim';
import { HOLIDAYS, ledger, live, noon } from './deals';
import { nextOf, type Item, type Profile } from './memory';
import { dayOf } from './said';
import { either } from './tongue';

const two = (n: number) => String(n).padStart(2, '0');
/** "13 Ocak çarşamba 14.00-15.00 arasında uygun değilim." Where nobody said how long it lasts, an hour. */
export const sentence = (at: number): string => { const d = new Date(at), e = new Date(at + 36e5); return either(`I am not free on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', weekday: 'long' }).replace(',', '')} between ${two(d.getHours())}.${two(d.getMinutes())} and ${two(e.getHours())}.${two(e.getMinutes())}.`, `${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })} ${two(d.getHours())}.${two(d.getMinutes())}-${two(e.getHours())}.${two(e.getMinutes())} arasında uygun değilim.`); };
/** The next hours of theirs that stand in the way of a delivery they have a part in, and that nobody was told of. */
export function busy(p: Profile, c: Company | null | undefined, own: string, now: number): { id: string; text: string }[] {
  if (!c) return []; const L = ledger(c, now), mine = L.deals.filter((d) => live(d) && d.pieces.some((x) => x.who === own && !x.finished && !x.off)); if (!mine.length) return [];
  const far = Math.max(now + 7 * 864e5, ...mine.map((d) => (d.due ? noon(d.due.day) + 864e5 : 0))), away = L.away.filter((a) => a.who === own).map((a) => a.shut);
  const open = (i: Item) => (i.kind === 'meetings' || i.kind === 'events') && (i.filled ? !!i.clock && i.state === 'olacak' : i.state !== 'olmadi' && !i.whole) && !!Date.parse(i.at);
  return p.items.filter(open).map((i) => ({ id: i.id, at: nextOf(i, now) })).filter(({ id, at }) => { const d = new Date(at), m = d.getHours() * 60 + d.getMinutes(), day = dayOf(at); return at > now && at < far && works({ holidays: HOLIDAYS(day) }, day) && m >= 480 && m < 1080 && !p.deaf?.['mesgul.' + id] && !away.some((s) => day >= s.day && day <= (s.to ?? s.day) && (s.from === undefined || (s.from <= m && (s.till ?? 1440) > m))); }).sort((a, b) => a.at - b.at).filter((x, i, l) => l.findIndex((y) => y.at === x.at) === i).map(({ id, at }) => ({ id, text: sentence(at) }));
}
