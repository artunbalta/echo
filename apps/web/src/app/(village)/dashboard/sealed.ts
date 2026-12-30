/**
 * The sealed exam (C181). What the desk holds of somebody's coming months is closed while nobody knows it yet, and opened once it is known.
 * Only that can say whether its chances are any good: how often somebody is right about people it was made for is not how often it is right
 * about this one.
 *
 * Closed are what they told that has no end yet, and what comes to people without being told of (`rates.ts`), each with the chance it was
 * given and with what anybody would have said who had heard nothing of them. The first chance counts and is never changed: a mark of all of
 * it, with thirty-two bytes nobody can guess, is made at that moment and can be made again from what is kept. The rules were written down
 * before the first of them was closed: `research/yasayan/MUHUR.md`.
 *
 * Nobody is asked anything they have told already. What was not told is asked once, once more after a week, and is then not known: silence is
 * never taken for "no".
 */
import { dueAt, gone, type Ground, type Hinge } from './hinges';
import { Lives } from './lived';
import type { Measured } from './measured';
import type { Profile } from './memory';
import { KINDS } from './rates';
import { STRANGER } from './seal';
import { plan, type Plan } from './worlds';
import { either } from './tongue';

/** It came to pass, it did not, nobody can say, it does not hold any more, they would rather not say. */
export type End = 1 | 0 | '?' | 'x' | '-';
export type Note = {
  id: string; /** Something of theirs that is open, or a kind of `rates.ts`. */ sort: 'uc' | 'olay'; of: string; ask: string; /** What counts as yes, and what as no. */ yes: string; no: string; /** Closed then, known by then. */ at: number; to: number;
  /** How likely "yes" is, and how likely it is for somebody nobody has heard anything of. */ p: number; base: number; /** By which rules. */ v: number; salt: string; hash: string; /** The pages its words are from. */ pages: string[];
  /** What they said of it themselves before it was known. Kept beside, never mixed in. */ own?: number; end?: End; on?: number; by?: 'anlattin' | 'bastin' | 'takvim'; /** Not known yet when it was asked. */ again?: number;
};
export type Draft = Omit<Note, 'salt' | 'hash'>;
export const RULES = 2, DAY = 864e5;
/** Nothing that is known by tomorrow, and nothing further away than a season. */
const SOON = 2 * DAY, FAR = 100 * DAY, SEASON = 91;
/** Rarer than this it would take years to be wrong about. */
const RARE = 0.03, ROWS = 14, LIVED = 4000;
/** A week after it was not known it is asked once more; a month after its day it is not known. */
const WEEK = 7 * DAY, LOST = 30 * DAY;
export const MARK = 'muhur.', CARD = 'olay.';
const round = (p: number) => Math.round(Math.min(0.97, Math.max(0.01, p)) * 1000) / 1000, monthOf = (t: number) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

// ── closing ───────────────────────────────────────────────────────────────────────────
/** Somebody nobody has heard anything of but the country: two of three work, one of five is at school, every other one has somebody. */
const ANY: [number, Partial<Ground>][] = ([[0.65, { days: 'is', works: true, studies: false }], [0.2, { days: 'kampus', works: false, studies: true }], [0.15, { days: 'ev', works: false, studies: false }]] as const).flatMap(([w, g]) => (['yok', 'var'] as const).map((love): [number, Partial<Ground>] => [w / 2, { ...g, love }]));
const nobody = (g: Ground, x: Partial<Ground>): Ground => ({ days: 'is', city: g.city, pair: false, kids: 0, near: ['1', '2', '3'], ...(g.land ? { land: g.land } : {}), ...x });
const rough = (h: Hinge) => h.base ?? (h.by === 'ben' && h.does !== undefined ? (h.does ? 1 - STRANGER : STRANGER) : 0.5);
/** What may be closed today: not closed before under any chance, of its own and not hanging on another, and to be known within a season. */
export function drafts(p: Profile, now: number, seen: Measured | null = null): Draft[] {
  const all = p.sealed ?? [], w = plan(p, now, '', seen); if (!w) return []; const out: Draft[] = [], had = new Set(all.filter((n) => n.sort === 'uc').map((n) => n.of)), list = p.hinges?.list ?? [];
  for (const h of w.hinges) {
    const to = dueAt(h); if (had.has(h.id) || h.due !== undefined || to < now + SOON || to > now + FAR || (h.if && list.some((x) => x.id === h.if![0]))) continue;
    out.push({ id: h.id + '.' + Math.floor(now / DAY).toString(36), sort: 'uc', of: h.id, ask: h.past ?? h.ask, yes: h.a.name, no: h.b.name, at: now, to, p: round(h.odds), base: round(rough(h)), v: RULES, pages: [...new Set(h.on.map((q) => q.page))] });
  }
  // One season of what nobody told of at a time: the next is closed once this one is over.
  if (!all.some((n) => n.sort === 'olay' && n.to > now)) out.push(...season(w, now));
  return out;
}
/** What comes to a whole country or a whole town says nothing of how well one of them is known. */
const WORLD = new Set(['durgun', 'kur', 'deprem']);
function season(w: Plan, now: number): Draft[] {
  const L = new Lives(w, now, LIVED), any = ANY.map(([share, x]) => [share, new Lives({ ...w, ground: nobody(w.ground, x), hinges: [], order: [], life: undefined, kit: undefined }, now, LIVED / 5)] as const), month = monthOf(now), to = new Date(now); to.setHours(12, 0, 0, 0); to.setDate(to.getDate() + SEASON);
  // What an open end of theirs is about already has its own envelope, and what came this month could not be told from what comes later in it.
  return L.kinds.filter((k) => !WORLD.has(k.id) && w.ground.since?.[k.id] !== month).map((k) => ({ k, p: L.share(k.id, 13), base: any.reduce((s, [share, l]) => s + share * l.share(k.id, 13), 0) })).filter((x) => x.p >= RARE).sort((a, b) => b.p - a.p).slice(0, ROWS)
    .map(({ k, p, base }) => ({ id: CARD + k.id + '.' + Math.floor(now / DAY).toString(36), sort: 'olay' as const, of: k.id, ask: k.name, yes: k.name, no: '', at: now, to: +to, p: round(p), base: round(base), v: RULES, pages: [] }));
}
/** All that counts, always in this order. */
export const lineOf = (n: Draft & { salt: string }): string => JSON.stringify([n.v, n.id, n.sort, n.of, n.ask, n.yes, n.no, n.at, n.to, n.p, n.base, n.salt]);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const markOf = async (n: Draft & { salt: string }): Promise<string> => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lineOf(n)))));
export async function close(d: Draft): Promise<Note> { const salt = hex(crypto.getRandomValues(new Uint8Array(32))), n = { ...d, salt }; return { ...n, hash: await markOf(n) }; }
/** Whether nothing in it was changed since. What was taken out with its page has nothing left to look at. */
export const holds = async (n: Note): Promise<boolean> => !n.ask || (await markOf(n)) === n.hash;
/** A coin nobody threw: half of them are not named until they are opened. */
export const hidden = (n: Note): boolean => (parseInt(n.hash.slice(-1) || '0', 16) & 1) === 1;
/** Put with the others. One that was closed in the meantime stays as it was. */
export function added(p: Profile, notes: Note[]): Profile { const all = p.sealed ?? [], more = notes.filter((n) => !all.some((x) => x.id === n.id || (n.sort === 'uc' && x.sort === 'uc' && x.of === n.of))); return more.length ? { ...p, sealed: [...all, ...more].slice(-600) } : p; }

// ── opening ───────────────────────────────────────────────────────────────────────────
const shut = (n: Note, end: End, on: number, by: Note['by']): Note => ({ ...n, end, on, ...(by ? { by } : {}) });
/** What is known by now, from what they told since; and what nobody will know any more. The same desk where nothing is. */
export function followed(p: Profile, now: number): Profile {
  const all = p.sealed; if (!all?.length) return p; let moved = false; const g = p.hinges;
  const next = all.map((n): Note => {
    if (n.end !== undefined) return n; let x: Note | undefined;
    if (n.sort === 'uc') { const s = g?.shut.find((y) => y.id === n.of && y.at >= n.at); if (s) x = shut(n, s.was ? 0 : 1, s.at, 'anlattin'); else if (gone(p, n.of)) x = shut(n, 'x', now, 'bastin'); }
    // A month alone cannot place an event inside a partial boundary month. Ask instead of labelling it.
    else { const m = g?.ground.since?.[n.of]; if (m && m > monthOf(n.at) && m < monthOf(n.to) && m <= monthOf(now)) x = shut(n, 1, now, 'anlattin'); }
    if (!x && p.deaf?.['soru.' + MARK + n.id]) x = shut(n, '-', now, 'bastin'); if (!x && now > n.to + LOST) x = shut(n, '?', now, undefined);
    if (x) moved = true; return x ?? n;
  });
  return moved ? { ...p, sealed: next } : p;
}
/** Whether it is time to ask after it: its day has passed, and a week where it was not known then. */
const asksNow = (n: Note, now: number) => n.end === undefined && n.to <= now && (!n.again || now >= n.again + WEEK);
/** One of theirs that the desk no longer has among what is open and that never ended: only this still asks after it. The rest is asked where it always was (`owed`). */
export function lost(p: Profile, now: number): { id: string; text: string; why: string; pick: [string, string][] } | undefined {
  const list = p.hinges?.list ?? [], n = (p.sealed ?? []).filter((x) => x.sort === 'uc' && asksNow(x, now) && !list.some((h) => h.id === x.of)).sort((a, b) => a.to - b.to)[0];
  return n && { id: MARK + n.id, text: n.ask, why: either('My guess is in the envelope, I will open it.', 'Tahminim zarfta, açacağım.'), pick: [['1', n.yes], ['0', n.no], ['?', either('Not known yet', 'Daha belli değil')], ['x', either('No longer a question', 'Artık konu değil')]] };
}
/** The season that is over, asked in one go. */
export const season_ = (p: Profile, now: number): Note[] => (p.sealed ?? []).filter((n) => n.sort === 'olay' && asksNow(n, now));
export function pressed(p: Profile, id: string, what: string, now: number): Profile {
  const key = id.startsWith(MARK) ? id.slice(MARK.length) : id;
  return { ...p, sealed: (p.sealed ?? []).map((n) => (n.id !== key || n.end !== undefined ? n : what === '?' ? (n.again ? shut(n, '?', now, 'bastin') : { ...n, again: now }) : shut(n, what === '1' ? 1 : what === '0' ? 0 : 'x', now, 'bastin'))) };
}
/** The season answered: what they pressed came, and once they say that is all of it the rest did not. */
export const told = (p: Profile, yes: string[], now: number, shown?: string[]): Profile => {
  const due = new Set(season_(p, now).map((n) => n.id));
  return { ...p, sealed: (p.sealed ?? []).map((n) => due.has(n.id) ? shut(n, shown && !shown.includes(n.id) ? '-' : yes.includes(n.id) ? 1 : 0, now, 'bastin') : n) };
};
/** They would rather not say. */
export const unsaid = (p: Profile, now: number): Profile => { const due = new Set(season_(p, now).map((n) => n.id)); return { ...p, sealed: (p.sealed ?? []).map((n) => (due.has(n.id) ? shut(n, '-', now, 'bastin') : n)) }; };
/** Their own guess, before anybody knows. */
export const guessed = (p: Profile, id: string, own: number): Profile => ({ ...p, sealed: (p.sealed ?? []).map((n) => (n.id === id && n.end === undefined ? { ...n, own } : n)) });
/** An envelope whose words are from pages that were taken out keeps its place in the count and nothing else. */
export const unworded = (all: Note[] | undefined, here: Set<string>): Note[] | undefined => all?.map((n) => (n.pages.length && !n.pages.some((x) => here.has(x)) && n.ask ? { ...n, ask: '', yes: '', no: '', of: '', end: 'x' as const, on: n.on ?? n.to } : n));
/** Two copies of a desk: every envelope of either; one that is open in one of them is open. */
export function together(a: Note[] | undefined, b: Note[] | undefined): Note[] | undefined {
  if (!a || !b) return a ?? b; const out = new Map<string, Note>(), key = (n: Note) => (n.sort === 'uc' && n.of ? 'uc.' + n.of : n.id);
  for (const n of [...a, ...b]) { const k = key(n), o = out.get(k); if (!o) { out.set(k, n); continue; } const first = o.at <= n.at ? o : n, other = first === o ? n : o, known = [first, other].filter((x) => x.end !== undefined).sort((x, y) => (x.on ?? 0) - (y.on ?? 0))[0], bare = [first, other].find((x) => !x.ask); out.set(k, bare ?? { ...first, ...(first.own === undefined && other.own !== undefined ? { own: other.own } : {}), ...(known ? { end: known.end, on: known.on, ...(known.by ? { by: known.by } : {}) } : {}), ...(first.again ?? other.again ? { again: Math.min(first.again ?? Infinity, other.again ?? Infinity) } : {}) }); }
  return [...out.values()].sort((x, y) => x.at - y.at).slice(-600);
}

// ── what it says so far ───────────────────────────────────────────────────────────────
export type Band = { from: number; to: number; n: number; said: number; came: number };
export type Tally = {
  sealed: number; came: number; not: number; unknown: number; void: number; open: number; n: number; /** Mean square distance from what came to pass: ours, that of somebody who has heard nothing, and theirs beside ours where they guessed. */ off: number; base: number; own?: { n: number; off: number; ours: number };
  bands: Band[]; /** What a purse of one has grown to, betting on ours against the other: at twenty it may be said to be the better one, whenever one looks. */ purse: number; /** How much may be said: the list, the bands, or which of the two is better. */ says: 'liste' | 'bant' | 'sonuc'; better: boolean;
};
export const LIST = 50, CLAIM = 200, WON = 20;
const EDGES = [0, 0.1, 0.3, 0.5, 0.7, 1.001];
export function tally(all: Note[]): Tally {
  const done = all.filter((n): n is Note & { end: 0 | 1 } => n.end === 0 || n.end === 1), n = done.length, off = (k: (x: Note) => number, of: typeof done) => of.reduce((s, x) => s + (k(x) - x.end) ** 2, 0) / Math.max(1, of.length), own = done.filter((x) => x.own !== undefined);
  // What became known on one day is one bet; how much is staked is settled by the days before it.
  let purse = 1, S = 0.01, V = 0.1; const days = new Map<number, { d: number; c: number }>(); for (const x of [...done].sort((a, b) => (a.on ?? 0) - (b.on ?? 0))) { const k = Math.floor((x.on ?? 0) / DAY), at = days.get(k) ?? { d: 0, c: 0 }; at.d += (x.base - x.end) ** 2 - (x.p - x.end) ** 2; at.c += Math.abs(x.p - x.base) * Math.max(2 - x.p - x.base, x.p + x.base); days.set(k, at); }
  for (const { d, c } of days.values()) { const share = c > 0 ? Math.min(0.9 / c, 3, Math.max(0, S / V)) : 0; purse *= 1 + share * d; S += d; V += d * d; }
  const ours = off((x) => x.p, done), theirs = off((x) => x.base, done);
  return {
    sealed: all.length, came: done.filter((x) => x.end).length, not: done.filter((x) => !x.end).length, unknown: all.filter((x) => x.end === '?' || x.end === '-').length, void: all.filter((x) => x.end === 'x').length, open: all.filter((x) => x.end === undefined).length, n, off: ours, base: theirs, ...(own.length ? { own: { n: own.length, off: off((x) => x.own!, own), ours: off((x) => x.p, own) } } : {}),
    bands: EDGES.slice(1).flatMap((to, i) => { const from = EDGES[i], of = done.filter((x) => x.p >= from && x.p < to); return of.length ? [{ from, to: Math.min(1, to), n: of.length, said: of.reduce((s, x) => s + x.p, 0) / of.length, came: of.filter((x) => x.end).length / of.length }] : []; }),
    purse, says: n >= LIST && (n >= CLAIM || purse >= WON) ? 'sonuc' : n >= LIST ? 'bant' : 'liste', better: n >= LIST && purse >= WON && ours < theirs,
  };
}
