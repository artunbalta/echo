import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { decide, openBundle } from '@forenod/model';
import { newId, seal, verifyExport } from '@forenod/record';
import { classifyTool } from '@forenod/taxonomy';
import { dailyRoot, tick } from '../src/index.ts';
import { host, place } from '../../../packages/taxonomy/test/repo.ts';
import { DAY, ask, features, round, sameEvening, world, type World } from './help.ts';
const open: World[] = [];
const make = async (e: Record<string, string> = {}, start?: string) => {
  const w = await world(e, start);
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});
const situation = (command: string, now: number) => ({
  c: classifyTool({ tool: 'Bash', input: { command }, place, host })!,
  novelty: 'seen' as const,
  agent: 'claude_code',
  repo: 'rh_0123456789abcdef',
  now,
  attended: true,
  managed: false,
  paused: false,
  rehearsal: false,
});

describe('signing in', () => {
  it('a link works once, and only a fresh sign-in is fresh', async () => {
    const w = await make();
    const a = await w.req('/auth/email', { body: { email: 'Ada@Example.com' } });
    expect(a.json.url).toContain('/signin/open?t=');
    const t = new URL(a.json.url).searchParams.get('t')!;
    const b = await w.req('/auth/email/open', { body: { token: t } });
    expect(b.status).toBe(200);
    expect((await w.req('/auth/email/open', { body: { token: t } })).status).toBe(410);
    const me = await w.req('/me', { cookie: b.cookie });
    expect(me.json).toMatchObject({
      user: { email: 'ada@example.com' },
      fresh: true,
      plan: { name: 'free' },
    });
    w.clock.t += 16 * 60_000;
    expect((await w.req('/me', { cookie: b.cookie })).json.fresh).toBe(false);
    expect(
      (await w.req('/me', { method: 'DELETE', body: { sure: 'delete everything' }, cookie: b.cookie })).json
        .error,
    ).toBe('sign_in_again');
    expect((await w.req('/me')).status).toBe(401);
    await w.req('/auth/signout', { method: 'POST', cookie: b.cookie });
    expect((await w.req('/me', { cookie: b.cookie })).status).toBe(401);
  });
  it('another site cannot press our buttons', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    expect(
      (await w.req('/pause', { body: { paused: true }, cookie, headers: { origin: 'https://evil.example' } }))
        .json.error,
    ).toBe('wrong_origin');
    expect((await w.req('/pause', { body: { paused: true }, cookie })).status).toBe(200);
  });
  it('refuses to send people to other sites', async () => {
    const w = await make();
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example']) {
      const a = await w.req('/auth/email', { body: { email: 'b@example.com', next } });
      const t = new URL(a.json.url).searchParams.get('t')!;
      expect((await w.req('/auth/email/open', { body: { token: t } })).json.next).toBe('/app');
      w.clock.t += 3_700_000;
    }
  });
  it('a device is let in with a code, and its tokens turn over', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const a = (await w.req('/device/code', { body: { name: 'Mac' } })).json;
    expect(a.user_code).toMatch(/^[B-Z]{4}-[B-Z]{4}$/);
    expect((await w.req('/device/token', { body: { device_code: a.device_code } })).json.error).toBe(
      'authorization_pending',
    );
    expect((await w.req('/device/token', { body: { device_code: a.device_code } })).json.error).toBe(
      'slow_down',
    );
    await w.req('/device/answer', { body: { code: a.user_code.toLowerCase(), yes: true }, cookie });
    w.clock.t += 3000;
    const t = (await w.req('/device/token', { body: { device_code: a.device_code } })).json;
    expect(t.access_token).toMatch(/^fda_/);
    w.clock.t += 3000;
    expect((await w.req('/device/token', { body: { device_code: a.device_code } })).json.error).toBe(
      'expired_token',
    );
    expect((await w.req('/grants', { token: t.access_token })).status).toBe(200);
    w.clock.t += 3_700_000;
    expect((await w.req('/grants', { token: t.access_token })).status).toBe(401);
    const r = (await w.req('/device/refresh', { body: { refresh_token: t.refresh_token } })).json;
    expect((await w.req('/grants', { token: r.access_token })).status).toBe(200);
    expect((await w.req('/device/refresh', { body: { refresh_token: t.refresh_token } })).status).toBe(200);
    w.clock.t += 130_000;
    expect((await w.req('/device/refresh', { body: { refresh_token: t.refresh_token } })).status).toBe(401);
    expect((await w.req('/grants', { token: r.access_token })).status).toBe(401);
    const no = (await w.req('/device/code', { body: { name: 'Mac' } })).json;
    await w.req('/device/answer', { body: { code: no.user_code, yes: false }, cookie });
    expect((await w.req('/device/token', { body: { device_code: no.device_code } })).json.error).toBe(
      'access_denied',
    );
  });
});
describe('guess first, answer after', () => {
  let w: World, cookie: string, d: Awaited<ReturnType<World['device']>>;
  beforeAll(async () => {
    w = await make();
    cookie = await w.signIn('ada@example.com');
    d = await w.device(cookie);
  });
  it('locks the guess, opens it with the answer, and the record checks out', async () => {
    const a = ask('shell.install_deps', { shape: 'npm install <pkg>' });
    const p = (await w.req('/predict', { token: d.token, body: a })).json;
    expect(p).toMatchObject({ request: a.id, recommendation: 'ask', guess: 'approve' });
    expect(p.commitment).toHaveLength(64);
    const shut = (await w.req(`/decisions/${a.id}`, { cookie })).json;
    expect(shut).toMatchObject({ status: 'open', p: null, salt: null, commitment: p.commitment });
    expect((await w.req('/predict', { token: d.token, body: a })).json.seal_id).toBe(p.seal_id);
    const ev = {
      id: newId('evt'),
      type: 'agent.outcome',
      agent: 'claude_code',
      data: { request: a.id, outcome: 'rejected', rt_ms: 4000 },
    };
    expect(
      (await w.req('/events', { token: d.token, body: { events: [ev, ev] } })).json.accepted,
    ).toHaveLength(2);
    const now = (await w.req(`/decisions/${a.id}`, { cookie })).json;
    expect(now).toMatchObject({ status: 'resolved', outcome: 'rejected', guess: 'approve' });
    expect(now.salt).toHaveLength(32);
    const x = await w.req('/record/export', { cookie });
    const r = verifyExport(x.text, w.c.keys);
    expect(r).toMatchObject({
      ok: true,
      seals: { made: 1, opened: 1 },
      score: { n: 1, right: 0, baselineRight: 0 },
    });
    expect(x.text).not.toContain('ada@example.com');
    const t = x.text.replace('"rejected"', '"approved"');
    expect(verifyExport(t, w.c.keys).ok).toBe(false);
  });
  it('keeps nothing it was not asked to keep', async () => {
    const a = ask('shell.test') as any;
    a.request.features.secret = 'sk-live-123';
    a.request.prompt = 'my words';
    a.request.text = 'npm test --token=x';
    await w.req('/predict', { token: d.token, body: a });
    const x = (await w.req('/record/export', { cookie })).text;
    expect(x).not.toMatch(/sk-live|my words|--token/);
    expect(
      (
        await w.req('/predict', {
          token: d.token,
          body: {
            ...ask('shell.test'),
            request: {
              ...ask('shell.test').request,
              features: { ...features('shell.test'), repo: 'my-secret-repo' },
            },
          },
        })
      ).status,
    ).toBe(400);
    expect((await w.req('/predict', { token: d.token, body: ask('made.up') })).status).toBe(400);
  });
  it('a guess locked on the computer counts for the person and not for the public figure', async () => {
    const a = ask('shell.test');
    const payload: any = {
      seal_id: newId('seal'),
      request: a.id,
      model: 'v0.1',
      p: 0.9,
      guess: 'approve',
      recommendation: 'ask',
      baseline_rule_p: 0.92,
      created_at: new Date(w.clock.t).toISOString(),
    };
    const s = seal(payload);
    const { id, ...rest } = a;
    void id;
    await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: a.id,
            type: 'agent.request',
            agent: 'claude_code',
            data: { ask: { ...rest, id: a.id }, seal: { id: payload.seal_id, commitment: s.commitment } },
          },
        ],
      },
    });
    const bad = await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: newId('evt'),
            type: 'agent.outcome',
            data: {
              request: a.id,
              outcome: 'approved',
              seal: { id: payload.seal_id, salt: s.salt, payload: { ...payload, p: 0.99 } },
            },
          },
        ],
      },
    });
    expect(bad.json.dropped[0].why).toBe('seal_mismatch');
    const good = await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: newId('evt'),
            type: 'agent.outcome',
            data: {
              request: a.id,
              outcome: 'approved',
              seal: { id: payload.seal_id, salt: s.salt, payload },
            },
          },
        ],
      },
    });
    expect(good.json.accepted).toHaveLength(1);
    const r = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(r.ok).toBe(true);
    expect(r.seals.local).toBe(1);
    expect(r.score.n).toBe(1);
  });
  it('a pilot never shows the guess before the answer', async () => {
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: true } }, cookie });
    const p = (await w.req('/predict', { token: d.token, body: ask('shell.test') })).json;
    expect(p.p).toBeUndefined();
    expect(p.guess).toBeUndefined();
    expect(p.commitment).toHaveLength(64);
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: false } }, cookie });
  });
  it('the daily root holds the record, and the proof is in the file', async () => {
    const r = (await dailyRoot(w.c))!;
    expect(r.size).toBe(1);
    expect(await dailyRoot(w.c)).toBeNull();
    const v = verifyExport((await w.req('/record/export', { token: d.token })).text, w.c.keys);
    expect(v.ok).toBe(true);
    expect(v.roots.checked).toBe(1);
    expect((await w.req(`/transparency/roots/${r.date}`)).json.root).toBe(r.root);
  });
});
describe('earning it', () => {
  it('thirty good days later there is an offer, only the website can accept it, and one mistake takes it back', async () => {
    const w = await make();
    let cookie = await w.signIn('ada@example.com');
    let d = await w.device(cookie);
    const again = async () => {
      d = await w.device(cookie);
    };
    for (let day = 0; day < 8; day++) {
      for (let i = 0; i < 5; i++) await round(w, d.token, 'shell.test');
      for (let i = 0; i < 3; i++) await round(w, d.token, 'edit.code');
      w.clock.t = Date.parse('2027-01-04T10:00:00Z') + (day + 1) * DAY;
      cookie = await w.signIn('ada@example.com');
      await again();
      if (day === 3) expect((await w.req('/offers', { cookie })).json).toEqual([]);
    }
    const offers = (await w.req('/offers', { cookie })).json;
    expect(offers.map((o: any) => o.type)).toEqual(['shell.test']);
    const id = offers[0].id;
    expect(
      (await w.req(`/offers/${id}/accept`, { method: 'POST', body: {}, token: d.token })).json.error,
    ).toBe('web_only');
    w.clock.t += 20 * 60_000;
    expect((await w.req(`/offers/${id}/accept`, { method: 'POST', body: {}, cookie })).json.error).toBe(
      'sign_in_again',
    );
    cookie = await w.signIn('ada@example.com');
    const ok = await w.req(`/offers/${id}/accept`, { method: 'POST', body: {}, cookie });
    expect(ok.json).toMatchObject({ type: 'shell.test', level: 'act_and_tell' });
    const g = await w.req('/grants', { token: d.token });
    const b = openBundle(g.json, w.c.keys)!;
    expect(b).toMatchObject({ mode: 'active', grants: [{ type: 'shell.test', agent: 'claude_code' }] });
    expect(
      (await w.req('/grants', { token: d.token, headers: { 'if-none-match': g.headers.get('etag')! } }))
        .status,
    ).toBe(304);
    const v = decide(b, situation('npm test', w.clock.t));
    expect(v).toMatchObject({ allow: true, grants: [b.grants[0]!.id] });
    expect(decide(b, situation('npm test && rm -rf dist', w.clock.t)).allow).toBe(false);
    expect(decide(b, situation('npm test', w.clock.t + 2 * DAY)).allow).toBe(false);
    const a = ask('shell.test');
    await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: a.id,
            type: 'agent.request',
            agent: 'claude_code',
            data: { ask: a, auto: { grants: [b.grants[0]!.id], p: v.p, baseline: v.baseline } },
          },
        ],
      },
    });
    const o = (await w.req('/overview', { cookie })).json;
    expect(o.autoToday).toBe(1);
    expect(o.recent[0]).toMatchObject({ auto: true, type: 'shell.test' });
    const back = await w.req('/feedback', { body: { request: a.id, verdict: 'wrong' }, cookie });
    expect(back.json).toEqual({ type: 'shell.test', rolledBack: true });
    const after = openBundle((await w.req('/grants', { token: d.token })).json, w.c.keys)!;
    expect(after.grants).toEqual([]);
    expect(after.revoked).toEqual([b.grants[0]!.id]);
    expect((await w.req('/grants/revocations', { token: d.token })).json.revoked).toEqual([b.grants[0]!.id]);
    await again();
    for (let i = 0; i < 14; i++) await round(w, d.token, 'shell.test');
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
    await again();
    await round(w, d.token, 'shell.test');
    expect((await w.req('/offers', { cookie })).json).toHaveLength(1);
    const x = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.score.n).toBeGreaterThan(70);
    const r = (await w.req('/reports/weekly', { cookie })).json;
    expect(r.report.right).toBeGreaterThan(0);
    expect(r.weeks.length).toBeGreaterThan(0);
  }, 60_000);
  it('a sealed study hands nothing over and offers nothing until it ends', async () => {
    const w = await make();
    let cookie = await w.signIn('ada@example.com');
    let d = await w.device(cookie);
    const u = (await w.req('/me', { cookie })).json.user.id;
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${u}, 'git.commit', 'act_and_tell', 'claude_code')`,
    );
    const now = async () => openBundle((await w.req('/grants', { token: d.token })).json, w.c.keys)!;
    await round(w, d.token, 'edit.code');
    expect((await now()).mode).toBe('active');
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: true } }, cookie });
    expect(await now()).toMatchObject({ mode: 'shadow', grants: [], pilot: true });
    for (let day = 0; day < 9; day++) {
      for (let i = 0; i < 8; i++) await round(w, d.token, 'shell.test');
      w.clock.t = Date.parse('2027-01-04T10:00:00Z') + (day + 1) * DAY;
      cookie = await w.signIn('ada@example.com');
      d = await w.device(cookie);
    }
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
    expect((await w.req('/record/export', { cookie })).text).not.toContain('offer.made');
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: false } }, cookie });
    await round(w, d.token, 'shell.test');
    expect((await w.req('/offers', { cookie })).json.map((o: any) => o.type)).toEqual(['shell.test']);
    expect((await now()).grants.map((g) => g.type)).toEqual(['git.commit']);
  }, 60_000);
  it('one switch stops every automatic answer for everybody, and keeps what was handed over', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const u = (await w.req('/me', { cookie })).json.user.id;
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${u}, 'git.commit', 'act_and_tell', 'claude_code')`,
    );
    const now = async () => openBundle((await w.req('/grants', { token: d.token })).json, w.c.keys)!;
    expect((await now()).grants).toHaveLength(1);
    w.c.env.hold = true;
    expect(await now()).toMatchObject({ mode: 'shadow', grants: [] });
    expect((await w.req('/health')).json.hold).toBe(true);
    expect((await w.req('/overview', { cookie })).json.hold).toBe(true);
    w.c.env.hold = false;
    expect((await now()).grants).toHaveLength(1);
  });
  it('saying no to something handed over takes it back, and two in a week stop everything', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const u = (await w.req('/me', { cookie })).json.user.id;
    await round(w, d.token, 'shell.test');
    await round(w, d.token, 'git.commit');
    for (const t of ['shell.test', 'git.commit'])
      await w.c.db.run(
        sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${u}, ${t}, 'act_and_tell', 'claude_code')`,
      );
    await round(w, d.token, 'shell.test', 'rejected');
    let o = (await w.req('/overview', { cookie })).json;
    expect(o.rollbacks).toHaveLength(1);
    expect(o.paused).toBeNull();
    await round(w, d.token, 'git.commit', 'rejected');
    o = (await w.req('/overview', { cookie })).json;
    expect(o.paused).toMatchObject({ why: 'breaker' });
    expect((await w.req('/grants', { token: d.token })).json.mode).toBe('paused');
    await w.req('/pause', { body: { paused: false }, cookie });
    expect((await w.req('/grants', { token: d.token })).json.mode).toBe('shadow');
  });
  it('a computer claiming a grant it never had loses it', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const a = ask('shell.delete');
    await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: a.id,
            type: 'agent.request',
            agent: 'claude_code',
            data: { ask: a, auto: { grants: [newId('grt')], p: 0.99, baseline: 0.5 } },
          },
        ],
      },
    });
    const x = (await w.req('/record/export', { cookie })).text;
    expect(x).toContain('"unexpected":true');
  });
  it('the free plan seals three hundred a month for one tool, and then says so', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const u = (await w.req('/me', { cookie })).json.user.id;
    const one = await round(w, d.token, 'shell.test');
    expect(one.p.seal_id).toBeTruthy();
    expect(
      (await w.req('/predict', { token: d.token, body: ask('shell.test', { agent: 'codex' }) })).json.skipped,
    ).toBe('tools');
    await w.c.db.run(
      sql`insert into decisions (id, user_id, at, agent, type, seal_id) select 'x' || n, ${u}, ${new Date(w.clock.t)}, 'claude_code', 'shell.test', 's' || n from generate_series(1, 299) n`,
    );
    expect((await w.req('/predict', { token: d.token, body: ask('shell.test') })).json).toMatchObject({
      skipped: 'month',
      seal_id: null,
    });
    expect((await w.req('/grants', { token: d.token })).json.limits.seals_left).toBe(0);
  });
  it('a rehearsal runs the whole loop in minutes and counts for nothing', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    for (let i = 0; i < 4; i++) await round(w, d.token, 'shell.test', 'approved', { rehearsal: true });
    const o = (await w.req('/offers', { cookie })).json;
    expect(o).toHaveLength(1);
    expect(o[0].rehearsal).toBe(true);
    const c2 = await w.signIn('a@example.com');
    await w.req(`/offers/${o[0].id}/accept`, { method: 'POST', body: {}, cookie: c2 });
    const b = openBundle((await w.req('/grants', { token: d.token })).json, w.c.keys)!;
    expect(b.mode).toBe('shadow');
    expect(b.grants[0]!.rehearsal).toBe(true);
    expect(decide(b, situation('npm test', w.clock.t)).allow).toBe(false);
    expect(decide(b, { ...situation('npm test', w.clock.t), rehearsal: true }).allow).toBe(true);
    expect(decide(b, { ...situation('rm -rf dist', w.clock.t), rehearsal: true }).allow).toBe(false);
    const fifth = ask('shell.test', { rehearsal: true });
    const auto = { grants: [b.grants[0]!.id], p: 0.97, baseline: 0.9 };
    await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: newId('evt'),
            type: 'agent.request',
            agent: 'claude_code',
            session: 'sh_00ff',
            data: { ask: fifth, auto },
          },
        ],
      },
    });
    const v = (await w.req('/overview', { cookie: c2 })).json;
    expect(v.decisions).toBe(0);
    expect(v.nodded).toBe(0);
    expect(v.practice).toMatchObject({ asked: 4, of: 4, nodded: 1 });
    expect(v.practice.rows).toHaveLength(1);
    expect(v.practice.rows[0]).toMatchObject({
      type: 'shell.test',
      level: 'act_and_tell',
      auto: 1,
      hits: 4,
      base: 4,
      of: 4,
    });
  });
  it('a practice folder is over after a day, and the next one starts from nothing', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const four = async (token: string) => {
      const n: number[] = [];
      for (let i = 0; i < 4; i++) {
        await round(w, token, 'shell.test', 'approved', { rehearsal: true });
        n.push((await w.req('/offers', { cookie: c })).json.length);
      }
      return n;
    };
    let c = cookie;
    expect(await four(d.token)).toEqual([0, 0, 0, 1]);
    const o = (await w.req('/offers', { cookie })).json[0];
    await w.req(`/offers/${o.id}/accept`, { method: 'POST', body: {}, cookie });
    w.clock.t += 25 * 3_600_000;
    await tick(w.c);
    c = await w.signIn('a@example.com');
    expect((await w.req('/overview', { cookie: c })).json.practice).toBeNull();
    const again = await w.device(c);
    expect(openBundle((await w.req('/grants', { token: again.token })).json, w.c.keys)!.grants).toEqual([]);
    expect(await four(again.token)).toEqual([0, 0, 0, 1]);
  });
});
describe('the game', () => {
  sameEvening();
  it('seals every guess, plays to the end, and comes along into an account', async () => {
    const w = await make();
    const s = await w.req('/game/sessions', { body: { kind: 'onboarding' } });
    const cookie = s.cookie!;
    expect(s.json.next.sealed.short).toHaveLength(8);
    expect(JSON.stringify(s.json)).not.toMatch(/evidence|expected|salt|guess/);
    let n = s.json.next;
    let r: any;
    let k = 0;
    const seen: string[] = [];
    while (n) {
      seen.push(n.id);
      const at = k++;
      r = await w.req('/game/choices', {
        cookie,
        body: {
          session: s.json.session,
          option: n.options[at % n.options.length].id,
          rt_ms: 5000,
          seal: n.sealed.id,
        },
      });
      expect(r.status, r.text).toBe(200);
      expect(r.json.seal.commitment).toBe(n.sealed.commitment);
      n = r.json.next;
      w.clock.t += 9000;
    }
    expect(k).toBeGreaterThanOrEqual(12);
    expect(k).toBeLessThanOrEqual(16);
    expect(new Set(seen).size).toBe(k);
    expect(r.json.done).toMatchObject({ of: k, kind: 'onboarding' });
    expect(r.json.done.portrait.lines.length).toBeGreaterThan(0);
    expect(r.json.done.ways[1]).toBeGreaterThan(4);
    expect(r.json.done.trail.by.length).toBe(k);
    expect(r.json.done.trail.sides.length).toBeGreaterThan(1);
    expect(r.json.done.self).toHaveLength(3);
    expect(
      (await w.req('/game/choices', { cookie, body: { session: s.json.session, option: 'a', seal: 'x' } }))
        .status,
    ).toBe(409);
    await w.req('/game/self', { cookie, body: { q1: 'tell', q2: 2, q3: 4 } });
    const sh = (await w.req('/game/share', { cookie, body: { session: s.json.session } })).json;
    const pub = (await w.req(`/shares/${sh.id}`)).json;
    expect(pub).toEqual({ kind: 'game', called: r.json.done.called, of: k, lang: 'en' });
    const mine = await w.signIn('ada@example.com', cookie);
    const o = (await w.req('/overview', { cookie: mine })).json;
    expect(o.gameChoices).toBe(k);
    const x = verifyExport((await w.req('/record/export', { cookie: mine })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.score.game).toEqual({ n: k, right: r.json.done.called });
    // the same person plays as a guest on a phone, then signs in to the account that already exists
    const g = await w.req('/game/sessions', { body: {} });
    const p = g.json.next;
    await w.req('/game/choices', {
      cookie: g.cookie,
      body: { session: g.json.session, option: p.options[0].id, rt_ms: 4000, seal: p.sealed.id },
    });
    const both = await w.signIn('ada@example.com', g.cookie);
    expect((await w.req('/overview', { cookie: both })).json.gameChoices).toBe(k + 1);
    const y = verifyExport((await w.req('/record/export', { cookie: both })).text, w.c.keys);
    expect(y.ok).toBe(true);
    expect(y.score.game.n).toBe(k + 1);
    expect((await w.c.db.all(sql`select id from users where anonymous`)).length).toBe(0);
    const du = (await w.req('/duels', { cookie: both, body: {} })).json;
    const q = (await w.req(`/duels/${du.id}`)).json;
    expect(q.done).toBe(false);
    expect(JSON.stringify(q)).not.toMatch(/chose|forenod"/);
    const a = (
      await w.req(`/duels/${du.id}`, {
        body: { name: 'Sam', answers: q.scenes.map((z: any) => z.options[0].id) },
      })
    ).json;
    expect(a.score.of).toBe(6);
    expect(
      (
        await w.req(`/duels/${du.id}`, {
          body: { name: 'x', answers: q.scenes.map((z: any) => z.options[0].id) },
        })
      ).status,
    ).toBe(409);
  }, 30_000);
  it('the daily ferry asks about what ran without asking', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    await w.req('/events', {
      token: d.token,
      body: {
        events: [
          {
            id: newId('evt'),
            type: 'agent.ran',
            agent: 'claude_code',
            data: {
              action_type: 'shell.install_deps',
              shape: 'npm install <pkg>',
              features: features('shell.install_deps', { novelty: 'first_in_repo' }),
            },
          },
          {
            id: newId('evt'),
            type: 'agent.context',
            agent: 'claude_code',
            data: { day: '2027-01-04', counts: { 'edit.code': 41, 'shell.install_deps': 3 }, mode: 'auto' },
          },
        ],
      },
    });
    const s = (await w.req('/game/sessions', { body: { kind: 'daily' }, cookie })).json;
    let n = s.next;
    const kinds: string[] = [];
    let last: any;
    while (n) {
      kinds.push(n.kind);
      last = (
        await w.req('/game/choices', {
          cookie,
          body: { session: s.session, option: n.options[0].id, rt_ms: 3000, seal: n.sealed.id },
        })
      ).json;
      if (n.kind === 'ran') {
        expect(n.text).toContain('install a new package');
        expect(n.text).not.toContain('<pkg>');
      }
      n = last.next;
    }
    expect(kinds).toEqual(['scene', 'ran', 'scene']);
    expect(last.done).toMatchObject({ of: 3, kind: 'daily', streak: 1 });
    expect((await w.req('/overview', { cookie })).json.ran.map((r: any) => [r.type, r.n])).toEqual([
      ['edit.code', 41],
      ['shell.install_deps', 3],
    ]);
  });
});
describe('the questions it never asked', () => {
  sameEvening();
  const ran = (action_type: string, shape: string, f: Record<string, string> = {}) => ({
    id: newId('evt'),
    type: 'agent.ran',
    agent: 'claude_code',
    data: { action_type, shape, features: features(action_type, { novelty: 'first_in_repo', ...f }) },
  });
  it('are asked afterwards: one of each kind, the hardest to undo first, each guessed before it is answered', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const start = async () => (await w.req('/game/sessions', { body: { kind: 'back' }, cookie })).json;
    const send = (events: unknown[]) => w.req('/events', { token: d.token, body: { events } });
    expect((await start()).error).toBe('nothing_unasked');
    expect(await w.c.db.all(sql`select id from game_sessions where kind = 'back'`)).toEqual([]);
    await send([
      ran('git.commit', 'git commit -m ‹text›', { reversibility: 'easy' }),
      ran('shell.delete', 'rm -rf ‹path›', { reversibility: 'irreversible' }),
      ran('git.commit', 'git commit --amend', { reversibility: 'easy' }),
      ran('shell.test', 'npm test', { reversibility: 'easy' }),
      ran('read.web', 'curl ‹url›', { reversibility: 'trivial' }),
      ran('edit.code', 'Edit ‹file›', { reversibility: 'easy' }),
    ]);
    const guard = { always: ['shell.test'], predicted: false, budget: 3 };
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { guard } }, cookie });
    expect((await w.req('/overview', { cookie })).json.unasked).toBe(3);

    const s = await start();
    expect(s.next).toMatchObject({
      kind: 'ran',
      i: 0,
      of: 3,
      title: 'May I delete some files?',
      code: 'rm -rf ‹path›',
    });
    expect(s.next.text).toMatch(/^It never asked you this\. Today it just went ahead\./);
    expect(JSON.stringify(s)).not.toMatch(/"guess"|"p":/);
    const tr = (await w.req('/game/next?kind=back', { cookie: `${cookie}; lang=tr` })).json;
    expect(tr.next).toMatchObject({ title: 'Bazı dosyaları sileyim mi?', of: 3, sealed: s.next.sealed });

    const said: Record<string, string> = { 'shell.delete': 'ask', 'git.commit': 'yes', 'edit.code': 'no' };
    const titles: Record<string, string> = {
      'May I delete some files?': 'shell.delete',
      'May I commit the work?': 'git.commit',
      'May I change some code?': 'edit.code',
    };
    let n = s.next,
      last: any;
    const told: string[] = [],
      sure: Record<string, number> = {};
    while (n) {
      last = (
        await w.req('/game/choices', {
          cookie,
          body: { session: s.session, option: said[titles[n.title]!], rt_ms: 2000, seal: n.sealed.id },
        })
      ).json;
      told.push(last.result);
      sure[titles[n.title]!] = last.seal.payload.options.yes;
      n = last.next;
    }
    // it guesses by the kind of work, and not the same thing every time
    expect(sure['shell.delete']).toBeLessThan(sure['edit.code']!);
    expect(sure['shell.delete']).toBeLessThan(sure['git.commit']!);
    expect(told).toHaveLength(3);
    expect(told[0]).toBe('Then it should have knocked.');
    expect(last.done).toMatchObject({ kind: 'back', of: 3, self: null });
    expect(last.done.back).toMatchObject({ fine: ['git.commit'], guard });
    expect(last.done.back.first).toEqual(expect.arrayContaining(['shell.delete', 'edit.code']));

    // once each, and then that kind is left alone for two weeks
    expect((await start()).error).toBe('nothing_unasked');
    await send([ran('shell.delete', 'rm ‹path›', { reversibility: 'irreversible' })]);
    expect((await start()).error).toBe('nothing_unasked');
    w.clock.t += 15 * DAY;
    const later = await w.signIn('a@example.com');
    const o = (await w.req('/overview', { cookie: later })).json;
    expect(o).toMatchObject({ unasked: 1, decisions: 0 });
    expect((await w.req('/offers', { cookie: later })).json).toEqual([]);
    const x = verifyExport((await w.req('/record/export', { cookie: later })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.score.n).toBe(0); // an answer given afterwards is never a decision
  });
  it('are left alone in a sealed study', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    await w.req('/events', { token: d.token, body: { events: [ran('shell.delete', 'rm ‹path›')] } });
    expect((await w.req('/overview', { cookie })).json.unasked).toBe(1);
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: true } }, cookie });
    expect((await w.req('/overview', { cookie })).json.unasked).toBe(0);
    expect((await w.req('/game/sessions', { body: { kind: 'back' }, cookie })).json.error).toBe(
      'nothing_unasked',
    );
  });
  it('come once a week by letter to somebody whose agent asks nothing, and only in a week when it worked', async () => {
    const w = await make({}, '2027-01-05T09:00:00Z');
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const did = (day: string, counts: Record<string, number>) => ({
      id: newId('evt'),
      type: 'agent.context',
      agent: 'claude_code',
      data: { day, counts, mode: 'auto' },
    });
    const sent = await w.req('/events', {
      token: d.token,
      body: {
        events: [
          ran('shell.delete', 'rm ‹path›', { reversibility: 'irreversible' }),
          ran('git.commit', 'git commit -m ‹text›'),
          did('2027-01-05', { 'shell.delete': 2, 'git.commit': 9, 'edit.code': 1230 }),
        ],
      },
    });
    expect(sent.status).toBe(200);
    const letters = () =>
      w.c.db.all<any>(sql`select subject, body from outbox where kind = 'weekly' order by created_at`);
    w.clock.t = Date.parse('2027-01-11T09:30:00Z');
    await tick(w.c);
    await tick(w.c);
    const [m, ...more] = await letters();
    expect(more).toEqual([]);
    expect(m.subject).toBe('Your agent did 1,241 things without asking');
    expect(m.body).toMatch(/Without asking you[\s\S]*Edit code: 1,230 times[\s\S]*\/play\?back=1/);
    w.clock.t = Date.parse('2027-01-18T09:30:00Z');
    await tick(w.c);
    expect(await letters()).toHaveLength(1);
  });
});
describe('paying', () => {
  it('buys Pro through the practice Stripe, survives a failed card for a week, and keeps one thing on afterwards', async () => {
    const w = await make();
    let cookie = await w.signIn('a@example.com');
    const u = (await w.req('/me', { cookie })).json.user.id;
    for (const t of ['shell.test', 'git.commit', 'edit.docs'])
      await w.c.db.run(
        sql`insert into grants (id, user_id, type, level, agent, created_at) values (${newId('grt')}, ${u}, ${t}, 'act_and_tell', 'claude_code', ${new Date(w.clock.t)})`,
      );
    const c = await w.req('/billing/checkout', { cookie, body: { price: 'pro_year' } });
    expect(c.json.url, c.text).toContain('/practice/checkout/cs_test_');
    const id = c.json.url.split('/').pop();
    const p = await w.req(`/practice/checkout/${id}`, { method: 'POST', body: {}, cookie });
    expect(p.json.url, p.text).toContain('/app/billing?done=1');
    let e = (await w.req('/entitlements', { cookie })).json;
    expect(e).toMatchObject({ name: 'pro', cycle: 'year', limits: { grants: null } });
    expect((await w.req('/billing/checkout', { cookie, body: { price: 'pro_month' } })).json.error).toBe(
      'already',
    );
    const po = (await w.req('/billing/portal', { method: 'POST', body: {}, cookie })).json.url;
    const cus = po.split('/').pop();
    await w.req(`/practice/portal/${cus}`, { cookie, body: { act: 'fail' } });
    e = (await w.req('/entitlements', { cookie })).json;
    expect(e.name).toBe('pro');
    expect(e.grace).toBeTruthy();
    w.clock.t += 8 * DAY;
    cookie = await w.signIn('a@example.com');
    expect((await w.req('/entitlements', { cookie })).json.name).toBe('free');
    await tick(w.c);
    const g = await w.c.db.all(sql`select status from grants where user_id = ${u} order by created_at, id`);
    expect(g.filter((x) => x.status === 'active')).toHaveLength(1);
    expect(g.filter((x) => x.status === 'paused')).toHaveLength(2);
    await w.req(`/practice/portal/${cus}`, { cookie, body: { act: 'recover' } });
    expect((await w.req('/entitlements', { cookie })).json.name).toBe('pro');
    expect(await w.c.db.all(sql`select 1 from grants where status = 'active'`)).toHaveLength(3);
    await w.req(`/practice/portal/${cus}`, { cookie, body: { act: 'end' } });
    expect((await w.req('/entitlements', { cookie })).json.name).toBe('free');
  });
  it('believes only Stripe about payments', async () => {
    const w = await make();
    const body = JSON.stringify({
      id: 'evt_x',
      type: 'checkout.session.completed',
      data: {
        object: { client_reference_id: 'usr_x', metadata: { price: 'pro_year' }, payment_status: 'paid' },
      },
    });
    expect(
      (await w.req('/webhooks/stripe', { body, headers: { 'stripe-signature': 't=1,v1=00' } })).json.error,
    ).toBe('bad_signature');
    expect(await w.c.db.all(sql`select * from plans`)).toEqual([]);
  });
  it('the second offer starts the trial, once', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const u = (await w.req('/me', { cookie })).json.user.id;
    const { startTrial } = await import('../src/index.ts');
    expect(await startTrial(w.c.db, w.c, u)).toBe(true);
    expect((await w.req('/entitlements', { cookie })).json).toMatchObject({
      name: 'free',
      trial: { ends: new Date(w.clock.t + 14 * DAY).toISOString() },
      limits: { quiet: true },
    });
    expect(await startTrial(w.c.db, w.c, u)).toBe(false);
    w.clock.t += 15 * DAY;
    expect((await w.req('/entitlements', { cookie: await w.signIn('a@example.com') })).json).toMatchObject({
      trial: null,
      limits: { grants: 1 },
    });
  });
});
describe('teams and leaving', () => {
  it('an admin sees the team, never a member', async () => {
    const w = await make();
    let boss = await w.signIn('boss@acme.dev');
    await w.req('/team', { cookie: boss, body: { name: 'Acme' } });
    const co = (await w.req('/billing/checkout', { cookie: boss, body: { price: 'team_10' } })).json.url;
    await w.req(`/practice/checkout/${co.split('/').pop()}`, { method: 'POST', body: {}, cookie: boss });
    expect((await w.req('/entitlements', { cookie: boss })).json).toMatchObject({ name: 'team', size: 10 });
    const inv = (await w.req('/team/invites', { cookie: boss, body: { emails: ['dev@acme.dev'] } })).json;
    const dev = await w.signIn('dev@acme.dev');
    expect(
      (
        await w.req('/team/join', {
          cookie: dev,
          body: { token: new URL(inv.links[0]).searchParams.get('t') },
        })
      ).json.name,
    ).toBe('Acme');
    expect((await w.req('/entitlements', { cookie: dev })).json.name).toBe('team');
    const d = await w.device(dev);
    await round(w, d.token, 'shell.test', 'rejected');
    boss = await w.signIn('boss@acme.dev');
    const t = (await w.req('/team', { cookie: boss })).json;
    expect(t.members).toHaveLength(2);
    expect(t.stats).toEqual({ active: 1, hidden: true });
    expect(JSON.stringify(t)).not.toContain('rejected');
    expect((await w.req('/team', { cookie: dev })).json.grants).toEqual([]);
    await w.req('/team/policy', { method: 'PUT', body: { shadowOnly: true }, cookie: boss });
    const u = (await w.req('/me', { cookie: dev })).json.user.id;
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${newId('grt')}, ${u}, 'shell.test', 'act_and_tell', 'claude_code')`,
    );
    expect((await w.req('/grants', { token: d.token })).json.grants).toEqual([]);
    expect((await w.req('/team/policy', { method: 'PUT', body: {}, cookie: dev })).status).toBe(403);
    const see = () => w.req(`/team/members/${u}/decisions`, { cookie: boss });
    expect((await see()).json.error).toBe('not_shared');
    await w.req('/team/shares', { cookie: dev, body: { on: true } });
    const shared = (await see()).json;
    expect(shared.decisions).toHaveLength(1);
    expect(shared.decisions[0]).toMatchObject({ type: 'shell.test', outcome: 'rejected' });
    expect(Object.keys(shared.decisions[0]).sort()).toEqual([
      'agent',
      'at',
      'auto',
      'guess',
      'outcome',
      'right',
      'status',
      'type',
    ]); // a kind and how it went, never the command
    await see();
    expect((await w.req('/team', { cookie: dev })).json.looked).toHaveLength(1);
    const id = (await w.req('/me', { cookie: boss })).json.user.id;
    expect((await w.req(`/team/members/${id}/decisions`, { cookie: dev })).json.error).toBe('admin_only');
    await w.req('/me/settings', { method: 'PATCH', cookie: dev, body: { settings: { pilot: true } } });
    expect((await see()).json.decisions[0]).toMatchObject({ guess: null, right: null });
    await w.req('/team/shares', { cookie: dev, body: { on: false } });
    expect((await see()).json.error).toBe('not_shared');
    const other = await w.signIn('someone@else.dev');
    expect((await w.req(`/team/members/${u}/decisions`, { cookie: other })).json.error).toBe('no_team');
  });
  it('leaving takes everything along except the published roots', async () => {
    const w = await make();
    const cookie = await w.signIn('gone@example.com');
    const d = await w.device(cookie);
    await round(w, d.token, 'shell.test');
    await dailyRoot(w.c);
    const c2 = await w.signIn('gone@example.com');
    expect(
      (await w.req('/me', { method: 'DELETE', body: { sure: 'delete everything' }, cookie: c2 })).status,
    ).toBe(200);
    for (const t of [
      'users',
      'events',
      'decisions',
      'seals',
      'devices',
      'heads',
      'outbox',
      'root_leaves',
      'web_sessions',
      'login_tokens',
    ])
      expect(
        (await w.c.db.all({ ...sql`select 1 from users`, text: `select 1 from ${t}` } as any)).length,
        t,
      ).toBe(0);
    expect((await w.c.db.all(sql`select 1 from roots`)).length).toBe(1);
    expect((await w.req('/grants', { token: d.token })).status).toBe(401);
  });
  it('the clock writes the weekly letter once', async () => {
    const w = await make({}, '2027-01-04T09:00:00Z');
    let cookie = await w.signIn('a@example.com');
    let d = await w.device(cookie);
    for (let i = 0; i < 6; i++) {
      await round(w, d.token, i % 2 ? 'shell.test' : 'edit.code');
    }
    w.clock.t = Date.parse('2027-01-11T09:30:00Z');
    await tick(w.c);
    await tick(w.c);
    const m = await w.c.db.all(sql`select subject from outbox where kind = 'weekly'`);
    expect(m.map((x) => x.subject)).toEqual(['I called 6 of your 6 decisions']);
    void cookie;
    void d;
  });
});
