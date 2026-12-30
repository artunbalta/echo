/**
 * TWO COPIES OF ONE DESK, MADE INTO ONE (C169). Somebody tells on their phone and on their computer, or tells with no line and the line comes back: then there are two desks that were one
 * once. What either says since then stays, and what either took away since then stays away, because it is known what both held when they last agreed. Only marks of that are
 * kept, never the words.
 *
 * Where it is not known, nothing that was told is lost, and what was taken away on one side alone may be there again.
 */
import { cleanStudy, mergedEnrollment, mergeEntry } from './weekStudy';
import { clean } from './hear';
import { later as laterRead } from './hinges';
import type { Item, Profile } from './memory';
import { together } from './sealed';

/** What both held: a mark for each record, and the plain lists. */
export type Seen = { items: Record<string, string>; saved: string[]; done: string[] };
function mark(x: unknown): string { const s = JSON.stringify(x); let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
/** A telling of the story by itself, so that two added on two sides are both there. */
const part = (id: string, at: number) => id + '#' + at;
export function seen(p: Profile): Seen {
  const items: Record<string, string> = {}; for (const n of p.items) { if (n.filled) continue; items[n.id] = mark(n); if (n.story) for (const x of n.parts ?? []) items[part(n.id, x.at)] = mark(x.text); } return { items, saved: p.saved, done: p.done };
}
type Three<T> = { now?: T; old?: T; was?: string; mark: (x: T) => string };
/** Which of the two stands: the one that was changed since they agreed; the newer where both were; and what one took away is away. */
function pick<T>({ now, old, was, mark: m }: Three<T>): T | 'both' | undefined {
  if (now && old) { const a = m(now), b = m(old); return a === b || b === was ? now : a === was ? old : 'both'; }
  return was === undefined ? (now ?? old) : undefined;
}
const only = (xs: string[]) => [...new Set(xs)], some = <T>(xs: T[], key: (x: T) => string) => xs.filter((x, i) => xs.findIndex((y) => key(y) === key(x)) === i);
/** The story of a life, added to on both sides: every telling of either, each read or still to be read as it was where it was told. */
function both(now: Item, old: Item, named: (id: string) => string[], was?: Seen): Item {
  if (now.decision && old.decision) return (old.decision.outcome?.at ?? 0) > (now.decision.outcome?.at ?? 0) ? mergeEntry(old,now) : mergeEntry(now,old);
  if (!now.story || !old.story) return now;
  const of = (n: Item) => (n.parts?.length ? n.parts : [{ text: n.text, at: Date.parse(n.at) || 0 }]), all = only([...of(old), ...of(now)].map((x) => String(x.at))).map(Number).sort((a, b) => a - b), parts = all.flatMap((at) => {
    const n = of(now).find((x) => x.at === at), o = of(old).find((x) => x.at === at), s = pick({ now: n, old: o, was: was?.items[part(now.id, at)], mark: (x) => mark(x.text) }); return s === 'both' ? [n!] : s ? [s] : [];
  });
  // From the older one comes only what stands on a telling the newer one has not: the rest has been read again since, and perhaps rightly for the first time.
  const more = ' ' + clean(parts.filter((x) => !of(now).some((y) => y.at === x.at)).map((x) => x.text).join(' ')), there = (q: string) => !!q && more.includes(clean(q)), met = (xs?: string[]) => (xs ?? []).filter((id) => named(id).some((x) => more.includes(' ' + clean(x))));
  const text = parts.map((x) => x.text).join('\n\n'), kept = <T extends { quote: string }>(xs?: T[], ys?: T[]) => some([...(xs ?? []), ...(ys ?? []).filter((y) => there(y.quote))], (x) => JSON.stringify(x)), todo = only([...(old.todo ?? []), ...(now.todo ?? [])]).filter((t) => text.includes(t)), later = now.waits || old.waits, unread = later || now.analysis === 'pending' || old.analysis === 'pending' || !!todo.length;
  return {
    ...now, parts, text, links: only([...now.links, ...met(old.links)]), autoLinks: only([...(now.autoLinks ?? []), ...met(old.autoLinks)]), ties: some([...(now.ties ?? []), ...(old.ties ?? []).filter((t) => there(t.quote))], (t) => [t.a, t.b].sort().join('|')), plans: kept(now.plans, old.plans), news: kept(now.news, old.news),
    seals: some([...(now.seals ?? []), ...(old.seals ?? [])], (s) => s.id), asks: some([...(now.asks ?? []), ...(old.asks ?? [])], (a) => a.id), aka: now.aka ?? old.aka,
    // Whichever was not read to its end is read now; where both were, nothing is.
    ...(unread ? { analysis: later ? ('failed' as const) : ('pending' as const), read: Math.min(now.read ?? 0, old.read ?? 0) || undefined, todo: todo.length && now.read && old.read ? todo : undefined } : {}), waits: later,
  };
}
export function joined(a: Profile | null, b: Profile | null, was?: Seen): Profile | null {
  if (!a || !b) return a ?? b;
  // What was erased altogether stays erased, even where another browser went on working on it after.
  const gone = Math.max(a.wiped ?? 0, b.wiped ?? 0), left = (p: Profile): Profile => ((p.wiped ?? 0) >= gone ? p : { ...p, wiped: gone, done: [], saved: [], deaf: {}, hinges: undefined, sealed: undefined, look: undefined, items: p.items.filter((n) => {
    // A future appointment may belong to a plan created before the desk was erased.
    const plan = n.extraFor ? p.items.find(i => i.id === n.extraFor)?.decision : n.decision;
    return (plan?.created ?? (n.extraFor ? 0 : Date.parse(n.at))) > gone;
  }) });
  const [now, old] = ((a.updated ?? 0) >= (b.updated ?? 0) ? [a, b] : [b, a]).map(left), mine = new Map(now.items.map((n) => [n.id, n])), theirs = new Map(old.items.map((n) => [n.id, n])), lists = (k: 'saved' | 'done') => only([...now[k], ...old[k]]).filter((x) => !was?.[k].includes(x) || (now[k].includes(x) && old[k].includes(x)));
  const saved = lists('saved'), one = (id: string): Item | undefined => { const n = mine.get(id), o = theirs.get(id), s = pick({ now: n, old: o, was: was?.items[id], mark }); return s === 'both' ? both(n!, o!, (x) => { const i = theirs.get(x); return i ? [i.title, ...(i.aka ?? [])] : []; }, was) : s; };
  let items = only([...old.items.filter((n) => !mine.has(n.id)), ...now.items].map((n) => n.id)).map((id) => one(id)).filter((n): n is Item => !!n);
  // Whoever both sides met for the first time is one person and not two.
  const to = new Map<string, string>(), first = new Map<string, string>(); for (const n of [...items].sort((x, y) => Number(mine.has(y.id)) - Number(mine.has(x.id)))) { if (!n.derived || n.filled) continue; const k = n.kind + '/' + clean(n.title), f = first.get(k); if (!f) first.set(k, n.id); else if (!(mine.has(f) && mine.has(n.id)) && !(theirs.has(f) && theirs.has(n.id))) to.set(n.id, f); }
  const at = (x: string) => to.get(x) ?? x; if (to.size) items = items.filter((n) => !to.has(n.id)).map((n) => ({ ...n, links: only(n.links.map(at)).filter((x) => x !== n.id), ...(n.autoLinks ? { autoLinks: only(n.autoLinks.map(at)) } : {}), ...(n.ties ? { ties: n.ties.map((t) => ({ ...t, a: at(t.a), b: at(t.b) })).filter((t) => t.a !== t.b) } : {}) }));
  // What was only understood is there with the words it was understood from, and not without them: those have been read again since, or taken away.
  const held = new Set(items.filter((n) => !n.derived && !n.filled).flatMap((n) => [...n.links, ...(n.autoLinks ?? []), ...(n.ties ?? []).flatMap((t) => [t.a, t.b])])), stays = (n: Item) => !n.derived || !!n.filled || held.has(n.id) || saved.includes(n.id) || (mine.has(n.id) && (theirs.has(n.id) || !was || n.links.length > 0));
  const here = new Set(['me', ...items.filter(stays).map((n) => n.id)]), known = new Set([...mine.keys(), ...theirs.keys()]), there = (x: string) => here.has(x) || !known.has(x);
  items = items.filter(stays).map((n) => (n.links.every(there) && (n.autoLinks ?? []).every(there) && (n.ties ?? []).every((t) => there(t.a) && there(t.b)) ? n : { ...n, links: n.links.filter(there), ...(n.autoLinks ? { autoLinks: n.autoLinks.filter(there) } : {}), ...(n.ties ? { ties: n.ties.filter((t) => there(t.a) && there(t.b)) } : {}) }));
  const looks = [now.look, old.look].filter((x) => !!x).sort((x, y) => y.at - x.at), look = looks[0] && { ...looks[0], did: some(looks.flatMap((x) => x.did), (d) => d.id + d.from + d.at).slice(-40), apart: some(looks.flatMap((x) => x.apart), (x) => [...x].sort().join('+')) };
  const hinges = laterRead(now.hinges, old.hinges), sealed = together(now.sealed, old.sealed), fixes = some([...(now.fixes ?? []), ...(old.fixes ?? [])], (f) => f.from), not = only([...(now.not ?? []), ...(old.not ?? [])]);
  const weekStudy = mergedEnrollment(a,b);
  return cleanStudy({ ...old, ...now, ...(a.weekStudy || b.weekStudy ? {weekStudy} : {}), name: now.name === 'Ben' ? old.name : now.name, items, done: lists('done'), saved: only(saved.map(at)), deaf: { ...old.deaf, ...now.deaf }, snooze: { ...old.snooze, ...now.snooze }, ...(hinges ? { hinges } : {}), ...(sealed ? { sealed } : {}), ...(look ? { look } : {}), ...(fixes.length ? { fixes } : {}), ...(not.length ? { not } : {}), ...(old.team || now.team ? { team: { ...old.team, ...now.team } } : {}), ...(old.words || now.words ? { words: { ...old.words, ...now.words } } : {}) });
}
