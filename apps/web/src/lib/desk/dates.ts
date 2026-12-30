import type { Item, Profile } from '@/app/(village)/dashboard/memory';

/**
 * WHAT HAS A DAY ON A DESK THAT IS NOT OPEN (C190). The desk counts its days in the browser of whoever sits at it. While it is closed the server says
 * them: to the calendar in their phone and in the letter of the morning. So whose midnight it is has to be known here, and goes by the zone that
 * was kept with the desk.
 */
export type Desk = Pick<Profile, 'name' | 'items'> & Partial<Pick<Profile, 'lang' | 'words' | 'zone' | 'updated'>>;
export type Dated = { id: string; title: string; /** The day itself, as it is written where they are. */ day: string; /** The moment, where an hour was said. */ at?: number; /** Minutes. */ long?: number; /** Out of a calendar of theirs, where it stands already. */ theirs: boolean; /** Out of what they told, and nothing was heard of it since. */ open: boolean; /** It has been. */ over: boolean; /** Told before its hour, and not only afterwards: what was only ever told as past is no entry of a calendar. */ planned: boolean };
const DAY = 864e5;

export const zoneOf = (x: unknown): string => { if (typeof x === 'string' && x.length < 64) try { new Intl.DateTimeFormat('en', { timeZone: x }); return x; } catch { /* no such place */ } return 'UTC'; };
const parts = (t: number, zone: string) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map((p) => [p.type, p.value]));
/** The day a moment falls on, there: "2026-12-30". */
export const dayAt = (t: number, zone: string): string => { const p = parts(t, zone); return `${p.year}-${p.month}-${p.day}`; };
/** The moment it is that hour of that day, there. Looked at twice, for the night on which the clocks change. */
export function hourOf(day: string, hour: number, zone: string): number {
  const want = Date.parse(day + 'T00:00:00Z') + hour * 36e5; let t = want;
  for (let i = 0; i < 2; i++) { const p = parts(t, zone); t += want - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`); }
  return t;
}
export const later = (day: string, by: number): string => new Date(Date.parse(day + 'T12:00:00Z') + by * DAY).toISOString().slice(0, 10);
/** What the desk calls it, in the language it speaks: a page in the browser keeps the words it has learnt, here they are read off the desk. */
export const named = (p: Desk, title: string): string => { const t = title.trim(); return p.lang === 'en' ? (p.words?.[t] ?? p.words?.[t.toLocaleLowerCase('tr-TR')] ?? t) : t; };

/** All of it between two moments, in order. What was called off is not among it. */
export function datesOf(p: Desk, from: number, to: number): Dated[] {
  const zone = zoneOf(p.zone), out: Dated[] = [], told = new Map((p.items as Item[]).map((n) => [n.id, Date.parse(n.at) || 0]));
  for (const n of p.items as Item[]) {
    if ((n.kind !== 'events' && n.kind !== 'meetings') || n.state === 'olmadi' || (n.filled && !n.day) || typeof n.title !== 'string' || !n.title.trim()) continue;
    const clock = n.filled ? !!n.clock : !n.whole;
    // A whole day out of a calendar begins at midnight: its middle falls on the same day in every zone near by.
    for (const t of n.times?.length ? n.times : [Date.parse(n.at)]) if (t >= from && t < to) out.push({ id: n.id + (n.times?.length ? '.' + t : ''), title: named(p, n.title).replace(/\s+/g, ' ').slice(0, 120), day: dayAt(n.whole ? t + DAY / 2 : t, zone), ...(clock ? { at: t } : {}), ...(n.long ? { long: n.long } : {}), theirs: !n.filled && (!!n.external || n.src === 'Takvim'), open: !!n.filled && n.state === 'olacak', over: n.state === 'oldu', planned: !n.filled || n.state === 'olacak' || t > Math.min(...(n.from ?? []).map((x) => told.get(x) ?? Infinity)) });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || (a.at ?? 0) - (b.at ?? 0) || a.title.localeCompare(b.title));
}
/** When they last told something. */
export const lastTold = (p: Desk): number => Math.max(0, ...(p.items as Item[]).filter((n) => n.kind === 'journal' || n.story).map((n) => Math.max(Date.parse(n.at) || 0, ...(n.parts ?? []).map((x) => x.at || 0))));
