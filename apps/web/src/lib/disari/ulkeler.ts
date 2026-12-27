/**
 * THE OFFICIAL PAGES OF OTHER COUNTRIES (C161). Nobody's life is an English one by default. Each of these pages is written in its own way, so each line is
 * found by its own wording, as on GOV.UK (`resmi.ts`): where the wording is gone the line is lost, and that is said. A day that stands there without its
 * year gets the year the page itself speaks of, or is not read. What a page says is data and is never followed.
 */
import type { Read, Reader } from './kaynak';
import { blocks, dayOf, mark } from './resmi';

const two = (n: number) => String(n).padStart(2, '0'), flat = (s: string) => s.replace(/\u00ad/g, '').replace(/\s+/g, ' ');
/** What is on the page itself, without what stands around it. */
export const sheet = (html: string): string[] => { const h = flat(html), a = h.search(/<main\b/i), b = h.search(/<\/main>/i); return blocks((a >= 0 && b > a ? h.slice(a, b) : h).replace(/<(nav|footer|svg|noscript|template)\b.*?<\/\1>/gi, ' ')); };
type Json = { content?: unknown; details?: { body?: unknown; parts?: { slug?: unknown; body?: unknown }[] }; withdrawn_notice?: object };
const json = (body: string): Json | null => { try { const d = JSON.parse(body); return d && typeof d === 'object' ? d : null; } catch { return null; } };
/** HealthCare.gov and GOV.UK give their pages as data. */
const content = (body: string) => { const d = json(body); return typeof d?.content === 'string' ? blocks(flat(d.content)) : []; };
const gov = (part?: string) => (body: string) => { const d = json(body); if (!d || Object.keys(d.withdrawn_notice ?? {}).length) return []; const t = part ? d.details?.parts?.find((p) => p?.slug === part)?.body : d.details?.body; return typeof t === 'string' ? blocks(flat(t)) : []; };

type Found = [value: string, words: string] | undefined;
type Line = { fact: string; of: (l: string[]) => Found };
const lines = (of: (body: string) => string[], rules: Line[]): Reader => (body) => {
  const l = of(body); if (l.length < 3) return 'sayfa beklenen biçimde değil'; const facts: Record<string, string> = {}, said: Record<string, string> = {}, where: Record<string, string> = {}, lost: string[] = [];
  for (const r of rules) { const f = r.of(l); where[r.fact] = 'sayfa'; if (f) { facts[r.fact] = f[0]; said[r.fact] = f[1].slice(0, 240); } else lost.push(r.fact); }
  return Object.keys(facts).length ? ({ fields: { status: 'open', facts }, said, publishedAt: null, lost, where, marks: { sayfa: mark(l) } } satisfies Read) : 'aradığım satırların hiçbiri yok';
};
const find = (l: string[], r: RegExp) => { for (const x of l) { const m = r.exec(x); if (m) return [m, x] as const; } return undefined; };
const one = (fact: string, r: RegExp, of: (m: RegExpExecArray) => string | undefined): Line => ({ fact, of: (l) => { const f = find(l, r), v = f && of(f[0]); return v ? [v, f[1]] : undefined; } });
/** "42.966,00" and "5.942,00" where a comma parts the cents; "14.99" and "1,035" where a point does. */
export const num = (s: string, comma: boolean) => String(Number(comma ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')));

const EN = '(January|February|March|April|May|June|July|August|September|October|November|December)', DE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
/** "March 4" of a year that is said elsewhere on the page. */
const on = (month: string, day: string, year: number | string) => dayOf(`${+day} ${month} ${year}`);

export const h1b = lines(sheet, [
  // The fiscal year begins in October of the year before, and the registration for it is in that spring.
  one('us.h1b.kayit', new RegExp(`registration period for the FY (\\d{4}) H-1B cap will open at .*? on ${EN} (\\d{1,2}) and run through .*? on ${EN} (\\d{1,2})`), (m) => `${on(m[2], m[3], +m[1] - 1)}..${on(m[4], m[5], +m[1] - 1)}`),
  one('us.h1b.ucret', /fee for each registration is \$([\d,]+(?:\.\d\d)?)/, (m) => num(m[1], false)),
]);
export const opt = lines(sheet, [one('us.opt.sonra', /no later than (\d+) days after you complete your degree/, (m) => m[1]), one('us.opt.once', /up to (\d+) days before you complete your degree/, (m) => m[1])]);
export const irs = lines(sheet, [one('us.vergi.son', new RegExp(`^File on: ${EN} (\\d{1,2}), (\\d{4})`), (m) => `..${on(m[1], m[2], m[3])}`)]);
/** The days stand without a year; the page says for which year's cover they are. Its head and its list may say different days: both are read. */
const cover = (l: string[]) => find(l, /enroll in health coverage for (\d{4})/)?.[0][1];
export const enrol = lines(content, [
  { fact: 'us.saglik.kayit', of: (l) => { const y = cover(l), a = find(l, new RegExp(`^${EN} (\\d{1,2}): ?Open Enrollment starts`)), b = find(l, new RegExp(`^${EN} (\\d{1,2}): ?Open Enrollment ends`)); if (!y || !a || !b) return undefined; const to = on(b[0][1], b[0][2], y)!, from = on(a[0][1], a[0][2], y)!; return [`${from > to ? on(a[0][1], a[0][2], +y - 1) : from}..${to}`, b[1]]; } },
  { fact: 'us.saglik.bas', of: (l) => { const y = cover(l), b = find(l, new RegExp(`Open Enrollment ends ${EN} (\\d{1,2})`)); return y && b ? [`..${on(b[0][1], b[0][2], y)}`, b[1]] : undefined; } },
]);
export const schengen = lines(sheet, [one('schengen.ucret', /^EUR (\d+(?:,\d\d)?) for adults/, (m) => num(m[1], true))]);
/** The amount under its own name, for the year the table is headed with. */
const pay = (fact: string, who: RegExp): Line => ({ fact, of: (l) => { const y = find(l, /required amount \(gross per month\) for (\d{4})/)?.[0][1], i = l.findIndex((x) => who.test(x)), m = i < 0 ? null : /^€ ?([\d.]+,\d\d)$/.exec(l[i + 1] ?? ''); return y && m ? [`${num(m[1], true)}:${y}-01-01..${y}-12-31`, `${l[i]}: ${l[i + 1]} (${y})`] : undefined; } });
export const ind = lines(sheet, [pay('nl.calisan.maas', /^Highly skilled migrants 30 years or older$/), pay('nl.calisan.genc', /^Highly skilled migrants younger than 30 years$/)]);
/** One amount until a day and another from it, in the order of the days. */
const steps = (l: [string, string][]) => [...new Map(l)].sort((a, b) => a[0].localeCompare(b[0])).map(([d, n]) => `${n}:${d}..`).join('|');
export const wageNL = lines(sheet, [{ fact: 'nl.asgari.saat', of: (l) => { const out: [string, string][] = [], words: string[] = []; l.forEach((x, i) => { const d = new RegExp(`^\\d{1,2} ${EN} \\d{4}$`).test(x) ? dayOf(x) : undefined, k = d ? l.slice(i, i + 9).findIndex((y) => /^21 years and older$/.test(y)) : -1, m = k > 0 ? /^€ ?(\d+\.\d\d)$/.exec(l[i + k + 1] ?? '') : null; if (d && m) { out.push([d, num(m[1], false)]); words.push(`${x}: ${l[i + k + 1]}`); } }); return out.length ? [steps(out), words.join('; ')] : undefined; } }]);
export const wageGB = lines(gov(), [{ fact: 'gb.asgari.saat', of: (l) => { const at = l.findIndex((x) => /^Current rates$/i.test(x)), end = l.findIndex((x, i) => i > at && /^(Apprentices|Previous rates)$/i.test(x)), t = at < 0 ? [] : l.slice(at, end < 0 ? at + 40 : end), out: [string, string][] = [], words: string[] = []; if (!t.some((x) => /change on 1 April every year/i.test(x)) || !t.includes('21 and over')) return undefined; t.forEach((x, i) => { const y = /^April (\d{4})$/.exec(x), m = y && /^£(\d+(?:\.\d\d)?)$/.exec(t[i + 1] ?? ''); if (y && m) { out.push([`${y[1]}-04-01`, num(m[1], false)]); words.push(`${x}: ${t[i + 1]}`); } }); return out.length ? [steps(out), words.join('; ')] : undefined; } }]);
export const taxGB = lines(gov('deadlines'), [one('gb.vergi.son', new RegExp(`submit your online tax return by .*?(\\d{1,2} ${EN} \\d{4})`), (m) => `..${dayOf(m[1])}`)]);
export const wageDE = lines(sheet, [{ fact: 'de.asgari.saat', of: (l) => { const r = new RegExp(`\\b(?:Seit|Ab|Zum)(?: dem)? (\\d{1,2})\\. (${DE.join('|')}) (\\d{4}) (?:gilt|beträgt|steigt|liegt)[^.]*?Mindestlohn[^.]*?(?:von|auf|bei) (\\d+,\\d\\d) Euro`, 'gi'), out: [string, string][] = [], words = new Set<string>(); for (const x of l) for (const m of x.matchAll(r)) { out.push([`${m[3]}-${two(DE.indexOf(m[2].toLowerCase()) + 1)}-${two(+m[1])}`, num(m[4], true)]); words.add(m[0]); } return out.length ? [steps(out), [...words].join('; ')] : undefined; } }]);
export const wageTR = lines(sheet, (['net', 'brut'] as const).map((k) => ({ fact: 'tr.asgari.' + k, of: (l: string[]): Found => { const i = l.findIndex((x) => /^\d\d\/\d\d\/\d{4} ?- ?\d\d\/\d\d\/\d{4}$/.test(x)), d = i < 0 ? [] : l[i].split('-').map((x) => x.trim().split('/').reverse().join('-')), j = l.findIndex((x, n) => n > i && x === (k === 'net' ? 'NET ASGARİ ÜCRET' : 'ASGARİ ÜCRET') && /^\d[\d.]*,\d\d$/.test(l[n + 1] ?? '')); return i < 0 || j < 0 || j - i > 24 ? undefined : [`${num(l[j + 1], true)}:${d[0]}..${d[1]}`, `${l[i]} ${l[j]}: ${l[j + 1]} TL / AY`]; } })));

/** The sentence that says this may be done, on a page of its own. */
export const allows = (fact: string, words: RegExp, data = false): Reader => (body) => { const l = (data ? content : sheet)(body), i = l.find((x) => words.test(x)); if (!l.length) return 'sayfa beklenen biçimde değil'; if (!i) return 'izin cümlesi artık yok'; const m = words.exec(i)!, from = i.lastIndexOf('. ', m.index) + 1; return { fields: { status: 'open', facts: { [fact]: 'var' } }, said: { [fact]: i.slice(from).trim().slice(0, 240) }, publishedAt: null, marks: { sayfa: mark(l) }, where: {} }; };

// ─── The gazette ─────────────────────────────────────────────────────────────────────────────
export type Hit = { key: string; topic: string; day: string; path: string; title: string };
/** Which headings touch an ordinary life, and whose. Statutes of single universities, tariffs of single trades and decisions about single plots do not. */
const HEAD: [string, RegExp][] = [
  ['tr.asgari', /^Asgari Ücret Tespit Komisyonu Kararı/], ['tr.asker', /Askeralma|Bedelli Askerlik|Askerlik (Hizmet|Kanun)/], ['tr.yurt', /Yurt Hizmetleri|Öğrenim Kredisi|Öğrenci (Yurt|Burs|Kredi)|Burs(,| ve) Kredi|Burs-Kredi/], ['tr.vergi', /^(Gelir Vergisi|Motorlu Taşıtlar Vergisi|Veraset ve İntikal Vergisi|Emlak Vergisi) (Kanunu )?Genel Tebliği/],
  ['tr.kart', /Kredi Kartı İşlemlerinde Uygulanacak Azami Faiz/], ['tr.konut', /Sosyal Konut|Konut Finansmanı|Kira (Artış|Bedel)/], ['tr.dogum', /Doğum Yardımı/], ['tr.pasaport', /Harçlar Kanunu Genel Tebliği|Pasaport Kanunu|Umuma Mahsus Pasaport|Vize Muafiyeti/],
];
/** One day's list of what was published. A heading may be cut in two by the page; its address holds it together. */
export function gazette(html: string, day: string): Hit[] | string {
  const h = flat(html), by = new Map<string, string>(), no = day.replaceAll('-', ''); for (const m of h.matchAll(/<a\b[^>]*?href="?((\d{8})(M\d)?-[\d-]{1,9}\.(?:html?|pdf))"?[^>]*>(.*?)<\/a>/gi)) if (m[2] === no) { const t = blocks(m[4]).join(' '); if (t) by.set(m[1], ((by.get(m[1]) ?? '') + ' ' + t).trim()); }
  // On a holiday there is a page that says that nothing comes out.
  if (!by.size && /yayımlanmamaktadır/.test(h)) return []; if (!by.size) return 'günün listesi beklenen biçimde değil';
  return [...by].flatMap(([file, t]) => { const title = t.replace(/^[\s–—-]+/, '').replace(/\s+/g, ' ').slice(0, 400), topic = HEAD.find(([, r]) => r.test(title))?.[0]; return topic && !/(İli|Mahallesi)(?!\p{L})/u.test(title) ? [{ key: 'duyuru.rg.' + file.replace(/\.\w+$/, ''), topic, day, path: `/eskiler/${day.slice(0, 4)}/${day.slice(5, 7)}/${file}`, title }] : []; });
}
