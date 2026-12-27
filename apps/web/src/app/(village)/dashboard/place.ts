/**
 * Where they were on the desk, and what they were in the middle of saying (C166). A page that is opened afresh, by them or by itself, opens there
 * with the words still in the box. It is kept in this one tab, for the one whose desk it is, and for a day.
 */
const KEY = 'forenod.yer', DAY = 864e5;
export type Half = { /** Where it was going: `gun`, `gecmis`, a shelf of the card, or `soru.` and a question. */ slot: string; words: string; at: number; /** Written, not spoken. */ typed?: true };
type Place = { who: string; page?: string; half?: Half };
let who = '';
function read(): Place {
  try { const p = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Place | null; if (p && p.who === who) return p; } catch { /* nothing was kept */ }
  return { who };
}
function write(p: Place) { try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* it opens on the map */ } }
/** Whose desk this is; what is there of it. Somebody else's is not looked at. */
export function resume(id: string, now = Date.now()): { page?: string; half?: Half } {
  who = id; const { page, half } = read(); return { page, half: half && half.words?.trim() && now - half.at < DAY ? half : undefined };
}
export const stand = (page: string) => write({ ...read(), page });
/** What there is of it so far; nothing, once it was kept or thought better of. */
export function saying(slot: string, words: string, typed = false) { const { half: _, ...p } = read(); write(words.trim() ? { ...p, half: { slot, words, at: Date.now(), ...(typed ? { typed: true as const } : {}) } } : p); }
export function leavePlace() { try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ } }
