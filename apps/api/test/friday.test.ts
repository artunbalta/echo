import { afterEach, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { tick } from '../src/index.ts';
import {
  countOf,
  fridayOf,
  momentOf,
  pageOf,
  rowsOf,
  wholeOf,
  wordsOf,
  type AskRow,
  type FridayEcho,
} from '../src/friday.ts';
import { settleAsk, lookAt } from '../src/lend.ts';
import { DAY, world, type World } from './help.ts';
import { LAYOUT, TEST_NOW, ask, codex, lend, refused, team, type Team } from './lend.help.ts';

let w: World;
afterEach(async () => w?.done());

describe('the week of a page', () => {
  const at = (s: string) => Date.parse(s);
  it('closes on a Friday at three, by the clock of the place', () => {
    const p = pageOf(at('2026-12-16T09:00:00Z'), 'Europe/Istanbul');
    expect(p.id).toBe('2026-12-18');
    expect(new Date(p.to).toISOString()).toBe('2026-12-18T12:00:00.000Z');
    expect(new Date(p.from).toISOString()).toBe('2026-12-11T12:00:00.000Z');
    expect(pageOf(p.to - 1, 'Europe/Istanbul').id).toBe('2026-12-18');
    expect(pageOf(p.to, 'Europe/Istanbul').id).toBe('2026-12-25');
  });
  it('goes by the hour on the wall when the clocks change', () => {
    // London put the clocks back on 25 October 2026, New York on 1 November
    expect(new Date(momentOf('2026-10-23', 15, 'Europe/London')).toISOString()).toBe(
      '2026-10-23T14:00:00.000Z',
    );
    expect(new Date(momentOf('2026-10-30', 15, 'Europe/London')).toISOString()).toBe(
      '2026-10-30T15:00:00.000Z',
    );
    const p = pageOf(at('2026-11-04T12:00:00Z'), 'America/New_York');
    expect((p.to - p.from) / 3_600_000).toBe(7 * 24 + 1);
    expect(new Date(momentOf('2026-12-18', 15, 'Pacific/Kiritimati')).toISOString()).toBe(
      '2026-12-18T01:00:00.000Z',
    );
    expect(new Date(momentOf('2026-12-18', 15, 'Pacific/Pago_Pago')).toISOString()).toBe(
      '2026-12-19T02:00:00.000Z',
    );
  });
});

const row = (x: Partial<AskRow>): AskRow => ({
  said: 'take',
  again: false,
  drawn: true,
  would: null,
  forgotten: false,
  ways: 2,
  pick: 'a',
  beside: 'b',
  answer: null,
  at: 10,
  looked: null,
  settled: null,
  ...x,
});
const times = (n: number, x: Partial<AskRow>): AskRow[] => Array.from({ length: n }, () => row(x));
describe('what is counted', () => {
  it('a question counts in the week it was asked, a check in the week it was settled', () => {
    const rows = [
      row({ at: 10, settled: 25, answer: 'a' }),
      row({ at: 22, settled: 27, answer: 'b' }),
      row({ at: 23 }),
    ];
    const first = countOf(rows, 0, 20),
      second = countOf(rows, 20, 40);
    expect([first.asked, first.checked.n, second.asked, second.checked.n, second.checked.right]).toEqual([
      1, 0, 2, 2, 1,
    ]);
    expect(second.beside).toEqual({ n: 2, echo: 1, agent: 1 });
    expect(second.open).toBe(1);
  });
  it('only what went to its owner as well and was settled blind says how good it is', () => {
    const c = countOf(
      [
        row({ settled: 12, answer: 'a' }),
        // looked at first, deleted, asked again, never picked: none of these is a check
        row({ settled: 12, answer: 'b', looked: 11 }),
        row({ settled: 12, answer: 'b', forgotten: true }),
        row({ settled: 12, answer: 'a', again: true }),
        row({ settled: 12, answer: 'b', drawn: false }),
        row({ said: 'wait', drawn: false, settled: 12, answer: 'a' }),
      ],
      0,
      20,
    );
    expect(c.checked).toMatchObject({ n: 1, right: 1 });
    expect(c.chosen).toEqual({ n: 1, right: 0 });
    expect(c.aside).toBe(2);
  });
  it('a question is taken off its owner only if it never reached them', () => {
    const c = countOf(
      [
        row({ drawn: true }),
        row({ drawn: false }),
        row({ drawn: true, again: true }),
        row({ said: 'own', again: true, drawn: false }),
        row({ said: 'wait', drawn: false }),
        row({ said: 'call', drawn: false }),
      ],
      0,
      20,
    );
    expect(c.off).toBe(3);
    expect([c.guessed, c.own, c.call, c.wait]).toEqual([3, 1, 1, 1]);
  });
  it('holds it against the agent alone over every question, the unsure ones too', () => {
    const sure = times(15, { settled: 12, answer: 'a' }).concat(
      times(3, { settled: 12, answer: 'b' }),
      times(36, { drawn: false }),
    );
    const unsure = times(10, { said: 'wait', drawn: false, settled: 12, answer: 'a' }).concat(
      times(10, { said: 'wait', drawn: false, settled: 12, answer: 'b' }),
    );
    const x = wholeOf([...sure, ...unsure], 20)!;
    // 54 sure ones of which 18 were checked: 12 of 18 better. 20 unsure ones: no better
    expect(x.by).toBeCloseTo((54 / 74) * (12 / 18), 6);
    expect(x.n).toBe(38);
    expect(x.say).toBe('over');
    expect(wholeOf(sure, 20)!.by).toBeCloseTo(12 / 18, 6);
    // none of the unsure ones settled yet: then nothing is said about the whole
    expect(wholeOf([...sure, row({ said: 'wait', drawn: false })], 20)).toBeNull();
    expect(wholeOf([], 20)).toBeNull();
  });
  it('counts what it would have said while it only kept score, and says that it said nothing', () => {
    const quiet = { said: 'wait' as const, would: true },
      blank = { said: 'wait' as const, would: false, drawn: false };
    const c = countOf(
      [
        ...times(6, { ...quiet, settled: 12, answer: 'a' }),
        ...times(2, { ...quiet, settled: 12, answer: 'b' }),
        row({ ...quiet, said: 'call' }),
        ...times(3, { ...blank, settled: 12, answer: 'a' }),
      ],
      0,
      20,
    );
    expect([c.asked, c.quiet, c.would, c.guessed, c.wait, c.call, c.off, c.open]).toEqual([
      12, 12, 9, 0, 11, 1, 0, 1,
    ]);
    expect(c.checked).toMatchObject({ n: 8, right: 6 });
    expect(c.beside).toEqual({ n: 8, echo: 6, agent: 2 });
  });
  it('what it would have said is a sort of its own when everything is put together: all of it was checked', () => {
    const x = wholeOf(
      [
        // two weeks of keeping score: every one of the sure ones settled
        ...times(20, { said: 'wait', would: true, settled: 12, answer: 'a' }),
        // then it answers: forty, of which eight were drawn
        ...times(8, { settled: 12, answer: 'a' }),
        ...times(32, { drawn: false }),
        ...times(10, { said: 'wait', would: false, drawn: false, settled: 12, answer: 'b' }),
        ...times(10, { said: 'wait', drawn: false, settled: 12, answer: 'b' }),
      ],
      20,
    )!;
    expect(x.n).toBe(48);
    expect(x.by).toBeCloseTo((20 + 40 - 20) / 80, 6);
  });
  it('says when it is too early, and when it adds too little', () => {
    const few = wholeOf(times(3, { settled: 12, answer: 'a' }), 20)!;
    expect(few.say).toBe('early');
    const flat = wholeOf(
      times(200, { settled: 12, answer: 'a', beside: 'a' }).concat(times(4, { settled: 12, answer: 'b' })),
      20,
    )!;
    expect(flat.say).toBe('under');
  });
});
describe('the sentences beside the numbers', () => {
  const echo = (rows: AskRow[], x: Partial<FridayEcho> = {}): FridayEcho => ({
    handle: 'bora',
    name: 'Bora',
    mine: false,
    paused: false,
    since: '2027-01-04T10:00:00.000Z',
    quiet_until: null,
    blind: false,
    week: countOf(rows, 0, 20),
    all: countOf(rows, 0, 20),
    whole: wholeOf(rows, 20),
    wrongs: 0,
    wrong: null,
    ...x,
  });
  it('a small number is called one, and nothing is called nothing', () => {
    expect(wordsOf(echo([]), 'en').join(' ')).toContain('no answer to check');
    expect(wordsOf(echo([row({})]), 'en').join(' ')).toContain('None of its answers has been checked yet');
    const five = wordsOf(
      echo([...times(5, { settled: 1, answer: 'a' }), ...times(2, { settled: 1, answer: 'b' })]),
      'en',
    );
    expect(five[0]).toBe(
      'Right 5 of the 7 times it was checked. That is a small number: the true share could be anywhere from 36% to 92%.',
    );
    const one = (answer: string, l: 'en' | 'tr'): string =>
      wordsOf(echo([row({ settled: 1, answer })]), l)[0]!;
    expect(one('a', 'en')).toMatch(/^Right the one time it was checked\. That is a small number: /);
    expect(one('b', 'en')).toMatch(/^Wrong the one time it was checked\. /);
    expect(one('a', 'tr')).toMatch(/^Denetlenen tek cevabını bildi\. Bu küçük bir sayı: /);
    const many = wordsOf(echo(times(40, { settled: 1, answer: 'a' })), 'en');
    expect(many[0]).not.toContain('small number');
    expect(many.at(-1)).toBe('That clears our own bar of 10 points.');
  });
  it('while it only keeps score the page says so, till when, and what it would have answered', () => {
    const e = echo(
      [
        ...times(5, { said: 'wait', would: true, settled: 1, answer: 'a' }),
        ...times(3, { said: 'wait', would: false, drawn: false }),
      ],
      { quiet_until: '2027-01-18T10:00:00.000Z' },
    );
    const at = (s: string) => ({ at: Date.parse(s), tz: 'Europe/London' });
    const now = wordsOf(e, 'en', at('2027-01-08T15:00:00Z'));
    expect(now[0]).toBe(
      'For now it only keeps score: every question goes to Bora, and nobody is told what it would have said. It starts to answer on 18 January.',
    );
    expect(now[1]).toMatch(/^Right 5 of the 5 times it was checked\. That is a small number: /);
    expect(wordsOf({ ...e, mine: true }, 'tr', at('2027-01-08T15:00:00Z'))[0]).toBe(
      'Şimdilik yalnız puan tutuyor: her soru sana gidiyor, ne diyeceği kimseye söylenmiyor. 18 Ocak günü cevap vermeye başlar.',
    );
    expect(wordsOf(e, 'en', at('2027-01-22T15:00:00Z'))[0]).toBe(
      'It only kept score when it was asked this week: those went to Bora, and nobody was told what it would have said.',
    );
    const rows = rowsOf(e, 'en');
    expect(rows.map((r) => [r.name, r.week])).toEqual([
      ['Asked', '8'],
      ['Answered', '0'],
      ['Would have answered', '5'],
      ['Taken off Bora', '0'],
      ['Passed on to Bora', '8'],
      ['Right', '5 / 5'],
      ['The agent alone', '0 / 5'],
    ]);
    // and of one that answers from the first day nothing of this is said
    expect(rowsOf(echo([row({})]), 'en').map((r) => r.name)).not.toContain('Would have answered');
  });
  it('says so when the agent alone did better, or knowing the person adds too little', () => {
    const worse = wordsOf(echo(times(40, { settled: 1, answer: 'b' })), 'en').join(' ');
    expect(worse).toContain('the agent alone matched Bora 100 points more often');
    expect(worse).toContain('adds too little to pay for');
  });
  it('shows no score of somebody in a sealed study', () => {
    const e = echo(times(5, { settled: 1, answer: 'a' }), { blind: true });
    expect(wordsOf(e, 'en')).toHaveLength(1);
    expect(rowsOf(e, 'en').map((r) => r.name)).toEqual([
      'Asked',
      'Answered',
      'Taken off Bora',
      'Passed on to Bora',
    ]);
  });
  it('is written in Turkish too', () => {
    const e = echo([...times(5, { settled: 1, answer: 'a' }), ...times(2, { settled: 1, answer: 'b' })]);
    expect(wordsOf(e, 'tr')[0]).toBe(
      'Denetlenen 7 cevabın 5 tanesini bildi. Bu küçük bir sayı: gerçek oran %36 ile %92 arasında herhangi bir yerde olabilir.',
    );
    expect(rowsOf(e, 'tr')).toHaveLength(6);
  });
});

// Monday 4 January 2027, ten in the morning in London, where everybody here works
const start = async (): Promise<Team> => {
  w = await world();
  const t = await team(w);
  expect((await lend(w, t.bora, { everyone: true })).status).toBe(200);
  return t;
};
const other = (i: number, x: object = {}) => ({
  ...TEST_NOW,
  title: `Cover part ${i} with a test now?`,
  ...x,
});
describe('the page of a team', () => {
  it('counts what was asked, answered, taken off and checked, and is the same for the letter', async () => {
    const t = await start();
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      w.clock.t += 60_000;
      await ask(w, t.ece, other(i));
      ids.push(
        (await w.c.db.one(
          sql`select id from questions where kind = 'lent' order by created_at desc, id desc limit 1`,
        ))!.id,
      );
    }
    w.clock.t += 60_000;
    await ask(w, t.can, { ...LAYOUT }, codex);
    const layout = (await w.c.db.one(sql`select id from questions where data->>'title' = ${LAYOUT.title}`))!
      .id;
    await settleAsk(w.c, t.bora.u, ids[0]!, 'a');
    await settleAsk(w.c, t.bora.u, ids[1]!, 'a');
    await settleAsk(w.c, t.bora.u, ids[2]!, 'b');
    await lookAt(w.c, t.bora.u, ids[3]!);
    await settleAsk(w.c, t.bora.u, layout, 'a');

    const open = await fridayOf(w.c, t.boss.u);
    expect(open.page).toMatchObject({ id: '2027-01-08', open: true });
    const e = open.echoes[0]!;
    expect(e.week).toMatchObject({ asked: 5, guessed: 4, wait: 1, off: 0, aside: 1, open: 0 });
    expect(e.week.checked).toMatchObject({ n: 3, right: 2 });
    expect(e.week.beside).toEqual({ n: 3, echo: 2, agent: 1 });
    expect(e.wrongs).toBe(1);
    // the one who runs the team is told that it was wrong once, and not about what
    expect(e.wrong).toBeNull();
    expect(JSON.stringify(open)).not.toContain('Cover part');
    expect(JSON.stringify(open)).not.toContain('Ece');
    // its owner reads all of it
    const own = (await fridayOf(w.c, t.bora.u)).echoes[0]!;
    expect(own.wrong).toEqual([
      expect.objectContaining({
        title: 'Cover part 2 with a test now?',
        said: 'Write the test first',
        chose: 'Ship it and test later',
      }),
    ]);
    // a teammate it is lent to sees how it does, and never what it got wrong
    expect((await fridayOf(w.c, t.ece.u)).echoes[0]).toMatchObject({ wrongs: 1, wrong: null });

    // Friday at three the page closes, and goes out once to whoever runs the team and whoever lends
    w.clock.t = Date.parse('2027-01-08T15:01:00Z');
    expect((await tick(w.c)).did.filter((d) => d === 'friday')).toHaveLength(2);
    expect((await tick(w.c)).did).not.toContain('friday');
    const mail = await w.c.db.all(
      sql`select recipient, subject, body, sent_at from outbox where kind = 'friday' order by recipient`,
    );
    expect(mail.map((m) => m.recipient)).toEqual(['bora@acme.test', 'deniz@acme.test']);
    expect(mail.map((m) => m.sent_at)).toEqual([null, null]);
    expect(mail[1]!.subject).toBe('Friday: the echo of Bora Şen answered 4 of 5');
    expect(mail[1]!.body).toContain('- Right: this week 2 / 3, since 4 January 2 / 3');
    expect(mail[1]!.body).toContain(
      'It turned out wrong once this week. Bora Şen hasn’t opened those to admins.',
    );
    expect(mail[1]!.body).not.toContain('Cover part');
    expect(mail[0]!.subject).toBe('Friday: your echo answered 4 of 5');
    expect(mail[0]!.body).toContain(
      '“Cover part 2 with a test now?” It said: Write the test first. You chose: Ship it and test later.',
    );
    // and the page it speaks of says the same now that it has closed
    const closed = await fridayOf(w.c, t.boss.u);
    expect(closed.page).toMatchObject({ id: '2027-01-08', open: false });
    expect(closed.echoes[0]!.week).toEqual(e.week);
    expect(closed.pages).toEqual(['2027-01-15', '2027-01-08']);
  });
  it('a page that has closed does not change when something is settled later', async () => {
    const t = await start();
    await ask(w, t.ece, other(1));
    const id = (await w.c.db.one(sql`select id from questions where kind = 'lent'`))!.id;
    w.clock.t = Date.parse('2027-01-11T10:00:00Z');
    await settleAsk(w.c, t.bora.u, id, 'b');
    const first = (await fridayOf(w.c, t.boss.u, '2027-01-08')).echoes[0]!,
      second = (await fridayOf(w.c, t.boss.u, '2027-01-15')).echoes[0]!;
    expect([first.week.asked, first.week.checked.n, first.wrongs]).toEqual([1, 0, 0]);
    expect([second.week.asked, second.week.checked.n, second.wrongs]).toEqual([0, 1, 1]);
    expect(await refused(fridayOf(w.c, t.boss.u, '2026-01-01'))).toBe('no_page');
    expect(await refused(fridayOf(w.c, t.boss.u, '2027-01-07'))).toBe('no_page');
  });
  it('an admin reads what it got wrong once its owner allows it, and never who asked', async () => {
    const t = await start();
    await ask(w, t.ece, other(1));
    const id = (await w.c.db.one(sql`select id from questions where kind = 'lent'`))!.id;
    await settleAsk(w.c, t.bora.u, id, 'b');
    expect((await fridayOf(w.c, t.boss.u)).echoes[0]!.wrong).toBeNull();
    await w.c.db.run(sql`update loans set shows = true`);
    const seen = await fridayOf(w.c, t.boss.u);
    expect(seen.echoes[0]!.wrong).toHaveLength(1);
    expect(JSON.stringify(seen)).not.toContain('Ece');
    expect((await fridayOf(w.c, t.can.u)).echoes[0]!.wrong).toBeNull();
  });
  it('shows somebody only what is theirs to see', async () => {
    w = await world();
    const t = await team(w);
    await lend(w, t.bora, { people: [t.ece.u.id] });
    await ask(w, t.ece, other(1));
    expect((await fridayOf(w.c, t.can.u)).echoes).toEqual([]);
    expect((await fridayOf(w.c, t.ece.u)).echoes).toHaveLength(1);
    expect((await fridayOf(w.c, t.boss.u)).echoes).toHaveLength(1);
    const stranger = await w.signIn('stranger@other.test');
    expect((await w.req('/team/friday', { cookie: stranger })).status).toBe(404);
    expect((await w.req('/team/friday')).status).toBe(401);
    const r = await w.req('/team/friday', { cookie: t.boss.cookie });
    expect(r.json.echoes[0].rows).toHaveLength(6);
    expect(r.json.echoes[0].words.length).toBeGreaterThan(0);
  });
  it('taking the echo back takes its numbers off every page', async () => {
    const t = await start();
    await ask(w, t.ece, other(1));
    expect((await fridayOf(w.c, t.boss.u)).echoes).toHaveLength(1);
    await w.req('/echo', { cookie: t.bora.cookie, method: 'DELETE' });
    expect((await fridayOf(w.c, t.boss.u)).echoes).toEqual([]);
    w.clock.t = Date.parse('2027-01-08T15:01:00Z');
    expect((await tick(w.c)).did).not.toContain('friday');
  });
  it('writes to nobody who wants no letters, tells once that nobody asks, and then keeps quiet', async () => {
    const t = await start();
    await w.c.db.run(
      sql`update users set settings = settings || '{"digest":"off"}' where id = ${t.bora.u.id}`,
    );
    w.clock.t = Date.parse('2027-01-08T15:01:00Z');
    await tick(w.c);
    const all = () =>
      w.c.db.all(sql`select recipient, subject, body from outbox where kind = 'friday' order by created_at`);
    expect((await all()).map((m) => [m.recipient, m.subject])).toEqual([
      ['deniz@acme.test', 'Friday: nobody asked this week'],
    ]);
    expect((await all())[0]!.body).toContain('CLAUDE.md or AGENTS.md');
    w.clock.t += 7 * DAY;
    await tick(w.c);
    expect(await all()).toHaveLength(1);
  });
  it(
    'a server that slept through Friday still writes on Saturday, and not a week later',
    {
      timeout: 20_000, // two teams made from nothing, one after the other
    },
    async () => {
      const t = await start();
      await ask(w, t.ece, other(1));
      w.clock.t = Date.parse('2027-01-09T12:00:00Z');
      await tick(w.c);
      expect(await w.c.db.all(sql`select 1 as x from outbox where kind = 'friday'`)).toHaveLength(2);
      await w.done();
      const s = await start();
      await ask(w, s.ece, other(1));
      w.clock.t = Date.parse('2027-01-11T12:00:00Z');
      await tick(w.c);
      expect(await w.c.db.all(sql`select 1 as x from outbox where kind = 'friday'`)).toHaveLength(0);
    },
  );
  it('keeps the score to itself while its owner is in a sealed study', async () => {
    const t = await start();
    await ask(w, t.ece, other(1));
    const id = (await w.c.db.one(sql`select id from questions where kind = 'lent'`))!.id;
    await settleAsk(w.c, t.bora.u, id, 'b');
    await w.c.db.run(sql`update users set settings = settings || '{"pilot":"p1"}' where id = ${t.bora.u.id}`);
    const e = (await fridayOf(w.c, t.boss.u)).echoes[0]!;
    expect(e).toMatchObject({ blind: true, wrongs: 0, wrong: null, whole: null });
    expect(e.week.checked).toEqual({ n: 1, right: 0, ci: null });
  });
});
