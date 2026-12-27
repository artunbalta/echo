/** Who chooses the page, and what is made of it. The making is the same for everybody; only the choosing differs (PLAN.md). */
import { AT_ONCE, CONDS, costs, MISS, near, type Page, type Person, STEPS, type World } from './dunya';

export type Learned = { speed: number[]; opens: Record<'resmi' | 'haber', number[]>; right: number; values: number[]; limits: number[]; /** What opening the list of new ones brought on average, by how bad things stood. */ list: number[]; /** How far what was heard of a limit can be trusted: what it really was, by what was heard. */ ear: number[][]; weights?: number[]; mended?: number[] };
const zero = (n: number) => Array<number>(n).fill(0), norm = (a: number[]) => { const s = a.reduce((x, y) => x + y, 0); return a.map((x) => x / s); };
export const COST = 0.01, BIN = (r: number) => (r < 0.2 ? 0 : r < 0.4 ? 1 : 2);
/** Counted in worlds whose outcome is known, and in no other. */
export function learn(ws: World[]): Learned {
  const moved = zero(4), days = zero(4), values = zero(STEPS).map(() => 1), limits = [0, 1, 1, 1, 1], ear = zero(STEPS).map((_, i) => zero(STEPS).map((__, j) => (i === j ? 1 : 0.05))), open = { resmi: [0, 0, 0, 0].map(() => [1, 2]), haber: [0, 0, 0, 0].map(() => [1, 2]) }; let right = 1, wrong = 1;
  for (const w of ws) {
    for (const g of w.programmes) g.conds.forEach((k, c) => { values[k.is]++; if (k.was !== null) { days[c] += Math.min(k.age, k.is !== k.was ? k.age - k.moved : k.age); moved[c] += Number(k.is !== k.was); } });
    for (const p of w.people) p.limits.forEach((l, c) => { limits[l]++; if (p.heard[c] !== null) ear[p.heard[c]!][l]++; }); for (const q of w.pages) if (q.kind === 'resmi' || q.kind === 'haber') { const o = open[q.kind][q.c]; o[1]++; o[0] += Number(q.says !== null); const k = w.programmes[q.p].conds[q.c]; if (q.kind === 'haber' && q.says !== null && k.was !== null && k.was !== k.is) { if (q.says === k.is) right++; else wrong++; } }
  }
  return { speed: moved.map((m, c) => m / days[c]), opens: { resmi: open.resmi.map(([a, b]) => a / b), haber: open.haber.map(([a, b]) => a / b) }, right: right / (right + wrong), values: norm(values), limits: norm(limits), list: [0, 0, 0], ear: ear.map(norm) };
}
/** What is held of every condition of every programme that is on the table, and of the person's own limits. */
export type Mind = { w: World; person: Person; k: Learned; limits: number[][]; hold: Map<number, number[][]>; options: { p: number; base: number }[]; opened: Set<number>; seen: boolean };
const KERNEL = Array.from({ length: STEPS }, (_, v) => { const d = zero(STEPS); for (const [by, p] of [[-2, 0.1], [-1, 0.4], [1, 0.4], [2, 0.1]]) { const to = Math.min(STEPS - 1, Math.max(0, v + by)); d[to === v ? Math.min(STEPS - 1, Math.max(0, v - by)) : to] += p; } return d; });
export type Ways = { /** No sense of how old what was seen is. */ ageless?: boolean };
function hold(m: Pick<Mind, 'w' | 'k'>, p: number, o: Ways = {}) { return m.w.programmes[p].conds.map((c, i) => { if (c.was === null || m.w.programmes[p].hidden) return [...m.k.values]; const stay = Math.exp(-m.k.speed[i] * (o.ageless ? 30 : c.age)); return KERNEL[c.was].map((x, v) => (v === c.was ? stay : 0) + (1 - stay) * x); }); }
export function begin(w: World, person: Person, k: Learned, heard = person.heard, o: Ways = {}): Mind { const m: Mind = { w, person, k, limits: heard.map((l) => (l === null ? k.limits : k.ear[l])), hold: new Map(), options: [...person.options], opened: new Set(), seen: false }; for (const x of m.options) m.hold.set(x.p, hold(m, x.p, o)); return m; }
/** The chance of each step over what they can do, for one condition. */
const over = (b: number[], l: number[]): [number, number] => { let a = 0, c = 0; for (let v = 0; v < STEPS; v++) if (b[v]) for (let i = 0; i < STEPS; i++) if (l[i]) { const d = v - i; if (d <= 0) a += b[v] * l[i]; else if (d === 1) c += b[v] * l[i]; } return [a, a + c]; };
export function expected(b: number[][], limits: number[][], base: number): number { let none = 1, one = 1; b.forEach((x, c) => { const [a, d] = over(x, limits[c]); none *= a; one *= d; }); return none * base + (one - none) * Math.min(1, base + MISS[1]) + (1 - one) * Math.min(1, base + MISS[2]); }
/** The best there is for them as far as is known: a programme, or what they would do anyway (-1). */
export function best(m: Mind, but?: { p: number; b: number[][] }): { act: number; risk: number } { let out = { act: -1, risk: m.person.rest }; for (const x of m.options) { const r = expected(but && but.p === x.p ? but.b : m.hold.get(x.p)!, m.limits, x.base); if (r < out.risk - 1e-12) out = { act: x.p, risk: r }; } return out; }
/** What each answer would leave of what is held, and how likely it is. */
function answers(m: Mind, q: Page, b: number[]): [number, number[]][] {
  const open = m.k.opens[q.kind as 'resmi' | 'haber'][q.c], was = m.w.programmes[q.p].hidden ? null : m.w.programmes[q.p].conds[q.c].was, out: [number, number[]][] = [[1 - open, b]];
  for (let x = 0; x < STEPS; x++) { const j = b.map((p, y) => p * said(q, x, y, was, m.k.right)), s = j.reduce((a, c) => a + c, 0); if (s > 1e-12) out.push([open * s, j.map((v) => v / s)]); } return out;
}
const said = (q: Page, x: number, y: number, was: number | null, right: number) => (q.kind === 'resmi' || was === null ? Number(x === y) : x === y ? (y === was ? 1 : right) : x === was ? 1 - right : 0);
export function open(m: Mind, q: Page): void {
  m.opened.add(q.id); if (q.kind === 'dizin') { m.seen = true; m.w.programmes.forEach((g, p) => { if (g.hidden && near(g, m.person.tags)) { const b = hold(m, p); /* The list says how many days and when it closes. */ for (const c of [0, 1]) b[c] = zero(STEPS).map((_, i) => Number(i === g.conds[c].is)); m.hold.set(p, b); m.options.push({ p, base: m.person.base[p] }); } }); return; }
  const b = m.hold.get(q.p); if (!b || q.says === null || q.c < 0) return; const was = m.w.programmes[q.p].hidden ? null : m.w.programmes[q.p].conds[q.c].was, j = b[q.c].map((p, y) => p * said(q, q.says!, y, was, m.k.right)), s = j.reduce((a, c) => a + c, 0); if (s > 1e-12) b[q.c] = j.map((v) => v / s); else b[q.c] = zero(STEPS).map((_, i) => Number(i === q.says));
}
/** What they end up with, as things really stand. */
export const loss = (m: Mind, act = best(m).act): number => (act < 0 ? m.person.rest : costs(m.w.programmes[act], m.person.limits, m.options.find((x) => x.p === act)!.base));
/** What may be opened now: what belongs to a programme nobody has heard of can only be reached through the list. */
export const open_ = (m: Mind): Page[] => m.w.pages.filter((q) => !m.opened.has(q.id) && (q.p < AT_ONCE || m.hold.has(q.p)));
export const entropy = (b: number[]) => -b.reduce((s, p) => s + (p > 0 ? p * Math.log(p) : 0), 0);

// ─── Choosers ────────────────────────────────────────────────────────────────────────────────
export type Chooser = (m: Mind) => Page | null;
/** What knowing it is worth, less what it costs; with a look at what could be opened after it. */
export function worth(m: Mind, q: Page, two: boolean, base = best(m).risk): number {
  if (q.kind === 'dizin') return m.seen ? -COST : m.k.list[BIN(base)]; const b = m.hold.get(q.p); if (!b || q.c < 0) return -COST; let after = 0;
  for (const [p, x] of answers(m, q, b[q.c])) { const nb = b.map((y, c) => (c === q.c ? x : y)), r = best(m, { p: q.p, b: nb }).risk; let more = 0; if (two && x !== b[q.c]) { const had = m.hold.get(q.p)!; m.hold.set(q.p, nb); m.opened.add(q.id); for (const n of open_(m)) if (n.kind === 'resmi' && m.hold.has(n.p)) more = Math.max(more, worth(m, n, false, r)); m.opened.delete(q.id); m.hold.set(q.p, had); } after += p * (r - more); } return base - after - COST;
}
export const value = (o: { two?: boolean; list?: boolean; stop?: boolean } = {}): Chooser => (m) => { let out: Page | null = null, top = o.stop === false ? -Infinity : 1e-9; const base = best(m).risk; for (const q of open_(m)) { if (q.kind === 'dizin' ? o.list === false : !m.hold.has(q.p) || q.c < 0) continue; const v = worth(m, q, o.two !== false, base); if (v > top) { top = v; out = q; } } return out; };
const words = (m: Mind) => ({ names: new Set(m.options.map((x) => x.p)), tags: new Set(m.person.tags), conds: new Set(CONDS.map((_, c) => c).filter((c) => m.person.heard[c] !== null)) });
/** Okapi BM25 over names, subjects and the words of the conditions they have spoken of, with what is fresh a little ahead. */
export function bm25(m: Mind, q: Page): number { const w = words(m), n = m.w.pages.length, long = 130, idf = (f: number) => Math.log(1 + (n - f + 0.5) / (f + 0.5)), tf = 2.2 / (1 + 1.2 * (0.25 + 0.75 * (q.words / long))); let s = 0; if (q.p >= 0 && w.names.has(q.p)) s += idf(m.w.pages.filter((x) => x.p === q.p).length) * tf; for (const t of q.tags) if (w.tags.has(t)) s += idf(m.w.pages.filter((x) => x.tags.includes(t)).length) * tf; if (q.c >= 0 && w.conds.has(q.c)) s += idf(m.w.pages.filter((x) => x.c === q.c).length) * tf; return s; }
const top = (f: (m: Mind, q: Page) => number): Chooser => (m) => open_(m).reduce<[number, Page | null]>((a, q) => { const v = f(m, q); return v > a[0] ? [v, q] : a; }, [-Infinity, null])[1];
export const fresh = (q: Page, half: number) => 2 ** (-q.days / half);
export const byWords: Chooser = top((m, q) => bm25(m, q) * (0.7 + 0.3 * fresh(q, 14)));
/** The guide's section 4.5, as it stands there. */
export const byScore: Chooser = top((m, q) => { const e = Number(m.hold.has(q.p)), t = q.tags.filter((x) => m.person.tags.includes(x)).length / 3, c = q.c >= 0 && m.person.heard[q.c] !== null ? 1 : 0, u = q.c === 1 && e ? [1, 1, 0.7, 0.3, 0.3][Math.round(m.hold.get(q.p)![1].reduce((s, p, i) => s + p * i, 0))] : 0; return (0.45 * e + 0.35 * t + 0.2 * c) * (q.kind === 'resmi' ? 1 : 0.4) * (0.5 * (e ? 0.9 : 0.3) + 0.3 * fresh(q, 7) + 0.2 * u); });
export const byDoubt: Chooser = top((m, q) => (m.hold.has(q.p) && q.c >= 0 ? entropy(m.hold.get(q.p)![q.c]) * m.k.opens[q.kind as 'resmi'][q.c] : -1));
export const byChance = (r: () => number): Chooser => (m) => { const l = open_(m); return l[Math.floor(r() * l.length)]; };
/** What a straight line can be told of a page and of where things stand. It knows as much of the choice as the sums do. */
export function signs(m: Mind, q: Page): number[] {
  const b = m.hold.get(q.p), now = best(m), x = m.options.find((y) => y.p === q.p), e = b && x ? expected(b, m.limits, x.base) : 1, [fit] = b && q.c >= 0 ? over(b[q.c], m.limits[q.c]) : [0], h = b && q.c >= 0 ? entropy(b[q.c]) : 0, inn = Number(!!b && q.c >= 0), res = Number(q.kind === 'resmi') * inn, mine = Number(now.act === q.p) * inn, gap = inn * Math.min(1, e - now.risk);
  return [1, inn, res, Number(q.kind === 'dizin' && !m.seen), Number(q.kind === 'dizin' && !m.seen) * now.risk, bm25(m, q) / 10, inn * h, inn * fit * (1 - fit), res * fit * (1 - fit), mine, mine * fit * (1 - fit), mine * now.risk, gap, gap * res, inn * (1 - mine) * now.risk, inn * (1 - mine) * now.risk * fit, inn * (1 - mine) * now.risk * fit * (1 - fit), inn * h * Math.exp(-3 * gap), res * fit * (1 - fit) * Math.exp(-3 * gap), ...CONDS.map((_, c) => inn * Number(q.c === c))];
}
export const byLine = (weights: number[], least = COST): Chooser => (m) => { let out: Page | null = null, best_ = least; for (const q of open_(m)) { const v = signs(m, q).reduce((s, x, i) => s + x * weights[i], 0); if (v > best_) { best_ = v; out = q; } } return out; };
/** The same line, told as well what the sums make of the page: it learns where they are wrong. */
export const mended = (m: Mind, q: Page): number[] => { const mine = q.kind === 'dizin' || (m.hold.has(q.p) && q.c >= 0), a = mine ? worth(m, q, false) + COST : 0, b = mine ? worth(m, q, true) + COST : 0; return [...signs(m, q), a, b, a * Number(q.kind === 'resmi')]; };
export const byMended = (weights: number[], least = COST): Chooser => (m) => { let out: Page | null = null, best_ = least; for (const q of open_(m)) { if (q.kind !== 'dizin' && !m.hold.has(q.p)) continue; const v = mended(m, q).reduce((s, x, i) => s + x * weights[i], 0); if (v > best_) { best_ = v; out = q; } } return out; };
/** Least squares held back by `l`. */
export function ridge(X: number[][], y: number[], l: number): number[] { const n = X[0].length, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === j && i ? l : i === j ? 1e-6 : 0))); X.forEach((x, r) => { for (let i = 0; i < n; i++) if (x[i]) { for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; A[i][n] += x[i] * y[r]; } }); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } } return A.map((r, i) => r[n] / r[i]); }
/** One person, one way of choosing, at most so many pages. `pick` chooses by one mind and `keep` decides by another, for whoever is given somebody else's limits to choose by. */
export function go(keep: Mind, choose: Chooser, most: number, pick: Mind = keep): { loss: number; asked: number; pages: Page[] } { const pages: Page[] = []; for (let i = 0; i < most; i++) { const q = choose(pick); if (!q) break; open(keep, q); if (pick !== keep) open(pick, q); pages.push(q); } return { loss: loss(keep) + COST * pages.length, asked: pages.length, pages }; }
