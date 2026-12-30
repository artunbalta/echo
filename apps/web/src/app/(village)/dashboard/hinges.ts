/**
 * What the coming months of somebody turn on (C174): what they told that has no end yet, each with the words it stands on. Their worlds
 * are made of this and of nothing else. This file is what a desk keeps of it, what is sent to be read, and what is let go of when a page
 * is taken out. The reading itself is on the server (`api/dashboard/hinges.ts`), the worlds are in `worlds.ts`.
 */
import { calendarLines } from './almanac';
import { clean } from './hear';
import { written, type Item, type Profile } from './memory';
import { nearby } from './nearby';
import type { Sort } from './states';
import { STOP } from './stops';
import { either } from './tongue';

export const SPOTS = ['ev', 'is', 'yeni', 'kampus', 'dukkan', 'kafe', 'iskele', 'sahne'] as const, PLACES = ['kampus', 'is', 'dukkan', 'ev'] as const;
/** Where in the village something is seen. */
export type Spot = (typeof SPOTS)[number];
/** Where their days go. */
export type Place = (typeof PLACES)[number];
/** One of the two ways: its name, how it is told once it has happened, where one walks for it, and what of their days it changes. */
export type Side = { name: string; then: string; at: Spot; days?: Place; city?: string; from?: string };
export type Which = 0 | 1;
export type Hinge = {
  id: string;
  ask: string;
  /** The same, asked once its day has passed: "did they offer you the job?" (C175). */
  past?: string;
  /** When it is asked after, where that is not the end of its day: it was asked once and not known yet, or its day had passed before it was read again. */
  due?: number;
  /** Whose it is to decide: theirs, somebody else's, or nobody's. */
  by: 'ben' | 'baska' | 'kismet';
  /** 2027-01-15, or 2027-06 where only the month is known. */
  when: string;
  /** Comes up only where another one went this way. */
  if?: [string, Which];
  a: Side;
  b: Side;
  /** How likely the first way is, out of one. */
  p: number;
  /** The same, once another one went this way. */
  shifts: { id: string; side: Which; p: number }[];
  with: string[];
  why: string;
  /** The one thing worth doing before it. */
  first: string;
  /** How much of their life turns on it: 3 its direction, 2 this year of it, 1 something small. */
  size?: 1 | 2 | 3;
  /** How much of a risk the first way is, and how much of it is work before people: between -1 and 1. Only for what they decide themselves. */
  bold: number;
  work: number;
  /** What kind of thing it is, which way of it is the one where it happens, and how many hours a week that would take of them (C181). */
  sort?: Sort;
  does?: Which;
  hours?: number;
  /** How often such a thing comes to pass for people who say it, where that was counted: half of `p` is of it, as the chance of the first way. */
  base?: number;
  /** Something open in the life of somebody close to them, and whose it is: what comes of it is theirs and moves nobody else. */
  whose?: string;
  /** The words it stands on, and the page they are on. */
  on: { page: string; quote: string }[];
};
/** Somebody close to them, as far as it was told: how they are to them, what they do, whether they live elsewhere already. */
export const TIES = ['es', 'arkadas', 'aile', 'ortak', 'hoca', 'ev', 'is'] as const;
export type Close = { name: string; tie: (typeof TIES)[number]; does?: 'is' | 'okul'; far?: boolean; age?: number };
/** Their life as it is today. */
export type Ground = { days: Place; city: string; /** Whoever they share a home with as a couple. */ mate?: string; pair: boolean; kids: number; young?: string[]; near: string[];
  /** What changes how often things happen to somebody (C180), where it was said: nothing here is asked for. */ age?: number; woman?: boolean; works?: boolean; own?: boolean; studies?: boolean; love?: 'var' | 'yok' | ''; married?: boolean; land?: string; /** In a country that is not theirs. */ abroad?: boolean; /** Most of their work is done at a screen. */ screen?: boolean;
  /** How they said they are, against others: low, neither, well; and for money the same (C181). */ mood?: -1 | 0 | 1; money?: -1 | 0 | 1; /** Hours a night, hours of work or study a week, minutes there. */ sleep?: number; hours?: number; road?: number; /** Those close to them. */ close?: Close[]; /** What happened to them lately, by kind of `rates.ts`, and the month it was. */ since?: Record<string, string> };
/** One sentence of a month: what happens, who is beside them, and where in the village it is seen. */
export type Line = { text: string; with: string[]; at: Spot };
/** Once a hinge has gone one way: that day, what it is like afterwards, and how it sits with them, 1 to 5. */
export type Way = { day: Line; after: Line; mood: number };
export type Life = { /** By month, 2027-01: what happens whichever way things go. */ months: Record<string, Line>; /** By hinge and side: kade=0. */ ways: Record<string, Way>; /** How old whoever is in it is, and whether a woman: only for drawing them. */ folk?: Record<string, { age?: number; woman?: boolean }> };
/** Somebody they meet: that hour, where it stays at that, and where it does not. */
export type Met = { day: Line; gone: string; stayed: string };
/**
 * What days of theirs are made of (C180): ordinary ones, and how what nobody told of would go with them. It says how a thing goes, never
 * that it happens or how often. `of` is a mark of the life it was written for.
 */
export type Kit = { at: number; of: string; /** `on`: the day it belongs to, where it belongs to one. */ days: (Line & { on?: string })[]; may: Record<string, { day: Line; after: Line }[]>; met: Met[]; outs: Line[]; /** The same for those close to them, by name and what they do (`people.ts`). */ folk?: Record<string, { day: Line; after: Line }> };
/** One that has ended: which way it went, and how likely that had been held beforehand. */
export type Shut = { id: string; ask: string; name: string; was: Which; p: number; at: number; by: Hinge['by']; /** What the reader alone had held of the first way, and what kind of choice it was: for the leaning. */ q: number; bold: number; work: number };
export type Held = { at: number; /** A mark of everything it was read from. */ of: string; pages: string[]; ground: Ground; list: Hinge[]; life?: Life; /** When the months were written. */ lived?: number; kit?: Kit; shut: Shut[] };
/** What the server hands back for the first reading: the same, standing on numbered sentences. */
export type Found = { ground: Ground; list: (Omit<Hinge, 'on'> & { said: number[] })[]; shut: { id: string; was: Which }[]; /** What it would have to know to live these months well, and which of what stood asked is answered by now (C175). */ asks?: { text: string; why: string; said: number }[]; answered?: number[] };

// ── what is sent ──────────────────────────────────────────────────────────────────────
export const MONTHS = 11, MOST = 62_000, STORY = 36_000;
/** The model on one's own computer holds a third of it in its head at once. */
export const NEAR = { most: 22_000, story: 12_000 };
/** This month and the ten after it. */
export const monthsFrom = (now: number, n = MONTHS): string[] => { const d = new Date(now); return Array.from({ length: n }, (_, i) => { const m = new Date(d.getFullYear(), d.getMonth() + i, 15); return m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0'); }); };
/** Their own words: the past they told and the diary, and what they brought from elsewhere. What waits to be read is not among them yet. */
const own = (n: Item) => !n.derived && !n.filled && !n.waits && !!n.text.trim() && (!!n.story || n.kind === 'journal' || n.kind === 'meetings');
/** What another calendar gave stands in lines of its own (`almanac.ts`). */
const ruled = (n: Item) => n.src === 'Takvim' && !!n.external && !n.filled;
const brought = (n: Item) => !ruled(n) && !n.derived && !n.filled && !n.waits && !n.story && ['career', 'education', 'events', 'goals', 'decisions', 'notes'].includes(n.kind);
/** A sentence is a line; what a listener wrote down without a single stop is cut where it is too long to point at. */
export function sentences(text: string): string[] {
  return text.split(STOP).map((s) => s.trim()).filter(Boolean).flatMap((s) => { if (s.length <= 320) return [s]; const out: string[] = []; let line = ''; for (const w of s.split(/\s+/)) { if (line.length + w.length > 220) { out.push(line); line = ''; } line += (line ? ' ' : '') + w; } return line ? [...out, line] : out; });
}
/** A short mark of a long text: the same words give the same one. */
export function mark(s: string): string { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
export type Told = { /** All of it, a number before each sentence. */ text: string; at: { page: string; quote: string }[]; of: string; pages: string[] };
/** Everything they told, the past first and then the newest pages that fit, in the order they were written. Null where they told nothing. */
export function toldOf(p: Profile, room: { most: number; story: number } = nearby() ? NEAR : { most: MOST, story: STORY }, /** Whether the calendar they brought is read with it. */ book = true): Told | null {
  const say = (s: string) => written(s, p.fixes), day = (at: string) => new Date(at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }), story = p.items.find((n) => n.story && own(n)), pages = p.items.filter((n) => own(n) && !n.story).sort((a, b) => b.at.localeCompare(a.at));
  if (!story && !pages.length) return null;
  // Of a very long past its beginning and its end are read: who they are, and where they are now.
  const long = story ? say(story.text) : '', past = long.length > room.story ? long.slice(0, room.story * 0.6) + '\n' + long.slice(-room.story * 0.4) : long; let left = room.most - past.length; const fit: Item[] = []; for (const n of pages) { if (n.text.length > left) break; left -= n.text.length; fit.push(n); }
  const cards = p.items.filter(brought).slice(0, 40), at: Told['at'] = [], block = (head: string, page: string, text: string) => '— ' + head + ' —\n' + sentences(text).map((s) => { at.push({ page, quote: s }); return `[${at.length}] ${s}`; }).join('\n');
  const text = [...(past ? [block('Geçmişi', story!.id, past)] : []), ...cards.map((n) => block('Kaydı, ' + day(n.at), n.id, n.title + (n.text ? ': ' + n.text.slice(0, 300) : ''))), ...fit.reverse().map((n) => block(day(n.at) + (n.kind === 'meetings' ? ', görüşme' + (n.me ? ' özeti, içindeki ' + n.me + ' kendisi' : '') : ', günlük'), n.id, say(n.text)))].join('\n');
  // Which of its days are near changes every morning; what is in it only when it is brought again.
  const book_ = book ? p.items.filter(ruled) : [], days = book_.length ? calendarLines(p, Date.now()) : [], line = days.map((d) => { at.push({ page: d.id, quote: d.line }); return `[${at.length}] ${d.line}`; });
  return { text: line.length ? [text, '— Takvimi: planlananlar, olup olmadıklarını söylemedi —', ...line].join('\n') : text, at, of: mark(text + book_.map((n) => n.id + n.title + (n.state ?? '')).sort().join()), pages: [...(story ? [story.id] : []), ...cards.map((n) => n.id), ...fit.map((n) => n.id)] };
}
export const REMOVED = 'uc.', LIVES_FOR = 14 * 864e5;
/** Whether they said this one is not so. */
export const gone = (p: Profile, id: string) => !!p.deaf?.[REMOVED + id];
/** What is open in the months ahead. Where this is empty there is no world either: a year is not made up around somebody who said nothing of it. */
export const ahead = (p: Profile, now: number): Hinge[] => { const to = monthsFrom(now).at(-1)!; return (p.hinges?.list ?? []).filter((x) => !gone(p, x.id) && x.when.slice(0, 7) <= to); };
/** What was open the last time, a line each, for the reader: what is still open keeps its name, and what they took out is not found again. */
export function before(p: Profile): string[] {
  const taken = Object.keys(p.deaf ?? {}).filter((k) => k.startsWith(REMOVED)).map((k) => k.slice(REMOVED.length)), list = p.hinges?.list ?? [];
  return [...list.filter((h) => !taken.includes(h.id)).map((h) => `${h.id} | ${h.ask} | ${h.when} | a: ${h.a.name} | b: ${h.b.name}`), ...taken.slice(-12).map((id) => `${id} | bunu kendisi kaldırdı, yeniden yazma`), ...(p.hinges?.shut ?? []).filter((s) => !list.some((h) => h.id === s.id)).slice(-8).map((s) => `${s.id} | ${s.ask} | belli oldu: ${s.name}, yeniden yazma`)];
}
/** The open ends as the reader of the months is given them. */
export const lines = (list: Hinge[]) => list.map((h) => `${h.id} | ${h.ask} | ${h.when} | a: ${h.a.name} | b: ${h.b.name}${h.with.length ? ' | ' + h.with.join(', ') : ''}`);

// ── what is due ───────────────────────────────────────────────────────────────────────
/** Whether what is open has to be looked for again: something was told or taken back since, or the month has turned. */
export const stale = (p: Profile, told: Told, now: number) => !p.hinges || p.hinges.of !== told.of || monthsFrom(p.hinges.at, 1)[0] !== monthsFrom(now, 1)[0];
/** Whether the ways have to be lived again: one of them is not there, or much has been told since. */
export function unlived(p: Profile, now: number): boolean {
  const h = p.hinges, open = ahead(p, now); if (!h || !open.length) return false; if (!h.life) return true; const ways = open.every((x) => h.life!.ways[x.id + '=0'] && h.life!.ways[x.id + '=1']);
  return !ways || (h.at > (h.lived ?? 0) && now - (h.lived ?? 0) > LIVES_FOR);
}
/** What their days are made of is written anew about once a month, and sooner where they live otherwise than they did. */
export const lifeMark = (g: Ground) => mark([g.days, g.city, g.works, g.own, g.studies, g.love, g.pair, g.kids].join());
export function unkitted(p: Profile, now: number): boolean {
  const h = p.hinges; if (!h?.life || !ahead(p, now).length) return false; const k = h.kit; return !k || now - k.at > 30 * 864e5 || (k.of !== lifeMark(h.ground) && now - k.at > 3 * 864e5);
}
/** The same open end told the other way round keeps the sides it had: what they played and what was written of each way hangs on them. */
function upright<T extends Pick<Hinge, 'id' | 'a' | 'b' | 'p' | 'shifts' | 'bold' | 'work' | 'if'>>(list: T[], old: Hinge[]): T[] {
  const like = (x: string, y: string) => mark(x.toLocaleLowerCase('tr-TR')) === mark(y.toLocaleLowerCase('tr-TR')), round = new Set(list.filter((h) => { const o = old.find((x) => x.id === h.id); return o && !like(h.a.name, o.a.name) && !like(h.b.name, o.b.name) && (like(h.a.name, o.b.name) || like(h.b.name, o.a.name)); }).map((h) => h.id)); if (!round.size) return list;
  const other = (id: string, s: Which): Which => (round.has(id) ? (s ? 0 : 1) : s);
  return list.map((h) => { const x = { ...h, shifts: h.shifts.map((s) => ({ ...s, side: other(s.id, s.side) })), ...(h.if ? { if: [h.if[0], other(h.if[0], h.if[1])] as [string, Which] } : {}) }; return round.has(h.id) ? { ...x, a: h.b, b: h.a, p: 1 - h.p, bold: -h.bold, work: -h.work, shifts: x.shifts.map((s) => ({ ...s, p: 1 - s.p })) } : x; });
}
/** The first reading, put on the desk. `held` is how likely each side of what was open had been, for what has ended now. */
export function settle(p: Profile, found: Found, told: Told, now: number, held: (id: string, side: Which) => number): Held {
  const old = p.hinges, ended = found.shut.flatMap((s): Shut[] => { const h = old?.list.find((x) => x.id === s.id); return h && !old!.shut.some((x) => x.id === s.id) ? [{ id: h.id, ask: h.ask, name: (s.was ? h.b : h.a).name, was: s.was, p: held(h.id, s.was), at: now, by: h.by, q: h.p, bold: h.bold, work: h.work }] : []; });
  // One whose day had come and gone before it was read again is still asked after then, and not a month later; unless they said themselves that it is put off.
  const waits = (h: Pick<Hinge, 'id' | 'when'>): number | undefined => { const o = old?.list.find((x) => x.id === h.id), at = o && dueAt(o); return o && at && (o.due !== undefined || at <= now) && h.when.slice(0, 7) <= monthsFrom(Math.max(at, now), 1)[0] ? at : undefined; };
  const list = upright(found.list, old?.list ?? []).map((h) => { const due = waits(h); return due ? { ...h, due } : h; }), same = new Set(list.filter((h) => { const o = old?.list.find((x) => x.id === h.id); return o && o.a.name === h.a.name && o.b.name === h.b.name; }).map((h) => h.id));
  // What was written of a way goes with the way: another question under the same name is lived anew.
  const life = old?.life && { ...old.life, ways: Object.fromEntries(Object.entries(old.life.ways).filter(([k]) => same.has(k.slice(0, -2)))) };
  return { at: now, of: told.of, pages: told.pages, ground: found.ground, list: list.filter((h) => !gone(p, h.id) && ![...(old?.shut ?? []), ...ended].some((s) => s.id === h.id)).map(({ said, ...h }) => ({ ...h, on: said.map((n) => told.at[n - 1]).filter(Boolean).slice(0, 4) })), life, lived: old?.lived, ...(old?.kit ? { kit: old.kit } : {}), shut: [...(old?.shut ?? []), ...ended].slice(-60) };
}

// ── its day has passed ────────────────────────────────────────────────────────────────
/** From when it can be asked how it went: the day after, or the first of the month after. */
export const dueAt = (h: Pick<Hinge, 'when' | 'due'>): number => h.due ?? (h.when.length > 7 ? +new Date(+h.when.slice(0, 4), +h.when.slice(5, 7) - 1, +h.when.slice(8) + 1) : +new Date(+h.when.slice(0, 4), +h.when.slice(5, 7), 1));
export const OWED = 'uc.';
const named = (h: Hinge) => { const d = new Date(dueAt(h)); return `${OWED}${h.id}.${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** A page newer than the reading speaks of it: what it asks may be answered there already, so it is not said aloud until it has been read again (C190). */
export function moot(p: Profile, h: Pick<Hinge, 'ask'> & Partial<Pick<Hinge, 'a' | 'b'>>): boolean {
  const at = p.hinges?.at ?? 0, roots = [...new Set(clean([h.ask, h.a?.name, h.b?.name].join(' ')).split(' ').filter((w: string) => w.length > 3 && !/^(misin|musun|olacak|olur|acaba|hangi|will|would|your|with|that|this|have|does)$/.test(w)).map((w) => w.slice(0, 5)))];
  return p.items.some((n) => n.kind === 'journal' && (Date.parse(n.at) || 0) > at && roots.filter((r) => (' ' + clean(n.text)).includes(' ' + r)).length > 1);
}
/** An open end whose day has come and gone asks by itself which way it went, and is answered with one press; one at a time, the weightiest first (C175). */
export function owed(p: Profile, now: number): { id: string; hinge: string; text: string; why: string; pick: [string, string][] } | undefined {
  const list = p.hinges?.list ?? [], h = list.filter((x) => !gone(p, x.id) && !moot(p, x) && dueAt(x) <= now && !(x.if && list.some((o) => o.id === x.if![0])) && !p.deaf?.['soru.' + named(x)]).sort((a, b) => (b.size ?? 2) - (a.size ?? 2) || dueAt(a) - dueAt(b))[0];
  return h && { id: named(h), hinge: h.id, text: h.past ?? h.ask, why: either('I build the months ahead again from this.', 'Önündeki ayları buna göre yeniden kurarım.'), pick: [['0', h.a.name], ['1', h.b.name], ['-', either('Not known yet', 'Daha belli değil')]] };
}
/** Asked and not known yet: it is asked again in two weeks. */
export const notYet = (p: Profile, id: string, now: number): Profile => (p.hinges ? { ...p, hinges: { ...p.hinges, list: p.hinges.list.map((h) => { const due = now + LIVES_FOR, m = monthsFrom(due, 1)[0]; return h.id === id ? { ...h, due, when: h.when.slice(0, 7) < m ? m : h.when } : h; }) } } : p);
/** They said which way it went: put away as when the reader finds it, and what hung on it follows at once. `held` is how likely that side had been. */
export function ended(p: Profile, id: string, was: Which, now: number, held: number): Profile {
  const s = p.hinges, h = s?.list.find((x) => x.id === id); if (!s || !h) return p; const out = new Set([id]);
  for (let n = 0; n !== out.size; ) { n = out.size; for (const x of s.list) if (x.if && out.has(x.if[0]) && !(x.if[0] === id && x.if[1] === was)) out.add(x.id); }
  const list = s.list.filter((x) => !out.has(x.id)).map(({ if: on, ...x }) => ({ ...x, ...(on && on[0] !== id ? { if: on } : {}), p: x.shifts.find((y) => y.id === id && y.side === was)?.p ?? x.p, shifts: x.shifts.filter((y) => !out.has(y.id)) }));
  return { ...p, hinges: { ...s, list, shut: [...s.shut.filter((x) => x.id !== id), { id, ask: h.ask, name: (was ? h.b : h.a).name, was, p: held, at: now, by: h.by, q: h.p, bold: h.bold, work: h.work }].slice(-60) } };
}
/** A page that was taken out takes what stood on it along: the open ends it alone held, and every month that was lived while it was known. */
export function pruned(p: Profile): Profile {
  const h = p.hinges; if (!h) return p; const here = new Set(p.items.map((n) => n.id)); if (h.pages.every((id) => here.has(id))) return p;
  const pages = h.pages.filter((id) => here.has(id)); if (!pages.length) { const { hinges: _, ...rest } = p; return rest; }
  return { ...p, hinges: { ...h, pages, of: '', life: undefined, lived: undefined, kit: undefined, list: h.list.map((x) => ({ ...x, on: x.on.filter((q) => here.has(q.page)) })).filter((x) => x.on.length) } };
}
/** Two copies of a desk: the later reading of the two, and everything either of them saw end. */
export function later(a: Held | undefined, b: Held | undefined): Held | undefined {
  if (!a || !b) return a ?? b; const [now, old] = a.at >= b.at ? [a, b] : [b, a], shut = [...new Map([...old.shut, ...now.shut].map((s) => [s.id, s])).values()].sort((x, y) => x.at - y.at).slice(-60); return { ...now, shut, ...(!now.life && old.life ? { life: old.life, lived: old.lived } : {}), ...(!now.kit && old.kit ? { kit: old.kit } : {}) };
}
