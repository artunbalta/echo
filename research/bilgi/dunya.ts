/**
 * A made-up world of programmes, pages and people, all of it out of one seed (PLAN.md). Values are steps from 0 to 4: how many days on the spot, how early
 * it closes, how soon it begins, what it costs. Somebody can go up to their own step in each. `matched` is the world the sums take for granted; the
 * other one changes at hidden speeds, mishears people and has days on which much changes at once.
 */
export const CONDS = ['gun', 'tarih', 'baslangic', 'ucret'] as const, STEPS = 5, TAGS = 20, AT_ONCE = 12, HIDDEN = 3;
export type Rng = () => number;
export const rng = (seed: number): Rng => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const pick = (r: Rng, p: number[]): number => { let u = r() * p.reduce((s, x) => s + x, 0); for (let i = 0; i < p.length; i++) if ((u -= p[i]) < 0) return i; return p.length - 1; };
const some = (r: Rng, n: number, of: number): number[] => { const a = Array.from({ length: of }, (_, i) => i); for (let i = 0; i < n; i++) { const j = i + Math.floor(r() * (of - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const normal = (r: Rng) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
/** `was` is what was last seen of it, `age` how many days ago; `is` how it stands. */
export type Cond = { was: number | null; age: number; is: number; moved: number };
export type Programme = { tags: number[]; conds: Cond[]; hidden: boolean };
export type Kind = 'resmi' | 'haber' | 'baska' | 'dizin';
/** `says` is what opening it brings: a value, or nothing. No chooser may look at it before it has opened the page. */
export type Page = { id: number; kind: Kind; p: number; c: number; tags: number[]; days: number; words: number; says: number | null };
export type Person = { tags: number[]; limits: number[]; /** As it was heard; nothing where it was never said. */ heard: (number | null)[]; options: { p: number; base: number }[]; rest: number; /** What a programme not yet known would cost them otherwise. */ base: number[] };
export type World = { programmes: Programme[]; pages: Page[]; people: Person[] };
const SPEED = [0.006, 0.02, 0.01, 0.015], VALUES = [0.15, 0.25, 0.3, 0.2, 0.1], LIMITS = [0, 0.2, 0.35, 0.3, 0.15], OPENS = [0.9, 0.85, 0.75, 0.7];
export function world(seed: number, matched: boolean, people = 10): World {
  const r = rng(seed), shock = !matched && r() < 0.3 ? 1 + Math.floor(r() * 30) : -1;
  const programmes = Array.from({ length: AT_ONCE + HIDDEN }, (_, i): Programme => ({ hidden: i >= AT_ONCE, tags: some(r, 3, TAGS), conds: CONDS.map((_, c): Cond => {
    const was = pick(r, VALUES), age = 1 + Math.floor(r() * 60), speed = SPEED[c] * (matched ? 1 : Math.exp(0.8 * normal(r) - 0.32)); let when = -Math.log(1 - r()) / speed; if (shock >= 0 && shock < age && r() < 0.3) when = Math.min(when, age - shock);
    const moves = when < age, by = (r() < 0.8 ? 1 : 2) * (r() < 0.5 ? -1 : 1), to = Math.min(STEPS - 1, Math.max(0, was + by)), is = moves ? (to === was ? Math.min(STEPS - 1, Math.max(0, was - by)) : to) : was; return { was: r() < 0.25 ? null : was, age, is, moved: moves ? Math.max(0, Math.floor(age - when)) : age + Math.floor(r() * 60) };
  }) })), pages: Page[] = []; const add = (p: Omit<Page, 'id'>) => pages.push({ id: pages.length, ...p });
  programmes.forEach((g, p) => g.conds.forEach((k, c) => {
    const rate = Math.min(0.98, Math.max(0.2, OPENS[c] + (matched ? 0 : 0.15 * normal(r)))); add({ kind: 'resmi', p, c, tags: g.tags, days: k.moved, words: 60 + Math.floor(r() * 120), says: r() < rate ? k.is : null });
    const right = r() < 0.7; add({ kind: 'haber', p, c, tags: g.tags, days: Math.max(0, right ? k.moved - Math.floor(r() * 3) : k.moved + 5), words: 80 + Math.floor(r() * 200), says: r() < 0.6 ? (right || k.was === null ? k.is : k.was) : null });
  }));
  // Much read, much shared, and of no use to anybody's choice; half of them name a programme.
  for (let i = 0; i < 24; i++) { const p = r() < 0.5 ? Math.floor(r() * AT_ONCE) : -1; add({ kind: 'baska', p, c: -1, tags: p >= 0 ? programmes[p].tags : some(r, 3, TAGS), days: Math.floor(r() * 10), words: 30 + Math.floor(r() * 80), says: null }); }
  add({ kind: 'dizin', p: -1, c: -1, tags: some(r, 6, TAGS), days: Math.floor(r() * 14), words: 200, says: null });
  return { programmes, pages, people: Array.from({ length: people }, (): Person => {
    const tags = some(r, 5, TAGS), limits = CONDS.map(() => pick(r, LIMITS)), near = programmes.map((g, p) => [g.hidden ? -1 : g.tags.filter((t) => tags.includes(t)).length + r(), p] as const).sort((a, b) => b[0] - a[0]);
    return { tags, limits, heard: limits.map((l) => (matched ? l : r() < 0.1 ? null : r() < 0.15 / 0.9 ? Math.min(4, Math.max(1, l + (r() < 0.5 ? -1 : 1))) : l)), options: near.slice(0, 1 + Math.floor(r() * 3)).map(([, p]) => ({ p, base: 0.25 * r() })), rest: 0.25 + 0.3 * r(), base: programmes.map(() => 0.25 * r()) };
  }) };
}
/** What a programme costs somebody, as things really stand: a step over what they can do is worse than doing something else, two are as good as not going. */
export const MISS = [0, 0.6, 1];
export const costs = (g: Programme, limits: number[], base: number): number => Math.min(1, base + MISS[Math.min(2, Math.max(0, ...g.conds.map((k, c) => k.is - limits[c])))]);
/** Whether a programme on the list of new ones would be anything for them. */
export const near = (g: Programme, tags: number[]) => g.tags.some((t) => tags.includes(t));
