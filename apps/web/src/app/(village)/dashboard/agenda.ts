/**
 * The desk fills itself (C149). They come, they tell, they play, they connect what else they use; the calendar, the meetings, the
 * goals, the decisions and what became of each are written by the desk out of what was told. Every page keeps what was found in it
 * (`plans`, `news`), and the records are made from the pages anew each time: a page put right or taken back takes its records with it.
 */
import { inTurkish } from './english';
import { bits, breathe, clean, names } from './hear';
import { alongside, legOf } from './leg';
import { me, nextOf, shelfOf, respelled, written, type Item, type Kind, type Profile } from './memory';
import { past } from './past';
import { promises } from './seal';
import { saidDay, when, whenIn } from './when';
import { inEnglish } from './toldIn';
import { either, locale } from './tongue';

/** `proje` is what they are at work on for weeks, whether it has a name or not: a thesis, a book, the flat being done up (C177). */
export type Sort = 'gorusme' | 'takvim' | 'hedef' | 'karar' | 'fikir' | 'proje';
/** `loose` is the time as it was said, where it is not a day: "bu yaz". */
export type Plan = { sort: Sort; title: string; /** The title with a word put right in it: it is still known by the first (C178). */ as?: string; quote: string; at?: number; clock?: true; loose?: string; who: string[]; state: 'olacak' | 'oldu' };
/** What became of something said on an earlier page. `about` is its name, should its number have changed since. */
export type News = { of: string[]; about: string; state: 'oldu' | 'olmadi' | 'ertelendi'; quote: string; at?: number; clock?: true; how?: 0 | 1 | 2 };
export const SHELF: Record<Sort, Kind> = { gorusme: 'meetings', takvim: 'events', hedef: 'goals', karar: 'decisions', fikir: 'ideas', proje: 'projects' };
const SORT = Object.fromEntries(Object.entries(SHELF).map(([s, k]) => [k, s])) as Partial<Record<Kind, Sort>>, DAY = 864e5;
const EMPTY = new Set('ile icin ve bir bu su o da de gun gunu saat yeni ilk son is isi sey gorusme gorusmesi bulusma bulusmasi toplanti toplantisi randevu randevusu yemek yemegi kahve ziyaret ziyareti konusma arama'.split(' '));
/** The words of a title that say which one it is, cut to their roots. */
const bag = (s: string, off: string[] = []) => { const no = new Set(off.flatMap((x) => clean(x).split(' ')).map((x) => x.slice(0, 4))); return [...new Set(clean(s).split(' ').filter((w) => w.length > 2 && !EMPTY.has(w) && !no.has(w.slice(0, 4))).map((w) => w.slice(0, 5)))]; };
const time = (n: Pick<Item, 'at'>) => Date.parse(n.at) || 0, midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0), sameDay = (a: number, b: number) => midnight(a) === midnight(b);
const CLINIC = /\b(tahlil|muayene|ameliyat|sinav|vize|doktor|disci|randevu)\w*/;
const near = (a: string[], b: string[]) => { const hit = a.filter((x) => b.some((y) => x === y || (x.length > 3 && y.length > 3 && x.slice(0, 4) === y.slice(0, 4)))).length; return a.length && b.length ? hit / Math.min(a.length, b.length) : 0; };
/** "Ocak ortasında konuşacağız", and then the fifteenth is named: the day falls in the time that was said (C175). A dinner with the same one is still a dinner. */
const TABLE = /\b(yemek|yemeg|kahvalti|dogum gunu|kutlama|parti|dugun|konser|sinema|tiyatro|mac|tatil|gezi)/, within = (r: Item, p: Plan) => { const w = r.kind === 'meetings' && p.sort === 'gorusme' && r.loose && !r.day && p.at !== undefined ? when(r.loose, time(r)) : undefined; if (!w || TABLE.test(clean(r.title)) !== TABLE.test(clean(p.title))) return false; const a = new Date(w.at), b = new Date(p.at!); return a.getDate() === 1 ? a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() : Math.abs(+a - +b) < 6 * DAY; };
const person = (a: string, b: string) => { const x = clean(a), y = clean(b); return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' '); };

/** A meeting takes two, and its day: it is not behind anybody before that day has come. "I wrote to her, she said fine" is about it and is not it; "we talked, it went well" is it, brought forward (C177). What is done alone can be done early. */
/** "Onurla tartışma": what is hung on a name stands apart from it. Only "with", which no other word of the kind is mistaken for. */
const tied = (title: string, who: string[]) => who.map((n) => n.split(' ')[0]).filter((n) => /^\p{Lu}\p{L}{2,}$/u.test(n)).reduce((s, n) => s.replace(new RegExp(`(?<!\\p{L})(${n})(y?l[ae])(?!\\p{L})`, 'gu'), "$1'$2"), title);
const apart = (o: { at?: number; with?: boolean }, page: number) => !!o.with && o.at !== undefined && midnight(o.at) > midnight(page), shared = (r: Item) => r.kind === 'meetings' || !!r.who?.length, together = (q: string) => MET.test(clean(q)) || /\bwe (met|talked|spoke|had)\b/.test(clean(q));
/** Nobody writes two at once. */
const THESIS = /\btez(i|im|in|imi)?\b/;
/** Whether what is said now is what is already written down. */
function same(r: Item, p: Plan, page: number): boolean {
  if (r.kind !== SHELF[p.sort] && !(['meetings', 'events'].includes(r.kind) && ['gorusme', 'takvim'].includes(p.sort))) return false;
  const people = [...(r.who ?? []), ...p.who], alike = near(bag(r.title, people), bag(p.title, people)), both = (r.who ?? []).some((a) => p.who.some((b) => person(a, b))), dated = !!r.day && p.at !== undefined, day = dated && sameDay(time(r), p.at!);
  if (!['gorusme', 'takvim'].includes(p.sort)) return alike >= 0.6 || (p.sort === 'proje' && THESIS.test(clean(r.title)) && THESIS.test(clean(p.title)));
  // Its day went by: the next one of the kind is another one.
  if (r.day && time(r) < page - 1.5 * DAY && !day) return false;
  if (day) return both || alike >= 0.5 || (!!r.clock && !!p.clock && time(r) === p.at);
  if (p.state === 'oldu' && r.state === 'olacak' && r.day && apart({ at: time(r), with: shared(r) }, page)) return false;
  // It was just settled by this very page, which then names it once more (C175).
  return (r.state === 'olacak' || (r.state === p.state && r.over === page)) && ((alike >= 0.6 && (both || !r.who?.length || !p.who.length)) || (both && !dated && !bag(p.title, people).length) || (both && r.state === 'olacak' && within(r, p)));
}
/** The way of a journey that is on the calendar already, said once more in other words or for another day (C177). */
const AWAY = 21 * DAY;
function trip(all: Item[], p: Plan, g: Item, places: string[]): Item | undefined {
  const page = time(g), leg = ['gorusme', 'takvim'].includes(p.sort) ? legOf(p.title, p.who, places, p.quote) : undefined; if (!leg) return;
  const ways = all.filter((x) => (x.kind === 'events' || x.kind === 'meetings') && x.state === 'olacak').flatMap((x) => { const l = legOf(x.title, x.who, places, x.text); return l ? [{ x, l, t: time(x) }] : []; });
  // "The way back is a day later now", with no day and no town in it: the one that is standing.
  if (p.at === undefined) return leg.back && !leg.from && !leg.to && !p.loose ? ways.filter((w) => w.l.back && w.x.day && w.t > page - 1.5 * DAY).sort((a, b) => a.t - b.t)[0]?.x : undefined; const at = p.at;
  // Setting out again: what comes back after it is another journey.
  const out = [...ways.filter((w) => !w.l.back && w.x.day).map((w) => w.t), ...(g.plans ?? []).filter((q) => q.state === 'olacak' && legOf(q.title, q.who, places, q.quote)?.back === false).map((q) => q.at ?? Infinity)];
  return ways.filter(({ x, l, t }) => {
    if (!alongside(l, leg) || (x.who?.length && p.who.length && !x.who.some((a) => p.who.some((b) => person(a, b))))) return false; const here = x.from!.includes(g.id);
    if (x.day && sameDay(t, at)) return !(here && x.clock && p.clock && t !== at);
    if (!leg.back || here) return false; if (!x.day) { const w = x.loose ? when(x.loose, time(x)) : undefined; return !!w && Math.abs(w.at - at) < 6 * DAY; }
    return t > page - 1.5 * DAY && Math.abs(t - at) < AWAY && !out.some((o) => o > Math.min(t, at) + DAY / 2 && (o < Math.max(t, at) || o === Infinity));
  }).sort((a, b) => Math.abs(a.t - at) - Math.abs(b.t - at))[0]?.x;
}
/** Everything the pages put on the calendar and on the shelves, made from them anew. What the person put right on a record by hand stands. */
export function fill(p: Profile): Profile {
  const pages = p.items.filter((n) => !n.filled && (n.plans?.length || n.news?.length)).sort((a, b) => Number(!!b.story) - Number(!!a.story) || time(a) - time(b)), had = new Map(p.items.filter((n) => n.filled).map((n) => [n.id, n])); if (!pages.length && !had.size) return p;
  const rest = p.items.filter((n) => !n.filled), people = rest.filter((n) => n.kind === 'people'), all: Item[] = [], took = new Set<string>(), works = new Set(rest.flatMap((n) => n.works ?? []));
  // What another calendar already holds is not written twice.
  const given = rest.filter((n) => (n.kind === 'events' || n.kind === 'meetings') && n.external && n.state !== 'olmadi'), places = rest.filter((n) => n.kind === 'places').map((n) => n.title), named = rest.filter((n) => n.kind === 'projects' && shelfOf(n) === 'projects'), /* A shop they want to open is not called by the name of the one they work in (C190). */ firms = new Set(rest.filter((n) => n.kind === 'projects' && shelfOf(n) !== 'projects').flatMap((n) => [n.title, ...(n.aka ?? [])].map(clean)));
  // Two may answer to one first name: the one whose name it is, unless only the other was told of on that page (C179).
  const who = (name: string, from: string[] = []) => {
    const l = people.filter((n) => clean(n.title) === clean(name) || n.aka?.some((x) => clean(x) === clean(name))), on = l.length > 1 ? new Set(pages.filter((g) => from.includes(g.id)).flatMap((g) => [...g.links, ...(g.autoLinks ?? [])])) : new Set<string>(), here = l.filter((n) => on.has(n.id));
    if (here.length === 1) return here[0]; if (l.length) return l.find((n) => clean(n.title) === clean(name)) ?? l[0]; const near = people.filter((n) => person(n.title, name)); return near.length === 1 ? near[0] : undefined;
  };
  const soft = (p.fixes ?? []).filter((f) => f.soft), hard = (x: string) => written(x, p.fixes), healed = (x: string) => soft.reduce((t, f) => respelled(t, f.from, f.to), hard(x)), no = new Set((p.not ?? []).map(clean)), once = new Map<string, string>(), known = (r: Item) => [r.id, once.get(r.id) ?? r.id];
  for (const g of pages) {
    // A sentence taken out of the page takes with it what stood on it, and a name put right is right here too.
    const text = clean(g.text), there = (q: string) => text.includes(clean(hard(q)).slice(0, 200)), stands = (q: string) => there(q) || text.includes(clean(healed(q)).slice(0, 200)), put = new Set<Item>(); /* What still stands as it was heard was said after the desk put a name right, and is of somebody else (C178). */ let right = hard; const by = (q: string) => { right = soft.length && !there(q) ? healed : hard; };
    for (const n of g.news ?? []) {
      if (!stands(n.quote)) continue; by(n.quote);
      const r = all.find((x) => known(x).some((id) => n.of.includes(id))) ?? all.find((x) => x.title === right(n.about) || x.title === healed(n.about)); if (!r) continue; const early = n.state === 'oldu' && r.day && apart({ at: time(r), with: shared(r) }, time(g)); if (early && !together(n.quote)) continue; r.from!.push(g.id);
      if (early) { const w = when(n.quote, time(g)); r.at = new Date(w?.day && midnight(w.at) <= midnight(time(g)) ? w.at : midnight(time(g)) + DAY / 2).toISOString(); r.clock = undefined; }
      if (n.state === 'ertelendi') { if (n.at !== undefined) { const t = new Date(n.at), was = new Date(time(r)); r.at = new Date(n.clock || !r.clock ? n.at : t.setHours(was.getHours(), was.getMinutes(), 0, 0)).toISOString(); r.day = true; r.clock ||= n.clock; r.loose = undefined; } else { r.day = r.clock = undefined; r.loose = 'ertelendi'; } r.state = 'olacak'; put.add(r); continue; }
      r.state = n.state; r.result = n.quote; r.over = time(g); if (n.how !== undefined) r.actualChoice = n.how;
    }
    for (const raw of g.plans ?? []) {
      if (!stands(raw.quote)) continue; by(raw.quote); const w = { ...raw, title: right(raw.as ?? raw.title), quote: right(raw.quote), who: raw.who.map(right).filter((x) => !no.has(clean(x))) }; /* A meeting with somebody who, they said, is nobody. */ if (w.sort === 'gorusme' && raw.who.length && !w.who.length) continue; const at = w.at, way = trip(all, w, g, places), leg = legOf(w.title, w.who, places, w.quote), r = way ?? all.find((x) => { /* Going and coming back are two, on one day as well, and a visit is not the way back from it. */ const l = legOf(x.title, x.who, places, x.text); if (l?.back !== leg?.back && (l?.back || leg?.back)) return false; return !(l && leg && (!alongside(l, leg) || (x.day && at !== undefined && (leg.back || x.from!.includes(g.id)) && !sameDay(time(x), at)))) && same(x, w, time(g)); });
      // What has a name of its own stands on the shelf by it.
      if (!r && w.sort === 'proje' && (firms.has(clean(w.title)) || named.some((x) => near(bag(x.title), bag(w.title)) >= 0.6))) continue;
      // The sentence that says the day is the one that is shown with it.
      if (way && at !== undefined && !sameDay(time(way), at)) { way.text = w.quote; if (w.state === 'oldu') way.at = new Date(at).toISOString(); }
      if (r) {
        r.from!.push(g.id); for (const x of w.who) if (!r.who!.some((y) => person(x, y))) r.who!.push(x);
        if (at !== undefined && w.state === 'olacak' && r.state === 'olacak' && !(r.day && sameDay(time(r), at) && !w.clock)) { /* Another day and no hour said: the hour it had goes with it. */ const was = new Date(time(r)); r.at = new Date(w.clock || !r.clock ? at : new Date(at).setHours(was.getHours(), was.getMinutes(), 0, 0)).toISOString(); r.day = true; r.clock ||= w.clock; r.loose = undefined; } else if (w.loose && !r.day) r.loose = w.loose;
        /* "We signed it. Well, he walked out; Wednesday again": what was put off on this page is not over on it. */ if (w.state === 'oldu' && r.state === 'olacak' && w.sort !== 'karar' && !put.has(r)) { r.state = 'oldu'; r.over = time(g); r.result ??= w.quote; } continue;
      }
      if (at !== undefined && given.some((x) => (x.times ?? [time(x)]).some((t) => sameDay(t, at)) && (near(bag(x.title), bag(w.title)) >= 0.5 || w.who.some((a) => clean(x.title + ' ' + x.text).includes(clean(a).split(' ')[0]))))) continue;
      // It is known by its name as it was first heard: a name put right later is not another meeting, and what came of it, or was put right in it, stays with it.
      const from = (x: string) => 'u-p.' + g.id + '.' + w.sort + '.' + (bag(x).slice(0, 2).join('-') || clean(x).slice(0, 8)), root = from(raw.title); let id = root, i = 2; for (; took.has(id); i++) id = root + '.' + i; took.add(id); if (w.sort === 'proje' && works.has(id)) continue; if (w.title !== raw.title) once.set(id, from(w.title) + (i > 2 ? '.' + (i - 1) : ''));
      all.push({ id, title: tied(w.title, w.who), kind: SHELF[w.sort], text: w.quote, at: new Date(at ?? time(g)).toISOString(), src: g.src, links: [], derived: true, filled: true, who: [...w.who], from: [g.id], state: w.state, ...(at !== undefined ? { day: true as const } : {}), ...(w.clock ? { clock: true as const } : {}), ...(w.loose ? { loose: w.loose } : {}), ...(w.sort === 'proje' && w.state === 'oldu' ? { over: time(g) } : {}) });
    }
  }
  const out = all.filter((r) => !known(r).some((id) => p.deaf?.['plan.' + id])).map((r): Item => {
    const own = known(r).map((id) => had.get(id)).find((x) => x?.named) ?? had.get(r.id), ids = [...new Set(r.who!.map((x) => who(x, r.from)?.id).filter((x): x is string => !!x))]; r.links = ids.length ? ids : [me]; r.from = [...new Set(r.from)];
    return own?.named ? { ...r, named: true, title: own.title, ...(own.moved ? { moved: true as const, at: own.at, day: own.day, clock: own.clock, loose: undefined } : {}) } : r;
  });
  return { ...p, items: [...out, ...rest] };
}
/** What is still to be seen, as it stood before this page: it is asked of the page what became of it. */
export type Open = { ids: string[]; about: string; sort?: Sort; at?: number; clock?: true; /** Somebody else is in it. */ with?: true; who?: string[] };
export function waiting(p: Profile, entry: Item): (Open & { line: string })[] {
  const at = time(entry), before = fill({ ...p, items: p.items.filter((n) => n.id !== entry.id && (n.kind === 'people' || time(n) < at)) }), rows = before.items.filter((n) => n.filled && !n.over && (n.state === 'olacak' || n.kind === 'decisions') && (!n.day || (time(n) > at - 45 * DAY && time(n) < at + 90 * DAY))).sort((a, b) => Math.abs(time(a) - at) - Math.abs(time(b) - at)).slice(0, 24);
  const on = (n: Item) => (n.day ? new Date(n.at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }) + (n.clock ? new Date(n.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }).replace(/^/, ' ') : '') : n.loose ?? ''), out = rows.map((n): Open & { line: string; quote: string } => ({ ids: [n.id], about: n.title, sort: SORT[n.kind], ...(n.day ? { at: time(n), ...(n.clock ? { clock: true as const } : {}) } : {}), ...(shared(n) ? { with: true as const } : {}), ...(n.who?.length ? { who: n.who } : {}), line: [SORT[n.kind], n.title, on(n), n.who?.join(', '), /* The title is in another language than what they say of it; their own words are what it is known by (C186). */ inEnglish(n.text) ? '“' + n.text.replace(/[|\s]+/g, ' ').slice(0, 200) + '”' : ''].filter(Boolean).join(' | '), quote: clean(n.text) }));
  // A word they gave is closed in an envelope too. It is the same thing said once, or a thing of its own.
  for (const g of before.items) for (const s of g.seals ?? []) { if (s.told !== undefined || s.at >= at || s.due < at - 45 * DAY || before.items.some((n) => n.news?.some((x) => x.of.includes(s.id) && x.state !== 'ertelendi'))) continue; const q = clean(s.text), hit = out.find((r) => r.quote.includes(q) || q.includes(r.quote)); if (hit) hit.ids.push(s.id); else if (out.length < 30) out.push({ ids: [s.id], about: s.text, line: 'soz | ' + s.text + ' | ' + saidOn(s.due), quote: q }); }
  return out.map(({ quote: _, ...o }) => o);
}
/** The last words that are an hour or a day of the week, and what stands before them. */
function ending(s: string): { before: string; hour?: [number, number]; day?: string } | undefined {
  const w = s.trim().split(/\s+/), last = WEEKDAY.exec(inTurkish(' ' + clean(w.at(-1) ?? '') + ' ')); if (last) return { before: w.slice(0, -1).join(' '), day: w.at(-1) };
  let out: { before: string; hour: [number, number] } | undefined; for (let k = 1; k <= Math.min(4, w.length); k++) { const x = w.slice(-k).join(' '), c = when('saat ' + x, 0) ?? when('at ' + x, 0); if (!c?.clock) continue; const d = new Date(c.at), h: [number, number] = [d.getHours(), d.getMinutes()]; if (!out || out.hour[0] !== h[0] || out.hour[1] !== h[1]) out = { before: w.slice(0, -k).join(' '), hour: h }; }
  return out;
}
/** "On değil on bir buçukta", "half eleven, not ten": this, and not that. What was, what is, and the words before them. */
function turned(said_: string): { was: NonNullable<ReturnType<typeof ending>>; is: string; before: string } | undefined {
  // "Salıymış", "on birdeymiş": heard of, and not over.
  const raw = said_.replace(/(?<=\p{L}{3})(?:y?m[ıiuü]ş|yd[ıiuü])(?=[.,;!…]*(?:\s|$))/giu, (x, i: number, all: string) => (/(?:pazar|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|[dt][ae]|buçuk)$/iu.test(all.slice(0, i)) ? '' : x));
  const m = /^(.*?\S)\s+değil(?:di|miş)?[,;]?\s+(?:de |artık |galiba )?(\S.*)$/iu.exec(raw), n = m ? null : /^(.*?)(?<![\p{L}])(?:not|instead of) (?:at |on )?(\S+(?: \S+){0,2}?)[,;]? (?:but|it[’']?s|it is) (?:now )?(?:at |on )?(\S.*)$/iu.exec(raw), o = m || n ? null : /^(.*?)[,;]? (?:not|instead of) (?:at |on )?(\S+(?: \S+){0,2}?)[.!]*$/iu.exec(raw);
  const was = m ? ending(m[1]) : n ? ending(n[2]) : o ? ending(o[2]) : undefined; if (!was) return undefined;
  const is = (m ? m[2] : n ? n[3] : ending(o![1]) ? o![1] : '').split(/\s+/), said = m || n ? is.slice(0, 5).join(' ') : is.slice(-4).join(' ');
  return said ? { was, is: said, before: m ? was.before : n ? n[1] : ending(o![1])!.before } : undefined;
}
/**
 * "Cumadaki görüşme on değil on bir buçukta olmuş, mesaj attı." The verb is a past one and the Friday is still to come. A reader that goes by the verb put a second meeting on
 * the Friday gone by, and the first stood on at an hour that was not so any more (C190). So a sentence that says "this and not that" of something written down is counted
 * by rule: it is held against what is still ahead, by its day, its people, its hour and its name, and moves the one it is about, or nothing at all.
 */
export function moved(text: string, at: number, open: Open[]): News[] {
  const out: News[] = [];
  for (const raw of text.split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter(Boolean)) {
    const t = turned(raw); if (!t) continue; const said = clean(raw), on = when(t.before, at), own = WEEKDAY.test(inTurkish(' ' + clean(t.is) + ' '));
    const fits = open.flatMap((o) => { if (o.at === undefined || midnight(o.at) < midnight(at) || !['gorusme', 'takvim'].includes(o.sort ?? '')) return []; const d = new Date(o.at); if (on?.day && !on.clock && !sameDay(on.at, o.at)) return [];
      const score = (on?.day && !on.clock ? 2 : 0) + (t.was.day && sameDay(when(t.was.day, at)?.at ?? 0, o.at) ? 2 : 0) + (t.was.hour && o.clock && d.getHours() === t.was.hour[0] && d.getMinutes() === t.was.hour[1] ? 2 : 0) + (o.who?.some((w) => said.includes(clean(w).split(' ')[0])) ? 2 : 0) + (bag(o.about, o.who).some((w) => said.includes(w.slice(0, 5))) ? 1 : 0), /* The same hour alone is no sign: a bus comes at ten as well. */ alone = !(on?.day && !on.clock) && !t.was.day && !o.who?.some((w) => said.includes(clean(w).split(' ')[0])) && !bag(o.about, o.who).some((w) => said.includes(w.slice(0, 5))); return score >= 2 && !alone ? [{ o, score }] : []; }).sort((a, b) => b.score - a.score);
    if (!fits.length || fits[1]?.score === fits[0].score) continue; const { o } = fits[0], day = own ? when(t.is, at) : undefined, base = day?.day ? day.at : o.at!, hour = t.was.hour ? when('bugün ' + t.is, midnight(base) + 6e4) ?? when('at ' + t.is, midnight(base) + 6e4) : undefined; if (t.was.hour ? !hour?.clock : !day?.day) continue;
    const to = new Date(base); if (t.was.hour) { const h = new Date(hour!.at); to.setHours(h.getHours(), h.getMinutes(), 0, 0); } else if (day!.clock) to.setTime(day!.at); else if (o.clock) { const h = new Date(o.at!); to.setHours(h.getHours(), h.getMinutes(), 0, 0); }
    if (+to !== o.at) out.push({ of: o.ids, about: o.about, state: 'ertelendi', quote: raw.slice(0, 460), at: +to, ...(o.clock || t.was.hour || day?.clock ? { clock: true as const } : {}) });
  }
  return out;
}
/** What the reader made of such a sentence goes: the second meeting, and what else it said of the one that moved. */
export function settle(f: { plans: Plan[]; news: News[] }, by: News[]): { plans: Plan[]; news: News[] } {
  const about = (q: string, m: News) => { const a = clean(q), b = clean(m.quote); return a.includes(b) || b.includes(a); };
  return by.length ? { plans: f.plans.filter((p) => !(['gorusme', 'takvim'].includes(p.sort) && by.some((m) => about(p.quote, m) && (p.state === 'oldu' || p.at === undefined || sameDay(p.at, m.at!) || near(bag(p.title, p.who), bag(m.about, p.who)) >= 0.5)))), news: [...f.news.filter((n) => !by.some((m) => m.of.some((x) => n.of.includes(x)))), ...by] } : f;
}
export const saidOn = (t: number) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });

/** What the reader found, with its days counted from the day of the page. */
export type Found = { plans: { sort: Sort; title: string; quote: string; when: string; who: string[]; state: 'olacak' | 'oldu' }[]; news: { of: number; state: News['state']; quote: string; when: string; how?: 0 | 1 | 2 }[] };
export function dated(f: Found, at: number, open: Open[]): { plans: Plan[]; news: News[] } {
  const on = (said: string, back: boolean, quote: string) => { const w = said ? whenIn(said, quote, at, back, f.plans.filter((p) => p.quote === quote && p.when).length < 2) : undefined; return !w ? (said ? { loose: said } : {}) : w.day ? { at: w.at, ...(w.clock ? { clock: true as const } : {}) } : { loose: said }; };
  // Without anybody in it, or with a doctor or an examiner in it, it is a day and not a meeting.
  const plans = f.plans.map(({ when: said, ...p }): Plan => { const sort = p.sort === 'gorusme' && (!p.who.length || CLINIC.test(clean(p.title))) ? 'takvim' : p.sort, back = p.state === 'oldu', t: { at?: number; clock?: true; loose?: string } = on(said, back, p.quote), day = p.sort === 'gorusme' && back && t.at === undefined ? { at: midnight(at) + DAY / 2 } : t; return { ...p, sort, ...(sort === 'karar' || (sort === 'hedef' && day.at !== undefined && day.at - at < 7 * DAY) ? {} : day) }; });
  // Nobody comes back before they went: "Saturday we go, Wednesday we are back" is the Wednesday after it, and "in the evening" is that day's (C177).
  f.plans.forEach((q, i) => { const p = plans[i], leg = q.when && p.sort === 'takvim' ? legOf(p.title, p.who, [], p.quote) : undefined; if (!leg?.back) return; /* Set out for a place, or for somebody's house. */ const go = plans.find((o, j) => j !== i && o.quote === p.quote && o.at !== undefined && (o.sort === 'gorusme' || o.sort === 'takvim') && !legOf(o.title, o.who, [], o.quote)?.back)?.at; if (go === undefined) return;
    if (p.at === undefined && /\b(sabah|ogle\w*|ikindi|aksam\w*|gece|evening|night|afternoon)\b/.test(clean(q.when))) { p.at = midnight(go) + DAY / 2; delete p.loose; } else if (p.at !== undefined && WEEKDAY.test(clean(q.when)) && !/\d/.test(q.when)) { let t: number = p.at; while (midnight(t) < midnight(go)) { const d: Date = new Date(t); t = d.setDate(d.getDate() + 7); } p.at = t; } });
  const news = f.news.flatMap(({ of, when: said, ...n }): News[] => {
    const o = open[of]; if (!o || (n.state === 'oldu' && apart(o, at) && !together(n.quote))) return []; const t: { at?: number; clock?: true; loose?: string } = n.state === 'ertelendi' ? on(said, false, n.quote) : {}, row = { ...n, of: o.ids, about: o.about, ...(t.at !== undefined ? { at: t.at, ...(t.clock ? { clock: true as const } : {}) } : {}) };
    // It stands on that day already: nothing was put off.
    if (n.state === 'ertelendi' && t.at !== undefined && o.at !== undefined && sameDay(t.at, o.at) && (!t.clock || !o.clock || t.at === o.at)) return [];
    // "I could not go, they gave me the third": the same thing on another day, and not two things.
    const again = n.state === 'oldu' ? -1 : plans.findIndex((p) => p.state === 'olacak' && p.at !== undefined && ['gorusme', 'takvim'].includes(p.sort) && near(bag(p.title, p.who), bag(o.about, p.who)) >= (n.state === 'ertelendi' && t.at === undefined ? 0.5 : 0.6)); if (again < 0) return [row];
    const [p] = plans.splice(again, 1); return [{ ...row, state: 'ertelendi', at: p.at, ...(p.clock ? { clock: true as const } : {}) }];
  });
  return { plans, news };
}

const EVENT = /\b(sinav|vize|final|randevu|doktor|disci|ucus|ucag|ucak|teslim|konser|dugun|nikah|toplanti|mulakat|sunum|mac|tahlil|ameliyat|tasin|kargo|mezuniyet|kurs|ders|seminer|konferans|yarisma|bilet|tatil|gosteri|tiyatro|odeme|fatura|kira)\w*/, MEET = /\b(bulus|gorus|gorec|ziyaret|yemege|yemek|kahve|toplanti|cagirdi|gidecegiz|gidiyoruz|konusacag|arayacag|oturacag)\w*/, MET = /\b(bulustu[km]|gorustu[km]|oturduk|kahve ictik|yemek yedik|konustuk)\b/, AHEAD = /\w(acag|eceg)\w*|\b(var|gerek|lazim|olacak)\b|\w+(iyor|uyor)\w*/, MAYBE = /\b(belki|keske|bir ara|acaba|iptal|olsa|olursa)\b/;
/** Words for the time, which are on the calendar already and not in the name of the thing. */
const CLOCK = /^(yarin\w*|bugun\w*|obur|haftaya|hafta|gun|gunu|sonu\w*|saat|sabah\w*|aksam\w*|ogle\w*|gece|sonra|onumuzdeki|gelecek|ayin|bucuk\w*|ceyrek|(pazar|pazartesi|sali|carsamba|persembe|cuma|cumartesi)(ye|ya|yi|si|leri)?|(\d{1,2}|on|yirmi|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz)([td][ae])|\d+ \d+\w*|var|lazim|gerek|gibi)$/;
/** By rule and at once, so that the day is on the calendar before the page has been read, and where there is no other reader. */
export function ruled(entry: Pick<Item, 'text' | 'at' | 'story'>, known: string[]): Plan[] {
  const at = time(entry), out: Plan[] = [], all = bits(entry.text).flatMap(breathe), cap = (s: string) => s[0].toLocaleUpperCase(locale()) + s.slice(1), short = (s: string) => { const x = s.replace(/^(ama|sonra|bir de|ya|yani|işte|neyse|bu arada)\s+/i, '').replace(/[.,!…\s]+$/, ''); return cap(x.length > 64 ? x.slice(0, 63).replace(/\s\S*$/, '') + '…' : x); };
  for (const b of all) {
    if (/\?\s*$/.test(b.raw) || MAYBE.test(b.t) || turned(b.raw)) continue; const heard = names(b.raw, known).people, others = heard.filter((x) => !heard.some((y) => y !== x && clean(x).startsWith(clean(y).split(' ')[0]) && /^(y?l[ae]|n?[iu]n|y?[aeiu]|[dt][ae]n?)$/.test(clean(x).slice(clean(y).split(' ')[0].length)))), bare = b.raw.split(/\s+/).filter((w) => !CLOCK.test(clean(w))).join(' '), first = /\w(yorum|yoruz|acagim|ecegim|acagiz|ecegiz|im|imiz|um|umuz|dik|duk|tik|tuk|dim|dum|tim|tum)\b/.test(b.t) || /\b(var|lazim|gerek)\b/.test(b.t);
    if (/\bkarar(imi)? (verdi[mk]|aldi[mk])\b/.test(b.t) && b.t.split(' ').length > 2) { out.push({ sort: 'karar', title: short(b.raw), quote: b.raw, who: [], state: 'oldu' }); continue; }
    if (MET.test(b.t) && others.length) { const w = when(b.raw, at, true); out.push({ sort: 'gorusme', title: either('Meeting with ' + others.join(', '), others.join(', ') + ' ile görüşme'), quote: b.raw, at: w?.day ? w.at : midnight(at) + DAY / 2, ...(w?.clock ? { clock: true as const } : {}), who: others, state: 'oldu' }); continue; }
    const w = AHEAD.test(b.t) && first ? when(b.raw, at) : undefined; if (!w?.day || w.at < midnight(at)) continue; const meet = others.length > 0 && MEET.test(b.t), event = EVENT.test(b.t);
    if (meet || event || promises(b.raw, at).length) out.push({ sort: meet ? 'gorusme' : 'takvim', title: meet && !event ? either('Meeting with ' + others.join(', '), others.join(', ') + ' ile görüşme') : short(clean(bare) ? bare : b.raw), quote: b.raw, at: w.at, ...(w.clock ? { clock: true as const } : {}), who: others, state: 'olacak' });
  }
  const aims = entry.story ? past(entry.text, new Date(at).getFullYear()).aims.map((a) => ({ text: a.text, quote: a.quote })) : all.filter((b) => /\b(hedefim|amacim|hayalim)\b/.test(b.t)).map((b) => ({ text: b.raw, quote: b.raw }));
  for (const a of aims) if (!out.some((o) => o.quote === a.quote)) out.push({ sort: 'hedef', title: short(a.text), quote: a.quote, who: [], state: 'olacak' });
  return out.slice(0, 40);
}
const WEEKDAY = /\b(pazar|sali|carsamba|persembe|cuma|(mon|tues|wednes|thurs|fri|satur|sun)day)/;
/** How a record's time is said. */
export const timed = (n: Item, now: number) => (n.filled && !n.day ? n.loose ?? '' : saidDay(nextOf(n, now), now, n.filled ? !!n.clock : !n.whole && new Date(n.at).getHours() + new Date(n.at).getMinutes() > 0));
/** The days ahead, in order, from what was told and from the calendars connected. */
export const ahead = (p: Profile, now: number, days = 400) => p.items.filter((n) => (n.kind === 'events' || n.kind === 'meetings') && (n.filled ? n.day && n.state === 'olacak' : n.state !== 'olmadi') && nextOf(n, now) >= (n.clock || (!n.filled && !n.whole) ? now - 36e5 : midnight(now)) && nextOf(n, now) < now + days * DAY).sort((a, b) => nextOf(a, now) - nextOf(b, now));
/**
 * Its day has come and gone, and nothing was heard of it (C190): asked of by itself, the latest first, and answered with a press or in their own words. For a week, and then it is let be.
 */
export const HEARD = 'oldumu.';
export function unheard(p: Profile, now: number): { id: string; item: string; text: string; why: string; pick: [string, string][] } | undefined {
  const end = (n: Item) => (n.clock ? time(n) + (n.long ?? 60) * 6e4 : midnight(time(n)) + 18 * 36e5), n = p.items.filter((x) => x.filled && x.day && x.state === 'olacak' && (x.kind === 'events' || x.kind === 'meetings') && end(x) < now && end(x) > now - 7 * DAY && !p.deaf?.['soru.' + HEARD + x.id]).sort((a, b) => end(b) - end(a))[0];
  return n && { id: HEARD + n.id, item: n.id, text: either(`“${n.title}”: did it happen?`, `“${n.title}” oldu mu?`), why: saidDay(time(n), now, !!n.clock), pick: [['1', either('It did', 'Oldu')], ['0', either('It did not', 'Olmadı')]] };
}
/** The press, as a page of theirs: what became of it is read from there like from any other. */
export const heardOf = (p: Profile, id: string, did: boolean): { text: string; news: News[] } | undefined => { const n = p.items.find((x) => HEARD + x.id === id); if (!n) return undefined; const text = either(`${n.title}: ${did ? 'it happened' : 'it did not happen'}.`, `${n.title}: ${did ? 'oldu' : 'olmadı'}.`); return { text, news: [{ of: [n.id], about: n.title, state: did ? 'oldu' : 'olmadi', quote: text }] }; };
/** One record put right by hand, or taken off. */
/** What a shelf has still to come, and what of it has no day yet: the page and the number beside its name in the list are the same (C175). */
export const standing = (p: Profile, kind: Kind, now: number): { mine: Item[]; next: Item[]; loose: Item[] } => { const dated = kind === 'events' || kind === 'meetings', mine = p.items.filter((x) => (kind === 'events' ? x.kind === 'events' || x.kind === 'meetings' : shelfOf(x) === kind)); return { mine, next: dated ? ahead(p, now).filter((x) => mine.includes(x)) : mine.filter((x) => !x.over), loose: dated ? mine.filter((x) => x.filled && !x.day && x.state === 'olacak') : [] }; };
/** Told as still to come, and called off in the calendar they brought: which of the two is right only they can say, and it is asked once (C181). */
export const CROSSED = 'takvim.';
export function crossed(p: Profile, now: number): { id: string; text: string; why: string; pick: [string, string][] } | undefined {
  const off = p.items.filter((x) => x.src === 'Takvim' && !x.filled && x.state === 'olmadi'); if (!off.length) return undefined;
  for (const n of ahead(p, now)) { const x = n.filled && n.day ? off.find((o) => sameDay(time(o), time(n)) && near(bag(o.title), bag(n.title)) >= 0.5) : undefined; if (x) return { id: CROSSED + n.id, text: either(`“${n.title}” shows as cancelled in your calendar. Was it cancelled?`, `“${n.title}” takviminde iptal görünüyor. İptal mi oldu?`), why: either('You had said it would happen.', 'Sen olacağını söylemiştin.'), pick: [['1', either('It was cancelled', 'İptal oldu')], ['0', either('No, it is on', 'Hayır, olacak')]] }; }
  return undefined;
}
/** Answered: whichever of the two was wrong goes. */
export function uncrossed(p: Profile, id: string, off: boolean): Profile {
  const n = p.items.find((x) => CROSSED + x.id === id); if (!n) return p; if (off) return strike(p, n.id);
  return { ...p, items: p.items.filter((o) => !(o.src === 'Takvim' && !o.filled && o.state === 'olmadi' && sameDay(time(o), time(n)) && near(bag(o.title), bag(n.title)) >= 0.5)) };
}
export const mend = (p: Profile, id: string, to: { title?: string; at?: number }): Profile => ({ ...p, items: p.items.map((n) => (n.id === id ? { ...n, named: true, ...(to.title?.trim() ? { title: to.title.trim().slice(0, 120) } : {}), ...(to.at ? { at: new Date(to.at).toISOString(), moved: true, day: true, clock: true } : {}) } : n)) });
export const strike = (p: Profile, id: string): Profile => ({ ...p, deaf: { ...p.deaf, ['plan.' + id]: Date.now() }, items: p.items.filter((n) => n.id !== id) });
