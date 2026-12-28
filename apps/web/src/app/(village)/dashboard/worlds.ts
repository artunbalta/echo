/**
 * The worlds that go on without them (C174). Each is their own next eleven months, one way of the many they can go: what they told that
 * has no end yet goes this way or that, by how likely each is and by how one changes another, and all the ways together make a whole. No
 * other person's life is in them, and where nothing was told there are none.
 *
 * What they decide themselves leans the way they have leaned: what they really did, and what they chose when they stepped into one.
 */
import type { Listened } from './ahead';
import { ahead, gone, monthsFrom, MONTHS, type Ground, type Held, type Hinge, type Life, type Line, type Spot, type Which } from './hinges';
import { CITIES, plain } from './life';
import type { Choice, Profile } from './memory';

const sig = (x: number) => 1 / (1 + Math.exp(-x)), logit = (p: number) => Math.log(p / (1 - p)), YEAR = 365 * 864e5, PLAYED = 'uc.';
export const SHOWN = 20, NONE = 99, LEAST = 0.02;

// ── how they lean ─────────────────────────────────────────────────────────────────────
/** `of`: how much more, or less, they take the first way of a choice than the reader held; `n` choices made in these worlds and `hit` of them foreseen. */
export type Lean = { of: (h: Pick<Hinge, 'id' | 'by' | 'bold' | 'work'>) => number; n: number; hit: number };
export const picksOf = (p: Profile) => p.items.filter((n) => n.picks?.some((x) => x.d.startsWith(PLAYED))).sort((a, b) => a.at.localeCompare(b.at));
/** The likeliest leaning given everything they did: how they take a risk, how they put work before people, and each choice by itself. Refitted from nothing every time, so a game that is deleted is forgotten. */
export function lean(p: Profile, now: number): Lean {
  const games = picksOf(p), all = games.flatMap((g) => g.picks!.filter((x) => x.d.startsWith(PLAYED))), obs: { d: string; q: number; y: number; w: number; bold: number; work: number }[] = [];
  for (const x of all) obs.push({ d: x.d.slice(PLAYED.length), q: x.q ?? x.p, y: Number(x.yes), w: 0.8 * 0.5 ** (Math.max(0, now - x.at) / YEAR), bold: x.bold ?? 0, work: x.work ?? 0 });
  // What they really did counts for more than what they chose in play.
  for (const s of p.hinges?.shut ?? []) if (s.by === 'ben') obs.push({ d: s.id, q: s.q, y: Number(s.was === 0), w: 1.6 * 0.5 ** (Math.max(0, now - s.at) / (2 * YEAR)), bold: s.bold, work: s.work });
  const ids = [...new Set(obs.map((o) => o.d))], D = ids.length + 2, x = new Array(D).fill(0), prec = [...ids.map(() => 1 / 1.1 ** 2), 1 / 0.7 ** 2, 1 / 0.7 ** 2], at = (o: { d: string; bold: number; work: number }) => (x[ids.indexOf(o.d)] ?? 0) + o.bold * x[D - 2] + o.work * x[D - 1];
  for (let step = 0; step < 12 && obs.length; step++) {
    const g = x.map((v, i) => -prec[i] * v), H = prec.map((v, i) => prec.map((_, j) => (i === j ? v : 0)));
    for (const o of obs) { const r = sig(logit(o.q) + at(o)), e = o.w * (o.y - r), k = o.w * r * (1 - r), f = [[ids.indexOf(o.d), 1], [D - 2, o.bold], [D - 1, o.work]]; for (const [i, a] of f) { g[i] += e * a; for (const [j, c] of f) H[i][j] += k * a * c; } }
    const by = solve(H, g); by.forEach((v, i) => (x[i] += v)); if (Math.max(...by.map(Math.abs)) < 1e-6) break;
  }
  return { of: (h) => (h.by === 'ben' && obs.length ? at({ d: h.id, bold: h.bold, work: h.work }) : 0), n: all.length, hit: all.filter((q) => q.p >= 0.5 === q.yes).length };
}
function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = i + 1; k < n; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x as number[];
}

// ── the ways it can go ────────────────────────────────────────────────────────────────
type Gone = Map<string, Which>;
/** How likely the first way is, once these others went as they did, for somebody who leans like this. */
export function chance(h: Hinge, so: Gone, k: Lean): number {
  let x = logit(h.p); for (const s of h.shifts) if (so.get(s.id) === s.side) x += logit(s.p) - logit(h.p); return Math.min(0.98, Math.max(0.02, sig(x + k.of(h))));
}
export const comes = (h: Hinge, so: Gone) => !h.if || so.get(h.if[0]) === h.if[1];
/** By their months; what waits for another comes after it. `h` is the month from now. */
export function inOrder(list: Hinge[], months: string[]): { h: number; x: Hinge }[] {
  const at = new Map(list.map((x) => [x.id, x])), month = (x: Hinge) => (x.when.slice(0, 7) <= months[0] ? 0 : months.indexOf(x.when.slice(0, 7))), deep = (x: Hinge, n = 0): number => (n > 8 ? n : Math.max(0, ...[x.if?.[0], ...x.shifts.map((s) => s.id)].map((id) => { const o = id && id !== x.id ? at.get(id) : undefined; return o && month(o) === month(x) ? 1 + deep(o, n + 1) : 0; })));
  return list.map((x) => ({ h: month(x), x })).filter((y) => y.h >= 0).sort((a, b) => a.h - b.h || deep(a.x) - deep(b.x) || a.x.when.localeCompare(b.x.when));
}
type Path = { p: number; so: Gone };
function paths(order: { x: Hinge }[], k: Lean): Path[] {
  let all: Path[] = [{ p: 1, so: new Map() }];
  for (const { x } of order) all = all.flatMap((w) => { if (!comes(x, w.so)) return [w]; const p = chance(x, w.so, k); return ([0, 1] as const).map((i) => ({ p: w.p * (i ? 1 - p : p), so: new Map(w.so).set(x.id, i) })); });
  return all.sort((a, b) => b.p - a.p);
}

/** Whether a life looks different after it: it comes from outside, it changes where they live or how their days go, it asks for nerve or for years of work, or something else hangs on it. A course or a savings account is in every world, and makes none of its own. */
export const weighs = (h: Hinge, list: Hinge[]) => (h.size ? h.size > 1 : h.by !== 'ben' || [h.a, h.b].some((s) => s.city || s.days) || h.bold >= 0.5 || h.work >= 0.5 || list.some((x) => x !== h && (x.if?.[0] === h.id || x.shifts.some((s) => s.id === h.id))));
/** What tells one world from another: the weightiest open ends, as many as make no more than twenty of them. What is lighter goes its likelier way in each. */
function apart(all: Path[], every: Hinge[]): { worlds: Path[]; by: Set<string> } {
  const big = every.filter((x) => weighs(x, every)), list = big.length ? big : every, by = new Set<string>(), sort = (ids: string[]) => { const m = new Map<string, Path>(); for (const w of all) { const k = ids.map((id) => w.so.get(id) ?? '-').join(), had = m.get(k); if (had) had.p += w.p; else m.set(k, { ...w }); } return [...m.values()]; };
  for (const x of list) { if (sort([...by, x.id]).length > SHOWN) break; by.add(x.id); } const worlds = sort([...by]).sort((a, b) => b.p - a.p); return { by, worlds: worlds.filter((w, i) => !i || w.p >= LEAST) };
}

// ── a world ───────────────────────────────────────────────────────────────────────────
/** Something that went one way in this world. `h` months from now. */
export type Turn = { h: number; id: string; side: Which; by: Hinge['by']; ask: string; name: string; text: string; at: [Spot, Spot]; names: [string, string]; with: string[]; when: string; why: string };
/** One picture of a month, `s` seconds long: out of the door, at work, a choice weighed, news, leaving, arriving, an evening, or a sentence of that month. */
export type Beat = { k: 'sabah' | 'is' | 'aksam' | 'karar' | 'haber' | 'gidis' | 'varis' | 'satir'; s: number; at: Spot; with: string[]; text?: string; turn?: Turn };
export type World = { id: string; /** Of everything that can come of what they told, how much goes like this. */ p: number; name: string; sub: string; says: string; turns: Turn[]; /** Where their days go, month by month. */ work: Spot[]; mood: number[]; /** The month they move to another city, and which. */ moved: number; city: string; months: Beat[][] };
/** Somebody of theirs, as they are drawn. */
export type Pal = { name: string; /** What stands over their head. */ tag: string; age?: number; woman?: boolean };
/** `odds`: of the worlds it comes up in, how many go the first way; `comes`: in how many of them it comes up at all. */
export type Weighed = Hinge & { odds: number; comes: number };
export type Plan = { worlds: World[]; months: string[]; ground: Ground; home: string; away: string; pals: Pal[]; hinges: Weighed[]; order: { h: number; x: Hinge }[]; lean: Lean; life?: Life };

const long = (text: string, least = 4.6) => Math.min(8.5, Math.max(least, text.split(/\s+/).length / 3 + 1.2));
/** Everything they told that is open, in all the ways it can go. Null where nothing was read from them yet, or nothing of it is open. */
export function plan(p: Profile, now: number, home = ''): Plan | null {
  const h = p.hinges, list = ahead(p, now); if (!h || !list.length) return null; const months = monthsFrom(now), order = inOrder(list, months), k = lean(p, now), all = paths(order, k), known = list.filter((x) => order.some((o) => o.x === x));
  const hinges = known.map((x): Weighed => { const up = all.filter((w) => w.so.has(x.id)), n = up.reduce((s, w) => s + w.p, 0); return { ...x, comes: n, odds: n ? up.filter((w) => w.so.get(x.id) === 0).reduce((s, w) => s + w.p, 0) / n : x.p }; });
  const city = h.ground.city || home, { worlds: top, by } = apart(all, known), worlds = top.map((w) => world(w, top[0], known.filter((x) => by.has(x.id)), order, h, months, city));
  return { worlds, months, ground: h.ground, home: city, away: worlds.find((w) => w.moved < NONE)?.city ?? '', pals: palsOf(p, h), hinges, order, lean: k, life: h.life };
}
/** How likely one side of something had been, just before it was known. */
export function heldOf(p: Profile, now: number, id: string, side: Which): number { const x = plan(p, now)?.hinges.find((q) => q.id === id), q = x ? x.odds : (p.hinges?.list.find((y) => y.id === id)?.p ?? 0.5); return side ? 1 - q : q; }
/** `list` is what tells them apart, the weightiest first. */
function world(w: Path, likeliest: Path, list: Hinge[], order: { h: number; x: Hinge }[], held: Held, months: string[], home: string): World {
  const g = held.ground, life = held.life, side = (x: Hinge) => (w.so.get(x.id) ? x.b : x.a), turns = order.filter((o) => w.so.has(o.x.id)).map(({ h, x }): Turn => ({ h, id: x.id, side: w.so.get(x.id)!, by: x.by, ask: x.ask, name: side(x).name, text: side(x).then, at: [x.a.at, x.b.at], names: [x.a.name, x.b.name], with: x.with, when: x.when, why: x.why }));
  // What they chose themselves is where they go; an offer they did not take moves nobody.
  const since = (x: Hinge, s: string | undefined) => { const m = (s && s > x.when.slice(0, 7) ? s : x.when).slice(0, 7); return m <= months[0] ? 0 : m > months[MONTHS - 1] ? NONE : months.indexOf(m); }, taken = order.map((o) => o.x).filter((x) => w.so.has(x.id)), by = (is: (x: Hinge) => boolean) => { const y = taken.filter(is), mine = y.filter((x) => x.by === 'ben'); return mine.length ? mine : y; };
  const away = by((x) => !!side(x).city && plain(side(x).city!) !== plain(home)).at(-1), moved = away ? since(away, side(away).from) : NONE, work: Spot[] = Array.from({ length: MONTHS }, () => g.days); for (const x of by((y) => !!side(y).days)) for (let h = since(x, side(x).from); h < MONTHS; h++) work[h] = side(x).days === 'is' && (side(x).at === 'yeni' || g.days === 'is') ? 'yeni' : side(x).days!;
  const mood = Array.from({ length: MONTHS }, (_, h) => Math.min(95, Math.max(35, Math.round(70 + turns.filter((t) => t.h <= h).reduce((s, t) => s + ((life?.ways[t.id + '=' + t.side]?.mood ?? 3) - 3) * 9 * 0.6 ** (h - t.h), 0)))));
  // It is called after what sets it apart from the likeliest one; that one after what matters most in it.
  const rank = (t: { id: string }) => list.findIndex((x) => x.id === t.id), first = turns.filter((t) => rank(t) >= 0).sort((a, b) => rank(a) - rank(b)), other = w === likeliest ? first : first.filter((t) => likeliest.so.get(t.id) !== t.side), names = (other.length ? other : first).map((t) => t.name), told = first.slice(0, 2).sort((a, b) => a.h - b.h);
  const x: World = { id: turns.map((t) => t.id + '=' + t.side).join(',') || 'duz', p: w.p, name: names.slice(0, 2).join(', ') || 'Böyle devam', sub: names.slice(2).join(', '), says: told.map((t) => t.text).join(' '), turns, work, mood, moved, city: away && moved < NONE ? side(away).city! : '', months: [] };
  x.months = months.map((_, h) => beats(x, h, months, held, home)); return x;
}
/**
 * A month is written once for all of the worlds, and may still speak of one of them: of the city that was not gone to in this one, or of
 * packing where nobody left. There it is not told. Only from the month on in which that was settled: before it, both are in the air.
 */
const PACKS = /(?<!\p{L})(bavul|valiz|taşın(?:d|m|ı)|pack(?:ed|ing)|suitcase|moved (?:to|into))/iu;
function strays(text: string, w: World, month: string, list: Hinge[], home: string) {
  const said = ' ' + plain(text), due = list.filter((x) => x.when.slice(0, 7) <= month).flatMap((x) => [x.a, x.b]).filter((s) => s.city && plain(s.city) !== plain(home) && plain(s.city) !== plain(w.city));
  return due.some((s) => said.includes(' ' + plain(s.city!)) || (w.moved === NONE && PACKS.test(text)));
}
/** What is seen of a month: what the last thing left behind, leaving if they leave, what was decided or came out, and the month's own sentence. */
function beats(w: World, h: number, months: string[], held: Held, home: string): Beat[] {
  const { life, ground: g } = held, say = (l: Line): Beat => ({ k: 'satir', s: long(l.text), at: l.at, with: l.with, text: l.text }), way = (t: Turn) => life?.ways[t.id + '=' + t.side], now = w.turns.filter((t) => t.h === h), out: Beat[] = [];
  // At most two things in a month are shown, and theirs before what only came to them; the list beside the picture has them all.
  const shown = now.length > 2 ? now.filter((t) => [...now].sort((a, b) => Number(b.by === 'ben') - Number(a.by === 'ben')).slice(0, 2).includes(t)) : now, past = w.turns.filter((t) => t.h === h - 1).map(way).filter((x) => !!x).at(-1);
  if (past) out.push(say(past.after));
  if (w.moved === h) out.push({ k: 'gidis', s: 5, at: 'iskele', with: g.near.slice(0, 3), text: w.city + ' için yola çıktın.' }, { k: 'varis', s: 3.6, at: 'ev', with: [] });
  for (const t of shown) { const y = way(t); out.push({ k: t.by === 'ben' ? 'karar' : 'haber', s: t.by === 'ben' ? 6 : long(t.text), at: t.at[t.side], with: t.with, text: t.text, turn: t }); if (y) out.push(say(y.day)); if (y && h === MONTHS - 1) out.push(say(y.after)); }
  const own = life?.months[months[h]], line = own && !strays(own.text, w, months[h], held.list, home) ? own : undefined; if (!out.length) out.push({ k: 'sabah', s: 3.2, at: 'ev', with: [] }, { k: 'is', s: 3.4, at: w.work[h], with: [] }); if (line) out.push(say(line)); else if (!now.length) out.push({ k: 'aksam', s: 4, at: 'kafe', with: g.near.slice(0, 3) });
  return out;
}
/** How long a month lasts on the screen, and what is on `f` of the way through it. */
export const lasts = (w: World, h: number) => w.months[h].reduce((s, b) => s + b.s, 0);
export function beatAt(w: World, h: number, f: number): { b: Beat; i: number; k: number } { const m = w.months[h]; let left = Math.min(0.99999, Math.max(0, f)) * lasts(w, h); for (let i = 0; i < m.length; i++) { if (left < m[i].s) return { b: m[i], i, k: left / m[i].s }; left -= m[i].s; } return { b: m[m.length - 1], i: m.length - 1, k: 0.9999 }; }

// ── the people in it ──────────────────────────────────────────────────────────────────
const head = (s: string) => plain(s.split(/\s+/)[0] ?? ''), TITLE = /^(bey|hanım|hoca|abi|abla|amca|teyze|dayı|hala|efendi)$/iu;
function palsOf(p: Profile, h: Held): Pal[] {
  const g = h.ground, l = h.life, all = [...(g.mate ? [g.mate] : []), ...g.near, ...h.list.flatMap((x) => x.with), ...Object.values(l?.ways ?? {}).flatMap((w) => [...w.day.with, ...w.after.with]), ...Object.values(l?.months ?? {}).flatMap((x) => x.with), ...(g.young ?? [])], self = head(p.name), out: Pal[] = [];
  // "Pieter" and "Pieter de Wit" are one; two of the same first name with other surnames are two.
  for (const name of all) { const n = name.trim(); if (!n || (head(n) === self && !/\s/.test(n))) continue; const had = out.find((x) => plain(x.name) === plain(n) || (head(x.name) === head(n) && (!/\s/.test(n) || !/\s/.test(x.name)))); if (had) { if (n.length > had.name.length) had.name = n; } else out.push({ name: n, tag: n }); }
  for (const x of out) { const [a, b] = x.name.split(/\s+/), same = out.filter((y) => head(y.name) === head(x.name)).length > 1, f = l?.folk?.[x.name] ?? Object.entries(l?.folk ?? {}).find(([k]) => head(k) === head(x.name))?.[1]; x.tag = same ? x.name : b && TITLE.test(b) ? a + ' ' + b : a; x.age = f?.age; x.woman = f?.woman; }
  return out.slice(0, 14);
}
/** Which of them somebody named is. */
export const palOf = (pals: Pal[], name: string) => { const i = pals.findIndex((x) => plain(x.name) === plain(name)); return i >= 0 ? i : pals.findIndex((x) => head(x.name) === head(name)); };

// ── in words ──────────────────────────────────────────────────────────────────────────
const TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
/** Ocak 2027; 15 Ocak where the day is known. */
export const monthName = (m: string, year = true) => TR[Number(m.slice(5, 7)) - 1] + (year ? ' ' + m.slice(0, 4) : '');
export const whenOf = (when: string) => (when.length > 7 ? Number(when.slice(8)) + ' ' + monthName(when, false) : monthName(when));
/** Never a number: what it holds likelier, and how sure it is of it. */
export function holds(h: Pick<Hinge, 'a' | 'b'>, p: number): { sure: string; name: string } {
  const q = Math.max(p, 1 - p), one = p >= 0.5 ? h.a : h.b; return q < 0.56 ? { sure: 'Başa baş', name: h.a.name + ' ya da ' + h.b.name } : { sure: q >= 0.9 ? 'Neredeyse kesin' : q >= 0.7 ? 'Büyük ihtimalle' : 'Biraz daha olası', name: one.name };
}
/** How it did with what has ended: only what it had held one way or the other. */
export function known(p: Profile): { n: number; hit: number } { const s = (p.hinges?.shut ?? []).filter((x) => Math.abs(x.p - 0.5) >= 0.06); return { n: s.length, hit: s.filter((x) => x.p > 0.5).length }; }

// ── stepping into one ─────────────────────────────────────────────────────────────────
export type Dilemma = { id: string; h: number; ask: string; yes: { label: string; at: Spot }; no: { label: string; at: Spot }; /** The echo's own answer, held before theirs. */ p: number; /** What came to them on the way here. */ news: string[] };
export type Step = { h: number; id: string; ask: string; did: string; yes: boolean; p: number; then: string[] };
/** Their months, theirs to decide. What is not theirs to decide falls by how likely it is. */
export class Walk {
  h: number; mood: number; moved = NONE; turn = 0; readonly picks: Choice[] = []; readonly log: Step[] = []; private readonly so: Gone = new Map(); private i = 0; private news: string[] = []; private readonly r: () => number;
  constructor(readonly plan: Plan, from: World | null, h: number, seed: number) {
    this.r = roll(seed); this.h = h; this.mood = from?.mood[h] ?? 70;
    // What had happened before they stepped in has happened. Where nothing is left for them to decide after it, they start from today.
    const o = plan.order, left = o.some((y) => y.h >= h && y.x.by === 'ben' && !!from?.turns.some((t) => t.id === y.x.id)); if (!left) this.h = 0;
    for (; this.i < o.length && o[this.i].h < this.h; this.i++) { const t = from?.turns.find((q) => q.id === o[this.i].x.id); if (t) this.fall(o[this.i].x, t.side, o[this.i].h); } this.news = [];
  }
  /** Where their days go now. */
  work: Spot = 'ev';
  private started = false;
  private fall(x: Hinge, s: Which, h: number) {
    this.so.set(x.id, s); const side = s ? x.b : x.a, g = this.plan.ground, y = this.plan.life?.ways[x.id + '=' + s]; if (!this.started) { this.work = g.days; this.started = true; }
    if (side.days && (x.by === 'ben' || !this.mine)) this.work = side.days === 'is' && (side.at === 'yeni' || g.days === 'is') ? 'yeni' : side.days; if (side.days && x.by === 'ben') this.mine = true;
    if (side.city && x.by === 'ben' && plain(side.city) !== plain(this.plan.home)) this.moved = h; this.mood = Math.min(95, Math.max(35, Math.round(this.mood + ((y?.mood ?? 3) - 3) * 9))); this.news.push(monthName(this.plan.months[h], false) + ': ' + side.then);
  }
  private mine = false;
  /** How many of their own choices there may be. */
  get most() { return this.log.length + this.plan.order.slice(this.i).filter((y) => y.x.by === 'ben').length; }
  /** On to the next thing that is theirs; null where there is none. */
  next(): Dilemma | null {
    if (!this.started) { this.work = this.plan.ground.days; this.started = true; }
    for (const o = this.plan.order; this.i < o.length; this.i++) {
      const { x, h } = o[this.i]; if (!comes(x, this.so)) continue; this.h = h; const p = chance(x, this.so, this.plan.lean); if (x.by !== 'ben') { this.fall(x, this.r() < p ? 0 : 1, h); continue; }
      const news = this.news; this.news = []; return { id: x.id, h, ask: x.ask, yes: { label: x.a.name, at: x.a.at }, no: { label: x.b.name, at: x.b.at }, p, news };
    }
    return null;
  }
  /** Their choice, and what came of it. */
  choose(q: Dilemma, yes: boolean, at: number): Step {
    const { x, h } = this.plan.order[this.i++], y = this.plan.life?.ways[x.id + '=' + (yes ? 0 : 1)]; this.picks.push({ d: PLAYED + x.id, yes, p: q.p, at, q: x.p, bold: x.bold, work: x.work }); this.fall(x, yes ? 0 : 1, h); this.news = []; this.turn++;
    const s: Step = { h, id: x.id, ask: q.ask, did: (yes ? q.yes : q.no).label, yes, p: q.p, then: y ? [y.day.text, y.after.text] : [(yes ? x.a : x.b).then] }; this.log.push(s); return s;
  }
  /** What fell after their last choice. */
  rest(): string[] { const n = this.news; this.news = []; return n; }
}
const roll = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ── where they live ───────────────────────────────────────────────────────────────────
/** İzmir, where the diary said İzmir. */
export function cityOf(l: Listened): string {
  const said = l.thoughts.find((t) => t.wish === 'tasinma')?.said ?? []; for (const s of [...said].reverse()) for (const w of s.quote.split(/[\s,.;:!?]+/)) { const k = plain(w); if (CITIES.includes(k)) return w.replace(/['’].*$/, ''); } return '';
}
/** Where they live now: what was read from all of it, what they said, or the city their pages speak of most. */
export function homeCity(p: Profile, l: Listened): string {
  if (p.hinges?.ground.city) return p.hinges.ground.city;
  const away = plain(cityOf(l)), seen = new Map<string, number>(), name = (k: string) => k[0].replace('i', 'İ').toLocaleUpperCase('tr-TR') + k.slice(1); if (l.self.city && plain(l.self.city) !== away) return name(plain(l.self.city));
  for (const n of p.items) for (const w of (n.title + ' ' + n.text).split(/[\s,.;:!?()]+/)) { if (!/^\p{Lu}/u.test(w)) continue; const k = plain(w); if (k !== away && CITIES.includes(k)) seen.set(k, (seen.get(k) ?? 0) + 1); } const top = [...seen].sort((a, b) => b[1] - a[1])[0]; return top ? name(top[0]) : '';
}
