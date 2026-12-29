/**
 * Those close to them have a life too (C181): a new job, another home, another city, each as often as it comes to people of their age and
 * country, by dice of their own in every world. What they do is theirs. Nobody asks why, no reason or feeling is given to them, and nothing
 * bad ever happens to anybody by name: that is only here where it was told, and then not as something open.
 *
 * What it changes for whoever the world belongs to is what was found to change (`_local/research/yasayan`, note 2): somebody who moved away
 * is not at the table any more. That a friend's mood, a friend's new job or a friend's parting passes on to them was looked for in people
 * put together by lot, and not found, so it is not here.
 */
import type { Close, Ground, Hinge, Line, Spot, Which } from './hinges';
import { cellOf, landOf, SOURCES, type Base, type Land, type Said } from './rates';
import { either } from './tongue';

export type Own = 'is' | 'sehir' | 'ev';
type Deed = { id: Own; tag: string; at: Spot; src: (x: Close, l: Land) => Said; base: (x: Close, l: Land) => Base; /** Out of a hundred in a month. */ rate: (x: Close, l: Land) => number; name: (who: string) => string; says: ((who: string) => [string, string])[] };
/** Of somebody of the family whose age was not said nobody can tell whether it is a father near his pension or a sister of twenty. */
const kin = (x: Close) => x.tie === 'aile' && x.age === undefined, old = (x: Close) => x.age ?? 28, by = (x: Close, young: number, grown: number, late: number) => (old(x) < 25 ? young : old(x) < 50 ? grown : late);
/** Whoever begins somewhere came from another job in two of three; in Türkiye and in the Union as one all who began were counted themselves (Eurostat, three months in it or less). */
const BEGAN = 1.5, counted = (l: Land) => l === 'TR' || l === 'EU', at = (id: string, x: Close, l: Land) => cellOf(id, { land: l, age: old(x) });
export const DEEDS: Deed[] = [
  { id: 'is', tag: either('New job', 'Yeni iş'), at: 'kafe', src: (x, l) => (counted(l) ? SOURCES.lfs : at('degisti', x, l).src), base: (x, l) => (counted(l) ? 'olcum' : 'odunc'), rate: (x, l) => (x.does === 'okul' || x.tie === 'hoca' || old(x) > 62 || kin(x) ? 0 : (l === 'TR' ? by(x, 7.7, 2.25, 1.6) : l === 'EU' ? by(x, 4.8, 1.12, 0.47) : 100 * BEGAN * at('degisti', x, l).v) * (x.does === 'is' ? 1 : 0.65)), name: (w) => either(`${w} started a new job`, `${w} yeni bir işe başladı`),
    says: [(w) => [either(`${w} said they had started a new job, and told you all about the first day.`, `${w} yeni bir işe başladığını söyledi, ilk gününü uzun uzun anlattı.`), either(`${w} settled into the new job, you see each other as often as before.`, `${w} yeni işine alıştı, eskisi kadar sık görüşüyorsunuz.`)], (w) => [either(`${w} called, they have changed jobs, you spoke briefly.`, `${w} aradı, işini değiştirmiş, kısa konuştunuz.`), either(`You sat down with ${w} for the first time since the new job.`, `${w} ile yeni işinden sonra ilk kez oturdunuz.`)]] },
  { id: 'sehir', tag: either('Another city', 'Başka şehir'), at: 'iskele', src: (x, l) => at('sehir', x, l).src, base: (x, l) => at('sehir', x, l).base, rate: (x, l) => (x.far || x.tie === 'es' || x.tie === 'hoca' || kin(x) ? 0 : 100 * at('sehir', x, l).v), name: (w) => either(`${w} moved to another city`, `${w} başka bir şehre taşındı`),
    says: [(w) => [either(`${w} moved to another city, you were there when they left.`, `${w} başka bir şehre taşındı, giderken yanındaydın.`), either(`You and ${w} talk on the phone now, their seat at the table is empty.`, `${w} ile artık telefonda konuşuyorsunuz, masadaki yeri boş.`)]] },
  { id: 'ev', tag: either('New home', 'Yeni ev'), at: 'ev', src: (x, l) => at('ev', x, l).src, base: (x, l) => at('ev', x, l).base, rate: (x, l) => (x.far || x.tie === 'es' || x.tie === 'hoca' || x.tie === 'ev' || kin(x) ? 0 : 100 * at('ev', x, l).v), name: (w) => either(`${w} moved to a new home`, `${w} yeni bir eve taşındı`),
    says: [(w) => [either(`${w} moved to a new home in the same city, you carried one of the boxes.`, `${w} aynı şehirde yeni bir eve taşındı, bir koliyi de sen taşıdın.`), either(`${w} invited you to the new home, you came back late.`, `${w} seni yeni evine çağırdı, akşam geç döndün.`)]] },
];
export const deed = (id: string) => DEEDS.find((d) => d.id === id)!;
/** What the reader wrote for one of them: how it would go, never that it does. */
export type Lines = Record<string, { day: Line; after: Line }>;
export const keyOf = (name: string, id: Own) => name + '=' + id;

/** Those who have a life of their own in these worlds: whoever is close and grown up. Children are not moved about. */
export function closeOf(g: Ground): Close[] {
  const young = new Set(g.young ?? []), have = new Set<string>(), all: Close[] = [...(g.close ?? []), ...(g.mate ? [{ name: g.mate, tie: 'es' as const }] : []), ...g.near.map((name) => ({ name, tie: 'arkadas' as const }))];
  return all.filter((x) => !young.has(x.name) && (x.age ?? 20) >= 18 && !have.has(x.name) && !!have.add(x.name)).map((x) => (x.name === g.mate ? { ...x, tie: 'es' as const } : x)).slice(0, 6);
}
/** What may come of whom: not what is open for them already, for that has its own day and its own two ways. */
export function mayOf(g: Ground, list: (Pick<Hinge, 'whose' | 'sort'> & Partial<Pick<Hinge, 'by' | 'with'>>)[]): { x: Close; d: Deed; m: number }[] {
  const land = landOf(g.land ?? ''), first = (s: string) => s.split(/\s+/)[0].toLocaleLowerCase('tr-TR'), /* Where it is not said what kind of thing it is, none of it comes by chance as well: somebody who waits to hear from one firm does not start at another in between. */ busy = (x: Close, d: Deed) => list.some((h) => (h.whose ? first(h.whose) === first(x.name) : h.by === 'baska' && x.tie === 'es' && !h.sort && !!h.with?.some((n) => first(n) === first(x.name))) && (!h.sort || (d.id === 'is' ? h.sort === 'isdegisme' || h.sort === 'isegirme' || h.sort === 'basvuru' || h.sort === 'isbirakma' || h.sort === 'iskurma' : h.sort === 'tasinma' || h.sort === 'birlikte')));
  return closeOf(g).flatMap((x) => DEEDS.flatMap((d) => { const m = busy(x, d) ? 0 : d.rate(x, land) / 100; return m > 0 ? [{ x, d, m }] : []; }));
}
/** Some people move and change often and some hardly ever: every world takes its own, twice as many half as often. */
const SHAPE = 2;
/** In how many worlds it has come to pass by so many weeks. */
export const shareOf = (m: number, weeks: number) => 1 - (1 + (m * weeks * 12) / 52 / SHAPE) ** -SHAPE;
export type Deeds = { who: string; id: Own; day: number }[];
/** What those close to them do in one world within a year. `die` is a number between nothing and one, for each asking of it. */
export function deeds(may: ReturnType<typeof mayOf>, die: (i: number) => number): Deeds {
  const own = new Map<string, number>(), out: Deeds = [];
  may.forEach(({ x, d, m }, i) => { let g = own.get(x.name); if (g === undefined) { g = -Math.log(1 - die(200 + own.size * 2)) - Math.log(1 - die(201 + own.size * 2)); own.set(x.name, g); } const t = -Math.log(1 - die(i)) / ((m * 12 * g) / SHAPE) ; if (t < 1) out.push({ who: x.name, id: d.id, day: Math.max(2, Math.floor(t * 364)) }); });
  return out.sort((a, b) => a.day - b.day);
}
/** From when somebody is not there any more: they moved by themselves, or what they had been weighing went that way. */
export function away(d: Deeds, told: { x: Hinge; side: Which; day: number }[]): Map<string, number> {
  const out = new Map(d.filter((e) => e.id === 'sehir').map((e) => [e.who, e.day] as const)); for (const t of told) if (t.x.whose && t.x.sort === 'tasinma' && t.side === t.x.does) out.set(t.x.whose, Math.min(t.day, out.get(t.x.whose) ?? Infinity)); return out;
}
