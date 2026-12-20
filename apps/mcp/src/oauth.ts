import { createHash, timingSafeEqual } from 'node:crypto';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { Fail, digest, iso, token, type Ctx, type User } from '@forenod/api';
import {
  SCOPES,
  findClient,
  sameRedirect,
  type ClientInfo,
  type GetDocument,
  type Scope,
} from './clients.ts';

// OAuth 2.1 for apps that connect over MCP: authorization code with PKCE, short access tokens, refresh tokens that turn over.
// No scope here can create or accept a grant, and none can read the record itself.
const HOUR = 3_600_000,
  DAY = 24 * HOUR;
const ACCESS = HOUR,
  REFRESH = 60 * DAY,
  CODE = 5 * 60_000,
  LEEWAY = 60_000;

export const issuer = (c: Ctx): string => c.env.app;
const origin = (u: string): string => new URL(u).origin;
export const resourceMetadataUrl = (c: Ctx): string =>
  `${origin(c.env.mcp)}/.well-known/oauth-protected-resource${new URL(c.env.mcp).pathname.replace(/\/$/, '')}`;
export const protectedResource = (c: Ctx) => ({
  resource: c.env.mcp,
  authorization_servers: [issuer(c)],
  scopes_supported: [...SCOPES],
  bearer_methods_supported: ['header'],
  resource_name: 'Forenod',
  resource_documentation: `${c.env.app}/connect`,
});
export const serverMetadata = (c: Ctx) => ({
  issuer: issuer(c),
  authorization_endpoint: `${issuer(c)}/oauth/authorize`,
  token_endpoint: `${issuer(c)}/oauth/token`,
  registration_endpoint: `${issuer(c)}/oauth/register`,
  revocation_endpoint: `${issuer(c)}/oauth/revoke`,
  response_types_supported: ['code'],
  response_modes_supported: ['query'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  revocation_endpoint_auth_methods_supported: ['none'],
  scopes_supported: [...SCOPES],
  client_id_metadata_document_supported: true,
  authorization_response_iss_parameter_supported: true,
  service_documentation: `${c.env.app}/connect`,
});
const sameResource = (c: Ctx, r: string): boolean => {
  try {
    const a = new URL(r),
      b = new URL(c.env.mcp);
    return (
      a.origin === b.origin &&
      a.pathname.replace(/\/$/, '') === b.pathname.replace(/\/$/, '') &&
      !a.search &&
      !a.hash
    );
  } catch {
    return false;
  }
};

export interface Asked {
  client: ClientInfo;
  redirect: string;
  scopes: Scope[];
  state: string | null;
  challenge: string;
  /** where the answer goes, as the person will read it */ to: string;
}
type Params = { get(k: string): string | null };
/** Anything wrong with the app or the way back is shown to the person and never sent on. Anything else goes back to the app. */
export class SendBack extends Error {
  readonly url: string;
  readonly why: string;
  constructor(url: string, why: string) {
    super(why);
    this.url = url;
    this.why = why;
  }
}
export function back(c: Ctx, redirect: string, q: Record<string, string | null | undefined>): string {
  const u = new URL(redirect);
  for (const [k, v] of Object.entries(q)) if (v) u.searchParams.set(k, v);
  u.searchParams.set('iss', issuer(c));
  return u.toString();
}
export async function readRequest(c: Ctx, q: Params, get?: GetDocument): Promise<Asked> {
  const id = q.get('client_id');
  if (!id) throw new Fail(400, 'invalid_request', 'The app did not say who it is.');
  const client = await findClient(c, id, get);
  const asked = q.get('redirect_uri') ?? (client.redirects.length === 1 ? client.redirects[0]! : '');
  if (!asked || !client.redirects.some((r) => sameRedirect(r, asked)))
    throw new Fail(400, 'invalid_redirect_uri', 'The app wants to go back to an address it never gave.');
  const state = q.get('state');
  const no = (error: string, d: string) =>
    new SendBack(back(c, asked, { error, error_description: d, state }), d);
  if (q.get('response_type') !== 'code') throw no('unsupported_response_type', 'Only codes are given out.');
  const challenge = q.get('code_challenge') ?? '';
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(challenge) || q.get('code_challenge_method') !== 'S256')
    throw no('invalid_request', 'PKCE with S256 is required.');
  const r = q.get('resource');
  if (r && !sameResource(c, r)) throw no('invalid_target', 'That is not this server.');
  const want = (q.get('scope') ?? '').split(/\s+/).filter(Boolean);
  const known = want.filter((s): s is Scope => (SCOPES as readonly string[]).includes(s));
  if (want.some((s) => s !== 'offline_access') && !known.length)
    throw no('invalid_scope', 'None of those scopes exist here.');
  const u = new URL(asked);
  const local = u.protocol === 'http:';
  return {
    client,
    redirect: asked,
    state,
    challenge,
    scopes: known.length ? [...new Set(known)] : [...SCOPES],
    to: local ? 'this computer' : u.protocol === 'https:' ? u.hostname : u.protocol.replace(':', ''),
  };
}
/** The person pressed a button on the consent page. */
export async function decide(
  c: Ctx,
  u: User,
  q: Params,
  yes: boolean,
  scopes?: string[],
  get?: GetDocument,
): Promise<string> {
  const a = await readRequest(c, q, get);
  if (!yes)
    return back(c, a.redirect, {
      error: 'access_denied',
      error_description: 'The person said no.',
      state: a.state,
    });
  if (u.anonymous) throw new Fail(403, 'sign_in', 'Sign in first.');
  const s = scopes ? a.scopes.filter((x) => scopes.includes(x)) : a.scopes;
  if (!s.length)
    return back(c, a.redirect, {
      error: 'access_denied',
      error_description: 'The person allowed nothing.',
      state: a.state,
    });
  const code = token('foc');
  await c.db.run(
    sql`insert into oauth_codes (hash, client_id, user_id, redirect_uri, challenge, scope, resource, family, expires_at) values (${digest(code)}, ${a.client.id}, ${u.id}, ${a.redirect}, ${a.challenge}, ${s.join(' ')}, ${c.env.mcp}, ${newId('con')}, ${iso(c.now() + CODE)})`,
  );
  return back(c, a.redirect, { code, state: a.state });
}
const bad = (error: string, d: string, status = 400): Fail => new Fail(status, error, d);
export interface TokenAnswer {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
}
async function issue(
  c: Ctx,
  o: { family: string; client: string; name: string | null; user: string; scope: string; resource: string },
): Promise<TokenAnswer> {
  const a = token('foa'),
    r = token('for');
  const now = c.now();
  for (const [k, t, ms] of [
    ['access', a, ACCESS],
    ['refresh', r, REFRESH],
  ] as const)
    await c.db.run(
      sql`insert into oauth_tokens (hash, family, kind, client_id, client_name, user_id, scope, resource, created_at, expires_at) values (${digest(t)}, ${o.family}, ${k}, ${o.client}, ${o.name}, ${o.user}, ${o.scope}, ${o.resource}, ${iso(now)}, ${iso(now + ms)})`,
    );
  return {
    access_token: a,
    token_type: 'Bearer',
    expires_in: ACCESS / 1000,
    refresh_token: r,
    scope: o.scope,
  };
}
export const endFamily = (c: Ctx, family: string): Promise<number> =>
  c.db.run(
    sql`update oauth_tokens set revoked_at = ${iso(c.now())} where family = ${family} and revoked_at is null`,
  );
const matches = (verifier: string, challenge: string): boolean => {
  const a = Buffer.from(createHash('sha256').update(verifier).digest('base64url')),
    b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
};

export async function tokenFor(c: Ctx, q: Params, get?: GetDocument): Promise<TokenAnswer> {
  const g = q.get('grant_type');
  const id = q.get('client_id');
  const r = q.get('resource');
  if (r && !sameResource(c, r)) throw bad('invalid_target', 'That is not this server.');
  if (g !== 'authorization_code' && g !== 'refresh_token')
    throw bad('unsupported_grant_type', 'Only authorization_code and refresh_token are offered.');
  if (!id) throw bad('invalid_client', 'client_id is missing.', 401);
  if (g === 'authorization_code') {
    const code = q.get('code') ?? '',
      v = q.get('code_verifier') ?? '';
    const row = await c.db.one(sql`select * from oauth_codes where hash = ${digest(code)}`);
    if (!row || row.client_id !== id) throw bad('invalid_grant', 'This code is not known.');
    // a code that comes back a second time has been copied: whatever it gave out ends now
    const won = await c.db.run(
      sql`update oauth_codes set used_at = ${iso(c.now())} where hash = ${row.hash} and used_at is null`,
    );
    if (!won) {
      await endFamily(c, row.family);
      throw bad('invalid_grant', 'This code was already used.');
    }
    if (new Date(row.expires_at).getTime() < c.now()) throw bad('invalid_grant', 'This code is too old.');
    if (row.redirect_uri !== (q.get('redirect_uri') ?? row.redirect_uri))
      throw bad('invalid_grant', 'The address to go back to is a different one.');
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(v) || !matches(v, row.challenge))
      throw bad('invalid_grant', 'The PKCE check failed.');
    const client = await findClient(c, id, get).catch(() => null);
    const name = client?.name ?? 'An app';
    const t = await issue(c, {
      family: row.family,
      client: id,
      name,
      user: row.user_id,
      scope: row.scope,
      resource: row.resource,
    });
    c.bus.send(row.user_id, { kind: 'connected', what: 'mcp', name });
    return t;
  }
  const row = await c.db.one(
    sql`select * from oauth_tokens where hash = ${digest(q.get('refresh_token') ?? '')} and kind = 'refresh'`,
  );
  if (!row || row.client_id !== id) throw bad('invalid_grant', 'This sign-in is not known.');
  const now = c.now();
  if (row.revoked_at || new Date(row.expires_at).getTime() < now)
    throw bad('invalid_grant', 'This sign-in has ended.');
  const won = row.replaced_at
    ? 0
    : await c.db.run(
        sql`update oauth_tokens set replaced_at = ${iso(now)} where hash = ${row.hash} and replaced_at is null`,
      );
  if (!won) {
    const at = (await c.db.one(sql`select replaced_at from oauth_tokens where hash = ${row.hash}`))
      ?.replaced_at;
    if (!at || now - new Date(at).getTime() > LEEWAY) {
      await endFamily(c, row.family);
      throw bad('invalid_grant', 'This sign-in was used twice, so it has been ended.');
    }
  }
  const ask = (q.get('scope') ?? '').split(/\s+/).filter(Boolean);
  const scope = ask.length
    ? (row.scope as string)
        .split(' ')
        .filter((s) => ask.includes(s))
        .join(' ') || row.scope
    : row.scope;
  return issue(c, {
    family: row.family,
    client: row.client_id,
    name: row.client_name,
    user: row.user_id,
    scope,
    resource: row.resource,
  });
}
/** RFC 7009: ending one token ends the whole connection, and the answer never says whether the token existed. */
export async function revokeToken(c: Ctx, q: Params): Promise<void> {
  const t = q.get('token') ?? '';
  const row = await c.db.one(sql`select family from oauth_tokens where hash = ${digest(t)}`);
  if (row) await endFamily(c, row.family);
}

export interface Bearer {
  user: User;
  client: { id: string; name: string };
  scopes: string[];
  expiresAt: number;
  token: string;
}
/** Who is calling, if the token is alive and was made for this server. */
export async function bearerOf(c: Ctx, header: string | null | undefined): Promise<Bearer | null> {
  const t = /^Bearer\s+(foa_[0-9a-f]{64})$/i.exec(header ?? '')?.[1];
  if (!t) return null;
  const r = await c.db.one(
    sql`select o.client_id, o.client_name, o.scope, o.resource, o.expires_at, o.used_at, o.family, u.* from oauth_tokens o join users u on u.id = o.user_id where o.hash = ${digest(t)} and o.kind = 'access' and o.revoked_at is null and o.expires_at > ${iso(c.now())}`,
  );
  if (!r || !sameResource(c, r.resource)) return null;
  if (!r.used_at || c.now() - new Date(r.used_at).getTime() > 60_000)
    await c.db.run(
      sql`update oauth_tokens set used_at = ${iso(c.now())} where family = ${r.family} and revoked_at is null`,
    );
  const { client_id, client_name, scope, resource, expires_at, used_at, family, ...u } = r;
  void resource;
  void used_at;
  void family;
  return {
    user: { ...u, settings: u.settings ?? {} } as User,
    client: { id: client_id, name: client_name ?? 'An app' },
    scopes: scope.split(' '),
    expiresAt: new Date(expires_at).getTime(),
    token: t,
  };
}
