import { afterAll, describe, expect, it, vi } from 'vitest';
import { sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { cohorts, fault, faults, health, kindOf, placeOf, tick, traceOf } from '../src/index.ts';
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

/** a live server with the doors open only by turns */
const GATE = { APP_URL: 'https://forenod.test', FORENOD_INVITE_ONLY: '1', ADMIN_EMAILS: 'boss@example.com' };
const last = (w: World, to: string) =>
  w.c.db.one(
    sql`select kind, subject, body from outbox where recipient = ${to} order by created_at desc, id desc limit 1`,
  );
const list = async (w: World, ...who: string[]) => {
  for (const email of who) {
    w.clock.t += 1000;
    await w.req('/waitlist', { body: { email } });
  }
};
const person = (w: World, email: string) =>
  w.c.db.one(sql`select id, cohort, anonymous from users where email = ${email}`);
const counted = async (w: World, name: string) => {
  await w.c.idle();
  return w.c.db.all(sql`select props, user_id from analytics where name = ${name} order by at, id`);
};
/** asks for a link, opens the letter, and presses it if it signs in */
async function enter(w: World, email: string, o: { code?: string; cookie?: string } = {}) {
  w.clock.t += 61_000;
  const a = await w.req('/auth/email', {
    body: { email, ...(o.code ? { code: o.code } : {}) },
    cookie: o.cookie,
  });
  const l = a.status === 200 ? await last(w, email) : null;
  const t = /signin\/open\?t=(fml_[0-9a-f]+)/.exec(l?.body ?? '')?.[1];
  const b = t ? await w.req('/auth/email/open', { body: { token: t }, cookie: o.cookie }) : null;
  return {
    said: a.json,
    status: b?.status ?? a.status,
    letter: l?.kind as string | undefined,
    cookie: b?.cookie,
    opened: b?.json,
  };
}

describe('letting people in by turns', () => {
  it('never shuts anybody out of their own computer', async () => {
    const w = await make({ FORENOD_INVITE_ONLY: '1' });
    expect(w.c.env.inviteOnly).toBe(false);
    expect(await w.signIn('a@example.com')).toBeTruthy();
    expect((await person(w, 'a@example.com'))!.cohort).toBeNull();
  });

  it('sends a stranger a letter instead of a link, and tells the page the same it tells an account', async () => {
    const w = await make(GATE);
    w.c.env.inviteOnly = false;
    await enter(w, 'old@example.com');
    w.c.env.inviteOnly = true;
    const no = await enter(w, 'stranger@example.com');
    const yes = await enter(w, 'old@example.com');
    expect(no.said).toEqual(yes.said);
    expect(no.said.gate).toBe(true);
    expect(no.letter).toBe('notyet');
    expect(yes.letter).toBe('signin');
    expect(yes.cookie).toBeTruthy();
    expect(await person(w, 'stranger@example.com')).toBeUndefined();
    expect((await last(w, 'stranger@example.com'))!.body).toContain('https://forenod.test/#founding');
  });

  it('makes one account from one code and remembers the group', async () => {
    const w = await make(GATE);
    await list(w, 'ada@example.com', 'bo@example.com', 'cy@example.com');
    expect(await cohorts.nextTurn(w.c, 2)).toEqual({ cohort: 1, made: 2, waiting: 1 });
    expect(await cohorts.sendTurns(w.c)).toBe(2);
    expect(await cohorts.sendTurns(w.c)).toBe(0);
    const l = (await last(w, 'ada@example.com'))!;
    expect(l.kind).toBe('invite');
    const code = /signin\?code=([A-Z]{4}-[A-Z]{4})/.exec(l.body)![1]!;
    expect((await w.req(`/codes/${code}`)).json).toEqual({ ok: true });
    expect((await w.req('/codes/BBBB-BBBB')).json).toEqual({ ok: false });
    // the link works from another address too: what somebody was given is theirs to use
    const a = await enter(w, 'ada.other@example.com', { code: code.toLowerCase().replace('-', ' ') });
    expect(a.cookie).toBeTruthy();
    expect(await person(w, 'ada.other@example.com')).toMatchObject({ cohort: 1 });
    expect((await w.req(`/codes/${code}`)).json).toEqual({ ok: false });
    expect((await enter(w, 'third@example.com', { code })).status).toBe(404);
    expect(
      (await w.req('/auth/email', { body: { email: 'third@example.com', code: 'nonsense' } })).json.error,
    ).toBe('code_used');
    expect((await enter(w, 'ada.other@example.com')).cookie).toBeTruthy();
    expect(await cohorts.nextTurn(w.c, 50)).toEqual({ cohort: 2, made: 1, waiting: 0 });
    expect(await cohorts.nextTurn(w.c, 50)).toEqual({ cohort: 0, made: 0, waiting: 0 });
  });

  it('gives two people with one code one account', async () => {
    const w = await make(GATE);
    const [code] = await cohorts.byHand(w.c, 1);
    const links: string[] = [];
    for (const email of ['a@example.com', 'b@example.com']) {
      w.clock.t += 1000;
      expect((await w.req('/auth/email', { body: { email, code } })).status).toBe(200);
      links.push(/t=(fml_[0-9a-f]+)/.exec((await last(w, email))!.body)![1]!);
    }
    const got = [
      await w.req('/auth/email/open', { body: { token: links[1]! } }),
      await w.req('/auth/email/open', { body: { token: links[0]! } }),
    ];
    expect(got.map((g) => g.status)).toEqual([200, 403]);
    expect(got[1]!.json.error).toBe('no_code');
    expect((await w.c.db.one(sql`select count(*)::int as n from users`))!.n).toBe(1);
    expect(await person(w, 'b@example.com')).toMatchObject({ cohort: 0 });
  });

  it('asks for no code from somebody whose turn has come, or whom a team has invited', async () => {
    const w = await make(GATE);
    await list(w, 'ada@example.com', 'bo@example.com');
    await cohorts.nextTurn(w.c, 1);
    expect((await enter(w, 'ada@example.com')).cookie).toBeTruthy();
    expect(await person(w, 'ada@example.com')).toMatchObject({ cohort: 1 });
    expect((await enter(w, 'bo@example.com')).letter).toBe('notyet');
    expect((await last(w, 'bo@example.com'))!.body).toContain('number 2 on the list');
    await w.c.db.run(
      sql`insert into orgs (id, name, owner, domain) values ('org_x', 'Acme', 'usr_x', 'acme.dev')`,
    );
    await w.c.db.run(
      sql`insert into org_invites (hash, org_id, email, role, expires_at) values ('h', 'org_x', 'dev@elsewhere.dev', 'member', ${new Date(w.clock.t + DAY)})`,
    );
    expect((await enter(w, 'dev@elsewhere.dev')).cookie).toBeTruthy();
    expect((await enter(w, 'somebody@acme.dev')).cookie).toBeTruthy();
    expect(await person(w, 'dev@elsewhere.dev')).toMatchObject({ cohort: null });
  });

  it('passes over people who are in already', async () => {
    const w = await make(GATE);
    w.c.env.inviteOnly = false;
    await enter(w, 'ada@example.com');
    w.c.env.inviteOnly = true;
    await list(w, 'ada@example.com', 'bo@example.com');
    expect(await cohorts.waiting(w.c)).toBe(1);
    expect(await cohorts.nextTurn(w.c, 1)).toMatchObject({ made: 1, waiting: 0 });
    await cohorts.sendTurns(w.c);
    expect((await last(w, 'bo@example.com'))!.kind).toBe('invite');
    expect((await last(w, 'ada@example.com'))!.kind).toBe('waitlist');
  });

  it('lets a guest play, says gently that saving waits, and brings the game along later', async () => {
    const w = await make(GATE);
    const s = await w.req('/game/sessions', { body: {} });
    const guest = s.cookie!;
    const q = s.json.next;
    expect(
      (
        await w.req('/game/choices', {
          cookie: guest,
          body: { session: s.json.session, option: q.options[0].id, rt_ms: 4000, seal: q.sealed.id },
        })
      ).status,
    ).toBe(200);
    w.clock.t += 1000;
    const no = await w.req('/game/claim', { cookie: guest, body: { email: 'ada@example.com' } });
    expect(no.status).toBe(200);
    expect(no.json).toMatchObject({ gate: true });
    expect((await last(w, 'ada@example.com'))!.kind).toBe('notyet');
    expect((await w.c.db.one(sql`select count(*)::int as n from users where not anonymous`))!.n).toBe(0);
    const [code] = await cohorts.byHand(w.c, 1);
    const yes = await enter(w, 'ada@example.com', { code, cookie: guest });
    expect(yes.cookie).toBeTruthy();
    const u = (await person(w, 'ada@example.com'))!;
    expect(u.cohort).toBe(0);
    expect(
      (await w.c.db.one(sql`select count(*)::int as n from game_choices where user_id = ${u.id}`))!.n,
    ).toBe(1);
  });

  it('holds for GitHub as well', async () => {
    const w = await make({ ...GATE, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'secret' });
    w.c.fetch = (async (u: string) =>
      new Response(
        JSON.stringify(
          u.includes('access_token')
            ? { access_token: 't' }
            : u.endsWith('/emails')
              ? [{ email: 'ada@example.com', primary: true, verified: true }]
              : { id: 7, login: 'ada', name: 'Ada' },
        ),
      )) as any;
    const go = async (code = '') => {
      const a = await w.req(`/auth/github/start${code && `?code=${code}`}`);
      const state = new URL(a.headers.get('location')!).searchParams.get('state')!;
      const jar = a.headers
        .getSetCookie()
        .find((x) => x.startsWith('gh_state='))!
        .split(';')[0]!;
      return (await w.req(`/auth/github/callback?code=c&state=${state}`, { cookie: jar })).headers.get(
        'location',
      );
    };
    expect(await go()).toBe('https://forenod.test/signin?error=no_code');
    expect(await person(w, 'ada@example.com')).toBeUndefined();
    const [code] = await cohorts.byHand(w.c, 1);
    expect(await go(code)).not.toContain('error');
    expect(await person(w, 'ada@example.com')).toMatchObject({ cohort: 0 });
    expect(await go()).not.toContain('error');
  });

  it('opens the next turn from the website only for the people who run this, freshly signed in', async () => {
    const w = await make(GATE);
    w.c.env.inviteOnly = false;
    const boss = (await enter(w, 'boss@example.com')).cookie!;
    const other = (await enter(w, 'ada@example.com')).cookie!;
    w.c.env.inviteOnly = true;
    await list(w, 'bo@example.com', 'cy@example.com');
    expect((await w.req('/admin/me', { cookie: boss })).json).toEqual({ admin: true });
    expect((await w.req('/admin/me', { cookie: other })).json).toEqual({ admin: false });
    expect((await w.req('/admin/invites', { cookie: other, body: { n: 1 } })).status).toBe(403);
    expect((await w.req('/admin/invites', { body: { n: 1 } })).status).toBe(401);
    expect((await w.req('/admin/invites', { cookie: boss, body: { n: 1 } })).json).toEqual({
      cohort: 1,
      made: 1,
      waiting: 1,
    });
    await w.c.idle();
    expect((await last(w, 'bo@example.com'))!.kind).toBe('invite');
    expect((await last(w, 'cy@example.com'))!.kind).toBe('waitlist');
    expect(
      (await w.req('/admin/invites', { cookie: boss, body: { n: 2, by_hand: true } })).json.codes,
    ).toHaveLength(2);
    w.clock.t += 20 * 60_000;
    expect((await w.req('/admin/invites', { cookie: boss, body: { n: 1 } })).json.error).toBe(
      'sign_in_again',
    );
  });

  it('writes again what the post did not take, three times at most', async () => {
    const w = await make({ ...GATE, RESEND_API_KEY: 're_test', FORENOD_SEND: '1' });
    let up = false;
    const sent: string[] = [];
    vi.stubGlobal('fetch', async (_u: string, o: any) => {
      if (!up) return new Response('{}', { status: 500 });
      sent.push(JSON.parse(o.body).subject);
      return new Response('{"id":"em_1"}');
    });
    await w.c.db.run(
      sql`insert into waitlist (email, lang) values ('ada@example.com', 'tr'), ('bo@example.com', 'en')`,
    );
    await cohorts.nextTurn(w.c, 1);
    expect(await cohorts.sendTurns(w.c)).toBe(0);
    up = true;
    expect(await cohorts.sendTurns(w.c)).toBe(1);
    expect(sent).toEqual(['Sıra sende']);
    expect((await last(w, 'ada@example.com'))!.body).toBe(''); // a letter with a key in it isn't kept once it has left
    up = false;
    await cohorts.nextTurn(w.c, 1);
    for (let i = 0; i < 5; i++) await cohorts.sendTurns(w.c);
    expect((await w.c.db.one(sql`select tries from codes where place = 2`))!.tries).toBe(3);
    vi.unstubAllGlobals();
  }, 20_000);
});

describe('counting', () => {
  it('takes only a page’s own names from a page, with where the visit came from', async () => {
    const w = await make();
    const cookie = 'ref=hn; lang=tr';
    expect(
      (
        await w.req('/track', {
          cookie,
          body: { name: 'landing_view', props: { where: 'top', email: 'a@example.com' } },
        })
      ).status,
    ).toBe(200);
    expect((await w.req('/track', { cookie, body: { name: 'rollback' } })).status).toBe(400);
    expect((await counted(w, 'landing_view')).map((r) => r.props)).toEqual([
      { where: 'top', lang: 'tr', ref: 'hn' },
    ]);
  });
  it('counts nothing for a browser or a person that asked not to be counted', async () => {
    const w = await make();
    for (const h of [{ dnt: '1' }, { 'sec-gpc': '1' }] as Record<string, string>[]) {
      await w.req('/track', { headers: h, body: { name: 'landing_view' } });
      await w.req('/waitlist', { headers: h, body: { email: `x${Object.keys(h)[0]}@example.com` } });
    }
    const cookie = await w.signIn('a@example.com');
    await w.req('/me/settings', { method: 'PATCH', cookie, body: { settings: { analytics: false } } });
    await w.req('/track', { cookie, body: { name: 'film_played' } });
    expect(
      (await w.c.db.one(
        sql`select count(*)::int as n from analytics where name in ('landing_view', 'film_played', 'waitlist_joined')`,
      ))!.n,
    ).toBe(0);
    expect((await w.c.db.one(sql`select count(*)::int as n from waitlist`))!.n).toBe(2);
  });
  it('writes one letter about an offer when two clocks run at once', async () => {
    const w = await make({}, '2027-01-05T09:00:00Z');
    await w.signIn('ada@example.com');
    const u = (await person(w, 'ada@example.com'))!.id;
    const at = new Date(w.clock.t - 600_000).toISOString();
    await w.c.db.run(
      sql`insert into decisions (id, user_id, agent, type, status, at) values ('dec_twice', ${u}, 'claude_code', 'shell.test', 'resolved', ${at})`,
    );
    await w.c.db.run(
      sql`insert into offers (id, user_id, type, agent, level, rehearsal, evidence, created_at) values ('off_twice', ${u}, 'shell.test', 'claude_code', 'act_and_tell', false, '{}', ${at})`,
    );
    await Promise.all([tick(w.c), tick(w.c)]);
    await tick(w.c);
    expect(await w.c.db.all(sql`select recipient from outbox where kind = 'offer'`)).toEqual([
      { recipient: 'ada@example.com' },
    ]);
  });

  it('counts an offer once when it is seen, and what is handed over and taken back where it happens', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const u = (await person(w, 'a@example.com'))!.id;
    await w.c.db.run(
      sql`insert into offers (id, user_id, type, agent, level, rehearsal, evidence) values ('off_1', ${u}, 'shell.test', 'claude_code', 'act_and_tell', false, '{}'), ('off_2', ${u}, 'git.commit', 'claude_code', 'act_and_tell', true, '{}')`,
    );
    expect(await counted(w, 'offer_shown')).toHaveLength(0);
    for (let i = 0; i < 3; i++) await w.req('/offers', { cookie });
    expect((await counted(w, 'offer_shown')).map((r) => r.props)).toEqual([
      { type: 'shell.test', level: 'act_and_tell' },
    ]);
    const [one, two] = [newId('grt'), newId('grt')];
    for (const [id, type] of [
      [one, 'shell.test'],
      [two, 'git.commit'],
    ])
      await w.c.db.run(
        sql`insert into grants (id, user_id, type, level, agent) values (${id}, ${u}, ${type}, 'act_and_tell', 'claude_code')`,
      );
    const a = ask('shell.test');
    const ev = {
      id: a.id,
      type: 'agent.request',
      agent: 'claude_code',
      data: { ask: a, auto: { grants: [one], p: 0.97, baseline: 0.9 } },
    };
    for (let i = 0; i < 2; i++)
      expect((await w.req('/events', { token: d.token, body: { events: [ev] } })).json.accepted).toEqual([
        a.id,
      ]);
    expect(await counted(w, 'auto_allowed')).toHaveLength(1);
    for (let i = 0; i < 2; i++)
      await w.req('/feedback', { cookie, body: { request: a.id, verdict: 'wrong' } });
    expect((await counted(w, 'rollback')).map((r) => r.props)).toEqual([{ type: 'shell.test' }]);
    for (let i = 0; i < 2; i++) await w.req(`/grants/${two}/revoke`, { token: d.token, body: {} });
    expect((await counted(w, 'grant_revoked')).map((r) => r.props)).toEqual([{ n: 1, where: 'cli' }]);
  });
});

describe('the numbers', () => {
  it('are for the people who run this', async () => {
    const w = await make(GATE);
    w.c.env.inviteOnly = false;
    expect(
      (await w.req('/admin/health', { cookie: (await enter(w, 'ada@example.com')).cookie })).status,
    ).toBe(403);
    expect((await w.req('/admin/health')).status).toBe(401);
    expect(
      (await w.req('/admin/health', { cookie: (await enter(w, 'boss@example.com')).cookie })).json,
    ).toMatchObject({
      people: 2,
      inviteOnly: false,
      calibration: null,
      lift: null,
      groups: [{ cohort: null, people: 2 }],
    });
  });
  it('follow a group from its letters to who started and who pays, and judge a grant by its first week', async () => {
    const w = await make(GATE);
    await list(w, 'ada@example.com', 'bo@example.com', 'cy@example.com');
    await cohorts.nextTurn(w.c, 3);
    await cohorts.sendTurns(w.c);
    let ada = (await enter(w, 'ada@example.com')).cookie!;
    await enter(w, 'bo@example.com');
    const d = await w.device(ada);
    const u = (await person(w, 'ada@example.com'))!.id;
    for (let i = 0; i < 12; i++) await round(w, d.token, 'shell.test', i % 4 === 3 ? 'rejected' : 'approved'); // one token lasts an hour
    ada = (await enter(w, 'ada@example.com')).cookie!;
    const e = await w.device(ada);
    for (let i = 0; i < 12; i++) await round(w, e.token, 'shell.test');
    let h = await health(w.c);
    expect(h.groups).toMatchObject([
      { cohort: 1, made: 3, sent: 3, came: 2, people: 2, active: 1, paying: 0 },
    ]);
    expect(h).toMatchObject({
      activated: 1,
      activatedShare: 1,
      proShare: null,
      sealed: 24,
      calibration: null,
      blind: 0,
    });
    expect(h.lift).toMatchObject({ n: 24 });
    expect(h.byType).toHaveLength(1);
    await w.c.db.run(
      sql`insert into plans (owner, plan, status, paid_at) values (${u}, 'pro', 'active', ${new Date(w.clock.t)})`,
    );
    const ago = (n: number) => new Date(w.clock.t - n * DAY);
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent, status, created_at, ended_at) values ('g1', ${u}, 'shell.test', 'act_and_tell', 'x', 'active', ${ago(8)}, null), ('g2', ${u}, 'git.commit', 'act_and_tell', 'x', 'revoked', ${ago(3)}, ${ago(2)}), ('g3', ${u}, 'git.add', 'act_and_tell', 'x', 'rolled_back', ${ago(40)}, ${ago(1)}), ('g4', ${u}, 'edit.code', 'act_and_tell', 'x', 'active', ${ago(2)}, null)`,
    );
    h = await health(w.c);
    expect(h.groups[0]).toMatchObject({ paying: 1 });
    expect(h).toMatchObject({ proShare: 1, paying: 1 });
    expect(h.grantsBack).toBeCloseTo(1 / 3);
    // thirty days on, the one who never started counts against us
    w.clock.t += 31 * DAY;
    expect((await health(w.c)).activatedShare).toBe(0.5);
  }, 60_000);
  it('leave a sealed pilot sealed', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    for (let i = 0; i < 5; i++) await round(w, d.token, 'shell.test');
    expect((await health(w.c)).lift).toMatchObject({ n: 5 });
    await w.req('/me/settings', { method: 'PATCH', cookie, body: { settings: { pilot: true } } });
    expect(await health(w.c)).toMatchObject({
      lift: null,
      byType: [],
      calibration: null,
      blind: 1,
      sealed: 5,
    });
  });
  it('say what was saved per active person, and nothing for a week with something taken back', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const d = await w.device(cookie);
    const u = (await person(w, 'a@example.com'))!.id;
    const grant = newId('grt');
    await w.c.db.run(
      sql`insert into grants (id, user_id, type, level, agent) values (${grant}, ${u}, 'shell.test', 'act_and_tell', 'claude_code')`,
    );
    let id = '';
    for (let i = 0; i < 4; i++) {
      const a = ask('shell.test');
      id = a.id;
      await w.req('/events', {
        token: d.token,
        body: {
          events: [
            {
              id,
              type: 'agent.request',
              agent: 'claude_code',
              data: { ask: a, auto: { grants: [grant], p: 0.97, baseline: 0.9 } },
            },
          ],
        },
      });
    }
    expect(await health(w.c)).toMatchObject({
      savedThisWeek: 4,
      activeThisWeek: 1,
      perActive: 4,
      rollbacksPer500: 0,
    });
    await w.req('/feedback', { cookie, body: { request: id, verdict: 'wrong' } });
    expect(await health(w.c)).toMatchObject({ savedThisWeek: 0, perActive: 0, rollbacksPer500: 125 });
  });
});

describe('what broke', () => {
  it('is counted without its words and without anybody’s ids', async () => {
    const e = new TypeError('cannot read /Users/ada/secret.txt');
    const kind = kindOf(e);
    expect(kind).toMatch(/^TypeError growth\.test\.ts:\d+$/);
    expect(traceOf(e)).not.toContain('secret');
    expect(kindOf(Object.assign(new Error('x'), { name: 'DatabaseError', code: '23505', stack: '' }))).toBe(
      'DatabaseError 23505',
    );
    expect(
      kindOf({
        name: 'TypeError',
        stack:
          'TypeError: ada@example.com\n    at a (https://forenod.test/_next/static/chunks/15hj.js:1:4821)',
      }),
    ).toBe('TypeError 15hj.js:1:4821');
    expect(kindOf('a plain string')).toBe('Error');
    expect(kindOf(null)).toBe('Error');
    expect(placeOf('/v1/offers/off_3kd9ab?x=1')).toBe('/v1/offers/:id');
    expect(placeOf('/app/decisions/[id]')).toBe('/app/decisions/[id]');
    expect(placeOf('/')).toBe('/');
    const w = await make();
    for (let i = 0; i < 2; i++) await fault(w.c, { side: 'api', place: '/v1/offers/off_3kd9ab', kind });
    w.clock.t += 2 * DAY;
    await fault(w.c, { side: 'page', place: '/app', kind: 'Error' });
    expect(await faults(w.c)).toMatchObject({
      today: 1,
      week: 3,
      list: [
        { side: 'api', place: '/v1/offers/:id', kind, n: 2 },
        { side: 'page', place: '/app', n: 1 },
      ],
    });
    w.clock.t += 91 * DAY;
    await tick(w.c);
    expect((await w.c.db.one(sql`select count(*)::int as n from faults`))!.n).toBe(0);
  });
  it('is written down when a route breaks, and the answer says nothing about it', async () => {
    const w = await make();
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const own = w.c.db.one;
    const cookie = await w.signIn('a@example.com');
    w.c.db.one = (async (q: any) => {
      const t = JSON.stringify(q);
      if (t.includes('waitlist')) throw new RangeError('ada@example.com is odd');
      return own.call(w.c.db, q);
    }) as any;
    const r = await w.req('/waitlist', { cookie, body: { email: 'ada@example.com' } });
    w.c.db.one = own;
    said.mockRestore();
    await w.c.idle();
    expect(r.status).toBe(500);
    expect(r.text).not.toContain('odd');
    const f = await faults(w.c);
    expect(f).toMatchObject({ today: 1, list: [{ side: 'api', place: '/v1/waitlist' }] });
    expect(f.list[0]!.kind).toMatch(/^RangeError /);
    expect(JSON.stringify(f)).not.toContain('ada');
  });
  it('takes a page’s report and nothing a page could hide in it', async () => {
    const w = await make();
    await w.req('/faults', { body: { place: '/app/decisions/evt_01abc', kind: 'TypeError main-3f.js:12' } });
    await w.req('/faults', { body: { place: '/play', kind: 'my password is hunter2' } });
    await w.req('/faults', { body: { place: '/connect', kind: 'TypeError main-3f.js:1:4821' } });
    expect((await faults(w.c)).list.map((f) => [f.side, f.place, f.kind]).sort()).toEqual([
      ['browser', '/app/decisions/:id', 'TypeError main-3f.js:12'],
      ['browser', '/connect', 'TypeError main-3f.js:1:4821'],
      ['browser', '/play', 'Error'],
    ]);
    let slow = 0;
    for (let i = 0; i < 20; i++)
      if ((await w.req('/faults', { body: { place: '/', kind: 'Error' } })).status === 429) slow++;
    expect(slow).toBeGreaterThan(0);
  });
});
