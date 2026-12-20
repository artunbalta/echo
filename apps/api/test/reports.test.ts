import { sql } from '@forenod/db';
import { newId, seal, type SealedPayload } from '@forenod/record';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { post, tick } from '../src/index.ts';
import { DAY, ask, round, world, type World } from './help.ts';

const open: World[] = [];
const make = async (e: Record<string, string> = {}, start?: string) => {
  const w = await world(e, start);
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});

const START = Date.parse('2027-01-04T10:00:00Z'); // a Monday
interface Person {
  w: World;
  id: string;
  cookie: string;
  token: string;
  refresh: () => Promise<void>;
}
async function person(w: World, email = 'ada@example.com'): Promise<Person> {
  const p: Person = {
    w,
    id: '',
    cookie: await w.signIn(email),
    token: '',
    refresh: async () => {
      p.cookie = await w.signIn(email);
      p.token = (await w.device(p.cookie)).token;
    },
  };
  p.token = (await w.device(p.cookie)).token;
  p.id = (await w.req('/me', { cookie: p.cookie })).json.user.id;
  return p;
}
const settings = (p: Person, s: object) =>
  p.w.req('/me/settings', { method: 'PATCH', body: { settings: s }, cookie: p.cookie });
const grant = async (
  p: Person,
  type: string,
  more: { level?: string; at?: number } = {},
): Promise<string> => {
  const id = newId('grt');
  await p.w.c.db.run(
    sql`insert into grants (id, user_id, type, level, agent, created_at, quiet_at) values (${id}, ${p.id}, ${type}, ${more.level ?? 'act_and_tell'}, 'claude_code', ${new Date(more.at ?? p.w.clock.t)}, ${more.level === 'act_quietly' ? new Date(p.w.clock.t) : null})`,
  );
  return id;
};
/** Forenod said yes on the computer, and told the server afterwards. */
async function auto(
  p: Person,
  type: string,
  grt: string,
  o: { quiet?: boolean; request?: object; shape?: string } = {},
): Promise<string> {
  const a: any = ask(type, { shape: o.shape });
  Object.assign(a.request, o.request ?? {});
  a.at = new Date(p.w.clock.t).toISOString();
  const r = await p.w.req('/events', {
    token: p.token,
    body: {
      events: [
        {
          id: a.id,
          type: 'agent.request',
          agent: 'claude_code',
          session: 'sh_00ff',
          at: a.at,
          data: {
            ask: a,
            auto: { grants: [grt], p: 0.97, baseline: 0.9, ...(o.quiet ? { quiet: true } : {}) },
          },
        },
      ],
    },
  });
  expect(r.json.accepted).toHaveLength(1);
  p.w.clock.t += 60_000;
  return a.id;
}
/** A guess locked on the computer while it was offline, and opened with the answer. */
async function local(
  p: Person,
  type: string,
  outcome = 'approved',
  guess = 0.9,
): Promise<{ ask: any; done: any }> {
  const a: any = ask(type);
  a.at = new Date(p.w.clock.t).toISOString();
  const payload: SealedPayload = {
    seal_id: newId('seal'),
    request: a.id,
    model: 'v0.1',
    p: guess,
    guess: guess >= 0.5 ? 'approve' : 'reject',
    recommendation: 'ask',
    baseline_rule_p: 0.9,
    created_at: a.at,
  };
  const s = seal(payload);
  const at = a.at;
  const first = {
    id: a.id,
    type: 'agent.request',
    agent: 'claude_code',
    session: 'sh_00ff',
    at,
    data: { ask: a, seal: { id: payload.seal_id, commitment: s.commitment } },
  };
  const done = {
    id: newId('evt'),
    type: 'agent.outcome',
    agent: 'claude_code',
    session: 'sh_00ff',
    at,
    data: {
      request: a.id,
      outcome,
      rt_ms: 900,
      by: 'event',
      seal: { id: payload.seal_id, salt: s.salt, payload },
    },
  };
  expect(
    (await p.w.req('/events', { token: p.token, body: { events: [first, done] } })).json.accepted,
  ).toHaveLength(2);
  p.w.clock.t += 60_000;
  return { ask: first, done };
}

describe('today', () => {
  it('counts what happened since the person’s own midnight, and everything apart from it', async () => {
    const w = await make({}, '2027-01-04T21:00:00Z');
    const p = await person(w);
    await w.c.db.run(sql`update users set tz = 'Europe/Istanbul' where id = ${p.id}`);
    for (let i = 0; i < 3; i++) await round(w, p.token, 'shell.test'); // 21:00 in London is already midnight in Istanbul
    w.clock.t = Date.parse('2027-01-05T21:30:00Z');
    await p.refresh();
    await round(w, p.token, 'shell.test');
    await round(w, p.token, 'shell.install_deps', 'rejected');
    const g = await grant(p, 'shell.test');
    const id = await auto(p, 'shell.test', g);
    await w.req('/feedback', { body: { request: id, verdict: 'wrong' }, cookie: p.cookie });
    const o = (await w.req('/overview', { cookie: p.cookie })).json;
    expect(o.today).toEqual({ decisions: 2, sealed: 2, of: 2, right: 1, nodded: 1, back: 1 });
    expect(o).toMatchObject({ decisions: 5, sealed: 5, nodded: 1, back: 1, accuracy: { n: 5, right: 4 } });
  });
});

describe('a kind of action on the map', () => {
  it('shows how often the situation alone would have been right, and a sealed pilot shows neither', async () => {
    const w = await make();
    const p = await person(w);
    for (let i = 0; i < 12; i++)
      await round(w, p.token, 'shell.install_deps', i < 2 ? 'approved' : 'rejected');
    const row = async () =>
      (await w.req('/overview', { cookie: p.cookie })).json.standings.find(
        (s: any) => s.type === 'shell.install_deps',
      );
    const s = await row();
    expect(s).toMatchObject({ n: 12, yes: 2, of: 12, base: 2 });
    expect(s.hits).toBeGreaterThan(s.base);
    expect(s.needs.length).toBeGreaterThan(0);
    const one = (await w.req('/overview', { cookie: p.cookie })).json.recent[0];
    expect(one.guess).toBe('reject');
    await settings(p, { pilot: true });
    expect(await row()).toMatchObject({
      n: 12,
      yes: 2,
      of: 0,
      hits: 0,
      base: 0,
      needs: [],
      next: null,
      ready: false,
    });
    const o = (await w.req('/overview', { cookie: p.cookie })).json;
    expect(o).toMatchObject({ blind: true, days: [], game: null, accuracy: { n: 0, right: 0 }, offers: [] });
    expect(o.recent.every((r: any) => r.p === null && r.guess === null)).toBe(true);
    expect(o.today).toMatchObject({ decisions: 12, sealed: 12, right: 0, of: 0 });
    const d = (await w.req(`/decisions/${one.id}`, { cookie: p.cookie })).json;
    expect(d).toMatchObject({
      blind: true,
      outcome: 'rejected',
      p: null,
      guess: null,
      baseline: null,
      payload: null,
      salt: null,
    });
    expect(d.commitment).toHaveLength(64);
    const lines = (await w.req('/record?before=0&limit=200', { cookie: p.cookie })).json;
    const shut = lines.filter((e: any) => e.type === 'prediction.revealed');
    expect(shut).toHaveLength(12);
    expect(shut.every((e: any) => e.data.hidden && !e.data.payload && !e.data.salt)).toBe(true);
    expect((await w.req('/record?before=0&outcome=missed', { cookie: p.cookie })).json).toEqual([]);
    const r = (await w.req('/reports/weekly', { cookie: p.cookie })).json;
    expect(r).toMatchObject({
      blind: true,
      close: [],
      report: {
        decisions: 12,
        sealed: 12,
        right: 0,
        baseline: 0,
        kinds: [],
        misses: [],
        game: null,
        calibration: null,
        metrics: { n: 0 },
      },
    });
    expect(r.report.rows[0]).toMatchObject({ n: 12, approved: 2, right: 0, baseline: 0, scored: 0 });
    expect(JSON.stringify(r)).not.toContain('"needs"');
  });
});

describe('searching the record', () => {
  let p: Person, mark: { test: string; no: string; codex: string };
  beforeAll(async () => {
    const w = await make();
    p = await person(w);
    const a = await round(w, p.token, 'shell.test');
    const no = await round(w, p.token, 'shell.install_deps', 'rejected');
    const x = await round(w, p.token, 'shell.test', 'approved', { agent: 'codex' });
    mark = { test: a.a.id, no: no.a.id, codex: x.a.id };
    const g = await grant(p, 'git.commit');
    await auto(p, 'git.commit', g);
  });
  const look = async (q: string) =>
    (await p.w.req(`/record?before=0&limit=200&${q}`, { cookie: p.cookie })).json as any[];
  const about = (xs: any[]) =>
    new Set(xs.map((e) => (e.type === 'agent.request' ? e.id : (e.data.request ?? e.data.payload?.request))));
  it('finds every line that belongs to a kind of action: the question, the seal, the answer and the opening', async () => {
    const xs = await look('type=shell.install_deps');
    expect(xs.map((e) => e.type)).toEqual([
      'prediction.revealed',
      'agent.outcome',
      'prediction.sealed',
      'agent.request',
    ]);
    expect([...about(xs)]).toEqual([mark.no]);
    expect((await look('type=shell.install_deps,git.commit')).length).toBe(6);
    expect((await look('type=shell.install_deps&kinds=prediction.sealed')).map((e) => e.type)).toEqual([
      'prediction.sealed',
    ]);
  });
  it('by agent and by answer, also together', async () => {
    expect([...about(await look('agent=codex'))]).toEqual([mark.codex]);
    expect([...about(await look('outcome=no'))]).toEqual([mark.no]);
    expect([...about(await look('outcome=missed'))]).toEqual([mark.no]);
    expect(about(await look('outcome=yes')).size).toBe(2);
    expect([...about(await look('outcome=yes&agent=claude_code&type=shell.test'))]).toEqual([mark.test]);
    expect((await look('outcome=nodded')).map((e) => e.type)).toEqual(
      expect.arrayContaining(['agent.request', 'auto.allowed']),
    );
    expect(await look('outcome=back')).toEqual([]);
    expect(await look('outcome=drop%20table')).toHaveLength((await look('')).length);
  });
  it('goes on from where it stopped, and says what there is to choose from', async () => {
    const all = await look('type=shell.test');
    const first = await p.w.req('/record?before=0&limit=3&type=shell.test', { cookie: p.cookie });
    const rest = await p.w.req(`/record?before=${first.json.at(-1).n}&limit=200&type=shell.test`, {
      cookie: p.cookie,
    });
    expect([...first.json, ...rest.json].map((e: any) => e.n)).toEqual(all.map((e) => e.n));
    expect((await p.w.req('/record/facets', { cookie: p.cookie })).json).toEqual({
      agents: ['claude_code', 'codex'],
      types: ['shell.test', 'git.commit', 'shell.install_deps'],
    });
  });
  it('belongs to one person', async () => {
    const other = await person(p.w, 'bob@example.com');
    expect((await p.w.req('/record?before=0&type=shell.test', { cookie: other.cookie })).json).toEqual([]);
    expect((await p.w.req('/record/wire', { cookie: other.cookie })).json).toEqual([]);
    expect((await p.w.req('/record/wire')).status).toBe(401);
  });
});

describe('what left the computer', () => {
  it('is shown the way it was sent, and no more than was sent', async () => {
    const w = await make();
    const p = await person(w);
    await settings(p, { full_commands: true, repo_names: true });
    const sent: any[] = [];
    const a: any = { ...ask('shell.test'), at: new Date(w.clock.t).toISOString(), agent_version: '2.1.352' };
    delete a.request.never;
    a.request.text = 'npm test -- --run';
    a.request.repo_name = 'api-server';
    sent.push(a);
    await w.req('/predict', { token: p.token, body: a });
    const done = {
      id: newId('evt'),
      type: 'agent.outcome',
      at: new Date(w.clock.t + 2000).toISOString(),
      agent: 'claude_code',
      session: 'sh_00ff',
      data: { request: a.id, outcome: 'approved', rt_ms: 1800, by: 'event' },
    };
    sent.push({ events: [done] });
    await w.req('/events', { token: p.token, body: { events: [done] } });
    const l = await local(p, 'edit.code');
    sent.push({ events: [l.ask] }, { events: [l.done] });
    const g = await grant(p, 'git.commit');
    await auto(p, 'git.commit', g, { quiet: true });
    const back = (await w.req('/record/wire', { cookie: p.cookie })).json as any[];
    expect(back).toHaveLength(5);
    expect(back[0]).toMatchObject({
      to: '/v1/events',
      type: 'agent.request',
      sent: { events: [{ data: { auto: { grants: [g], p: 0.97, baseline: 0.9, quiet: true } } }] },
    });
    // oldest first, what comes back is what went out; a null the computer sent (nothing is on the never list) is not kept
    const clean = (v: any): any =>
      JSON.parse(JSON.stringify(v, (k, x) => (x === null && k === 'never' ? undefined : x)));
    expect(
      back
        .slice(1)
        .reverse()
        .map((x) => x.sent),
    ).toEqual(sent.map(clean));
    expect(back.at(-1).to).toBe('/v1/predict');
  });
  it('shows ten, and the command only for somebody who sends it', async () => {
    const w = await make();
    const p = await person(w);
    for (let i = 0; i < 6; i++) await round(w, p.token, 'shell.test');
    const back = (await w.req('/record/wire', { cookie: p.cookie })).json as any[];
    expect(back).toHaveLength(10);
    expect(JSON.stringify(back)).not.toMatch(/"text"|repo_name|commitment|salt/);
  });
});

describe('the week', () => {
  let p: Person, w: World, wrong: string;
  beforeAll(async () => {
    w = await make({ ANTHROPIC_API_KEY: 'x', LLM_BASELINE: 'on' });
    p = await person(w);
    for (let day = 0; day < 9; day++) {
      for (let i = 0; i < 4; i++) await round(w, p.token, 'shell.test');
      for (let i = 0; i < 3; i++) await round(w, p.token, 'shell.install_deps', i ? 'rejected' : 'approved');
      if (day === 7) {
        await local(p, 'shell.test');
        await local(p, 'shell.test', 'rejected');
        await round(w, p.token, 'edit.code', 'approved', { agent: 'codex' });
        const g = await grant(p, 'git.commit');
        const q = await grant(p, 'shell.lint_format', { level: 'act_quietly' });
        for (let i = 0; i < 3; i++) wrong = await auto(p, 'git.commit', g, { shape: 'git commit -m <str>' });
        for (let i = 0; i < 2; i++)
          await auto(p, 'shell.lint_format', q, { quiet: true, shape: 'npm run lint' });
        await w.req('/feedback', { body: { request: wrong, verdict: 'wrong' }, cookie: p.cookie });
      }
      w.clock.t = START + (day + 1) * DAY;
      await p.refresh();
    }
    // the language model answered some of them in time, and one too late
    await w.c.db.run(
      sql`update decisions set llm_p = 0.9 where user_id = ${p.id} and type = 'shell.install_deps' and at > ${new Date(START + 7 * DAY)}`,
    );
    const { write } = await import('../src/index.ts');
    w.clock.t = START + 8 * DAY + 3_600_000;
    await w.c.db.as(p.id, (t) =>
      write(t, w.c, p.id, [
        {
          type: 'prediction.skipped',
          source: { agent: 'baseline' },
          data: { request: 'evt_x', why: 'too_late' },
        },
      ]),
    );
    await p.refresh();
  }, 60_000);
  const week = async () => (await w.req('/reports/weekly', { cookie: p.cookie })).json;
  it('counts the guesses locked on the computer, and says how many they are', async () => {
    const r = await week();
    expect(r.first).toBe(false);
    expect(r.report).toMatchObject({ server: 14, local: 2, sealed: 16, decisions: 17 });
  });
  it('says why some questions had no seal', async () => {
    expect((await week()).skipped).toEqual({ month: 0, tools: 1, other: 0 });
  });
  it('lists what was allowed by kind, the quiet ones too, and what was kept', async () => {
    const r = await week();
    expect(r.allowed).toEqual([
      { type: 'git.commit', n: 3, kept: 2, back: 1, quiet: 0 },
      { type: 'shell.lint_format', n: 2, kept: 2, back: 0, quiet: 2 },
    ]);
    expect(r.news.map((x: any) => [x.what, x.type])).toEqual(
      expect.arrayContaining([
        ['given', 'git.commit'],
        ['back', 'git.commit'],
        ['quiet', 'shell.lint_format'],
      ]),
    );
  });
  it('names what is close to an offer, the nearest first', async () => {
    const r = await week();
    expect(r.close.map((x: any) => x.type)).not.toContain('shell.install_deps');
    for (const x of r.close)
      expect(x).toMatchObject({ agent: 'claude_code', next: expect.stringMatching(/^act_/) });
  });
  it('holds the comparison with the language model, and what came too late', async () => {
    const r = await week();
    expect(r.report.llm).toMatchObject({ n: 6, right: 2, situation: 2 });
    expect(r.report.llm.forenod).toBeGreaterThan(2);
    expect(r.late).toBe(1);
  });
  it('compares itself with the week before', async () => {
    const r = await week();
    expect(r.report.before).toMatchObject({ n: 49, decisions: 49 });
    expect(r.report.change).toBeTypeOf('number');
  });
  it('gives the free plan the headline, with what was allowed', async () => {
    await w.c.db.run(sql`delete from plans where owner = ${p.id}`);
    const r = await week();
    expect(r).toMatchObject({
      full: false,
      report: { rows: [], kinds: [], misses: [], calibration: null, game: null, sealed: 16 },
    });
    expect(r.allowed).toHaveLength(2);
    await w.c.db.run(sql`insert into plans (owner, plan, status) values (${p.id}, 'pro', 'active')`);
    const pro = await week();
    expect(pro.report.rows.find((x: any) => x.type === 'shell.test')).toMatchObject({
      n: 10,
      scored: 10,
      approved: 9,
    });
    expect(pro.report.kinds.map((k: any) => k.type)).toEqual(['shell.test']);
    expect(pro.report.kinds[0]).toMatchObject({
      n: 10,
      accuracy: expect.any(Number),
      brier: expect.any(Number),
    });
  });
});

describe('an automatic answer that carries its own seal', () => {
  let p: Person;
  let id = '';
  beforeAll(async () => {
    const w = await make();
    p = await person(w);
    await round(w, p.token, 'git.commit');
    const g = await grant(p, 'shell.test');
    const a: any = ask('shell.test');
    const payload: SealedPayload = {
      seal_id: newId('seal'),
      request: a.id,
      model: 'v0.1',
      p: 0.97,
      guess: 'approve',
      recommendation: 'act_and_tell',
      baseline_rule_p: 0.9,
      why: 'own 41/43; people 0.94',
      created_at: new Date(w.clock.t).toISOString(),
    };
    const s = seal(payload);
    id = a.id;
    const r = await w.req('/events', {
      token: p.token,
      body: {
        events: [
          {
            id: a.id,
            type: 'agent.request',
            agent: 'claude_code',
            session: 'sh_00ff',
            data: {
              ask: a,
              seal: { id: payload.seal_id, commitment: s.commitment },
              auto: { grants: [g], p: 0.97, baseline: 0.9 },
              open: { salt: s.salt, payload },
            },
          },
          {
            id: newId('evt'),
            type: 'agent.context',
            agent: 'claude_code',
            data: {
              day: '2027-01-04',
              counts: { 'read.files': 12 },
              refused: { 'shell.delete': 2, 'net.shell': 1 },
              mode: 'auto',
            },
          },
        ],
      },
    });
    expect(r.json.dropped).toEqual([]);
  });
  it('is marked in the record, so that the page can say nobody answered it', async () => {
    const xs = (await p.w.req('/record?before=0&limit=50', { cookie: p.cookie })).json as any[];
    const of = xs.filter((e) => e.id === id || e.data.request === id || e.data.payload?.request === id);
    expect(of.map((e) => [e.type, !!e.auto])).toEqual([
      ['prediction.revealed', true],
      ['auto.allowed', false],
      ['prediction.sealed', true],
      ['agent.request', false],
    ]);
    expect(xs.filter((e) => e.auto)).toHaveLength(2); // the guess a person answered is not marked
  });
  it('counts in no score, and holds when the record is checked', async () => {
    const o = (await p.w.req('/overview', { cookie: p.cookie })).json;
    expect(o.accuracy.n).toBe(1);
    expect(o.today).toMatchObject({ decisions: 1, of: 1, nodded: 1 });
    const k = (await p.w.req('/record/check', { cookie: p.cookie })).json;
    expect(k).toMatchObject({
      ok: true,
      blind: false,
      score: { n: 1, local: { n: 0 } },
      seals: { opened: 2, local: 1 },
    });
    const d = (await p.w.req(`/decisions/${id}`, { cookie: p.cookie })).json;
    expect(d).toMatchObject({ auto: true, sealed_by: 'local', payload: { why: 'own 41/43; people 0.94' } });
  });
  it('went over the wire with its opening', async () => {
    const x = (await p.w.req('/record/wire', { cookie: p.cookie })).json.find(
      (e: any) => e.sent.events?.[0]?.id === id,
    );
    expect(x.sent.events[0].data).toMatchObject({
      auto: { p: 0.97 },
      seal: { id: expect.any(String), commitment: expect.any(String) },
      open: { salt: expect.any(String), payload: { request: id } },
    });
  });
  it('what auto mode turned down by itself is added up', async () =>
    expect((await p.w.req('/overview', { cookie: p.cookie })).json.refused).toBe(3));
  it('in a sealed pilot what was handed over rests, and an exported file says it is blind', async () => {
    await settings(p, { pilot: true });
    const o = (await p.w.req('/overview', { cookie: p.cookie })).json;
    expect(o.standings.find((x: any) => x.type === 'shell.test')).toMatchObject({
      level: 'paused',
      grant: { status: 'active' },
    });
    const file = (await p.w.req('/record/export', { cookie: p.cookie })).text;
    expect(JSON.parse(file.split('\n')[0]!)).toMatchObject({ kind: 'forenod.export', blind: true });
    expect((await p.w.req('/record/check', { cookie: p.cookie })).json).toMatchObject({
      ok: true,
      blind: true,
    });
    await settings(p, { pilot: false });
    expect((await p.w.req('/record/export', { cookie: p.cookie })).text.split('\n')[0]).not.toContain(
      'blind',
    );
  });
});

describe('letters', () => {
  const letters = (w: World) =>
    w.c.db.all(
      sql`select kind, subject, body, html from outbox where kind in ('daily', 'weekly') order by created_at`,
    );
  it('lists every run of the day with the press that takes it back, and the project only if it is sent', async () => {
    const w = await make();
    const p = await person(w);
    const g = await grant(p, 'shell.test');
    const q = await grant(p, 'git.commit', { level: 'act_quietly' });
    w.clock.t = START + 4 * 3_600_000;
    await p.refresh();
    await settings(p, { repo_names: true });
    const a = await auto(p, 'shell.test', g, { request: { repo_name: 'api-server' } });
    await settings(p, { repo_names: false });
    const b = await auto(p, 'shell.test', g, { request: { repo_name: 'secret' } });
    await auto(p, 'git.commit', q, { quiet: true });
    expect((await tick(w.c)).did).not.toContain('daily');
    w.clock.t = START + 8.5 * 3_600_000;
    expect((await tick(w.c)).did).toContain('daily');
    expect((await tick(w.c)).did).not.toContain('daily');
    const [m] = await letters(w);
    expect(m!.subject).toBe('I said yes 2 times for you today');
    expect(m!.body).toContain('Allowed `npm test` in api-server at 14:00 (Run tests)');
    expect(m!.body).toContain('Allowed `npm test` at 14:01 (Run tests)');
    expect(m!.body).not.toMatch(/secret|git commit/);
    for (const id of [a, b]) expect(m!.body).toContain(`That was wrong: ${w.c.env.app}/app?line=${id}`);
    expect(m!.html).toContain('<code');
    expect(m!.html).not.toContain('`');
  });
  it('the weekly letter has the table, what was allowed, and the runs for whoever asked for one letter a week', async () => {
    const w = await make();
    const p = await person(w);
    await settings(p, { digest: 'weekly' });
    for (let d = 0; d < 4; d++) {
      for (let i = 0; i < 4; i++) await round(w, p.token, 'shell.test');
      w.clock.t = START + (d + 1) * DAY;
      await p.refresh();
    }
    const g = await grant(p, 'shell.test');
    const id = await auto(p, 'shell.test', g);
    w.clock.t = START + 7 * DAY;
    await tick(w.c);
    const all = await letters(w);
    expect(all.map((m) => m.kind)).toEqual(['weekly']);
    const m = all[0]!;
    expect(m.subject).toBe('I called 16 of your 16 decisions');
    expect(m.body).toContain('Run tests: decisions 16, you said yes 16, I was right 16, situation alone 16');
    expect(m.body).toContain('What I allowed for you');
    expect(m.body).toContain('Run tests: allowed 1, kept 1, you took back 0');
    expect(m.body).toContain(`/app?line=${id}`);
    expect(m.html).toContain('<th');
  });
  it('a quiet week with one thing allowed still gets its letter, and a week with nothing gets none', async () => {
    const w = await make();
    const p = await person(w);
    await round(w, p.token, 'git.commit');
    w.clock.t = START + 8 * DAY;
    await p.refresh();
    const g = await grant(p, 'git.commit', { level: 'act_quietly' });
    await auto(p, 'git.commit', g, { quiet: true });
    w.clock.t = START + 14 * DAY;
    await tick(w.c);
    const all = await letters(w);
    expect(all.map((m) => m.subject)).toEqual(['I said yes 1 time for you this week']);
    expect(all[0]!.body).toContain('Commit (quietly): allowed 1');
    w.clock.t = START + 21 * DAY;
    await tick(w.c);
    expect(await letters(w)).toHaveLength(1);
  });
  it('a sealed pilot gets a count and no score', async () => {
    const w = await make();
    const p = await person(w);
    await settings(p, { pilot: true });
    for (let i = 0; i < 12; i++)
      await round(w, p.token, 'shell.install_deps', i % 2 ? 'approved' : 'rejected');
    w.clock.t = START + 7 * DAY;
    await tick(w.c);
    const [m] = await letters(w);
    expect(m!.subject).toBe('12 guesses sealed this week');
    expect(m!.body).not.toMatch(/called|right|wrong|Close|%/);
  });
  it('nothing a computer sends can become part of the page', async () => {
    const w = await make();
    const r = await post(w.c, {
      kind: 'test',
      to: 'a@example.com',
      subject: 'x',
      lines: [
        '`<b>` & "x"',
        { list: [{ text: '<script>', link: '<i>', url: 'https://x/?a="b"' }] },
        { table: [['<th>'], ['<td>']] },
        { head: '<h>' },
      ],
    });
    const m = (await w.c.db.one(sql`select html from outbox where id = ${r.id}`))!;
    expect(m.html).not.toMatch(/<script>|<b>|<i>|"b"|><th></);
  });
});
