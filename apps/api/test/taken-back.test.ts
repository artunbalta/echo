import { afterAll, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { DAY, sameEvening, world, type World } from './help.ts';
import { LAYOUT, ask, lend, loans, signIn, team } from './lend.help.ts';
import * as dark from '../src/shadow.ts';
import { verifyExport } from '@forenod/record';
import { loadUser } from './forks.help.ts';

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
const lentOf = (w: World, user: string) =>
  w.c.db.all(sql`select * from questions where user_id = ${user} and kind = 'lent' order by created_at, id`);

describe('what was lent and is taken back', () => {
  it('somebody who is no longer named hears nothing more from it, also of what they had asked before', async () => {
    const w = await make();
    const t = await team(w);
    await lend(w, t.bora, { people: [t.ece.u.id, t.can.u.id] });
    expect((await ask(w, t.ece, LAYOUT)).answer).toBe('wait');
    expect((await ask(w, t.can, LAYOUT)).answer).toBe('wait');
    expect(
      (await w.req('/echo', { cookie: t.bora.cookie, method: 'PATCH', body: { people: [t.can.u.id] } }))
        .status,
    ).toBe(200);
    const [q] = await lentOf(w, t.bora.u.id);
    expect(
      (await w.req(`/echo/asked/${q!.id}`, { cookie: t.bora.cookie, body: { option: 'a' } })).status,
    ).toBe(200);
    expect(await loans.heard(w.c, t.ece.u, { id: 'cl_claude', name: 'Claude Code' })).toEqual([]);
    expect(await loans.heard(w.c, t.can.u, { id: 'cl_claude', name: 'Claude Code' })).toHaveLength(1);
  });
  it('a team of one goes with the account, and what it paid by goes too; one with others in it is handed on, and what they lent stands', async () => {
    const w = await make();
    const one = await signIn(w, 'one@alone.test', 'One');
    const org = (await w.req('/team', { cookie: one.cookie, body: { name: 'Alone' } })).json.id as string;
    await w.c.db.run(
      sql`insert into plans (owner, plan, status, cycle, seats, credit, trial_used, trial_payment) values (${org}, 'team', 'active', 'once', 75, 50000, true, 'pi_1')`,
    );
    const t = await team(w);
    await lend(w, t.bora, { everyone: true });
    await ask(w, t.ece, LAYOUT);
    const gone = { method: 'DELETE', body: { sure: 'delete everything' } };
    for (const p of [one, t.boss])
      expect((await w.req('/me', { cookie: p.cookie, ...gone })).status).toBe(200);
    expect(await w.c.db.all(sql`select owner from plans where owner = ${org}`)).toEqual([]);
    expect(await w.c.db.all(sql`select owner from plans where owner = ${t.org}`)).toHaveLength(1);
    expect((await lentOf(w, t.bora.u.id)).map((q) => q.status)).toEqual(['open']);
    expect(await w.c.db.all(sql`select status from loans`)).toEqual([{ status: 'on' }]);
  });
  it('a question too old to be put to its owner is put to them anew when it is asked again', async () => {
    const w = await make();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true });
    await ask(w, t.ece, LAYOUT);
    w.clock.t += 16 * DAY;
    expect((await ask(w, t.ece, LAYOUT)).answer).toBe('wait');
    const fresh = (await lentOf(w, t.bora.u.id)).filter(
      (q) => q.status === 'open' && new Date(q.created_at).getTime() > w.clock.t - loans.LENT.days * DAY,
    );
    expect(fresh).toHaveLength(1);
  });
});
describe('what is theirs is in their file, and goes with the switch', () => {
  it('a walk of their echo is in the file they take with them', async () => {
    const w = await make();
    const t = await team(w, { learnt: false });
    await w.req('/me/settings', {
      cookie: t.ece.cookie,
      method: 'PATCH',
      body: { settings: { echo_out: true } },
    });
    const at = new Date(w.clock.t).toISOString();
    await w.c.db.run(
      sql`insert into walks (id, user_id, client, state, place, room, cell, since, until, ended_at, seen, at) values ('wlk_1', ${t.ece.u.id}, 'Codex', 'back', 'Drurnscree', 'ABCDE', '8a2a1072b59ffff', ${at}, ${at}, ${at}, ${JSON.stringify({ met: [], said: ['Good morning.'] })}::jsonb, ${at})`,
    );
    const file = (await w.req('/record/export', { cookie: t.ece.cookie })).text;
    const walk = file
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .filter((l) => l.what === 'walk');
    expect(walk).toMatchObject([{ place: 'Drurnscree', client: 'Codex', seen: { said: ['Good morning.'] } }]);
    expect(verifyExport(file, w.c.keys, [])).toMatchObject({ ok: true });
    expect((await w.req('/record/export', { cookie: t.bora.cookie })).text).not.toContain('Good morning.');
  });
  it('the numbers of the question in the dark are in it too, with what they are, and no guess that was sealed because of them', async () => {
    const w = await make();
    const t = await team(w, { learnt: false });
    const { cookie } = t.ece;
    const says = (shadow: boolean) =>
      w.req('/me/settings', { cookie, method: 'PATCH', body: { settings: { shadow } } });
    const inFile = async (by: { cookie?: string; token?: string }) => {
      const file = (await w.req('/record/export', by)).text;
      expect(verifyExport(file, w.c.keys, [])).toMatchObject({ ok: true });
      expect(file).not.toContain('shadow-1');
      return file
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l))
        .filter((l) => l.what === 'shadow');
    };
    await says(true);
    expect(await inFile({ cookie })).toEqual([]);
    const sig = Array.from({ length: 64 }, (_, i) => i / 100);
    await w.req('/shadow', { cookie, body: { net: 'v1', sig, ticks: 9000 } });
    await w.c.db.run(
      sql`insert into questions (id, user_id, kind, data, client, created_at) values ('qst_dark', ${t.ece.u.id}, 'fork', '{}', 'Codex', ${new Date(w.clock.t).toISOString()})`,
    );
    const hidden = { payload: { kind: 'shadow-1' }, salt: 'x', commitment: 'y' } as unknown as dark.Dark;
    await w.c.db.as(t.ece.u.id, (x) =>
      dark.keep(x, t.ece.u.id, 'qst_dark', hidden, new Date(w.clock.t).toISOString()),
    );
    const [line] = await inFile({ cookie });
    expect(line).toMatchObject({ kind: 'beside', net: 'v1', ticks: 9000, sig });
    expect(line.about).toMatch(/^64 numbers .* nothing is done with them: .* not in this file\.$/);
    // the key of a computer, which an agent may hold, is told that there are some and not which
    const [told] = await inFile({ token: (await w.device(cookie)).token });
    expect(told).toMatchObject({ net: 'v1', ticks: 9000 });
    expect(told.sig).toBeUndefined();
    expect(told.about).toContain('in the file you take from your own page');
    expect(await inFile({ cookie: t.bora.cookie })).toEqual([]);
    await says(false);
    expect(await inFile({ cookie })).toEqual([]);
  });
  it('a guess in the dark that was on its way when they said no is not kept', async () => {
    const w = await make();
    const t = await team(w, { learnt: false });
    const id = 'qst_dark';
    await w.c.db.run(
      sql`insert into questions (id, user_id, kind, data, client, created_at) values (${id}, ${t.ece.u.id}, 'fork', '{}', 'Codex', ${new Date(w.clock.t).toISOString()})`,
    );
    const u = await loadUser(w, 'ece@acme.test');
    const hidden = { payload: { kind: 'shadow-1' }, salt: 'x', commitment: 'y' } as unknown as dark.Dark;
    await dark.switched(w.c, u, false);
    await w.c.db.as(u.id, (x) => dark.keep(x, u.id, id, hidden, new Date(w.clock.t).toISOString()));
    expect(await w.c.db.all(sql`select question from shadow_guesses`)).toEqual([]);
  });
});
