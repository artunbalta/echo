import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { streamSSE } from 'hono/streaming';
import { z, ZodError } from 'zod';
import { sql } from '@forenod/db';
import { verifyExport } from '@forenod/record';
import { Fail, digest, iso, type Ctx } from './env.ts';
import * as acc from './account.ts';
import * as ag from './agent.ts';
import * as gm from './game.ts';
import * as bill from './billing.ts';
import * as team from './team.ts';
import * as pk from './signin.ts';
import { exportRecord, readEvents } from './record.ts';
import { decisionDetail, facets, overview, table, timeline, weekReport, wire } from './reports.ts';
import { LearnIn, learn, learntOf, unlearn } from './learn.ts';
import * as loan from './lend.ts';
import * as dark from './shadow.ts';
import * as walk from './walk.ts';
import { fridayOf, rowsOf, wordsOf } from './friday.ts';
import { editProfile, profileOf } from './profile.ts';
import { planOf, PRICES, type PriceId } from './plans.ts';
import { SEEN, firstSeen, health, track } from './analytics.ts';
import * as coh from './cohorts.ts';
import { fault, kindOf, placeOf, traceOf } from './faults.ts';
import { dailyRoot, tick } from './jobs.ts';
import { sealBaseline } from './llm.ts';
import { post } from './email.ts';

export const COOKIE = 'forenod';
export const ANON = 'forenod_a';
interface Vars {
  c: Ctx;
  who: acc.Who | null;
  dev: { user: acc.User; device: acc.Device } | null;
}
type E = { Variables: Vars };
type X = Context<E>;
const lang = (x: X): 'en' | 'tr' => {
  const q = x.req.query('lang') ?? getCookie(x, 'lang');
  return q === 'tr' ? 'tr' : 'en';
};
const ip = (x: X): string =>
  (x.req.header('x-forwarded-for')?.split(',')[0]?.trim() || x.req.header('x-real-ip') || 'here').slice(
    0,
    64,
  );
const body = async <T>(x: X, s: z.ZodType<T>): Promise<T> => {
  let v: unknown;
  try {
    v = await x.req.json();
  } catch {
    throw new Fail(400, 'not_json');
  }
  return s.parse(v);
};
// Counting in memory is enough for floods; what guards sign-in is counted in the database, so it holds across servers.
const hot = new Map<string, { w: number; n: number }>();
export function flood(key: string, max: number, seconds: number, now: number): void {
  const w = Math.floor(now / 1000 / seconds);
  const h = hot.get(key);
  if (h?.w === w) {
    if (++h.n > max)
      throw new Fail(429, 'slow_down', 'Too many requests. Wait a moment.', {
        retry_after: Math.max(1, Math.ceil((w + 1) * seconds - now / 1000)),
      });
  } else {
    if (hot.size > 20_000) hot.clear();
    hot.set(key, { w, n: 1 });
  }
}
export async function count(c: Ctx, key: string, max: number, seconds: number): Promise<void> {
  const w = Math.floor(c.now() / 1000 / seconds) * seconds;
  const r = await c.db.one(
    sql`insert into rate (key, win, n) values (${key}, ${w}, 1) on conflict (key, win) do update set n = rate.n + 1 returning n`,
  );
  if (r!.n > max)
    throw new Fail(429, 'slow_down', 'Too many tries. Wait a little.', {
      retry_after: Math.max(1, Math.ceil(w + seconds - c.now() / 1000)),
    });
}
export function cookie(x: X, c: Ctx, t: string, days: number): void {
  setCookie(x, COOKIE, t, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    secure: c.env.app.startsWith('https:'),
    maxAge: days * 86_400,
  });
}

export function createApi(get: () => Promise<Ctx>): Hono<E> {
  const app = new Hono<E>().basePath('/v1');
  app.onError((e, x) => {
    if (e instanceof Fail) {
      if (typeof e.extra.retry_after === 'number') x.header('retry-after', String(e.extra.retry_after));
      return x.json({ error: e.code, message: e.message, ...e.extra }, e.status as any);
    }
    if (e instanceof ZodError)
      return x.json(
        {
          error: 'invalid',
          message: 'Something in the request is not as expected.',
          where: e.issues.slice(0, 3).map((i) => i.path.join('.')),
        },
        400,
      );
    const c = x.get('c') as Ctx | undefined;
    const live = !!c && !c.env.local;
    console.error('[forenod]', x.req.method, live ? placeOf(x.req.path) : x.req.path, live ? traceOf(e) : e);
    if (c) c.after(fault(c, { side: 'api', place: x.req.path, kind: kindOf(e) }));
    return x.json({ error: 'server', message: 'Something broke on our side.' }, 500);
  });
  app.notFound((x) => x.json({ error: 'not_found' }, 404));
  app.use('*', async (x, next) => {
    const own = await get();
    const c: Ctx =
      x.req.header('dnt') === '1' || x.req.header('sec-gpc') === '1' ? { ...own, quiet: true } : own;
    x.set('c', c);
    x.set('dev', null);
    x.set('who', null);
    const cron = x.req.path.startsWith('/v1/cron/');
    const h = cron ? undefined : x.req.header('authorization');
    if (h) {
      const d = await acc.bearer(c, h);
      if (!d) throw new Fail(401, 'invalid_token', 'Signed out. Run forenod login.');
      x.set('dev', d);
    } else x.set('who', await acc.who(c, getCookie(x, COOKIE)));
    // a browser request that changes something has to come from our own page
    if (
      !h &&
      !['GET', 'HEAD', 'OPTIONS'].includes(x.req.method) &&
      !x.req.path.startsWith('/v1/webhooks/') &&
      !/^\/v1\/device\/(code|token|refresh)$/.test(x.req.path) &&
      !x.req.path.startsWith('/v1/cron/')
    ) {
      const o = x.req.header('origin');
      const site = x.req.header('sec-fetch-site');
      if (o ? o !== new URL(c.env.app).origin : site && site !== 'same-origin' && site !== 'none')
        throw new Fail(403, 'wrong_origin');
    }
    await next();
    x.header('cache-control', x.res.headers.get('cache-control') ?? 'no-store');
    x.header('x-content-type-options', 'nosniff');
  });
  /** A signed-in person in a browser. */
  const web: MiddlewareHandler<E> = async (x, next) => {
    const w = x.get('who');
    if (!w || w.user.anonymous) throw new Fail(401, 'sign_in', 'Sign in first.');
    await next();
  };
  /** Someone who signed in within the last quarter of an hour. Only this can hand anything over, and a command line or an agent can never be it. */
  const fresh: MiddlewareHandler<E> = async (x, next) => {
    const w = x.get('who');
    if (x.get('dev')) throw new Fail(403, 'web_only', 'This can only be done on the website.');
    if (!w || w.user.anonymous) throw new Fail(401, 'sign_in', 'Sign in first.');
    if (!w.fresh) throw new Fail(401, 'sign_in_again', 'Sign in once more to do this.');
    await next();
  };
  const device: MiddlewareHandler<E> = async (x, next) => {
    if (!x.get('dev')) throw new Fail(401, 'invalid_token', 'Run forenod login.');
    await next();
  };
  const either: MiddlewareHandler<E> = async (x, next) => {
    if (!x.get('dev') && (!x.get('who') || x.get('who')!.user.anonymous)) throw new Fail(401, 'sign_in');
    await next();
  };
  const me = (x: X): acc.User => (x.get('dev')?.user ?? x.get('who')?.user)!;
  const admin = (x: X): boolean => {
    const u = x.get('who')?.user;
    const c = x.get('c');
    return (
      !!u?.email && (c.env.admins.includes(u.email) || (c.env.local && !c.env.open && !c.env.admins.length))
    );
  };

  app.get('/health', async (x) => {
    const c = x.get('c');
    await c.db.one(sql`select 1 as x`);
    // which build is open, for whoever starts a newer one on the same computer (infra/start.mjs)
    const build = c.env.local && process.env.FORENOD_BUILD;
    return x.json({
      ok: true,
      local: c.env.local,
      ...(build ? { build } : {}),
      ...(c.env.hold ? { hold: true } : {}),
    });
  });
  app.get('/keys', (x) => {
    const c = x.get('c');
    return x.json({ keys: c.keys, current: c.key.public, app: c.env.app, mcp: c.env.mcp });
  });

  // Signing in
  const Email = z.object({
    email: z.string().trim().toLowerCase().email().max(200),
    next: z.string().max(1500).optional(),
    /** let in by turns */ code: z.string().max(20).optional(),
  });
  // While accounts open by turns, whoever isn't in yet gets another letter instead. The page is told the same either way.
  const link = async (x: X, b: z.infer<typeof Email>, next?: string) => {
    const c = x.get('c');
    const w = x.get('who');
    const gate = c.env.inviteOnly && !b.code ? { gate: true } : {};
    if (!(await coh.mayCome(c, b.email, b.code)))
      return { ...(await coh.notYet(c, { email: b.email, lang: lang(x) })), ...gate };
    return {
      ...(await acc.askLink(c, {
        email: b.email,
        next: b.next ?? next,
        lang: lang(x),
        anon: w?.user.anonymous ? w.user.id : undefined,
      })),
      ...gate,
    };
  };
  app.post('/auth/email', async (x) => {
    const c = x.get('c');
    const b = await body(x, Email);
    await count(c, `mail:${b.email}`, 6, 3600);
    await count(c, `mailip:${ip(x)}`, c.env.local && !c.env.open ? 500 : 30, 3600);
    return x.json(await link(x, b));
  });
  app.get('/codes/:code', async (x) => {
    const c = x.get('c');
    flood(`code:${ip(x)}`, 30, 60, c.now());
    return x.json({ ok: await coh.codeIsGood(c, x.req.param('code')) });
  });
  const signedIn = async (
    x: X,
    r: { user: acc.User; next: string | null; isNew: boolean },
  ): Promise<{ next: string; isNew: boolean }> => {
    const c = x.get('c');
    const old = getCookie(x, COOKIE);
    if (old) await acc.closeSession(c, digest(old));
    cookie(x, c, await acc.openSession(c, r.user.id, true, x.req.header('user-agent')), 60);
    if (r.isNew) await track(c, 'record_saved', { user: r.user.id });
    return { next: r.next ?? '/app', isNew: r.isNew };
  };
  app.post('/auth/email/open', async (x) => {
    const c = x.get('c');
    const b = await body(x, z.object({ token: z.string().max(100), tz: z.string().max(60).optional() }));
    await count(c, `open:${ip(x)}`, 60, 600);
    return x.json(await signedIn(x, await acc.useLink(c, b.token, { tz: b.tz, ref: getCookie(x, 'ref') })));
  });
  app.get('/auth/github/start', async (x) => {
    const c = x.get('c');
    const w = x.get('who');
    const r = await pk.githubStart(c, {
      next: x.req.query('next'),
      code: x.req.query('code')?.slice(0, 20),
      lang: lang(x),
      anon: w?.user.anonymous ? w.user.id : undefined,
    });
    setCookie(x, 'gh_state', digest(r.state), {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 600,
      secure: c.env.app.startsWith('https:'),
    });
    return x.redirect(r.url);
  });
  app.get('/auth/github/callback', async (x) => {
    const c = x.get('c');
    const s = x.req.query('state') ?? '';
    if (getCookie(x, 'gh_state') !== digest(s) || !x.req.query('code'))
      return x.redirect(`${c.env.app}/signin?error=github`);
    try {
      const r = await signedIn(x, await pk.githubFinish(c, x.req.query('code')!, s));
      return x.redirect(c.env.app + r.next);
    } catch (e) {
      return x.redirect(`${c.env.app}/signin?error=${e instanceof Fail ? e.code : 'github'}`);
    }
  });
  app.post('/auth/passkey/ask', async (x) => {
    flood(`pk:${ip(x)}`, 40, 60, x.get('c').now());
    return x.json(await pk.passkeyAsk(x.get('c')));
  });
  app.post('/auth/passkey/use', async (x) => {
    const b = await body(
      x,
      z.object({ challenge: z.string().max(100), response: z.any(), next: z.string().max(1500).optional() }),
    );
    flood(`pk:${ip(x)}`, 40, 60, x.get('c').now());
    const u = await pk.passkeyUse(x.get('c'), b.challenge, b.response);
    return x.json(await signedIn(x, { user: u, next: acc.safeNext(b.next), isNew: false }));
  });
  app.post('/auth/passkey/new', web, async (x) => x.json(await pk.passkeyNew(x.get('c'), me(x))));
  app.post('/auth/passkey/save', fresh, async (x) => {
    const b = await body(
      x,
      z.object({ challenge: z.string().max(100), response: z.any(), name: z.string().max(60).optional() }),
    );
    await pk.passkeySave(x.get('c'), me(x), b.challenge, b.response, b.name);
    return x.json({ ok: true });
  });
  app.get('/auth/passkeys', web, async (x) =>
    x.json(
      await x
        .get('c')
        .db.all(
          sql`select id, name, created_at, used_at from passkeys where user_id = ${me(x).id} order by created_at`,
        ),
    ),
  );
  app.delete('/auth/passkey/:id', fresh, async (x) => {
    const c = x.get('c');
    await c.db.as(me(x).id, (t) => t.run(sql`delete from passkeys where id = ${x.req.param('id')}`));
    return x.json({ ok: true });
  });
  app.post('/auth/signout', async (x) => {
    const w = x.get('who');
    if (w) await acc.closeSession(x.get('c'), w.session);
    setCookie(x, COOKIE, '', { path: '/', maxAge: 0 });
    return x.json({ ok: true });
  });

  // The command line
  app.post('/device/code', async (x) => {
    const c = x.get('c');
    flood(`dc:${ip(x)}`, 30, 600, c.now());
    const b = await body(
      x,
      z.object({
        name: z.string().max(80),
        os: z.string().max(60).optional(),
        version: z.string().max(20).optional(),
      }),
    );
    await track(c, 'cli_init_started', { props: { version: b.version } });
    return x.json(await acc.deviceCode(c, b));
  });
  app.post('/device/token', async (x) => {
    const b = await body(x, z.object({ device_code: z.string().max(100) }));
    return x.json(await acc.deviceToken(x.get('c'), b.device_code));
  });
  app.post('/device/refresh', async (x) => {
    const c = x.get('c');
    flood(`dr:${ip(x)}`, 120, 60, c.now());
    const b = await body(x, z.object({ refresh_token: z.string().max(100) }));
    return x.json(await acc.refreshDevice(c, b.refresh_token));
  });
  app.post('/device/answer', web, async (x) => {
    const c = x.get('c');
    await count(c, `code:${me(x).id}`, 20, 600);
    const b = await body(
      x,
      z.object({ code: z.string().regex(/^[A-Za-z]{4}-?[A-Za-z]{4}$/), yes: z.boolean() }),
    );
    const k = b.code.toUpperCase().replace('-', '');
    await acc.answerDevice(c, me(x).id, `${k.slice(0, 4)}-${k.slice(4)}`, b.yes);
    return x.json({ ok: true });
  });
  app.post('/device/me', device, async (x) => {
    const c = x.get('c');
    const b = await body(
      x,
      z.object({
        agents: z
          .array(
            z.object({
              id: z.enum(ag.AGENTS),
              version: z.string().max(40).nullable().optional(),
              mode: z.string().max(32).nullable().optional(),
              managed: z.boolean().optional(),
              trusted: z
                .object({ trusted: z.number().int().min(0).max(40), of: z.number().int().min(0).max(40) })
                .optional(),
            }),
          )
          .max(6)
          .optional(),
        version: z.string().max(20).optional(),
      }),
    );
    const d = x.get('dev')!;
    const plan = await planOf(c.db, c, d.user.id);
    if (b.agents) {
      const old = new Set((d.device.agents as any[]).map((a) => a.id));
      await c.db.run(
        sql`update devices set agents = ${JSON.stringify(b.agents)}::jsonb, cli_version = ${b.version ?? null}, seen_at = ${iso(c.now())} where id = ${d.device.id}`,
      );
      for (const a of b.agents)
        if (!old.has(a.id)) await track(c, 'tool_connected', { user: d.user.id, props: { agent: a.id } });
      c.bus.send(d.user.id, { kind: 'connected', agents: b.agents.map((a) => a.id), name: d.device.name });
    } else await c.db.run(sql`update devices set seen_at = ${iso(c.now())} where id = ${d.device.id}`);
    return x.json({ device: d.device.id, limits: plan.limits, plan: plan.name, now: iso(c.now()) });
  });
  app.delete('/device/me', device, async (x) => {
    await acc.endDevice(x.get('c'), me(x).id, x.get('dev')!.device.id);
    return x.json({ ok: true });
  });
  app.delete('/devices/:id', web, async (x) => {
    const n = await acc.endDevice(x.get('c'), me(x).id, x.req.param('id')!);
    if (!n) throw new Fail(404, 'no_device');
    return x.json({ ok: true });
  });
  app.get('/grants', device, async (x) => {
    const d = x.get('dev')!;
    const r = await ag.bundle(x.get('c'), d.user, d.device.id);
    x.header('etag', r.etag);
    x.header('cache-control', 'private, no-cache');
    if (x.req.header('if-none-match') === r.etag) return x.body(null, 304);
    return x.json(r.bundle);
  });
  app.get('/grants/revocations', device, async (x) => {
    const c = x.get('c');
    const u = me(x);
    const r = await c.db.as(u.id, (t) =>
      t.all(
        sql`select id from grants where status in ('revoked', 'rolled_back', 'paused') and coalesce(ended_at, created_at) > ${iso(c.now() - 3 * 86_400_000)} order by id`,
      ),
    );
    const p = ag.isPaused(u.settings, c.now());
    const v = { revoked: r.map((g) => g.id), paused: p };
    const tag = `"${digest(JSON.stringify(v)).slice(0, 16)}"`;
    x.header('etag', tag);
    if (x.req.header('if-none-match') === tag) return x.body(null, 304);
    return x.json(v);
  });
  app.post('/predict', device, async (x) => {
    const c = x.get('c');
    const d = x.get('dev')!;
    flood(`p:${d.device.id}`, 240, 60, c.now());
    const a = await body(x, ag.Ask);
    const r = await ag.sealRequest(c, d.user, d.device.id, a);
    if (r.seal_id) {
      c.after(sealBaseline(c, d.user, a));
      c.after(firstSeal(c, d.user.id, a.agent));
    }
    return x.json(r);
  });
  app.post('/events', device, async (x) => {
    const c = x.get('c');
    const d = x.get('dev')!;
    flood(`e:${d.device.id}`, 240, 60, c.now());
    const b = await body(x, ag.Batch);
    return x.json(await ag.takeEvents(c, d.user, d.device.id, b.events));
  });
  app.post('/outcomes', device, async (x) => {
    const c = x.get('c');
    const d = x.get('dev')!;
    const b = await body(
      x,
      z.object({
        request: z.string().max(60).optional(),
        seal_id: z.string().max(60).optional(),
        outcome: z.enum(['approved', 'approved_always', 'rejected', 'interrupted', 'modified', 'unknown']),
        rt_ms: z.number().int().min(0).nullable().optional(),
        agent: z.enum(ag.AGENTS).optional(),
      }),
    );
    const id =
      b.request ??
      (
        await c.db.as(d.user.id, (t) =>
          t.one(sql`select id from decisions where seal_id = ${b.seal_id ?? ''}`),
        )
      )?.id;
    if (!id) throw new Fail(404, 'unknown_request');
    return x.json(
      await ag.settle(
        c,
        d.user,
        { request: id, outcome: b.outcome, rt_ms: b.rt_ms ?? null },
        { agent: b.agent ?? 'cli' },
      ),
    );
  });
  app.post('/feedback', either, async (x) => {
    const c = x.get('c');
    const b = await body(
      x,
      z.object({ request: z.string().max(60), verdict: z.enum(['wrong', 'kept', 'reverted']) }),
    );
    const r = await ag.feedback(c, me(x), b.request, b.verdict, { agent: x.get('dev') ? 'cli' : 'web' });
    return x.json(r);
  });

  // Home, offers, grants
  app.get('/me', either, async (x) => {
    const c = x.get('c');
    const u = me(x);
    const plan = await planOf(c.db, c, u.id);
    return x.json({
      user: { id: u.id, email: u.email, name: u.name, lang: u.lang, tz: u.tz },
      plan,
      via: x.get('dev') ? 'device' : 'web',
      fresh: x.get('who')?.fresh ?? false,
      linked: !!(await c.db.one(
        sql`select 1 from devices where user_id = ${u.id} and revoked_at is null limit 1`,
      )),
      settings: u.settings,
    });
  });
  app.get('/entitlements', either, async (x) => {
    const c = x.get('c');
    return x.json(await planOf(c.db, c, me(x).id));
  });
  app.get('/overview', web, async (x) => x.json(await overview(x.get('c'), me(x))));
  app.get('/offers', web, async (x) => {
    const c = x.get('c');
    const u = me(x).id;
    const open = await c.db.as(u, async (t) =>
      ag.withRepos(t, u, await t.all(sql`select * from offers where status = 'open' order by created_at`)),
    );
    if (open.some((o) => !o.shown_at)) c.after(firstSeen(c, u));
    return x.json(open);
  });
  app.post('/offers/:id/accept', fresh, async (x) => {
    const c = x.get('c');
    const r = await ag.accept(
      c,
      me(x),
      x.req.param('id')!,
      ag.Terms.parse(await x.req.json().catch(() => ({}))),
    );
    await track(c, 'offer_accepted', { user: me(x).id, props: { type: r.type, level: r.level } });
    return x.json(r);
  });
  app.post('/offers/:id/decline', web, async (x) => {
    const c = x.get('c');
    const b = (await x.req.json().catch(() => ({}))) as { never?: unknown };
    await ag.decline(c, me(x), x.req.param('id')!, b?.never === true);
    await track(c, 'offer_declined', { user: me(x).id });
    return x.json({ ok: true });
  });
  app.post('/grants/:id/revoke', either, async (x) => {
    const c = x.get('c');
    const t = await ag.revoke(c, me(x), x.req.param('id')!, x.get('dev') ? 'cli' : 'web');
    return x.json({ revoked: t });
  });
  app.post('/grants/:id/keep', web, async (x) => {
    await bill.trim(x.get('c'), me(x).id, x.req.param('id')!);
    return x.json({ ok: true });
  });
  app.post('/pause', either, async (x) => {
    const b = await body(
      x,
      z.object({ paused: z.boolean(), minutes: z.number().int().min(1).max(43_200).nullable().optional() }),
    );
    const c = x.get('c');
    await ag.pause(c, me(x), b.paused, b.minutes ? iso(c.now() + b.minutes * 60_000) : null, {
      agent: x.get('dev') ? 'cli' : 'web',
    });
    return x.json({ ok: true });
  });
  app.get('/live', web, (x) => {
    const c = x.get('c');
    const u = me(x);
    return streamSSE(x, async (s) => {
      let open = true;
      const off = c.bus.on(u.id, (m) => void s.writeSSE({ event: m.kind, data: JSON.stringify(m) }));
      s.onAbort(() => {
        open = false;
        off();
      });
      await s.writeSSE({ event: 'hello', data: '{}' });
      let n = (await c.db.one(sql`select n from heads where user_id = ${u.id}`))?.n ?? 0;
      let asked = await walk.pulse(c, u.id);
      for (let i = 0; open; i++) {
        await s.sleep(c.db.kind === 'postgres' ? 2500 : 15_000);
        if (!open) break;
        const h =
          c.db.kind === 'postgres'
            ? ((await c.db.one(sql`select n from heads where user_id = ${u.id}`))?.n ?? 0)
            : n;
        if (c.db.kind === 'postgres') {
          const a = await walk.pulse(c, u.id);
          if (a !== asked) await s.writeSSE({ event: 'walk', data: '{}' });
          asked = a;
        }
        if (h !== n) {
          n = h;
          await s.writeSSE({ event: 'changed', data: '{}' });
        } else if (i % 6 === 0 || c.db.kind !== 'postgres') await s.writeSSE({ event: 'still', data: '{}' });
      }
    });
  });
  app.get('/decisions/:id', web, async (x) => {
    const d = await decisionDetail(x.get('c'), me(x), x.req.param('id')!);
    if (!d) throw new Fail(404, 'not_found');
    return x.json(d);
  });
  app.get('/reports/weekly', web, async (x) => {
    const c = x.get('c');
    await track(c, 'report_viewed', { user: me(x).id });
    return x.json(await weekReport(c, me(x), x.req.query('week')));
  });
  app.get('/record', web, async (x) => {
    const from = Number(x.req.query('from') ?? 0) || 0;
    const limit = Math.min(200, Number(x.req.query('limit') ?? 50) || 50);
    const c = x.get('c');
    const before = x.req.query('before');
    const list = (k: string) =>
      x.req
        .query(k)
        ?.split(',')
        .filter((v) => /^[a-z0-9_.-]{2,64}$/i.test(v))
        .slice(0, 40);
    if (before === undefined)
      return x.json(await c.db.as(me(x).id, (t) => readEvents(t, me(x).id, from, limit)));
    return x.json(
      await timeline(c, me(x), Number(before) || 2_147_483_647, limit, {
        kinds: list('kinds'),
        types: list('type'),
        agent: list('agent')?.[0],
        outcome: list('outcome')?.[0],
      }),
    );
  });
  app.get('/record/facets', web, async (x) => x.json(await facets(x.get('c'), me(x))));
  app.get('/record/wire', web, async (x) => x.json(await wire(x.get('c'), me(x))));
  app.get('/record/export', either, async (x) => {
    const c = x.get('c');
    const u = me(x);
    flood(`x:${u.id}`, 12, 600, c.now());
    const g = (async function* () {
      yield* exportRecord(c, u.id);
      yield* walk.fileOf(c, u.id);
      yield* dark.fileOf(c, u, !x.get('dev'));
    })();
    const enc = new TextEncoder();
    const s = new ReadableStream<Uint8Array>({
      async pull(k) {
        const r = await g.next();
        if (r.done) k.close();
        else k.enqueue(enc.encode(r.value));
      },
    });
    return new Response(s, {
      headers: {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'content-disposition': `attachment; filename="forenod-record-${iso(c.now()).slice(0, 10)}.jsonl"`,
        'cache-control': 'no-store',
      },
    });
  });
  app.get('/record/check', web, async (x) => {
    let t = '';
    for await (const l of exportRecord(x.get('c'), me(x).id)) t += l;
    const c = x.get('c');
    return x.json(
      verifyExport(
        t,
        c.keys,
        await c.db.all<{ date: string; root: string; size: number }>(
          sql`select to_char(date, 'YYYY-MM-DD') as date, root, size from roots`,
        ),
      ),
    );
  });
  app.get('/profile', either, async (x) => {
    const c = x.get('c');
    return x.json(await c.db.as(me(x).id, (t) => profileOf(t, me(x))));
  });
  app.post('/profile', web, async (x) => {
    const b = await body(
      x,
      z.object({
        key: z.string().max(80).optional(),
        text: z.string().max(400).optional(),
        remove: z.boolean().optional(),
        restore: z.boolean().optional(),
      }),
    );
    if (!b.remove && !b.restore && !b.text?.trim()) throw new Fail(400, 'empty');
    await editProfile(x.get('c'), me(x), b);
    return x.json({ ok: true });
  });
  const type = z.string().max(64);
  const Settings = z.object({
    guard: z
      .object({
        always: z.array(type).max(80),
        predicted: z.boolean(),
        budget: z.number().int().min(0).max(20),
      })
      .optional(),
    corrections: z.boolean().optional(),
    repo_names: z.boolean().optional(),
    full_commands: z.boolean().optional(),
    owners: z
      .array(z.string().regex(/^[\w-]{1,39}$/))
      .max(20)
      .optional(),
    digest: z.enum(['daily', 'weekly', 'off']).optional(),
    reminders: z.boolean().optional(),
    pilot: z.boolean().optional(),
    hide_p: z.boolean().optional(),
    status_line: z.boolean().optional(),
    analytics: z.boolean().optional(),
    llm_baseline: z.boolean().optional(),
    min_p: z.number().min(0.9).max(0.99).optional(),
    never_offer: z.array(type).max(80).optional(),
    echo_out: z.boolean().optional(),
    shadow: z.boolean().optional(),
  });
  app.patch('/me/settings', web, async (x) => {
    const c = x.get('c');
    const b = await body(
      x,
      z.object({
        settings: Settings.optional(),
        lang: z.enum(['en', 'tr']).optional(),
        tz: z.string().max(60).optional(),
        name: z.string().max(60).nullable().optional(),
      }),
    );
    const u = me(x);
    if (b.lang || b.tz || b.name !== undefined)
      await c.db.run(
        sql`update users set lang = ${b.lang ?? u.lang}, tz = ${b.tz ? acc.tz(b.tz) : u.tz}, name = ${b.name === undefined ? u.name : b.name?.replace(/[<>\u0000-\u001f]/g, '').trim() || null} where id = ${u.id}`,
      );
    const s = b.settings ? await acc.setSettings(c, u.id, b.settings) : u.settings;
    if (b.settings?.echo_out !== undefined && b.settings.echo_out !== !!u.settings.echo_out)
      await walk.switched(c, { ...u, settings: s }, b.settings.echo_out);
    if (b.settings?.shadow !== undefined && b.settings.shadow !== !!u.settings.shadow)
      await dark.switched(c, u, b.settings.shadow);
    if (b.settings) c.bus.send(u.id, { kind: 'settings' });
    return x.json({ settings: s });
  });
  app.delete('/me', fresh, async (x) => {
    const c = x.get('c');
    const b = await body(x, z.object({ sure: z.literal('delete everything') }));
    void b;
    const id = me(x).id;
    await bill.endForGood(c, id);
    await team.passOn(c, id);
    await acc.eraseUser(c, id);
    setCookie(x, COOKIE, '', { path: '/', maxAge: 0 });
    return x.json({ ok: true });
  });
  app.get('/connections', web, async (x) => {
    const c = x.get('c');
    return x.json(
      await c.db.all(
        sql`select family, client_id, max(client_name) as client_name, max(scope) as scope, min(created_at) as since, max(used_at) as used from oauth_tokens where user_id = ${me(x).id} and revoked_at is null and kind = 'refresh' and expires_at > ${iso(c.now())} group by family, client_id order by since desc`,
      ),
    );
  });
  app.delete('/connections/:family', web, async (x) => {
    const c = x.get('c');
    await c.db.run(
      sql`update oauth_tokens set revoked_at = ${iso(c.now())} where user_id = ${me(x).id} and family = ${x.req.param('family')!}`,
    );
    return x.json({ ok: true });
  });

  // The game. Anyone can play; a visitor gets a quiet account that becomes theirs when they save it.
  const player = async (x: X): Promise<acc.User> => {
    const w = x.get('who');
    if (w) return w.user;
    const c = x.get('c');
    flood(`new:${ip(x)}`, c.env.local && !c.env.open ? 600 : 40, 3600, c.now());
    const u = await acc.newUser(c, { lang: lang(x), ref: getCookie(x, 'ref'), tz: x.req.header('x-tz') });
    cookie(x, c, await acc.openSession(c, u.id, false, x.req.header('user-agent')), 180);
    return u;
  };
  const KINDS = ['onboarding', 'daily', 'more', 'turn', 'back'] as const;
  const PLAYED = {
    onboarding: 'game_start',
    daily: 'daily_play',
    more: 'more_play',
    turn: 'turn_play',
    back: 'unasked_play',
  } as const;
  app.post('/game/sessions', async (x) => {
    const c = x.get('c');
    const b = await body(x, z.object({ kind: z.enum(KINDS).default('onboarding') }));
    const u = await player(x);
    const r = await gm.startGame(c, u, { kind: b.kind, lang: lang(x) });
    if (!r.resumed)
      await track(c, PLAYED[b.kind], {
        user: u.id,
        props: { lang: lang(x), ref: getCookie(x, 'ref') },
      });
    return x.json(r);
  });
  app.get('/game/next', async (x) => {
    const c = x.get('c');
    const u = await player(x);
    return x.json(
      await gm.startGame(c, u, {
        kind: KINDS.find((k) => k === x.req.query('kind')) ?? 'onboarding',
        lang: lang(x),
      }),
    );
  });
  app.post('/game/choices', async (x) => {
    const c = x.get('c');
    const u = await player(x);
    flood(`g:${u.id}`, 120, 60, c.now());
    const r = await gm.choose(c, u, await body(x, gm.Choose), lang(x));
    await track(c, 'scene_choice', { user: u.id });
    if (r.done)
      await track(c, 'game_complete', {
        user: u.id,
        props: { called: r.done.called, n: r.done.of, kind: r.done.kind },
      });
    return x.json(r);
  });
  app.get('/game/result', async (x) => {
    const c = x.get('c');
    const u = await player(x);
    return x.json(
      await c.db.as(u.id, async (t) => {
        const s =
          x.req.query('session') ??
          (
            await t.one(
              sql`select id from game_sessions where user_id = ${u.id} and finished_at is not null order by finished_at desc limit 1`,
            )
          )?.id;
        if (!s) throw new Fail(404, 'no_session');
        return gm.resultOf(t, c, u, s, lang(x));
      }),
    );
  });
  /** How they would say it themselves, after a scene that was about talking. Empty takes it back. */
  app.post('/game/say', async (x) => {
    const u = await player(x);
    flood(`s:${u.id}`, 60, 60, x.get('c').now());
    return x.json(await gm.sayIt(x.get('c'), u, await body(x, gm.SayIn)));
  });
  app.get('/you', async (x) => x.json(await gm.youOf(x.get('c'), await player(x), lang(x))));
  app.delete('/game/forks/:id', web, async (x) =>
    x.json(await gm.forget(x.get('c'), me(x), x.req.param('id').slice(0, 60))),
  );

  // What they did before Forenod: their own past reviews, read on their own computer. Theirs to see and to take back, from either place.
  const via = (x: X): string => (x.get('dev') ? 'cli' : 'web');
  app.post('/learn', either, async (x) => {
    const c = x.get('c');
    const u = me(x);
    flood(`learn:${u.id}`, 20, 600, c.now());
    const r = await learn(c, u, await body(x, LearnIn), via(x));
    if (r.taken) c.bus.send(u.id, { kind: 'learnt', n: r.taken });
    await track(c, 'learnt_past', { user: u.id, props: { n: r.taken } });
    return x.json(r);
  });
  app.get('/learn', either, async (x) => x.json(await learntOf(x.get('c'), me(x), lang(x))));
  app.delete('/learn', either, async (x) => x.json(await unlearn(x.get('c'), me(x), {}, via(x))));
  app.delete('/learn/words', either, async (x) =>
    x.json(await unlearn(x.get('c'), me(x), { words: true }, via(x))),
  );
  app.delete('/learn/:id', either, async (x) =>
    x.json(await unlearn(x.get('c'), me(x), { id: x.req.param('id').slice(0, 60) }, via(x))),
  );

  // Their echo, lent to their team. Each of these is about whoever is signed in: nobody can lend, widen or read somebody else's.
  // The village's page asks this of whoever opens it, so somebody who has no account here is simply told that there is nothing to do.
  app.get('/walk', async (x) => x.json(await walk.door(x.get('c'), x.get('who')?.user ?? null)));
  app.post('/walk/:id', web, async (x) =>
    x.json(
      await walk.fromPage(x.get('c'), me(x), x.req.param('id').slice(0, 60), await body(x, walk.FromPage)),
    ),
  );
  app.get('/walks', web, async (x) => x.json(await walk.walksOf(x.get('c'), me(x))));
  app.delete('/walks', web, async (x) => {
    await walk.forget(x.get('c'), me(x));
    return x.json({ ok: true });
  });
  // Sixty-four numbers of how their echo plays, from the village's page, for a question that is asked in the dark. Nothing about it is told by anything.
  app.get('/shadow', async (x) => x.json(await dark.door(x.get('c'), x.get('who')?.user ?? null)));
  app.post('/shadow', web, async (x) =>
    x.json(await dark.put(x.get('c'), me(x), await body(x, dark.SignIn))),
  );
  app.delete('/shadow', web, async (x) => {
    await dark.forget(x.get('c'), me(x));
    return x.json({ ok: true });
  });
  app.get('/echo', web, async (x) => x.json(await loan.myEcho(x.get('c'), me(x), lang(x))));
  app.post('/echo', fresh, async (x) => {
    const c = x.get('c');
    const r = await loan.lend(c, me(x), await body(x, loan.LendIn), lang(x));
    await track(c, 'echo_lent', { user: me(x).id });
    return x.json(r);
  });
  app.patch('/echo', web, async (x) => {
    await loan.changeLoan(x.get('c'), me(x), await body(x, loan.LoanIn), {
      fresh: !!x.get('who')?.fresh,
      lang: lang(x),
    });
    return x.json({ ok: true });
  });
  // ending it needs nothing but being them, also from their own computer
  app.delete('/echo', either, async (x) => {
    const c = x.get('c');
    if (!(await loan.endLoan(c, me(x).id, 'self', via(x)))) throw new Fail(404, 'no_loan');
    await track(c, 'echo_ended', { user: me(x).id });
    return x.json({ ok: true });
  });
  app.post('/echo/asked/:id', web, async (x) => {
    const b = await body(x, z.object({ option: z.string().length(1) }));
    return x.json(await loan.settleAsk(x.get('c'), me(x), x.req.param('id').slice(0, 60), b.option));
  });
  app.post('/echo/asked/:id/look', web, async (x) =>
    x.json(await loan.lookAt(x.get('c'), me(x), x.req.param('id').slice(0, 60))),
  );
  app.delete('/echo/asked/:id', web, async (x) =>
    x.json(await gm.forget(x.get('c'), me(x), x.req.param('id').slice(0, 60))),
  );

  // The team's page for a week. The numbers and the sentences beside them are the ones the letter has.
  app.get('/team/friday', web, async (x) => {
    const c = x.get('c');
    const f = await fridayOf(c, me(x), x.req.query('w')?.slice(0, 10));
    await track(c, 'friday_read', { user: me(x).id });
    const l = lang(x);
    return x.json({
      ...f,
      echoes: f.echoes.map((e) => ({
        ...e,
        rows: rowsOf(e, l),
        words: wordsOf(e, l, { at: Math.min(c.now(), Date.parse(f.page.to)), tz: f.tz }),
      })),
    });
  });

  app.post('/game/self', async (x) => {
    await gm.selfReport(x.get('c'), await player(x), await body(x, gm.SelfIn));
    return x.json({ ok: true });
  });
  /** Somebody who only played can take it all back with one press: there is no account to protect yet. */
  app.delete('/game', async (x) => {
    const c = x.get('c');
    const w = x.get('who');
    if (w?.user.anonymous) {
      await acc.eraseUser(c, w.user.id);
      setCookie(x, COOKIE, '', { path: '/', maxAge: 0 });
    } else if (w) throw new Fail(409, 'web_only');
    return x.json({ ok: true });
  });
  app.post('/game/claim', async (x) => {
    const c = x.get('c');
    const b = await body(x, Email);
    await count(c, `mail:${b.email}`, 6, 3600);
    return x.json(await link(x, b, '/connect'));
  });
  app.post('/game/share', async (x) => {
    const c = x.get('c');
    const u = await player(x);
    const b = await body(x, z.object({ session: z.string().max(60) }));
    const r = await gm.share(c, u, b.session);
    await track(c, 'share_clicked', { user: u.id });
    return x.json({ ...r, url: `${c.env.app}/c/${r.id}` });
  });
  app.post('/duels', async (x) => {
    const c = x.get('c');
    const u = await player(x);
    const r = await gm.duelNew(c, u, lang(x));
    await track(c, 'duel_made', { user: u.id });
    return x.json({ ...r, url: `${c.env.app}/duel/${r.id}` });
  });
  app.get('/duels/:id', async (x) => {
    const d = await gm.duelShow(x.get('c'), x.req.param('id')!, lang(x), x.get('who')?.user.id);
    if (!d) throw new Fail(404, 'no_duel');
    return x.json(d);
  });
  app.post('/duels/:id', async (x) => {
    const c = x.get('c');
    flood(`d:${ip(x)}`, 20, 600, c.now());
    const b = await body(
      x,
      z.object({ name: z.string().max(40).default(''), answers: z.array(z.string().max(8)).max(12) }),
    );
    await gm.duelPlay(c, x.req.param('id')!, b.name, b.answers);
    await track(c, 'duel_played', {});
    return x.json(await gm.duelShow(c, x.req.param('id')!, lang(x)));
  });

  // Billing and teams
  app.get('/billing', web, async (x) => x.json(await bill.standing(x.get('c'), me(x))));
  app.post('/billing/checkout', fresh, async (x) =>
    x.json(
      await bill.checkout(
        x.get('c'),
        me(x),
        await body(x, z.object({ price: z.enum(Object.keys(PRICES) as [PriceId, ...PriceId[]]) })),
      ),
    ),
  );
  app.post('/billing/change', fresh, async (x) =>
    x.json(
      await bill.change(
        x.get('c'),
        me(x),
        await body(x, z.object({ price: z.enum(Object.keys(PRICES) as [PriceId, ...PriceId[]]) })),
      ),
    ),
  );
  app.post('/billing/end-own', web, async (x) => x.json(await bill.endOwn(x.get('c'), me(x))));
  app.post('/billing/portal', web, async (x) => x.json(await bill.portal(x.get('c'), me(x))));
  app.post('/webhooks/stripe', async (x) =>
    x.json(await bill.webhook(x.get('c'), await x.req.text(), x.req.header('stripe-signature') ?? null)),
  );
  app.post('/practice/checkout/:id', web, async (x) =>
    x.json({ url: await bill.practicePay(x.get('c'), x.req.param('id')!, me(x)) }),
  );
  app.post('/practice/portal/:id', web, async (x) => {
    await bill.practicePortal(
      x.get('c'),
      x.req.param('id')!,
      me(x),
      (await body(x, z.object({ act: z.enum(bill.ACTS) }))).act,
    );
    return x.json({ ok: true });
  });
  app.get('/team', web, async (x) => x.json(await team.teamView(x.get('c'), me(x))));
  app.post('/team', fresh, async (x) => {
    const b = await body(
      x,
      z.object({ name: z.string().trim().min(1).max(60), domain: z.string().max(100).optional() }),
    );
    return x.json(await team.createTeam(x.get('c'), me(x), b.name, b.domain));
  });
  app.post('/team/invites', fresh, async (x) => {
    const b = await body(
      x,
      z.object({
        emails: z.array(z.string().trim().toLowerCase().email()).min(1).max(50),
        role: z.enum(['member', 'admin']).default('member'),
      }),
    );
    return x.json(await team.invite(x.get('c'), me(x), b.emails, b.role));
  });
  app.post('/team/join', web, async (x) =>
    x.json(
      await team.joinTeam(
        x.get('c'),
        me(x),
        (await body(x, z.object({ token: z.string().max(100).optional() }))).token,
      ),
    ),
  );
  app.put('/team/policy', fresh, async (x) => {
    await team.setPolicy(x.get('c'), me(x), await body(x, team.PolicyIn));
    return x.json({ ok: true });
  });
  app.patch('/team/members/:id', fresh, async (x) => {
    await team.setRole(
      x.get('c'),
      me(x),
      x.req.param('id')!,
      await body(
        x,
        z.object({ role: z.enum(['member', 'admin']).optional(), owner: z.literal(true).optional() }),
      ),
    );
    return x.json({ ok: true });
  });
  app.delete('/team/members/:id', web, async (x) => {
    await team.removeMember(x.get('c'), me(x), x.req.param('id')!);
    return x.json({ ok: true });
  });
  app.get('/team/members/:id/decisions', web, async (x) =>
    x.json(await team.memberDecisions(x.get('c'), me(x), x.req.param('id')!)),
  );
  app.post('/team/shares', web, async (x) => {
    await team.setShares(x.get('c'), me(x), (await body(x, z.object({ on: z.boolean() }))).on);
    return x.json({ ok: true });
  });

  // Open to everyone
  app.get('/transparency/roots', async (x) => {
    const c = x.get('c');
    x.header('cache-control', 'public, max-age=300');
    return x.json({
      keys: c.keys,
      roots: await c.db.all(
        sql`select to_char(date, 'YYYY-MM-DD') as date, root, size, sig, created_at, published_at is not null as published from roots order by date desc limit 400`,
      ),
    });
  });
  app.get('/transparency/roots/:date', async (x) => {
    const d = x.req.param('date')!;
    if (!/^\d{4}-\d\d-\d\d$/.test(d)) throw new Fail(400, 'date');
    const r = await x.get('c').db.one(sql`select body, created_at from roots where date = ${d}`);
    if (!r) throw new Fail(404, 'no_root');
    x.header('cache-control', 'public, max-age=3600');
    return x.json({ ...r.body, at: r.created_at });
  });
  app.get('/table', (x) => {
    x.header('cache-control', 'public, max-age=3600');
    return x.json(table());
  });
  app.get('/shares/:id', async (x) => {
    const s = await gm.shared(x.get('c'), x.req.param('id')!);
    if (!s) throw new Fail(404, 'no_share');
    return x.json(s);
  });
  app.post('/waitlist', async (x) => {
    const c = x.get('c');
    const b = await body(x, Email);
    await count(c, `wait:${ip(x)}`, c.env.local && !c.env.open ? 500 : 20, 3600);
    const r = await c.db.one(
      sql`insert into waitlist (email, source, lang) values (${b.email}, ${getCookie(x, 'ref')?.slice(0, 64) ?? null}, ${lang(x)}) on conflict (email) do nothing returning position`,
    );
    if (r) {
      await track(c, 'waitlist_joined', { props: { lang: lang(x) } });
      const tr = lang(x) === 'tr';
      await post(c, {
        kind: 'waitlist',
        to: b.email,
        subject: tr ? 'Listedesin' : 'You’re on the list',
        lines: [
          tr
            ? 'Forenod listesindesin. Sıran gelince yazacağız, başka bir şey için yazmayacağız.'
            : 'You’re on the list for Forenod. We’ll write when it’s your turn, and not for anything else.',
          { link: tr ? 'O zamana kadar oyna' : 'Play in the meantime', url: `${c.env.app}/play` },
        ],
      });
    }
    return x.json({ ok: true });
  });
  app.post('/track', async (x) => {
    const c = x.get('c');
    flood(`t:${ip(x)}`, 120, 60, c.now());
    const b = await body(
      x,
      z.object({ name: z.enum(SEEN), props: z.record(z.string(), z.unknown()).optional() }),
    );
    await track(c, b.name, {
      user: x.get('who')?.user.id,
      props: { ...b.props, lang: lang(x), ref: getCookie(x, 'ref') },
    });
    return x.json({ ok: true });
  });
  // What broke on somebody's page: what kind of error and where in our code, never its words.
  app.post('/faults', async (x) => {
    const c = x.get('c');
    flood(`f:${ip(x)}`, 12, 60, c.now());
    const b = await body(x, z.object({ place: z.string().max(300), kind: z.string().max(200) }));
    await fault(c, {
      side: 'browser',
      place: b.place,
      kind: /^[\w$.]{1,40}( [\w$.~@%[\]-]{1,80}(:\d{1,7}){1,2})?$/.test(b.kind) ? b.kind : 'Error',
    });
    return x.json({ ok: true });
  });
  // For the people who run this
  app.all('/cron/tick', async (x) => {
    const c = x.get('c');
    const k = x.req.header('authorization')?.replace(/^Bearer /, '') ?? x.req.header('x-cron-secret');
    if (!c.env.cron || k !== c.env.cron) throw new Fail(401, 'cron');
    return x.json(await tick(c));
  });
  app.get('/admin/health', web, async (x) => {
    if (!admin(x)) throw new Fail(403, 'admin_only');
    return x.json({ ...(await health(x.get('c'))), inviteOnly: x.get('c').env.inviteOnly });
  });
  app.get('/admin/me', web, (x) => x.json({ admin: admin(x) }));
  // The next people on the list, or a few codes to give by hand.
  app.post('/admin/invites', fresh, async (x) => {
    if (!admin(x)) throw new Fail(403, 'admin_only');
    const c = x.get('c');
    const b = await body(
      x,
      z.object({ n: z.number().int().min(1).max(500), by_hand: z.boolean().optional() }),
    );
    const by = me(x).id;
    if (b.by_hand) return x.json({ codes: (await coh.byHand(c, Math.min(b.n, 20), by)).map(coh.spaced) });
    const r = await coh.nextTurn(c, b.n, by);
    c.after(coh.sendTurns(c, c.env.resend ? 40 : 500));
    return x.json(r);
  });
  app.get('/outbox', async (x) => {
    const c = x.get('c');
    if (
      !c.env.local ||
      c.env.resend ||
      (c.env.open && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(x.req.header('host') ?? ''))
    )
      throw new Fail(404, 'not_found');
    return x.json(
      await c.db.all(
        sql`select id, kind, recipient, subject, body, html, created_at from outbox order by created_at desc limit 50`,
      ),
    );
  });
  app.post('/admin/root', web, async (x) => {
    if (!admin(x) || !x.get('c').env.local) throw new Fail(403, 'admin_only');
    return x.json((await dailyRoot(x.get('c'))) ?? { already: true });
  });
  return app;
}
async function firstSeal(c: Ctx, user: string, agent: string): Promise<void> {
  const n = (await c.db.one(
    sql`select count(*)::int as n from (select 1 from seals where user_id = ${user} and kind = 'agent' limit 2) x`,
  ))!.n;
  if (n === 1) await track(c, 'first_sealed_prediction', { user, props: { agent } });
}
