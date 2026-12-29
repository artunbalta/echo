/**
 * A choice that hangs on time (C155). "Mert says let's walk on Sunday. I have three hours. The demo needs three hours of work." Nobody asked
 * for advice and nobody filled anything in, but what each way of spending those hours leaves short can be counted, and counted again when a later page says
 * that an hour of it has been taken over. The hours are heard by rule and the sums are exact: no model guesses here. Everything is made from
 * the pages anew each time, so a page taken back takes with it whatever stood on it, and how things stood on any earlier day is still there.
 */
import { along, toward } from './asks';
import { bits, clean, names, type Bit } from './hear';
import { lower, type Item, type Profile } from './memory';
import { inTurkish, shareOf } from './english';
import { when } from './when';
import { either, locale } from './tongue';
import { worded } from './words';

/** What a page can say of a choice. `want` is what the hours would go to, `back` that somebody cannot do what they had taken on, `did` that the teller has done some of it, `off` that it is called off. */
export type Part = 'capacity' | 'need' | 'taken' | 'travel' | 'want' | 'back' | 'done' | 'did' | 'off' | 'fix';
export type Fact = {
  part: Part; min: number; quote: string; page: string; at: number; who?: string; what?: string; day?: number;
  /** Said as a part of the whole: all of it is 1, half of it 0.5. */ share?: number; /** On top of what was there, and not instead of it. */ plus?: true; /** Only the way there, or only the way back. */ way?: 'one' | 'back'; /** Said without a verb: it counts only beside what it plainly belongs to. */ loose?: true;
};
/** Minutes. `travel` is unknown until it is said, which is not the same as none. */
export type Window = { capacity: number; need: number; taken: number; travel?: number };
export type Step = { at: number; page: string; now: Window; new: Fact[] };
export type Choice = {
  id: string; day?: number; due?: number; who: string[]; what?: string; want?: number;
  now: Window; /** What it stands on, as it stands now. */ facts: Fact[]; /** What was promised and is not done yet: the sums lean on it. */ hangs: Fact[]; /** How it stood after each page that changed it. */ steps: Step[]; over: boolean;
};

// ─── The sums ────────────────────────────────────────────────────────────────────────────────
/** What is over when `min` minutes go to it; below nothing, that much is short. The way there counts only for whoever goes. */
export const over = (w: Window, min: number): number => w.capacity - Math.max(0, w.need - w.taken) - min - (min ? (w.travel ?? 0) : 0);
export const gap = (w: Window, min: number): number => Math.max(0, -over(w, min));
export const gaps = (w: Window, mins: number[]): number[] => mins.map((m) => gap(w, m));
/** The most that fits. */
export const most = (w: Window): number => Math.max(0, w.capacity - Math.max(0, w.need - w.taken) - (w.travel ?? 0));
/** The ways worth setting side by side: nothing of it, what fits, what was asked for, and an hour or two. */
export function ways(c: Pick<Choice, 'now' | 'want'>): number[] {
  const fits = most(c.now), all = new Set([0, 60, ...(c.now.capacity >= 120 ? [120] : []), ...(c.want ? [c.want] : []), ...(fits >= 15 ? [fits] : [])]);
  return [...all].filter((m) => m <= c.now.capacity).sort((a, b) => a - b).slice(0, 5);
}

// ─── What a sentence says of hours ───────────────────────────────────────────────────────────
const ONES: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, dord: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 }, TENS: Record<string, number> = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
const one = Object.keys(ONES).join('|'), ten = Object.keys(TENS).join('|'), N = `(?:\\d+(?:[.,]\\d+)?|yarim|ceyrek|(?:${ten})(?: (?:${one}))?|${one})`;
/** An amount of time, with whatever ending stands on it. "Saat üçte" is not one, and neither is "üç saat sonra". */
const SPAN = new RegExp(`(?<![a-z\\d.,])(?:(${N})(?: bucuk)?(?: ila | ile | |-))?(${N})( bucuk)? ?(saat|sa|dakika|dk)(?![a-z]*(?:te|ta) (?:bir|iki))([a-z]*)(?: (${N}) ?(?:dakika|dk)([a-z]*))?(?! (?:sonra|once|icinde|gec |erken|araligi))`);
export const flat = (s: string) => ' ' + lower(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/['’]/g, '').replace(/(\d) ?- ?(?=\d)/g, '$1-').replace(/[^a-z\d., -]+/g, ' ').replace(/[.,](?!\d)/g, ' ').replace(/ -|- /g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const num = (s: string): number => (s === 'yarim' ? 0.5 : s === 'ceyrek' ? 0.25 : /^\d/.test(s) ? parseFloat(s.replace(',', '.')) : s.split(' ').reduce((n, w) => n + (TENS[w] ?? ONES[w] ?? 0), 0));
export type Span = { low: number; high: number; end: string; at: number; to: number };
export function span(t: string): Span | undefined {
  const m = SPAN.exec(t); if (!m) return; const unit = m[4][0] === 's' ? 60 : 1, part = m[3] ? 0.5 : 0, rest = m[6] ? num(m[6]) : 0, joined = !!m[1] && TENS[m[1]] !== undefined && ONES[m[2]] !== undefined, last = joined ? num(m[1]) + num(m[2]) : num(m[2]), high = Math.round((last + part) * unit + rest), before = m[1] && !joined ? num(m[1]) : NaN, two = before < last && before >= 1 && (last - before <= 3 || (unit === 1 && last - before <= 15));
  return { low: two ? Math.round((before + part) * unit) : high, high, end: m[6] ? m[7] : m[5], at: m.index, to: m.index + m[0].length };
}
/** Every length of time that stands in a text, in minutes. */
export function minutesIn(text: string): number[] { const out: number[] = []; for (let t = inTurkish(flat(text)), s = span(t); s; s = span(t)) { out.push(s.high); t = ' ' + t.slice(s.to).trimStart(); } return out; }
/** "Five of them", "beşi": so many of the hours spoken of just before, said as a length of time of its own (C187). `before` is what was said up to there, the nearest first. */
export function someOf(words: string, before: string[]): string | undefined {
  const m = new RegExp(`^ (?:(\\d+|${one}) of (?:them|those|these)|(\\d+|${one}) ?s?[iu](?:n[iu]|n[ea])?) $`).exec(inTurkish(flat(words))); if (!m) return;
  const unit = before.map((s) => inTurkish(flat(s)).match(new RegExp(`(?<![a-z\\d])${N}(?: bucuk)? (saat|dakika|dk)`, 'g'))?.at(-1)).find(Boolean); return unit && `${num(m[1] ?? m[2])} ${/saat$/.test(unit) ? 'saat' : 'dakika'}`;
}
const has = (t: string, r: string) => new RegExp(`(?<![a-z\\d])(?:${r})(?![a-z\\d])`).test(t);
const DATED = '(?:pazar|pazartesi|sali|carsamba|persembe|cuma|cumartesi)(?!a )\\w*|bugun\\w*|yarin\\w*|obur ?gun\\w*|hafta ?son\\w*|bu (?:aksam|gece|sabah|ogle\\w*)|ayin|(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\\w*|(?:gun|hafta) sonra';
const EVID = '(?:mis|mus)?', NOT = 'yok\\w*|vardi\\w*|olsa\\w*|olsaydi|varsa\\w*|lazimdi\\w*|gerekirdi\\w*|gerekiyordu\\w*|degil\\w*';
/** Hours that are a habit, a night's sleep or already behind them. */
const PAST = 'haftada|gunde|ayda|her (?:gun|hafta|aksam|sabah)|eskiden|genelde|hep|gecen(?:lerde)?|dun|dunku|gencken|kucukken', HABIT = PAST + '|uyku\\w*|uyu(?:dum|mus\\w*|yor\\w*|yabil\\w*|mak|mam)';
/** Something that lasts as long as it lasts, and is not work to be fitted in. */
const SET = /(?:^| )(?:ders|toplanti|nobet|vardiya|mesai|seans|ucus|sefer|sinav|mac|film)(?:i|ler|leri|lar|lari|si|im)? (?:toplam |tam )?$/;
const LEISURE = 'film\\w*|mac|maci|macin|konser|konseri|dizi|dizisi|sinema|tiyatro|gosteri|parti|partisi|dugun|dugunu';
const BOTH = 'gidis\\w* (?:ve )?(?:gelis|donus)\\w*|gidip gel\\w*|git ?gel|gide gele', ROAD = `(?:yol|yola|yolu|yolculuk|yolculugu|ulasim|trafik|trafikle|trafikte)|gidis\\w*|donusu?|gelisi?|${BOTH}|gitmek|gitmesi|varmak|ulasmak|oraya|uzakta\\w*|uzaklikta\\w*|mesafe\\w*|otede|variliyor|varilir|gidilir|gidiliyor|gidecegi\\w* yer\\w*`;
const ALL = '(?:hepsi|tamami|tumu|butunu|komple|bastan sona)(?:ni|yla)?|komple', HALF = 'yarisi(?:ni|na)?';
const TAKES = `(?:ustlen(?:di|iyor|ecek|ir)|devral(?:di|iyor|acak|ir)|al(?:di|iyor|acak|ir)|yap(?:acak|iyor|ar)|hallede(?:cek|r)|hallediyor|bitir(?:ecek|ir|iyor)|bak(?:acak|iyor|ar)|hazirla(?:yacak|r)|hazirliyor|cikar(?:acak|iyor)|yonetecek|yazacak|temizleyecek|topla(?:yacak|r)|topluyor|ilgilen(?:ecek|iyor|ir)|coz(?:ecek|uyor))(?:mis|mus|lar|ler)*`;
const HELP = '(?:yardim (?:edecek|ediyor|eder|etti)|yardima (?:gelecek|geliyor|gelir)|el at(?:acak|iyor|ar|ti)|destek (?:olacak|oluyor|olur|verecek)|omuz ver(?:ecek|iyor|di)|benim yerime \\w+)(?:mis|mus)?';
const GIVEN = '(?:devret|ver|birak|pasla|yik|kakala|ayarla|at)(?:t|d)[iu]m|(?:devret|ver|birak)(?:tik|dik)|devredecegim|verecegim|birakacagim|devrediyorum|veriyorum|birakiyorum';
/** Somebody else is not doing it after all; the teller's own "I cannot" is something else. */
const QUIT = '(?:vazgec|cay|yan ciz|cekil|su koyver|hastalan|ortadan kaybol)(?:ti|di|mis|mus|iyor|iyormus)|(?:isi|nobeti|sinavi|toplantisi|misafiri) cik(?:ti|mis)|sozunu tutma\\w*|yari yolda birak\\w*|ekti(?: beni)?';
const CANNOT = `\\w+[ae](?:mayacak|meyecek|miyor|madi|medi|maz|mez|mamis|memis)(?:mis|mus)?(?:lar|ler)?|\\w+(?:mayacak|meyecek|miyor)(?:mis|mus)?|${QUIT}`;
const MINEAGAIN = '(?:yine|tekrar|gene|hepsi|tamami|geri|tumu)(?: \\w+){0,3} bana (?:kaldi|kaliyor|kalmis|dustu|dondu)|bana (?:kaldi|kaliyor|kalmis|dustu) (?:yine|tekrar|gene|hepsi)';
const DID = '(?:bitirdi|tamamladi|halletti|yapti|hazirladi|cikardi|teslim etti)(?:ler)?', IDID = '(?:bitir|tamamla|hallet|yap|hazirla|cikar|aradan cikar)(?:t|d)[iu](?:m|k)';
const NEEDS = `(?:lazim|gerek|gerekiyor|gerekir|gerekecek|gerekli|sart|ister|istiyor|isteyecek|surer|surecek|suruyor|tutar|tutacak|tutuyor|alir|alacak|aliyor|yer|yiyor|yiyecek|goturur|goturuyor|biter|bitiyor|bitecek|yeter|yetiyor|yetecek|ugrastirir|ugrastiracak|cikar|eder)${EVID}|isim var|is var|isi var|calismam|calisacagim|calismaliyim|ugrasacagim|ugrasmam|harcamam|ayirmam`;
const OWE = 'lazim|gerek\\w*|sart|\\w+(?:mali|meli)yim|var|birikti|birikmis|bekliyor|duruyor|yetisecek|yetismesi|bitecek|bitmesi|teslim\\w*';
const FREE = '(?:bosum|bosuz|bos|musaitim|musait|serbest|serbestim|vaktim|vakit|zamanim|zaman|boslugum|bosluk|aralik|araligim|ayirabilirim|ayiririm|ayiracagim|ayirabiliyorum|ayirdim|izinliyim)', AT = 'var|varmis|kaldi|kaliyor|kalir|kalmis|kalacak|olacak|olur|oluyor|bos|acildi|cikti';
const SOON = '\\w+(?:acagi[mz]|ecegi[mz]|acakti[mk]|ecekti[mk])', ASKED = `(?!diyelim|bakalim|gorelim|soyleyelim|hayirlisi)\\w+(?:elim|alim|sek ya|sak ya)|(?:isti|ist[ei]yor|cagir|davet et|teklif et|tuttur|israr et|israr edi|ozle|bekli)\\w*|niyetim var|niyetindeyim|canim (?:\\w+ ){0,3}cek\\w*|\\w+(?:ayim|eyim) (?:diyorum|dedim|diye)|sozum var|soz verdim|sozlestik|davetliyim|davetliyiz|bulus(?:acagi[mz]|uyoruz|alim)|ya \\w+(?: \\w+){0,3} ya \\w+`;
const EMPTY = new Set('icin kadar bana beni ben benim bir iki uc dort bes alti yedi sekiz dokuz yarim bucuk ceyrek saat saatim saatlik saatini saatimi saatimiz dakika dakikalik var lazim gerek gerekiyor gerekir yok ama fakat ancak cunku ve ile da de dedi diyor diye bu su o pazar pazartesi sali carsamba persembe cuma cumartesi gunu aksami aksam sabahi sabah ogleden oglen bugun yarin hafta haftaya haftasonu sonu sonra once artik daha sadece zaten yani sanirim herhalde cok iste falan filan toplam bos bosum vaktim zamanim musaitim surer suruyor surecek ister alir tutar biter gelecek aslinda meger galiba belki hepsi tamami kalan kaldi kaliyor lazimmis surermis suruyormus onun onu istiyorum istiyor calismam calismak yapmam yapmak halletmem isler isleri kismi kismini kismina gidelim gitmek gidecegim gidiyoruz gelsin kendi kendisi bakacak bakacakmis yapacak yapacakmis hallediyor hallediyormus uyuyunca oluyor'.split(' '));
export const roots = (t: string) => [...new Set(t.trim().split(' ').filter((w) => w.length > 2 && !EMPTY.has(w) && !/^\d/.test(w)).map((w) => w.slice(0, 4)))];
/** Somebody spoken of by what they are to the teller. */
const ROLE = /(?<![\p{L}])((?:kayın(?:birader|peder|valide|ço)|abi|ağabey|abla|anne|baba|kardeş|kuzen|dayı|amca|teyze|hala|yenge|enişte|yeğen|bacana[kğ]|baldız|görümce|elti|torun|hanım|delikanlı|çocuk|oğlan|ekip|dede|nine|babaanne|anneanne|koca|karı|eş|oğl|oğlan|kız|gelin|damat|damad|sevgili|nişanlı|stajyer|asistan|muhasebeci|danışman|hoca|patron|müdür|şef|usta|çırak|kalfa|komşu|ortağ|ortak|yardımcı|öğrenci|sekreter|bakıcı|temizlikçi|ev arkadaş|oda arkadaş|iş arkadaş|arkadaş)(?:[ıiuü]?m(?:[ıiuü]z)?|lar|ler|)(?:ın|in|un|ün|nın|nin|a|e|ya|ye|la|le|yla|yle|)?)(?![\p{L}])/iu;
const role = (raw: string) => { const m = ROLE.exec(raw.toLocaleLowerCase('tr-TR')); return m && !(m[1] === 'a' || /^(eş|kız|karı|hala|usta)$/.test(m[1])) ? m[1].replace(/(?<=m|z)(?:ın|in|un|ün|a|e|la|le)$/u, '') : undefined; };
const LIFE = /^(anne|baba|kardeş|abi|abla)$/;

const STOP = /^(var|varmış|lazım|gerek|gerekiyor|şart|dedi|diyor|istiyorum|istiyor|boşum|müsaitim|sürer|sürecek|sürüyor|sürermiş|ister|alır|tutar|çağırdı|çağırıyor|üstlendi|aldı|yapacak|kaldı|kalıyor|yok|vazgeçti)$/iu, GLUE = /^(diye|dedi|diyor|demiş|da|de|ki|mi|mı|mu|mü|ya|ama|sanırım|galiba|herhalde|bana|bende|artık|yani|işte|zaten|yok|var|benim|bizim|tabii|tabi)[.!…]*$/iu;
/** A sentence, clause by clause; a comma inside a number is not the end of one, and speech without commas is cut where a thought closes. */
const clauses = (b: Bit) => b.raw.split(/(?<!\d),\s*|,(?!\d)\s*|;\s*|\s+(?=(?:ama|fakat|ancak|çünkü|yalnız)\s)/i).flatMap((s) => { const w = s.trim().split(/\s+/), out: string[] = []; let from = 0; w.forEach((x, i) => { if (i < w.length - 2 && i - from > 0 && STOP.test(x) && !GLUE.test(w[i + 1])) { out.push(w.slice(from, i + 1).join(' ')); from = i + 1; } }); return [...out, w.slice(from).join(' ')]; }).map((s) => s.trim().replace(/[.!…]+$/, '')).filter((s) => clean(s));
type Heard = Fact & { roots: string[] };
/** "İkiden beşe kadar boşum": the hours between two times of day. */
function between(t: string): number | undefined {
  const m = new RegExp(`(?<![a-z\\d])(?:saat )?(${N})( bucuk)?(?:d[ae]n|t[ae]n) (?:(?:aksam|ogle|gece) )?(${N})( bucuk)?(?:y?[ae])?(?: kadar)?(?= )`).exec(t); if (!m || !has(t.slice(m.index), FREE)) return; const a = num(m[1]) + (m[2] ? 0.5 : 0), b = num(m[3]) + (m[4] ? 0.5 : 0), d = b > a ? b - a : b + 12 - a; return d > 0 && d <= 12 ? Math.round(d * 60) : undefined;
}
/** What one page says of hours, in the order it is said. */
export function heard(page: Pick<Item, 'id' | 'text' | 'at'>, known: string[] = []): Heard[] {
  const at = Date.parse(page.at) || 0, out: Heard[] = []; let owe = false, free = false, person: string | undefined, about: string[] = [];
  for (const b of bits(page.text)) {
    if (/\?\s*$/.test(b.raw) || has(b.t, 'belki|keske|diyelim ki|acaba')) { owe = free = false; continue; }
    let last: string | undefined, on: number | undefined;
    for (const raw of clauses(b)) {
      // "Üç değil iki saat": what is not so is taken out before it is counted.
      const t = flat(raw).replace(new RegExp(`(?<= )${N}(?: bucuk)?(?: (?:saat|dakika)\\w*)? degil(?:mis)? `), ''), habit = has(t, HABIT), found = span(t), s = habit ? undefined : found, who = names(raw, known).people[0] ?? role(raw), other = who ?? last; last = other; person = who ?? person;
      const bare = found ? t.slice(0, found.at) + ' ' + t.slice(found.to) : t, w = has(bare, DATED) ? when(bare, at) : undefined, day = w?.day ? new Date(w.at).setHours(0, 0, 0, 0) : on, no = has(t, NOT), either = has(t, 'ya \\w+(?: \\w+){0,3} ya \\w+'), mineIs = roots(t).filter((r) => !who || !lower(who).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').startsWith(r)); on = day;
      const say = (part: Part, min: number, more: Partial<Fact> = {}) => { out.push({ part, min, quote: raw, page: page.id, at, ...(day !== undefined ? { day } : {}), ...more, roots: either ? [] : mineIs.length ? mineIs : about }); };
      const mine = !!s && /^(im|imiz)/.test(s.end), some = !!s && /^(ini|sini|i|lik|ligini)/.test(s.end), rest = s ? t.slice(s.to).trim() : '', fore = s ? t.slice(0, s.at) : t, mate = other && !LIFE.test(other) ? other : other;
      const next = () => { owe = has(t, OWE) && !has(t, FREE) && !mine; free = has(t, FREE) && !no && !s; if (mineIs.length) about = mineIs; };
      if (has(t, MINEAGAIN)) { say('back', 0); next(); continue; }
      if (has(t, CANNOT) && !has(t, 'ben|benim|biz') && (!s || some) && (mate || has(t, QUIT))) { say('back', s?.high ?? 0, mate ? { who: mate } : {}); next(); continue; }
      if (has(t, 'iptal|iptal oldu|iptalmis|ertelendi|ertelenmis|ileri atildi|suya dustu')) { say('off', 0, who ? { who } : {}); next(); continue; }
      if (mate && has(t, DID) && !mine) { say('done', s?.high ?? 0, { who: mate }); next(); continue; }
      if (s && some && has(t, IDID)) { say('did', s.high); next(); continue; }
      if (s && !no && has(t, ROAD) && !has(fore, 'icin') && !(mine && has(t, AT))) { const both = has(t, BOTH), back = !both && has(t, 'donus\\w*|gelisi?'), way = both ? undefined : back ? ('back' as const) : has(t, 'tek yon|gidis\\w*|uzakta\\w*|uzaklikta\\w*|mesafe\\w*|otede|gitmek|gitmesi|varmak|ulasmak|gidecegi\\w* yer\\w*') ? ('one' as const) : undefined; say('travel', s.high, way ? { way } : {}); next(); continue; }
      if (mate && !no) {
        const verb = has(t, TAKES), gave = has(t, GIVEN), share = has(t, ALL) ? 1 : has(t, HALF) ? 0.5 : undefined;
        if (s && ((verb && (some || has(t, '(?:ustlen|devral)\\w+'))) || (gave && some) || has(t, HELP)) && !mine) { say('taken', s.high, { who: mate }); next(); continue; }
        if (!s && ((verb || gave || has(t, '\\w+(?:acak|ecek)(?:mis)?')) && share)) { say('taken', 0, { who: mate, share }); next(); continue; }
        if (!s && (has(t, '(?:ustlen|devral)(?:di|iyor|ecek|mis|acak)\\w*') || (gave && has(t, 'devret\\w*|pasla\\w*')))) { say('taken', 0, { who: mate, share: 1 }); next(); continue; }
        if (!s && (verb || gave) && mineIs.length && !has(t, ASKED)) { say('taken', 0, { who: mate, share: 1, loose: true }); next(); continue; }
      }
      const gap = !no && !habit ? between(t) : undefined; if (gap) { say('capacity', gap); next(); continue; }
      if (s && /^(e|a|ye|ya)$/.test(s.end) && has(rest, '(?:dus|in|cik|uza|kisal|yuksel)(?:ti|du|di|mis|mus|uyor|iyor|ecek|acak|ar)\\w*')) { say(has(fore, 'bos\\w*|vakt\\w*|zaman\\w*|saatim') ? 'capacity' : 'fix', s.high); next(); continue; }
      if (s && !no && ((mine && has(t, AT) && !has(rest, 'al(?:ir|iyor|acak)|yer|yiyor|gider')) || has(rest, FREE) || has(fore, 'elimde|onumde|bana kalan|vaktim|zamanim|bos (?:vaktim|zamanim)|boslugum') || (free && !owe && !mineIs.length && !rest.replace(/kadar|falan|filan|gibi|yani|iste|\s/g, '')) || (mine && has(fore, 'sadece|toplam|topu topu')))) { say('capacity', s.low); next(); continue; }
      const what = () => { const f = raw.split(/\s+/), k = f.findIndex((x) => /^için$/i.test(x)), a = k > 0 ? f.slice(Math.max(0, k - 2), k) : []; return a.length ? a.filter((x) => !/^(ama|de|da|bir|ayrıca|fakat|benim|bana|o|bu)$/i.test(x)).join(' ') : ''; };
      if (s && !no && !(SET.test(fore) && has(rest, 'sur\\w*')) && (has(rest, NEEDS) || has(rest, 'az surmez|asagi (?:surmez|bitmez|olmaz)') || (/ten$/.test(s.end) && has(rest, 'az|asagi|once') ) || (has(fore, OWE) && !has(fore, 'var') && !rest) || (/^lik/.test(s.end) && /^(?:bir )?(?:is|isi|isim|calisma|calismam|odev|hazirlik)\b/.test(rest)))) {
        const known = out.filter((f) => f.part === 'want'); if (has(t, LEISURE) || (known.length && mineIs.some((r) => known.some((f) => f.roots.includes(r))) && !has(t, 'lazim|gerek\\w*'))) say('want', s.high); else { const x = what(); say('need', s.high, x ? { what: x } : {}); } next(); continue;
      }
      // No verb at all: "o da iki saat". It takes its meaning from what was being spoken of.
      if (s && !no && !rest.replace(/kadar|falan|filan|gibi|yani|iste|zaten|en az|net|rahat|\s/g, '') && (owe || mineIs.length)) { say(has(t, LEISURE) ? 'want' : 'need', s.high, { loose: true }); next(); continue; }
      if (!no && !has(t, PAST) && (has(t, ASKED) || (has(t, SOON) && !s && !has(t, NEEDS)))) say('want', found?.high ?? 0, other ? { who: other } : {});
      next();
    }
  }
  return out;
}

// ─── What a reader pointed at ─────────────────────────────────────────────────────────────────
/** What the page's reader pointed at (`api/dashboard/hours.ts`), before it is counted. */
export type Pointed = { sort: 'bos' | 'is' | 'istek' | 'ustlendi' | 'geri' | 'yol' | 'iptal'; said: string; who: string; what: string; when: string; quote: string };
export type Hour = Omit<Fact, 'page' | 'at'>;
const SORT: Record<Pointed['sort'], Part> = { bos: 'capacity', is: 'need', istek: 'want', ustlendi: 'taken', geri: 'back', yol: 'travel', iptal: 'off' };
/** The words it pointed at, made into minutes by the same rule as everything else. Where they are no length of time, nothing is made of them. */
export function counted(all: Pointed[], at: number): Hour[] {
  let on: number | undefined;
  return all.flatMap((x): Hour[] => {
    const t = inTurkish(flat(x.said)), s = span(t), part = SORT[x.sort], share = s ? undefined : shareOf(t) ? shareOf(t) : has(t, ALL) || /(?:hepsi|tamam|tumu|butun)/.test(t) ? 1 : has(t, HALF) || /yaris/.test(t) ? 0.5 : undefined, gap = part === 'capacity' && !s ? between(t.replace(/ $/, ' bos ')) : undefined, w = x.when ? when(x.when, at) : undefined, day = w?.day ? new Date(w.at).setHours(0, 0, 0, 0) : undefined, kind = lower(x.what);
    if ((part === 'capacity' || part === 'need' || part === 'travel') && !s && !gap) return []; if (part === 'taken' && !s && !share) return []; if (part === 'capacity') on = day ?? on;
    const way = part !== 'travel' ? undefined : /gidiş.*(dönüş|geliş)/u.test(kind) ? undefined : /dönüş|geliş/u.test(kind) ? ('back' as const) : /gidiş/u.test(kind) && all.some((y) => y.sort === 'yol' && y !== x && /^dönüş|^geliş/u.test(lower(y.what))) ? ('one' as const) : /gidiş/u.test(kind) ? ('one' as const) : undefined;
    return [{ part, min: gap ?? (s ? (part === 'capacity' ? s.low : s.high) : 0), quote: x.quote, ...(x.who ? { who: x.who } : {}), ...(x.what && part !== 'travel' && part !== 'capacity' ? { what: x.what } : {}), ...(share ? { share } : {}), ...(way ? { way } : {}), ...(day !== undefined ? { day } : {}) }];
  });
}

// ─── From page to page ───────────────────────────────────────────────────────────────────────
type Draft = { id: string; facts: Heard[]; day?: number; due?: number; steps: Step[]; touched: number };
const DAY = 864e5, strip = ({ roots: _, ...f }: Heard): Fact => f, alike = (a: string[], b: string[]) => a.some((r) => b.includes(r));
const key = (s = '') => lower(s).slice(0, 5), last = (d: Draft, part: Part) => d.facts.findLast((f) => f.part === part);
/** What wants the hours, unless it was called off since. */
const wants = (d: Draft) => { const i = d.facts.findLastIndex((f) => f.part === 'want'), n = d.facts.findLastIndex((f) => f.part === 'off'); return i > n ? d.facts[i] : undefined; };
/** The work, piece by piece: a later word on a piece takes the place of the earlier one, a new piece stands beside it. */
function work(d: Draft): Heard[] {
  let all: Heard[] = []; for (const f of d.facts) if (f.part === 'need') { const i = all.findIndex((x) => alike(x.roots, f.roots)); if (f.plus) all.push(f); else if (i >= 0) all = all.map((x, j) => (j === i ? { ...f, what: f.what ?? x.what, roots: [...new Set([...x.roots, ...f.roots])] } : x)); else all = [f]; } return all;
}
/** Whoever has taken on a part of it, as it stands: the last thing said of each. */
function taken(d: Draft): Heard[] {
  const by = new Map<string, Heard>();
  for (const f of d.facts) { const k = key(f.who); if (f.part === 'back') { if (f.who) by.delete(k); else by.clear(); } else if (f.part === 'taken' || (f.part === 'done' && by.has(k))) by.set(k, f.part === 'done' ? { ...by.get(k)!, part: 'done' } : f); }
  return [...by.values()];
}
/** The way there and back: one way is counted twice until the other is said. */
function road(d: Draft): number | undefined { let one: number | undefined, all: number | undefined; for (const f of d.facts) if (f.part === 'travel') { if (f.way === 'one') { one = f.min; all = 2 * f.min; } else if (f.way === 'back') all = (one ?? all ?? f.min) + f.min; else { all = f.min; one = undefined; } } return all; }
const share = (d: Draft, f: Fact) => (f.share ? Math.round(f.share * work(d).reduce((s, x) => s + x.min, 0)) : f.min);
function stand(d: Draft): Window | undefined {
  const cap = last(d, 'capacity'), all = work(d); if (!cap || !all.length) return; const need = Math.max(0, all.reduce((s, f) => s + f.min, 0) - d.facts.filter((f) => f.part === 'did').reduce((s, f) => s + f.min, 0)), way = road(d);
  return { capacity: cap.min, need, taken: Math.min(need, taken(d).reduce((s, f) => s + share(d, f), 0)), ...(way !== undefined ? { travel: way } : {}) };
}
/** Something else wants the same hours, or they are too few as they are. */
const real = (d: Draft, w: Window | undefined): w is Window => !!w && (!!wants(d) || w.need > w.capacity);
/**
 * What a page says of hours. What the reader found stands, as long as the page still says it. The two miss different things, so where the
 * reader is silent on a part of it the rules speak; "Nurten is doing it" is then somebody taking it over, and not the work called off.
 */
function told(g: Item, t: number, known: string[]): Heard[] {
  const rules = heard(g, known); if (!g.hours) return rules;
  const own = flat(g.text), read = g.hours.filter((f) => own.includes(flat(f.quote).trim().slice(0, 200))).map((f): Heard => ({ ...f, page: g.id, at: t, roots: f.part === 'capacity' || f.part === 'travel' ? [] : roots(flat(f.what ?? f.quote)) })), took = rules.some((f) => f.part === 'taken') && !read.some((f) => f.part === 'taken');
  /* "An hour of it is left to me" is what remains, not how long the work is. */ const some = took || read.some((f) => f.part === 'taken'), kept = read.filter((f) => !(took && f.part === 'off') && !(some && f.part === 'need' && has(flat(f.quote), '(?:bana|geriye) (?:\\w+ ){0,3}(?:kal|dus)\\w*|\\w+ (?:\\w+ )?bana (?:kal|dus)\\w*'))).map((f, i, all) => (f.part === 'need' && all.findIndex((x) => x.part === 'need') < i ? { ...f, plus: true as const } : f)), there = new Set(kept.map((f) => f.part));
  return [...kept, ...rules.filter((f) => !there.has(f.part) && !(f.part === 'fix' && (there.has('need') || there.has('capacity'))) && !(f.part === 'back' && there.has('off')))];
}
/** Every choice that hangs on time, as it was known at `at`; the newest first. */
export function choices(p: Profile, at: number): Choice[] {
  const pages = p.items.filter((n) => (n.kind === 'journal' || n.story) && n.src !== 'Oyun' && !n.derived && (Date.parse(n.at) || 0) <= at).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)), known = p.items.filter((n) => n.kind === 'people' && Date.parse(n.at) <= at).flatMap((n) => [n.title, ...(n.aka ?? [])]), all: Draft[] = [], /* Who they said is nobody has taken nothing on. */ nobody = new Set((p.not ?? []).map((x) => flat(x).trim()));
  for (const g of pages) {
    const t = Date.parse(g.at), today = new Date(t).setHours(0, 0, 0, 0), open = all.filter((d) => (d.day !== undefined ? d.day >= today : t - d.touched < 7 * DAY)), changed = new Set<Draft>(); let here: Draft | undefined;
    known.push(...names(g.text, known).people.filter((x) => !known.includes(x)));
    for (const f of told(g, t, known)) {
      if (f.who && nobody.has(flat(f.who).trim())) continue;
      const many = open.filter((x) => real(x, stand(x)));
      const fits = (d: Draft): number => {
        const near = d.facts.some((x) => x.part !== 'capacity' && alike(x.roots, f.roots)), by = f.who !== undefined && taken(d).some((x) => key(x.who) === key(f.who)), only = many.length === 1 && many[0] === d;
        if (f.part === 'back') return by ? 3 : !f.who && taken(d).length ? 2 : f.who && wants(d)?.who && key(wants(d)!.who) === key(f.who) ? 2 : 0;
        if (f.part === 'done') return by ? 2 : 0; if (f.part === 'off') return near || (f.who && key(wants(d)?.who) === key(f.who)) ? 2 : 0;
        if (f.day !== undefined && d.day !== undefined && f.day !== d.day && !(f.part === 'need' && f.day > d.day)) return 0;
        const n = (d === here ? 2 : 0) + (near ? 2 : 0) + (f.day !== undefined && f.day === d.day ? 2 : 0); if (f.loose && f.part === 'taken') return work(d).some((x) => alike(x.roots, f.roots)) ? 2 : 0; if (f.loose || f.part === 'did') return n; return n + (only && f.part !== 'want' ? 1 : 0);
      };
      let d = [...new Set([...open, ...(here ? [here] : [])])].map((x) => [fits(x), x] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0])[0]?.[1]; if (!d) { if (!['capacity', 'need', 'want'].includes(f.part)) continue; d = { id: 'k.' + g.id + '.' + all.length, facts: [], steps: [], touched: t }; all.push(d); }
      let put: Heard = f; const had = work(d);
      if (f.part === 'back' && f.who && !taken(d).some((x) => key(x.who) === key(f.who))) put = { ...f, part: 'off' };
      if (f.part === 'off' && had.some((x) => alike(x.roots, f.roots)) && !alike(wants(d)?.roots ?? [], f.roots)) { d.facts = d.facts.filter((x) => x.part !== 'need'); changed.add(d); continue; }
      if (f.part === 'fix') put = { ...f, part: had.some((x) => alike(x.roots, f.roots)) || !last(d, 'capacity') ? 'need' : 'capacity' };
      // Another piece of work on the same page, or one that has come on top, is not a correction of the first.
      if (put.part === 'need' && had.length && put.roots.length && !had.some((x) => alike(x.roots, put.roots)) && (had.some((x) => x.page === g.id) || has(flat(put.quote), 'bir de|ayrica|ustune|cikti|eklendi|da|de'))) put = { ...put, plus: true };
      here = d; d.touched = t; d.facts.push(put); changed.add(d);
      if (put.part === 'need' && f.day !== undefined && f.day !== d.day) d.due = f.day; else if (f.day !== undefined && (put.part === 'want' || put.part === 'capacity')) d.day = put.part === 'capacity' ? f.day : (d.day ?? f.day);
    }
    for (const d of changed) { const now = stand(d); if (real(d, now)) d.steps.push({ at: t, page: g.id, now, new: (d.steps.length ? d.facts.filter((f) => f.page === g.id) : d.facts).map(strip) }); }
  }
  return all.flatMap((d): Choice[] => {
    const now = stand(d); if (!real(d, now) || !d.steps.length || (p.deaf?.['karar.' + d.id] ?? 0) > d.touched) return []; const want = wants(d), held = taken(d).map((f) => ({ ...f, min: share(d, f) })), what = work(d).find((f) => f.what)?.what;
    const facts = [want, last(d, 'capacity'), ...work(d), ...held, ...d.facts.filter((f) => f.part === 'travel').slice(-2)].filter((f): f is Heard => !!f).map(strip), long = d.facts.findLast((f) => f.part === 'want' && f.min)?.min;
    return [{ id: d.id, ...(d.day !== undefined ? { day: d.day } : {}), ...(d.due !== undefined ? { due: d.due } : {}), who: want?.who ? [want.who] : [], ...(what ? { what } : {}), ...(want && long ? { want: long } : {}), now, facts, hangs: held.filter((f) => f.part === 'taken').map(strip), steps: d.steps, over: d.day !== undefined ? d.day + DAY <= at : at - d.touched > 7 * DAY }];
  }).reverse();
}
/** An amount of time as it is said: "1 saat", "20 dakika", "1 saat 20 dakika". */
const inTurkishWords = (min: number): string => [Math.floor(min / 60) && Math.floor(min / 60) + ' saat', (min % 60 || !min) && (min % 60) + ' dakika'].filter(Boolean).join(' '), inEnglishWords = (min: number): string => { const h = Math.floor(min / 60), m = min % 60; return [h && h + (h === 1 ? ' hour' : ' hours'), (m || !min) && m + (m === 1 ? ' minute' : ' minutes')].filter(Boolean).join(' '); }; export const spell = (min: number): string => either(inEnglishWords(min), inTurkishWords(min));
/** What becomes of the work where that much goes to it, said. */
export const ends = (w: Window, min: number): string => { const g = gap(w, min); return either(g ? spell(g) + ' short' : 'The work gets done', g ? spell(g) + ' eksik kalır' : 'İş yetişir'); };
/** Somebody who is called by what they are to them, and not by a name: nothing stands between the word and its ending. */
const KIN = /^(kız|oğl|anne|baba|abi|ağabey|abla|kardeş|eş|karı|koca|dede|nine|babaanne|anneanne|teyze|hala|amca|dayı|arkadaş|sevgili|kuzen|yeğen|patron|hoca|müdür|komşu)\p{L}*(?:m|mız|miz|muz|müz)$/iu, joined = (n: string, s: string) => (/^\p{Lu}/u.test(n) && !KIN.test(n) ? s : s.replace('’', ''));
/** "Nevra’yla", "kızımla". */
export const withWhom = (n: string) => joined(n, along(n));
/** "Nevra’ya", "kızıma". */
export const toWhom = (n: string) => joined(n, toward(n));
export const upper = (s: string) => (s ? s[0].toLocaleUpperCase(locale()) + s.slice(1) : s);
export const dayOf = (c: Pick<Choice, 'day'>) => (c.day !== undefined ? upper(new Date(c.day).toLocaleDateString(locale(), { weekday: 'long' })) : '');
/** A way, named by what goes to it. */
export const wayName = (c: Pick<Choice, 'who'> & { facts?: Fact[] }, min: number) => either(!min ? 'Only the work' : spell(min) + (c.who[0] ? ' with ' + worded(c.who[0]) : ' for that'), !min ? 'Yalnız iş' : (c.who[0] ? upper(withWhom(c.who[0])) : wished(c.facts)) + ' ' + spell(min));
/** "Dinlenmeye", "Konsere gitmeye": what the hours go to where nobody is in it. */
const wished = (f: Fact[] = []) => { const m = /((?:[\p{L}’']+ )?\p{L}{2,}m[ae])k(?!\p{L})/u.exec(f.find((x) => x.part === 'want')?.quote ?? ''); return m ? upper(m[1]) + (m[1].endsWith('a') ? 'ya' : 'ye') : 'Ona'; };
/** What it comes to, in a line. */
export const verdict = (c: Choice): string => { const fits = most(c.now), at = c.want && fits >= c.want ? c.want : fits; return either(at >= 15 ? wayName(c, at) + ' fits in.' : 'The two do not both fit.', at >= 15 ? wayName(c, at) + ' sığıyor.' : 'İkisi birden sığmıyor.'); };
/** What a page added, in the page's own words. */
export const news = (f: Fact[]) => f.map((x) => '“' + (x.quote.length > 90 ? x.quote.slice(0, 88).replace(/\s\S*$/, '') + '…' : x.quote.replace(/[.]$/, '')) + '”').filter((x, i, l) => l.indexOf(x) === i);
/** The choice that stands there, in a line, for whoever reads the next page. */
export function standingAs(c: Choice | undefined): string {
  if (!c || c.over) return ''; const need = c.facts.filter((f) => f.part === 'need');
  return [c.day !== undefined ? new Date(c.day).toLocaleDateString('tr-TR', { weekday: 'long' }) : '', `boş ${inTurkishWords(c.now.capacity)}`, ...need.map((f) => `iş ${f.what ?? ''} ${inTurkishWords(f.min)}`.replace(/\s+/g, ' ')), ...(c.who.length ? [`isteyen ${c.who[0]}`] : []), ...c.facts.filter((f) => f.part === 'taken').map((f) => `üstlenen ${f.who} ${inTurkishWords(f.min)}`), ...(c.now.travel !== undefined ? [`yol ${inTurkishWords(c.now.travel)}`] : [])].filter(Boolean).join('; ');
}
