/**
 * The card of who somebody is (C147): what they told of their life, laid out under what it is about, and the days beside it. Nothing
 * on it is asked. Every line is a sentence of theirs, can be put right or taken away, and more can be said under any of it at any time.
 */
import { bits, breathe, clean, names } from './hear';
import { plain } from './life';
import { me, tieKey, uid, type Item, type Profile } from './memory';
import { several, withoutItem } from './journal';
import { past, TOPICS, type Topic } from './past';
import { aboutIn } from './toldIn';
import { SENTENCE } from './stops';
import { either, tongue } from './tongue';

export type Shelf = Topic | 'hikaye';
export const SHELVES: { id: Shelf; name: string; empty: string }[] = [
  { id: 'kok', name: either('Where you come from', 'Nereden geldin'), empty: either('Where you were born, your family, the home you grew up in.', 'Doğduğun yer, ailen, büyüdüğün ev.') }, { id: 'okul', name: either('School', 'Okul'), empty: either('Where you studied, and what.', 'Okuduğun yerler, bölümün.') }, { id: 'is', name: either('What you do', 'Ne yapıyorsun'), empty: either('Your job, your project, what you work at.', 'İşin, projen, uğraştığın şey.') }, { id: 'kim', name: either('The people in your life', 'Hayatındakiler'), empty: either('Your friends, your family, who is what to whom.', 'Arkadaşların, ailen, kim kimin nesi.') },
  { id: 'istek', name: either('What you want', 'Ne istiyorsun'), empty: either('What you wish would happen.', 'Olsun dediğin şeyler.') }, { id: 'zor', name: either('What weighs on you', 'Ne zorluyor'), empty: either('What troubles you, what you cannot get done.', 'Canını sıkan, yapamadığın.') }, { id: 'hikaye', name: either('Your stories', 'Hikâyelerin'), empty: either('A memory that comes to mind.', 'Aklına gelen bir anı.') },
];
/** Where a sentence stands: which telling, and from where to where in it. */
export type Line = { part: number; from: number; to: number; text: string; at: number };
export type Part = { topic?: string; text: string; at: number };
export const partsOf = (story: Item): Part[] => (story.parts?.length ? story.parts : [{ text: story.text, at: Date.parse(story.at) || 0 }]);
const joined = (parts: Part[]) => parts.map((p) => p.text).join('\n\n');

const ABOUT: [Topic, RegExp][] = [
  ['kok', /\b(yasindayim|adim|ismim|yasiyorum|oturuyorum|tasindim|tasindik|dogdum|buyudum|dogma|cocuklug\w*|kucukken|memleket\w*|ailem\w*|aslen|(annem|babam|dedem|ninem|anneannem|babaannem)\b(?!.*\b(istiyorum|yapiyoruz)\b))\b/],
  ['kim', /\b(arkadas\w*|sevgili\w*|esim\w*|kardes\w*|ablam\w*|abim\w*|kuzen\w*|ortag\w*|tanistik|tanistim|birbiri\w*|dost\w*|ayrildik)\b/],
  ['okul', /\b(okul\w*|lise\w*|ilkokul\w*|ortaokul\w*|universite\w*|college|university|okudum|okudu|okuyorum|okuyor|okuyorlar|bolum\w*|ders\w*|sinav\w*|mezun\w*|sinif\w*|hocam\w*|doktora\w*|yuksek lisans\w*|kampus\w*|burs\w*|olimpiyat\w*)\b/],
  ['is', /\b(calisiyorum|calistim|sirket\w*|girisim\w*|startup\w*|uygulama\w*|proje\w*|staj\w*|isim|isimiz|isi\b|kurduk|kurdum|kuruyor\w*|musteri\w*|kullanici\w*|yatirim\w*|patron\w*|ofis\w*|yapiyoruz)\b/],
];
/** Every sentence of theirs under one heading: the one it was said under, or else the one it is about. */
export function shelves(story: Item | undefined): Record<Shelf, Line[]> {
  const out = Object.fromEntries(SHELVES.map((s) => [s.id, [] as Line[]])) as Record<Shelf, Line[]>; if (!story) return out;
  const posed = new Set((story.asks ?? []).map((a) => a.text)), parts = partsOf(story), p = past(joined(parts), new Date(story.at).getFullYear()), want = p.aims.map((a) => clean(a.quote)), hard = p.hard.map((h) => clean(h));
  parts.forEach((part, i) => {
    for (const m of part.text.matchAll(SENTENCE)) {
      const text = m[0].trim(), t = clean(text), k = t; if (t.length < 3 || posed.has(text)) continue; const line = { part: i, from: m.index, to: m.index + m[0].length, text, at: part.at };
      const id: Shelf = part.topic && part.topic in out ? (part.topic as Shelf) : hard.some((h) => h && k.includes(h)) ? 'zor' : tongue() === 'en' && aboutIn(text) ? aboutIn(text)! : want.some((w) => w.includes(k) || k.includes(w)) ? 'istek' : (ABOUT.find(([, r]) => r.test(t))?.[0] ?? (names(text).people.length ? 'kim' : 'hikaye')); out[id].push(line);
    }
  });
  return out;
}
/** The words themselves changed or taken out, everywhere else as it was. */
export function amend(p: Profile, l: Line, to: string): Profile {
  const story = p.items.find((n) => n.story); if (!story) return p; const parts = partsOf(story).map((x) => ({ ...x })), part = parts[l.part]; if (!part || part.text.slice(l.from, l.to) !== l.text) return p;
  part.text = (part.text.slice(0, l.from) + to.trim() + part.text.slice(l.to)).replace(/[ \t]{2,}/g, ' ').trim(); const left = parts.filter((x) => x.text), said = to.trim();
  if (!left.length) return withoutItem(p, story.id);
  // Whoever is no longer spoken of anywhere is let go with the sentence they stood in, and so is what it tied together; the new one is read.
  const now = ' ' + clean(joined(left)), was = ' ' + clean(l.text), others = p.items.filter((n) => n.id !== story.id), held = new Set(others.flatMap((n) => [...n.links, ...(n.ties ?? []).flatMap((t) => [t.a, t.b])]));
  const gone = new Set(others.filter((n) => { const as = [n.title, ...(n.aka ?? [])].map((x) => ' ' + clean(x)); return n.derived && !n.named && story.autoLinks?.includes(n.id) && !held.has(n.id) && !p.saved.includes(n.id) && as.some((x) => was.includes(x)) && !as.some((x) => now.includes(x)); }).map((n) => n.id)), stay = (xs?: string[]) => xs?.filter((x) => !gone.has(x));
  const next: Item = { ...story, parts: left, text: joined(left), links: stay(story.links)!, autoLinks: stay(story.autoLinks), ties: story.ties?.filter((t) => !same(t.quote, l.text) && !gone.has(t.a) && !gone.has(t.b)), ...(said ? { analysis: 'pending' as const, todo: [...(story.todo ?? []).filter((x) => x !== l.text), said] } : {}) };
  return { ...p, items: p.items.filter((n) => !gone.has(n.id)).map((n) => (n.id === story.id ? next : n)) };
}
const same = (a: string, b: string) => clean(a) === clean(b);
/** Something said later, under a heading or under none. */
export function added(story: Item, text: string, topic: string | undefined, at: number): Item { const parts = [...(story.text ? partsOf(story) : []), { text: text.trim(), at, ...(topic ? { topic } : {}) }]; return { ...story, parts, text: joined(parts) }; }

/** One of their people, places or things under the name they give it: written so in their words, never read otherwise again, and one with whatever already had that name. */
export function rename(p: Profile, id: string, name: string): Profile {
  const all = several(name); if (all.length > 1 && p.items.find((n) => n.id === id)?.kind === 'people') return divide(p, id, all);
  const node = p.items.find((n) => n.id === id), to = name.trim().slice(0, 80); if (!node || !to || node.title === to) return p;
  const someone = (x: string) => p.items.some((n) => n.id !== id && n.kind === node.kind && [n.title, ...(n.aka ?? [])].some((y) => plain(y) === plain(x) || plain(y).startsWith(plain(x) + ' ')));
  const wrong = [...new Set([node.title, ...(node.aka ?? []).filter((x) => !someone(x))])].filter((x) => x.length > 2 && !plain(to).split(' ').includes(plain(x)) && plain(x) !== plain(to)), twin = p.items.find((n) => n.id !== id && n.kind === node.kind && plain(n.title) === plain(to)), keep = twin?.id ?? id;
  const put = (s: string) => wrong.reduce((t, w) => t.replace(new RegExp(`(?<![\\p{L}\\d])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'gu'), to), s), at = (x: string) => (x === id ? keep : x), once = (xs: string[]) => [...new Set(xs.map(at))];
  const items = p.items.filter((n) => n.id !== id || !twin).map((n): Item => ({
    ...n, links: once(n.links).filter((x) => x !== n.id), autoLinks: n.autoLinks && once(n.autoLinks), ties: n.ties?.map((t) => ({ ...t, a: at(t.a), b: at(t.b), quote: put(t.quote) })).filter((t, i, all) => t.a !== t.b && all.findIndex((x) => (x.a === t.a && x.b === t.b) || (x.a === t.b && x.b === t.a)) === i),
    ...(n.id === keep ? { title: to, named: true as const, text: n.text || node.text, aka: [...new Set([...(n.aka ?? []), node.title, ...(node.aka ?? []), to])] } : {}),
    ...(n.story || n.kind === 'journal' ? respelt(n, put) : {}),
  }));
  return { ...p, items, saved: once(p.saved), fixes: [...(p.fixes ?? []).filter((f) => !wrong.includes(f.from)), ...wrong.map((from) => ({ from, to }))].slice(-200) };
}
/** Everything a page holds of what was said on it, under the right name: what stands on a sentence is known by the sentence, and would be lost with the old spelling. What it put on the calendar is put right where the calendar is made. */
export const respelt = (n: Item, put: (s: string) => string): Partial<Item> => ({
  text: put(n.text), parts: n.parts?.map((x) => ({ ...x, text: put(x.text) })), ...(n.autoTitle ? { title: put(n.title) } : {}), ...(n.todo ? { todo: n.todo.map(put) } : {}), ...(n.asks ? { asks: n.asks.map((x) => ({ ...x, text: put(x.text), why: put(x.why) })) } : {}),
  ...(n.hours ? { hours: n.hours.map((x) => ({ ...x, quote: put(x.quote), ...(x.who ? { who: put(x.who) } : {}), ...(x.what ? { what: put(x.what) } : {}) })) } : {}), ...(n.seals ? { seals: n.seals.map((x) => ({ ...x, text: put(x.text) })) } : {}),
});
/** One they took for two: everybody named, each with all the ties the one had, and with one another where they are said to be. */
function divide(p: Profile, id: string, names: string[]): Profile {
  const node = p.items.find((n) => n.id === id)!, from = node.title, to = names.length > 2 ? names.slice(0, -1).join(', ') + either(' and ', ' ve ') + names.at(-1) : names.join(either(' and ', ' ve ')), first = (n: string) => p.items.find((x) => x.id !== id && x.kind === 'people' && plain(x.title) === plain(n)), ids = names.map((n, i) => first(n)?.id ?? (i ? newId() : id)), on = (xs?: string[]) => xs && [...new Set(xs.flatMap((x) => (x === id ? ids : [x])))];
  const put = (s: string) => s.replace(new RegExp(`(?<![\\p{L}\\d])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'gu'), to), made = names.flatMap((title, i): Item[] => (first(title) ? [] : [{ ...node, id: ids[i], title, named: true, derived: true, aka: [title] }]));
  const items = p.items.filter((n) => n.id !== id).map((n): Item => ({ ...n, links: on(n.links)!, autoLinks: on(n.autoLinks), ties: n.ties?.flatMap((t) => (t.a === id ? ids.map((a) => ({ ...t, a, quote: put(t.quote) })) : t.b === id ? ids.map((b) => ({ ...t, b, quote: put(t.quote) })) : [t])).filter((t, i, all) => t.a !== t.b && all.findIndex((x) => tieKey(x.a, x.b) === tieKey(t.a, t.b)) === i), ...(n.story || n.kind === 'journal' ? respelt(n, put) : {}) }));
  return { ...p, items: [...made, ...items], fixes: [...(p.fixes ?? []).filter((f) => f.from !== from), { from, to }].slice(-200) };
}
/** It is nobody and nothing: gone, and not made again. */
export function drop(p: Profile, id: string): Profile {
  const node = p.items.find((n) => n.id === id); if (!node) return p; const off = (xs?: string[]) => xs?.filter((x) => x !== id), named = (s: string) => (' ' + clean(s.replace(/['’]/g, ' ')) + ' ').includes(' ' + clean(node.title) + ' ');
  return { ...p, not: [...new Set([...(p.not ?? []), node.title])], saved: off(p.saved)!, items: p.items.filter((n) => n.id !== id).map((n) => ({ ...n, links: off(n.links)!, autoLinks: off(n.autoLinks), ties: n.ties?.filter((t) => t.a !== id && t.b !== id), ...(n.hours ? { hours: n.hours.filter((h) => !h.who || !named(h.who)) } : {}), ...(n.asks ? { asks: n.asks.filter((a) => !named(a.text)) } : {}) })) };
}
/** Two of theirs, tied by hand. */
export function link(p: Profile, a: string, b: string, as: string): Profile { const story = p.items.find((n) => n.story) ?? p.items[0]; return story ? { ...p, items: p.items.map((n) => (n.id === story.id ? { ...n, ties: [...(n.ties ?? []).filter((t) => !((t.a === a && t.b === b) || (t.a === b && t.b === a))), { a, b, quote: '', as }] } : n)) } : p; }
/** `mine` is what belongs to them, and not only to somebody they know. */
export type Known = { item: Item; mine: boolean; ties: { to: string; as: string; id: string }[] };
/** Whoever and whatever there is of a kind, each with what it is tied to. */
export function known(p: Profile, kinds: Item['kind'][]): Known[] {
  const by = new Map(p.items.map((n) => [n.id, n.title])), ties = p.items.flatMap((n) => n.ties ?? []);
  return p.items.filter((n) => !n.filled && kinds.includes(n.kind) && (n.src !== 'LinkedIn' || n.derived || n.named || n.links.length > 1)).map((item) => ({ item, mine: ties.some((t) => [t.a, t.b].includes(item.id) && [t.a, t.b].includes(me)) || !ties.some((t) => [t.a, t.b].includes(item.id)), ties: ties.flatMap((t) => { const o = t.a === item.id ? t.b : t.b === item.id ? t.a : ''; return o && o !== me && by.has(o) ? [{ to: by.get(o)!, as: t.as ?? '', id: o }] : []; }).filter((t, i, all) => all.findIndex((x) => x.id === t.id) === i) })).sort((a, b) => Number(b.mine) - Number(a.mine) || b.ties.length - a.ties.length);
}
/** The names a listener should know before they are said. */
export const vocabulary = (p: Profile) => [...new Set([...p.items.filter((n) => n.named), ...p.items.filter((n) => ['people', 'education', 'projects', 'groups'].includes(n.kind) && !n.named && !n.filled), ...p.items.filter((n) => n.kind === 'places' && !n.named)].map((n) => n.title))].filter((t) => t.length < 60 && !/^(Annem|Babam|Ablam|Abim|Kardeşim)$/.test(t)).slice(0, 45);
export const sentences = (t: string) => bits(t).flatMap(breathe).length; export const newId = () => 'u-' + uid();
