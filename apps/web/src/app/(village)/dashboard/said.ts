/**
 * What was told to the company that a delivery can be counted from (C163): the day it was promised for, what has to be done, by whom and for
 * how long, how many hours of a day there are, when somebody is not there, what the customer asked for on top. Each is one line in the
 * teller's own words. Whoever reads only points at the words; what day and how many minutes they are is counted here, by rule.
 */
import { flat, span } from './choice';
import { bits, clean } from './hear';
import type { Day, Shut } from '@/lib/desk/teslim';
import type { Line } from '@/lib/desk/people';
import { when } from './when';
import { heardAs } from './wrote';
import { either } from './tongue';

// ─── Days and hours ──────────────────────────────────────────────────────────────────────────
export const dayOf = (at: number): Day => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const noon = (d: Day): number => { const [y, m, n] = d.split('-').map(Number); return +new Date(y, m - 1, n, 12); };
const DAYS = 'pazartesi|sali|carsamba|persembe|cuma(?!rtesi)|cumartesi|pazar(?!tesi)', add = (at: number, n: number) => { const d = new Date(at); return +new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); };
/** The one day the words are; `back` where it has already been. */
export function day(said: string, at: number, back = false): Day | undefined { const w = (BARE.test(flat(said).trim()) ? when('ayın ' + said, at, back) : undefined) ?? when(said, at, back); return w && dayOf(w.at); }
/** "13'ünde", "yirmi üçüne": a day of the month and nothing else. */
export const BARE = /^(?:\d{1,2}|(?:on|yirmi|otuz)(?: ?(?:bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz))?|(?:bir|iki|uc|dord|bes|alti|yedi|sekiz|dokuz))(?:s?[iu](?:n[dt]?[ae]n?)?|n?[iu]n?[dt]?[ae]n?)?$/;
/** Every day the words cover: "salıdan perşembeye", "çarşamba ve cuma", "haftaya". */
export function days(said: string, at: number): { day: Day; to?: Day }[] {
  const t = flat(said).trim(), week = (new Date(at).getDay() + 6) % 7; let m: RegExpExecArray | null;
  if ((m = /^(.+?) ?\.\. ?(.+)$/.exec(said.trim())) || (m = /^(.*?(?:d[ae]n|t[ae]n))(?: itibaren)? (.+?)(?:y?[ae])?(?: kadar)?$/.exec(t)) || (m = /^(.+?) (?:ile|ila) (.+?)(?: aras\w*)?$/.exec(t))) { const a = day(m[1], at), next = a ? noon(a) - 864e5 : at, b = day(m[2], next) ?? (/\bayin\b/.test(flat(m[1])) || /^\d/.test(m[2]) ? day('ayin ' + m[2], next) : undefined); if (a && b && b >= a) return [{ day: a, to: b }]; }
  if ((m = /^(?:onumuzdeki |su )?(\w+) gun(?: boyunca| yok\w*)?$/.exec(t))) { const n = span(' ' + m[1] + ' saat ')?.high; if (n) return [{ day: dayOf(add(at, 1)), to: dayOf(add(at, n / 60)) }]; }
  if (/^(?:haftaya|gelecek hafta|onumuzdeki hafta|haftaya butun hafta)(?: boyunca| komple| tamamen)?$/.test(t)) return [{ day: dayOf(add(at, 7 - week)), to: dayOf(add(at, 11 - week)) }];
  if (/^(?:bu hafta|hafta sonuna kadar|bu hafta boyunca)$/.test(t)) return [{ day: dayOf(at), to: dayOf(add(at, Math.max(0, 4 - week))) }];
  const many = t.split(/ ve | ile |, ?| hem de | hem /).filter((x) => x.trim()); if (many.length > 1) { const next = /haftaya|gelecek hafta|onumuzdeki hafta/.test(t) ? 'haftaya ' : '', all = many.map((x) => day((/hafta/.test(x) || !new RegExp(DAYS).test(x) ? '' : next) + x, at)); if (all.every(Boolean)) return all.map((d) => ({ day: d! })); }
  const one = day(said, at); return one ? [{ day: one }] : [];
}
const N = '\\d{1,2}(?:[.:]\\d\\d)?|bir|iki|uc|dor[td]|bes|alti|yedi|sekiz|dokuz|on(?: bir| iki)?', V: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, dord: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, 'on bir': 11, 'on iki': 12 };
/** Between which hours of the day. "İkiden dörde kadar" is in the afternoon. */
export function hours(said: string): { from: number; till: number } | undefined {
  const t = ' ' + flat(said.replace(/(\d):(?=\d\d)/g, '$1.').replace(/[–—]/g, '-')).replace(/(\d)-(?=\d)/g, '$1 - ').replace(/\s+/g, ' ').trim() + ' ', num = (s: string, half?: string) => { const d = /^(\d{1,2})(?:[.:](\d\d))?$/.exec(s), h = d ? +d[1] : V[s], m = d?.[2] ? +d[2] : half ? 30 : 0; return h > 24 ? NaN : (h < 8 && !(d && s.startsWith('0')) ? h + 12 : h) * 60 + m; };
  const m = new RegExp(`(?<![a-z\\d.])(?:saat )?(${N})( bucuk)?(?:y?[ea]|d[ae]n|t[ae]n|y?l[ae])? ?(?:-|ile|ila|ve)? ?(?:saat )?(${N})( bucuk)?(?:y?[ae])?(?= (?:aras\\w*|kadar|-|$)| $)`).exec(t); if (m) { const a = num(m[1], m[2]), b = num(m[3], m[4]); if (b > a) return { from: a, till: b }; }
  const after = new RegExp(`(?<![a-z\\d.])(?:saat )?(${N})( bucuk)?(?:d[ae]n|t[ae]n) (?:sonra|itibaren)`).exec(t), until = new RegExp(`(?<![a-z\\d.])(?:saat )?(${N})( bucuk)?(?:(?:y?[ae]) kadar|(?:d[ae]n|t[ae]n) (?:once|evvel))`).exec(t); if (after) return { from: num(after[1], after[2]), till: 1440 }; if (until) return { from: 0, till: num(until[1], until[2]) };
  if (/ (?:ogleden sonra\w*|ogle sonra\w*|ikindi\w*) /.test(t)) return { from: 780, till: 1440 }; if (/ (?:ogleden once\w*|sabah\w*|ogleye kadar) /.test(t)) return { from: 0, till: 780 };
  return undefined;
}
/** When somebody is not there. */
export function shut(l: Pick<Line, 'when' | 'long'> & { quote?: string }, at: number): Shut[] {
  const some = l.long ? hours(l.long) : hours(l.when), vague = (x?: { from: number; till: number }) => !!x && ((x.from === 0 && x.till === 780) || (x.from === 780 && x.till === 1440)), near = vague(some) ? hours(l.quote ?? '') : undefined, h = near && !vague(near) ? near : some, // "sabah ondan önce": the hour and not the whole morning
     lost = !h && l.long ? span(flat(l.long))?.high : undefined, on = days(l.when, at);
  return on.map((d) => ({ ...d, ...(h ?? (lost ? { min: lost } : {})) }));
}
/** Minutes of work in the words: "on iki saat", "yarım saat", "iki buçuk saatlik"; the longer of two where two are said. */
export const minutes = (said: string): number | undefined => span(flat(said))?.high ?? (/^[\p{L}\d,. ]{1,24}$/u.test(said.trim()) ? span(' ' + flat(said).trim() + ' saat ')?.high : undefined);
/** Days of waiting in the words. */
export function waits(said: string): number | undefined { const t = flat(said), m = /(?<![a-z\d])([a-z]+|\d+)(?: ?- ?| ila | |)([a-z]+|\d+)? ?(is gunu|gun|hafta)/.exec(t); if (!m) return; const n = [m[2], m[1]].map((x) => (x && (span(' ' + x + ' saat ')?.high ?? 0) / 60) || 0).find((x) => x >= 1) ?? 0; return n ? Math.round(n * (m[3] === 'hafta' ? 5 : 1)) : m[3] === 'hafta' ? 5 : undefined; }

/** What work is called that nobody named. */
export const SOME = either('the work', 'iş'), ANSWER = either('the answer', 'yanıt'), YES = either('the approval', 'onay'), MORE = either('the extra', 'ek istek');

// ─── By rule, where nobody else reads ────────────────────────────────────────────────────────
const has = (t: string, r: string) => new RegExp(`(?<![a-z\\d])(?:${r})(?![a-z\\d])`).test(t);
export const NOUN = 'teslim\\w*|projes?i?\\w*|siparis\\w*|is[iı]?(?:n[iı]n?)?|lansman\\w*|etkinli[gk]\\w*|dugun\\w*|surum\\w*|katalog\\w*|brosur\\w*|santiye\\w*|dosya\\w*|fuar\\w*|parti\\w*|numune\\w*|sevkiyat\\w*|tadilat\\w*|menu\\w*|kitap\\w*|kitab\\w*|site\\w*|konser\\w*|sergi\\w*|davet\\w*|ihale\\w*|rapor\\w*';
const PROMISE = 'teslim (?:edece\\w*|edilece\\w*|tarihi\\w*|gunu\\w*|ediyoruz|etmemiz\\w*|etmeliyiz|edilmeli|istiyor\\w*|bekliyor\\w*)|teslimi?|teslimat\\w*|yetis(?:ecek|meli|mesi|tir\\w*)|soz verdi[kmg]\\w*|verecegiz|istiyor(?:lar)?|bitmesi (?:lazim|gerek\\w*)|bitmeli|bitecek|hazir ol(?:acak|mali|mas\\w*)|cikaca[kg]\\w*|tarihi\\w*|acil(?:is\\w*|acak)|kuruluyor|kurulacak';
const WORKS = 'surer|surecek|suruyor|tutar|tutuyor|ister|istiyor|alir|aliyor|alacak|lazim|gerek\\w*|is(?:i|im)? var|calismam|calisacagim|isim var|yaparim|yapacagim|bitiririm|cikaririm|hallederim|yeter|biter|dersek|diyelim|gider';
const DONE = '(?:bitti|bitirdi[mk]?|tamamlandi|tamamladi[mk]?|tamam|hazir|yaptim|yaptik|hallettim|hallettik|cikardim|cikardik|kapandi|kapattim|bitirdim|bitmis|tamamdir)', GIVEN = '(?:teslim (?:ettik|ettim|edildi|etti)|gonderdik|yolladik|kargoya verdik|(?<!soz )(?<!tarih )(?<!onay )verdik|yayina (?:aldik|girdi)|yayinda|canliya (?:aldik|cikti))';
const AWAY = 'yokum|yoku[mz]|yok|izinliyim|izinli|musait degil\\w*|uygun degil\\w*|gelemem|gelemeyecegim|gelemiyorum|gelemiyor|gelmeyecek|gelemeyecek|olmayacagim|olmayacak|calisamam|calismiyorum|calismayacagim|calismiyor|calisamayacagim|raporlu\\w*|dolu\\w*|bakamam|disaridayim|tatildeyim|tatilde', EACH = 'gunde|gunluk|her gun|gun basina|gun basi';
const DATED = `(?:${DAYS})\\w*|bugun\\w*|yarin\\w*|obur ?gun\\w*|haftaya|gelecek hafta|onumuzdeki hafta|bu hafta|ayin \\w+|hafta ?son\\w*|(?:\\d{1,2}|on|yirmi|otuz)[a-z ]{0,8} ?(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\\w*|ay sonu\\w*`;
const NEVER = new Set('pazartesi salı çarşamba perşembe cuma cumartesi pazar ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık günde bugün yarın haftaya müşteri herkese arkadaşlar selam merhaba günaydın benim bence bizim ayrıca ama yani bir bu şu o'.split(' ')), CAPS = /(?<![\p{L}\d'’])(\p{Lu}[\p{L}\d]*(?:[ ]\p{Lu}[\p{L}\d]*){0,3})(?:['’](\p{L}+))?/gu;
export interface Known { /** Names of the people, whole. */ people: string[]; units: string[]; teller: string; deals: string[]; pieces: { deal: string; what: string }[] }
const stem = (s: string) => clean(s).split(' ').filter((w) => w.length > 2).map((w) => w.slice(0, 5));
/** Two names of one thing. */
export const alike = (a: string, b: string): number => { const x = stem(a), y = stem(b); return x.filter((w) => y.some((v) => v.startsWith(w.slice(0, 4)) || w.startsWith(v.slice(0, 4)))).length; };
/** Whether two names are of the same delivery: nothing in the shorter one is missing from the longer. "Frankfurt standı" is not "Hannover standı". */
export const same = (a: string, b: string): number => { const n = alike(a, b); return n && n >= Math.min(stem(a).length, stem(b).length) ? n + (clean(a) === clean(b) ? 1 : 0) : 0; };
/** What the page says by the rules alone. It hears fewer things than a reader does, and is there when nobody reads. */
export function overheard(text: string, k: Known): Line[] {
  const other = heardAs(text); if (other) return overheard(other.text, k).map((l) => ({ ...l, quote: other.back(l.quote) }));
  const out: Line[] = [], first = (n: string) => clean(n).split(' ')[0], mine = first(k.teller); let deal = '';
  for (const b of bits(text)) {
    if (/\?\s*$/.test(b.raw)) continue; const t = flat(b.raw), dated = new RegExp(`(?<![a-z\\d])(?:${DATED})`).exec(t);
    const names = [...b.raw.matchAll(CAPS)].filter((m) => !NEVER.has(m[1].toLocaleLowerCase('tr-TR'))), person = names.map((m) => m[1]).find((n) => first(n) !== mine && k.people.some((p) => first(p) === first(n))), unit = k.units.find((u) => clean(u).length > 3 && (' ' + clean(b.raw)).includes(' ' + clean(u).slice(0, Math.max(4, clean(u).length - 1))));
    const old = k.deals.map((d) => ({ d, n: alike(d, b.raw) })).filter((x) => x.n).sort((x, y) => y.n - x.n)[0]?.d, fresh = names.find((m) => !k.people.some((p) => first(p) === first(m[1])) && !k.units.some((u) => clean(u) === clean(m[1])) && (has(flat(b.raw.slice(m.index! + m[0].length, m.index! + m[0].length + 24)), NOUN) || (m[2] && dated && has(t, PROMISE)) || (!!m[2] && /^n?[ıiuü]n$/u.test(m[2]) && !!span(t) && has(t, WORKS)))), on = old ?? fresh?.[1] ?? '';
    if (on) deal = on; const own = has(t, 'ben|bende|benim|bana|\\w+(?:arim|erim|irim|urum|acagim|ecegim|iyorum|uyorum)|isim'), who = person ?? (own ? 'ben' : (unit ?? '')), quote = b.raw.slice(0, 300), put = (sort: Line['sort'], more: Partial<Line> = {}) => { out.push({ sort, deal: deal, what: '', who: '', long: '', when: '', after: '', quote, ...more }); };
    const s = span(t), long = s ? t.slice(s.at, s.to).trim() : '', on_ = dated?.[0].trim() ?? '', piece = k.pieces.filter((p) => !deal || p.deal === deal).map((p) => ({ p, n: alike(p.what, b.raw) })).sort((x, y) => y.n - x.n)[0], what = piece?.n ? piece.p.what : thing(b.raw, k, on);
    if (s && has(t, EACH)) { put('gun', { who: who || 'ben', long, deal: on }); continue; }
    if (has(t, AWAY) && dated && (own || person || has(t, 'yokum|izinliyim|gelemem|gelemeyecegim|olmayacagim|calisamam|musait degilim|uygun degilim|disaridayim|tatildeyim'))) { const h = hours(b.raw); put('yok', { who: person ?? 'ben', when: range(b.raw) || on_, long: h ? b.raw : '', deal: '' }); continue; }
    if (s && deal && has(t, 'birlikte|beraber|oturup|karsilikli') && has(t, WORKS + '|iner|duser')) { put('birlikte', { what, long, who: person ?? '' }); continue; }
    if (has(t, 'iptal|iptal oldu|vazgecti\\w*|vazgectik|rafa kalk\\w*')) { put('iptal', { what: old && !piece?.n ? '' : what }); continue; }
    if (deal && has(t, GIVEN) && !has(t, 'teslim edece\\w*')) { put('verildi', { when: on_ }); continue; }
    if (deal && has(t, 'ek(?:i|ini|leri)?|ilave\\w*|fazladan|bir (?:\\w+ ){0,3}daha isti?(?:edi|yor)\\w*|bir (?:\\w+ ){0,3}daha istedi\\w*|\\w+ daha istiyor\\w*|\\w+ da istiyor\\w*|\\w+ da istedi\\w*') && !has(t, 'ekip\\w*')) { const yes = has(t, 'aliyoruz|kabul (?:ettik|ediyoruz)|ekliyoruz|yapalim|alalim|dahil\\w*'), later = has(t, 'ayri\\w*|sonraya|sonra (?:yapariz|veririz|teslim)|ikinci (?:teslim\\w*|asama\\w*)'), no = has(t, 'almiyoruz|kabul etmedik|yapmiyoruz|hayir dedik'); put(no ? 'ekyok' : later ? 'ekayri' : yes ? 'ekal' : 'ek', { what: later || yes || no ? '' : what || MORE, who: person ?? (own ? 'ben' : ''), long }); continue; }
    const w = waits(b.raw); if (deal && !s && w && has(t, 'onay\\w*|yanit\\w*|cevap\\w*|bekle\\w*|gelir|gelmesi|kurum\\w*|donus\\w*') && !has(t, PROMISE + '|' + EACH)) { put('bekle', { what: has(t, 'onay\\w*') ? YES : what || ANSWER, when: b.raw }); continue; }
    if (deal && has(t, DONE) && (piece?.n || s) && !has(t, 'bitecek|bitmedi|hazir degil')) { put('bitti', { what, long, who: who }); continue; }
    if (s && has(t, 'kaldi|kaliyor|kalan') && (deal || piece?.n)) { put('kalan', { what, long, who, deal: piece?.n ? piece.p.deal : deal }); continue; }
    if (deal && s && (own || person || unit || piece?.n) && (has(t, WORKS) || /(?:lik|luk)$/.test(s.end)) && !has(t, 'toplanti\\w*|surdu|sürdü|acik|uyku\\w*|dun|gecen')) { const prior = /(.+?)\s+(?:bitince|bittikten sonra|bitmeden|tamamlaninca|sonrasinda)/i.exec(b.raw); put('is', { what: what || SOME, who, long, after: prior ? (k.pieces.find((p) => alike(p.what, prior[1]))?.what ?? '') : '' }); if (on && dated && has(t, PROMISE) && !own) put('teslim', { when: on_ }); continue; }
    if (deal && dated && has(t, PROMISE)) put('teslim', { when: on_ });
  }
  return out;
}
/** "Çarşambadan cumaya", "salı ve perşembe": the days as they stand there. */
function range(raw: string): string { const w = `(?:${DAYS})`, m = new RegExp(`(?:haftaya |gelecek hafta )?${w}\\w* (?:ve |ile )?(?:${w})\\w*(?: kadar)?`).exec(flat(raw)); return m ? m[0] : ''; }
const EMPTY = new Set('icin saat saatte saatim saatlik dakika bir iki uc dort bes alti yedi sekiz dokuz on yirmi otuz yarim bucuk ben bende benim bana surer surecek suruyor tutar tutuyor ister istiyor alir aliyor lazim gerek gerekiyor var isim isi is yaparim yapacagim yapacak yapiyor bitti bitirdim bitince kaldi daha toplam bu su o da de ki ve ile ama yani iste bence sanirim herhalde once sonra kadar artik hepsi kendi kendim musteri istedi ekstra ilave fazladan tarafi kismi kismini teslim teslimi hazir tamam simdi bugun yarin dun her gun bunu onu biz siz hem cok gibi diye mi mu ya en ait'.split(' '));
/** What the work is called: the words before the hours that are nobody's name and no number. */
function thing(raw: string, k: Known, deal: string): string {
  const w = raw.replace(/[.,!;:…]/g, ' ').split(/\s+/).filter(Boolean), skip = [...k.people, ...k.units, deal].flatMap((n) => clean(n).split(' ')).filter((x) => x.length > 2), good = w.filter((x) => { const c = clean(x); return c.length > 2 && !EMPTY.has(c) && !/^\d/.test(c) && !skip.some((s) => c.startsWith(s.slice(0, Math.max(3, s.length - 1)))) && !new RegExp(`^(?:${DATED})$|^(?:${WORKS})$|^(?:${NOUN})$`).test(c); });
  return called(good.slice(0, 2).join(' '));
}
/** What a piece of work is called, without the ending the sentence put on it: "kapsamını" is "kapsam", "veri bağlantısını" is "veri bağlantısı". */
export function called(what: string): string {
  const w = what.trim().toLocaleLowerCase('tr-TR').split(/\s+/).filter((x) => x && !/(?:[ıiuü]yor(?:um|uz|lar)?|[ae]ca[kğ](?:[ıi][mz])?|[ae]ce[kğ](?:[ıi][mz])?|d[ıiuü][mk]?|m[ıiuü]ş|[ae]r[ıi]m)$/u.test(x)); if (!w.length) return what.trim().toLocaleLowerCase('tr-TR');
  let x = w[w.length - 1]; const own = /[ıiuü]n[ıiuü]n?$/u.test(x) && x.length > 5; if (own) x = x.replace(/n[ıiuü]n?$/u, ''); else x = x.replace(/(?<=[aeıioöuü])y[ıiuü]$/u, ''); if (own && w.length === 1) x = x.replace(/(?<=[aeıioöuü])s[ıiuü]$|(?<=[bcçdfgğhjklmnprsştvyz])[ıiuü]$/u, ''); return [...w.slice(0, -1), x].join(' ');
}
