import { request } from 'node:https';
import { lookup } from 'node:dns';
import { isIP } from 'node:net';
import { sql } from '@forenod/db';
import { Fail, iso, token, type Ctx } from '@forenod/api';

/** An app that asks to be connected. Either it publishes a page about itself (its id is that page's address), or it registers here. */
export interface ClientInfo {
  id: string;
  name: string;
  redirects: string[];
  kind: 'document' | 'registered';
  home?: string;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const NOT_AN_APP = new Set([
  'javascript:',
  'data:',
  'file:',
  'vbscript:',
  'blob:',
  'about:',
  'ftp:',
  'ws:',
  'wss:',
  'view-source:',
  'chrome:',
  'intent:',
  'mailto:',
  'tel:',
  'sms:',
]);

/** Where an app may be sent back to: a secure address, this computer, or an app's own scheme. */
export function goodRedirect(u: string): boolean {
  let x: URL;
  try {
    x = new URL(u);
  } catch {
    return false;
  }
  if (u.length > 600 || x.hash || x.username || x.password || /[\s<>"'\\]/.test(u)) return false;
  if (x.protocol === 'https:') return true;
  if (x.protocol === 'http:') return LOOPBACK.has(x.hostname);
  return !NOT_AN_APP.has(x.protocol) && /^[a-z][a-z0-9+.-]{1,40}:$/.test(x.protocol);
}
/** Exact, except that an app on this computer may come back on any port (RFC 8252). */
export function sameRedirect(registered: string, asked: string): boolean {
  if (registered === asked) return true;
  let a: URL, b: URL;
  try {
    a = new URL(registered);
    b = new URL(asked);
  } catch {
    return false;
  }
  return (
    a.protocol === 'http:' &&
    b.protocol === 'http:' &&
    LOOPBACK.has(a.hostname) &&
    a.hostname === b.hostname &&
    a.pathname === b.pathname &&
    a.search === b.search &&
    !b.username &&
    !b.password &&
    !b.hash
  );
}
const tidy = (s: unknown, n: number): string =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n)
    : '';

/** Addresses inside a private network. A published page never lives there, so a server that is asked to fetch one refuses. */
export function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b, c] = ip.split('.').map(Number) as [number, number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0)
    );
  }
  const x = ip.toLowerCase();
  if (x === '::' || x === '::1') return true;
  const m = /^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(x);
  if (m) return privateAddress(m[1]!);
  return /^(f[cd]|fe[89abcdef]|ff|::ffff:|64:ff9b|2001:db8|100:)/.test(x);
}
export type GetDocument = (url: string) => Promise<unknown>;
/** Fetch one small JSON page. The address is checked at the moment of connecting, so a name cannot change its mind in between. */
export const getDocument: GetDocument = (url) =>
  new Promise((ok, no) => {
    const u = new URL(url);
    const fail = (m: string) => no(new Fail(400, 'invalid_client', m));
    if (isIP(u.hostname.replace(/^\[|\]$/g, '')))
      return fail('An app’s page must have a name, not a number.');
    const r = request(
      {
        hostname: u.hostname,
        port: 443,
        path: u.pathname + u.search,
        method: 'GET',
        timeout: 5000,
        headers: { accept: 'application/json', 'user-agent': 'forenod' },
        lookup: (h, o, cb) =>
          lookup(h, { ...o, all: true }, (e, list) => {
            if (e) return cb(e, '', 4);
            if (!list.length || list.some((x) => privateAddress(x.address)))
              return cb(new Error('private address'), '', 4);
            if ((o as { all?: boolean }).all) (cb as any)(null, list);
            else cb(null, list[0]!.address, list[0]!.family);
          }),
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return fail(`The app’s page answered ${res.statusCode}.`);
        }
        let n = 0;
        const b: Buffer[] = [];
        res.on('data', (d: Buffer) => {
          n += d.length;
          if (n > 64_000) {
            r.destroy();
            fail('The app’s page is too large.');
          } else b.push(d);
        });
        res.on('end', () => {
          try {
            ok(JSON.parse(Buffer.concat(b).toString('utf8')));
          } catch {
            fail('The app’s page is not JSON.');
          }
        });
      },
    );
    const stop = setTimeout(() => {
      r.destroy();
      fail('The app’s page took too long.');
    }, 8000);
    r.on('close', () => clearTimeout(stop));
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', () => fail('The app’s page could not be read.'));
    r.end();
  });

function fromDocument(id: string, d: any): ClientInfo {
  if (!d || typeof d !== 'object' || d.client_id !== id)
    throw new Fail(400, 'invalid_client', 'The app’s page does not name its own address.');
  const redirects = Array.isArray(d.redirect_uris)
    ? d.redirect_uris
        .filter((x: unknown): x is string => typeof x === 'string' && goodRedirect(x))
        .slice(0, 30)
    : [];
  if (!redirects.length)
    throw new Fail(400, 'invalid_client', 'The app’s page lists no address to go back to.');
  if ('client_secret' in d) throw new Fail(400, 'invalid_client', 'The app’s page holds a secret.');
  return {
    id,
    name: tidy(d.client_name, 60) || new URL(id).hostname,
    redirects,
    kind: 'document',
    home: new URL(id).hostname,
  };
}
export async function findClient(c: Ctx, id: string, get: GetDocument = getDocument): Promise<ClientInfo> {
  const row = await c.db.one(sql`select * from oauth_clients where id = ${id}`);
  if (row && (row.kind === 'registered' || c.now() - new Date(row.fetched_at).getTime() < 3_600_000))
    return row.data as ClientInfo;
  if (!/^https:\/\//.test(id)) throw new Fail(400, 'invalid_client', 'This app is not known here.');
  let u: URL;
  try {
    u = new URL(id);
  } catch {
    throw new Fail(400, 'invalid_client', 'That is not an address.');
  }
  if (
    u.pathname === '/' ||
    u.hash ||
    u.username ||
    u.port ||
    id.length > 400 ||
    /\/\.{1,2}(\/|$)/.test(u.pathname)
  )
    throw new Fail(400, 'invalid_client', 'That is not an address an app can use as its name.');
  let info: ClientInfo;
  try {
    info = fromDocument(id, await get(id));
  } catch (e) {
    if (row) return row.data as ClientInfo;
    throw e;
  }
  await c.db.run(
    sql`insert into oauth_clients (id, kind, data, fetched_at) values (${id}, 'document', ${JSON.stringify(info)}::jsonb, ${iso(c.now())}) on conflict (id) do update set data = excluded.data, fetched_at = excluded.fetched_at`,
  );
  return info;
}
/** RFC 7591. Apps that register get a name of their own and no secret: each sign-in is protected by PKCE. */
export async function register(c: Ctx, b: any): Promise<Record<string, unknown>> {
  const uris = Array.isArray(b?.redirect_uris) ? b.redirect_uris : [];
  if (
    !uris.length ||
    uris.length > 20 ||
    !uris.every((x: unknown) => typeof x === 'string' && goodRedirect(x))
  )
    throw new Fail(
      400,
      'invalid_redirect_uri',
      'Each address to go back to must be https, this computer, or the app’s own scheme.',
    );
  const g = b.grant_types;
  if (Array.isArray(g) && g.length && !g.includes('authorization_code'))
    throw new Fail(400, 'invalid_client_metadata', 'Only the authorization code grant is offered.');
  const id = token('fc', 16);
  const name = tidy(b.client_name, 60) || 'An app';
  const info: ClientInfo = { id, name, redirects: uris, kind: 'registered' };
  await c.db.run(
    sql`insert into oauth_clients (id, kind, data) values (${id}, 'registered', ${JSON.stringify(info)}::jsonb)`,
  );
  return {
    client_id: id,
    client_id_issued_at: Math.floor(c.now() / 1000),
    client_name: name,
    redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    scope: SCOPES.join(' '),
  };
}
export const SCOPES = ['profile:read', 'check', 'outcome:write', 'echo'] as const;
export type Scope = (typeof SCOPES)[number];
