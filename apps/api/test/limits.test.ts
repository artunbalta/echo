import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { openBundle } from '@forenod/model';
import { newId, seal, verifyExport } from '@forenod/record';
import { dailyRoot, publishRoots, tick } from '../src/index.ts';
import { DAY, ask, features, round, world, type World } from './help.ts';

const open: World[] = [];
const make = async (e: Record<string, string> = {}, start?: string): Promise<World> => {
  const w = await world(e, start);
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});

type Device = Awaited<ReturnType<World['device']>>;
const person = async (
  w: World,
  email = 'a@example.com',
): Promise<{ cookie: string; d: Device; id: string }> => {
  const cookie = await w.signIn(email);
  const d = await w.device(cookie);
  return { cookie, d, id: (await w.req('/me', { cookie })).json.user.id };
};
const give = (w: World, user: string, type: string, agent = 'claude_code'): Promise<unknown> =>
  w.c.db.run(
    sql`insert into grants (id, user_id, type, level, agent, created_at) values (${newId('grt')}, ${user}, ${type}, 'act_and_tell', ${agent}, ${new Date(w.clock.t)})`,
  );
const pro = (w: World, user: string): Promise<unknown> =>
  w.c.db.run(
    sql`insert into plans (owner, plan, status) values (${user}, 'pro', 'active') on conflict (owner) do update set plan = 'pro', status = 'active'`,
  );
const bundle = async (w: World, d: Device) =>
  openBundle((await w.req('/grants', { token: d.token })).json, w.c.keys)!;
const send = (w: World, d: Device, ...events: object[]) =>
  w.req('/events', { token: d.token, body: { events } });
const payloadFor = (w: World, request: string, more: object = {}): any => ({
  seal_id: newId('seal'),
  request,
  model: 'v0.1',
  p: 0.95,
  guess: 'approve',
  recommendation: 'act_and_tell',
  baseline_rule_p: 0.9,
  why: 'own 41/43; people 0.94',
  created_at: new Date(w.clock.t).toISOString(),
  ...more,
});
/** Approvals spread over days, with a seal on each, so that the person is past the first week. */
const weeks = async (
  w: World,
  user: string,
  type: string,
  n: number,
  o: { agent?: string; days?: number; from?: number; repo?: string; note?: string } = {},
): Promise<void> => {
  const days = o.days ?? 8;
  for (let i = 0; i < n; i++) {
    const at = new Date((o.from ?? w.clock.t) - DAY * (days - (i * days) / n));
    const id = newId('evt');
    const repo = o.repo ?? 'rh_0123456789abcdef';
    await w.c.db.run(
      sql`insert into decisions (id, user_id, at, agent, type, types, features, repo, note, status, seal_id, sealed_by, p, baseline, guess, outcome, y, resolved_at) values (${id}, ${user}, ${at}, ${o.agent ?? 'claude_code'}, ${type}, ${JSON.stringify([type])}::jsonb, ${JSON.stringify(features(type, { repo }))}::jsonb, ${repo}, ${o.note ?? null}, 'resolved', ${`s${id}`}, 'server', 0.95, 0.9, 'approve', 'approved', 1, ${at})`,
    );
  }
};

describe('the month of the free plan', () => {
  it('a computer that knows the month is full sends the question without a guess, and it is counted as skipped', async () => {
    const w = await make();
    const { cookie, d } = await person(w);
    const a = ask('shell.test');
    const r = await send(w, d, {
      id: a.id,
      type: 'agent.request',
      agent: 'claude_code',
      data: { ask: a, skipped: 'month' },
    });
    expect(r.json.accepted).toEqual([a.id]);
    const x = (await w.req('/record/export', { cookie })).text;
    expect(x).toContain('"prediction.skipped"');
    expect(x).not.toContain('"prediction.sealed"');
    expect(verifyExport(x, w.c.keys).ok).toBe(true);
  });
  it('a guess locked on the computer does not go past the month, nor past the one tool', async () => {
    const w = await make();
    const { d, id } = await person(w);
    const local = async (agent: string) => {
      const a = ask('shell.test', { agent });
      const p = payloadFor(w, a.id, { recommendation: 'ask' });
      const s = seal(p);
      await send(w, d, {
        id: a.id,
        type: 'agent.request',
        agent,
        data: { ask: a, seal: { id: p.seal_id, commitment: s.commitment } },
      });
      return (await w.c.db.one(sql`select seal_id from decisions where id = ${a.id}`))!.seal_id as
        string | null;
    };
    expect(await local('claude_code')).toMatch(/^seal_/);
    expect(await local('codex')).toBeNull(); // the free plan is for one tool
    await w.c.db.run(
      sql`insert into decisions (id, user_id, at, agent, type, seal_id) select 'x' || n, ${id}, ${new Date(w.clock.t)}, 'claude_code', 'shell.test', 's' || n from generate_series(1, 299) n`,
    );
    expect(await local('claude_code')).toBeNull();
  });
  it('what Forenod answers by itself never uses up the month', async () => {
    const w = await make();
    const { d, id } = await person(w);
    await w.c.db.run(
      sql`insert into decisions (id, user_id, at, agent, type, seal_id, auto) select 'x' || n, ${id}, ${new Date(w.clock.t)}, 'claude_code', 'shell.test', 's' || n, true from generate_series(1, 400) n`,
    );
    expect((await bundle(w, d)).limits.seals_left).toBe(300);
    expect((await round(w, d.token, 'shell.test')).p.seal_id).toBeTruthy();
  });
});

describe('an answer given by a grant', () => {
  it('is locked and opened on the computer, stands in the chain in that order, and is never scored', async () => {
    const w = await make();
    const { cookie, d, id } = await person(w);
    await give(w, id, 'shell.test');
    const b = await bundle(w, d);
    const a = ask('shell.test');
    const p = payloadFor(w, a.id);
    const s = seal(p);
    const auto = { grants: [b.grants[0]!.id], p: p.p, baseline: p.baseline_rule_p };
    const env = { id: p.seal_id, commitment: s.commitment };
    const bad = await send(w, d, {
      id: a.id,
      type: 'agent.request',
      agent: 'claude_code',
      data: { ask: a, seal: env, open: { salt: s.salt, payload: { ...p, p: 0.5 } }, auto },
    });
    expect(bad.json.dropped[0].why).toBe('seal_mismatch');
    const good = await send(w, d, {
      id: a.id,
      type: 'agent.request',
      agent: 'claude_code',
      data: { ask: a, seal: env, open: { salt: s.salt, payload: p }, auto },
    });
    expect(good.json.accepted).toEqual([a.id]);
    const x = (await w.req('/record/export', { cookie })).text;
    const kinds = x
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .filter((l) => l.kind === 'event' || l.type)
      .map((l) => l.type)
      .filter((k: string) => /^(agent\.request|prediction|auto)/.test(k));
    expect(kinds).toEqual(['agent.request', 'prediction.sealed', 'auto.allowed', 'prediction.revealed']);
    const v = verifyExport(x, w.c.keys);
    expect(v).toMatchObject({ ok: true, seals: { made: 1, opened: 1 } });
    expect(v.score.n).toBe(0);
  });
  it('the sealed reason of a guess comes out with it', async () => {
    const w = await make();
    const { cookie, d } = await person(w);
    for (let i = 0; i < 3; i++) await round(w, d.token, 'shell.test');
    const x = (await w.req('/record/export', { cookie })).text;
    const whys = x
      .split('\n')
      .filter((l) => l.includes('"prediction.revealed"'))
      .map((l) => JSON.parse(l).data.payload.why);
    expect(whys).toHaveLength(3);
    expect(whys[2]).toBe('own 2/2; people 0.94');
  });
});

describe('stopped by itself', () => {
  it('two things wrong in a week can only be started again on the website', async () => {
    const w = await make();
    const { cookie, d, id } = await person(w);
    for (const t of ['shell.test', 'git.commit']) {
      await round(w, d.token, t);
      await give(w, id, t);
      await round(w, d.token, t, 'rejected');
    }
    expect(await bundle(w, d)).toMatchObject({ mode: 'paused', pause_why: 'breaker' });
    const no = await w.req('/pause', { body: { paused: false }, token: d.token });
    expect(no).toMatchObject({ status: 403, json: { error: 'breaker' } });
    const ev = await send(w, d, { id: newId('evt'), type: 'mode.changed', data: { paused: false } });
    expect(ev.json.dropped[0].why).toBe('breaker');
    await w.req('/pause', { body: { paused: true, minutes: 10 }, token: d.token }); // a pause from the computer does not turn it into one that runs out
    expect(await bundle(w, d)).toMatchObject({ mode: 'paused', pause_why: 'breaker', paused_until: null });
    expect((await w.req('/pause', { body: { paused: false }, cookie })).status).toBe(200);
    expect((await bundle(w, d)).mode).not.toBe('paused');
  });
});

describe('offers', () => {
  it('turning a sealed study on takes back what was on the table', async () => {
    const w = await make();
    const { cookie, d, id } = await person(w);
    await weeks(w, id, 'shell.test', 34);
    await weeks(w, id, 'edit.code', 20);
    await round(w, d.token, 'shell.test');
    expect((await w.req('/offers', { cookie })).json.map((o: any) => o.type)).toContain('shell.test');
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: true } }, cookie });
    expect((await w.req('/offers', { cookie })).json).toEqual([]);
  });
  it('can be accepted for some projects and for a while, and then ends by itself', async () => {
    const w = await make();
    const { cookie, d, id } = await person(w);
    await weeks(w, id, 'shell.test', 34, { note: '{"repo":"shop"}' });
    await weeks(w, id, 'shell.test', 6, { repo: 'rh_00000000000000aa' });
    await weeks(w, id, 'edit.code', 20);
    await round(w, d.token, 'shell.test');
    const o = (await w.req('/offers', { cookie })).json.find((x: any) => x.type === 'shell.test');
    expect(o.repos.map((r: any) => [r.id, r.name])).toEqual([
      ['rh_0123456789abcdef', 'shop'],
      ['rh_00000000000000aa', null],
    ]);
    const c2 = await w.signIn('a@example.com');
    expect(
      (await w.req(`/offers/${o.id}/accept`, { cookie: c2, body: { repos: ['rh_ffffffffffffffff'] } })).json
        .error,
    ).toBe('unknown_repo');
    expect((await w.req(`/offers/${o.id}/accept`, { cookie: c2, body: { days: 0 } })).status).toBe(400);
    expect(
      (
        await w.req(`/offers/${o.id}/accept`, {
          cookie: c2,
          body: { repos: ['rh_0123456789abcdef'], days: 7 },
        })
      ).status,
    ).toBe(200);
    const g = (await bundle(w, d)).grants[0]!;
    expect(g.scope).toEqual(['rh_0123456789abcdef']);
    expect(Date.parse(g.expires_at!) - w.clock.t).toBe(7 * DAY);
    w.clock.t += 7 * DAY + 1000;
    const clocks = await Promise.all([tick(w.c), tick(w.c)]); // two at once, as two servers would
    expect(clocks.some((x) => x.did.includes('ended'))).toBe(true);
    const c3 = await w.signIn('a@example.com');
    const d3 = await w.device(c3);
    expect((await bundle(w, d3)).grants).toEqual([]);
    expect((await w.req('/record/export', { cookie: c3 })).text.split('"why":"expired"')).toHaveLength(2); // ended once
    expect((await w.req('/overview', { cookie: c3 })).json.rollbacks).toEqual([]); // running out is no mistake
  });
  it('what is handed over in one tool is offered in the next after ten decisions there', async () => {
    const w = await make();
    const { cookie, d, id } = await person(w);
    await pro(w, id);
    await weeks(w, id, 'shell.test', 40);
    await weeks(w, id, 'edit.code', 20);
    for (let i = 0; i < 12; i++) await round(w, d.token, 'shell.test', 'approved', { agent: 'codex' });
    const first = (await w.req('/offers', { cookie })).json;
    expect(first.filter((o: any) => o.agent === 'codex')).toEqual([]); // nothing is handed over anywhere yet, so the new tool waits like the first did
    await give(w, id, 'shell.test');
    await round(w, d.token, 'shell.test', 'approved', { agent: 'codex' });
    const then = (await w.req('/offers', { cookie })).json.filter((o: any) => o.agent === 'codex');
    expect(then).toHaveLength(1);
    expect(then[0]).toMatchObject({ type: 'shell.test', evidence: { n: 13, yes: 13, from: 'claude_code' } });
  });
});

describe('what a computer reports', () => {
  it('is told the time, and what it says about its tools is kept', async () => {
    const w = await make();
    const { d } = await person(w);
    const r = await w.req('/device/me', {
      token: d.token,
      body: {
        version: '0.1.0',
        agents: [{ id: 'codex', version: '0.179.0', mode: null, trusted: { trusted: 2, of: 6 } }],
      },
    });
    expect(new Date(r.json.now).getTime()).toBe(w.clock.t);
    expect((await w.c.db.one(sql`select agents from devices where id = ${d.id}`))!.agents[0]).toMatchObject({
      id: 'codex',
      trusted: { trusted: 2, of: 6 },
    });
  });
  it('what auto mode refused by itself is written down and counts for nothing', async () => {
    const w = await make();
    const { cookie, d } = await person(w);
    const ev = {
      id: newId('evt'),
      type: 'agent.context',
      agent: 'claude_code',
      data: { day: '2027-01-04', counts: { 'edit.code': 12 }, refused: { 'shell.delete': 2 }, mode: 'auto' },
    };
    expect((await send(w, d, ev, ev)).json.accepted).toHaveLength(2);
    const x = (await w.req('/record/export', { cookie })).text;
    expect(x.match(/"refused":\{"shell\.delete":2\}/g)).toHaveLength(1);
    expect(verifyExport(x, w.c.keys)).toMatchObject({ ok: true, score: { n: 0 } });
  });
});

describe('the daily root', () => {
  const env = { TRANSPARENCY_REPO: 'forenod/transparency', TRANSPARENCY_TOKEN: 'ghp_test' };
  it('is tried again until it is out, and a day that was published differently is never called published', async () => {
    const w = await make(env);
    const { d } = await person(w);
    await round(w, d.token, 'shell.test');
    const r = (await dailyRoot(w.c))!;
    const calls: string[] = [];
    let answer: (method: string, body?: string) => Response = () => new Response('{}', { status: 503 });
    w.c.fetch = (async (_u: string, o: RequestInit = {}) => {
      calls.push(o.method ?? 'GET');
      return answer(o.method ?? 'GET', o.body as string);
    }) as typeof fetch;
    const out = async () =>
      (await w.c.db.one(sql`select published_at from roots where date = ${r.date}`))!.published_at;
    expect(await publishRoots(w.c)).toBe(0);
    expect(await publishRoots(w.c)).toBe(0); // not before a quarter of an hour
    expect(calls).toEqual(['PUT']);
    expect(await out()).toBeNull();
    w.clock.t += 16 * 60_000;
    answer = (m) =>
      m === 'PUT'
        ? new Response('{}', { status: 422 })
        : Response.json({
            content: Buffer.from(JSON.stringify({ root: 'something else' })).toString('base64'),
          });
    expect(await publishRoots(w.c)).toBe(0);
    expect(await out()).toBeNull();
    w.clock.t += 16 * 60_000;
    let sent = '';
    answer = (_m, b) => {
      sent = Buffer.from(JSON.parse(b!).content, 'base64').toString('utf8');
      return Response.json({}, { status: 201 });
    };
    expect(await publishRoots(w.c)).toBe(1);
    expect(JSON.parse(sent)).toMatchObject({ date: r.date, root: r.root, size: 1 });
    expect(await out()).not.toBeNull();
    expect(await publishRoots(w.c)).toBe(0);
    expect((await w.req('/transparency/roots')).json.roots[0]).toMatchObject({
      date: r.date,
      published: true,
    });
  });
  it('on one computer it is a file beside the data', async () => {
    const w = await make();
    const { d } = await person(w);
    await round(w, d.token, 'shell.test');
    w.c.env.data = join(process.env.TMPDIR ?? '/tmp', `forenod-roots-${process.pid}`);
    mkdirSync(w.c.env.data, { recursive: true });
    const r = (await dailyRoot(w.c))!;
    expect(await publishRoots(w.c)).toBe(1);
    expect(
      JSON.parse(
        readFileSync(join(w.c.env.data, 'transparency', r.date.slice(0, 4), `${r.date}.json`), 'utf8'),
      ).root,
    ).toBe(r.root);
    rmSync(w.c.env.data, { recursive: true, force: true });
  });
});

describe('the evening minute', () => {
  const play = async (w: World, cookie: string): Promise<{ kinds: string[]; asked: string[]; done: any }> => {
    const s = (await w.req('/game/sessions', { body: { kind: 'daily' }, cookie })).json;
    const kinds: string[] = [];
    const asked: string[] = [];
    let n = s.next;
    let last: any;
    while (n) {
      kinds.push(n.kind);
      if (n.kind !== 'scene') asked.push(n.text);
      last = (
        await w.req('/game/choices', {
          cookie,
          body: { session: s.session, option: n.options[0].id, rt_ms: 3000, seal: n.sealed.id },
        })
      ).json;
      n = last.next;
    }
    return { kinds, asked, done: last.done };
  };
  it('asks about the kind of work that is nearest to an offer, and says which those are', async () => {
    const w = await make();
    const { cookie, id } = await person(w);
    await pro(w, id);
    await weeks(w, id, 'edit.code', 60);
    await weeks(w, id, 'shell.build', 24, { days: 6 });
    const r = await play(w, cookie);
    expect(r.kinds).toContain('mirror');
    expect(r.asked[0]).toMatch(/build/i);
    expect(r.done.daily.closer.join(' ')).toMatch(/build/i);
    // and never that playing had brought one nearer, because it does not
    expect(Object.keys(r.done.daily)).toEqual(['closer']);
  });
  it('in a sealed study says nothing about offers, and does not choose its questions by them', async () => {
    const w = await make();
    const { cookie, id } = await person(w);
    await pro(w, id);
    await weeks(w, id, 'edit.code', 60);
    await weeks(w, id, 'shell.build', 24, { days: 6 });
    await w.req('/me/settings', { method: 'PATCH', body: { settings: { pilot: true } }, cookie });
    const r = await play(w, cookie);
    expect(r.done.daily).toEqual({ closer: [] });
    expect(r.asked.join(' ')).not.toMatch(/build/i);
  });
});
