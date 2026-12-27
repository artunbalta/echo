/**
 * A COMPANY'S MEMORY (C152): who is where in it, and which of them somebody means. No secrets and no server in here; both sides use it.
 *
 * Everybody keeps a memory of their own that nobody else in the company can open. The company knows only what was told to it: who is in
 * which unit, what they do, and what somebody told their unit or everybody on purpose.
 */
export interface Unit { id: string; name: string; /** The unit it is part of. */ in?: string }
export interface Told { id: string; text: string; at: number; /** The unit it was told to; everybody where there is none. */ unit: string | null }
export interface Mate { id: string; name: string; unit: string | null; role: string; lead?: boolean; told: Told[] }
export interface Company { id: string; name: string; owner: string; units: Unit[]; people: Mate[]; /** Only whoever runs it is told the code. */ code?: string }

const fold = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i').replace(/['’`]\p{L}*/gu, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
/** A unit and every unit it is inside of, the nearest first. */
export function above(units: Unit[], id: string | null): string[] {
  const out: string[] = [];
  for (let at = id; at && !out.includes(at); at = units.find((u) => u.id === at)?.in ?? null) if (units.some((u) => u.id === at)) out.push(at);
  return out;
}
/** Whether one unit is in the same line as another: itself, inside of it, or around it. */
export const inLine = (units: Unit[], a: string | null, b: string | null) => !!a && !!b && (above(units, a).includes(b) || above(units, b).includes(a));
/** Who hears what was told: everybody, or the unit it was told to, with the units inside of it and the ones it is inside of. Whoever told it always does. */
export const hears = (c: Pick<Company, 'units'>, who: Pick<Mate, 'id' | 'unit'>, by: string, t: Told) => who.id === by || t.unit === null || inLine(c.units, who.unit, t.unit);
/** The company as one of its people may see it. */
export const seen = (c: Company, who: string): Company => { const own = c.people.find((m) => m.id === who); return { ...c, code: who === c.owner ? c.code : undefined, people: c.people.map((m) => ({ ...m, told: own ? m.told.filter((t) => hears(c, own, m.id, t)) : [] })) }; };
export const unitName = (c: Pick<Company, 'units'>, id: string | null) => c.units.find((u) => u.id === id)?.name ?? '';
/** "Finans, bütçe" */
export const place = (c: Pick<Company, 'units'>, m: Pick<Mate, 'unit' | 'role'>) => [unitName(c, m.unit), m.role].filter(Boolean).join(', ');

export type Meant = { one: Mate } | { some: Mate[] } | null;
const endings = /^(?:y?[ıiuüae]|[dt][ae]n?|n?[ıiuü]n|y?l[ae]|l[ae]r\p{L}{0,4}|[dt][ae]ki\p{L}{0,3}|s[ıiuü]\p{L}{0,3}|n[ae])?$/u;
const said = (words: string[], name: string) => { const parts = fold(name).split(' ').filter((w) => w.length > 2); return parts.length > 0 && parts.every((part) => words.some((w) => w.startsWith(part.slice(0, Math.max(4, part.length - 1))) && (w.length <= part.length || endings.test(w.slice(part.length))))); };
/**
 * Which of the company's people a name in a sentence is. A full name is theirs. A first name shared by several is whoever's unit or work the
 * sentence speaks of ("bütçeyi Artun gönderdi"); then whoever sits in the teller's own unit; and where that does not settle it, nobody is
 * picked: it is asked. The teller is never meant by their own name.
 */
export function meant(c: Company, teller: string, name: string, sentence = ''): Meant {
  const key = fold(name), others = c.people.filter((m) => m.id !== teller);
  if (key.length < 2) return null;
  const whole = others.filter((m) => fold(m.name) === key), first = others.filter((m) => { const n = fold(m.name); return n === key || n.startsWith(key + ' ') || key.startsWith(n + ' '); }), all = whole.length ? whole : first;
  if (all.length < 2) return all.length ? { one: all[0] } : null;
  const words = fold(sentence).split(' ').filter(Boolean), own = c.people.find((m) => m.id === teller)?.unit ?? null;
  const score = (m: Mate) => above(c.units, m.unit).reduce((s, u) => s + (said(words, unitName(c, u)) ? 4 : 0), 0) + (m.role && fold(m.role).split(' ').some((w) => w.length > 3 && said(words, w)) ? 3 : 0) + Math.min(2, new Set(m.told.flatMap((t) => fold(t.text).split(' ')).filter((w) => w.length > 5 && w !== key && words.includes(w))).size);
  const ranked = all.map((m) => ({ m, s: score(m) })).sort((a, b) => b.s - a.s);
  if (ranked[0].s > ranked[1].s) return { one: ranked[0].m };
  const near = all.filter((m) => own && m.unit === own), line = all.filter((m) => inLine(c.units, own, m.unit));
  if (ranked[0].s === 0) { if (near.length === 1) return { one: near[0] }; if (!near.length && line.length === 1) return { one: line[0] }; }
  return { some: ranked.filter((r) => r.s === ranked[0].s).map((r) => r.m) };
}
