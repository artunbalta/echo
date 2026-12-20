import { json, sql, type Tx } from '@forenod/db';
import { bytesToHex, newId, randomBytes } from '@forenod/record';
import { Fail, digest, iso, token, type Ctx } from './env.ts';
import { write } from './record.ts';
import { post, type Lang } from './email.ts';
import { admit } from './cohorts.ts';

export interface User {
  id: string;
  pub: string;
  email: string | null;
  name: string | null;
  anonymous: boolean;
  lang: Lang;
  tz: string;
  settings: Settings;
  created_at: Date;
  joined_at: Date | null;
}
export interface Settings {
  paused?: { why: 'you' | 'breaker' | 'plan'; until: string | null } | null;
  guard?: { always: string[]; predicted: boolean; budget: number };
  corrections?: boolean;
  repo_names?: boolean;
  full_commands?: boolean;
  owners?: string[];
  digest?: 'daily' | 'weekly' | 'off';
  reminders?: boolean;
  pilot?: boolean;
  hide_p?: boolean;
  status_line?: boolean;
  analytics?: boolean;
  llm_baseline?: boolean;
  min_p?: number;
  keep?: string;
  /** kinds of action the person does not want to be offered */ never_offer?: string[];
  /** their agents may send their echo into the village, call it back and read what it did there (walk.ts) */ echo_out?: boolean;
  /** how their echo plays may be held against how they decide at work, in the dark (shadow.ts) */ shadow?: boolean;
}
export interface Who {
  user: User;
  session: string;
  fresh: boolean;
}
const DAY = 86_400_000;
export const FRESH = 15 * 60_000;
const asUser = (r: any): User => ({ ...r, settings: r.settings ?? {} });
export const userById = async (c: Ctx, id: string): Promise<User | null> => {
  const r = await c.db.one(sql`select * from users where id = ${id}`);
  return r ? asUser(r) : null;
};
export async function newUser(
  c: Ctx,
  o: { email?: string; lang?: Lang; tz?: string; ref?: string; name?: string } = {},
): Promise<User> {
  const id = newId('usr');
  const pub = 'p_' + bytesToHex(randomBytes(12));
  await c.db.run(
    sql`insert into users (id, pub, email, name, anonymous, lang, tz, ref, joined_at) values (${id}, ${pub}, ${o.email ?? null}, ${o.name ?? null}, ${!o.email}, ${o.lang ?? 'en'}, ${tz(o.tz)}, ${o.ref?.slice(0, 64) ?? null}, ${o.email ? iso(c.now()) : null})`,
  );
  return (await userById(c, id))!;
}
export function tz(v?: string): string {
  try {
    if (v) {
      new Intl.DateTimeFormat('en', { timeZone: v });
      return v;
    }
  } catch {
    /* not a place */
  }
  return 'UTC';
}

// Web sessions. The cookie holds a random token, the database only its hash.
export async function openSession(c: Ctx, user: string, fresh: boolean, ua?: string): Promise<string> {
  const t = token('fws');
  await c.db.run(
    sql`insert into web_sessions (id, user_id, created_at, fresh_at, expires_at, ua) values (${digest(t)}, ${user}, ${iso(c.now())}, ${fresh ? iso(c.now()) : null}, ${iso(c.now() + (fresh ? 60 : 180) * DAY)}, ${ua?.slice(0, 200) ?? null})`,
  );
  return t;
}
export async function who(c: Ctx, cookie?: string | null): Promise<Who | null> {
  if (!cookie || !/^fws_[0-9a-f]{64}$/.test(cookie)) return null;
  const r = await c.db.one(
    sql`select s.id as sid, s.fresh_at, u.* from web_sessions s join users u on u.id = s.user_id where s.id = ${digest(cookie)} and s.expires_at > ${iso(c.now())}`,
  );
  if (!r) return null;
  const { sid, fresh_at, ...u } = r;
  return {
    user: asUser(u),
    session: sid,
    fresh: !!fresh_at && c.now() - new Date(fresh_at).getTime() < FRESH,
  };
}
export const closeSession = (c: Ctx, id: string): Promise<number> =>
  c.db.run(sql`delete from web_sessions where id = ${id}`);

// Sign-in by a link in an email.
export async function askLink(
  c: Ctx,
  o: { email: string; anon?: string; next?: string; lang: Lang },
): Promise<{ sent: boolean; url?: string }> {
  const email = o.email.trim().toLowerCase();
  const t = token('fml');
  await c.db.run(
    sql`insert into login_tokens (hash, email, anon_user, next, lang, created_at, expires_at) values (${digest(t)}, ${email}, ${o.anon ?? null}, ${safeNext(o.next)}, ${o.lang}, ${iso(c.now())}, ${iso(c.now() + 20 * 60_000)})`,
  );
  const link = `${c.env.app}/signin/open?t=${t}`;
  const tr = o.lang === 'tr';
  const r = await post(c, {
    kind: 'signin',
    to: email,
    subject: tr ? 'Forenod giriş bağlantın' : 'Your sign-in link for Forenod',
    lines: [
      tr
        ? 'Bu bağlantı seni Forenod’a sokar. Yirmi dakika geçerli, bir kez çalışır.'
        : 'This link signs you in to Forenod. It works once, for twenty minutes.',
      { link: tr ? 'Giriş yap' : 'Sign in', url: link },
      {
        small: tr
          ? 'Bunu sen istemediysen bir şey yapmana gerek yok.'
          : 'If you didn’t ask for this, there is nothing to do.',
      },
    ],
  });
  if (c.env.local && c.env.open && !r.sent)
    console.log(`\n  Somebody asked to sign in as ${email}. If that was you, open:\n  ${link}\n`);
  return { sent: r.sent, ...(c.env.local && !c.env.open && !r.sent ? { url: link } : {}) };
}
export const safeNext = (n?: string | null): string | null =>
  n && /^\/(?![/\\])[\w\-./?=&%:~+,]*$/.test(n) && n.length < 1500 ? n : null;
export const peekLink = async (c: Ctx, t: string): Promise<{ email: string } | null> =>
  ((await c.db.one(
    sql`select email from login_tokens where hash = ${digest(t)} and used_at is null and expires_at > ${iso(c.now())}`,
  )) as any) ?? null;
export async function useLink(
  c: Ctx,
  t: string,
  o: { ref?: string; tz?: string } = {},
): Promise<{ user: User; next: string | null; isNew: boolean }> {
  const r = await c.db.one(
    sql`update login_tokens set used_at = ${iso(c.now())} where hash = ${digest(t)} and used_at is null and expires_at > ${iso(c.now())} returning email, anon_user, next, lang`,
  );
  if (!r) throw new Fail(410, 'link_expired', 'This link has been used or is too old. Ask for a new one.');
  const x = await joinUp(c, { email: r.email, anon: r.anon_user, lang: r.lang, ...o });
  return { ...x, next: r.next };
}
/** One account per address. What an anonymous player did before signing in comes along. */
export async function joinUp(
  c: Ctx,
  o: {
    email: string;
    anon?: string | null;
    lang?: Lang;
    name?: string;
    ref?: string;
    tz?: string;
    /** let in by turns */ code?: string;
  },
): Promise<{ user: User; isNew: boolean }> {
  const email = o.email.toLowerCase();
  const have = await c.db.one(sql`select id from users where email = ${email}`);
  const anon = o.anon ? await userById(c, o.anon) : null;
  const guest = anon?.anonymous ? anon : null;
  if (have) {
    if (guest && guest.id !== have.id) await bring(c, guest.id, have.id);
    return { user: (await userById(c, have.id))!, isNew: false };
  }
  return admit(c, o, async () => {
    if (guest) {
      await c.db.run(
        sql`update users set email = ${email}, anonymous = false, joined_at = ${iso(c.now())}, lang = ${o.lang ?? guest.lang}, name = ${o.name ?? null} where id = ${guest.id}`,
      );
      return { user: (await userById(c, guest.id))!, isNew: true };
    }
    return {
      user: await newUser(c, { email, lang: o.lang, name: o.name, ref: o.ref, tz: o.tz }),
      isNew: true,
    };
  });
}
/** Move a guest's games into an account that already exists: written again into its record in the same order, seals before answers, marked as brought. */
async function bring(c: Ctx, from: string, to: string): Promise<void> {
  await c.db.tx(async (t) => {
    const evs = await t.all(
      sql`select type, ts, source, data from events where user_id = ${from} and type in ('prediction.sealed', 'game.choice', 'prediction.revealed', 'game.self_report') order by n`,
    );
    if (evs.length)
      await write(
        t,
        c,
        to,
        evs.map((e) => ({
          type: e.type,
          source: e.source,
          data: { ...e.data, at: e.data.at ?? e.ts, brought: true },
        })),
      );
    await t.run(sql`update seals set user_id = ${to} where user_id = ${from}`);
    await t.run(sql`update game_sessions set user_id = ${to} where user_id = ${from}`);
    await t.run(sql`update game_choices set user_id = ${to} where user_id = ${from}`);
    await t.run(sql`update shares set user_id = ${to} where user_id = ${from}`);
    await t.run(sql`update duels set user_id = ${to} where user_id = ${from}`);
    await t.run(
      sql`insert into self_reports (user_id, data, at) select ${to}, data, at from self_reports where user_id = ${from} on conflict (user_id) do nothing`,
    );
    await t.run(sql`delete from users where id = ${from}`);
  });
}

// The command line signs in with a code shown in the terminal (RFC 8628). Its tokens belong to one device and turn over every hour.
const CODE = 'BCDFGHJKLMNPQRSTVWXZ';
const HOUR = 3_600_000;
export async function deviceCode(
  c: Ctx,
  o: { name: string; os?: string; version?: string },
): Promise<{
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
  interval: number;
}> {
  const code = token('fdc');
  const b = randomBytes(8);
  const u = [...b].map((x) => CODE[x % CODE.length]).join('');
  const user_code = `${u.slice(0, 4)}-${u.slice(4)}`;
  await c.db.run(
    sql`insert into device_codes (hash, user_code, name, os, cli_version, created_at, expires_at) values (${digest(code)}, ${user_code}, ${o.name.slice(0, 80)}, ${o.os?.slice(0, 60) ?? null}, ${o.version?.slice(0, 20) ?? null}, ${iso(c.now())}, ${iso(c.now() + 600_000)})`,
  );
  return {
    device_code: code,
    user_code,
    verification_uri: `${c.env.app}/device`,
    verification_uri_complete: `${c.env.app}/device?code=${user_code}`,
    expires_in: 600,
    interval: 2,
  };
}
export const waitingDevice = async (
  c: Ctx,
  user_code: string,
): Promise<{ name: string; os: string | null } | null> =>
  ((await c.db.one(
    sql`select name, os from device_codes where user_code = ${user_code.toUpperCase()} and state = 'waiting' and expires_at > ${iso(c.now())}`,
  )) as any) ?? null;
export async function answerDevice(c: Ctx, user: string, user_code: string, yes: boolean): Promise<void> {
  const n = await c.db.run(
    sql`update device_codes set state = ${yes ? 'approved' : 'denied'}, user_id = ${user} where user_code = ${user_code.toUpperCase()} and state = 'waiting' and expires_at > ${iso(c.now())}`,
  );
  if (!n)
    throw new Fail(
      404,
      'code_unknown',
      'That code is not waiting any more. Run forenod login again for a new one.',
    );
}
export interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  device_id: string;
  token_type: 'bearer';
}
export async function deviceToken(
  c: Ctx,
  code: string,
): Promise<Tokens & { user: { id: string; email: string | null; lang: Lang } }> {
  return c.db
    .tx(async (t) => {
      const r = await t.one(sql`select * from device_codes where hash = ${digest(code)} for update`);
      if (!r || new Date(r.expires_at).getTime() < c.now()) throw new Fail(400, 'expired_token');
      if (r.state === 'denied') throw new Fail(400, 'access_denied');
      const last = r.polled_at ? new Date(r.polled_at).getTime() : 0;
      if (r.state === 'waiting') {
        if (c.now() - last < 900) throw new Fail(400, 'slow_down');
        throw new Pending(digest(code));
      }
      if (r.state !== 'approved') throw new Fail(400, 'expired_token');
      await t.run(sql`update device_codes set state = 'used' where hash = ${r.hash}`);
      const id = newId('dev');
      await t.run(
        sql`insert into devices (id, user_id, name, os, cli_version, created_at, seen_at) values (${id}, ${r.user_id}, ${r.name}, ${r.os}, ${r.cli_version}, ${iso(c.now())}, ${iso(c.now())})`,
      );
      const u = (await t.one(sql`select id, email, lang from users where id = ${r.user_id}`))!;
      return { ...(await issue(t, c, id, r.user_id)), user: { id: u.id, email: u.email, lang: u.lang } };
    })
    .catch(async (e) => {
      if (e instanceof Pending) {
        await c.db.run(sql`update device_codes set polled_at = ${iso(c.now())} where hash = ${e.hash}`);
        throw new Fail(400, 'authorization_pending');
      }
      throw e;
    });
}
class Pending extends Error {
  readonly hash: string;
  constructor(hash: string) {
    super('pending');
    this.hash = hash;
  }
}
async function issue(t: Tx, c: Ctx, device: string, user: string): Promise<Tokens> {
  const a = token('fda'),
    r = token('fdr');
  for (const [x, kind, ms] of [
    [a, 'access', HOUR],
    [r, 'refresh', 90 * DAY],
  ] as const)
    await t.run(
      sql`insert into device_tokens (hash, device_id, user_id, kind, created_at, expires_at) values (${digest(x)}, ${device}, ${user}, ${kind}, ${iso(c.now())}, ${iso(c.now() + ms)})`,
    );
  return {
    access_token: a,
    refresh_token: r,
    expires_in: HOUR / 1000,
    device_id: device,
    token_type: 'bearer',
  };
}
/** A refresh token works once. For two minutes the old one is still taken, since several hooks can run at the same moment; after that, using it again means it leaked, and the device is signed out. */
export async function refreshDevice(c: Ctx, refresh: string): Promise<Tokens> {
  const out = await c.db.tx(async (t): Promise<Tokens | 'stolen'> => {
    const r = await t.one(
      sql`select dt.*, d.revoked_at from device_tokens dt join devices d on d.id = dt.device_id where dt.hash = ${digest(refresh)} and dt.kind = 'refresh' for update of dt`,
    );
    if (!r || r.revoked_at || new Date(r.expires_at).getTime() < c.now())
      throw new Fail(401, 'invalid_grant', 'Signed out. Run forenod login.');
    if (r.replaced_at && c.now() - new Date(r.replaced_at).getTime() > 120_000) {
      await t.run(sql`update devices set revoked_at = ${iso(c.now())} where id = ${r.device_id}`);
      return 'stolen';
    }
    if (!r.replaced_at)
      await t.run(sql`update device_tokens set replaced_at = ${iso(c.now())} where hash = ${r.hash}`);
    await t.run(
      sql`delete from device_tokens where device_id = ${r.device_id} and expires_at < ${iso(c.now() - DAY)}`,
    );
    return issue(t, c, r.device_id, r.user_id);
  });
  if (out === 'stolen')
    throw new Fail(401, 'invalid_grant', 'This sign-in was used twice, so it was ended. Run forenod login.');
  return out;
}
export interface Device {
  id: string;
  user_id: string;
  name: string;
  agents: string[];
}
export async function bearer(c: Ctx, header?: string | null): Promise<{ user: User; device: Device } | null> {
  const m = /^Bearer (fda_[0-9a-f]{64})$/i.exec(header ?? '');
  if (!m) return null;
  const r = await c.db.one(
    sql`select d.id as did, d.name as dname, d.agents, d.seen_at as dseen, u.* from device_tokens dt join devices d on d.id = dt.device_id join users u on u.id = dt.user_id where dt.hash = ${digest(m[1]!)} and dt.kind = 'access' and dt.expires_at > ${iso(c.now())} and d.revoked_at is null`,
  );
  if (!r) return null;
  const { did, dname, agents, dseen, ...u } = r;
  if (c.now() - new Date(dseen).getTime() > 300_000)
    c.after(c.db.run(sql`update devices set seen_at = ${iso(c.now())} where id = ${did}`));
  return { user: asUser(u), device: { id: did, user_id: u.id, name: dname, agents } };
}
export const endDevice = (c: Ctx, user: string, id: string): Promise<number> =>
  c.db.as(user, (t) =>
    t.run(sql`update devices set revoked_at = ${iso(c.now())} where id = ${id} and revoked_at is null`),
  );

export async function setSettings(c: Ctx, user: string, patch: Partial<Settings>): Promise<Settings> {
  return c.db.as(user, async (t) => {
    const r = (await t.one(sql`select settings from users where id = ${user} for update`))!;
    const s = { ...r.settings, ...patch } as Settings;
    await t.run(sql`update users set settings = ${json(s)} where id = ${user}`);
    if (s.pilot && !r.settings.pilot)
      await t.run(
        sql`update offers set status = 'withdrawn', decided_at = ${iso(c.now())} where user_id = ${user} and status = 'open' and not rehearsal`,
      );
    return s;
  });
}
/** Everything that is about the person goes; the published daily roots stay, and say nothing. */
export async function eraseUser(c: Ctx, user: string): Promise<void> {
  await c.db.tx(async (t) => {
    const u = await t.one(sql`select pub, email from users where id = ${user}`);
    if (!u) return;
    await t.run(sql`delete from root_leaves where pub = ${u.pub}`);
    if (u.email) {
      await t.run(sql`delete from outbox where recipient = ${u.email}`);
      await t.run(sql`delete from login_tokens where email = ${u.email}`);
      await t.run(sql`delete from waitlist where email = ${u.email}`);
      await t.run(sql`delete from org_invites where email = ${u.email}`);
    }
    // what they once asked a teammate's echo stays with that teammate, without their name on it
    await t.run(
      sql`update questions set data = data - 'by' where kind = 'lent' and id in (select question from asks where asker = ${user} and not again)`,
    );
    await t.run(
      sql`update loans set people = array_remove(people, ${user}::text) where ${user}::text = any(people)`,
    );
    // a team with others in it has been handed on by now (team.ts, passOn): what is left is theirs alone, and goes with what it paid by
    await t.run(sql`delete from plans where owner in (select id from orgs where owner = ${user})`);
    await t.run(sql`delete from orgs where owner = ${user}`);
    await t.run(sql`delete from plans where owner = ${user}`);
    await t.run(sql`delete from analytics where user_id = ${user}`);
    await t.run(sql`delete from users where id = ${user}`);
  });
}
