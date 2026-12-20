import { Hono, type Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { COOKIE, Fail, checks, flood, forks, loans, who, type Ctx } from '@forenod/api';
import { SCOPES, register, type GetDocument, type Scope } from './clients.ts';
import {
  SendBack,
  bearerOf,
  decide,
  protectedResource,
  resourceMetadataUrl,
  revokeToken,
  serverMetadata,
  tokenFor,
  type Bearer,
} from './oauth.ts';
import { forenod, fork, report, shape } from './tools.ts';

const OPEN = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers':
    'authorization, content-type, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id',
  'access-control-max-age': '86400',
};
const ip = (x: Context): string =>
  (x.req.header('x-forwarded-for')?.split(',')[0]?.trim() || x.req.header('x-real-ip') || 'here').slice(
    0,
    64,
  );
const form = async (x: Context): Promise<URLSearchParams> => {
  const t = await x.req.text();
  if (t.length > 20_000) throw new Fail(413, 'invalid_request', 'Too long.');
  if ((x.req.header('content-type') ?? '').includes('json')) {
    const o = JSON.parse(t) as Record<string, unknown>;
    return new URLSearchParams(
      Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  }
  return new URLSearchParams(t);
};

export interface McpOptions {
  getDocument?: GetDocument;
}
/** Everything an app needs to connect over MCP: how to find the door, how to be let in, and the tools behind it. */
export function createMcp(get: () => Promise<Ctx>, o: McpOptions = {}): Hono {
  const app = new Hono();
  const json = (x: Context, v: unknown, status = 200, h: Record<string, string> = {}) =>
    new Response(JSON.stringify(v), {
      status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...OPEN, ...h },
    });
  app.onError((e, x) => {
    if (e instanceof Fail)
      return json(
        x,
        { error: e.code, error_description: e.message },
        e.status,
        typeof e.extra.retry_after === 'number' ? { 'retry-after': String(e.extra.retry_after) } : {},
      );
    if (e instanceof SyntaxError)
      return json(x, { error: 'invalid_request', error_description: 'That could not be read.' }, 400);
    console.error('[forenod] mcp:', e);
    return json(x, { error: 'server_error', error_description: 'Something went wrong here.' }, 500);
  });
  app.options('*', () => new Response(null, { status: 204, headers: OPEN }));
  const meta = { 'cache-control': 'public, max-age=300' };
  for (const p of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'])
    app.get(p, async (x) => json(x, protectedResource(await get()), 200, meta));
  for (const p of [
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-authorization-server/mcp',
    '/.well-known/openid-configuration',
  ])
    app.get(p, async (x) => json(x, serverMetadata(await get()), 200, meta));
  app.post('/oauth/register', async (x) => {
    const c = await get();
    flood(`reg:${ip(x)}`, 30, 3600, c.now());
    return json(x, await register(c, await x.req.json()), 201);
  });
  app.post('/oauth/token', async (x) => {
    const c = await get();
    flood(`tok:${ip(x)}`, 240, 60, c.now());
    return json(x, await tokenFor(c, await form(x), o.getDocument));
  });
  app.post('/oauth/revoke', async (x) => {
    await revokeToken(await get(), await form(x));
    return json(x, {});
  });
  // the consent page posts here; only our own page may, and only for whoever is signed in
  app.post('/oauth/decision', async (x) => {
    const c = await get();
    const from = x.req.header('origin');
    if (from !== new URL(c.env.app).origin)
      throw new Fail(403, 'wrong_origin', 'This has to come from our own page.');
    const w = await who(c, getCookie(x, COOKIE));
    if (!w || w.user.anonymous) throw new Fail(401, 'sign_in', 'Sign in first.');
    const f = await form(x);
    const q = new URLSearchParams(f.get('request') ?? '');
    let to: string;
    try {
      to = await decide(
        c,
        w.user,
        q,
        f.get('answer') === 'yes',
        // the boxes that are ticked. None of them is nothing, and never everything that was asked for
        f.getAll('scope'),
        o.getDocument,
      );
    } catch (e) {
      if (e instanceof SendBack) to = e.url;
      else throw e;
    }
    return new Response(null, {
      status: 303,
      headers: { location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
    });
  });
  const people = new WeakMap<object, { c: Ctx; b: Bearer; echoes: string[] }>();
  const handler = createMcpHandler(
    (r) => {
      const k = r.authInfo?.extra && people.get(r.authInfo.extra);
      if (!k) throw new Error('no one is signed in');
      return forenod(k.c, k.b, k.echoes);
    },
    {
      responseMode: 'json',
      maxRequestBodySize: 200_000,
      logger: {
        debug() {},
        info() {},
        warn() {},
        error: (...a: unknown[]) => console.error('[forenod] mcp:', ...a),
      } as never,
    },
  );
  const allowed = (c: Ctx, from: string): boolean => {
    try {
      const u = new URL(from);
      return (
        u.origin === new URL(c.env.app).origin ||
        u.origin === new URL(c.env.mcp).origin ||
        ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) ||
        /(^|\.)(claude\.ai|claude\.com|anthropic\.com|chatgpt\.com|openai\.com|cursor\.com|cursor\.sh)$/.test(
          u.hostname,
        )
      );
    } catch {
      return false;
    }
  };
  app.all('/mcp', async (x) => {
    const c = await get();
    const from = x.req.header('origin');
    if (from && !allowed(c, from)) return json(x, { error: 'forbidden_origin' }, 403);
    const b = await bearerOf(c, x.req.header('authorization'));
    if (!b) {
      const had = !!x.req.header('authorization');
      return json(
        x,
        { error: had ? 'invalid_token' : 'unauthorized', error_description: 'Connect Forenod first.' },
        401,
        {
          'www-authenticate': `Bearer ${had ? 'error="invalid_token", ' : ''}resource_metadata="${resourceMetadataUrl(c)}", scope="${SCOPES.join(' ')}"`,
          'access-control-expose-headers': 'www-authenticate',
        },
      );
    }
    flood(`mcp:${b.user.id}`, 240, 60, c.now());
    const extra = { user: b.user.id };
    const echoes = (await loans.lentTo(c, b.user.id)).filter((e) => !e.paused).map((e) => e.handle);
    people.set(extra, { c, b, echoes });
    const r = await handler.fetch(x.req.raw, {
      authInfo: {
        token: b.token,
        clientId: b.client.id,
        scopes: b.scopes,
        expiresAt: Math.floor(b.expiresAt / 1000),
        resource: new URL(c.env.mcp),
        extra,
      },
    });
    const h = new Headers(r.headers);
    h.set('cache-control', 'no-store');
    for (const [k, v] of Object.entries(OPEN)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  });
  // The same questions over plain HTTP, for a product whose agents act for its own users. Each of them lets it in on the same consent page.
  const ask = <T>(
    path: string,
    need: Scope,
    body: z.ZodType<T>,
    answer: (c: Ctx, b: Bearer, a: T, lang: 'en' | 'tr') => Promise<unknown>,
  ) =>
    app.post(path, async (x) => {
      const c = await get();
      const b = await bearerOf(c, x.req.header('authorization'));
      if (!b)
        return json(
          x,
          {
            error: x.req.header('authorization') ? 'invalid_token' : 'unauthorized',
            error_description: 'Connect Forenod first.',
          },
          401,
          { 'www-authenticate': `Bearer resource_metadata="${resourceMetadataUrl(c)}", scope="${need}"` },
        );
      if (!b.scopes.includes(need))
        return json(
          x,
          { error: 'insufficient_scope', error_description: `This connection was not given "${need}".` },
          403,
        );
      flood(`mcp:${b.user.id}`, 240, 60, c.now());
      const t = await x.req.text();
      if (t.length > 50_000) throw new Fail(413, 'too_long', 'Too long.');
      const a = body.safeParse(JSON.parse(t || '{}'));
      if (!a.success)
        return json(
          x,
          {
            error: 'invalid_request',
            error_description: a.error.issues
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; ')
              .slice(0, 400),
          },
          400,
        );
      return json(x, await answer(c, b, a.data, b.user.lang === 'tr' ? 'tr' : 'en'));
    });
  ask('/v1/check', 'check', z.object(shape), (c, b, a, l) => checks.check(c, b.user, b.client, a, l));
  ask('/v1/plan', 'check', z.object({ steps: z.array(z.object(shape)).min(1).max(20) }), (c, b, a, l) =>
    checks.plan(c, b.user, b.client, a.steps, l),
  );
  ask('/v1/decide', 'check', z.object(fork), (c, b, a, l) => forks.decide(c, b.user, b.client, a, l));
  ask('/v1/outcome', 'outcome:write', z.object(report), (c, b, a) => checks.outcomes(c, b.user, b.client, a));
  return app;
}
