/**
 * READING THE OFFICIAL PAGES (C160). GOV.UK gives every page as plain data at a public address, without a key. Of a page only a handful of sentences are
 * read: how long a visa lasts, what it costs, what has to be earned or shown. Each is found by its own wording, in its own part of the page. Where the
 * wording is gone the line is lost, and that is said; it never becomes nought or nothing. The page itself is not kept.
 *
 * What stands on a page is data. Nothing in it is ever followed, run, or asked for.
 */
import type { Read, Reader } from './kaynak';
import type { Told } from '@/app/(village)/dashboard/outside';

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', pound: '£', rsquo: '’', lsquo: '‘', ndash: "–", mdash: "—", euro: "€" };
const text = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, x, n) => (d || x ? String.fromCodePoint(Math.min(0x10ffff, d ? +d : parseInt(x, 16))) : ENT[n] ?? all)).replace(/\s+/g, ' ').trim();
/** Sentence by sentence and point by point. A link in the middle of a sentence does not cut it in two. */
export const blocks = (html: string): string[] => html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/<\/?(?:p|li|ul|ol|h[1-6]|table|thead|tbody|tr|td|th|div|dl|dt|dd|blockquote|section|br)\b[^>]*>/gi, '\n').split('\n').map(text).filter(Boolean);
/** What a part of a page looked like, as a number. */
export const mark = (l: string[]) => { let h = 0x811c9dc5; for (const c of l.join('\n')) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193); return (h >>> 0).toString(36); };

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], MON = `(${MONTHS.join('|')})`, two = (n: number) => String(n).padStart(2, '0');
/** "10 December 2026", or "July 2008" where no day is given: none is made up. */
export function dayOf(s: string): string | undefined { const m = new RegExp(`(?:(\\d{1,2}) )?${MON},? (\\d{4})`, 'i').exec(s); return m ? `${m[3]}-${two(MONTHS.indexOf(m[2].toLowerCase()) + 1)}` + (m[1] ? '-' + two(+m[1]) : '') : undefined; }
const DAY = `(\\d{1,2} ${MON} \\d{4})`, LONG = '(\\d+) (year|month)s?', long = (n: string, u: string) => String(+n * (u.toLowerCase() === 'year' ? 12 : 1));

type Found = [value: string, words: string] | undefined;
type Rule = { fact: string; part: string; of: (l: string[]) => Found };
/** How long it lasts, and from when: "2 years if you apply on or before 31 December 2026" beside "18 months if you apply on or after 1 January 2027". */
function stay(l: string[]): Found {
  const r = new RegExp(`^${LONG} if you apply (?:on or )?(before|after|from) ${DAY}$`, 'i'), i = l.findIndex((x, k) => r.test(x) && /visa/i.test(l.slice(Math.max(0, k - 2), k).join(' '))), out: [string, string][] = [];
  for (let k = i; k >= 0 && k < l.length; k++) { const m = r.exec(l[k]); if (!m) break; const d = dayOf(m[4])!; out.push([long(m[1], m[2]) + ':' + (/before/i.test(m[3]) ? '..' + d : d + '..'), l[k]]); }
  if (out.length > 1) return [out.map((x) => x[0]).join('|'), out.map((x) => x[1]).join('; ')];
  const one = new RegExp(`Graduate visa (?:(?:will )?lasts? for|will allow you to stay in the UK[^.:]*? for) ${LONG}\\b(?! if)`, 'i'); for (const x of l) { const m = one.exec(x); if (m) return [long(m[1], m[2]), x]; }
  return undefined;
}
const after = (r: RegExp, of: (m: RegExpExecArray) => string) => (l: string[]): Found => { for (const x of l) { const m = r.exec(x); if (m) return [of(m), x]; } return undefined; };
const money = (r: RegExp) => after(r, (m) => m.slice(1).filter(Boolean).map((x) => x.replace(/,/g, '')).join('-')), P = '£([\\d,]+(?:\\.\\d\\d)?)';
const PHD = after(new RegExp(`(?:(?:PhD|doctoral)\\b.*?\\blast for ${LONG}|stay for ${LONG} if you completed a PhD)`, 'i'), (m) => long(m[1] ?? m[3], m[2] ?? m[4])), HEALTH = money(new RegExp(`healthcare surcharge.*?usually ${P} (?:per|for each) year`, 'i'));

const RULES: Record<string, Rule[]> = {
  'graduate-visa': [
    { fact: 'mezun.sure', part: 'overview', of: stay }, { fact: 'mezun.doktora', part: 'overview', of: PHD }, { fact: 'mezun.ucret', part: 'how-much-it-costs', of: money(new RegExp(`pay the ${P} application fee`)) }, { fact: 'saglik.yil', part: 'how-much-it-costs', of: HEALTH },
    { fact: 'mezun.sart', part: 'overview', of: after(/^your education provider .*has told the Home Office you[’']ve successfully completed your course$/i, () => 'bildirim') },
  ],
  'student-visa': [
    { fact: 'ogrenci.ucret.disari', part: 'overview', of: money(new RegExp(`^${P} to apply for a Student visa from outside`)) }, { fact: 'ogrenci.ucret.iceri', part: 'overview', of: money(new RegExp(`^${P} to extend or switch`)) },
    { fact: 'ogrenci.ay.londra', part: 'money', of: money(new RegExp(`^${P} (?:per|a) month .*courses in London`)) }, { fact: 'ogrenci.ay.disi', part: 'money', of: money(new RegExp(`^${P} (?:per|a) month .*courses outside London`)) },
    // The same thing said again on another page. Said twice, it is still one thing.
    { fact: 'mezun.sure', part: 'overview', of: stay }, { fact: 'mezun.doktora', part: 'overview', of: PHD },
  ],
  'skilled-worker-visa': [{ fact: 'calisan.maas', part: 'your-job', of: money(new RegExp(`standard[’']? salary rate of at least ${P} per year`)) }, { fact: 'calisan.ucret', part: 'how-much-it-costs', of: money(new RegExp(`standard fee ranges from ${P} to ${P}`)) }, { fact: 'saglik.yil', part: 'how-much-it-costs', of: HEALTH }],
  'global-talent': [{ fact: 'yetenek.ucret', part: 'overview', of: money(new RegExp(`^It costs ${P} to apply`)) }, { fact: 'saglik.yil', part: 'overview', of: HEALTH }],
  'innovator-founder-visa': [{ fact: 'kurucu.sure', part: 'overview', of: after(new RegExp(`^You can stay for ${LONG} if you`), (m) => long(m[1], m[2])) }, { fact: 'kurucu.ucret.disari', part: 'overview', of: money(new RegExp(`^It costs ${P} per person if you apply outside`)) }, { fact: 'kurucu.ucret.iceri', part: 'overview', of: money(new RegExp(`^It costs ${P} per person if you apply to extend or switch`)) }],
};
const json = (body: string): Record<string, any> | null => { try { const d = JSON.parse(body); return d && typeof d === 'object' ? d : null; } catch { return null; } }; // eslint-disable-line @typescript-eslint/no-explicit-any
const gone = (d: Record<string, any>) => !!d.withdrawn_notice && Object.keys(d.withdrawn_notice).length > 0; // eslint-disable-line @typescript-eslint/no-explicit-any

/** One visa's page. The day it says it was last published does not move when a sentence in it is changed, so no day is taken from it. */
export const visa = (page: string): Reader => (body) => {
  const d = json(body), parts = d?.details?.parts; if (!d || !Array.isArray(parts)) return 'sayfa beklenen biçimde değil'; if (gone(d)) return 'sayfa geri çekilmiş';
  const by = new Map<string, string[]>(parts.filter((p) => typeof p?.slug === 'string' && typeof p?.body === 'string').map((p) => [p.slug, blocks(p.body)]));
  const facts: Record<string, string> = {}, said: Record<string, string> = {}, where: Record<string, string> = {}, lost: string[] = [];
  for (const r of RULES[page]) { const f = r.of(by.get(r.part) ?? []); where[r.fact] = r.part; if (f) { facts[r.fact] = f[0]; said[r.fact] = f[1].slice(0, 240); } else lost.push(r.fact); }
  if (!Object.keys(facts).length) return 'aradığım satırların hiçbiri yok';
  return { fields: { status: 'open', facts }, said, publishedAt: null, lost, where, marks: Object.fromEntries([...by].map(([k, l]) => [k, mark(l)])) } satisfies Read;
};
/** The parts of a visa's page that are read. */
export const PARTS = (page: string): string[] | null => (RULES[page] ? [...new Set(RULES[page].map((r) => r.part))] : null);

const NO = /\b(HC|CM|CP|CMND|HL)\s*\.?\s*(\d+)/i, number = (s: string) => { const m = NO.exec(s); return m ? m[1].toUpperCase() + ' ' + m[2] : undefined; };
/** The list of changes to the rules, and the publisher's own diary of what it put there. What a change says is in a paper that is not read, and that is said wherever it is shown. */
export const notices: Reader = (body) => {
  const d = json(body), docs = d?.links?.documents; if (!d || !Array.isArray(docs) || !docs.length) return 'liste beklenen biçimde değil'; if (gone(d)) return 'liste geri çekilmiş';
  const facts: Record<string, string> = {}, said: Record<string, string> = {}; let unread = 0;
  for (const x of docs) {
    const day = typeof x?.title === 'string' ? dayOf(x.title) : undefined; if (!day || !/^[\w-]{8,64}$/.test(x.content_id ?? '') || !/^\/government\/[\w/.-]+$/.test(x.base_path ?? '')) { unread++; continue; }
    const k = 'duyuru.' + x.content_id; facts[k] = [number(x.title) ?? '', day, x.base_path, ...(x.withdrawn ? ['geri'] : [])].join('|'); said[k] = text(x.title).slice(0, 240);
  }
  if (!Object.keys(facts).length) return 'listede okuyabildiğim duyuru yok';
  const log: Told[] = (Array.isArray(d.details?.change_history) ? d.details.change_history : []).flatMap((h: { note?: unknown; public_timestamp?: unknown }) => {
    const note = typeof h?.note === 'string' ? h.note : '', at = Date.parse(String(h?.public_timestamp)); if (!Number.isFinite(at) || /revised|explanatory|correct/i.test(note)) return [];
    // Some lines give the day without its year; the line itself was written that year.
    const no = number(note), short = new RegExp(`\\b(\\d{1,2}) ${MON}\\b(?! \\d{4})`, 'i').exec(note), day = dayOf(note) ?? (short ? dayOf(`${short[0]} ${new Date(at).getUTCFullYear()}`) : undefined); if (!no && !day) return [];
    return [{ at: new Date(at).toISOString(), ...(no ? { no } : {}), ...(day ? { day } : {}) }];
  });
  return { fields: { status: 'open', facts }, said, publishedAt: log[0]?.at ?? null, log, ...(unread ? { lost: [`${unread} duyuru`] } : {}) };
};
/** The sentence that says this may be done at all. While it stands there the rest is looked at. */
export const leave = (fact: string, words: RegExp): Reader => (body) => {
  const d = json(body); if (typeof d?.details?.body !== 'string') return 'sayfa beklenen biçimde değil'; const l = blocks(d.details.body), i = l.find((x) => words.test(x)); if (!i || gone(d)) return 'izin cümlesi artık yok';
  return { fields: { status: 'open', facts: { [fact]: 'var' } }, said: { [fact]: i.slice(0, 240) }, publishedAt: null, marks: { sayfa: mark(l) }, where: {} };
};
