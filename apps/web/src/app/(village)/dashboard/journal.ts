import { lower, me, shelfOf, tieKey, uid, type Item, type Profile } from './memory';
import { names } from './hear';
import { STOP } from './stops';
import { apart, pairs, past, type Past } from './past';
import { gist, merge } from './gist';
import { askNearby, askReader, nearby, reads, Spent } from './nearby';
import { dwell, spot, type Home, type Spot } from './atlas';
import { asked, held, MANY, put as posed, reunions, settled, standing, until, type Ask } from './asks';
import { awaits, said as heardOf } from './due';
import { real, struck, type Real, type Unreal } from './unsaid';
import { dated, moved, saidOn, settle, waiting, type Found, type News, type Plan } from './agenda';
import { legOf } from './leg';
import { around, spelled, twin } from './mates';
import type { Company } from '@/lib/desk/people';
import { choices, counted, standingAs, type Hour, type Pointed } from './choice';

export type Extracted = {
  baslik: string;
  kisiler: string[];
  yerler: string[];
  projeler: string[];
  baglar: { a: string; b: string; cumle: string }[];
  /** Only a story has these: what was studied and what they do. */
  okul?: string;
  is?: string;
  roller?: Record<string, string>;
};
const clean = (text: string) =>
  lower(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim();
const ignored = new Set([
  'ben',
  'beni',
  'biz',
  'kendim',
  'oyuncu',
  'bugun',
  'yarin',
  'dun',
  'bizim',
  'o',
  'sen',
  'benim',
  'herkes',
  'biri',
  'kendisi',
  'i',
  'me',
]);
const denied =
  /tanimaz|tanisti mi|tanistirmay|tanismadik|tanimam|tanisabilir|taniyor mu|arkadas mi|dost degil|arkadaslar mi|arkadaslar degil|tanimiyor|tanimadi|tanismadi|tanismiyor|tanistirmadi|tanismay|tanistiracak|tanistiracag|tanisacak|tanismak ist|arkadas degil|hic gormedi|never met|does not know/;
const relation =
  /tanist|tanisiy|taniyor|arkadas|dost|kardes|akraba|kuzen|ortagi|ortaklar|birlikte calis|beraber calis|bir araya gel|tanidig|bulustu|introduced|friends|knows|works with/;
const mentioned = (words: string[], key: string) =>
  words.some((_, i) => {
    const candidate = words.slice(i, i + key.split(' ').length).join(' ');
    return (
      candidate.startsWith(key) &&
      /^(?:y?[aei]|[dt][ae]n?|[ni]n?|[iy]?la|[iy]?le|[uioe]|nun|nin|un|in|nde|nda|nden|ndan)?$/.test(
        candidate.slice(key.length),
      )
    );
  });
const contains = (s: string, part: string) => (' ' + clean(s) + ' ').includes(' ' + clean(part) + ' ');

/** What the story itself says, by rule and at once: the map fills while they are still talking. */
export function fromStory(t: Past): Extracted {
  return { baslik: '', kisiler: t.people, yerler: t.places, projeler: t.projects, baglar: [], okul: t.school, is: t.job, roller: t.roles };
}

export async function understand(text: string, signal: AbortSignal, known: string[] = []): Promise<Extracted[]> {
  // On the live site there is no model beside the page, so the rules read the names and nothing is sent.
  if (!nearby()) {
    const n = names(text, known);
    return [{ baslik: '', kisiler: n.people, yerler: n.places, projeler: [], baglar: [] }];
  }
  const rows: Extracted[] = [];
  let rest = text.trim();
  while (rest) {
    const end =
      rest.length <= 4600
        ? rest.length
        : Math.max(rest.slice(0, 4600).lastIndexOf('. ') + 1, rest.slice(0, 4600).lastIndexOf('\n'), 4100);
    const part = rest.slice(0, end);
    rest = rest.slice(end).trim();
    const response = await askNearby('journal', {
      headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' },
      cache: 'no-store',
      body: JSON.stringify({ text: part }),
      signal,
    });
    if (!response.ok) throw Error('journal');
    rows.push(await response.json());
  }
  return rows;
}

// A mention belongs to this entry. A person-to-person edge additionally needs
// a sentence in the actual transcript. Graph edges keep that provenance.
export function organize(p: Profile, entry: Item, parts: Extracted[]): Profile {
  const created: Item[] = [],
    used = new Map<string, Item>(),
    people = new Map<string, Item>();
  const sentences = entry.text
    .split(STOP)
    .map((s) => s.trim())
    .filter(Boolean);
  const words = clean(entry.text).split(' ');
  const add = (name: string, kind: Item['kind']) => {
    const title = name
        .trim()
        .replace(/[’'].*$/, '')
        .trim()
        .slice(0, 80),
      key = clean(title);
    if (key.length < 2 || ignored.has(key) || key === clean(p.name) || key === clean(p.name.split(' ')[0]))
      return;
    if (!mentioned(words, key)) return;
    const candidates = [...p.items, ...created].filter((i) => i.kind === kind);
    const alias = candidates.filter((i) => kind === 'people' && clean(i.title).startsWith(key + ' '));
    if (alias.length > 1 && !candidates.some((i) => clean(i.title) === key)) return;
    // "Ablam" is Defne once they have said that Defne is their sister.
    const role = title.slice(0, -1) + 'n',
      kin = kind === 'people' && title.endsWith('m') ? candidates.filter((i) => i.text === role) : [];
    let node = candidates.find((i) => clean(i.title) === key) || (kin.length === 1 ? kin[0] : undefined) || alias[0];
    if (!node) {
      node = {
        id: 'u-' + uid(),
        title,
        kind,
        text: (kind === 'people' && parts.find((r) => r.roller?.[title])?.roller?.[title]) || '',
        links: [],
        src: entry.src,
        at: entry.at,
        derived: true,
      };
      created.push(node);
    }
    used.set(node.id, node);
    if (kind === 'people') people.set(key, node);
  };
  // Its name is ours, not a word of the text, so it is not looked for there.
  const put = (title: string, kind: Item['kind']) => {
    const node = [...p.items, ...created].find((i) => i.kind === kind && clean(i.title) === clean(title)) ?? {
      id: 'u-' + uid(),
      title,
      kind,
      text: '',
      links: [],
      src: entry.src,
      at: entry.at,
      derived: true,
    };
    if (!p.items.includes(node) && !created.includes(node)) created.push(node);
    used.set(node.id, node);
  };
  for (const r of parts) {
    for (const name of r.yerler) add(name, 'places');
    for (const name of r.projeler) add(name, 'projects');
    if (r.okul) put(r.okul, 'education');
    if (r.is) put(r.is, 'career');
    for (const name of [...r.kisiler, ...r.baglar.flatMap((b) => [b.a, b.b])]) add(name, 'people');
  }
  const ties: NonNullable<Item['ties']> = [];
  for (const line of sentences) {
    if (line.endsWith('?')) continue;
    const s = clean(line);
    if (denied.test(s)) continue;
    const entities = [...people].filter(([name]) => mentioned(s.split(' '), name));
    const connect = (a: Item, b: Item) => {
      if (a.id === b.id || ties.some((t) => [t.a, t.b].includes(a.id) && [t.a, t.b].includes(b.id))) return;
      ties.push({ a: a.id, b: b.id, quote: line.slice(0, 460) });
    };
    if (entities.length === 2 && relation.test(s)) connect(entities[0][1], entities[1][1]);
    for (const { a, b, cumle } of parts.flatMap((r) => r.baglar)) {
      const first = entities.find(([key]) => key === clean(a))?.[1],
        second = entities.find(([key]) => key === clean(b))?.[1];
      if (first && second && clean(cumle).length > 6 && contains(line, cumle) && relation.test(clean(cumle)))
        connect(first, second);
    }
  }
  const name = parts[0]?.baslik?.trim().slice(0, 90);
  const fixed = entry.links.filter((id) => !entry.autoLinks?.includes(id));
  const autoLinks = [...used.keys()].filter((id) => !fixed.includes(id));
  const updated: Item = {
    ...entry,
    analysis: 'done',
    ties,
    title: entry.autoTitle && name ? name : entry.title,
    autoLinks,
    links: [...fixed, ...autoLinks],
  };
  return prune({ ...p, items: [updated, ...created, ...p.items.filter((n) => n.id !== entry.id)] });
}

/** What the mind says there is (`api/dashboard/mind.ts`). */
export type Understood = { things: { name: string; sort: 'kisi' | 'okul' | 'alan' | 'is' | 'yer' | 'topluluk'; as: string[]; who?: string; /** Told of beside somebody whose name begins the same: another person (C179). */ other?: true }[]; ties: { a: string; b: string; how: string; quote: string; /** Nobody said it: it follows from what was said. */ thought?: true }[]; /** Where the reader takes each of them to be now, and where it knows a school to be. */ homes?: Home[]; seats?: Record<string, Spot> };
const SHELF: Record<Understood['things'][number]['sort'], Item['kind']> = { kisi: 'people', okul: 'education', alan: 'skills', is: 'projects', yer: 'places', topluluk: 'groups' };
const YOU = /^(Annem|Babam|Ablam|Abim|Kardeşim|Eşim|Oğlum|Kızım|Sevgilim|Teyzem|Dayım|Halam|Amcam|Dedem)$/;
/** "Alp Bosch'a girdi": two names already known, side by side, are not a first name and a surname. */
export function comma(text: string, known: string[]) {
  const names = [...new Set(known)].filter((n) => n.length > 1 && /^\p{Lu}/u.test(n)), whole = new Set(names.map(clean)), esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (names.length < 2) return text;
  const one = names.map(esc).sort((a, b) => b.length - a.length).join('|');
  return text.replace(new RegExp(`(?<![\\p{L}\\d])(${one}) (?=(${one})(?![\\p{L}\\d]))`, 'gu'), (m, a, b) => (a === b || whole.has(clean(a + ' ' + b)) ? m : a + ', '));
}
/** Where they live, as their story has it: an ordinary day says "here" and not where that is. */
export function lives(p: Profile): string { const by = new Map(p.items.filter((n) => n.kind === 'places').map((n) => [n.id, n.title])); return (p.items.find((n) => n.story)?.ties ?? []).filter((t) => (t.a === me || t.b === me) && /(yaş|otur|taşın|yerleş)/i.test(t.as ?? '') && !/(acak|ecek|ist[ie]|düşün|galiba|belki|eski)/i.test(t.as ?? '')).map((t) => by.get(t.a === me ? t.b : t.a)).filter((x): x is string => !!x && !!spot(x)).at(-1) ?? ''; }
/** The whole text read by the person's own computer, or nothing where there is no such reader. */
export async function comprehend(text: string, signal: AbortSignal, known: string[], sofar: (u: Understood) => void, self = '', who: (name: string) => string = () => '', live = '', day = false): Promise<Understood | null> {
  if (!reads()) return null;
  // Two names side by side may be two people, but not where that is somebody's whole name.
  const whole = new Set(known.map(clean)), both = (part: string) => pairs(part).filter((x) => !whole.has(clean(x)));
  let homes: Home[] = []; const seats: Record<string, Spot> = {}, all: Understood = { things: [], ties: [] }, ask = async (body: object) => { const r = await askReader('anla', body, signal); if (!r.ok) throw Error('anla'); return r.json(); };
  // A long life is read a few pages at a time, each with everybody met before it.
  for (let rest = text.trim(); rest; ) {
    const end = rest.length <= 6500 ? rest.length : Math.max(rest.slice(0, 6500).lastIndexOf('. ') + 1, rest.slice(0, 6500).lastIndexOf('\n'), 4000), part = comma(rest.slice(0, end), [...all.things.map((t) => t.name), ...known]); rest = rest.slice(end).trim();
    // Whoever is known goes along with who they are: "bizde" on an ordinary day is the company told about on the first.
    const { things } = (await ask({ text: part, known: [...new Map([...known.map((n) => [n, who(n)]), ...all.things.map((t) => [t.name, t.who ?? ''])] as [string, string][])].map(([n, w]) => (w ? `${n} (${w.replace(/[()]/g, '').slice(0, 90)})` : n)), pairs: both(part), two: both(part).filter((x) => apart(part, x)), self })) as Pick<Understood, 'things'>; twoOf(things);
    for (const t of things) { const had = all.things.find((x) => x.name === t.name && x.sort === t.sort); if (had) { had.as = [...new Set([...had.as, ...t.as])]; had.who ||= t.who; } else all.things.push(t); }
    sofar(all); const { ties, homes: h = [], seats: s = {} } = (await ask({ text: part, things, two: both(part).filter((x) => apart(part, x)), live, day })) as Pick<Understood, 'ties'> & { homes?: Home[]; seats?: Record<string, Spot> }; all.ties.push(...ties); homes = [...homes.filter((x) => !h.some((y) => y.who === x.who)), ...h]; Object.assign(seats, s); if (rest) sofar(all);
  }
  return { ...all, homes, seats };
}
/** "Kerem demirci sahaya gidiyor. Bir de liseden Kerem var": whoever read it wrote both down, and so they are two. */
const twoOf = (things: Understood['things']) => { for (const t of things) if (t.sort === 'kisi' && things.some((x) => x.sort === 'kisi' && clean(x.name).startsWith(clean(t.name) + ' '))) t.other = true; return things; };
/** Same name, or one of the ways it was written; a first name alone is the one person who has it, unless it was said to be another. */
function meet(all: Item[], kind: Item['kind'], name: string, as: string[] = [], other = false) {
  const key = clean(name), same = all.filter((n) => n.kind === kind); if (other) return same.find((n) => clean(n.title) === key); const by = (k: string) => same.find((n) => clean(n.title) === k) ?? same.find((n) => n.aka?.some((x) => clean(x) === k)), hit = by(key) ?? as.map((x) => by(clean(x))).find(Boolean);
  if (hit || kind !== 'people') return hit;
  const longer = same.filter((n) => clean(n.title).startsWith(key + ' ')), shorter = same.filter((n) => !clean(n.title).includes(' ') && key.startsWith(clean(n.title) + ' '));
  return longer.length === 1 ? longer[0] : !longer.length && shorter.length === 1 && as.some((x) => clean(x) === clean(shorter[0].title)) ? shorter[0] : undefined;
}
/** One entry's people, places and ties put into the memory in place of whatever was made of that entry before. `kin` are those who are only ever "annem". */
export function weave(p: Profile, entry: Item, u: Understood, kin: string[] = [], done = true): Profile {
  const auto = new Set(entry.autoLinks ?? []), filled = p.items.filter((n) => n.filled), others = p.items.filter((n) => n.id !== entry.id && !n.filled), held = new Set(others.flatMap((n) => [...n.links, ...(n.ties ?? []).flatMap((t) => [t.a, t.b])]));
  // What only this entry's earlier reading made is made anew; what they named, saved or met elsewhere stays.
  const base = others.filter((n) => !(auto.has(n.id) && n.derived && !n.named && !held.has(n.id) && !p.saved.includes(n.id) && !n.links.length)), gone = others.filter((n) => !base.includes(n)), created: Item[] = [], at = new Map<string, Item[]>(), no = new Set((p.not ?? []).map(clean)), right = (s: string) => p.fixes?.find((f) => !f.soft && clean(f.from) === clean(s))?.to ?? s;
  // One name they corrected into two is two people.
  const each: (Understood['things'][number] & { from: string })[] = [...u.things, ...kin.filter((k) => YOU.test(k)).map((name) => ({ name, sort: 'kisi' as const, as: [name], who: '' }))].flatMap((t) => { const to = right(t.name), all = t.sort === 'kisi' ? several(to) : [to]; return all.map((name) => ({ ...t, from: t.name, name, as: all.length > 1 ? [name] : t.as })); });
  // What the whole map, held against everything told, was found never to have been said does not come back by being thought of once more (C186).
  const off = new Set((p.look?.did ?? []).flatMap((d) => (d.gone && !d.to ? [clean(d.gone.title)] : []))), page = ' ' + clean(entry.text) + ' ';
  for (const t of each) {
    const name = t.name.trim().slice(0, 80), kind = SHELF[t.sort], key = clean(name); if (key.length < 2 || ignored.has(key) || no.has(key) || no.has(clean(t.from)) || key === clean(p.name) || (off.has(key) && !base.some((n) => clean(n.title) === key) && !t.as.some((x) => page.includes(' ' + clean(x))))) continue;
    // "Annem" is nobody of her own once her name was said as such.
    if (YOU.test(t.name) && u.things.some((x) => x.name !== t.name && x.who && clean(x.who).split(' ').includes(clean(t.name).slice(0, -1) + 'n'))) continue;
    let node = meet([...created, ...base], kind, name, t.as, t.other); const aka = [...new Set([...(node?.aka ?? []), ...t.as.map((x) => x.replace(/['’].*$/, ''))])].slice(0, 12);
    if (!node) { const was = meet(gone, kind, name, t.as, t.other); node = { id: was && !created.some((n) => n.id === was.id) ? was.id : 'u-' + uid(), title: name, kind, text: t.who ?? '', links: [], src: entry.src, at: entry.at, derived: true, aka }; created.push(node); }
    else { const better = { ...node, aka, title: !node.named && node.derived && clean(name).startsWith(clean(node.title) + ' ') ? name : node.title, text: node.text || t.who || '' }; const i = created.indexOf(node); if (i >= 0) created[i] = better; else base[base.indexOf(node)] = better; for (const [k, v] of at) at.set(k, v.map((x) => (x === node ? better : x))); node = better; }
    at.set(t.from, [...(at.get(t.from) ?? []), node]);
  }
  const ties: NonNullable<Item['ties']> = [], end = (n: string) => (n === 'ben' ? [me] : (at.get(n) ?? []).map((x) => x.id));
  for (const t of u.ties) for (const a of end(t.a)) for (const b of end(t.b)) { if (a === b || ties.some((x) => tieKey(x.a, x.b) === tieKey(a, b))) continue; ties.push({ a, b, quote: t.quote.slice(0, 460), ...(t.how ? { as: t.how.slice(0, 40) } : {}), ...(t.thought ? { thought: true as const } : {}) }); }
  const used = [...new Set([...at.values()].flat().map((n) => n.id))], fixed = entry.links.filter((id) => !auto.has(id)), autoLinks = used.filter((id) => !fixed.includes(id));
  return prune({ ...p, items: [{ ...entry, ...(done ? { analysis: 'done' as const, read: READER, todo: undefined } : {}), ties, autoLinks, links: [...fixed, ...autoLinks], title: entry.autoTitle && done ? opening(entry.text) : entry.title }, ...created, ...filled, ...base] });
}
const opening = (t: string) => { const s = t.trim().split(STOP)[0].replace(/[.!…]+$/, ''); return s.length <= 52 ? s : s.slice(0, 52).replace(/\s+\S*$/, '') + '…'; };
/** What an entry is already understood to say, so that a line added to it is read on its own. */
export function remembered(p: Profile, entry: Item): Understood {
  const back = Object.fromEntries(Object.entries(SHELF).map(([k, v]) => [v, k])) as Record<string, Understood['things'][number]['sort']>, ids = new Set([...(entry.autoLinks ?? []), ...(entry.ties ?? []).flatMap((t) => [t.a, t.b])]), mine = p.items.filter((n) => ids.has(n.id) && back[n.kind]), name = (id: string) => (id === me ? 'ben' : mine.find((n) => n.id === id)?.title);
  return { things: twoOf(mine.map((n) => ({ name: n.title, sort: back[n.kind], as: n.aka?.length ? n.aka : [n.title], who: n.text || undefined }))), ties: (entry.ties ?? []).flatMap((t) => { const a = name(t.a), b = name(t.b); return a && b ? [{ a, b, how: t.as ?? '', quote: t.quote, ...(t.thought ? { thought: true as const } : {}) }] : []; }) };
}
/** "Ada ve Bora" is two. */
export const several = (name: string) => name.split(/\s+ve\s+|\s*[,&]\s*/u).map((s) => s.trim()).filter(Boolean);
/** By rule and at once: while they are still talking, and where there is no other reader. A diary also names people nobody would know for a name. */
export function glance(entry: Pick<Item, 'story' | 'at'>, text: string, known: string[]): Understood {
  const u = gist(text, new Date(entry.at).getFullYear()), met = new Set(known.map(clean)), n = names(text, known).people.filter((x) => !entry.story || met.has(clean(x)));
  return merge(u, { things: n.filter((x) => !u.things.some((t) => clean(t.name).split(' ')[0] === clean(x).split(' ')[0])).map((name) => ({ name, sort: 'kisi' as const, as: [name] })), ties: [] });
}
/** The company they are in, so that whoever of it a day speaks of is met as who they are there (C152). */
let firm: { c: Company; own: string } | null = null;
export function workWith(c: Company | null, own: string) { firm = c && { c, own }; }
const mates = (text: string) => around(firm?.c, firm?.own ?? '', text);
/** Who somebody is, as the desk would say it to itself: "yakın arkadaşın; Lund Üniversitesi". By this a name heard wrong is known for whose it is. */
export function whois(p: Profile, name: string): string {
  const n = p.items.find((x) => x.title === name && !x.story && x.kind !== 'journal'); if (!n) return ''; const by = new Map(p.items.map((x) => [x.id, x.title])), to = p.items.flatMap((x) => x.ties ?? []).flatMap((t) => (t.a === n.id ? [t.b] : t.b === n.id ? [t.a] : [])).filter((i) => i !== me && by.has(i)).map((i) => by.get(i)!);
  return [n.derived ? n.text.slice(0, 40) : '', ...[...new Set(to)].slice(0, 3), n.ear?.length ? `bazen ${n.ear.slice(-2).join(', ')} diye duyulur` : ''].filter(Boolean).join('; ');
}
/** Everybody and everything met anywhere but in this entry, for the reader to know them by. */
export const met = (p: Profile, entry: Item) => { const own = new Set(entry.autoLinks ?? []), other = new Set(p.items.filter((n) => n.id !== entry.id && !n.filled).flatMap((n) => n.links)); return p.items.filter((n) => !n.filled && ['people', 'education', 'projects', 'groups', 'places'].includes(n.kind) && (n.named || !own.has(n.id) || other.has(n.id))).map((n) => n.title).slice(0, 80); };
/** Who among them know one another, as the rules hear it, where the reader left it out. */
export function among(u: Understood, quick: Understood): Understood['ties'] {
  const people = u.things.filter((t) => t.sort === 'kisi'), who = (n: string) => { const k = clean(n), at = people.find((t) => clean(t.name) === k); if (at) return at.name; const long = people.filter((t) => clean(t.name).startsWith(k + ' ')); return long.length === 1 ? long[0].name : undefined; };
  return quick.ties.flatMap((t) => { const a = who(t.a), b = who(t.b); return a && b && a !== b ? [{ ...t, a, b }] : []; });
}
/** What was said on a page and is not so (C172), a few pages at a time. Where it cannot be asked the page is read as it stands. */
async function sift(text: string, known: string[], signal: AbortSignal): Promise<Real> {
  const out: [string, string][] = []; if (!reads()) return real(out);
  for (let rest = text.trim(); rest; ) {
    const end = rest.length <= 5200 ? rest.length : Math.max(rest.slice(0, 5200).lastIndexOf('. ') + 1, rest.slice(0, 5200).lastIndexOf('\n'), 3200), part = rest.slice(0, end); rest = rest.slice(end).trim();
    const marks = await askReader('gercek', { text: part, known }, signal).then(async (r) => (r.ok ? ((await r.json()) as { marks?: Unreal[] }).marks : undefined)).catch(() => undefined); if (signal.aborted) break; if (Array.isArray(marks)) out.push(...struck(part, marks));
  }
  return real(out);
}
/** What a page puts on the calendar and says of what was on it, or nothing where there is no reader. Each telling has its own day: "tomorrow" is counted from there. */
async function book(p: Profile, entry: Item, jobs: string[] | undefined, signal: AbortSignal, so: Real): Promise<{ plans: Plan[]; news: News[]; hours: Hour[] } | null> {
  if (!reads()) return null; const of = new Map(mates(entry.text).map((m) => [m.name, m.who])), out = { plans: [] as Plan[], news: [] as News[], hours: [] as Hour[] }, known = [...new Set([...of.keys(), ...met(p, entry)])].map((n) => { const w = [whois(p, n), of.get(n)].filter(Boolean).join('; '); return w ? `${n} (${w.replace(/[()]/g, '').slice(0, 60)})` : n; }), first = Date.parse(entry.at) || 0;
  for (const part of jobs ? jobs.map((text) => ({ text, at: first })) : (entry.parts ?? [{ text: entry.text, at: first }])) for (let rest = part.text.trim(); rest; ) {
    const end = rest.length <= 5200 ? rest.length : Math.max(rest.slice(0, 5200).lastIndexOf('. ') + 1, rest.slice(0, 5200).lastIndexOf('\n'), 3200), text = rest.slice(0, end), at = part.at > 1e9 ? part.at : first; rest = rest.slice(end).trim();
    // What they are at work on goes along by the name it has here, so that it is met again under it (C177).
    const works = [...new Set([...p.items.filter((n) => shelfOf(n) === 'projects' && (!n.filled || !!jobs || n.from?.some((g) => g !== entry.id))).map((n) => n.title), ...out.plans.filter((x) => x.sort === 'proje').map((x) => x.title)])].slice(0, 24);
    const open = waiting(p, { ...entry, at: new Date(at).toISOString() }), c = spelled(p, firm?.c, firm?.own ?? '', so.fix(text)), r = await askReader('defter', { text: c.text, known, today: saidOn(at), open: open.map((o) => o.line), works, story: !!entry.story, ...(entry.me === undefined && entry.src !== 'Granola' ? {} : { met: entry.me ?? '' }), ...(entry.story ? {} : { hours: standingAs(choices({ ...p, items: p.items.filter((n) => n.id !== entry.id) }, at)[0]) }) }, signal); const found = (await r.json()) as Found & { hours?: Pointed[] }; if (!r.ok || !Array.isArray(found.plans) || !Array.isArray(found.news)) throw Error('defter');
    const hours = Array.isArray(found.hours) ? found.hours : []; for (const x of [...found.plans, ...found.news, ...hours]) x.quote = c.back(x.quote); out.hours.push(...counted(hours, at).map((h) => ({ ...h, quote: so.back(h.quote) })));
    const f = dated(found, at, open); /* The days are counted from what is so, and quoted from what was said. */ for (const x of [...f.plans, ...f.news]) x.quote = so.back(x.quote); Object.assign(f, settle(f, entry.story ? [] : moved(text, at, open))); out.plans.push(...f.plans.filter((x) => !out.plans.some((y) => y.sort === x.sort && y.title === x.title && !(y.at !== x.at && legOf(x.title, x.who))))); out.news.push(...f.news);
  }
  return out;
}
/** What the page leaves open that matters, and which of what stood open it answers, asked of the reader once everything else is understood; or nothing where there is no reader. `on` where only what was added is read. */
async function wonder(p: Profile, entry: Item, text: string, on: boolean, u: Understood, signal: AbortSignal): Promise<{ asks: Ask[]; closed: string[] } | null> {
  if (!reads()) return null; const old = asked(p.items.map((n) => (n.id === entry.id && !on ? { ...n, asks: settled(p, n) } : n))), open = standing(p, Infinity).filter((a) => on || a.item !== entry.id), live = u.homes?.find((h) => h.who === 'ben')?.place, asks: Ask[] = [], closed: string[] = [], own = reunions(u, text);
  const facts = [live ? `ben: şimdi ${live}.` : '', ...met(p, { ...entry, autoLinks: [] }).slice(0, 50).map((n) => { const w = whois(p, n), h = u.homes?.find((x) => x.who === n)?.place; return w || h ? `${n}: ${[w, h && 'şimdi ' + h].filter(Boolean).join('; ')}.` : ''; })].filter(Boolean).map((f) => f.slice(0, 200));
  // Signed in, what is missing is said by the reader of all of it, with the months (C175): here only what comes back by itself is put.
  for (let rest = nearby() ? text.trim() : ''; rest; ) {
    const end = rest.length <= 8500 ? rest.length : Math.max(rest.slice(0, 8500).lastIndexOf('. ') + 1, 5000), part = rest.slice(0, end); rest = rest.slice(end).trim();
    const r = await askReader('sor', { text: part, facts, before: [...old, ...asks.map((o) => o.text)], first: own.splice(0), open: open.map(({ id, text }) => ({ id, text })), today: new Date(Date.parse(entry.at) || Date.now()).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) }, signal), got = (await r.json()) as { asks: { id?: string; text: string; why: string; due?: { of: string; month: string }; waits?: boolean }[]; closed: string[] }; if (!r.ok || !Array.isArray(got.asks) || !Array.isArray(got.closed)) throw Error('sor'); asks.push(...posed(got.asks, Date.now())); closed.push(...got.closed);
  }
  const at = Date.parse(entry.at) || Date.now(), plans = p.items.find((n) => n.id === entry.id)?.plans ?? [];
  // "They say in February": answered, and asked again when February is over.
  for (const n of p.items) for (const o of n.asks ?? []) { const from = (o.waits || awaits(o.text)) && text.includes(o.text) ? heardOf(o.text, text, at) : undefined; if (from && !asks.some((a) => a.text === o.text)) asks.push({ id: `${o.id.replace(/\.\d{4}-\d\d$/, '')}.${new Date(from).toISOString().slice(0, 7)}`, text: o.text, why: o.why, at, from }); }
  return { asks: asks.slice(0, MANY).map((a) => { const from = a.from ?? held(a.text, text, plans, at) ?? until(a, text, at, !entry.story); return from && from > at ? { ...a, from } : a; }), closed };
}
/**
 * Whose turn it is to be read: the story of their life, then whichever was told first. It goes by when it was told and never by where it stands: a page
 * half understood is put in front of the others, and with two waiting each was left half read for the other, again and again, each time for a listening (C169).
 */
export const nextUp = (items: readonly Item[]): Item | undefined => { const all = items.filter((n) => n.analysis === 'pending'); return all.find((n) => n.story) ?? all.reduce<Item | undefined>((a, n) => (!a || n.at < a.at || (n.at === a.at && n.id < a.id) ? n : a), undefined); };
/** An entry read to its end. `put` is given the memory as it stands whenever more of it is understood. */
export async function read(now: () => Profile, id: string, signal: AbortSignal, put: (p: Profile) => void): Promise<void> {
  const at = () => now().items.find((n) => n.id === id), entry = at(); if (!entry) return;
  const on = (entry.read ?? 0) >= READER && !!entry.todo?.length, had: Understood = on ? remembered(now(), entry) : { things: [], ties: [] }, jobs = on ? entry.todo! : [entry.text], work = new Map(mates(jobs.join('\n')).map((m) => [m.name, m.who])), known = [...new Set([...work.keys(), ...had.things.map((t) => t.name), ...met(now(), entry)])], kin = past(entry.text, new Date(entry.at).getFullYear()).people;
  // Said by an Artun on an ordinary day, "Artun" is the one at work; in the story of their life it is themselves.
  let so = real([]); /* A meeting calls them by name, and by the name they have there. */ const self = entry.me ?? (now().name === 'Ben' ? '' : now().name), other = !entry.story && !entry.me && !!self && twin(firm?.c, firm?.own ?? '', self), clear = (j: string) => { const c = spelled(now(), firm?.c, firm?.own ?? '', so.fix(j), at()?.plans); return { text: c.text, back: (s: string) => so.back(c.back(s)) }; }, plain = (u: Understood, back: (s: string) => string): Understood => ({ ...u, ties: u.ties.map((t) => ({ ...t, quote: back(t.quote) })) });
  const byRule = () => jobs.map((j) => { const c = clear(j); return plain(glance(entry, c.text, known), c.back); }).reduce(merge, had); let quick = byRule(); const save = (u: Understood, done: boolean, failed: boolean | 'waits' = false) => { const e = at(); if (!e || signal.aborted || e.text !== entry.text) return; const p = weave(now(), e, u, entry.story ? kin : [], done); put(failed ? { ...p, items: p.items.map((n) => (n.id === id ? { ...n, analysis: 'failed', ...(failed === 'waits' ? { waits: true as const } : {}) } : n)) } : p); };
  // Read to its end before: what was understood then stands until all of it has been read again, and stays where it cannot be.
  const again = !!entry.read && !on, live = entry.story && !on ? '' : lives(now()), seats: Record<string, Spot> = {}; let all = had, homes: Home[] = [];
  try {
    // What was taken back, dreamt or played is out of it before anything is read (C172).
    so = await sift(jobs.join('\n'), known.map((n) => { const w = [whois(now(), n), work.get(n)].filter(Boolean).join('; '); return w ? `${n} (${w.replace(/[()]/g, '').slice(0, 60)})` : n; }), signal); if (signal.aborted) return; quick = byRule();
    // The calendar first: it is short, and tomorrow may be on it. What the rules saw stands until then, and is not what the rest waits for.
    const write = async () => {
      const b = await book(now(), entry, on ? jobs : undefined, signal, so).catch(() => undefined), e = at(); if (!b || signal.aborted || !e || e.text !== entry.text) return b !== undefined;
      const had = on ? { plans: (e.plans ?? []).filter((x) => !jobs.some((j) => j.includes(x.quote))), news: e.news ?? [], hours: (e.hours ?? []).filter((x) => !jobs.some((j) => j.includes(x.quote))) } : { plans: [], news: [], hours: [] }; put({ ...now(), items: now().items.map((n) => (n.id === id ? { ...n, plans: [...had.plans, ...b.plans], news: [...had.news, ...b.news], ...(entry.story ? {} : { hours: [...had.hours, ...b.hours] }) } : n)) }); return true;
    };
    // Neither needs the other, unless a firm's names are put right by what is planned; the one model of one's own computer takes them in turn (C175).
    const writing = write(); if (nearby() || firm) await writing; if (signal.aborted) return;
    for (const job of jobs) {
      const c = clear(job), read = await comprehend(c.text, signal, known, (u) => { if (again) return; const m = merge(all, plain(u, c.back)); save({ things: m.things, ties: [...m.ties, ...quick.ties] }, false); }, other ? '' : self, (n) => [whois(now(), n), work.get(n)].filter(Boolean).join('; '), live, !entry.story), more = read && plain(read, c.back);
      // No reader stands beside this page: what the rules see is all there is.
      if (!more) { save(dwell(quick), true); const p = now(); return put({ ...p, items: p.items.map((n) => (n.id === id ? { ...n, read: 0 } : n)) }); } all = merge(all, more); homes = [...homes.filter((h) => !more.homes?.some((x) => x.who === h.who)), ...(more.homes ?? [])]; Object.assign(seats, more.seats);
    }
    if (!(await writing)) await write(); if (signal.aborted) return;
    // Going somewhere for a day is not living there: where they live comes from their story.
    if (live) homes = [{ who: 'ben', place: live, why: '' }, ...homes.filter((h) => h.who !== 'ben')]; else if (!entry.story) homes = homes.filter((h) => h.who !== 'ben');
    const whole = dwell({ things: all.things, ties: [...all.ties, ...among(all, quick)] }, homes, seats); if (!again) save(whole, false);
    // What was open before stays so until they answer it or put it away; a page added to asks only of what is new in it.
    const e = at(), left = e && (await wonder(now(), e, so.fix(jobs.join('\n')), on, { ...whole, homes, seats }, signal).catch(() => null)); if (signal.aborted) return;
    if (left) { const p = now(); put({ ...p, deaf: { ...p.deaf, ...Object.fromEntries(left.closed.map((c) => ['soru.' + c, Date.now()])) }, items: p.items.map((n) => (n.id === id ? { ...n, asks: [...(on || !nearby() ? (n.asks ?? []) : settled(p, n)), ...left.asks] } : n)) }); }
    save(whole, true);
  } catch (x) {
    const e = at(); if (signal.aborted || !e) return; const spent = x instanceof Spent ? { waits: true as const } : {};
    if (!again) save(quick, false, spent.waits ? 'waits' : true); else if (e.text === entry.text) put({ ...now(), items: now().items.map((n) => (n.id === id ? { ...n, analysis: 'failed' as const, ...spent } : n)) });
  }
}
/** Raised when the reader gets better, so that what it read before is read again. */
export const READER = 7;
export function withoutItem(p: Profile, id: string) {
  return prune(p, id);
}
function prune(p: Profile, id?: string) {
  const gone = new Set(id ? [id] : []);
  // What the desk wrote on the calendar keeps nobody on the map: it is made anew from the pages that do.
  const referenced = new Set(p.items.filter((n) => n.id !== id && !n.filled).flatMap((n) => n.links));
  for (const n of p.items)
    if (n.derived && !referenced.has(n.id) && !p.saved.includes(n.id) && !n.links.length) gone.add(n.id);
  return {
    ...p,
    items: p.items
      .filter((n) => !gone.has(n.id))
      .map((n) => ({
        ...n,
        links: n.links.filter((i) => !gone.has(i)),
        autoLinks: n.autoLinks?.filter((i) => !gone.has(i)),
        ties: n.ties?.filter((t) => !gone.has(t.a) && !gone.has(t.b)),
      })),
    saved: p.saved.filter((i) => !gone.has(i)),
    done: p.done.filter((i) => !gone.has(i)),
  };
}
