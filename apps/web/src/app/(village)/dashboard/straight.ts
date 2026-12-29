/**
 * WHAT WAS HEARD WRONG IS PUT RIGHT, AND WHAT BELONGS TOGETHER IS TIED (C178). The map as it stands is laid beside everything that was told, and whoever reads best says what in
 * it is not so (`api/dashboard/straight.ts`). Here is what is sent for that and what is done with the answer: two names of one friend become one friend, a school called by its
 * city is a school, a thesis hangs on its university and on whoever watches over it. What is not sure is a question with its answers beside it, and nothing is changed until one
 * of them is pressed. A name they gave themselves is never touched, and what they said are two is never made one.
 */
import type { Ask } from './asks';
import { drop, rename, respelt } from './card';
import { clean } from './hear';
import { mark, toldOf, type Told } from './hinges';
import { plain } from './life';
import { graphItems, isTelling, me, passes, respelled, shelfOf, tieKey, uid, type Item, type Kind, type Profile } from './memory';
import { either } from './tongue';

export type Sort = 'kisi' | 'okul' | 'alan' | 'is' | 'yer' | 'topluluk' | 'calisma';
/** What the server hands back: rows, ties and sentences by the numbers they were sent with. */
export type Found = {
  same: { a: number; b: number; name: string; sure: boolean; why: string }[];
  names: { no: number; name: string; /** How it is written within a sentence. */ say: string; sort?: Sort; who: string; sure: boolean; why: string }[];
  made: { key: string; name: string; say: string; sort: Sort; who: string; said: number; /** The row this one was taken for, and is not. */ off?: number }[];
  ties: { a: string; b: string; how: string; said: number }[];
  wrong: number[];
  /** Nobody and nothing: a scrap of a sentence taken for a name. */
  none: { no: number; sure: boolean; why: string }[];
  /** Only used: a program, a bank, a parcel firm. No part of anybody's life, and never asked about (C184). */
  tools?: number[];
  words: { said: number; heard: string; right: string }[];
  /** A day in the calendar, by its number, and the row it belongs to (C179). */
  days: { t: number; no: number }[];
};
/** Not sure: asked, and nothing done until it is answered. */
export type Doubt = { id: string; kind: 'ayni' | 'ad' | 'yok'; a: string; b?: string; from: string; to: string; say?: string; why: string };
/** What was put right, so that it can be seen and taken back. `one`: two were made one. */
export type Did = { id: string; from: string; to: string; one?: true; at: number; /** It was nobody, and is kept to be brought back. */ gone?: Item; /** It is there, and is only something they use. */ tool?: true };
export type Look = { v: number; /** A mark for each thing and each telling it was looked at with. */ of: string; at: number; doubts: Doubt[]; did: Did[]; /** Said to be two. */ apart: [string, string][] };
/** Raised when the looking gets better: every desk is looked at once more. */
export const LOOK = 3;
/** So much of what was told goes with it: the past, and the newest pages that fit. */
export const ROOM = { most: 30_000, story: 20_000 };
const SORT: Partial<Record<Kind, Sort>> = { people: 'kisi', education: 'okul', skills: 'alan', projects: 'is', places: 'yer', groups: 'topluluk' }, SHELF: Record<Sort, Kind> = { kisi: 'people', okul: 'education', alan: 'skills', is: 'projects', yer: 'places', topluluk: 'groups', calisma: 'projects' };
const things = (p: Profile) => p.items.filter((n) => !isTelling(n) && SORT[n.kind] && (!n.filled || shelfOf(n) === 'projects'));
/** Theirs by their own hand, or brought from elsewhere: its name stands. */
const locked = (n: Item) => !!n.named || (!n.derived && !n.filled);
/** "Is there such a thing?", an older look asked of a program. Whoever said there is did not ask for it on the map (C184). */
const fixed = (p: Profile, n: Item) => locked(n) && !((p.look?.v ?? LOOK) < 3 && n.derived && !!p.deaf?.['soru.dogru.yok.' + n.id]);
/** What is worked on is known by where it was said: its title is written anew each time the shelves are filled. */
const markOf = (n: Item) => mark(n.filled ? n.id : n.id + n.kind + n.title).slice(0, 7), pageMark = (n: Item) => '~' + mark(n.id + n.text).slice(0, 7), pagesOf = (p: Profile) => p.items.filter((n) => n.story || n.kind === 'journal'), stamp = (p: Profile) => [...things(p).map(markOf), ...pagesOf(p).map(pageMark)].join(' ');
/** What was not there the last time. The shelves of a page that was read then are filled anew each time: what they show under another title is nothing new. */
const news = (p: Profile) => { const had = new Set(p.look?.v === LOOK ? p.look.of.split(' ') : []), pages = pagesOf(p).filter((n) => !had.has(pageMark(n))), fresh = new Set(pages.map((n) => n.id)); return { pages: fresh, things: new Set(things(p).filter((n) => !had.has(markOf(n)) && (!n.filled || !n.from?.length || n.from.some((x) => fresh.has(x)))).map((n) => n.id)) }; };
const REST = 20 * 3_600_000;
/** Whether something is there that has not been looked at beside the rest: somebody or something new at once, a page about those it knows once a day. */
export const crooked = (p: Profile, now = Date.now()): boolean => { if (!things(p).length) return false; if (p.look?.v !== LOOK) return true; const x = news(p); return !!x.things.size || (now - p.look.at > REST && !!x.pages.size); };
/** So many things on the map, and it is not gone through from end to end a second time: only what is new is held against the rest. */
export const MANY = 45;
/** Whether it is named in a sentence, with an ending run into it as well: "Melisa" is not a "Melis". `others` are the names there are. */
const heardIn = (said: string, n: Item, others: string[]) => [n.title, ...(n.aka ?? [])].map(clean).some((x) => x.length > 1 && others.filter((o) => o.length > x.length && (' ' + o).includes(' ' + x)).reduce((t, o) => t.replaceAll(' ' + o, ' '), said).includes(' ' + x)), calledAll = (p: Profile) => [...new Set(things(p).filter((n) => !n.filled).flatMap((n) => [n.title, ...(n.aka ?? [])].map(clean)))];
export type Sheet = { rows: string[]; ids: string[]; bonds: { a: string; b: string }[]; lines: string[]; apart: string[]; /** Days in the calendar that hang on nothing yet, or on nothing but a field: an exam in statistics is also of the school. */ days: string[]; dayIds: string[]; /** Rows and sentences that are new since the last look. */ fresh?: { rows: number[]; said: number[] }; told: Told };
/** The map, a line for each thing and each tie, with where it was said. */
export function sheet(p: Profile): Sheet | null {
  const told = toldOf(p, ROOM, false); if (!told) return null; const all_ = calledAll(p), said = told.at.map((x) => ' ' + clean(x.quote) + ' '), at = (n: Item) => (n.filled ? told.at.flatMap((x, i) => (clean(n.text).includes(clean(x.quote)) || clean(x.quote).includes(clean(n.text)) ? [i + 1] : [])) : said.flatMap((s, i) => (heardIn(s, n, all_) ? [i + 1] : [])));
  const all = things(p).map((n) => ({ n, at: at(n) })).sort((x, y) => (x.at[0] ?? 1e9) - (y.at[0] ?? 1e9)).slice(0, 130), ids = all.map((x) => x.n.id), name = new Map([[me, 'ben'], ...all.map((x): [string, string] => [x.n.id, x.n.title])]), had = new Set<string>(), bonds: Sheet['bonds'] = [], lines: string[] = [];
  for (const n of p.items) for (const t of n.ties ?? []) { const k = tieKey(t.a, t.b), a = name.get(t.a), b = name.get(t.b); if (!a || !b || had.has(k) || bonds.length >= 180) continue; had.add(k); bonds.push({ a: t.a, b: t.b }); lines.push(`${a} | ${t.as || 'bağlı'}${t.thought ? ' (çıkarım)' : ''} | ${b}`); }
  const rows = all.map(({ n, at }, i) => `${i + 1} | ${n.title}${fixed(p, n) ? '*' : ''} | ${n.filled ? 'calisma' : SORT[n.kind]} | ${n.filled ? (n.who ?? []).join(', ') : [n.derived ? n.text.slice(0, 60) : '', n.ear?.length ? `bazen ${n.ear.slice(-3).join(', ')} diye duyulur` : ''].filter(Boolean).join('; ')} | ${at.slice(0, 8).map((x) => `[${x}]`).join('')}`.replace(/\n/g, ' '));
  const open = new Set(all.filter((x) => x.n.kind !== 'skills').map((x) => x.n.id)), loose = graphItems(p).filter((n) => n.filled && passes(n) && !n.links.some((l) => open.has(l))).sort((x, y) => y.at.localeCompare(x.at)).slice(0, 30);
  const x = p.look?.v === LOOK && ids.length > MANY ? news(p) : null, fresh = x && { rows: ids.flatMap((k, i) => (x.things.has(k) ? [i + 1] : [])), said: told.at.flatMap((y, i) => (x.pages.has(y.page) ? [i + 1] : [])) };
  return { rows, ids, bonds, lines, told, dayIds: loose.map((n) => n.id), days: loose.map((n, i) => `T${i + 1} | ${n.title} | ${n.text.slice(0, 160)}`.replace(/\n/g, ' ')), ...(fresh && (fresh.rows.length || fresh.said.length) ? { fresh } : {}), apart: (p.look?.apart ?? []).flatMap(([a, b]) => { const x = name.get(a), y = name.get(b); return x && y ? [`${x} ile ${y}`] : []; }) };
}

const once = (xs: string[]) => [...new Set(xs)], esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** One name written for another in everything they told; what stands on those sentences is met again under it. */
function rewrite(p: Profile, wrong: string[], to: string, page?: string): Profile {
  const from = wrong.filter((w) => w.length > 1 && w !== to), put = (s: string) => from.reduce((t, w) => respelled(t, w, to), s); if (!from.length) return p; let hit = false;
  const items = p.items.map((n): Item => {
    if (page && n.id !== page) return n; const own = isTelling(n) || (n.kind === 'meetings' && !n.filled), quoted = n.ties?.some((t) => put(t.quote) !== t.quote), who = n.derived && !n.filled && put(n.text) !== n.text; if (own && put(n.text) !== n.text) hit = true;
    return { ...n, ...(own ? respelt(n, put) : {}), ...(quoted ? { ties: n.ties!.map((t) => ({ ...t, quote: put(t.quote) })) } : {}), ...(who ? { text: put(n.text) } : {}) };
  });
  return hit ? { ...p, items, fixes: [...(p.fixes ?? []), ...from.filter((f) => !p.fixes?.some((x) => x.from === f && x.to === to)).map((f) => ({ from: f, to, soft: true as const }))].slice(-200) } : { ...p, items };
}
/** A word heard wrong in one sentence, right in that sentence and in nothing else: elsewhere the same word may be what they said. */
function reworded(p: Profile, page: string, quote: string, heard: string, right: string): Profile {
  if (!new RegExp(`(?<![\\p{L}\\d])${esc(heard)}(?![\\p{L}\\d])`, 'u').test(quote)) return p; const fix = (s: string) => respelled(s, heard, right).replace(/(\p{L})\s+(?=['’]\p{Ll})/gu, '$1'), now = fix(quote), put = (s: string) => (s.includes(quote) ? s.split(quote).join(now) : s.length > 5 && quote.includes(s) ? fix(s) : s);
  return { ...p, items: p.items.map((n) => (n.id !== page ? n : { ...n, ...respelt(n, put), ...(n.ties ? { ties: n.ties.map((t) => ({ ...t, quote: put(t.quote) })) } : {}), ...(n.news ? { news: n.news.map((x) => ({ ...x, quote: put(x.quote) })) } : {}), ...(n.plans ? { plans: n.plans.map((x) => { const q = put(x.quote), as = q === x.quote ? x.as : fix(x.as ?? x.title); return { ...x, quote: q, ...(q === x.quote ? {} : { who: x.who.map(fix) }), ...(as && as !== x.title ? { as } : {}) }; }) } : {}) })) };
}
/** Off the map, with everything that hung on it. */
const without = (p: Profile, id: string): Profile => ({ ...p, saved: p.saved.filter((x) => x !== id), items: p.items.filter((n) => n.id !== id).map((n) => ({ ...n, links: n.links.filter((x) => x !== id), ...(n.autoLinks ? { autoLinks: n.autoLinks.filter((x) => x !== id) } : {}), ...(n.ties ? { ties: n.ties.filter((t) => t.a !== id && t.b !== id) } : {}) })) });
/** Written down a second time on another shelf under the very same name: what is put right for the one is right for the other. */
const namesake = (n: Item, x: Item) => n.kind !== 'people' && x.kind !== 'people' && x.kind !== n.kind && !isTelling(x) && !x.filled && !locked(x) && plain(x.title) === plain(n.title);
/** The spellings that are this one's alone and are not the right one. */
function misspelt(p: Profile, n: Item, to: string, say: string): string[] {
  const own = new Set([to, say]), others = new Set(p.items.filter((x) => x.id !== n.id && !isTelling(x) && !namesake(n, x)).flatMap((x) => [x.title, ...(x.aka ?? [])].flatMap((y) => [plain(y), ...(x.kind === 'people' ? [plain(y.split(' ')[0])] : [])])));
  const first = (x: string) => (n.kind === 'people' && x.includes(' ') ? [x, x.split(' ')[0]] : [x]); return once([n.title, ...(n.aka ?? [])].flatMap(first)).filter((x) => x.length > 2 && !own.has(x) && !others.has(plain(x)) && !(n.kind === 'people' && to.split(' ').includes(x))).sort((a, b) => b.length - a.length);
}
const twos = (s: string) => { const t = plain(s).replace(/ /g, ''); return Array.from({ length: Math.max(1, t.length - 1) }, (_, i) => t.slice(i, i + 2)); }, near = (a: string, b: string) => { const x = twos(a), y = twos(b), left = [...y]; return (2 * x.filter((g) => { const i = left.indexOf(g); if (i >= 0) left.splice(i, 1); return i >= 0; }).length) / (x.length + y.length); };
/** How the right name is said where a wrong one stood: as much of it as was said there. */
const inside = (wrong: string, right: string, more: string[]) => { const n = wrong.split(' ').length, all = once([right, right.split(' ').slice(0, n).join(' '), ...more.filter((x) => x.length > 1)]); return all.map((x): [number, string] => [near(x, wrong), x]).filter(([s]) => s >= 0.4).sort((a, b) => b[0] - a[0])[0]?.[1] ?? (n > 1 ? right : (more[0] ?? right)); };
/** Under its right name, and on its right shelf. */
function called(p: Profile, id: string, to: { name: string; say?: string; sort?: Sort; who?: string }, mine = false): Profile {
  const n = p.items.find((x) => x.id === id); if (!n || (locked(n) && !mine)) return p; const kind = to.sort && !n.filled && n.kind !== 'people' && SHELF[to.sort] !== 'people' ? SHELF[to.sort] : n.kind, name = to.name.slice(0, 80), say = to.say && to.say.length > 1 ? to.say : name, wrong = misspelt(p, n, name, say);
  // A first name heard wrong is put right as a first name: "Pavel'le" is not "Pavol Hruška'yla".
  let q = p; if (n.kind === 'people') for (const w of wrong) { const right = !w.includes(' ') && name.includes(' ') ? name.split(' ')[0] : say; q = rewrite(q, [w], right); } else for (const w of wrong) q = rewrite(q, [w], inside(w, name, [say]));
  const aka = once([name, ...(/^\p{Lu}/u.test(say) ? [say] : []), ...(n.aka ?? []).filter((x) => n.kind !== 'people' || !wrong.includes(x))]).slice(0, 12), ear = once([...(n.ear ?? []), ...wrong.filter((w) => plain(w) !== plain(name))]).slice(-6);
  q = { ...q, items: q.items.map((x) => (x.id !== id && wrong.includes(n.title) && namesake(n, x) ? { ...x, title: name, aka: once([name, ...(x.aka ?? []).filter((y) => !wrong.includes(y))]) } : x.id === id ? { ...x, title: name, kind, aka, ...(ear.length ? { ear } : {}), ...(to.who && x.derived && !x.filled ? { text: to.who } : {}), ...(mine ? { named: true as const } : {}) } : x)) };
  const twin = q.items.find((x) => x.id !== id && x.kind === kind && !x.filled && plain(x.title) === plain(name)); return twin ? fused(q, id, twin.id) : q;
}
/** Two that are one: everything of the first is the second's. */
function fused(p: Profile, from: string, to: string): Profile {
  const a = p.items.find((n) => n.id === from), b = p.items.find((n) => n.id === to); if (!a || !b || from === to) return p; const at = (x: string) => (x === from ? to : x), ids = (xs: string[]) => once(xs.map(at));
  const items = p.items.filter((n) => n.id !== from).map((n): Item => ({
    ...n, links: ids(n.links).filter((x) => x !== n.id), ...(n.autoLinks ? { autoLinks: ids(n.autoLinks) } : {}),
    ...(n.ties ? { ties: n.ties.map((t) => ({ ...t, a: at(t.a), b: at(t.b) })).filter((t, i, all) => t.a !== t.b && all.findIndex((x) => tieKey(x.a, x.b) === tieKey(t.a, t.b)) === i) } : {}),
    // What is worked on stays a work, whichever of the two went by it, and is not written on the shelf a second time.
    ...(n.id === to ? { ...(n.kind === 'skills' && a.kind === 'projects' ? { kind: a.kind } : {}), ...(a.works || n.works ? { works: once([...(n.works ?? []), ...(a.works ?? [])]).slice(-12) } : {}), text: n.text || a.text, ...(a.named ? { named: true as const } : {}), aka: once([...(n.aka ?? [n.title]), ...(a.kind === 'people' ? [] : [a.title, ...(a.aka ?? [])])]).slice(0, 12), ear: once([...(n.ear ?? []), ...(a.ear ?? []), ...(plain(a.title) === plain(n.title) ? [] : [a.title])]).slice(-6), links: ids([...n.links, ...a.links]).filter((x) => x !== to) } : {}),
  }));
  return { ...p, items, saved: once(p.saved.map(at)), ...(p.team?.[from] && !p.team[to] ? { team: { ...p.team, [to]: p.team[from] } } : {}), ...(p.look ? { look: { ...p.look, apart: p.look.apart.map(([x, y]): [string, string] => [at(x), at(y)]).filter(([x, y]) => x !== y) } } : {}) };
}
/** Two under one name, the one they are to go by; whatever was written for the other is written right. */
function one(p: Profile, from: string, to: string, name: string, mine = false): Profile {
  const a = p.items.find((n) => n.id === from), b = p.items.find((n) => n.id === to); if (!a || !b) return p; const q = plain(b.title) === plain(name) || (locked(b) && !mine) ? p : called(p, to, { name }, mine), right = q.items.find((n) => n.id === to)!.title;
  const short = (x: string) => (a.kind !== 'people' ? inside(x, right, b.aka ?? []) : !x.includes(' ') && right.includes(' ') ? right.split(' ')[0] : right); let r = q; for (const w of misspelt(q, a, right, right)) r = rewrite(r, [w], short(w)); r = fused(r, from, to); return mine ? { ...r, items: r.items.map((n) => (n.id === to ? { ...n, named: true as const } : n)) } : r;
}
/** What they work on has a name of its own: it stands among their projects under that name, once. */
function working(p: Profile, work: string, id: string, name: string): Profile {
  const q = called({ ...p, items: p.items.map((n) => (n.id === id ? { ...n, kind: 'projects' as const, works: once([...(n.works ?? []), work]).slice(-12) } : n)) }, id, { name }); return fused(q, work, q.items.some((n) => n.id === id) ? id : (q.items.find((n) => !n.filled && plain(n.title) === plain(name))?.id ?? id));
}
/** The one is the other said short: "Uludağ", "UCL". */
const shorter = (a: string, b: string) => { const x = plain(a).split(' '), y = plain(b).split(' '), first = (w: string[]) => w.map((c) => c[0]).join(''); return x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)) || first(x) === y.join('') || first(y) === x.join(''); };
const pair = (a: string, b: string) => [a, b].sort().join('+');
/** The answer carried out. */
export function straighten(p: Profile, f: Found, s: Sheet, now: number): Profile {
  const start = p, moved = new Map<string, string>(), id = (no: number) => { let x = s.ids[no - 1]; while (moved.has(x)) x = moved.get(x)!; return x; }, of = (x?: string) => p.items.find((n) => n.id === x), doubts: Doubt[] = [], did: Did[] = [], apart = new Set((p.look?.apart ?? []).map(([a, b]) => pair(a, b))), shut = (d: Doubt) => !!p.deaf?.['soru.' + d.id];
  const beside = (a: Item, b: Item) => s.told.at.some((x) => { const t = ' ' + clean(x.quote) + ' ', all = calledAll(start); return heardIn(t, a, all) && heardIn(t, b, all); }), doubt = (d: Omit<Doubt, 'id'>) => { const x = { ...d, id: ['dogru', d.kind, ...[d.a, d.b].filter(Boolean).sort(), clean(d.kind === 'ad' ? d.to : '').replaceAll(' ', '-')].join('.') }; if (!shut(x) && !doubts.some((y) => y.id === x.id)) doubts.push(x); };
  // What was tied and never said is untied first: a friend moved to the wrong school does not keep it.
  const wrong = new Set(f.wrong.flatMap((n) => (s.bonds[n - 1] ? [tieKey(s.bonds[n - 1].a, s.bonds[n - 1].b)] : []))); if (wrong.size) p = { ...p, items: p.items.map((n) => (n.ties?.some((t) => wrong.has(tieKey(t.a, t.b))) ? { ...n, ties: n.ties.filter((t) => !wrong.has(tieKey(t.a, t.b))) } : n)) };
  for (const x of f.same) {
    let a = of(id(x.a)), b = of(id(x.b)); if (!a || !b || a.id === b.id || apart.has(pair(a.id, b.id)) || (locked(a) && locked(b))) continue;
    // The one that has the right name stays.
    if (locked(a) || (!locked(b) && plain(a.title) === plain(x.name) && plain(b.title) !== plain(x.name))) [a, b] = [b, a]; const people = a.kind === 'people';
    if (a.filled || b.filled) { if (a.filled === b.filled) continue; const [work, it] = a.filled ? [a, b] : [b, a]; if (x.sure && (it.kind === 'skills' || it.kind === 'projects')) { p = working(p, work.id, it.id, locked(it) ? it.title : x.name || it.title); moved.set(work.id, it.id); } else f.ties.push({ a: String(x.a), b: String(x.b), how: 'konusu', said: 0 }); continue; }
    if (a.kind !== b.kind && (people || b.kind === 'people' || a.kind === 'places' || b.kind === 'places')) continue; const name = locked(b) ? b.title : x.name || b.title, side = people && beside(a, b);
    if (x.sure && !side) { if (a.title !== name) did.push({ id: b.id, from: a.title, to: name, one: true, at: now }); p = one(p, a.id, b.id, name); moved.set(a.id, b.id); } else if (!(side && !x.sure) && plain(a.title) !== plain(b.title)) /* "Annem ile Annem aynı kişi mi?" asks nothing. */ doubt({ kind: 'ayni', a: a.id, b: b.id, from: plain(a.title) === plain(name) ? b.title : a.title, to: name, why: x.why });
  }
  for (const x of f.names) {
    const n = of(id(x.no)); if (!n || locked(n) || n.filled || moved.has(s.ids[x.no - 1])) continue; const kind = x.sort && SHELF[x.sort], other = plain(n.title) !== plain(x.name), /* The same name in its right letters. */ dress = !other && n.title !== x.name, shelf = !!kind && kind !== n.kind && n.kind !== 'people' && kind !== 'people'; if (!other && !dress && !shelf && (!x.who || x.who === n.text)) continue; if (x.sort && (n.kind === 'people') !== (kind === 'people')) continue;
    if (!x.sure) { if (other) doubt({ kind: 'ad', a: n.id, from: n.title, to: x.name, say: x.say, why: x.why }); continue; }
    if (other) did.push({ id: n.id, from: n.title, to: x.name, at: now }); const twin = p.items.find((y) => y.id !== n.id && !y.filled && y.kind === (shelf ? kind : n.kind) && plain(y.title) === plain(x.name)); p = called(p, n.id, { name: x.name, say: x.say, sort: x.sort, who: x.who }); if (twin && !of(n.id)) { moved.set(n.id, twin.id); for (const d of did) if (d.id === n.id) { d.id = twin.id; if (n.kind === 'people') d.one = true; } }
  }
  const told = ' ' + clean(p.items.filter(isTelling).map((n) => n.text).join(' ')) + ' ', heard = (n: Item) => [n.title, ...(n.aka ?? [])].some((x) => told.includes(' ' + clean(x)));
  const off = (n: Item, tool?: true) => {
    // A second row of one that stays, on the wrong shelf: nothing they would miss.
    if (!p.items.some((y) => y.id !== n.id && !isTelling(y) && plain(y.title) === plain(n.title))) did.push({ id: n.id, from: n.title, to: '', at: now, ...(tool ? { tool } : {}), gone: { ...n, from: p.items.filter((y) => y.links.includes(n.id) && isTelling(y)).map((y) => y.id), ties: p.items.flatMap((y) => y.ties ?? []).filter((t) => t.a === n.id || t.b === n.id) } }); p = without(p, n.id);
  };
  for (const no of f.tools ?? []) { const n = of(id(no)); if (n && !n.filled && n.kind !== 'people' && n.kind !== 'education' && !fixed(start, n) && !moved.has(s.ids[no - 1]) && !did.some((d) => d.id === n.id)) off(n, true); }
  for (const x of f.none) {
    const n = of(id(x.no)); if (!n || locked(n) || n.filled || moved.has(s.ids[x.no - 1]) || did.some((d) => d.id === n.id)) continue; /* An earlier look understood it from a word heard wrong: the two do not agree, so it is asked (C179). */ if (!x.sure || (n.derived && n.text && !heard(n))) { doubt({ kind: 'yok', a: n.id, from: n.title, to: '', why: x.why }); continue; }
    off(n);
  }
  const page = (said: number) => { const x = s.told.at[said - 1], n = of(x?.page); return n && { n, quote: x.quote }; }, keys = new Map<string, string>(), /* Two of one first name that had become one. */ parts: [string, string][] = [];
  for (const y of f.made) {
    // "Burak, vinç operatörün" and a son who is Burak too: the second one goes by what he is to them.
    const lone = y.off && y.sort === 'kisi' && y.who ? of(id(y.off)) : undefined, x = lone?.kind === 'people' && plain(lone.title) === plain(y.name) ? { ...y, name: `${y.name} (${y.who})`.slice(0, 80) } : y;
    const on = page(x.said), kind = SHELF[x.sort]; if (!on) continue; const same = p.items.filter((n) => n.kind === kind && !isTelling(n) && [n.title, ...(n.aka ?? [])].some((y) => plain(y) === plain(x.name))), off = x.off && x.sort === 'kisi' ? of(id(x.off)) : undefined, split = off?.kind === 'people' && plain(off.title) !== plain(x.name) && !same.some((n) => n.id !== off.id) ? off : undefined, had = split ? undefined : same.find((n) => shorter(n.title, x.name)); if (had) { keys.set(x.key, had.id); continue; } /* Two firms of nearly one name had been taken for one. */ if (same.length) p = { ...p, items: p.items.map((n) => (same.includes(n) ? { ...n, aka: n.aka?.filter((y) => plain(y) !== plain(x.name)) } : n)) }; if ((p.not ?? []).some((y) => plain(y) === plain(x.name)) || plain(x.name) === plain(p.name)) continue;
    const key = 'u-' + uid(); keys.set(x.key, key); if (split) parts.push([split.id, key]); p = { ...p, items: [{ id: key, title: x.name, kind, text: x.who, links: [], src: on.n.src, at: on.n.at, derived: true, aka: once([x.name, ...(x === y ? [] : [y.name]), ...(/^\p{Lu}/u.test(x.say) ? [x.say] : [])]) }, ...p.items.map((n) => (n.id === on.n.id ? { ...n, links: once([...n.links, key]), autoLinks: once([...(n.autoLinks ?? []), key]) } : n))] };
  }
  const end = (x: string) => (x === 'ben' ? me : /^Y/.test(x) ? keys.get(x) : id(+x));
  for (const x of f.ties) {
    const a = end(x.a), b = end(x.b), on = page(x.said || s.told.at.findIndex((y) => y.quote.includes(of(a)?.text || '\0')) + 1 || 1); if (!a || !b || a === b || !on || (a !== me && !of(a)) || (b !== me && !of(b))) continue; const k = tieKey(a, b), had = p.items.flatMap((n) => n.ties ?? []).find((t) => tieKey(t.a, t.b) === k); if (had && !(had.thought || (wrong.has(k) && !had.as))) continue;
    // Where neither of the two is named in it, it was worked out and not said.
    const t = ' ' + clean(on.quote) + ' ', in_ = (i: string) => i === me || !!of(i)?.filled || [of(i)!.title, ...(of(i)!.aka ?? [])].some((y) => t.includes(' ' + clean(y))), thought = !in_(a) && !in_(b), tie = { a, b, quote: on.quote.slice(0, 460), ...(x.how ? { as: x.how } : {}), ...(thought ? { thought: true as const } : {}) };
    p = { ...p, items: p.items.map((n) => { const ties = n.ties?.filter((y) => tieKey(y.a, y.b) !== k); return n.id === on.n.id ? { ...n, ties: [...(ties ?? []), tie] } : ties && ties.length !== n.ties!.length ? { ...n, ties } : n; }) };
  }
  // An exam is of the school it is at: it stands on that card, and not on the map.
  for (const x of f.days ?? []) { const d = of(s.dayIds[x.t - 1]), b = of(id(x.no)); if (!d || !b || !passes(d)) continue; /* A town only where the day itself names it. */ if (b.kind === 'places' && !heardIn(' ' + clean(d.title + ' ' + d.text) + ' ', b, calledAll(p))) continue; const on = p.items.find((n) => n.id === d.from?.[0]), k = tieKey(d.id, b.id); if (!on || on.ties?.some((t) => tieKey(t.a, t.b) === k)) continue; p = { ...p, items: p.items.map((n) => (n.id === on.id ? { ...n, ties: [...(n.ties ?? []), { a: d.id, b: b.id, quote: d.text.slice(0, 460) }] } : n)) }; }
  // A word heard wrong, only where it was said and only where it still stands.
  for (const x of f.words) { const on = page(x.said), open = doubts.some((d) => [d.from, ...(d.kind === 'ayni' ? [d.to] : [])].some((y) => (' ' + clean(y) + ' ').includes(' ' + clean(x.heard) + ' '))); if (on && !open) p = reworded(p, on.n.id, on.quote, x.heard, x.right); }
  // What no page has ever named and nothing is tied to was made up by whoever read it.
  const words = ' ' + clean(p.items.filter(isTelling).map((n) => n.text).join(' ')) + ' ', tied = new Set(p.items.flatMap((n) => (n.ties ?? []).flatMap((t) => [t.a, t.b]))), fresh = new Set(keys.values()), airy = new Set(p.items.filter((n) => n.derived && !n.filled && !n.named && !n.text && !tied.has(n.id) && !fresh.has(n.id) && SORT[n.kind] && ![n.title, ...(n.aka ?? [])].some((x) => words.includes(' ' + clean(x)))).map((n) => n.id)); if (airy.size) p = { ...p, items: p.items.filter((n) => !airy.has(n.id)), saved: p.saved.filter((x) => !airy.has(x)) };
  // Nobody is left hanging on what is no longer there.
  const there = new Set([me, ...p.items.map((n) => n.id)]); p = { ...p, items: p.items.map((n) => (n.links.every((l) => there.has(l)) ? n : { ...n, links: n.links.filter((l) => there.has(l)) })) };
  return { ...p, look: { v: LOOK, of: stamp(p), at: now, doubts: doubts.slice(0, 8), did: [...(start.look?.did ?? []), ...did].slice(-40), apart: [...(p.look?.apart ?? []), ...parts] } };
}
/** It could not be looked at: not tried again until something new is there. */
export const unlooked = (p: Profile, now: number): Profile => ({ ...p, look: { doubts: [], did: [], apart: [], ...p.look, v: LOOK, of: stamp(p), at: now } });

const WHAT: Partial<Record<Kind, [string, string]>> = { people: [either('the same person', 'aynı kişi mi'), either('Two people', 'Ayrı kişiler')], education: [either('the same school', 'aynı okul mu'), either('Two schools', 'Ayrı okullar')], places: [either('the same place', 'aynı yer mi'), either('Two places', 'Ayrı yerler')] };
export const DOUBT = 'dogru.';
/** What it is not sure it heard right, each with its answers to press. */
export function doubted(p: Profile): (Ask & { item: string })[] {
  const by = new Map(p.items.map((n) => [n.id, n])), clear = (n: Item) => [...new Set([n.title])][0];
  return (p.look?.doubts ?? []).flatMap((d) => {
    const a = by.get(d.a), b = d.b ? by.get(d.b) : undefined; if (!a || (d.kind === 'ayni' && !b) || p.deaf?.['soru.' + d.id]) return []; if (d.kind === 'yok' && p.look!.v < LOOK) return [] /* It is being looked at again. */; if (d.kind === 'yok') return clear(a) === d.from && !locked(a) ? [{ id: d.id, at: 0, item: a.id, text: either(`Is there ${a.kind === 'people' ? 'somebody' : a.kind === 'places' ? 'a place' : 'anything'} called “${d.from}”?`, `“${d.from}” diye ${a.kind === 'people' ? 'biri' : a.kind === 'places' ? 'bir yer' : 'bir şey'} var mı?`), why: d.why, pick: [['1', either('No, you misheard', 'Yok, yanlış duydun')], ['-', either('There is', 'Var')]] as [string, string][] }] : []; if (d.kind === 'ad') return clear(a) === d.from && !locked(a) ? [{ id: d.id, at: 0, item: a.id, text: either(`Did I hear the name “${d.from}” right?`, `“${d.from}” adını doğru mu duydum?`), why: d.why, pick: [['1', d.to], ['-', either(d.from + ' is right', d.from + ' doğru')]] as [string, string][] }] : [];
    const [ask, two] = WHAT[a.kind] ?? [either('the same thing', 'aynı şey mi'), either('Two things', 'Ayrı şeyler')]; return [{ id: d.id, at: 0, item: b!.id, text: either(`Are ${d.from} and ${d.to} ${ask}?`, `${d.from} ile ${d.to} ${ask}?`), why: d.why, pick: [['1', either('The same, called ' + d.to, 'Aynı, adı ' + d.to)], ['2', either('The same, called ' + d.from, 'Aynı, adı ' + d.from)], ['-', two]] as [string, string][] }];
  });
}
/** One of its answers pressed. From then on it is so because they said so. */
export function settled(p: Profile, id: string, what: string, now: number): Profile {
  const d = p.look?.doubts.find((x) => x.id === id); if (!d || !p.look) return p; let q: Profile = { ...p, deaf: { ...p.deaf, ['soru.' + id]: now }, look: { ...p.look, doubts: p.look.doubts.filter((x) => x.id !== id) } };
  if (d.kind === 'ayni' && d.b) { if (what === '-') q = { ...q, look: { ...q.look!, apart: [...q.look!.apart, [d.a, d.b]] } }; else { const name = what === '2' ? d.from : d.to, a = q.items.find((n) => n.id === d.a), keep = a && plain(a.title) === plain(name) ? d.a : d.b, from = keep === d.a ? d.b : d.a; q = one(q, from, keep, name, true); } }
  else if (d.kind === 'yok' && what === '1') q = drop(q, d.a); else if (what === '-') q = { ...q, items: q.items.map((n) => (n.id === d.a ? { ...n, named: true as const } : n)) }; else q = called(q, d.a, { name: what === '1' ? d.to : what, say: what === '1' ? d.say : undefined }, true);
  return { ...q, look: { ...q.look!, of: stamp(q) } };
}
/** The same, said or written instead of pressed. Null where it does not say which. */
export function meantBy(p: Profile, id: string, said: string): string | null {
  const d = p.look?.doubts.find((x) => x.id === id), s = ' ' + clean(said) + ' '; if (!d) return null; const has = (n: string) => s.includes(' ' + clean(n)), two = /\b(ayri|farkli|baska|ikisi de|degil)\b/.test(s);
  if (d.kind === 'ayni') return /\b(ayri|farkli|baska|degil)\b/.test(s) ? '-' : has(d.to) && !has(d.from) ? '1' : has(d.from) && !has(d.to) ? '2' : /\b(evet|ayni|dogru)\b/.test(s) ? '1' : null;
  if (d.kind === 'yok' && /\b(yok|hayir|yanlis|no|nobody|wrong|misheard)\b/.test(s)) return '1'; if (d.kind === 'yok' && /\b(var|evet|dogru|yes|right|there is)\b/.test(s)) return '-'; if (d.to && has(d.to)) return '1'; if (!two && (has(d.from) || /\b(evet|dogru|yes|right)\b/.test(s))) return '-'; const name = said.replace(/^(?:hayır|yok|değil|aslında|doğrusu|no|not|actually)[,\s]+/giu, '').replace(/[.!?…]+$/, '').trim(); return !two && name.split(/\s+/).length < 5 && /^\p{Lu}/u.test(name) ? name : null;
}
/** What it put right lately, the newest first: seen, and taken back where it was not so. */
export const righted = (p: Profile): Did[] => (p.look?.did ?? []).filter((d) => (d.gone ? !p.items.some((n) => n.id === d.id) : p.items.some((n) => n.id === d.id && plain(n.title) === plain(d.to) && !n.named))).reverse();
/** There again, theirs, with what hung on it. */
function back(p: Profile, n: Item): Profile {
  const { ties = [], from = [], ...it } = n, here = new Set([me, n.id, ...p.items.map((x) => x.id)]), pages = p.items.filter((x) => from.includes(x.id)).map((x) => x.id), first = pages[0] ?? p.items.find((x) => x.story)?.id; return { ...p, items: [{ ...it, named: true }, ...p.items.map((x) => ({ ...x, ...(pages.includes(x.id) ? { links: once([...x.links, n.id]) } : {}), ...(x.id === first ? { ties: [...(x.ties ?? []), ...ties.filter((t) => here.has(t.a) && here.has(t.b))] } : {}) }))] };
}
/** Taken back: the name it had, theirs from then on, or two people again. */
export function undone(p: Profile, d: Did): Profile {
  const was = new Set(p.items.map((n) => n.id)), q = d.gone ? back(p, d.gone) : rename(p, d.id, d.one && p.items.find((n) => n.id === d.id)?.kind === 'people' ? d.to + ' ve ' + d.from : d.from), more = d.gone ? [] : q.items.filter((n) => !was.has(n.id)).map((n) => n.id), look = p.look && { ...p.look, did: p.look.did.filter((x) => x !== d && !(x.id === d.id && x.at === d.at && x.from === d.from)), apart: [...p.look.apart, ...more.map((x): [string, string] => [d.id, x])] };
  return look ? { ...q, look: { ...look, of: stamp(q) } } : q;
}
