import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { json, sql } from '@forenod/db';
import { Fail, digest, iso, token, type Ctx } from './env.ts';
import { joinUp, safeNext, userById, type User } from './account.ts';
// Passkeys
const rp = (c: Ctx) => ({ id: new URL(c.env.app).hostname, origin: new URL(c.env.app).origin });
const keep = async (
  c: Ctx,
  kind: string,
  value: string,
  user: string | null,
  data: unknown = {},
): Promise<string> => {
  const id = token('fch', 16);
  await c.db.run(
    sql`insert into challenges (id, kind, value, user_id, data, expires_at) values (${digest(id)}, ${kind}, ${value}, ${user}, ${json(data)}, ${iso(c.now() + 600_000)})`,
  );
  return id;
};
const take = async (c: Ctx, kind: string, id: string) => {
  const r = await c.db.one(
    sql`delete from challenges where id = ${digest(id)} and kind = ${kind} and expires_at > ${iso(c.now())} returning value, user_id, data`,
  );
  if (!r) throw new Fail(400, 'challenge_expired', 'That took too long. Try once more.');
  return r;
};
export async function passkeyNew(c: Ctx, u: User) {
  const have = await c.db.all(sql`select id, transports from passkeys where user_id = ${u.id}`);
  const options = await generateRegistrationOptions({
    rpName: 'Forenod',
    rpID: rp(c).id,
    userName: u.email ?? 'Forenod',
    userID: new TextEncoder().encode(u.id),
    attestationType: 'none',
    excludeCredentials: have.map((p) => ({ id: p.id, transports: p.transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
  });
  return { options, challenge: await keep(c, 'passkey.new', options.challenge, u.id) };
}
export async function passkeySave(
  c: Ctx,
  u: User,
  challenge: string,
  response: any,
  name?: string,
): Promise<void> {
  const ch = await take(c, 'passkey.new', challenge);
  if (ch.user_id !== u.id) throw new Fail(400, 'challenge_expired');
  const v = await verifyRegistrationResponse({
    response,
    expectedChallenge: ch.value,
    expectedOrigin: rp(c).origin,
    expectedRPID: rp(c).id,
    requireUserVerification: false,
  }).catch(() => null);
  if (!v?.verified || !v.registrationInfo)
    throw new Fail(400, 'passkey_failed', 'The passkey could not be checked.');
  const k = v.registrationInfo.credential;
  await c.db.run(
    sql`insert into passkeys (id, user_id, public_key, counter, transports, name) values (${k.id}, ${u.id}, ${Buffer.from(k.publicKey).toString('base64url')}, ${k.counter}, ${json(k.transports ?? [])}, ${name?.slice(0, 60) ?? null})`,
  );
}
export async function passkeyAsk(c: Ctx) {
  const options = await generateAuthenticationOptions({ rpID: rp(c).id, userVerification: 'preferred' });
  return { options, challenge: await keep(c, 'passkey.use', options.challenge, null) };
}
export async function passkeyUse(c: Ctx, challenge: string, response: any): Promise<User> {
  const ch = await take(c, 'passkey.use', challenge);
  const p = await c.db.one(sql`select * from passkeys where id = ${String(response?.id ?? '')}`);
  if (!p)
    throw new Fail(
      400,
      'passkey_unknown',
      'This passkey is not known here. Use your email once, then add it again.',
    );
  const v = await verifyAuthenticationResponse({
    response,
    expectedChallenge: ch.value,
    expectedOrigin: rp(c).origin,
    expectedRPID: rp(c).id,
    requireUserVerification: false,
    credential: {
      id: p.id,
      publicKey: new Uint8Array(Buffer.from(p.public_key, 'base64url')),
      counter: p.counter,
      transports: p.transports,
    },
  }).catch(() => null);
  if (!v?.verified) throw new Fail(400, 'passkey_failed', 'The passkey could not be checked.');
  await c.db.run(
    sql`update passkeys set counter = ${v.authenticationInfo.newCounter}, used_at = ${iso(c.now())} where id = ${p.id}`,
  );
  return (await userById(c, p.user_id))!;
}
// GitHub
export async function githubStart(
  c: Ctx,
  o: { anon?: string; next?: string; lang: string; code?: string },
): Promise<{ url: string; state: string }> {
  if (!c.env.github) throw new Fail(404, 'github_off', 'GitHub sign-in is not set up.');
  const state = await keep(c, 'github', 'x', o.anon ?? null, {
    next: safeNext(o.next),
    lang: o.lang,
    ...(o.code ? { code: o.code } : {}),
  });
  return {
    state,
    url: `https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: c.env.github.id, redirect_uri: `${c.env.app}/v1/auth/github/callback`, scope: 'user:email', state })}`,
  };
}
export async function githubFinish(
  c: Ctx,
  code: string,
  state: string,
): Promise<{ user: User; next: string | null; isNew: boolean }> {
  const g = c.env.github!;
  const ch = await take(c, 'github', state);
  const H = { accept: 'application/json', 'user-agent': 'forenod' };
  const t = (await (
    await c.fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { ...H, 'content-type': 'application/json' },
      body: JSON.stringify({
        client_id: g.id,
        client_secret: g.secret,
        code,
        redirect_uri: `${c.env.app}/v1/auth/github/callback`,
      }),
    })
  ).json()) as any;
  if (!t.access_token) throw new Fail(400, 'github_failed', 'GitHub did not confirm the sign-in.');
  const A = { ...H, authorization: `Bearer ${t.access_token}` };
  const me = (await (await c.fetch('https://api.github.com/user', { headers: A })).json()) as any;
  const mails = (await (await c.fetch('https://api.github.com/user/emails', { headers: A })).json()) as any[];
  const mail = Array.isArray(mails)
    ? (mails.find((m) => m.primary && m.verified) ?? mails.find((m) => m.verified))
    : null;
  const known = me?.id
    ? await c.db.one(
        sql`select user_id from identities where provider = 'github' and subject = ${String(me.id)}`,
      )
    : null;
  if (known) return { user: (await userById(c, known.user_id))!, next: ch.data.next, isNew: false };
  if (!me?.id || !mail)
    throw new Fail(
      400,
      'github_no_email',
      'GitHub has no confirmed email address for you. Use an email link instead.',
    );
  const x = await joinUp(c, {
    email: mail.email,
    anon: ch.user_id,
    lang: ch.data.lang === 'tr' ? 'tr' : 'en',
    name: me.name ?? me.login,
    code: ch.data.code,
  });
  await c.db.run(
    sql`insert into identities (provider, subject, user_id, login) values ('github', ${String(me.id)}, ${x.user.id}, ${me.login ?? null}) on conflict do nothing`,
  );
  if (me.login && !(x.user.settings.owners ?? []).includes(me.login))
    await c.db.run(
      sql`update users set settings = settings || ${json({ owners: [...(x.user.settings.owners ?? []), me.login] })} where id = ${x.user.id}`,
    );
  return { ...x, user: (await userById(c, x.user.id))!, next: ch.data.next };
}
