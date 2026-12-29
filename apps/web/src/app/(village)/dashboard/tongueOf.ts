/**
 * In which language a desk opens, found before any of it is loaded (C186): its words are made once, when the page is, so it has to be known by then.
 * It is the desk's own: what was chosen for it in the settings, or Turkish where somebody told something before there was a choice. A desk
 * with nothing on it yet speaks as the site does to whoever came. What is not known in this browser is asked of the account.
 */
import type { Profile } from './memory';
import { KEY } from './keys';
import type { Tongue } from './tongue';

const AT = KEY + 'lang', got = (at: string): unknown => { try { return JSON.parse(localStorage.getItem(at) ?? 'null'); } catch { return null; } };
const known = (x: unknown): x is Tongue => x === 'en' || x === 'tr';
/** What a desk says of itself; nothing where nothing was told. */
export const ownTongue = (p: Pick<Profile, 'lang' | 'items'> | null | undefined): Tongue | undefined => (p?.lang ? p.lang : p?.items?.length ? 'tr' : undefined);
/** What the desk last opened here spoke, for a page beside it (C187). */
export const keptTongue = (): Tongue | undefined => { const t = (got(AT) as { t?: unknown } | null)?.t; return known(t) ? t : undefined; };
/** Kept in this browser for the one whose desk it is. */
export const keepTongue = (who: string, t: Tongue) => { try { localStorage.setItem(AT, JSON.stringify({ who, t })); } catch { /* it is found out again next time */ } };
export async function tongueOf(who: string | null, site: Tongue, ask: () => Promise<Response>, wait = 6000): Promise<Tongue> {
  if (who === null) return site;
  const kept = got(AT) as { who?: string; t?: unknown } | null; if (kept?.who === who && known(kept.t)) return kept.t;
  const whose = (got(KEY + 'sync') as { id?: string } | null)?.id, here = whose === undefined || whose === who ? ownTongue(got(KEY + 'self') as Profile | null) : undefined; if (here) { keepTongue(who, here); return here; }
  try { const r = await Promise.race([ask(), new Promise<null>((ok) => setTimeout(() => ok(null), wait))]); if (r?.ok) { const t = ownTongue(((await r.json()) as { profile?: Profile | null }).profile) ?? site; keepTongue(who, t); return t; } } catch { /* it opens as the site speaks, and says so itself once it knows better */ }
  return site;
}
/** The page is made again in the other language, once: a desk that says something else each time does not turn for ever. */
export function turnTo(who: string, t: Tongue, again = false): boolean {
  keepTongue(who, t); try { const mark = KEY + 'turned'; if (!again && sessionStorage.getItem(mark) === t) return false; if (!again) sessionStorage.setItem(mark, t); } catch { if (!again) return false; }
  location.reload(); return true;
}
