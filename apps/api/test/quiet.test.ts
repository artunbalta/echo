import { afterEach, describe, expect, it, vi } from 'vitest';
import { sql } from '@forenod/db';
import { fridayLetter, fridayOf, rowsOf, wordsOf } from '../src/friday.ts';
import { DAY, world, type World } from './help.ts';
import { LAYOUT, TEST_NOW, ask, claude, codex, lend, loans, team, yes, type Person } from './lend.help.ts';

// The first two weeks of a lent echo: it guesses, seals and says nothing, and its owner settles everything. So the score is there before
// anybody's agent goes by it.
let w: World;
afterEach(async () => {
  vi.restoreAllMocks();
  await w?.done();
});
const echo = async (p: Person, l = 'en') => (await w.req(`/echo?lang=${l}`, { cookie: p.cookie })).json;
const put = (b: object, cookie: string) => w.req('/echo', { cookie, method: 'PATCH', body: b });
const settle = (p: Person, id: string, option: string) =>
  w.req(`/echo/asked/${id}`, { cookie: p.cookie, body: { option } });
const loan = () => w.c.db.one(sql`select * from loans`) as Promise<any>;

describe('the first two weeks of a lent echo', () => {
  it('it only keeps score, unless its owner has said otherwise', async () => {
    w = await world();
    const t = await team(w);
    const { quiet: _, ...plain } = yes({ everyone: true });
    expect((await w.req('/echo', { cookie: t.bora.cookie, body: plain })).status).toBe(200);
    const l = await loan();
    expect(new Date(l.quiet_until).getTime() - w.clock.t).toBe(14 * DAY);
    const e = await echo(t.bora);
    expect(e.loan).toMatchObject({ quiet: true, rests: false, quiet_until: l.quiet_until.toISOString() });
    expect(e.terms.lines[1]).toMatch(
      /^Unless you say otherwise, it only keeps score for the first two weeks/,
    );
    const page = (await w.req('/team', { cookie: t.boss.cookie })).json.echoes.all[0];
    expect(page).toMatchObject({ handle: 'bora', paused: false, quiet_until: l.quiet_until.toISOString() });
  });

  it('whoever asks cannot tell what it would have said, nor whether it was sure', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true });
    const sure = await ask(w, t.ece),
      blank = await ask(w, t.ece, LAYOUT);
    const bare = ({ seal_id: _s, sealed: _c, ...x }: typeof sure) => x;
    expect(bare(sure)).toEqual(bare(blank));
    expect(sure).toMatchObject({
      as: 'bora',
      answer: 'wait',
      why: expect.stringMatching(/^For now the echo of bora only keeps score/),
      next: expect.stringMatching(/^The question has gone to bora\. Do not say or guess/),
    });
    expect(sure.take ?? sure.p ?? sure.sure).toBeUndefined();
    // a small one they decide themselves, as before it was lent
    const small = await ask(w, t.can, { title: 'A test for the typo?', stakes: 'low' }, codex, 'tr');
    expect(small).toMatchObject({ answer: 'your_call', why: expect.stringMatching(/yalnız puan tutuyor/) });
    // and nothing of it goes to anybody but its owner: not in the team's list, not in the record of whoever asked
    for (const p of [t.ece, t.boss])
      expect(JSON.stringify((await w.req('/team', { cookie: p.cookie })).json)).not.toMatch(/would/);
    const told = await w.c.db.all(
      sql`select data from events where user_id = ${t.ece.u.id} and type = 'mcp.question'`,
    );
    expect(told.map((x) => Object.keys(x.data).sort())).toEqual([
      ['asked_echo', 'fork', 'options'],
      ['asked_echo', 'fork', 'options'],
    ]);
  });

  it('everything goes to its owner, who hears what it would have said once they have chosen', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true });
    await ask(w, t.ece);
    w.clock.t += 60_000;
    await ask(w, t.ece, LAYOUT);
    const before = await echo(t.bora);
    expect(before.waiting).toBe(2);
    for (const a of before.asked)
      expect(a).toMatchObject({
        state: 'waits',
        quiet: true,
        open: true,
        said: null,
        would: null,
        you: null,
      });
    expect(
      (await w.req(`/echo/asked/${before.asked[1].id}/look`, { cookie: t.bora.cookie, body: {} })).json.error,
    ).toBe('nothing_said');
    // the guess, and that it would have been given, were sealed when it was asked
    const seals = await w.c.db.all(
      sql`select payload, opened_at from seals where kind = 'lent' order by created_at`,
    );
    expect(seals.map((s) => [s.payload.would, s.payload.recommendation, s.opened_at])).toEqual([
      [true, 'ask', null],
      [false, 'ask', null],
    ]);
    const [blank, sure] = before.asked;
    expect((await settle(t.bora, sure.id, 'b')).json).toEqual({
      hit: false,
      said: null,
      would: 'Write the test first',
    });
    expect((await settle(t.bora, blank.id, 'a')).json).toEqual({ hit: null, said: null, would: null });
    const after = await echo(t.bora);
    expect(after.asked.map((a: any) => [a.you, a.would, a.said])).toEqual([
      ['Tabs', null, null],
      ['Ship it and test later', 'Write the test first', null],
    ]);
    // whoever asked hears the choice, and still not what the echo would have said
    const heard = await loans.heard(w.c, t.ece.u, claude);
    expect(heard.sort((a, b) => (a.title < b.title ? 1 : -1))).toEqual([
      { as: 'bora', title: LAYOUT.title, they_chose: 'Tabs' },
      { as: 'bora', title: TEST_NOW.title, they_chose: 'Ship it and test later' },
    ]);
  });

  it('in the game it is said the same way', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true });
    await ask(w, t.ece);
    const g = (await w.req('/game/sessions', { cookie: t.bora.cookie, body: { kind: 'turn', lang: 'en' } }))
      .json;
    expect(g.next).toMatchObject({ title: TEST_NOW.title, taken: false, lent: { by: 'Ece', quiet: true } });
    const a = (
      await w.req('/game/choices', {
        cookie: t.bora.cookie,
        body: { session: g.session, seal: g.next.sealed.id, option: 'a' },
      })
    ).json;
    expect(a.result).toBe('Your echo would have said the same. Their agent will hear what you chose.');
    expect(a.done.turn.lent).toEqual({ asked: 1, said: 1, same: 1, would: 1 });
  });

  it('after the two weeks it answers, and the checks it has had count towards its first ten', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true });
    for (let i = 0; i < 9; i++) {
      w.clock.t += 60_000;
      await ask(w, t.ece, { title: `Cover part ${i} with a test now?` });
    }
    const [first] = (await echo(t.bora)).asked.slice(-1);
    for (const a of (await echo(t.bora)).asked.slice(0, -1)) await settle(t.bora, a.id, 'a');
    w.clock.t += 14 * DAY;
    expect((await echo(t.bora)).loan).toMatchObject({ quiet: false });
    // one more goes to its owner whatever the lot says, and then the lot decides: one in five
    const lot = vi.spyOn(Math, 'random').mockReturnValue(0.21);
    const st = async (i: number) => {
      w.clock.t += 60_000;
      const r = await ask(w, t.ece, { title: `Cover part ${i} with a test now?` });
      expect(r, `${i}`).toMatchObject({ answer: 'take', take: 'Write the test first' });
      return (await w.c.db.one(
        sql`select status from questions where data->>'title' = ${`Cover part ${i} with a test now?`}`,
      ))!.status;
    };
    expect([await st(20), await st(21)]).toEqual(['open', 'kept']);
    lot.mockReturnValue(0.19);
    expect(await st(22)).toBe('open');
    // asked again, the one nobody has settled says what it said then: nothing
    const again = await ask(w, t.can, { title: 'Cover part 0 with a test now?' });
    expect(again).toMatchObject({ answer: 'wait', why: expect.stringMatching(/only keeps score/) });
    expect((await echo(t.bora)).asked.find((a: any) => a.id === first.id && a.open)).toBeTruthy();
  });

  it('to answer sooner takes the yes once more, to fall silent again takes nothing', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true });
    const end = async () => new Date((await loan()).quiet_until).getTime();
    const was = await end();
    w.clock.t += 2 * DAY;
    // saying the same again does not start the two weeks over
    expect((await put({ quiet: true }, t.bora.cookie)).status).toBe(200);
    expect(await end()).toBe(was);
    expect((await put({ quiet: false }, t.bora.cookie)).json.error).toBe('sign_in_again');
    const now = await w.signIn('bora@acme.test');
    expect((await put({ quiet: false }, now)).json.error).toBe('yes_needed');
    expect((await ask(w, t.ece)).answer).toBe('wait');
    expect((await put({ quiet: false, yes: true, terms: loans.LENDING }, now)).status).toBe(200);
    expect((await ask(w, t.ece, { title: 'Cover the tax with a test now?' })).answer).toBe('take');
    expect(await end()).toBe(w.clock.t);
    // and back: from that moment nobody is told anything, not even what had been said before
    expect((await put({ quiet: true }, t.bora.cookie)).status).toBe(200);
    expect((await end()) - w.clock.t).toBe(14 * DAY);
    expect((await ask(w, t.can, { title: 'Cover the tax with a test now?' })).answer).toBe('wait');
    const yeses = await w.c.db.all(
      sql`select type, data from events where user_id = ${t.bora.u.id} and type like 'consent.%' and data->>'what' = 'echo' order by n`,
    );
    expect(yeses.map((x) => [x.type, x.data.quiet])).toEqual([
      ['consent.granted', true],
      ['consent.revoked', true],
      ['consent.granted', false],
      ['consent.revoked', true],
    ]);
    // an admin cannot do it for them
    expect(
      (await put({ quiet: false, yes: true, terms: 1 }, await w.signIn('deniz@acme.test'))).json.error,
    ).toBe('no_loan');
  });

  it('the Friday page counts what it would have said, calls it that, and the letter says it only kept score', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { everyone: true, quiet: true, shows: true });
    for (const [x, option] of [
      ['tax', 'a'],
      ['basket', 'a'],
      ['stock', 'b'],
    ] as const) {
      w.clock.t += 60_000;
      await ask(w, t.ece, { title: `Cover the ${x} with a test now?` });
      await settle(t.bora, (await echo(t.bora)).asked[0].id, option);
    }
    w.clock.t += 60_000;
    await ask(w, t.ece, LAYOUT);
    const f = await fridayOf(w.c, t.boss.u);
    const e = f.echoes[0]!;
    expect(e.week).toMatchObject({ asked: 4, guessed: 0, quiet: 4, would: 3, wait: 4, off: 0 });
    expect(e.week.checked).toMatchObject({ n: 3, right: 2 });
    expect(e.week.beside).toEqual({ n: 3, echo: 2, agent: 1 });
    expect(e.wrong).toEqual([
      expect.objectContaining({ would: true, said: 'Write the test first', chose: 'Ship it and test later' }),
    ]);
    expect(rowsOf(e, 'en').find((r) => r.name === 'Would have answered')).toMatchObject({
      week: '3',
      all: '3',
    });
    expect(wordsOf(e, 'en', { at: w.clock.t, tz: f.tz })[0]).toMatch(
      /^For now it only keeps score: every question goes to Bora Şen/,
    );
    w.clock.t = Date.parse(f.page.to) + 60_000;
    await fridayLetter(w.c, t.boss.u.id, f.page.id);
    const mail = (await w.c.db.one(
      sql`select * from outbox where kind = 'friday' order by created_at desc limit 1`,
    ))!;
    expect(mail.subject).toBe('Friday: asked 4 times, and only keeping score');
    expect(mail.html).toMatch(/It would have said: Write the test first/);
    expect(mail.html).toMatch(/Would have answered/);
  });
});
