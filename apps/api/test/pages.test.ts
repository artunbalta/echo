import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { post, tick } from '../src/index.ts';
import { barred } from '../src/plans.ts';
import { DAY, round, world, type World } from './help.ts';

/** What the pages lean on: each of these was added because a page needed it. */
const open: World[] = [];
const make = async (e: Record<string, string> = {}, start?: string) => {
  const w = await world(e, start);
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const play = async (w: World, cookie: string | undefined, kind: 'onboarding' | 'daily', stopAfter = 99) => {
  const s = await w.req('/game/sessions', { body: { kind }, cookie });
  const me = cookie ?? s.cookie!;
  let next = s.json.next,
    n = 0,
    last: any = null;
  while (next && n < stopAfter) {
    last = (
      await w.req('/game/choices', {
        cookie: me,
        body: {
          session: s.json.session,
          option: next.options[n % next.options.length].id,
          rt_ms: 4000,
          seal: next.sealed.id,
        },
      })
    ).json;
    next = last.next;
    n++;
    w.clock.t += 8000;
  }
  return { cookie: me, session: s.json.session as string, n, last, started: s.json };
};

describe('who may ask', () => {
  it('a browser on another site cannot act for somebody, a computer without a browser can ask for a code', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const evil = { origin: 'https://evil.example' };
    expect((await w.req('/pause', { body: { paused: true }, cookie, headers: evil })).status).toBe(403);
    const code = await w.req('/device/code', {
      body: { name: 'A Mac', os: 'darwin', version: '0.1.0' },
      headers: evil,
    });
    expect(code.status).toBe(200);
    expect(
      (
        await w.req('/device/answer', {
          body: { code: code.json.user_code, yes: true },
          cookie,
          headers: evil,
        })
      ).status,
    ).toBe(403);
    expect((await w.req('/overview', { cookie })).json.paused).toBeNull();
  });
  it('knows whether a computer is connected, and lists passkeys only to their owner', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    expect((await w.req('/me', { cookie })).json.linked).toBe(false);
    await w.device(cookie);
    expect((await w.req('/me', { cookie })).json.linked).toBe(true);
    expect((await w.req('/auth/passkeys', { cookie })).json).toEqual([]);
    expect((await w.req('/auth/passkeys')).status).toBe(401);
  });
});

describe('offers', () => {
  it('“never offer this” is kept', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const u = (await w.req('/me', { cookie })).json.user.id;
    const id = newId('off');
    await w.c.db.run(
      sql`insert into offers (id, user_id, type, agent, level, evidence, created_at) values (${id}, ${u}, 'shell.test', 'claude_code', 'act_and_tell', '{}', ${new Date(w.clock.t)})`,
    );
    expect((await w.req(`/offers/${id}/decline`, { body: { never: true }, cookie })).status).toBe(200);
    expect((await w.req('/me', { cookie })).json.settings.never_offer).toEqual(['shell.test']);
  });
  it('a kind somebody does not want to be offered is not, however good the days were, until they say otherwise', async () => {
    const w = await make();
    let cookie = await w.signIn('a@example.com');
    let d = await w.device(cookie);
    await w.req('/me/settings', {
      method: 'PATCH',
      body: { settings: { never_offer: ['shell.test'] } },
      cookie,
    });
    for (let day = 0; day < 8; day++) {
      for (let i = 0; i < 8; i++) await round(w, d.token, 'shell.test');
      w.clock.t = Date.parse('2027-01-04T10:00:00Z') + (day + 1) * DAY;
      cookie = await w.signIn('a@example.com');
      d = await w.device(cookie);
    }
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
    expect(
      (await w.req('/overview', { cookie })).json.standings.find((s: any) => s.type === 'shell.test').muted,
    ).toBe(true);
    expect(
      (await w.req('/me/settings', { method: 'PATCH', body: { settings: { never_offer: [] } }, cookie }))
        .status,
    ).toBe(200);
    await round(w, d.token, 'shell.test');
    const now = (await w.req('/offers', { cookie })).json;
    expect(now).toHaveLength(1);
    expect(now[0].evidence).toMatchObject({
      n: expect.any(Number),
      yes: expect.any(Number),
      days: expect.any(Number),
      right: expect.any(Number),
      q05: expect.any(Number),
    });
  }, 30_000);
  it('what is said in a rehearsal stays in the rehearsal', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    for (let i = 0; i < 4; i++) await round(w, d.token, 'shell.test', 'approved', { rehearsal: true });
    const o = (await w.req('/offers', { cookie })).json[0];
    expect(o.rehearsal).toBe(true);
    await w.req(`/offers/${o.id}/decline`, { body: { never: true }, cookie });
    expect((await w.req('/me', { cookie })).json.settings.never_offer ?? []).toEqual([]);
  });
});

describe('the record, page by page', () => {
  it('comes newest first, in pieces, and can be narrowed to some kinds', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    for (let i = 0; i < 5; i++) await round(w, d.token, 'shell.test');
    const first = (await w.req('/record?before=0&limit=4', { cookie })).json;
    expect(first).toHaveLength(4);
    expect(first[0].n).toBeGreaterThan(first[3].n);
    const second = (await w.req(`/record?before=${first[3].n}&limit=4`, { cookie })).json;
    expect(second[0].n).toBe(first[3].n - 1);
    const answers: any[] = (await w.req('/record?before=0&limit=50&kinds=agent.outcome', { cookie })).json;
    expect(answers).toHaveLength(5);
    expect(new Set(answers.map((e) => e.type))).toEqual(new Set(['agent.outcome']));
  });
});

describe('the ferry', () => {
  it('picks up where it was left, with the marks made so far', async () => {
    const w = await make();
    const a = await play(w, undefined, 'onboarding', 3);
    const back = (await w.req('/game/sessions', { body: { kind: 'onboarding' }, cookie: a.cookie })).json;
    expect(back.resumed).toBe(true);
    expect(back.session).toBe(a.session);
    expect(back.marks).toHaveLength(3);
    expect(back.next).toBeTruthy();
  });
  it('sails once a day: a second visit shows the result, the next day there is a new one', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const a = await play(w, cookie, 'daily');
    expect(a.last.done.kind).toBe('daily');
    const again = (await w.req('/game/sessions', { body: { kind: 'daily' }, cookie })).json;
    expect(again.next).toBeNull();
    expect(again.done).toMatchObject({ kind: 'daily', of: a.last.done.of });
    w.clock.t += DAY;
    const tomorrow = (await w.req('/game/sessions', { body: { kind: 'daily' }, cookie })).json;
    expect(tomorrow.next).toBeTruthy();
    expect(tomorrow.done).toBeUndefined();
  });
  it('a guest can take it all back with one press; somebody with an account uses their settings', async () => {
    const w = await make();
    const a = await play(w, undefined, 'onboarding', 2);
    expect((await w.c.db.all(sql`select id from game_choices`)).length).toBe(2);
    expect((await w.req('/game', { method: 'DELETE', cookie: a.cookie })).status).toBe(200);
    for (const t of ['users', 'game_choices', 'seals', 'events'])
      expect((await w.c.db.one(sql([`select count(*)::int as n from ${t}`] as any)))!.n, t).toBe(0);
    const cookie = await w.signIn('a@example.com');
    expect((await w.req('/game', { method: 'DELETE', cookie })).status).toBe(409);
  });
  it('a question an agent left never counts as a call', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const u = (await w.req('/me', { cookie })).json.user.id;
    await w.c.db.run(
      sql`insert into questions (id, user_id, kind, type, data, client) values (${newId('qst')}, ${u}, 'agent', null, ${JSON.stringify({ question: 'Short or long commit messages?', options: ['Short', 'Long'] })}::jsonb, 'Claude Code')`,
    );
    const a = await play(w, cookie, 'daily');
    const kinds = a.started.next ? a.n : 0;
    expect(kinds).toBeGreaterThan(0);
    expect(a.last.done.of).toBeLessThan(a.n);
    expect((await w.c.db.one(sql`select status from questions where user_id = ${u}`))!.status).not.toBe(
      'open',
    );
  });
  it('a duel knows whose it is', async () => {
    const w = await make();
    const a = await play(w, undefined, 'onboarding');
    const du = (await w.req('/duels', { cookie: a.cookie, body: {} })).json;
    expect((await w.req(`/duels/${du.id}`, { cookie: a.cookie })).json.mine).toBe(true);
    expect((await w.req(`/duels/${du.id}`)).json.mine).toBe(false);
  }, 20_000);
});

describe('the day and the plan', () => {
  it('says which days counted and what stands between an action and an offer', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    for (let i = 0; i < 3; i++) await round(w, d.token, 'shell.test');
    const o = (await w.req('/overview', { cookie })).json;
    expect(o.days).toBeTruthy();
    expect(o.standings.find((s: any) => s.type === 'shell.test')).toBeTruthy();
    const b = (await w.req('/billing', { cookie })).json;
    expect(b.plan?.name ?? b.name).toBe('free');
  });
});

describe('letters', () => {
  it('a link that opens something is not kept once the letter has left', async () => {
    const w = await make({ RESEND_API_KEY: 're_test', FORENOD_SEND: '1' });
    const sent: any[] = [];
    vi.stubGlobal('fetch', async (_u: string, o: any) => {
      sent.push(JSON.parse(o.body));
      return new Response(JSON.stringify({ id: 'em_1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    await post(w.c, {
      kind: 'signin',
      to: 'a@example.com',
      subject: 'Your sign-in link',
      lines: ['Hello', { link: 'Sign in', url: 'http://localhost/signin/open?t=fml_secret' }],
    });
    await post(w.c, { kind: 'weekly', to: 'a@example.com', subject: 'Your week', lines: ['Seven guesses'] });
    expect(sent).toHaveLength(2);
    expect(sent[0].text).toContain('fml_secret');
    const kept = await w.c.db.all(sql`select kind, body, html, sent_at from outbox order by kind`);
    expect(kept.find((k) => k.kind === 'signin')).toMatchObject({ body: '', html: '' });
    expect(kept.find((k) => k.kind === 'signin')!.sent_at).toBeTruthy();
    expect(kept.find((k) => k.kind === 'weekly')!.body).toContain('Seven guesses');
  });
  it('old letters and old counts go by themselves', async () => {
    const w = await make();
    const at = (days: number) => new Date(w.clock.t - days * DAY);
    for (const [i, d] of [1, 89, 91].entries())
      await w.c.db.run(
        sql`insert into outbox (id, kind, recipient, subject, html, body, created_at) values (${`m${i}`}, 'weekly', 'a@example.com', 's', 'h', 'b', ${at(d)})`,
      );
    for (const [i, d] of [1, 399, 401].entries())
      await w.c.db.run(
        sql`insert into analytics (id, at, name, props) values (${`a${i}`}, ${at(d)}, 'landing_view', '{}')`,
      );
    await tick(w.c);
    expect((await w.c.db.all(sql`select id from outbox order by id`)).map((r) => r.id)).toEqual(['m0', 'm1']);
    expect((await w.c.db.all(sql`select id from analytics order by id`)).map((r) => r.id)).toEqual([
      'a0',
      'a1',
    ]);
  });
});

describe('this computer on a public address (npm run tunnel)', () => {
  const tunnel = { FORENOD_LOCAL: '1', FORENOD_OPEN: '1', APP_URL: 'https://quiet-river.trycloudflare.com' };
  it('tells nobody but its own window how to sign in', async () => {
    const w = await make(tunnel);
    const said = vi.spyOn(console, 'log').mockImplementation(() => {});
    const a = await w.req('/auth/email', { body: { email: 'a@example.com' } });
    const window = said.mock.calls.flat().join('\n');
    said.mockRestore();
    expect(a.status).toBe(200);
    expect(a.json).toEqual({ sent: false });
    expect(a.text).not.toContain('fml_');
    const t = /signin\/open\?t=(fml_[0-9a-f]+)/.exec(window)?.[1];
    expect(t).toBeTruthy();
    expect(window).toContain('https://quiet-river.trycloudflare.com/signin/open');
    expect((await w.req('/auth/email/open', { body: { token: t } })).cookie).toBeTruthy();
  });
  it('keeps the letters and the administrator’s pages at home', async () => {
    const w = await make(tunnel);
    const said = vi.spyOn(console, 'log').mockImplementation(() => {});
    await w.req('/auth/email', { body: { email: 'a@example.com' } });
    const t = /t=(fml_[0-9a-f]+)/.exec(said.mock.calls.flat().join('\n'))![1];
    said.mockRestore();
    const cookie = (await w.req('/auth/email/open', { body: { token: t } })).cookie!;
    expect(
      (await w.req('/outbox', { cookie, headers: { host: 'quiet-river.trycloudflare.com' } })).status,
    ).toBe(404);
    expect((await w.req('/outbox', { cookie, headers: { host: 'localhost:4747' } })).status).toBe(200);
    expect((await w.req('/admin/health', { cookie, headers: { host: 'localhost:4747' } })).status).toBe(403);
  });
});

describe('a team’s rules', () => {
  it('hold for every connected tool, and for what is offered', () => {
    expect(barred(null, 'shell.test')).toBeNull();
    expect(barred({}, 'shell.test')).toBeNull();
    expect(barred({ shadowOnly: true }, 'shell.test')).toBe('shadow');
    expect(barred({ never: ['mcp.write'] }, 'mcp.github.write')).toBe('never');
    expect(barred({ never: ['mcp.write'] }, 'mcp.github.read')).toBeNull();
    expect(barred({ types: ['mcp.read'] }, 'mcp.linear.read')).toBeNull();
    expect(barred({ types: ['shell.test'] }, 'mcp.linear.read')).toBe('list');
  });
  it('what the team does not allow is not offered, and an offer already made is taken back', async () => {
    const w = await make();
    const boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const co = (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_month', seats: 3 } }))
      .json.url;
    await w.req(`/practice/checkout/${co.split('/').pop()}`, { body: {}, cookie: boss });
    let d = await w.device(boss);
    for (let day = 0; day < 8; day++) {
      for (let i = 0; i < 7; i++) await round(w, d.token, 'shell.test');
      w.clock.t += DAY;
      d = await w.device(boss);
    }
    const open = async () => (await w.req('/offers', { cookie: boss })).json.map((o: any) => o.type);
    expect(await open()).toEqual(['shell.test']);
    const fresh = await w.signIn('boss@acme.dev');
    expect(
      (await w.req('/team/policy', { method: 'PUT', body: { never: ['shell.test'] }, cookie: fresh })).status,
    ).toBeLessThan(300);
    const id = (await w.req('/offers', { cookie: fresh })).json[0].id;
    expect((await w.req(`/offers/${id}/accept`, { body: {}, cookie: fresh })).json).toMatchObject({
      error: 'policy',
    });
    await round(w, d.token, 'shell.test');
    expect(await open()).toEqual([]);
    await w.req('/team/policy', { method: 'PUT', body: {}, cookie: fresh });
    await round(w, d.token, 'shell.test');
    expect(await open()).toEqual(['shell.test']);
  });
});
