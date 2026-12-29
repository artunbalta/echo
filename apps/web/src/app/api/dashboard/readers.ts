/**
 * The four readings of a page (`gercek`: what was said and is not so; `anla`: who and what ties them; `sor`: what is left open; `defter`: what it puts on the calendar), the three of everything they told together
 * (`yol`: what is open in their life; `ay`: the ways it can go; `gun`: what their days are made of, C180), the map of it held against all of it (`dogru`, C178), the hearing of a question (`soru`), its answer out of all they told (`cevap`), and what the desk wrote put into English (`dil`, C186), held
 * to their limits in one place. Who answers is given: the model on one's own computer (`route.ts`), or the paid one where somebody is
 * signed in (`api/masa/oku`).
 */
import { readAnswer } from './answer';
import { readDays, readHinges, readLife } from './hinges';
import { KINDS, readAsks, readHomes, readSeats, readThings, readTies } from './mind';
import { readAsked } from './heed';
import { readHours } from './hours';
import { readNews, readPlans, readWorks } from './plans';
import { readUnreal } from './real';
import { readStraight } from './straight';
import { readEnglish } from './tongue';

type Ask = (system: string, turns: string[], tokens: number, weigh?: boolean | 'hard') => Promise<string>;
export const READINGS = { gercek: 60_000, anla: 400_000, sor: 60_000, defter: 60_000, soru: 1_500, yol: 260_000, ay: 260_000, gun: 260_000, dogru: 260_000, cevap: 260_000, dil: 60_000 } as const;
export type Reading = keyof typeof READINGS;
/** Read from all of it at once, by the better reader, and counted by itself. */
export const deep = (type: Reading): type is 'yol' | 'ay' | 'gun' | 'dogru' => type === 'yol' || type === 'ay' || type === 'gun' || type === 'dogru';
export const isReading = (x: string | null): x is Reading => !!x && Object.hasOwn(READINGS, x);
/** The first listening to a page: the one that is counted. */
export const first = (type: Reading, body: { things?: unknown }) => type === 'anla' && !Array.isArray(body.things);
const words = (x: unknown, n: number, long: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length < long).slice(0, n) : []);
/** Nothing where what was sent is not such a question; throws where it could not be read. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function reading(type: Reading, body: any, ask: Ask): Promise<object | null> {
  if (!body || typeof body.text !== 'string' || body.text.length > (deep(type) || type === 'cevap' ? 90_000 : 9000)) return null;
  const { text } = body as { text: string };
  if (deep(type)) {
    if (!text.trim()) return null;
    if (type === 'dogru') { const rows = words(body.rows, 140, 400), f = body.fresh as { rows?: unknown; said?: unknown } | undefined, whole = (x: unknown, most: number) => (Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n) && n > 0 && n <= most) : []); return rows.length ? readStraight(text, rows, words(body.lines, 180, 260), words(body.apart, 40, 180), ask, words(body.days, 30, 300), f && typeof f === 'object' ? { rows: whole(f.rows, rows.length), said: whole(f.said, 5000) } : undefined) : null; }
    const today = String(body.today ?? '').slice(0, 40), open = words(body.open, 30, 420);
    if (type === 'yol') return readHinges(text, today, new Date(), open, ask, words(body.stand, 3, 200), words(body.asked, 60, 200));
    if (type === 'gun') return readDays(text, today, open, words(body.may, 40, 20), words(body.names, 40, 60), ask, words(body.close, 60, 12));
    return open.length ? readLife(text, today, open, ask) : null;
  }
  // Asked of all of it, and answered with their own sentences (C175).
  if (type === 'cevap') return text.trim() && typeof body.question === 'string' && body.question.trim() ? readAnswer(text, body.question, String(body.today ?? '').slice(0, 40), words(body.rows, 60, 240), ask) : null;
  if (type === 'gercek') return { marks: await readUnreal(text, words(body.known, 80, 180), ask) };
  if (type === 'anla') {
    const { known, pairs, two, self, live, day, things } = body;
    // First who there is, and with that in hand what ties them.
    if (!Array.isArray(things)) return { things: await readThings(text, words(known, 160, 180), words(pairs, 120, 180), words(two, 120, 180), ask, typeof self === 'string' ? self.slice(0, 48) : '') };
    const all = things.slice(0, 120).map((t: { name: unknown; as: unknown; sort: unknown; who: unknown }) => ({ who: typeof t.who === 'string' ? t.who.slice(0, 60) : undefined, name: String(t.name).slice(0, 90), as: words(t.as, 120, 180), sort: KINDS.find((k) => k === t.sort) })), seats = await readSeats(all, ask), [ties, homes] = await Promise.all([readTies(text, all, words(two, 120, 180), ask, seats, day === true), readHomes(text, all, seats, ask, typeof live === 'string' ? live.slice(0, 60) : '')]);
    return { ties, seats, homes };
  }
  if (type === 'soru') return text.trim() ? readAsked(text, ask) : null;
  // What the desk wrote, for one that speaks English (C186).
  if (type === 'dil') { const list = words(body.texts, 60, 401); return list.length ? readEnglish(list, text, ask) : null; }
  if (type === 'sor') {
    const own = (x: unknown) => (Array.isArray(x) ? x : []).slice(0, 3).map((a: { id: unknown; text: unknown; why: unknown; who: unknown }) => ({ ...(typeof a.who === 'string' ? { who: a.who.slice(0, 80) } : {}), id: String(a.id).slice(0, 90), text: String(a.text).slice(0, 130), why: String(a.why ?? '').slice(0, 90) }));
    return readAsks(text, words(body.facts, 60, 300), words(body.before, 60, 300), ask, own(body.first), own(body.open), String(body.today ?? '').slice(0, 40));
  }
  const [news, plans, works, hours] = await Promise.all([readNews(text, String(body.today ?? '').slice(0, 40), words(body.open, 30, 400), ask), readPlans(text, words(body.known, 80, 400), ask, body.story === true, typeof body.met === 'string' ? body.met.slice(0, 48) : undefined), Array.isArray(body.works) ? readWorks(text, words(body.works, 24, 120), ask) : [], typeof body.hours === 'string' ? readHours(text, body.hours.slice(0, 400), ask) : undefined]);
  return { news, plans: [...plans, ...works], ...(hours ? { hours } : {}) };
}
