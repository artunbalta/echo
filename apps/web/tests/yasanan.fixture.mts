/** Invented people for the engine's bars; nobody here is real. */
import type { Ground, Hinge, Side, Spot } from '../src/app/(village)/dashboard/hinges';
import { inOrder, type Plan } from '../src/app/(village)/dashboard/worlds';
import { monthsFrom } from '../src/app/(village)/dashboard/hinges';
export const NOW = +new Date(2026, 11, 29, 10);
export const side = (name: string, then: string, at: Spot, more: Partial<Side> = {}): Side => ({ name, then, at, ...more });
export const hinge = (id: string, when: string, p: number, more: Partial<Hinge> = {}): Hinge => ({ id, ask: id + ' olur mu?', by: 'baska', when, a: side(id + ' oldu', id + ' oldu.', 'is'), b: side(id + ' olmadı', id + ' olmadı.', 'ev'), p, shifts: [], with: [], why: '', first: '', bold: 0, work: 0, size: 2, on: [], ...more });
export const planOf = (ground: Partial<Ground>, list: Hinge[] = [], now = NOW): Plan => { const months = monthsFrom(now), g: Ground = { days: 'is', city: 'Ankara', pair: false, kids: 0, near: ['Lale', 'Cem', 'Rüya'], ...ground }; return { months, ground: g, home: g.city, away: '', pals: [], hinges: list.map((x) => ({ ...x, odds: x.p, comes: 1 })), order: inOrder(list, months), lean: { of: () => 0, n: 0, hit: 0 } }; };
