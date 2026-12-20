import { createHash } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { act, itemOf } from '@forenod/game';
import { verifyExport } from '@forenod/record';
import { REVIEW_KINDS } from '@forenod/taxonomy/reviews.ts';
import { forks, loadUser } from './forks.help.ts';
import { DAY, round, sameEvening, world, type World } from './help.ts';

// The reviews here are invented, and so are the people.

const open: World[] = [];
const make = async (): Promise<World> => {
  const w = await world();
  open.push(w);
  return w;
};
afterAll(async () => {
  for (const w of open) await w.done();
});
sameEvening();
const app = { id: 'cl_1', name: 'Test agent' };
const key = (s: string): string => createHash('sha256').update(`github:${s}`).digest('hex').slice(0, 24);
interface One {
  kind: string;
  way: 'a' | 'b';
  days?: number;
  because?: string;
  on?: string;
  project?: string;
}
/** So many of each, a few days apart. */
const past = (w: World, all: One[], from = 'x') =>
  all.map((x, i) => ({
    key: key(`${from}:${i}`),
    kind: x.kind,
    way: x.way,
    at: new Date(w.clock.t - (x.days ?? 3 + i * 4) * DAY).toISOString(),
    project: x.project ?? 'acme/shop',
    on: x.on ?? 'Refunds for half an order',
    ...(x.because ? { because: x.because } : {}),
  }));
const many = (kind: string, way: 'a' | 'b', n: number): One[] =>
  Array.from({ length: n }, () => ({ kind, way }));
/** Somebody who asks for tests and for a way back, and lets names go. A year of it: fewer say too little to choose for them. */
const TESTER: One[] = [
  ...many('tests', 'a', 16),
  ...many('edges', 'a', 14),
  ...many('way_back', 'a', 10),
  ...many('names', 'b', 6),
  ...many('later', 'a', 9),
  ...many('verdict', 'a', 10),
  ...many('explain', 'a', 8),
];
/** Somebody who keeps it small and lets the rest wait. */
const QUICK: One[] = [
  ...many('simple', 'a', 14),
  ...many('tests', 'b', 8),
  ...many('later', 'b', 12),
  ...many('edges', 'b', 6),
  ...many('verdict', 'b', 8),
];
const TEST_NOW: forks.ForkIn = {
  title: 'Cover the refund with a test now?',
  situation: 'The refund code is written and works when tried by hand.',
  options: [
    { label: 'Write the test first', for: ['proof', 'safety'], against: ['speed'] },
    { label: 'Ship it and test later', for: ['speed', 'today'], against: ['proof'] },
  ],
  at_once: 'nothing',
  affects_others: true,
};
const send = (w: World, token: string, choices: unknown[], o: object = {}) =>
  w.req('/learn', { token, body: { source: 'github', v: 1, choices, ...o } });
const person = async (w: World, email = 'senior@example.com') => {
  const cookie = await w.signIn(email);
  const { token } = await w.device(cookie);
  return { cookie, token, u: await loadUser(w, email) };
};

describe('learning from somebody’s own past reviews', () => {
  it('takes each remark once, says how many, and lists them in plain words', async () => {
    const w = await make();
    const { token, cookie } = await person(w);
    const rows = past(w, [
      { kind: 'tests', way: 'a', because: 'because this broke twice last year' },
      { kind: 'names', way: 'b' },
    ]);
    expect((await send(w, token, rows)).json).toEqual({ taken: 2, known: 0, left: 0, total: 2, teaching: 2 });
    // from another computer, or on another day, nothing is learnt twice
    expect((await send(w, token, rows)).json).toMatchObject({ taken: 0, known: 2, total: 2 });
    const l = (await w.req('/learn', { cookie })).json;
    expect(l).toMatchObject({ total: 2, teaching: 2, words: 1 });
    expect(l.rows[0]).toMatchObject({
      title: 'A change came without a test',
      chose: 'Ask for a test first',
      because: 'because this broke twice last year',
      project: 'acme/shop',
      on: 'Refunds for half an order',
      used: true,
    });
    const tr = (await w.req('/learn?lang=tr', { cookie })).json;
    expect(tr.rows[0]).toMatchObject({ title: 'Bir değişiklik testsiz geldi', chose: 'Önce test iste' });
  });
  it('leaves out what it has no rule for, what is too old and what has not happened yet', async () => {
    const w = await make();
    const { token } = await person(w);
    const r = await send(
      w,
      token,
      past(w, [
        { kind: 'tests', way: 'a' },
        { kind: 'mood', way: 'a' },
        { kind: 'tests', way: 'a', days: 365 * 6 },
        { kind: 'tests', way: 'a', days: -3 },
      ]),
    );
    expect(r.json).toMatchObject({ taken: 1, left: 3, total: 1 });
    expect((await send(w, token, past(w, TESTER), { v: 99 })).json.error).toBe('rules');
    expect((await send(w, token, [{ ...past(w, TESTER)[0], key: 'short' }])).status).toBe(400);
    expect((await w.req('/learn', { body: { source: 'github', v: 1, choices: [] } })).status).toBe(401);
  });
  it('takes secrets out of whatever words came along, also when the command line did not', async () => {
    const w = await make();
    const { token, cookie } = await person(w);
    await send(
      w,
      token,
      past(w, [
        {
          kind: 'secure',
          way: 'a',
          on: 'Rotate ghp_abcdefghijklmnopqrstuvwxyz0123456789 today',
          because: 'because ada@example.com could read it with sk_' + 'live_abcdefghijklmnopqrstuvwx',
        },
      ]),
    );
    const l = JSON.stringify((await w.req('/learn', { cookie })).json);
    expect(l).not.toMatch(/ghp_|sk_live|ada@/);
    expect(l).toMatch(/Rotate/);
  });
  it('moves the point: what they asked for before is what they would choose now', async () => {
    const w = await make();
    const a = await person(w, 'a@example.com');
    const b = await person(w, 'b@example.com');
    const sure = async (u: typeof a.u) => {
      const { est } = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
      const x = { ...TEST_NOW, text: TEST_NOW.situation, situation: forks.situationOf(TEST_NOW) };
      return act(itemOf('x', x), est).probs.a!;
    };
    expect(await sure(a.u)).toBeCloseTo(0.5, 1);
    await send(w, a.token, past(w, TESTER));
    await send(w, b.token, past(w, QUICK));
    expect(await sure(a.u)).toBeGreaterThan(0.62);
    expect(await sure(b.u)).toBeLessThan(0.38);
    // and it is said as what it is
    const d = await forks.decide(w.c, a.u, app, TEST_NOW, 'en');
    expect(d).toMatchObject({ answer: 'take', take: 'Write the test first' });
    const you = (await w.req('/you', { cookie: a.cookie })).json;
    expect(you.counts).toMatchObject({ scenes: 0, forks: 0 });
    expect(you.counts.past).toBeGreaterThan(30);
    expect(JSON.stringify(you.portrait)).toContain('Finish it before it goes in');
    const tr = JSON.stringify((await w.req('/you?lang=tr', { cookie: a.cookie })).json.portrait);
    expect(tr).toContain('Girmeden önce bitir');
    expect(tr).not.toContain('Finish it before it goes in');
  });
  it('asking for something is what most remarks do, so letting it go says more', async () => {
    const w = await make();
    const a = await person(w, 'a@example.com');
    const b = await person(w, 'b@example.com');
    const off = async (u: typeof a.u) => {
      const { est } = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
      const x = { ...TEST_NOW, text: TEST_NOW.situation, situation: forks.situationOf(TEST_NOW) };
      return Math.abs(act(itemOf('x', x), est).probs.a! - 0.5);
    };
    await send(w, a.token, past(w, many('tests', 'a', 4)));
    await send(w, b.token, past(w, many('tests', 'b', 4)));
    expect(await off(b.u)).toBeGreaterThan(1.5 * (await off(a.u)));
  });
  it('says how little it has when it is too little to choose for them', async () => {
    const w = await make();
    const { token, u } = await person(w);
    await send(w, token, past(w, many('tests', 'a', 3)));
    const r = await forks.decide(w.c, u, app, TEST_NOW, 'en');
    expect(r.answer).toBe('ask');
    expect(r.why).toMatch(/0 questions so far, and 3 choices were read out of their past reviews/);
  });
  it('never touches what is allowed without asking', async () => {
    const w = await make();
    const { token, cookie, u } = await person(w);
    for (let i = 0; i < 6; i++) await round(w, token, 'git.push', i % 2 ? 'approved' : 'rejected');
    const of = async () => {
      const kn = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
      return JSON.stringify([kn.person, kn.k, kn.post, kn.plain]);
    };
    const was = await of();
    const before = (await w.req('/overview', { cookie })).json.standings;
    await send(w, token, past(w, QUICK));
    expect((await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id))).past).toBeGreaterThan(30);
    expect(await of()).toBe(was);
    expect((await w.req('/overview', { cookie })).json.standings).toEqual(before);
  });
  it('can be taken back: one, the words, or all of it, and the point goes back to where it was', async () => {
    const w = await make();
    const { token, cookie, u } = await person(w);
    const at = async () => JSON.stringify((await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id))).est.traits);
    const empty = await at();
    await send(
      w,
      token,
      past(w, [...TESTER, { kind: 'explain', way: 'a', because: 'because nobody will remember' }]),
    );
    expect(await at()).not.toBe(empty);
    const l = (await w.req('/learn', { token })).json;
    expect((await w.req(`/learn/${l.rows[0].id}`, { method: 'DELETE', token })).json).toEqual({ gone: 1 });
    expect((await w.req(`/learn/${l.rows[0].id}`, { method: 'DELETE', token })).status).toBe(404);
    expect((await w.req('/learn/words', { method: 'DELETE', cookie })).json).toEqual({ gone: 1 });
    expect((await w.req('/learn', { cookie })).json).toMatchObject({ words: 0, total: l.total - 1 });
    expect((await w.req('/learn', { method: 'DELETE', cookie })).json).toEqual({ gone: l.total - 1 });
    expect((await w.req('/learn', { cookie })).json).toMatchObject({ total: 0, rows: [] });
    expect(await at()).toBe(empty);
  });
  it('keeps counts in the record and nothing that was said, and the export still checks out', async () => {
    const w = await make();
    const { token, cookie, u } = await person(w);
    await send(
      w,
      token,
      past(w, [
        { kind: 'tests', way: 'a', because: 'because the harbour froze over', on: 'Winter timetable' },
      ]),
    );
    const ev = await w.c.db.as(u.id, (t) =>
      t.all(sql`select type, data from events where user_id = ${u.id} and type like 'learn.%'`),
    );
    expect(ev).toEqual([
      { type: 'learn.taken', data: { from: 'github', n: 1, kinds: { tests: 1 }, words: 1, rules: 1 } },
    ]);
    const ex = (await w.req('/record/export', { cookie })).text;
    const beside = ex
      .split('\n')
      .filter((x) => x.includes('"what":"past"'))
      .map((x) => JSON.parse(x));
    expect(beside).toMatchObject([
      {
        kind: 'beside',
        from: 'github',
        about: 'A change came without a test',
        chose: 'Ask for a test first',
        because: 'because the harbour froze over',
        on: 'Winter timetable',
      },
    ]);
    expect((await verifyExport(ex)).ok).toBe(true);
    await w.req('/learn', { method: 'DELETE', cookie });
    expect((await w.req('/record/export', { cookie })).text).not.toMatch(/harbour|Winter/);
  });
  it('is nobody else’s to read or delete, and goes with the account', async () => {
    const w = await make();
    const a = await person(w, 'a@example.com');
    const b = await person(w, 'b@example.com');
    await send(w, a.token, past(w, many('tests', 'a', 3)));
    const id = (await w.req('/learn', { cookie: a.cookie })).json.rows[0].id;
    expect((await w.req('/learn', { cookie: b.cookie })).json.total).toBe(0);
    expect((await w.req(`/learn/${id}`, { method: 'DELETE', cookie: b.cookie })).status).toBe(404);
    // also when somebody asks the database itself
    expect(await w.c.db.as(b.u.id, (t) => t.all(sql`select id from learnt`))).toEqual([]);
    expect(await w.c.db.as(b.u.id, (t) => t.run(sql`delete from learnt`))).toBe(0);
    const { eraseUser } = await import('../src/index.ts');
    await eraseUser(w.c, a.u.id);
    expect(await w.c.db.all(sql`select id from learnt`)).toEqual([]);
  });
  it('waits while a sealed study runs', async () => {
    const w = await make();
    const { token, u } = await person(w);
    await w.c.db.run(
      sql`update users set settings = settings || '{"pilot": true}'::jsonb where id = ${u.id}`,
    );
    expect((await send(w, token, past(w, TESTER))).json.error).toBe('pilot');
  });
  it('reads every kind of remark the rules know', async () => {
    const w = await make();
    const { token } = await person(w);
    const r = await send(
      w,
      token,
      past(
        w,
        REVIEW_KINDS.flatMap((kind) => [
          { kind, way: 'a' as const },
          { kind, way: 'b' as const },
        ]),
      ),
    );
    expect(r.json).toMatchObject({ taken: REVIEW_KINDS.length * 2, left: 0 });
  });
});
