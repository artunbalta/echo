/**
 * What is still to be cleared up (C150). The desk asks nothing it could have understood by itself. But a life is told with holes in it: a
 * close friend has moved to the same country and it was never said whether they met; a quarrel was told and not how it ended. There
 * the lives lived behind it go on guessing. A few such questions stand quietly in one place, each answered by speaking or put away.
 */
import { plainly, seat, spot, type Home, type Spot } from './atlas';
import { after, asksWhen, known, line, near, said, type Due } from './due';
import { moot } from './hinges';
import type { Item, Profile } from './memory';
import { when } from './when';
import { either, locale } from './tongue';
import { worded } from './words';
export type Ask = { id: string; text: string; why: string; at: number; /** Not before then: what it asks after has yet to happen. */ from?: number; /** What it asks after is made known then (C170). */ due?: Due; /** Somebody else decides it and makes it known. */ waits?: true; /** Where there are only so many answers, they are pressed: what each stands for, and how it reads. */ pick?: [string, string][]; /** Asked by whoever has read all of it, and not page by page (C175). */ whole?: true };
/** `who` is whom it is about, so that nobody is asked about twice. */
export type Own = Omit<Ask, 'at'> & { who: string };
const GONE = /(?<!\p{L})(öl(dü|müş|ünce|üm|en(?!\p{L}))|vefat|rahmet|kaybett|kaybedince|mezar|toprağa|cenaze|başınız sağ|şehit|göçükte)/iu;
/** Somebody else is named here than these. */
const other = (s: string, but: string[] = []) => (s.match(/(?<=\s)\p{Lu}\p{Ll}[\p{L}]*/gu) ?? []).some((w) => !but.some((n) => plainly(w).startsWith(plainly(n)))) || /^(annem|babam|abim|ağabeyim|ablam|kardeşim|dayım|amcam|teyzem|halam|dedem|ninem|babaannem|anneannem|eşim|karım|kocam|oğlum|kızım)/iu.test(s.toLocaleLowerCase('tr-TR'));
/** Whoever is dead is not asked after, by rule or by the reader. */
export function dead(names: string[], text: string): boolean {
  const said = text.split(/(?<=[.!?…])\s+|\n+/u), gone = (s?: string) => !!s && GONE.test(s.toLocaleLowerCase('tr-TR'));
  // What follows is still about them until somebody else is named.
  return said.some((s, i) => { if (!names.some((n) => (' ' + plainly(s.replace(/['’]/g, ' '))).includes(' ' + plainly(n)))) return false; if (gone(s)) return true; for (const next of said.slice(i + 1, i + 3)) { if (other(next)) return false; if (gone(next)) return true; } return false; });
}
/** At most this many stand there at once; a page may bring a few more, which wait their turn. */
export const FEW = 3, MANY = 5;
const vowel = (s: string) => [...s.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aıoueiöüâîå'.includes(c)) ?? 'e', back = (s: string) => 'aıouâå'.includes(vowel(s)), open = (s: string) => /[aıoueiöüâîå]$/i.test(s.toLocaleLowerCase('tr-TR'));
/** "Nevra’yla", "Okan’la". */
export const along = (n: string) => `${n}’${open(n) ? 'y' : ''}l${back(n) ? 'a' : 'e'}`;
/** "Fransa’ya", "Berlin’e". */
export const toward = (n: string) => `${n}’${open(n) ? 'y' : ''}${back(n) ? 'a' : 'e'}`;
const PLAIN = /^(hala|hic|artik|simdi|beri|geldi|misin|musun|nasil|gorus|konus|araniz|aran|misin|mi|mu)/, words = (s: string) => { const all = plainly(s.replace(/['’]/g, ' ')).split(' ').filter((w) => w.length > 2), own = all.filter((w) => !PLAIN.test(w)); return new Set((own.length ? own : all).map((w) => w.slice(0, 5))); };
/** The same thing asked in other words: "are you still in touch with her" and "have you met her" are one, with him it is another. */
export function same(a: string, b: string) { const x = words(a), y = words(b), n = [...x].filter((w) => y.has(w)).length; return n / Math.max(1, Math.min(x.size, y.size)) >= 0.6; }
const MET = /\b(gorus|bulus|kavus|beraber|birlikte|ziyaret|ugra|kald[iı]k|bende kal|yaninda kal|konus|hafta sonu|her gun|aksamlari|geldi|gelir|geliyor|gidiyor|gittim|gittik|gordum|goruyor)/, BEFORE = /(sınıf|okul|üniversite|bölüm|oda arkadaş|asker|çocukluk|ilkokul|ortaokul|lise|eski|mahalle|memleket|kardeş|abla|abi|ağabey|kuzen)/, NEAR = /(yakın|en iyi|dost|sevgili|kardeş|abla|abi|ağabey|kuzen|anne|baba|ortağ|arkadaş)/;
/** Where the two of them were last together; whatever of being together is told before it is of then. */
const PARTED = /\b(sarildik|vedalas\w*|ayrildik|giderken|gitti|gittiler|gitmisti|yolumuz ayri\w*|kayboldu|izini kaybet\w*|gormedim|gormuyorum|haber\w* yok|(sene|yil) oldu|(sene|yil)dir)\b/;
/** Somebody dear from before who is near again, and not a word of having met since: in the country the teller moved to, or, for a friend they parted from, in the teller's own city. */
export function reunions(u: { things: { name: string; sort: string; as: string[]; who?: string }[]; ties?: { a: string; b: string }[]; homes?: Home[]; seats?: Record<string, Spot> }, text: string): Own[] {
  const mine = spot(u.homes?.find((h) => h.who === 'ben')?.place ?? ''), of = (n?: string) => (n ? u.seats?.[n] ?? seat(n) : undefined), said = text.split(/(?<=[.!?…])\s+|\n+/u), low = said.map((s) => plainly(s.replace(/['’]/g, ' '))); if (!mine) return [];
  const sort = new Map(u.things.map((t) => [t.name, t.sort])), roots = (u.ties ?? []).flatMap((t) => (t.a === 'ben' ? [t.b] : t.b === 'ben' ? [t.a] : [])).map((n) => (sort.get(n) === 'yer' ? spot(n) : sort.get(n) === 'okul' || sort.get(n) === 'is' ? of(n) : undefined)), abroad = mine.land !== 'Türkiye' || roots.some((s) => s && s.land !== mine.land);
  return (u.homes ?? []).flatMap((h) => {
    const t = u.things.find((x) => x.name === h.who && x.sort === 'kisi'), here = spot(h.place), /* A school the teller was never at is where they are, not where the two met. */ from = (u.ties ?? []).some((x) => (x.a === 'ben' && x.b === h.from) || (x.b === 'ben' && x.a === h.from)) ? of(h.from) : undefined, who = t?.who ?? ''; if (!t || !here || here.land !== mine.land || dead([t.name, ...t.as], text)) return [];
    const near = !!here.city && here.city === mine.city, at = low.flatMap((s, i) => ([t.name, ...t.as].some((n) => (' ' + s).includes(' ' + plainly(n))) ? [i] : [])), rest = u.things.filter((x) => x.sort === 'kisi' && x !== t).flatMap((x) => [x.name, ...x.as]).map((n) => ' ' + plainly(n)), all = [...new Set(at.flatMap((i) => { const run = [i]; for (let j = i + 1; j < low.length && j < i + 7 && !other(said[j], [t.name, ...t.as]) && !rest.some((n) => (' ' + low[j]).includes(n)); j++) run.push(j); return run; }))].sort((a, b) => a - b), /* What follows is still about them until somebody else is named. */ last = all.filter((i) => PARTED.test(low[i])).at(-1) ?? -1;
    if (all.some((i) => i > last && MET.test(low[i]) && !/\b(lise|orada|eskiden|cocuk)/.test(low[i])) || !(NEAR.test(who) || all.some((i) => /\b(baba|anne|abi|abla|kardes)\w* gibi/.test(low[i])))) return [];
    if (abroad ? (from ? from.land === mine.land : !BEFORE.test(who) && last < 0) : !near || last < 0 || !/(arkadaş|dost)/.test(who)) return [];
    return [{ id: 'bulus.' + plainly(t.name), who: t.name, text: either(abroad ? `Have you seen ${t.name} at all since you came to ${worded(mine.land)}?` : `Have you seen ${t.name} again?`, abroad ? `${toward(mine.land)} geldiğinden beri ${along(t.name)} hiç görüştün mü?` : `${along(t.name)} yeniden görüştünüz mü?`), why: abroad ? either('You are both in the same country, and you have not said you met.', 'İkiniz de aynı ülkedesiniz, görüştüğünüzü söylemedin.') : either('You are both in the same city, and you have not said you met.', 'İkiniz de aynı şehirdesiniz, görüştüğünüzü söylemedin.') }];
  });
}
/** A question worth putting to somebody: short, one thing, about somebody or something they named, and not one that stands there or stood there already. */
export function worth(q: string, seen: string, before: string[]): boolean {
  const n = q.split(/\s+/).length, known = ' ' + plainly(seen.replace(/['’]/g, ' ')) + ' '; if (!/\?$/.test(q) || (q.match(/\?/g) ?? []).length > 1 || n < 3 || n > 18 || q.length > 130) return false;
  const all = q.split(/\s+/), /* A sentence opens with a capital; what has an ending set apart from it is a name also there. */ names = (/^\p{Lu}[\p{L}]*['’]/u.test(q) ? all : all.slice(1)).map((w) => w.replace(/['’].*$/, '').replace(/[^\p{L}]/gu, '')).filter((w) => /^\p{Lu}/u.test(w)); return names.every((w) => known.includes(' ' + plainly(w))) && !before.some((b) => same(b, q));
}
/** "Cuma günkü sunum nasıl geçti?" is not asked before Friday is over. What the page tells of as still to come waits until it has been. */
export function held(q: string, page: string, plans: { title: string; at?: number }[], now: number): number | undefined {
  const flat = plainly(q.replace(/['’]/g, ' ')), past = /\b(gecti|oldu|nasildi)\b|(di|du|ti|tu)\w{0,3} (mi|mu)\b/.test(flat) || /(di|du|ti|tu)\w{0,2}\s*$/.test(flat), day = (t: number) => new Date(t).toDateString(), w = when(q, now); if (!past) return;
  // The page tells it as something that has been: then its Friday is the last one.
  const been = (s: string) => /(di|du|ti|tu)(m|n|k|niz|nuz|lar|ler)?\s*$/.test(plainly(s)), told = w?.day && w.at > now && page.split(/(?<=[.!?…])\s+|\n+/u).some((s) => { const x = when(s, now); return !!x && day(x.at) === day(w.at) && !been(s); });
  if (told) return w.clock ? w.at + 36e5 : w.at + 6 * 36e5;
  const plan = w ? undefined : plans.find((x) => x.at && x.at > now && plainly(x.title).split(' ').filter((t) => t.length > 3).every((t) => flat.includes(t.slice(0, 5)))); return plan?.at && plan.at + 36e5;
}
export const put = (list: { text: string; why: string; id?: string; due?: { of: string; month: string }; waits?: boolean }[], at: number): Ask[] => list.map((x) => ({ ...(x.waits ? { waits: true as const } : {}), ...(x.due && near(x.due.month, at) ? { due: { of: x.due.of, month: x.due.month, sure: false } } : {}), id: x.id ?? 'u.' + plainly(x.text.replace(/['’]/g, ' ')).replaceAll(' ', '-').slice(0, 70), text: x.text, why: x.why, at }));
/** When what a question asks after can be known: by their own words, by what is written down, by what the reader knows. Asked on an ordinary day of something begun that very day, a week at the least. */
export function until(a: Ask, page: string, at: number, day: boolean): number | undefined { const own = said(a.text, page, at), d = own ? undefined : known(a.text, at) ?? a.due; return own ?? (d ? after(d.month) : day && a.waits && !asksWhen(a.text) ? at + 7 * 864e5 : undefined); }
/** What is written down here holds for a question that stood there before it was. */
/** It stood there through three pages and twelve days and they did not speak of it: that is an answer too, and it goes by itself (C175). */
const passed = (p: Profile, a: Ask, now: number) => !!a.whole && now - a.at > 12 * 864e5 && p.items.filter((n) => !n.derived && !n.story && n.kind === 'journal' && n.text && Date.parse(n.at) > a.at + 6e4).length >= 3;
const early = (a: Ask, now: number) => { const d = known(a.text, a.at); return Math.max(a.from ?? 0, d ? after(d.month) : 0) > now; };
/** Whether it asks how something will end that stands open in their months: it is watched there, and asks by itself once its day has passed (C175). */
const watched = (p: Profile, a: Ask) => (p.hinges?.list ?? []).some((h) => same(h.ask, a.text) || (!!h.past && same(h.past, a.text)));
/** The next result they wait for, said in a line: that the desk knows when, and asks then. */
export function expecting(p: Profile, now = Date.now()): string | undefined {
  const all = p.items.flatMap((n) => n.asks ?? []).filter((a) => !p.deaf?.['soru.' + a.id] && !watched(p, a)).flatMap((a) => { const d = known(a.text, a.at) ?? a.due, end = d && after(d.month); return d && end! > now && (!a.from || a.from === end) ? [d] : []; });
  return all.length ? line(all.sort((a, b) => a.month.localeCompare(b.month))[0]) : undefined;
}
/** What stands there now: not put away, not answered, the story first and then the newest page. */
export function standing(p: Profile, now = Date.now()): (Ask & { item: string })[] {
  const out: (Ask & { item: string })[] = []; for (const n of [...p.items].filter((n) => n.asks?.length).sort((a, b) => Number(!!b.story) - Number(!!a.story) || Date.parse(b.at) - Date.parse(a.at))) for (const a of n.asks!) if (!p.deaf?.['soru.' + a.id] && !early(a, now) && !passed(p, a, now) && !watched(p, a) && !(a.whole && moot(p, { ask: a.text })) && !out.some((o) => o.id === a.id || same(o.text, a.text))) out.push({ ...a, item: n.id }); return out.slice(0, FEW);
}
/**
 * What the reader of the whole of it would have to know (C175): put on the page it came from, so that the answer goes where it belongs. Never
 * more than there is room for, and never what stands open in their months or was asked before in other words.
 */
export function raised(p: Profile, got: { text: string; why: string; page?: string }[], closed: string[], now: number): Profile {
  const deaf = closed.length ? { ...p.deaf, ...Object.fromEntries(closed.map((id) => ['soru.' + id, now])) } : p.deaf, /* What had been asked page by page, by a reader that knew only the page, makes way; what waits for its day stays. */ old = (a: Ask) => !a.whole && !a.waits && !a.from && !deaf?.['soru.' + a.id], q: Profile = { ...p, deaf, items: p.items.map((x) => (x.asks?.some(old) ? { ...x, asks: x.asks.filter((a) => !old(a)) } : x)) }, had = [...asked(q.items), ...(p.hinges?.list ?? []).flatMap((h) => [h.ask, ...(h.past ? [h.past] : [])]), ...(p.hinges?.shut ?? []).map((s) => s.ask)], seen = p.items.filter((n) => !n.derived || n.kind === 'people').map((n) => n.title + ' ' + n.text).join(' '), room = FEW - standing(q, now).length, on = new Map<string, Ask[]>(); let n = 0;
  for (const a of got) { const at = p.items.find((x) => x.id === a.page) ?? p.items.find((x) => x.story) ?? p.items.find((x) => x.kind === 'journal'); if (!at || n >= room || !worth(a.text, seen, had)) continue; had.push(a.text); n++; on.set(at.id, [...(on.get(at.id) ?? []), ...put([a], now).map((x) => ({ ...x, whole: true as const }))]); }
  return { ...q, items: q.items.map((x) => (on.has(x.id) ? { ...x, asks: [...(x.asks ?? []), ...on.get(x.id)!] } : x)) };
}
/** What this page asked that was answered or put away: it stays, so that it is not asked again when the page is read again. */
export const settled = (p: Profile, n: Item) => (n.asks ?? []).filter((a) => p.deaf?.['soru.' + a.id]);
/** Everything ever asked, so that nothing is asked twice. */
export const asked = (items: Item[]) => items.flatMap((n) => n.asks ?? []).map((a) => a.text);
/** How long the way is, asked where it changes what fits (C155). The answer has to say by itself what it is of. */
const WAY = /\s*yol ne kadar sürer\?$/;
/** An answer is kept with what was asked: "Evet, iki kez" says nothing by itself. */
export function answer(q: string, said: string): string {
  const s = said.trim(), bare = s.replace(/[.!…]+$/, ''); if (WAY.test(q)) return q.replace(WAY, /(sür|tut|dakikalık|saatlik|yol)/i.test(bare) ? '' : ' yol ' + bare + ' sürüyor.').trim() + (/(sür|tut|dakikalık|saatlik|yol)/i.test(bare) ? ' ' + s : '');
  return `${q} ${s.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase(locale()))}`;
}
