/**
 * Moving house, heard and not filled in (C159). "1 Mart’ta Londra’ya taşınıyorum. Anahtarı 3 Mart’ta alıyorum." The day one leaves, the day one gets
 * the key, the day the contract begins and the day the work begins are four things and are kept as four. What was not said is taken to be something so
 * that there is a day to look at, and whatever was taken so is said. Nothing here is written down anywhere: it is made from the pages each time.
 */
import { spot } from './atlas';
import { apart, moment, local, townOf, townOfZone, type Town } from './climate';
import { toWhom } from './choice';
import { bits, clean } from './hear';
import type { Item, Profile } from './memory';
import { when } from './when';
import { either, locale } from './tongue';
import { worded } from './words';

export type Part = 'tasin' | 'gun' | 'anahtar' | 'kontrat' | 'is' | 'uzaktan' | 'kira' | 'depozito' | 'yol' | 'oldu' | 'iptal';
/** A day on the calendar, and an hour on the wall there where one was said. `month` is that only the month was. */
export type Said = { y: number; m: number; d: number; h?: number; min?: number; month?: true };
export type Sum = { n: number; cur: string };
export type Fact = { part: Part; quote: string; page: string; at: number; on?: Said; to?: Town; from?: Town; /** Somewhere in the same city, as they call it. */ place?: string; home?: true; sure?: boolean; sum?: Sum; hours?: number; what?: string };
/** `guess` is what was not said, and what it was taken to be. */
export type Plan = {
  id: string; from: Town; to: Town; same: boolean; place?: string; sure: boolean; facts: Fact[]; at: number;
  leave: number; arrive: number; key: number; lease?: number; work?: { at: number; what: string }; remote: boolean; rent?: Sum; deposit?: Sum; km: number;
  guess: Partial<Record<'nereden' | 'nereye' | 'gun' | 'saat' | 'yol' | 'anahtar', true>>;
};
const DAY = 864e5, HOUR = 36e5, MINE = '(?:iyoru[mz]|acag[iı][mz]|ecegi[mz]|[iı]ri[mz])';
const GO = new RegExp(`\\b(?:tasin|yerles)(?:${MINE}|(?:maya|meye) karar (?:verdi[mk]|aldi[mk])|(?:maya|meye) hazirlan(?:iyoru[mz]))\\b`), THINK = /\b(?:tasin|yerles)(?:s[ae][mk]|abiliri[mz]|ebiliri[mz]|[ae]yim|[ae]lim|m[ae]y[iı] (?:\w+ ){0,3}(?:dusunuyoru[mz]|planl[iı]yoru[mz]|istiyoru[mz])|m[ae]k (?:\w+ ){0,2}(?:istiyoru[mz]|isterdi[mk]|ist[iı]yordu[mk])|m[ae]k var aklim\w*)\b/, NOT = /\b(?:tasin|yerles)(?:m[iı]yoru[mz]|m[ae]yac[ae]g[iı][mz]|m[ae]yec[ae]g[iı][mz]|m[ae]kt[ae]n (?:\w+ ){0,2}(?:vazgec\w*|cay\w*)|m[ae] (?:isi|isini|plani|planini)? ?(?:\w+ ){0,2}(?:iptal|yatti|vazgec\w*)|m[ae]y[iı] (?:\w+ ){0,2}dusunmuyoru[mz])/, DONE = /\b(?:tasindi[mk]|yerlesti[mk])\b/;
const OFF = /\b(?:vazgec(?:ti[mk]|iyoru[mz])|iptal (?:ettim|ettik|oldu)|olmuyor artik|yatti)\b/, OURS = /\b(?:tasinma\w*|yeni ev\w*|sehir\w*|gitme\w*)\b/;
const LEAVE = /\b(?:ucag[iı]?\w*|ucak|ucus\w*|bilet\w*|yola c[iı]k\w*|gidiyoru[mz]|gidecegi[mz]|tasinma (?:gunu|tarihi|gunumuz)|tasinma)\b/, KEY = /\banahtar\w*/, LEASE = /\b(?:kontrat\w*|(?:kira )?sozlesme\w*)\b/, WORK = /\b(?:ise|isim|is|okul\w*|universite\w*|doktora\w*|yuksek lisans\w*|staj\w*|ders\w*|ofis\w*)\b(?: \w+){0,4} (?:basl[iı]\w*|baslay\w*|acil\w*)/, REMOTE = /\b(?:uzaktan (?:\w+ ){0,2}(?:calis|devam|yap|surdur)\w*|(?:isi|isimi|isime) (?:\w+ ){0,2}uzaktan)\b/, NEWHOME = /\b(?:yeni|baska|buyuk|kucuk|daha \w+) (?:bir )?(?:ev|daire|eve|daireye|evimize|evime|daireme|dairemize)\b/;
const CUR: [string, string][] = [['pound', '£'], ['sterlin', '£'], ['£', '£'], ['euro', '€'], ['avro', '€'], ['€', '€'], ['dolar', '$'], ['$', '$'], ['lira', '₺'], ['tl', '₺'], ['₺', '₺'], ['frank', 'CHF'], ['dirhem', 'AED']];
/** An amount with what it is in: without the second there is no amount. */
export function sumIn(s: string): Sum | undefined {
  const t = s.toLocaleLowerCase('tr-TR'), m = /(?:([£€$₺])\s*)?(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,\d+)?(?:\s*(bin)(?:\s*(\d{1,3}))?)?\s*(pound|sterlin|euro|avro|dolar|lira|tl|frank|dirhem|[£€$₺])?/u.exec(t); if (!m) return undefined;
  const cur = CUR.find(([w]) => w === (m[5] ?? m[1]))?.[1]; if (!cur) return undefined; const n = +m[2].replace(/[.\s]/g, '') * (m[3] ? 1000 : 1) + (m[4] ? +m[4] : 0); return n > 0 ? { n, cur } : undefined;
}
/** The city a sentence goes to and the one it comes from: the ending says which. */
export function ways(raw: string): { to?: Town; from?: Town } {
  const w = clean(raw).split(' '), out: { to?: Town; from?: Town } = {};
  for (let i = 0; i < w.length; i++) for (const n of [3, 2, 1]) {
    const k = w.slice(i, i + n).join(' '); if (k.length < 3 || w.length < i + n) continue; const t = (e: RegExp) => { const s = k.replace(e, ''); return s !== k && s.length > 2 && spot(s) ? townOf(s) : undefined; }, to = t(/[ae]$/) ?? t(/[yn][ae]$/), from = t(/[dt][ae]n$/);
    if (from) { out.from ??= from; i += n - 1; break; } if (to && !/^(?:reading|york|bath|nice|van|ordu|batman)$/.test(k)) { out.to ??= to; i += n - 1; break; }
  }
  return out;
}
/** What is said of moving, clause by clause: a day that stands by itself belongs to the clause after it. */
function heard(raw: string, page: Item, t: number): Fact[] {
  const out: Fact[] = []; let day: Said | undefined;
  for (const c of raw.split(/[,;:]\s+|\s+(?:ama|fakat|ancak|ve|çünkü)\s+/u)) {
    const s = clean(c); if (!s) continue; const w = when(c, t), d = w && new Date(w.at), on: Said | undefined = d && { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), ...(w.clock ? { h: d.getHours(), min: d.getMinutes() } : {}), ...(w.day ? {} : { month: true as const }) }, had = day; day = undefined;
    const say = (f: Omit<Fact, 'quote' | 'page' | 'at'>) => out.push({ ...f, quote: raw, page: page.id, at: t }), dated = on ?? had, moves = THINK.test(s) ? 'dusun' : GO.test(s) ? 'git' : '', sum = sumIn(c);
    if (NOT.test(s)) { say({ part: 'iptal', ...ways(raw) }); continue; }
    if (moves || DONE.test(s)) {
      const w = ways(raw), into = /(?<![\p{L}])(\p{Lu}[\p{L}]+(?: \p{Lu}[\p{L}]+)?)['’](?:y[ae]|n[ae]|[ae])(?![\p{L}])/u.exec(raw)?.[1], own = NEWHOME.test(clean(raw)), place = !w.to && into && !/(?:yan|ev)[iı]n[ae]/.test(clean(raw)) ? into : undefined; if (!w.to && !own && !place) continue;
      say({ part: DONE.test(s) && !moves ? 'oldu' : 'tasin', ...w, ...(own ? { home: true } : {}), ...(place ? { place } : {}), sure: moves === 'git' && !/\b(?:belki|galiba|muhtemelen|olursa|cikarsa|alirsam)\b/.test(clean(raw)), ...(dated ? { on: dated } : {}) }); continue;
    }
    if (OFF.test(s) && (OURS.test(clean(raw)) || ways(raw).to)) { say({ part: 'iptal', ...ways(raw) }); continue; }
    if (KEY.test(s) && dated) { say({ part: 'anahtar', on: dated }); continue; }
    if (LEASE.test(s) && dated) { say({ part: 'kontrat', on: dated }); continue; }
    if (/\bdepozito\w*/.test(s) && sum) { say({ part: 'depozito', sum }); if (/\bkira\w*/.test(s)) { const r = sumIn(c.slice(Math.max(0, c.toLocaleLowerCase('tr-TR').indexOf('kira')))); if (r && r.n !== sum.n) say({ part: 'kira', sum: r }); } continue; }
    if (/\bkira\w*/.test(s) && sum) { say({ part: 'kira', sum }); continue; }
    if (REMOTE.test(s)) { say({ part: 'uzaktan' }); continue; }
    if (WORK.test(s) && dated) { say({ part: 'is', on: dated, what: /okul|universite|doktora|lisans|ders/.test(s) ? 'okul' : 'is' }); continue; }
    const long = /\b(\d{1,2}|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)(?: bucuk)? saat\w*/.exec(s); if (long && /\b(?:yol|ucus|surer|suruyor|surecek)\w*/.test(s)) { const n = +long[1] || ['', 'bir', 'iki', 'uc', 'dort', 'bes', 'alti', 'yedi', 'sekiz', 'dokuz', 'on'].indexOf(long[1]); if (n > 0) { say({ part: 'yol', hours: n + (/bucuk/.test(long[0]) ? 0.5 : 0) }); continue; } }
    if (LEAVE.test(s) && dated) { say({ part: 'gun', on: dated, ...ways(raw) }); continue; }
    day = on ?? had;
  }
  // "Kadıköy’e taşınıyoruz, 15 Ocak’ta": the day came after.
  const end = out.at(-1); if (day && end?.part === 'tasin' && !end.on) end.on = day; return out;
}
type Draft = { to?: Town; home: boolean; place?: string; from?: Town; sure: boolean; facts: Fact[]; id: string; touched: number };
const mark = (s: Said) => Date.UTC(s.y, s.m - 1, s.d);
/** What stands on the pages up to a day. The last one spoken of is first. */
export function moves(p: Profile, upTo: number, home: string, zone = 'Europe/Istanbul'): Plan[] {
  const pages = p.items.filter((n) => !n.filled && n.kind === 'journal' && n.text && Date.parse(n.at) <= upTo).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)); let open: Draft[] = [];
  for (const g of pages) {
    const t = Date.parse(g.at), all = bits(g.text).flatMap((b) => heard(b.raw, g, t)); open = open.filter((d) => t - d.touched < 200 * DAY); let here: Draft | undefined; const waits: Fact[] = [];
    for (const f of all) {
      const known = f.to && open.find((d) => d.to?.id === f.to!.id), near = (d: Draft) => { if (!f.on) return true; const at = d.facts.find((x) => x.part === 'tasin' || x.part === 'gun')?.on; return !at || Math.abs(mark(f.on) - mark(at)) < 130 * DAY; };
      if (f.part === 'iptal') { open = known ? open.filter((d) => d !== known) : f.to ? open : open.slice(0, -1); continue; }
      if (f.part === 'oldu') { open = []; here = undefined; continue; }
      if (f.part === 'tasin') {
        // The same city, or a home in the city one is going to: it is that move and not another.
        let d = known ?? (f.to ? undefined : open.findLast((x) => f.home || x.place === f.place));
        if (!d) { d = { id: 'tasin.' + (f.to?.id ?? (f.place ? clean(f.place) : 'ev')), to: f.to, home: !!f.home, place: f.place, from: f.from, sure: !!f.sure, facts: [], touched: t }; open.push(d); } else open = [...open.filter((x) => x !== d), d];
        // What is decided puts away what was only thought of.
        d.sure ||= !!f.sure; if (f.sure) open = open.filter((x) => x === d || x.sure); d.from = f.from ?? d.from; d.facts.push(f); d.touched = t; here = d; for (const x of waits.splice(0)) d.facts.push(x); continue;
      }
      const d = here ?? known ?? open.filter(near).at(-1); if (d) { d.facts.push(f); d.touched = t; } else waits.push(f);
    }
  }
  return open.filter((d) => (p.deaf?.[d.id] ?? 0) <= d.touched).map((d) => plan(d, home, zone)).filter((x) => upTo < x.key + 60 * DAY).reverse();
}
const last = (d: Draft, part: Part) => d.facts.filter((f) => f.part === part).at(-1);
function plan(d: Draft, home: string, zone: string): Plan {
  const lives = home ? townOf(home) : undefined, said = d.from ?? (lives && lives.id !== d.to?.id ? lives : undefined), near = townOfZone(zone) ?? townOf('İstanbul')!, from = said ?? (near.id === d.to?.id && !d.home ? { ...near, id: 'simdi', city: either('The city you are in now', 'Şimdiki şehrin') } : near), to = d.to ?? from, same = from.id === to.id, km = same ? 0 : apart(from, to), guess: Plan['guess'] = {}; if (!said) guess.nereden = true; if (to.guess) guess.nereye = true;
  const at = (z: string, s: Said, h: number) => moment(z, s.y, s.m, s.d, s.h ?? h, s.min ?? 0), on = [last(d, 'gun')?.on, last(d, 'tasin')?.on ?? d.facts.find((f) => f.part === 'tasin' && f.on)?.on].filter((x): x is Said => !!x), day = on.find((x) => !x.month) ?? on[0], key = last(d, 'anahtar')?.on, work = last(d, 'is'), lease = last(d, 'kontrat')?.on;
  // Not said: the day of the key, a week before the work, or a month from when it was told.
  let leave: number; if (day) { leave = at(from.zone, day, 10); if (day.month) guess.gun = true; else if (day.h === undefined) guess.saat = true; } else { guess.gun = true; const l = local(from.zone, d.touched + 30 * DAY); leave = key ? at(from.zone, key, 10) : work?.on ? at(from.zone, work.on, 10) - 7 * DAY : moment(from.zone, l.y, l.m, l.d, 10); }
  const told = last(d, 'yol')?.hours; if (told === undefined && !same) guess.yol = true; const arrive = leave + Math.round((told ?? (same ? 1 : km < 350 ? 0.5 + km / 75 : 4 + km / 800)) * 4) * (HOUR / 4), first = key ? at(to.zone, key, 12) : arrive; if (!key) guess.anahtar = true;
  const r = last(d, 'kira')?.sum, dep = last(d, 'depozito')?.sum, w = work?.on && at(to.zone, work.on, 9);
  return { id: d.id, from, to, same, place: d.place, sure: d.sure, facts: d.facts, at: d.touched, leave, arrive, key: Math.max(first, arrive), ...(lease ? { lease: at(to.zone, lease, 0) } : {}), ...(w ? { work: { at: w, what: work!.what ?? 'is' } } : {}), remote: !!last(d, 'uzaktan'), ...(r ? { rent: r } : {}), ...(dep ? { deposit: dep } : {}), km, guess };
}
/** An amount as it is written. */
export const cash = (s: Sum) => (s.cur.length > 1 ? s.n.toLocaleString(locale()) + ' ' + worded(s.cur) : s.cur + s.n.toLocaleString(locale()));
/** What it is called. */
export const moveName = (p: Plan) => either('Moving to ' + (p.same ? (p.place ?? 'a new home') : p.to.city), (p.same ? (p.place ? toWhom(p.place) : 'Yeni eve') : toWhom(p.to.city)) + ' taşınma');
const DATE: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }, HOURS = (h: number) => either(h < 1 ? h * 60 + ' minutes' : h % 1 === 0.5 ? Math.floor(h) + ' and a half hours' : Math.floor(h) + (Math.floor(h) === 1 ? ' hour' : ' hours') + (h % 1 ? ' ' + (h % 1) * 60 + ' minutes' : ''), h < 1 ? h * 60 + ' dakika' : Math.floor(h) + (h % 1 === 0.5 ? ' buçuk' : '') + ' saat' + (h % 1 && h % 1 !== 0.5 ? ' ' + (h % 1) * 60 + ' dakika' : ''));
/** A day there: "3 Mart". */
export const dayIn = (t: Town, at: number, more: Intl.DateTimeFormatOptions = {}) => new Date(at).toLocaleDateString(locale(), { ...DATE, ...more, timeZone: t.zone });
/** Nights between arriving and having the key, where both days were said. */
export function nights(p: Plan): number { if (p.guess.gun || p.guess.anahtar) return 0; const a = local(p.to.zone, p.arrive), k = local(p.to.zone, p.key); return Math.round((Date.UTC(k.y, k.m - 1, k.d) - Date.UTC(a.y, a.m - 1, a.d)) / DAY); }
/** What does not fit in what they said, and nothing where it does. */
export function gaps(p: Plan): string[] {
  const n = nights(p), out: string[] = []; if (n > 0) out.push(either(`You ${p.same ? 'move' : 'arrive'} on ${dayIn(p.to, p.arrive)} and get the keys on ${dayIn(p.to, p.key)}. There ${n === 1 ? 'is one night' : `are ${n} nights`} in between; you did not say where you will stay.`, `${dayIn(p.to, p.arrive)} günü ${p.same ? 'taşınıyorsun' : 'varıyorsun'}, anahtar ${dayIn(p.to, p.key)} günü. Arada ${n} gece var; nerede kalacağını söylemedin.`));
  if (p.work && !p.same && !p.guess.gun && p.work.at < p.arrive) out.push(either(`${p.work.what === 'okul' ? 'School' : 'Work'} starts on ${dayIn(p.to, p.work.at)}, and you will not have arrived by then.`, `${p.work.what === 'okul' ? 'Okul' : 'İş'} ${dayIn(p.to, p.work.at)} günü başlıyor, sen o gün daha varmamış oluyorsun.`));
  if (p.lease !== undefined && !p.guess.gun) { const d = Math.round((p.leave - p.lease) / DAY); if (d >= 3) out.push(either(`The lease starts ${d} days before you go.`, `Kontrat sen gitmeden ${d} gün önce başlıyor.`)); } return out;
}
/** What was not said, and what it was taken to be. */
export function supposed(p: Plan): string[] {
  const g = p.guess, out: string[] = []; if (g.nereden) out.push(p.from.id === 'simdi' ? either('You did not say where you live now.', 'Şimdi nerede yaşadığını söylemedin.') : either(`You did not say where you live, I took it as ${p.from.city}.`, `Nerede yaşadığını söylemedin, ${p.from.city} saydım.`)); if (g.nereye) out.push(either(`You did not say which city, I took it as ${p.to.city}.`, `Hangi şehir olduğunu söylemedin, ${p.to.city} saydım.`));
  if (g.gun) out.push(either(`${p.facts.some((f) => (f.part === 'gun' || f.part === 'tasin') && f.on?.month) ? 'You said only the month' : 'You did not say the day'}, I took it as ${dayIn(p.from, p.leave)}.`, `${p.facts.some((f) => (f.part === 'gun' || f.part === 'tasin') && f.on?.month) ? 'Yalnız ayı söyledin' : 'Günü söylemedin'}, ${dayIn(p.from, p.leave)} saydım.`)); else if (g.saat) out.push(either('You did not say the time, I took it as 10:00.', 'Saatini söylemedin, 10.00 saydım.'));
  if (g.yol) out.push(either(`I took the way to be ${HOURS((p.arrive - p.leave) / HOUR)}.`, `Yolu ${HOURS((p.arrive - p.leave) / HOUR)} saydım.`)); if (g.anahtar) out.push(either('I took it that you get the keys when you arrive.', 'Anahtarı vardığında alırsın saydım.')); return out;
}
/** Everybody on the map who lives in the city one would leave: the page that says so is theirs. */
export function staying(p: Profile, city: Town): string[] {
  const by = new Map(p.items.map((n) => [n.id, n])), out = new Set<string>();
  for (const n of p.items) for (const t of n.ties ?? []) { const a = by.get(t.a), b = by.get(t.b); for (const [who, where] of [[a, b], [b, a]]) if (who?.kind === 'people' && who.id !== 'me' && where && where.kind !== 'people' && /(yaş[ıi]yor|oturuyor|orada|kal[ıi]yor)/iu.test(t.as ?? '') && !/(galiba|belki|eski)/iu.test(t.as ?? '') && townOf(where.title)?.id === city.id) out.add(who.title); }
  return [...out];
}
