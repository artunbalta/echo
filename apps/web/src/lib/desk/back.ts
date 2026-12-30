import 'server-only';
import { createHmac, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { adminClient, anonServer } from '@/lib/supabaseAdmin';
import { keyOf } from '@/lib/sealed';
import type { Paid } from './paid';
import { asPlan, type DeskPlan } from './plans';

/**
 * WHERE THE DESKS ARE KEPT (C151). People are Supabase's own accounts; a desk is one private file per person, in a bucket no browser
 * can reach; what is used in a month is a line in the counter the rate limiter already has. Nothing here needs a migration.
 *
 * What a person may do (their plan, their company, which session is good) is in `app_metadata`, which only the server can write.
 */
export interface Person { id: string; mail: string; name: string; plan: DeskPlan; v: number; asked: boolean; /** When they said that what is said of their health, beliefs and love life may be kept and read (C189); 0 is not said, or taken back. */ yes: number; company: string | null; /** What they pay for themselves. */ paid: Paid | null; /** A page to pay on that was opened for them. */ till: string | null; /** Who they were to Stripe when they paid before. */ was: string | null; /** The hour the letter of the morning comes at, where they are; 0 is none (C190). */ morning: number; /** Which address of their calendar is good: every one given out has a higher number, and below nothing it is off. */ feed: number }
export type Change = { name?: string; password?: string; plan?: DeskPlan; v?: number; asked?: boolean; yes?: number; company?: string | null; paid?: Paid | null; till?: string | null; was?: string; morning?: number; feed?: number };
export interface Back {
  create(mail: string, password: string, name: string): Promise<Person | 'taken' | 'weak' | null>;
  enter(mail: string, password: string): Promise<Person | null>;
  person(id: string): Promise<Person | null>;
  find(mail: string): Promise<Person | null>;
  change(id: string, c: Change): Promise<Person | null>;
  remove(id: string): Promise<boolean>;
  /** Null where there is no such file; throws where it could not be read, which is not the same. */
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  drop(paths: string[]): Promise<void>;
  list(folder: string): Promise<string[]>;
  /** Counts one, and says how many there are now. */
  hit(bucket: string, key: string, from: string): Promise<number>;
  count(bucket: string, key: string, from: string): Promise<number>;
  /** Takes one back: the listening did not happen. */
  back(bucket: string, key: string, from: string): Promise<void>;
  /** From `seen` to one more, for one of all who saw the same; the others are told no, and nothing is counted for them. */
  step(bucket: string, key: string, from: string, seen: number): Promise<boolean>;
}
export const BUCKET = 'forenod-desks';
const tidy = (mail: string) => mail.trim().toLowerCase();

type Row = { id: string; email?: string; user_metadata?: Record<string, unknown>; app_metadata?: Record<string, unknown> };
const paidOf = (x: unknown): Paid | null => { const p = x as Paid | null | undefined; return p && typeof p === 'object' && typeof p.sub === 'string' && typeof p.customer === 'string' ? { plan: p.plan === 'ultra' ? 'ultra' : 'pro', sub: p.sub, customer: p.customer, until: Number(p.until) || 0, ending: !!p.ending, late: !!p.late, seen: Number(p.seen) || 0 } : null; };
const from = (u: Row): Person => {
  const mail = u.email ?? '', name = u.user_metadata?.name, app = u.app_metadata ?? {};
  return { id: u.id, mail, name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 48) : mail.split('@')[0], plan: asPlan(app.forenod_plan), v: Number(app.forenod_v) || 0, asked: app.forenod_asked === true, yes: Number(app.forenod_yes) || 0, company: typeof app.forenod_company === 'string' ? app.forenod_company : null, paid: paidOf(app.forenod_paid), till: typeof app.forenod_till === 'string' ? app.forenod_till : null, was: typeof app.forenod_was === 'string' ? app.forenod_was : null, morning: Number(app.forenod_morning) || 0, feed: Number(app.forenod_feed) || 0 };
};
function supabase(db: SupabaseClient): Back {
  const files = db.storage.from(BUCKET), auth = db.auth.admin;
  let made = false;
  const missing = (e: { message?: string; statusCode?: unknown; status?: unknown } | null) => !!e && (/not.?found|does not exist/i.test(e.message ?? '') || String(e.statusCode) === '404' || String(e.status) === '404');
  return {
    async create(mail, password, name) {
      const { data, error } = await auth.createUser({ email: tidy(mail), password, email_confirm: true, user_metadata: { name } });
      if (error) return /already|registered|exists|duplicate/i.test(error.message) ? 'taken' : /password/i.test(error.message) ? 'weak' : null;
      return data.user ? from(data.user) : null;
    },
    async enter(mail, password) {
      const { data, error } = (await anonServer()?.auth.signInWithPassword({ email: tidy(mail), password })) ?? { data: { user: null }, error: null };
      return error || !data.user ? null : from(data.user);
    },
    async person(id) {
      const { data, error } = await auth.getUserById(id);
      return error || !data.user ? null : from(data.user);
    },
    async find(mail) {
      // The service has no "by address", so the pages are gone through; there are few, and this is only asked by a forgotten password or an invitation.
      for (let page = 1; page <= 50; page++) {
        const { data, error } = await auth.listUsers({ page, perPage: 1000 });
        if (error) return null;
        const u = data.users.find((x) => x.email?.toLowerCase() === tidy(mail));
        if (u) return from(u);
        if (data.users.length < 1000) return null;
      }
      return null;
    },
    async change(id, c) {
      const app = { ...(c.plan ? { forenod_plan: c.plan } : {}), ...(c.v !== undefined ? { forenod_v: c.v } : {}), ...(c.asked !== undefined ? { forenod_asked: c.asked } : {}), ...(c.yes !== undefined ? { forenod_yes: c.yes } : {}), ...(c.company !== undefined ? { forenod_company: c.company } : {}), ...(c.paid !== undefined ? { forenod_paid: c.paid } : {}), ...(c.till !== undefined ? { forenod_till: c.till } : {}), ...(c.was !== undefined ? { forenod_was: c.was } : {}), ...(c.morning !== undefined ? { forenod_morning: c.morning } : {}), ...(c.feed !== undefined ? { forenod_feed: c.feed } : {}) };
      const { data, error } = await auth.updateUserById(id, { ...(c.password ? { password: c.password } : {}), ...(c.name !== undefined ? { user_metadata: { name: c.name } } : {}), ...(Object.keys(app).length ? { app_metadata: app } : {}) });
      return error || !data.user ? null : from(data.user);
    },
    async remove(id) {
      return !(await auth.deleteUser(id)).error;
    },
    async read(path) {
      const { data, error } = await files.download(path, { cacheNonce: randomUUID() }, { cache: 'no-store' });
      if (!error) return data.text();
      // Storage answers an absent file and an absent bucket with an empty 400; the list says which it was.
      if (missing(error)) return null;
      const cut = path.lastIndexOf('/'), seen = await files.list(path.slice(0, Math.max(0, cut)), { search: path.slice(cut + 1), limit: 10 });
      if (seen.error ? missing(seen.error) : !seen.data.some((f) => f.name === path.slice(cut + 1))) return null;
      throw Error('desk not read');
    },
    async write(path, text) {
      const put = () => files.upload(path, new Blob([text], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
      let { error } = await put();
      if (error && !made) {
        made = true;
        await db.storage.createBucket(BUCKET, { public: false });
        ({ error } = await put());
      }
      if (error) throw Error('desk not written');
    },
    async drop(paths) {
      if (paths.length) await files.remove(paths);
    },
    async list(folder) {
      const { data, error } = await files.list(folder, { limit: 1000 });
      return error ? [] : data.filter((f) => f.id).map((f) => f.name);
    },
    async hit(bucket, key, window) {
      const { data, error } = await db.rpc('rate_limit_hit', { p_bucket: bucket, p_ip: key, p_window: window });
      if (error || typeof data !== 'number') throw Error('not counted');
      return data;
    },
    async count(bucket, key, window) {
      const { data, error } = await db.from('rate_limit_hits').select('hits').eq('bucket', bucket).eq('ip_hash', key).eq('window_start', window).maybeSingle();
      if (error) throw Error('not counted');
      return Number(data?.hits) || 0;
    },
    async back(bucket, key, window) {
      // Two given back at one moment are two: whoever finds the number changed under them looks again.
      for (let i = 0; i < 6; i++) {
        const n = await this.count(bucket, key, window);
        if (!n) return;
        const { data, error } = await db.from('rate_limit_hits').update({ hits: n - 1 }).eq('bucket', bucket).eq('ip_hash', key).eq('window_start', window).eq('hits', n).select('hits');
        if (error) throw Error('not counted');
        if (data.length) return;
      }
    },
    async step(bucket, key, window, seen) {
      const at = db.from('rate_limit_hits'), { data, error } = seen
        ? await at.update({ hits: seen + 1 }).eq('bucket', bucket).eq('ip_hash', key).eq('window_start', window).eq('hits', seen).select('hits')
        : await at.upsert({ bucket, ip_hash: key, window_start: window, hits: 1 }, { onConflict: 'bucket,ip_hash,window_start', ignoreDuplicates: true }).select('hits');
      if (error) throw Error('not counted');
      return data.length === 1;
    },
  };
}

/** The same, in memory: for trying the whole of it on one's own computer without writing to the live accounts. Never on a deployment. */
export function memory(): Back {
  const people = new Map<string, Person & { password: string }>(), files = new Map<string, string>(), hits = new Map<string, number>(), at = (...k: string[]) => k.join('|');
  const out = (p?: Person & { password: string }): Person | null => { if (!p) return null; const { password: _, ...rest } = p; return { ...rest }; };
  const by = (mail: string) => [...people.values()].find((p) => p.mail === tidy(mail));
  return {
    async create(mail, password, name) { if (by(mail)) return 'taken'; const p = { id: randomUUID(), mail: tidy(mail), name, /* To try a company with: `sirket@…` may found one. */ plan: tidy(mail).startsWith('sirket') ? ('company' as const) : ('free' as const), v: 0, asked: false, yes: 0, company: null, paid: null, till: null, was: null, morning: 0, feed: 0, password }; people.set(p.id, p); return out(p); },
    async enter(mail, password) { const p = by(mail); return p?.password === password ? out(p) : null; },
    async person(id) { return out(people.get(id)); },
    async find(mail) { return out(by(mail)); },
    async change(id, c) { const p = people.get(id); if (!p) return null; people.set(id, { ...p, ...(Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) as Change) } as Person & { password: string }); return out(people.get(id)); },
    async remove(id) { return people.delete(id); },
    async read(path) { return files.get(path) ?? null; },
    async write(path, text) { files.set(path, text); },
    async drop(paths) { for (const p of paths) files.delete(p); },
    async list(folder) { return [...files.keys()].filter((k) => k.startsWith(folder + '/')).map((k) => k.slice(folder.length + 1)).filter((k) => !k.includes('/')); },
    async hit(...k) { const n = (hits.get(at(...k)) ?? 0) + 1; hits.set(at(...k), n); return n; },
    async count(...k) { return hits.get(at(...k)) ?? 0; },
    async back(...k) { const n = hits.get(at(...k)) ?? 0; if (n) hits.set(at(...k), n - 1); },
    async step(bucket, key, from, seen) { const k = at(bucket, key, from); if ((hits.get(k) ?? 0) !== seen) return false; hits.set(k, seen + 1); return true; },
  };
}
const G = globalThis as unknown as { __forenodDesks?: Back };
const practice = () => process.env.NODE_ENV !== 'production' && process.env.FORENOD_DESKS === 'memory';
/** Nothing where there are no keys: then nobody can sign in, and the page says so. */
export function back(): Back | null {
  if (practice()) return (G.__forenodDesks ??= memory());
  const db = adminClient();
  return db && supabase(db);
}
/** The key the cookies are signed with, made of one only the server has, so that there is nothing more to set. */
export const secret = (): string => { const k = practice() ? 'yalnız bu bilgisayarda' : keyOf('SUPABASE_SERVICE_ROLE_KEY'); return k && createHmac('sha256', k).update('forenod masa 1').digest('hex'); };
