/**
 * THE SECOND LISTENER (C165). What was heard of a delivery is said back one plain sentence at a time, and whoever listens a second time says of
 * each how likely it is so (`again.ts`). Here is what the sentences are and what becomes of the ones that were denied: such a thing is taken out
 * and asked about, never put right by a guess. Only an order between two pieces of work may be put in where the first listening missed it.
 *
 * Of what was answered only marks are kept, no words. They hang on the saying they were made after, and hold for whoever hears everything they
 * were made from, for as long as all of it stands (`seen`).
 */
import type { Company } from '@/lib/desk/people';
import type { By, Deal, Ledger, Piece } from './deals';
import { noon } from './said';

export type Kind = 'gun' | 'kim' | 'sure' | 'bitti' | 'bekle' | 'ek' | 'sira' | 'gunluk' | 'yok';
/** Something that was heard once and is not believed until somebody says it again. */
export interface Doubt { kind: Kind; deal?: string; piece?: string; who?: string; /** Minutes, or days that are waited. */ n?: number; day?: string; by: By; /** It has been spoken of since: it is known no better, and is asked as anything unsaid is, not said back to them again. */ over?: true }
/** `want`: it was heard, and should be so; without it, it is an order nobody was heard to give. `at`: when it was last said. `from`: which saying it stands on, where that is not one of the delivery's own. */
export interface Asked { text: string; kind: Kind; mark: string; want: boolean; at: number; from?: string; mend: () => void }

const DAYS = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'], MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const dated = (d: string) => { const x = new Date(noon(d)); return `${x.getDate()} ${MONTHS[x.getMonth()]} ${DAYS[x.getDay()]}`; };
const long = (m: number) => [Math.floor(m / 60) ? `${Math.floor(m / 60)} saat` : '', m % 60 ? `${m % 60} dakika` : ''].filter(Boolean).join(' '), clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** A few letters that stand for a sentence and do not say it. */
const mark = (...x: (string | number)[]) => { let h = 2166136261; for (const c of x.join('|').toLocaleLowerCase('tr-TR')) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return (h >>> 0).toString(36); };

/** All that can be asked of some deliveries. `open`: every one there is, `only`: the ones that are asked of. */
export function sentences(c: Pick<Company, 'people' | 'units'>, L: Ledger, open: Deal[], only: Deal[] = open): Asked[] {
  const name = (id: string) => c.people.find((p) => p.id === id)?.name ?? (id.startsWith('b.') ? c.units.find((u) => u.id === id.slice(2))?.name : undefined) ?? id.replace(/^x\./, ''), out: Asked[] = [], doubt = (x: Doubt) => { L.doubts.push(x); };
  const works = (who: string) => only.some((d) => d.pieces.some((p) => !p.off && p.who === who));
  for (const d of only) {
    const own = d.pieces.filter((p) => !p.off), a = open.length > 1 ? `"${d.name}" teslimindeki ` : '';
    if (d.due) { const { day, by } = d.due; out.push({ text: `"${d.name}" için söz verilen gün ${dated(day)}.`, kind: 'gun', mark: mark('gun', d.name, day), want: true, at: by.at, mend: () => { d.due = undefined; doubt({ kind: 'gun', deal: d.id, day, by }); } }); }
    const ask = (p: Piece, kind: Kind, value: string | number, text: string, mend: () => void, more: Partial<Doubt> = {}) => out.push({ text: `${a}"${p.what}" ${text}`, kind, mark: mark(kind, d.name, p.what, value), want: true, at: p.said?.[kind] ?? p.by.at, mend: () => { mend(); doubt({ kind, deal: d.id, piece: p.id, by: p.by, ...more }); } });
    for (const p of own) {
      if (p.wait) { ask(p, 'bekle', p.wait, `için ${p.wait} iş günü beklenecek.`, () => { p.wait = undefined; p.out = true; }, { n: p.wait }); continue; }
      const rest = p.min === null ? null : Math.max(0, p.min - p.done);
      if (p.finished || rest === 0) { ask(p, 'bitti', '', 'işi bitti.', () => { p.finished = undefined; if (rest === 0) { p.min = null; p.done = 0; } }); continue; }
      if (p.who) ask(p, 'kim', p.who, `işini ${name(p.who)} yapacak.`, () => { p.who = null; }, { who: p.who });
      if (rest !== null) ask(p, 'sure', rest, `işinin kalanı ${long(rest)} sürer.`, () => { p.min = null; p.done = 0; }, { n: rest });
      if (p.extra) ask(p, 'ek', p.extra, `sonradan istendi ve ${{ acik: 'alınıp alınmayacağına daha karar verilmedi', icinde: 'aynı teslime alındı', ayri: 'ayrı teslim edilecek' }[p.extra]}.`, () => {});
    }
    // Every two of them: the order that was heard, and the one that was not.
    const rest = own.filter((p) => !p.finished), leads = (from: string, to: string): boolean => { const p = own.find((x) => x.id === from); return !!p && p.after.some((x) => x === to || leads(x, to)); };
    for (const p of rest) for (const q of rest) if (p !== q) {
      const had = p.after.includes(q.id); if (!had && (leads(p.id, q.id) || leads(q.id, p.id) || p.what === q.what)) continue;
      out.push({ text: `${a}"${p.what}" işine, "${q.what}" bitmeden başlanamayacağı söylendi.`, kind: 'sira', mark: mark('sira', d.name, p.what, q.what), want: had, at: had ? (p.said?.sira ?? p.by.at) : 0, mend: () => { if (had) p.after = p.after.filter((x) => x !== q.id); else if (!leads(q.id, p.id)) p.after.push(q.id); } });
    }
  }
  for (const g of [...L.give]) { const d = g.deal ? only.find((x) => x.id === g.deal) : undefined; if (g.deal ? d : works(g.who)) out.push({ text: `${name(g.who)} ${d ? `"${d.name}" için ` : ''}günde ${long(g.min)} ayırabiliyor.`, kind: 'gunluk', mark: mark('gunluk', d?.name ?? '', g.who, g.min), want: true, at: g.by.at, from: g.by.told, mend: () => { L.give = L.give.filter((x) => x !== g); doubt({ kind: 'gunluk', ...(d ? { deal: d.id } : {}), who: g.who, n: g.min, by: g.by }); } }); }
  for (const x of [...L.away]) if (works(x.who)) { const s = x.shut, hours = s.from !== undefined || s.till !== undefined ? `${clock(s.from ?? 0)}-${clock(s.till ?? 1440)} saatlerinde ` : ''; out.push({ text: `${name(x.who)} ${dated(s.day)}${s.to ? ` ile ${dated(s.to)} arasında` : ' günü'} ${hours}yok.`, kind: 'yok', mark: mark('yok', x.who, s.day, s.to ?? '', hours), want: true, at: x.by.at, from: x.by.told, mend: () => { L.away = L.away.filter((y) => y !== x); doubt({ kind: 'yok', who: x.who, day: s.day, by: x.by }); } }); }
  return out;
}
/**
 * What is left of it once the second listening is heard too: for each sentence the last one that was asked of it, and the last two where it had been
 * found so before. What somebody said after that is not touched by it. And what was asked about once and then said again is believed: nobody is asked the same thing twice.
 */
export function settle(L: Ledger, c: Pick<Company, 'people' | 'units'>, until: number, live: (d: Deal) => boolean): Ledger {
  const all = c.people.flatMap((m) => m.told).filter((t) => t.again && t.at <= until).sort((a, b) => a.at - b.at).map((t) => ({ at: t.at, yes: new Set(t.again!.yes.split(' ')), no: new Set(t.again!.no.split(' ')) })); if (!all.length) return L;
  for (const q of sentences(c, L, L.deals.filter(live))) {
    const heard = all.filter((x) => x.yes.has(q.mark) || x.no.has(q.mark)), last = heard.at(-1); if (!last || (q.want ? !last.no.has(q.mark) || q.at > last.at || all.some((x) => x.at < q.at && x.no.has(q.mark)) : !last.yes.has(q.mark))) continue;
    // One that was found so before is not given up for a single slip.
    if (q.want && heard.some((x) => x.yes.has(q.mark)) && !heard.at(-2)!.no.has(q.mark)) continue;
    const n = L.doubts.length; q.mend(); const x = L.doubts[n], since = heard.find((y) => y.no.has(q.mark))?.at ?? 0; if (x?.piece && L.deals.some((d) => d.id === x.deal && d.pieces.some((p) => p.id === x.piece && (p.last ?? 0) > since))) x.over = true;
  }
  return L;
}
