/**
 * ASKED OF ONE'S OWN PAGES (C162). `recall.ts` finds what was said among facts that carry their kind; here the pages and ties of the desk are made into such facts.
 * What is shown is always their own sentence and the day they said it. That something was said later does not make the earlier thing untrue, so the earlier is shown as earlier and no more.
 */
import { me, type Item, type Profile } from './memory';
import { bits, breathe, clean } from './hear';
import { about, asked, recall, rows, type Fact, type Row } from './recall';

const MINE = 'ben', DAY = (at: string | number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** What a tie to each shelf can be about; the first is meant where the words name none of them, and '' is nothing in particular. */
const CAN: Partial<Record<Item['kind'], string[]>> = { places: ['', 'ev', 'gezi'], education: ['okul'], projects: ['is', 'takim'], groups: ['', 'takim', 'spor'], people: ['', 'sevgili'], skills: ['', 'spor'], career: ['is'] };
const PAGE = new Set<Item['kind']>(['journal', 'notes', 'meetings', 'events', 'decisions', 'ideas', 'goals', 'projects', 'career', 'education']);
const kindOf = (as: string, quote: string, other: Item | undefined, but: string[]) => {
  const can = other && CAN[other.kind]; if (!can) return undefined;
  for (const t of [as, quote]) { const hit = about(t, but).find(([r, n]) => can.includes(r) && (can[0] !== '' || n >= 2)); if (hit) return hit[0]; } return can[0] || undefined;
};
/** A name as it stands in a sentence: by itself, or with a case put behind it. */
const CASE = /^(y?[iu]|[yn]?[ae]|n?[iu]n|n?[dt][ae](n|ki\w*)?|y?l[ae]|l[ae]r\w*|gil\w*)$/, named = (word: string, name: string) => word === name || (name.length > 2 && word.startsWith(name) && CASE.test(word.slice(name.length)));
export type Memory = { rows: Row[]; people: { title: string; names: string[] }[]; things: string[] };
/** Every tie with the sentence it was said in, and every other sentence with whoever it is about. */
export function memory(p: Profile): Memory {
  const by = new Map(p.items.map((n) => [n.id, n])), folk = p.items.filter((n) => n.kind === 'people').map((n) => ({ title: n.title, names: [...new Set([n.title, ...(n.aka ?? [])].map(clean).filter((x) => x.length > 1))] })), facts: Fact[] = [];
  // In a page a name is written large: "canım sıkıldı" is not about Can, nor "denize girdik" about Deniz.
  const about1 = (t: string) => { const w = t.split(/\s+/).filter((x) => /^[^\p{L}]*\p{Lu}/u.test(x)).map(clean); return folk.filter((f) => f.names.some((n) => w.some((x) => named(x, n.split(' ')[0])))).map((f) => f.title); };
  for (const n of p.items) {
    if (n.filled || n.derived || !PAGE.has(n.kind) || !n.text) continue;
    const parts = n.parts?.length ? n.parts.map((x) => ({ text: x.text, at: DAY(x.at) })) : [{ text: n.text, at: DAY(n.at) }], day = (q: string) => parts.find((x) => x.text.includes(q))?.at ?? parts[0].at, had = new Set<string>();
    for (const t of n.ties ?? []) {
      if (t.thought || !t.quote) continue; const name = (id: string) => (id === me ? MINE : by.get(id)?.title), a = name(t.a), b = name(t.b); if (!a || !b) continue; had.add(clean(t.quote));
      const ends: [string, Item | undefined, string][] = [], who = (id: string) => id === me || by.get(id)?.kind === 'people'; if (who(t.a)) ends.push([a, by.get(t.b), b]); if (who(t.b)) ends.push([b, by.get(t.a), a]);
      // Whoever is tied to the person themselves is asked for by either name.
      for (const [w, other, what] of ends) { const rel = kindOf(t.as ?? '', t.quote, t.a === me || t.b === me ? other ?? by.get(t.a === me ? t.b : t.a) : other, [a, b].flatMap((x) => clean(x).split(' '))); facts.push({ id: n.id, at: day(t.quote), text: t.quote, who: w, ...(rel ? { rel, what } : { what }) }); }
    }
    for (const x of parts) for (const s of bits(x.text).flatMap(breathe)) { if (had.has(s.t)) continue; const of = about1(s.raw); for (const who of of.length ? of : [MINE]) facts.push({ id: n.id, at: x.at, text: s.raw, who }); }
  }
  return { rows: rows(facts), people: folk, things: [...new Set(p.items.filter((n) => !n.filled && ['places', 'education', 'projects', 'groups', 'skills', 'career'].includes(n.kind)).map((n) => n.title))] };
}
export type Told = { id: string; text: string; at: string };
/** `first` is what answers it, `beside` what was said with it, `before` what was said of the same thing earlier, `near` the closest where nothing answers it. `month` where that month was asked about and nothing said of it. */
export type Answer = { first?: Told; beside: Told[]; before: Told[]; near: Told[]; who: string[]; month?: string };
const FIRST = /\b(ben|benim|bana|beni|bende|benden|kendim\w*)\b|\w(yorum|yordum|m[iu]sim|m[iu]stim|cag[iu]m|ceg[iu]m|d[iu]m|t[iu]m|yd[iu]m)\b/, BELIEF = /\b(san|zannet|bil|dusun|inan|varsay|tahmin)\w*\b/g;
export function ask(m: Memory, q: string, now: number, /** What whoever listened to the question says it is about; the words decide where nobody did. */ heard?: { rel?: string; thought: boolean } | null): Answer | null {
  const text = q.trim(); if (!text) return null; const t = clean(text), w = t.split(' '), hit = (n: string) => { const k = n.split(' '); return w.some((x, i) => named(x, k[0]) && k.slice(1).every((y, j) => w[i + 1 + j]?.startsWith(y))); };
  // A whole name goes before a first name that several people share.
  const whole = m.people.filter((f) => f.names.some((n) => n.includes(' ') && hit(n))), who = (whole.length ? whole : m.people.filter((f) => f.names.some((n) => hit(n.split(' ')[0])))).map((f) => f.title);
  // Where the listener names none of the eight but a word of the question says one plainly, the word is taken.
  const [x, y] = about(text, who.flatMap((n) => clean(n).split(' '))), a = asked(text, [], m.things, DAY(now), heard ? { thought: heard.thought, rel: heard.rel ?? (x?.[1] >= 2 && x[1] > (y?.[1] ?? 0) ? x[0] : undefined) } : undefined);
  // Nobody is named and it is asked in the first person: it is about themselves.
  a.who = who.length ? who : FIRST.test(t.replace(BELIEF, '')) ? [MINE] : [];
  if (/\b(19|20)\d\d/.test(t)) { a.on = a.by = DAY(now); delete a.month; }
  const say = (r: Row): Told => ({ id: r.of, text: r.text, at: r.at }), once = (l: Row[], but: string[] = []) => { const seen = new Set(but); return l.filter((r) => { const k = clean(r.text); return seen.has(k) ? false : !!seen.add(k); }).map(say); };
  let r = recall(m.rows, a, text), month: string | undefined; if (a.month && (r.none || !r.hits.length)) { month = a.month; r = recall(m.rows, { ...a, on: DAY(now), by: DAY(now) }, text); }
  // A word of the question itself, other than a name, stands in the sentence; where a name is all that was asked, whatever is told of them will do.
  const names = who.flatMap((n) => clean(n).split(' ')), words = w.filter((x) => x.length > 2 && !names.some((y) => x.startsWith(y))), says = (h: Row) => { const l = clean(h.text).split(' '); return words.some((x) => l.some((y) => y.startsWith(x.slice(0, 5)))); };
  // Where a name is all that was said, the newest of them comes first.
  const sure: Row[] = who.length && !words.length ? m.rows.filter((x) => x.who && who.includes(x.who) && !x.gone).sort((x, y) => y.at.localeCompare(x.at)) : r.hits.filter((h) => (a.rel ? h.score >= 9.4 : says(h))), top = r.none ? undefined : sure[0];
  if (!top) return { beside: [], before: [], near: once(r.hits.filter((h) => who.length || says(h))).slice(0, 3), who: a.who, month };
  const same = a.rel && a.who.length && top.rel === a.rel && top.who ? [...m.rows].filter((x) => x.who === top.who && x.rel === top.rel && x.text !== top.text).sort((x, y) => y.at.localeCompare(x.at)) : [], mine = [clean(top.text)];
  const beside = once([...same.filter((x) => x.at === top.at), ...sure.slice(1).filter((x) => !same.some((y) => y.of === x.of && y.text === x.text))], mine).slice(0, 3), before = once(same.filter((x) => x.at < top.at), [...mine, ...beside.map((x) => clean(x.text))]).slice(0, 3);
  return { first: say(top), beside, before, near: [], who: a.who, month };
}
