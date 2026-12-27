/**
 * A COMPANY'S MEMORY (C152): who is where in it, and which of them somebody means. No secrets and no server in here; both sides use it.
 *
 * Everybody keeps a memory of their own that nobody else in the company can open. The company knows only what was told to it: who is in
 * which unit, what they do, and what somebody told their unit or everybody on purpose.
 */
export interface Unit { id: string; name: string; /** The unit it is part of. */ in?: string }
/**
 * One thing a sentence says that a delivery can be counted from (C163), in the teller's own words: `long` for how long, `when` for the day.
 * teslim: promised for that day. is: work to be done. kalan: that much of it is left. bitti: done, or that much of it. gun: so long a day they can give.
 * yok: not there. bekle: waiting for somebody outside. ek: asked for on top; ekal: taken in, ekayri: apart and later, ekyok: not at all. verildi: handed over. iptal: called off.
 * birlikte: how long that work takes if they sit down together first. ucret: what an hour of them costs. gider: money that leaves the till.
 */
export const LINES = ['teslim', 'is', 'kalan', 'bitti', 'gun', 'yok', 'bekle', 'ek', 'ekal', 'ekayri', 'ekyok', 'verildi', 'iptal', 'birlikte', 'ucret', 'gider'] as const;
export interface Line { sort: (typeof LINES)[number]; deal: string; what: string; /** "ben", a name, a unit, or nobody. */ who: string; long: string; when: string; /** What has to be done before it. */ after: string; quote: string }
/** What a second listener made of everything heard up to a saying (C165): `from` the sayings it was given, `yes` and `no` marks of the sentences that were asked of, without a word of them. */
export interface Again { from: string[]; yes: string; no: string }
export interface Told { id: string; text: string; at: number; /** The unit it was told to; everybody where there is none. */ unit: string | null; /** What whoever reads heard in it, where the company lets its words be read. */ work?: Line[]; again?: Again }
export interface Mate { id: string; name: string; unit: string | null; role: string; lead?: boolean; told: Told[] }
export interface Company { id: string; name: string; owner: string; units: Unit[]; people: Mate[]; /** Only whoever runs it is told the code. */ code?: string; /** Whoever runs it said that what is told may be read by the reader, so that deliveries are heard better. */ reads?: boolean }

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
export const seen = (c: Company, who: string): Company => {
  const own = c.people.find((m) => m.id === who), people = c.people.map((m) => ({ ...m, told: own ? m.told.filter((t) => hears(c, own, m.id, t)) : [] })), here = new Set(people.flatMap((m) => m.told.map((t) => t.id)));
  // What was made of several sayings together is for whoever hears all of them, and is gone as soon as one of them is taken back.
  return { ...c, code: who === c.owner ? c.code : undefined, people: people.map((m) => ({ ...m, told: m.told.map((t) => { if (!t.again || t.again.from.every((id) => here.has(id))) return t; const { again: _, ...rest } = t; return rest; }) })) };
};
/** Of what somebody may hear, only what everybody hears whom they are about to tell something: what is written beside their words must not name what a listener was never told. */
export const shared = (c: Company, who: string, all: boolean): Company => { const own = seen(c, who), to = all ? null : (c.people.find((m) => m.id === who)?.unit ?? null); return { ...own, people: own.people.map((m) => ({ ...m, told: m.told.filter((t) => t.unit === null || t.unit === to) })) }; };
export const unitName = (c: Pick<Company, 'units'>, id: string | null) => c.units.find((u) => u.id === id)?.name ?? '';
/** "Finans, bütçe" */
export const place = (c: Pick<Company, 'units'>, m: Pick<Mate, 'unit' | 'role'>) => [unitName(c, m.unit), m.role].filter(Boolean).join(', ');

export type Meant = { one: Mate } | { some: Mate[] } | null;
const endings = /^(?:y?[ıiuüae]|[dt][ae]n?|n?[ıiuü]n|y?l[ae]|l[ae]r\p{L}{0,4}|[dt][ae]ki\p{L}{0,3}|s[ıiuü]\p{L}{0,3}|n[ae])?$/u;
const said = (words: string[], name: string) => { const parts = fold(name).split(' ').filter((w) => w.length > 2).map((w) => (w.length > 6 ? w.replace(/l[ae]r[ıi]?$/, '') : w)); return parts.length > 0 && parts.every((part) => words.some((w) => w.startsWith(part.slice(0, Math.max(4, part.length - 1))) && (w.length <= part.length || endings.test(w.slice(part.length))))); };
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
const first = (m: Pick<Mate, 'name'>) => fold(m.name).split(' ')[0];
const parts = (text: string) => text.split(/(?<=[.!?…])\s+|\n+/u).filter(Boolean);
/** Whom somebody spoke of, and in which sentence: only where it is clear who is meant. */
export function named(c: Company, teller: string, text: string): { mate: Mate; line: string }[] {
  const names = [...new Set(c.people.filter((m) => m.id !== teller).map((m) => first(m)))].filter((n) => n.length > 1), out: { mate: Mate; line: string }[] = [];
  for (const line of parts(text)) {
    const words = fold(line).split(' ');
    for (const n of names) {
      if (!words.some((w) => w === n || (w.startsWith(n) && endings.test(w.slice(n.length))))) continue;
      const full = c.people.find((m) => m.id !== teller && first(m) === n && fold(m.name).includes(' ') && fold(line).includes(fold(m.name))), who = full ? { one: full } : meant(c, teller, n, line);
      if (who && 'one' in who && !out.some((o) => o.mate.id === who.one.id && o.line === line)) out.push({ mate: who.one, line });
    }
  }
  return out;
}
export interface Word { by: Mate; told: Told; /** What of it is about them; all of it where it is their own. */ line: string }
/** What the company knows of what somebody does: what they told, and what others told of them. The newest first. */
export function doing(c: Company, who: string): Word[] {
  return c.people.flatMap((by) => by.told.flatMap((told): Word[] => (by.id === who ? [{ by, told, line: told.text }] : named(c, by.id, told.text).filter((x) => x.mate.id === who).map((x) => ({ by, told, line: x.line }))))).sort((a, b) => b.told.at - a.told.at);
}
/** Everything told in it, the newest first. */
export const feed = (c: Company): Word[] => c.people.flatMap((by) => by.told.map((told) => ({ by, told, line: told.text }))).sort((a, b) => b.told.at - a.told.at);
/** "Ece ne yapıyor?", "finansta ne oldu?": what the company can say to that, by whom or what it names. */
export function about(c: Company, asker: string, q: string): { title: string; under: string; words: Word[] }[] {
  const words = fold(q).split(' ').filter(Boolean), out: { title: string; under: string; words: Word[] }[] = [], add = (m: Mate) => { if (!out.some((o) => o.title === m.name && o.under === place(c, m))) out.push({ title: m.name, under: place(c, m), words: doing(c, m.id).slice(0, 5) }); };
  for (const n of new Set(c.people.filter((m) => m.id !== asker).map(first))) { if (n.length < 2 || !words.some((w) => w === n || (w.startsWith(n) && endings.test(w.slice(n.length))))) continue; const who = meant(c, asker, n, q); if (who) for (const m of 'one' in who ? [who.one] : who.some) add(m); }
  if (!out.length) for (const u of c.units) if (said(words, u.name)) { const in_ = c.people.filter((m) => above(c.units, m.unit).includes(u.id)); out.push({ title: u.name, under: in_.length + ' kişi', words: feed({ ...c, people: in_ }).slice(0, 8) }); }
  return out;
}
/** The units as they were said in one line: "Finans, Satış, Ürün: mobil, web; Hukuk". */
export function unitsIn(text: string): { name: string; in?: string }[] {
  const out: { name: string; in?: string }[] = [], tidy = (x: string) => { const s = x.replace(/[<>{}\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40); return s && s[0].toLocaleUpperCase('tr-TR') + s.slice(1); }, put = (name: string, up?: string) => { if (name && !out.some((o) => fold(o.name) === fold(name) && o.in === up)) out.push({ name, ...(up ? { in: up } : {}) }); };
  for (const part of text.split(/[;\n]/)) { const at = part.indexOf(':'); if (at < 0) { for (const x of part.split(',')) put(tidy(x)); continue; } const before = part.slice(0, at).split(','), up = tidy(before.pop() ?? ''); for (const x of before) put(tidy(x)); put(up); for (const x of part.slice(at + 1).split(',')) put(tidy(x), up || undefined); }
  return out.slice(0, 40);
}
