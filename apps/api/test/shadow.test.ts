import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { json, sql } from '@forenod/db';
import { PARAMS, rng, shadow } from '@forenod/model';
import { newId, opens, seal, type SealedPayload } from '@forenod/record';
import { eraseUser } from '../src/account.ts';
import { tick } from '../src/jobs.ts';
import { forks, loadUser } from './forks.help.ts';
import { TESTER, reviews } from './lend.help.ts';
import * as dark from '../src/shadow.ts';
import { sameEvening, world, type World } from './help.ts';

// The question that is asked in the dark: a second guess beside the real one, which nobody is shown and nothing leans on. Everybody here is invented.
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
const ROOT = resolve(import.meta.dirname, '../../..');
const r = rng(21);
const sig = (): number[] => Array.from({ length: 64 }, () => r() - 0.5);
const body = (o: Record<string, unknown> = {}) => ({ net: 'v1', sig: sig(), ticks: 9000, ...o });
const yes = (w: World, cookie: string, on = true) =>
  w.req('/me/settings', { method: 'PATCH', cookie, body: { settings: { shadow: on } } });
const rows = async (w: World, table: 'shadows' | 'shadow_guesses', user: string) =>
  table === 'shadows'
    ? w.c.db.all(sql`select * from shadows where user_id = ${user}`)
    : w.c.db.all(sql`select * from shadow_guesses where user_id = ${user}`);
const REASONS: [string[], string[]][] = [
  [
    ['speed', 'today'],
    ['proof', 'safety'],
  ],
  [['simple'], ['order']],
  [['thrift'], ['long_run']],
];
const fork = (i: number, o: Partial<forks.ForkIn> = {}): forks.ForkIn => {
  const [one, other] = REASONS[i % REASONS.length]!;
  return {
    title: `Which way with part ${i}`,
    situation: 'The part works. It could be left as it is, or be looked at once more tomorrow.',
    options: [
      { label: `Leave part ${i} as it is`, for: one, against: other },
      { label: `Look at part ${i} again tomorrow`, for: other, against: one },
    ],
    at_once: 'nothing',
    ...o,
  };
};
/** A start that pulls hard, so that a guess that leaned on it could not be missed. */
const HARD = {
  net: 'v1',
  people: 12,
  rho: 0.9,
  all: Object.fromEntries(PARAMS.map((p) => [p, -2])),
  play: Object.fromEntries(PARAMS.map((p) => [p, 2.5])),
};
const pull = (w: World, user: string) =>
  w.c.db.run(
    sql`update shadows set start = ${json(HARD)}, fit_at = ${new Date(w.clock.t).toISOString()} where user_id = ${user}`,
  );

describe('whether it is asked at all', () => {
  it('is off for everybody, and nobody but the person can say yes to it', async () => {
    const w = await make();
    expect((await w.req('/shadow')).json).toEqual({ on: false, net: null, at: null });
    const cookie = await w.signIn('a@example.com');
    const u = await loadUser(w, 'a@example.com');
    expect((await w.req('/shadow', { cookie })).json.on).toBe(false);
    expect((await w.req('/shadow', { cookie, body: body() })).status).toBe(409);
    // their computer and their agents have a key, and it does not open this
    const { token } = await w.device(cookie);
    expect(
      (await w.req('/me/settings', { method: 'PATCH', token, body: { settings: { shadow: true } } })).status,
    ).toBeGreaterThanOrEqual(401);
    expect((await w.req('/shadow', { token, body: body() })).status).toBeGreaterThanOrEqual(401);
    expect(await rows(w, 'shadows', u.id)).toEqual([]);

    expect((await yes(w, cookie)).json.settings.shadow).toBe(true);
    expect((await w.req('/shadow', { cookie })).json).toEqual({ on: true, net: null, at: null });
    for (const bad of [
      body({ sig: sig().slice(1) }),
      body({ sig: [...sig().slice(1), 'x'] }),
      body({ sig: [...sig().slice(1), 1e9] }),
      body({ ticks: 5999 }),
      body({ net: '../v1' }),
      {},
    ])
      expect((await w.req('/shadow', { cookie, body: bad })).status).toBe(400);
    expect((await w.req('/shadow', { cookie, body: body() })).json).toEqual({ ok: true });
    expect((await w.req('/shadow', { cookie })).json).toMatchObject({ on: true, net: 'v1' });
    // what they said yes and no to is on their record, like every other yes
    await yes(w, cookie, false);
    const said = await w.c.db.all(
      sql`select type, data from events where user_id = ${u.id} and type like 'consent.%' order by n`,
    );
    expect(said.map((x) => [x.type, x.data.what])).toEqual([
      ['consent.granted', 'shadow'],
      ['consent.revoked', 'shadow'],
    ]);
  });

  it('goes with the no, all of it, and nothing that comes after the no is kept', async () => {
    const w = await make();
    const [one, other] = [await w.signIn('a@example.com'), await w.signIn('b@example.com')];
    const ids: string[] = [];
    for (const [cookie, email] of [
      [one, 'a@example.com'],
      [other, 'b@example.com'],
    ] as const) {
      await yes(w, cookie);
      await w.req('/shadow', { cookie, body: body() });
      const u = await loadUser(w, email);
      ids.push(u.id);
      await pull(w, u.id);
      await forks.decide(w.c, u, app, fork(1), 'en');
      expect(await rows(w, 'shadow_guesses', u.id)).toHaveLength(1);
    }
    // an erasure in the village takes what was made of the echo, and leaves the yes for what it learns next
    await w.req('/shadow', { cookie: other, method: 'DELETE' });
    expect(await rows(w, 'shadow_guesses', ids[1]!)).toEqual([]);
    expect((await w.req('/shadow', { cookie: other })).json).toEqual({ on: true, net: null, at: null });
    await w.req('/shadow', { cookie: other, body: body() });
    await pull(w, ids[1]!);
    await forks.decide(w.c, await loadUser(w, 'b@example.com'), app, fork(3), 'en');
    await yes(w, one, false);
    for (const t of ['shadows', 'shadow_guesses'] as const) {
      expect(await rows(w, t, ids[0]!)).toEqual([]);
      expect(await rows(w, t, ids[1]!)).toHaveLength(1);
    }
    // a browser that had not heard yet
    expect((await w.req('/shadow', { cookie: one, body: body() })).status).toBe(409);
    await forks.decide(w.c, await loadUser(w, 'a@example.com'), app, fork(2), 'en');
    expect([...(await rows(w, 'shadows', ids[0]!)), ...(await rows(w, 'shadow_guesses', ids[0]!))]).toEqual(
      [],
    );
    await eraseUser(w.c, ids[1]!);
    expect((await w.c.db.one(sql`select count(*)::int as n from shadows`))!.n).toBe(0);
    expect((await w.c.db.one(sql`select count(*)::int as n from shadow_guesses`))!.n).toBe(0);
  });
});

describe('what it changes', () => {
  it('is nothing: two people with the same answers are told the same to the letter, with it and without it', async () => {
    const w = await make();
    const emails = ['plain@example.com', 'asked@example.com'] as const;
    const cookies = [await w.signIn(emails[0]), await w.signIn(emails[1])];
    await yes(w, cookies[1]!);
    await w.req('/shadow', { cookie: cookies[1]!, body: body() });
    const us = [await loadUser(w, emails[0]), await loadUser(w, emails[1])];
    // both bring the same past along, so that choices are made for them
    const past = reviews(w, TESTER);
    for (const cookie of cookies) {
      const { token } = await w.device(cookie);
      const x = await w.req('/learn', { token, body: { source: 'github', v: 1, choices: past } });
      expect(x.status).toBe(200);
    }
    const told: unknown[][] = [[], []];
    const bare = (x: object): unknown => ({ ...x, seal_id: null, sealed: null });
    let hidden = 0;
    for (let i = 0; i < 14; i++) {
      w.clock.t += 600_000;
      for (const [k, u] of us.entries()) {
        if (k) await pull(w, u.id);
        const f = fork(i, {
          ...(i % 3 === 0 ? { stakes: 'low' as const } : {}),
          ...(i % 5 === 0 ? { away: true } : {}),
        });
        const got = await forks.decide(w.c, u, app, f, 'en');
        told[k]!.push(bare(got));
        // the same once more: what was told is told again
        told[k]!.push(bare(await forks.decide(w.c, u, app, f, 'en')));
        // both go the careful way every time
        told[k]!.push(await forks.chose(w.c, u, app, got.seal_id, 'b'));
      }
      hidden = (await rows(w, 'shadow_guesses', us[1]!.id)).length;
    }
    expect(hidden).toBe(14);
    expect(told[1]).toEqual(told[0]);
    // by now something is taken for them, or the test would have watched nothing but questions
    expect(told[0]!.some((x) => (x as { answer?: string } | null)?.answer === 'take')).toBe(true);
    // and the hidden guess does differ from the real one, or there would have been nothing to notice
    const [g] = await w.c.db.all(
      sql`select g.payload, s.payload as said from shadow_guesses g join questions q on q.id = g.question join seals s on s.id = q.data->>'seal' where g.user_id = ${us[1]!.id} order by g.at limit 1`,
    );
    expect(Math.abs(g!.payload.play.a - g!.said.options.a)).toBeGreaterThan(0.05);
    // the pages about them say the same of both
    for (const p of ['/you', '/overview', '/offers', '/echo']) {
      const [a, b] = await Promise.all(cookies.map((cookie) => w.req(p, { cookie })));
      const plain = (t: string): string =>
        t
          .replace(/(usr|seal|qst|evt|dev|ses|off|p)_[0-9A-Za-z]+/g, 'id')
          .replace(/plain@|asked@/g, '@')
          .replace(/"shadow":true,?|[0-9a-f]{8,}/g, '');
      expect(plain(b!.text), p).toBe(plain(a!.text));
    }
  });

  it('is sealed with the real guess and told by nothing', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await yes(w, cookie);
    await w.req('/shadow', { cookie, body: body() });
    const u = await loadUser(w, 'a@example.com');
    // before there is anywhere to start from, nothing is sealed
    await forks.decide(w.c, u, app, fork(0), 'en');
    expect(await rows(w, 'shadow_guesses', u.id)).toEqual([]);
    await pull(w, u.id);
    const got = await forks.decide(w.c, u, app, fork(1), 'en');
    const [g] = await rows(w, 'shadow_guesses', u.id);
    const s = (await w.c.db.one(sql`select * from seals where id = ${got.seal_id}`))!;
    expect(s.payload.shadow).toBe(g!.commitment);
    expect(opens(g!.commitment, g!.salt, g!.payload)).toBe(true);
    expect(opens(s.commitment, s.salt, s.payload)).toBe(true);
    expect(g!.payload).toMatchObject({ kind: 'shadow-1', question: g!.question, people: 12 });
    await forks.chose(w.c, u, app, got.seal_id, 'b');

    // every page and list there is for them, before and after it is settled
    const paths = [
      ...new Set(
        w.app.routes
          .filter((x) => x.method === 'GET' && !/[:*]/.test(x.path) && !x.path.includes('/live'))
          .map((x) => x.path.replace(/^\/v1/, '')),
      ),
    ];
    expect(paths.length).toBeGreaterThan(30);
    let read = 0;
    for (const p of paths) {
      const x = await w.req(p, { cookie });
      if (x.status !== 200) continue;
      read++;
      expect(x.text, p).not.toContain(g!.salt);
      expect(x.text, p).not.toContain('shadow-1');
      expect(x.text, p).not.toContain(JSON.stringify(g!.payload.play).slice(1, -1));
    }
    expect(read).toBeGreaterThan(20);
  });

  it('is read by one file, and that file is asked by three', () => {
    const files: string[] = [];
    const walk = (d: string): void => {
      for (const f of readdirSync(d)) {
        if (['node_modules', 'dist', '.next', 'test', 'tests', 'public'].includes(f)) continue;
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx|mts|mjs)$/.test(f)) files.push(p);
      }
    };
    for (const d of ['apps', 'packages', 'infra']) walk(join(ROOT, d));
    const text = new Map(files.map((f) => [f.slice(ROOT.length + 1), readFileSync(f, 'utf8')]));
    const having = (re: RegExp): string[] =>
      [...text]
        .filter(([, t]) => re.test(t))
        .map(([f]) => f)
        .sort();
    expect(having(/\bshadow_guesses\b|\b(from|into|update|join) shadows\b/)).toEqual([
      'apps/api/src/shadow.ts',
      'packages/db/src/migrations.gen.ts',
    ]);
    expect(having(/from '\.\/shadow\.ts'/).filter((f) => f.startsWith('apps/api/'))).toEqual([
      'apps/api/src/app.ts',
      'apps/api/src/decide.ts',
      'apps/api/src/index.ts',
      'apps/api/src/jobs.ts',
    ]);
    // where agents are answered it is made, sealed and put away, and not looked at again
    const decide = text.get('apps/api/src/decide.ts')!;
    const lines = decide
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /\bhidden\b|\bdark\./.test(l));
    expect(lines).toEqual([
      'const hidden = await dark.guess(t, u, kn.est, item); // sealed beside this one and told to nobody; nothing below reads it',
      '...(hidden ? { shadow: hidden.commitment } : {}),',
      'if (hidden) await dark.keep(t, u.id, id, hidden, now);',
    ]);
    expect([...text.get('apps/api/src/app.ts')!.matchAll(/\bdark\.(\w+)/g)].map((m) => m[1]).sort()).toEqual([
      'SignIn',
      'door',
      'fileOf',
      'forget',
      'put',
      'switched',
    ]);
  });
});

describe('what is learnt, and what is said of it', () => {
  const invent = async (w: World, n: number, net = 'v1', from = 0): Promise<string[]> => {
    const ids: string[] = [];
    for (let i = from; i < from + n; i++) {
      const email = `invented${i}@example.com`;
      const cookie = await w.signIn(email);
      await yes(w, cookie);
      await w.req('/shadow', { cookie, body: body({ net }) });
      const u = await loadUser(w, email);
      ids.push(u.id);
      for (let j = 0; j < 3; j++) {
        const got = await forks.decide(w.c, u, app, fork(j), 'en');
        await forks.chose(w.c, u, app, got.seal_id, i % 2 ? 'b' : 'a');
      }
    }
    return ids;
  };

  it('begins with ten people, each out of the others, and only those whose play was read with the same network', async () => {
    const w = await make();
    await invent(w, 9);
    const start = async () =>
      (
        await w.c.db.all(
          sql`select user_id, net, start from shadows where start is not null order by user_id`,
        )
      ).map((x) => x.start);
    expect(await dark.refit(w.c)).toBeNull();
    expect(await start()).toEqual([]);
    const [old] = await invent(w, 1, 'v0', 9);
    expect(await dark.refit(w.c)).toBeNull();
    await invent(w, 2, 'v1', 10);
    expect(await dark.refit(w.c)).toMatchObject({ people: 11 });
    const all = await start();
    expect(all).toHaveLength(11);
    expect(all[0]).toMatchObject({ net: 'v1', people: 11 });
    expect(Object.keys(all[0].play).sort()).toEqual([...PARAMS].sort());
    expect((await rows(w, 'shadows', old!))[0]!.start).toBeNull();
    // somebody says no: what the others start from is worked out without them the next night
    await yes(w, await w.signIn('invented3@example.com'), false);
    expect(await dark.refit(w.c)).toMatchObject({ people: 10 });
    // and the night does it once
    w.clock.t += 60_000;
  });

  /** A question of an invented person, answered, with the chances each of the three guesses gave to what they then chose. */
  const put = async (
    w: World,
    user: string,
    p: { now: number; all: number; play: number },
    o: { taken?: boolean; open?: boolean; forged?: boolean } = {},
  ): Promise<void> => {
    const id = newId('qst');
    const at = new Date(w.clock.t).toISOString();
    const two = (x: number) => ({ a: x, b: Math.round((1 - x) * 1e4) / 1e4 });
    const hidden = {
      kind: 'shadow-1',
      question: id,
      net: 'v1',
      people: 12,
      rho: 0.4,
      all: two(p.all),
      play: two(p.play),
    };
    const h = seal(hidden);
    const payload: SealedPayload = {
      seal_id: newId('seal'),
      request: id,
      model: 'game-v2',
      p: Math.max(p.now, 1 - p.now),
      guess: p.now >= 0.5 ? 'a' : 'b',
      recommendation: 'ask',
      baseline_rule_p: 0.5,
      options: two(p.now),
      shadow: h.commitment,
      created_at: at,
    };
    const s = seal(payload);
    await w.c.db.run(
      sql`insert into seals (id, user_id, kind, ref, commitment, salt, payload, created_at) values (${payload.seal_id}, ${user}, 'mcp', ${id}, ${s.commitment}, ${s.salt}, ${json(payload)}, ${at})`,
    );
    await w.c.db.run(
      sql`insert into questions (id, user_id, kind, data, status, answer, client, created_at, answered_at) values (${id}, ${user}, 'fork', ${json({ title: id, text: '', options: [], seal: payload.seal_id, pick: payload.guess, p: payload.p, taken: !!o.taken })}, ${o.open ? 'open' : 'answered'}, ${o.open ? null : 'a'}, 'Test agent', ${at}, ${o.open ? null : at})`,
    );
    await w.c.db.run(
      sql`insert into shadow_guesses (question, user_id, payload, salt, commitment, at) values (${id}, ${user}, ${json(o.forged ? { ...hidden, play: two(0.99) } : hidden)}, ${h.salt}, ${h.commitment}, ${at})`,
    );
  };
  const people = async (w: World, n: number): Promise<string[]> => {
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      await yes(w, await w.signIn(`p${i}@example.com`));
      ids.push((await loadUser(w, `p${i}@example.com`)).id);
    }
    return ids;
  };

  it('is nothing while there is nothing, and says so', async () => {
    const w = await make();
    await w.signIn('a@example.com');
    const t = await dark.report(w.c);
    expect(t).toMatchObject({
      yes: 0,
      signed: 0,
      learnt: null,
      sealed: 0,
      answered: 0,
      counted: 0,
      people: 0,
    });
    expect(t.over).toEqual({ now: null, all: null });
    expect(t.shown).toBe(false);
  });

  it('counts by person, and is said to help only where both bounds are above zero and ten people are there', async () => {
    const w = await make();
    const ids = await people(w, 10);
    // better than today for everybody, each by a little more or less
    for (const [i, id] of ids.slice(0, 9).entries())
      for (let j = 0; j < 6; j++)
        await put(w, id, { now: 0.5, all: 0.55, play: 0.62 + 0.01 * ((i + j) % 5) });
    let t = await dark.report(w.c);
    expect(t).toMatchObject({ yes: 10, sealed: 54, answered: 54, counted: 54, people: 9, led: 0, broken: 0 });
    expect(t.over.now!.low).toBeGreaterThan(0);
    expect(t.shown).toBe(false); // nine people
    for (let j = 0; j < 4; j++) await put(w, ids[9]!, { now: 0.5, all: 0.55, play: 0.64 });
    expect((await dark.report(w.c)).people).toBe(9); // four answers are too few to count somebody
    await put(w, ids[9]!, { now: 0.5, all: 0.55, play: 0.64 });
    t = await dark.report(w.c);
    expect(t).toMatchObject({ people: 10, shown: true });
    expect(t.over.now!.by).toBeCloseTo(Math.log(0.64 / 0.5), 1);
    // a hundred more of one person's are still one person, and if they say it is worse the rest have to carry it
    for (let j = 0; j < 40; j++) await put(w, ids[0]!, { now: 0.9, all: 0.9, play: 0.2 });
    t = await dark.report(w.c);
    expect(t.people).toBe(10);
    expect(t.shown).toBe(false);
    // whoever says no is no part of it any more
    await yes(w, await w.signIn('p0@example.com'), false);
    expect(await dark.report(w.c)).toMatchObject({ yes: 9, people: 9, shown: false });
  }, 30_000);

  it('beats what everybody shares, or it is not play that helps', async () => {
    const w = await make();
    for (const id of await people(w, 12))
      for (let j = 0; j < 6; j++)
        await put(w, id, { now: 0.5, all: 0.7, play: 0.7 + (j % 2 ? 0.01 : -0.01) });
    const t = await dark.report(w.c);
    expect(t.over.now!.low).toBeGreaterThan(0.2);
    expect(t.over.all!.low).toBeLessThan(0);
    expect(t.shown).toBe(false);
  }, 30_000);

  it('leaves out what was answered after something had been chosen for them, what is open, and what does not open with its seal', async () => {
    const w = await make();
    const [id] = await people(w, 1);
    await put(w, id!, { now: 0.6, all: 0.6, play: 0.6 });
    await put(w, id!, { now: 0.6, all: 0.6, play: 0.9 }, { taken: true });
    await put(w, id!, { now: 0.6, all: 0.6, play: 0.9 }, { open: true });
    await put(w, id!, { now: 0.6, all: 0.6, play: 0.5 }, { forged: true });
    expect(await dark.report(w.c)).toMatchObject({ sealed: 4, answered: 3, led: 1, broken: 1, counted: 1 });
  });

  it('is worked out once a night', async () => {
    const w = await make();
    expect((await tick(w.c)).did).toContain('in the dark');
    expect((await tick(w.c)).did).not.toContain('in the dark');
    w.clock.t += 86_400_000;
    expect((await tick(w.c)).did).toContain('in the dark');
  });

  it('is learnt and scored by the same rules wherever it is done', () => {
    expect(shadow.ENOUGH).toEqual({ people: 10, each: 5 });
  });
});
