/**
 * What an answer would be worth (C155). A thing not known is worth finding out only where some answer to it would change what is done, and
 * only as far as doing it better outweighs the trouble of finding out. The sums are the ordinary ones of the value of information:
 *   R(H) = min_a E[L(a, Y)]      V(q) = R(H) − Σ_z P(z) R(H, z)      net = V(q) − cost
 * They are used here for the one thing the desk is slow to do, which is to ask. The chances and the scale of a loss are assumed, and are named as
 * such where they are used (`ROAD`); nothing of this is shown to anybody as a likelihood.
 */
import type { Ask } from './asks';
import { gap, most, ways, type Choice } from './choice';
import { either } from './tongue';

/** The way that costs least on the whole, and what it costs. Between two that cost the same it is the first by name, so that the same question always has the same answer. */
export function best(chance: number[], loss: Record<string, number[]>): { act: string; risk: number } {
  if (Math.abs(chance.reduce((s, p) => s + p, 0) - 1) > 1e-9 || chance.some((p) => p < 0)) throw Error('chance');
  const all = Object.keys(loss).sort().map((act) => { if (loss[act].length !== chance.length) throw Error('loss'); return { act, risk: chance.reduce((s, p, i) => s + p * loss[act][i], 0) }; }); if (!all.length) throw Error('loss');
  return all.reduce((a, b) => (b.risk < a.risk - 1e-12 ? b : a));
}
export type Worth = { first: string; value: number; net: number; after: { p: number; act: string; risk: number }[] };
/** `answers[state][answer]` is how likely each answer is where that is how things stand. An answer that says nothing leaves everything as it was. */
export function worthOf(chance: number[], loss: Record<string, number[]>, answers: number[][], cost: number): Worth {
  if (answers.length !== chance.length || new Set(answers.map((r) => r.length)).size !== 1 || answers.some((r) => Math.abs(r.reduce((s, p) => s + p, 0) - 1) > 1e-9 || r.some((p) => p < 0))) throw Error('answers');
  const now = best(chance, loss), after: Worth['after'] = [];
  for (let z = 0; z < answers[0].length; z++) { const both = chance.map((p, i) => p * answers[i][z]), p = both.reduce((s, x) => s + x, 0); if (p) after.push({ p, ...best(both.map((x) => x / p), loss) }); }
  const value = now.risk - after.reduce((s, a) => s + a.p * a.risk, 0); return { first: now.act, value, net: value - cost, after };
}

/** ASSUMED, not measured: how long the way there and back is where nobody said; an hour of the work left undone is a whole loss; not doing what one wanted at all is `wish` of one; being asked costs `ask`. */
export const ROAD = { min: [0, 20, 40, 60, 90], chance: [0.2, 0.25, 0.25, 0.2, 0.1], wish: 0.4, ask: 0.05 };
/** Whether how long the way is, is worth asking of somebody who has not said it. */
export function roadWorth(c: Pick<Choice, 'now' | 'want'>): Worth | null {
  if (c.now.travel !== undefined) return null; const top = c.want ?? 60, all = [...new Set([...ways(c), ...ROAD.min.map((m) => Math.min(top, most({ ...c.now, travel: m })))])].filter((m) => m <= Math.max(top, 60));
  const loss = Object.fromEntries(all.map((m) => [String(m).padStart(4, '0'), ROAD.min.map((travel) => Math.min(1, gap({ ...c.now, travel }, m) / 60) + ROAD.wish * (1 - Math.min(1, m / top)))]));
  return worthOf(ROAD.chance, loss, ROAD.min.map((_, i) => ROAD.min.map((__, j) => (i === j ? 1 : 0))), ROAD.ask);
}
const GO = /(gid|gel(?!i[nş])|yürü|buluş|uğra|in(elim|mek|iyor)|çık(alım|mak)|çağır|davet|ziyaret|gez|konser|maç|sinema|tiyatro|düğün|piknik|yemeğe|kahveye|çaya)|\b(?:go|going|come|coming|meet|meeting|visit|join|trip|concert|match|cinema|theatre|theater|wedding|picnic|dinner|lunch|coffee|walk|see)\b/iu;
/** The question itself, or nothing: it is put only about going somewhere, for a day still ahead, and only where the answer would change what fits. */
export function askRoad(c: Choice | undefined): (Ask & { item: string }) | null {
  const want = c?.facts.find((f) => f.part === 'want'); if (!c || c.over || !want || !GO.test(want.quote)) return null; const w = roadWorth(c); if (!w || w.net <= 0) return null;
  const day = c.day !== undefined ? new Date(c.day).toLocaleDateString('tr-TR', { weekday: 'long' }) : ''; return { id: 'yol.' + c.id, item: want.page, at: want.at, text: either(`How long does it take to get there${c.day !== undefined ? ' on ' + new Date(c.day).toLocaleDateString('en-GB', { weekday: 'long' }) : ''}?`, `${day ? day[0].toLocaleUpperCase('tr-TR') + day.slice(1) + ' günü' : 'Gideceğin yere'} yol ne kadar sürer?`), why: either('How much time is left depends on it.', 'Ne kadar vakit kalacağı buna bağlı.') };
}
