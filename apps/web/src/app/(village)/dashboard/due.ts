/**
 * When what they wait for is made known (C170). "Have you heard from the conference?" asked in December of a conference that writes to everybody in
 * February is a question nobody who knew it would ask. So a question after a result waits until the result can be there: by what they said of it
 * themselves, by what is written down here, or by what whoever reads the page knows of it. Until then the desk says that it knows, and asks nothing.
 */
import { plainly } from './atlas';
import { when } from './when';
import { either } from './tongue';

/** A question after something somebody else decides and makes known. */
const NEWS = /\b(haber\w*|sonuc\w*|cevap|cevab\w*|yanit\w*|aciklan\w*|belli ol\w*|kabul (?:edil|al|ol|geldi|cikti)\w*|onay\w*|karar\w*|donus\w*|geri don\w*|(?:cikti|geldi) m[iu])\b/, ASKS = /\b(mi|mu)(yd[iu])?$|\bne oldu$|\bne zaman \w+$/, WHEN = /\bne zaman\b/, flat = (s: string) => plainly(s.replace(/['’]/g, ' '));
export const awaits = (q: string): boolean => { const t = flat(q); return NEWS.test(t) && ASKS.test(t); };
/** It asks for the day itself: that can be asked at once, and not at all where the day is known. */
export const asksWhen = (q: string): boolean => awaits(q) && WHEN.test(flat(q));
export type Due = { /** Whose word it is: "ISMRM". */ of: string; /** The month it is known by, "2027-02". */ month: string; /** Written down, or said by them; and not only thought. */ sure: boolean };

/** What makes its results known in the same month every year, from its own pages, read on 2026-12-27: the months from the first word of it to the last. */
const KNOWN: [RegExp, string, number][] = [
  [/\bismrm\b/, 'ISMRM', 2], // ismrm.org, call for abstracts: notices of acceptance in February
  [/\b(neurips|nips)\b/, 'NeurIPS', 9], // neurips.cc/Conferences/2026/Dates: 24 September
  [/\bicml\b/, 'ICML', 5], // icml.cc/Conferences/2027/Dates: 3 May
  [/\bchevening\b/, 'Chevening', 6], // chevening.org, application timeline: from the middle of June
  [/\b(yks|tyt|ayt)\b/, 'YKS', 7], // ÖSYM's calendar for 2027: 21 July
];
const key = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
/** The first such month that is not over on the day it was told. */
const coming = (m: number, told: number) => { const d = new Date(told); return key(d.getFullYear() + (m < d.getMonth() + 1 ? 1 : 0), m); };
export function known(q: string, told: number): Due | undefined { if (!awaits(q)) return; const t = flat(q), hit = KNOWN.find(([is]) => is.test(t)); return hit && { of: hit[1], month: coming(hit[2], told), sure: true }; }
/** Asked from the first of the month after: within the month itself it may still be on its way. */
export const after = (month: string): number => +new Date(+month.slice(0, 4), +month.slice(5, 7), 1);
/** A month the reader may be believed with: one that is still to come, and not years away. */
export const near = (month: string, told: number): boolean => { const m = /^(\d{4})-(\d\d)$/.exec(month), d = new Date(told), n = m ? (+m[1] - d.getFullYear()) * 12 + +m[2] - 1 - d.getMonth() : NaN; return n >= 0 && n <= 12 && +m![2] >= 1 && +m![2] <= 12; };

const TOLD = /\b(aciklan(?:ac|iyor|ir)\w*|aciklay(?:ac|iyor)\w*|belli ol(?:ac|uyor|ur)\w*|cikac\w*|cikiyor\w*|gelec\w*|soyleyec\w*|bildir(?:ec|iyor|ir)\w*|haber verec\w*|donec\w*|bekliyor\w*)\b/;
/** By their own words: "the results are out in February", or only "in February" to a question that asked after them. */
export function said(q: string, page: string, at: number): number | undefined {
  const i = page.indexOf(q), reply = i < 0 ? '' : page.slice(i + q.length).trim().split(/(?<=[.!?…])\s+|\n+/u).slice(0, 2).join(' '), roots = flat(q).split(' ').filter((w) => w.length > 3 && !NEWS.test(w)).map((w) => w.slice(0, 5));
  const lines = page.split(/(?<=[.!?…])\s+|\n+/u).filter((s) => { const t = ' ' + flat(s); return s !== q && TOLD.test(t) && roots.some((r) => t.includes(' ' + r)); });
  for (const s of [...(reply && (TOLD.test(flat(reply)) || reply.split(/\s+/).length < 4) ? [reply] : []), ...lines]) { const w = when(s, at); if (w && w.at > at) return w.day ? w.at + 12 * 36e5 : /\b(hafta)/.test(flat(s)) ? w.at + 864e5 * 5 : after(key(new Date(w.at).getFullYear(), new Date(w.at).getMonth() + 1)); }
}
const IN = [either('in January', 'Ocak’ta'), either('in February', 'Şubat’ta'), either('in March', 'Mart’ta'), either('in April', 'Nisan’da'), either('in May', 'Mayıs’ta'), either('in June', 'Haziran’da'), either('in July', 'Temmuz’da'), either('in August', 'Ağustos’ta'), either('in September', 'Eylül’de'), either('in October', 'Ekim’de'), either('in November', 'Kasım’da'), either('in December', 'Aralık’ta')], NAME = IN.map((x) => either(x.slice(3), x.split('’')[0]));
/** "ISMRM sonucu Şubat’ta açıklanıyor, sonra sorarım." */
export const line = (d: Due): string => either(`${d.of ? 'The ' + d.of + ' result' : 'The result you are waiting for'} ${d.sure ? 'comes out ' + IN[+d.month.slice(5) - 1] : 'should be known around ' + NAME[+d.month.slice(5) - 1]}, I will ask after that.`, `${d.of ? d.of + ' sonucu' : 'Beklediğin sonuç'} ${d.sure ? IN[+d.month.slice(5) - 1] + ' açıklanıyor' : NAME[+d.month.slice(5) - 1] + ' gibi belli olur'}, sonra sorarım.`);
