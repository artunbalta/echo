/**
 * An account on one's own computer (C146). What a browser keeps is lost with the browser, and a life is too much to tell twice. So
 * where Forenod runs on the person's own machine their desk is also written to a file beside it, and any browser on that machine opens
 * onto the same person. On the live site there is no such file and nothing is sent: there the account is still this browser.
 */
import type { Profile } from './memory';
import { askNearby, nearby } from './nearby';

const call = (body: object) => askNearby('hesap', { headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' }, cache: 'no-store', body: JSON.stringify(body) });
/** Two copies of one desk, made into one: what was said in either stays, with what was understood from it, the newer of the two is believed, and what was erased stays erased, even where another browser went on working on it after. */
export function join(a: Profile | null, b: Profile | null): Profile | null {
  if (!a || !b) return a ?? b; const gone = Math.max(a.wiped ?? 0, b.wiped ?? 0), left = (p: Profile): Profile => ((p.wiped ?? 0) >= gone ? p : { ...p, wiped: gone, done: [], saved: [], deaf: {}, items: p.items.filter((n) => Date.parse(n.at) > gone) });
  const [now, old] = ((a.updated ?? 0) >= (b.updated ?? 0) ? [a, b] : [b, a]).map(left), has = new Set(now.items.map((n) => n.id)), lost = old.items.filter((n) => !has.has(n.id)), of = new Set(lost.filter((n) => !n.derived).flatMap((n) => [...n.links, ...(n.autoLinks ?? [])])),
    // What was only understood comes back with the words it was understood from, not without them: those have been read again since.
    more = lost.filter((n) => !n.derived || of.has(n.id) || now.saved.includes(n.id));
  return { ...now, name: now.name === 'Ben' ? old.name : now.name, items: [...more, ...now.items], done: [...new Set([...now.done, ...old.done])], saved: [...new Set([...now.saved, ...old.saved])], deaf: { ...old.deaf, ...now.deaf } };
}
export async function openAccount(): Promise<Profile | null> {
  if (!nearby()) return null; try { const r = await call({ op: 'oku' }); if (!r.ok) return null; const { profile } = (await r.json()) as { profile: Profile | null }; return profile && Array.isArray(profile.items) ? profile : null; } catch { return null; }
}
let wait: ReturnType<typeof setTimeout> | undefined, last: Profile | undefined, busy: Promise<void> = Promise.resolve();
const send = () => { const p = last; if (!p) return; last = undefined; busy = busy.then(async () => { try { await call({ op: 'yaz', profile: p }); } catch { /* the browser still has it, and the next change carries it over */ } }); };
/** Written a moment after the last change, one at a time. */
export function keepAccount(p: Profile) { if (!nearby()) return; last = p; clearTimeout(wait); wait = setTimeout(send, 500); }
/** The tab is closing. */
export function flushAccount() { clearTimeout(wait); send(); }
