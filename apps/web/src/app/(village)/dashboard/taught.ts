/**
 * What the reader wrote for a desk, in the desk's own language (C186). Whoever reads a life writes its titles, its questions and its months in one
 * language, and the rules go by those words; so they are kept as they were written. On a desk that speaks English each of them is put into
 * English once, by the same reader, and kept beside them. Their own words are never touched: only what the desk wrote is sent for it.
 */
import type { Held, Line, Side } from './hinges';
import type { Profile } from './memory';
import { askReader } from './nearby';
import { tongue } from './tongue';
import { strange, teach as learnMore, worded } from './words';

/** Where in an answer there are words to be shown, and not a mark, a name or a sentence of theirs. */
const SHOWN = new Set(['title', 'name', 'ask', 'past', 'then', 'why', 'first', 'text', 'gone', 'stayed', 'as', 'how', 'what', 'city']);
const LETTERS = /\p{L}{2}/u, MOST = 400, ROUND = 40;
function gather(x: unknown, own: string, out: Set<string>, on = false): void {
  if (typeof x === 'string') { const s = x.trim(); if (on && LETTERS.test(s) && s.length <= MOST && !own.includes(s) && strange(s)) out.add(s); return; }
  if (Array.isArray(x)) { for (const y of x) gather(y, own, out, on); return; }
  if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) gather(y, own, out, SHOWN.has(k) || (typeof y === 'object' && y !== null && !Array.isArray(y)));
}
/** A name written small in what was told comes back with a Turkish capital, İris for iris. Said in English it is Iris, unless they wrote it with the dot themselves. */
export function undotted<T>(x: T, own: string): T {
  if (typeof x === 'string') return x.replace(/İ(\p{L}*)/gu, (w, rest: string) => (!own.includes(w) && (own.includes('i' + rest) || own.includes('I' + rest)) ? 'I' + rest : w)) as T;
  if (Array.isArray(x)) return x.map((y) => undotted(y, own)) as T;
  return x && typeof x === 'object' ? (Object.fromEntries(Object.entries(x).map(([k, y]) => [k, undotted(y, own)])) as T) : x;
}
/** What stands in an answer that nobody has put into English yet. `own` is what the person said: what is a piece of that is theirs. */
export const unsaidIn = (answer: unknown, own: string): string[] => { const out = new Set<string>(); gather(answer, own, out); return [...out]; };
const tried = new Map<string, number>();
/** Puts them into English and keeps them; what does not come back is shown as it was written and asked for again another time. */
export async function putInto(words: string[], context: string, signal?: AbortSignal): Promise<boolean> {
  const list = words.filter((w) => (tried.get(w) ?? 0) < 2); if (tongue() === 'tr' || !list.length) return false; for (const w of list) tried.set(w, (tried.get(w) ?? 0) + 1);
  const rounds: string[][] = [[]]; let size = 0; for (const w of list) { if (rounds.at(-1)!.length >= ROUND || size > 4500) { rounds.push([]); size = 0; } rounds.at(-1)!.push(w); size += w.length; }
  const got = await Promise.all(rounds.slice(0, 8).map(async (texts) => { try { const r = await askReader('dil', { text: context.slice(0, 8000), texts }, signal), said = r.ok ? ((await r.json()) as { said?: unknown }).said : null; return Array.isArray(said) ? texts.flatMap((t, i): [string, string][] => (typeof said[i] === 'string' && said[i] ? [[t, said[i]]] : [])) : []; } catch { return []; } }));
  const all = Object.fromEntries(got.flat()); if (!Object.keys(all).length) return false; learnMore(all); return true;
}
/** What stands on a desk already: titles the desk gave, what somebody is to them, what it asks, and the months ahead. */
export function untaught(p: Profile): string[] {
  if (tongue() === 'tr') return []; const own = p.items.filter((n) => !n.derived && !n.filled).map((n) => n.text).join('\n'), out = new Set<string>();
  for (const n of p.items) gather({ ...((n.filled || n.derived) && n.kind !== 'people' ? { title: n.title } : {}), ...(n.derived && n.text.length < 90 ? { text: n.text } : {}), ...(n.ties?.length ? { ties: n.ties.map((t) => ({ as: t.as })) } : {}), ...(n.asks?.length ? { asks: n.asks.map((a) => ({ text: a.text, why: a.why })) } : {}), ...(n.loose ? { what: n.loose } : {}) }, own, out);
  if (p.hinges) gather({ list: p.hinges.list, life: p.hinges.life, kit: p.hinges.kit, ground: { city: p.hinges.ground.city } }, own, out); return [...out];
}
const line = <T extends Line>(l: T): T => ({ ...l, text: worded(l.text) }), two = (s: Side): Side => ({ ...s, name: worded(s.name), then: worded(s.then) });
const each = <A, B>(o: Record<string, A>, f: (a: A) => B): Record<string, B> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
/** What is open in their life and the months ahead of it, as this desk says them. The marks the rules go by stay. */
export function asSaid(h: Held): Held {
  if (tongue() === 'tr') return h; const pair = (x: { day: Line; after: Line }) => ({ ...x, day: line(x.day), after: line(x.after) });
  return {
    ...h, shut: h.shut.map((s) => ({ ...s, ask: worded(s.ask), name: worded(s.name) })),
    list: h.list.map((x) => ({ ...x, ask: worded(x.ask), ...(x.past ? { past: worded(x.past) } : {}), why: worded(x.why), first: worded(x.first), a: two(x.a), b: two(x.b) })),
    ...(h.life ? { life: { ...h.life, months: each(h.life.months, line), ways: each(h.life.ways, (w) => ({ ...w, ...pair(w) })) } } : {}),
    ...(h.kit ? { kit: { ...h.kit, days: h.kit.days.map(line), outs: h.kit.outs.map(line), may: each(h.kit.may, (l) => l.map(pair)), met: h.kit.met.map((m) => ({ day: line(m.day), gone: worded(m.gone), stayed: worded(m.stayed) })), ...(h.kit.folk ? { folk: each(h.kit.folk, pair) } : {}) } } : {}),
  };
}
