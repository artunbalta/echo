/**
 * WHAT ANSWERS A QUESTION, OUT OF ALL OF IT (C175). Whoever reads for them is given everything they told and what stands on the calendar; what comes back is a few words
 * and which sentences they rest on. Those are looked up here, on their own desk, and shown with the day they were said. The rule of words (`told.ts`) answers where nobody reads.
 */
import { timed } from './agenda';
import { toldOf } from './hinges';
import { nextOf, type Item, type Profile } from './memory';
import type { Told } from './told';

const DAY = 864e5, on = (at: string | number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The calendar from two months ago on, a line each: what is still to come first, as the days come. */
export function rowsOf(p: Profile, now: number): { id: string; line: string }[] {
  const at = (n: Item) => nextOf(n, now) || 0, all = p.items.filter((n) => (n.kind === 'events' || n.kind === 'meetings') && (n.day || n.external || n.loose || !n.filled) && at(n) > now - 60 * DAY && at(n) < now + 400 * DAY), over = (n: Item) => n.state === 'oldu' || n.state === 'olmadi' || (at(n) < now - DAY / 2 && !n.loose);
  const line = (n: Item) => { const d = new Date(at(n)), day = n.filled && !n.day ? n.loose ?? '' : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }), said = timed(n, now).replace(/^Today/, 'Bugün').replace(/^Tomorrow/, 'Yarın').replace(/^Yesterday/, 'Dün').replace(/(\d\d):(\d\d)$/, '$1.$2'); return [(/^(Bugün|Yarın|Dün)/.test(said) ? said.split(' ')[0].toLocaleLowerCase('tr-TR') + ', ' : '') + day + (/\d\d\.\d\d$/.test(said) ? ' ' + said.slice(-5) : ''), n.title, (n.who ?? []).join(', '), over(n) ? (n.state === 'olmadi' ? 'olmadı' : n.state === 'oldu' ? 'oldu' : 'günü geçti') : 'olacak'].filter(Boolean).join(' | ').slice(0, 230); };
  return [...all.filter((n) => !over(n)).sort((a, b) => at(a) - at(b)).slice(0, 34), ...all.filter(over).sort((a, b) => at(b) - at(a)).slice(0, 26)].map((n) => ({ id: n.id, line: line(n) }));
}
export type Full = { say: string; lines: Told[]; rows: Item[] };
/** What is sent, and how what comes back is read against it. */
export function question(p: Profile, q: string, now: number) {
  const all = toldOf(p, undefined, false), rows = rowsOf(p, now); if (!all) return null; const by = new Map(p.items.map((n) => [n.id, n]));
  return { body: { text: all.text, question: q, today: new Date(now).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }), rows: rows.map((r) => r.line) }, read: (x: { say?: unknown; said?: unknown; days?: unknown }): Full | null => {
    if (typeof x?.say !== 'string' || !Array.isArray(x.said) || !Array.isArray(x.days)) return null;
    const lines = x.said.flatMap((n) => { const s = all.at[n - 1], g = s && by.get(s.page), part = g?.parts?.find((y) => y.text.includes(s.quote)); return s && g ? [{ id: g.id, text: s.quote, at: on(part?.at ?? g.at) }] : []; }), days = x.days.flatMap((n) => by.get(rows[n - 1]?.id) ?? []); return { say: lines.length || days.length ? x.say : '', lines, rows: days };
  } };
}
