/**
 * What they told that is open, weighed (C174): each goes this way or that, by how likely it is and by how one changes another. The worlds
 * that are lived with it are in `lived.ts` (C180); where nothing was told there are none.
 *
 * What they decide themselves leans the way they have leaned: what they really did, and what they chose when they stepped into one.
 */
import type { Listened } from './ahead';
import { booked } from './almanac';
import { ahead, monthsFrom, type Ground, type Held, type Hinge, type Kit, type Life, type Spot, type Which } from './hinges';
import { CITIES, plain } from './life';
import { slept, weekOf, type Measured } from './measured';
import type { Profile } from './memory';
import { asSaid } from './taught';
import { either, locale } from './tongue';

const sig = (x: number) => 1 / (1 + Math.exp(-x)), logit = (p: number) => Math.log(p / (1 - p)), YEAR = 365 * 864e5;
export const PLAYED = 'uc.';

// ── how they lean ─────────────────────────────────────────────────────────────────────
/** `of`: how much more, or less, they take the first way of a choice than the reader held; `n` choices made in these worlds and `hit` of them foreseen. */
export type Lean = { of: (h: Pick<Hinge, 'id' | 'by' | 'bold' | 'work'>) => number; n: number; hit: number };
// Older games did not ask why somebody played. Only an explicit statement of
// intent may contribute here. The real outcomes below remain authoritative.
export const picksOf = (p: Profile) => p.items.filter((n) => n.rehearsal === 'intent' && n.picks?.some((x) => x.d.startsWith(PLAYED))).sort((a, b) => a.at.localeCompare(b.at));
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
export function chance(h: Pick<Hinge, 'id' | 'by' | 'bold' | 'work' | 'p' | 'shifts'>, so: ReadonlyMap<string, Which>, k: Lean): number {
  let x = logit(h.p); for (const s of h.shifts) if (so.get(s.id) === s.side) x += logit(s.p) - logit(h.p); return Math.min(0.98, Math.max(0.02, sig(x + k.of(h))));
}
export const comes = (h: Pick<Hinge, 'if'>, so: ReadonlyMap<string, Which>) => !h.if || so.get(h.if[0]) === h.if[1];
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
// ── a world ───────────────────────────────────────────────────────────────────────────
/** Something that went one way in a world. `h` months from now. */
export type Turn = { h: number; id: string; side: Which; by: Hinge['by']; ask: string; name: string; text: string; at: [Spot, Spot]; names: [string, string]; with: string[]; when: string; why: string };
/** Somebody of theirs, as they are drawn. */
export type Pal = { name: string; /** What stands over their head. */ tag: string; age?: number; woman?: boolean };
/** `odds`: of the worlds it comes up in, how many go the first way; `comes`: in how many of them it comes up at all. */
export type Weighed = Hinge & { odds: number; comes: number };
export type Plan = { months: string[]; ground: Ground; home: string; /** Where they may move to. */ away: string; pals: Pal[]; hinges: Weighed[]; order: { h: number; x: Hinge }[]; lean: Lean; life?: Life; kit?: Kit; /** Hours of each week from now on that their own calendar takes above their usual, and how they were measured to sleep (C181). */ busy?: number[]; slept?: { usual: number; lately?: number } };

/** Everything they told that is open, and how likely each way of it is, over all the ways the rest can go. Null where nothing was read from them yet, or nothing of it is open: then there is no world either (`lived.ts`). */
export function plan(p: Profile, now: number, home = '', seen: Measured | null = null): Plan | null {
const h = p.hinges && asSaid(p.hinges), list = h ? ahead({ ...p, hinges: h }, now) : []; if (!h || !list.length) return null; const months = monthsFrom(now), order = inOrder(list, months), k = lean(p, now), all = paths(order, k), known = list.filter((x) => order.some((o) => o.x === x)), city = h.ground.city || home;
  const hinges = known.map((x): Weighed => { const up = all.filter((w) => w.so.has(x.id)), n = up.reduce((s, w) => s + w.p, 0); return { ...x, comes: n, odds: n ? up.filter((w) => w.so.get(x.id) === 0).reduce((s, w) => s + w.p, 0) / n : x.p }; });
  // The city they are likeliest to move to is the one that is built beside theirs.
  const away = hinges.flatMap((x) => ([[x.a, x.odds], [x.b, 1 - x.odds]] as const).flatMap(([s, q]) => (s.city && plain(s.city) !== plain(city) ? [{ city: s.city, q: q * x.comes * (x.by === 'ben' ? 2 : 1) }] : []))).sort((a, b) => b.q - a.q)[0]?.city ?? '';
  // What was measured stands only where they said nothing of it.
  const busy = booked(p, now), rest = slept(seen, now), week = weekOf(seen, now), ground = { ...h.ground, ...(h.ground.hours === undefined && week.hours && h.ground.works ? { hours: week.hours } : {}), ...(h.ground.road === undefined && week.road ? { road: week.road } : {}) };
  return { months, ground, ...(busy ? { busy } : {}), ...(rest ? { slept: rest } : {}), home: city, away, pals: palsOf(p, h), hinges, order, lean: k, life: h.life, kit: h.kit };
}
/** How likely one side of something had been, just before it was known. */
export function heldOf(p: Profile, now: number, id: string, side: Which): number { const x = plan(p, now)?.hinges.find((q) => q.id === id), q = x ? x.odds : (p.hinges?.list.find((y) => y.id === id)?.p ?? 0.5); return side ? 1 - q : q; }
// ── the people in it ──────────────────────────────────────────────────────────────────
const head = (s: string) => plain(s.split(/\s+/)[0] ?? ''), TITLE = /^(bey|hanım|hoca|abi|abla|amca|teyze|dayı|hala|efendi)$/iu, /** "Dr. Patel" is not called Dr. */ BEFORE = /^(dr|prof|doç|mr|mrs|ms|miss|uncle|aunt|auntie|coach)\.?$/iu;
const said = (k?: Kit) => (k ? [...k.days, ...k.outs, ...k.met.map((m) => m.day), ...Object.values(k.may).flat().flatMap((x) => [x.day, x.after])].flatMap((x) => x.with) : []);
function palsOf(p: Profile, h: Held): Pal[] {
  const g = h.ground, l = h.life, all = [...(g.mate ? [g.mate] : []), ...g.near, ...h.list.flatMap((x) => x.with), ...Object.values(l?.ways ?? {}).flatMap((w) => [...w.day.with, ...w.after.with]), ...said(h.kit), ...(g.young ?? [])], self = head(p.name), out: Pal[] = [];
  // "Pieter" and "Pieter de Wit" are one; two of the same first name with other surnames are two.
  for (const name of all) { const n = name.trim(); if (!n || (head(n) === self && !/\s/.test(n))) continue; const had = out.find((x) => plain(x.name) === plain(n) || (head(x.name) === head(n) && (!/\s/.test(n) || !/\s/.test(x.name)))); if (had) { if (n.length > had.name.length) had.name = n; } else out.push({ name: n, tag: n }); }
  for (const x of out) { const [a, b] = x.name.split(/\s+/), same = out.filter((y) => head(y.name) === head(x.name)).length > 1, f = l?.folk?.[x.name] ?? Object.entries(l?.folk ?? {}).find(([k]) => head(k) === head(x.name))?.[1]; x.tag = same ? x.name : b && (TITLE.test(b) || BEFORE.test(a)) ? a + ' ' + b : a; x.age = f?.age; x.woman = f?.woman; }
  return out.slice(0, 14);
}
/** Which of them somebody named is. */
export const palOf = (pals: Pal[], name: string) => { const i = pals.findIndex((x) => plain(x.name) === plain(name)); return i >= 0 ? i : pals.findIndex((x) => head(x.name) === head(name)); };

// ── in words ──────────────────────────────────────────────────────────────────────────
const TR = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')];
/** Ocak 2027; 15 Ocak where the day is known. */
export const monthName = (m: string, year = true) => TR[Number(m.slice(5, 7)) - 1] + (year ? ' ' + m.slice(0, 4) : '');
export const whenOf = (when: string) => (when.length > 7 ? Number(when.slice(8)) + ' ' + monthName(when, false) : monthName(when));
/** Never a number: what it holds likelier, and how sure it is of it. */
export function holds(h: Pick<Hinge, 'a' | 'b'> & { ask?: string }, p: number): { sure: string; name: string } {
  // "Kredi çıktı ya da kredi çıkmadı": the second begins small, unless it is somebody's name. That it is none is known from the question.
  const q = Math.max(p, 1 - p), one = p >= 0.5 ? h.a : h.b, low = h.b.name.charAt(0).toLocaleLowerCase(locale()) + h.b.name.slice(1), second = new RegExp('(?<!\\p{L})' + low.split(/[\s’\'.,]/)[0].replace(/[^\p{L}\d]/gu, ''), 'u').test(h.ask ?? '') ? low : h.b.name; return q < 0.56 ? { sure: either('Even', 'Başa baş'), name: h.a.name + either(' or ', ' ya da ') + second } : { sure: q >= 0.9 ? either('Almost certain', 'Neredeyse kesin') : q >= 0.7 ? either('Very likely', 'Büyük ihtimalle') : either('A little more likely', 'Biraz daha olası'), name: one.name };
}
/** How it did with what has ended: only what it had held one way or the other. */
export function known(p: Profile): { n: number; hit: number } { const s = (p.hinges?.shut ?? []).filter((x) => Math.abs(x.p - 0.5) >= 0.06); return { n: s.length, hit: s.filter((x) => x.p > 0.5).length }; }

// ── where they live ───────────────────────────────────────────────────────────────────
/** İzmir, where the diary said İzmir. */
export function cityOf(l: Listened): string {
  const said = l.thoughts.find((t) => t.wish === 'tasinma')?.said ?? []; for (const s of [...said].reverse()) for (const w of s.quote.split(/[\s,.;:!?]+/)) { const k = plain(w); if (CITIES.includes(k)) return w.replace(/['’].*$/, ''); } return '';
}
/** Where they live now: what was read from all of it, what they said, or the city their pages speak of most. */
export function homeCity(p: Profile, l: Listened): string {
  if (p.hinges?.ground.city) return p.hinges.ground.city;
  const away = plain(cityOf(l)), seen = new Map<string, number>(), name = (k: string) => either(k[0].toUpperCase(), k[0].replace('i', 'İ').toLocaleUpperCase('tr-TR')) + k.slice(1); if (l.self.city && plain(l.self.city) !== away) return name(plain(l.self.city));
  for (const n of p.items) for (const w of (n.title + ' ' + n.text).split(/[\s,.;:!?()]+/)) { if (!/^\p{Lu}/u.test(w)) continue; const k = plain(w); if (k !== away && CITIES.includes(k)) seen.set(k, (seen.get(k) ?? 0) + 1); } const top = [...seen].sort((a, b) => b[1] - a[1])[0]; return top ? name(top[0]) : '';
}
