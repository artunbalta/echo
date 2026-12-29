import { example, type Profile } from './memory';
import { openOf, sealedOf } from './ornek';
import { KEY } from './keys';
import { either } from './tongue';
/** Where the desk keeps itself: in this browser, under two names, their own and the example's. */
export { KEY };
/** The example is somebody else in the other language: a copy of the one is not opened as the other (C186). */
export const EXAMPLE = either('example.en', 'example');
/** The example was once called by a real name. A copy kept from then gives its additions to the new one and is let go. */
export function current(was: Profile): Profile {
  // Its months are always the coming ones.
  const p = { ...was, hinges: openOf(Date.now()), sealed: sealedOf(Date.now()) }; if (p.name !== 'Artun Balta' || !p.items.some((n) => n.id === 'study') || p.items.some((n) => n.id === 'g1')) return p;
  const next = example(), has = new Set(next.items.map((n) => n.id)); return { ...next, items: [...p.items.filter((n) => !has.has(n.id)), ...next.items], done: p.done, snooze: p.snooze, saved: p.saved, updated: p.updated };
}
export function read(sample: boolean): Profile | null { const json = localStorage.getItem(KEY + (sample ? EXAMPLE : 'self')); return json ? (sample ? current(JSON.parse(json) as Profile) : (JSON.parse(json) as Profile)) : null; }
export function stored(): { profile: Profile | null; sample: boolean } { try { const sample = localStorage.getItem(KEY + 'mode') === 'example'; return { profile: read(sample), sample }; } catch { return { profile: null, sample: true }; } }
