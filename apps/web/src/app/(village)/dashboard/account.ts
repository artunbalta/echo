/**
 * An account on one's own computer (C146). What a browser keeps is lost with the browser, and a life is too much to tell twice. So
 * where Forenod runs on the person's own machine their desk is also written to a file beside it, and any browser on that machine opens
 * onto the same person. On the live site the account is the one they signed in to (C151): the desk goes there a moment after each change,
 * and only its owner can open it. Without signing in nothing is sent anywhere.
 */
import type { Buy, Me } from '@/lib/desk/plans';
import { joined, seen, type Seen } from './joined';
import type { Profile } from './memory';
import { askNearby, nearby } from './nearby';
import { KEY } from './stored';
import { tongue } from './tongue';

const call = (body: object) => askNearby('hesap', { headers: { 'Content-Type': 'application/json', 'x-forenod': 'local' }, cache: 'no-store', body: JSON.stringify(body) });
export { joined as join };
/** Whose desk this is on the live site (C151): nobody's, until they have signed in. */
let mine: Me | null = null, rev = -1, /** What both sides held when they last agreed. Every open page knows its own. */ base: Seen | undefined, /** Which writing of the file on this computer this page has seen. */ stood = 0, elsewhere: (theirs: Profile) => void = () => {}, trouble: (what: 'giris' | 'yazilmadi' | 'buyuk' | '') => void = () => {};
export function signedIn(me: Me | null, on: { elsewhere: (theirs: Profile) => void; trouble: (what: 'giris' | 'yazilmadi' | 'buyuk' | '') => void }) { mine = me; elsewhere = on.elsewhere; trouble = on.trouble; }
export const online = () => !!mine && !nearby();
const SYNC = KEY + 'sync', far = (body: object, last = false) => fetch('/api/masa/defter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(body), keepalive: last });
/** Which account this browser's copy belongs to, up to when it had been sent there, and what was in it then; `by` is the page that sent it. */
type Sync = { id: string; at: number; seen?: Seen; by?: string };
const PAGE = Math.random().toString(36).slice(2), HAND = KEY + 'hand', name = () => mine?.id ?? 'bura', synced = (): Sync | null => { try { return JSON.parse(localStorage.getItem(SYNC) ?? 'null'); } catch { return null; } };
const note = (p: Profile | null) => { base = p ? seen(p) : undefined; const say = (x: Sync) => localStorage.setItem(SYNC, JSON.stringify(x)), at = { id: name(), at: p?.updated ?? 0 }; try { say({ ...at, seen: base, by: PAGE }); } catch { try { say(at); } catch { /* it is asked for whole next time */ } } };
/** What this browser's copy and the kept one both held: only where the page that last wrote the copy is the one that had sent it. */
const agreed = (s: Sync | null): Seen | undefined => { try { return s?.id === name() && s.seen && s.by === localStorage.getItem(HAND) ? s.seen : undefined; } catch { return undefined; } };
/** The other side's desk and this page's, made into one; from here on theirs is what both held. What this page would go back to is made one with it as well. */
export function meet(theirs: Profile, ...own: Profile[]): Profile[] { const all = own.map((p) => joined(theirs, p, base)!); note(theirs); return all; }
/** The browser's own copy goes with the person: somebody else signing in here finds nothing of it. */
export function forget() { try { for (const k of ['self', 'mode', 'sync', 'hand', 'olcum', 'lang']) localStorage.removeItem(KEY + k); } catch { /* nothing was kept */ } }
/** One made of two is newer than both of them: it is by the hour of its writing that a page knows whether somebody else was there (C169). */
export const newer = (p: Profile): Profile => ({ ...p, updated: Math.max(Date.now(), (p.updated ?? 0) + 1) });
const both = (file: Profile | null, own: Profile | null, was?: Seen) => { const one = joined(file, own, was); return one && file && own ? newer(one) : one; };
/** The desk as it is kept, with what this browser has and has not sent yet. */
export async function openAccount(local: Profile | null): Promise<{ profile: Profile | null; /** This browser had a desk before there was an account. */ first: boolean }> {
  if (nearby()) {
    const s = synced();
    try {
      const r = await call({ op: 'oku' }), { profile } = (await r.json()) as { profile: Profile | null }, file = r.ok && profile && Array.isArray(profile.items) ? profile : null, same = !!file && !!local && s?.id === 'bura' && !!s.seen && s.at === (local.updated ?? 0), one = same ? file : both(file, local, agreed(s));
      stood = file?.updated ?? 0; note(file); if (one && one !== file && one.items.length) keepAccount(one); return { profile: one, first: false };
    } catch { return { profile: local, first: false }; }
  }
  if (!mine) return { profile: local, first: false };
  const s = synced(), own = s && s.id !== mine.id ? null : local; if (own !== local) forget();
  try {
    const r = await far({ op: 'oku' }); if (!r.ok) { trouble(r.status === 401 ? 'giris' : 'yazilmadi'); return { profile: own, first: false }; }
    const got = (await r.json()) as { profile: Profile | null; rev: number }, file = got.profile && Array.isArray(got.profile.items) ? got.profile : null; rev = got.rev;
    // Nothing was changed here since it was last sent: the kept one is the newer, and what was taken out of it elsewhere stays out.
    const same = !!file && !!own && s?.id === mine.id && s.at === (own.updated ?? 0), profile = same ? file : both(file, own, agreed(s)); note(file);
    if (profile && profile !== file && profile.items.length) keepAccount(profile);
    return { profile, first: !s && !!own?.items.length };
  } catch { trouble('yazilmadi'); return { profile: own, first: false }; }
}
let wait: ReturnType<typeof setTimeout> | undefined, last: Profile | undefined, busy: Promise<void> = Promise.resolve();
async function put(p: Profile, closing: boolean) {
  if (nearby()) {
    const r = await call({ op: 'yaz', profile: p, over: stood }); if (r.ok) { stood = p.updated; note(p); return; } if (r.status !== 409) throw Error('hesap');
    const { profile } = (await r.json()) as { profile: Profile }; stood = profile.updated; elsewhere(profile); return;
  }
  // A closing page may only send a little; what is too long for that waits in this browser and goes the next time.
  const r = await far({ op: 'yaz', profile: p, rev }, closing && JSON.stringify(p).length < 60_000);
  if (r.ok) { rev = ((await r.json()) as { rev: number }).rev; note(p); trouble(''); return; }
  if (r.status === 409) { const got = (await r.json()) as { profile: Profile | null; rev: number }; rev = got.rev; if (got.profile) elsewhere(got.profile); else { note(null); last ??= p; } if (last) keepAccount(last); return; }
  trouble(r.status === 401 ? 'giris' : r.status === 413 ? 'buyuk' : 'yazilmadi'); last ??= p; if (r.status >= 500) { clearTimeout(wait); wait = setTimeout(send, 15_000); }
}
/** What is sent is the desk as it is when its turn comes, and not as it was when it was asked for: the one before it may have come back with what somebody else had written (C169). */
const send = (closing = false) => { if (!last) return; busy = busy.then(async () => { const p = last; if (!p) return; last = undefined; try { await put(p, closing); } catch { trouble('yazilmadi'); last ??= p; clearTimeout(wait); wait = setTimeout(send, 15_000); } }); };
/** Written a moment after the last change, one at a time. */
export function keepAccount(p: Profile) { if (!nearby() && !mine) return; try { localStorage.setItem(HAND, PAGE); } catch { /* then it is made one without it */ } last = p; clearTimeout(wait); wait = setTimeout(send, nearby() ? 500 : 1800); }
/** The line is there again. */
export function againAccount() { if (last) { clearTimeout(wait); send(); } }
/** The tab is closing. */
export function flushAccount() { clearTimeout(wait); send(true); }
/** Whatever is still waiting is sent, and it is known when it has gone. */
export async function settleAccount() { clearTimeout(wait); send(); await busy; return !last; }

/** One word to the account itself: a name, a password, going out. `at` is the company beside it. */
export async function tell<T = { me: Me }>(body: object, at: '' | '/sirket' = ''): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try { const r = await fetch('/api/masa' + at, { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(body) }), data = await r.json().catch(() => ({})); return r.ok ? { ok: true, data: data as T } : { ok: false, error: String((data as { error?: string }).error ?? 'olmadi') }; } catch { return { ok: false, error: 'baglanti' }; }
}
/** To Stripe's page: to buy a plan, or to their card and bills (C154). The page is left; what comes back is why it was not, or who they are now where they had paid already. */
export async function toStripe(body: { op: 'ode'; plan: Buy } | { op: 'kart' | 'bitir' }): Promise<{ error: string } | { me: Me } | null> {
  const r = await tell<{ url?: string; me?: Me }>({ ...body, lang: tongue() }); if (!r.ok) return { error: r.error };
  if (r.data.me) return { me: r.data.me }; if (!r.data.url) return { error: 'odeme' };
  await settleAccount(); location.assign(r.data.url); return null;
}
/** From one's own computer into the account online, because its owner pressed for it: both are made one, and both places have it. */
export async function moveUp(mail: string, password: string, p: Profile): Promise<{ profile: Profile } | string> {
  const go = await tell({ op: 'gir', mail, password }); if (!go.ok) return go.error;
  try {
    for (let i = 0; i < 3; i++) {
      const at = await far({ op: 'oku' }); if (!at.ok) return 'olmadi'; const got = (await at.json()) as { profile: Profile | null; rev: number }, profile = { ...joined(got.profile, p)!, updated: Date.now() };
      const r = await far({ op: 'yaz', profile, rev: got.rev }); if (r.ok) return { profile }; if (r.status !== 409) return 'olmadi';
    }
    return 'olmadi';
  } catch { return 'baglanti'; } finally { void tell({ op: 'cik' }); }
}
