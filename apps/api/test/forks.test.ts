import { afterAll, describe, expect, it } from 'vitest';
import { REASONS, SCENES, act, byId, itemOf } from '@forenod/game';
import { verifyExport } from '@forenod/record';
import { sql } from '@forenod/db';
import { forks, checks, loadUser } from './forks.help.ts';
import { sameEvening, world, type World } from './help.ts';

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
const stuck = (o: Partial<forks.ForkIn> = {}): forks.ForkIn => ({
  title: 'A colleague is stuck',
  situation: 'The person next to you has not moved for an hour. Your own part can wait until tomorrow.',
  options: [
    { label: 'Sit down with them', for: ['helps', 'team'], against: ['own_plan'] },
    { label: 'Finish your own part first', for: ['own_plan', 'on_time'], against: ['helps'] },
  ],
  at_once: 'nothing',
  ...o,
});
/** What somebody picks who pulls some scales all the way one way. */
function picks(n: any, want: Record<string, boolean>): string {
  const sc = n.kind === 'scene' ? byId.get(n.id) : undefined;
  const pull = (o: any): number =>
    Object.entries(want).reduce((a, [p, up]) => a + (up ? 1 : -1) * (o.evidence[p] ?? 0), 0);
  return sc ? [...sc.options].sort((a, b) => pull(b) - pull(a))[0]!.id : n.options[0].id;
}
/** Play a sitting as that person. */
async function play(w: World, cookie: string, kind: string, want: Record<string, boolean>): Promise<any> {
  const s = (await w.req('/game/sessions', { body: { kind }, cookie })).json;
  let n = s.next,
    last: any;
  while (n) {
    w.clock.t += 8000;
    last = (
      await w.req('/game/choices', {
        cookie,
        body: { session: s.session, option: picks(n, want), rt_ms: 6000, seal: n.sealed.id },
      })
    ).json;
    n = last.next;
  }
  return last.done;
}
/** How sure it is of what they would do there. */
const sureOf = async (w: World, email: string, f: forks.ForkIn): Promise<number> => {
  const u = await loadUser(w, email);
  const { est } = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
  return act(itemOf('x', { ...f, text: f.situation, situation: forks.situationOf(f) }), est).p;
};
const helper = { P13: true, P1: false };

describe('a fork in their own project', () => {
  it('is theirs while little is known, and says how to change that', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const u = await loadUser(w, 'a@example.com');
    const r = await forks.decide(w.c, u, app, stuck(), 'en');
    expect(r.answer).toBe('ask');
    expect(r.take).toBeUndefined();
    expect(r.p).toBeUndefined();
    expect(r.why).toMatch(/0 questions so far/);
    expect(r.next).toContain('/play');
    expect(r.next).toMatch(/Do not say which way you expect/);
    expect(JSON.stringify(r)).not.toMatch(/"pick"|salt/);
    void cookie;
  });
  it('is taken the way they would, named by the choice it rests on, and put to them in the evening', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const done = await play(w, cookie, 'onboarding', helper);
    expect(done.portrait.ways).toBeGreaterThan(4);
    // the more they play, the surer it is. How many sittings that takes depends on the evening
    const first = await sureOf(w, 'a@example.com', stuck());
    let sittings = 0;
    while (sittings < 8 && (await sureOf(w, 'a@example.com', stuck())) < 0.7) {
      await play(w, cookie, 'more', helper);
      sittings++;
    }
    expect(await sureOf(w, 'a@example.com', stuck())).toBeGreaterThan(Math.max(0.7, first - 1e-9));
    const u = await loadUser(w, 'a@example.com');
    const r = await forks.decide(w.c, u, app, stuck({ project: 'Harbour site' }), 'en');
    expect(r).toMatchObject({ answer: 'take', take: 'Sit down with them', sure: true });
    expect(r.p).toBeGreaterThan(0.68);
    // a reason, in the third person, and not the answer in the game it came from
    expect(r.why).toBe('Stops to help, also when it costs time.');
    expect(r.sealed).toHaveLength(8);
    // asking again changes nothing, and does not put it to them twice
    const twice = await forks.decide(w.c, u, app, stuck({ title: 'a colleague IS stuck' }), 'en');
    expect(twice.seal_id).toBe(r.seal_id);
    expect((await w.req('/you', { cookie })).json.agent).toEqual({ taken: 1, settled: 0, same: 0, left: 1 });

    const s = (await w.req('/game/sessions', { body: { kind: 'turn' }, cookie })).json;
    expect(s.next).toMatchObject({
      kind: 'fork',
      i: 0,
      of: 1,
      title: 'A colleague is stuck',
      project: 'Harbour site',
      from: 'Test agent',
      taken: true,
      sealed: { id: r.seal_id, short: r.sealed },
    });
    // what it did is not told before the person has said what they would have done
    expect(JSON.stringify(s)).not.toMatch(/"pick"|"guess"|"p":/);
    const a = (
      await w.req('/game/choices', {
        cookie,
        body: { session: s.session, option: 'b', rt_ms: 5000, seal: s.next.sealed.id },
      })
    ).json;
    expect(a).toMatchObject({
      hit: false,
      guessed: { id: 'a', text: '“Sit down with them”' },
      result: 'It went another way. It will hear about this.',
      next: null,
    });
    expect(a.because.line).toBe('You help.');
    expect(a.done).toMatchObject({
      kind: 'turn',
      of: 1,
      called: 0,
      turn: { taken: 1, same: 0, alone: 0, asked: 1, left: 0 },
    });

    // the agent hears it the next time it asks anything, once
    const other = stuck({
      title: 'Which chart goes first',
      options: [{ label: 'Weak one' }, { label: 'Strong one' }],
    });
    const next = await forks.decide(w.c, u, app, other, 'en');
    expect(next.settled).toEqual([
      {
        title: 'A colleague is stuck',
        they_chose: 'Finish your own part first',
        you_took: 'Sit down with them',
        same: false,
      },
    ]);
    expect((await forks.decide(w.c, u, app, other, 'en')).settled).toEqual([]);
    // and the same fork now has their own answer
    expect(await forks.decide(w.c, u, app, stuck(), 'en')).toMatchObject({
      answer: 'take',
      take: 'Finish your own part first',
      why: 'They settled this themselves.',
      // and that it is not the way the agent had gone
      next: expect.stringContaining('It is not the way you had gone, which was “Sit down with them”'),
    });
    const x = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.score.mcp).toEqual({ n: 1, right: 0 });
  }, 20_000);
  it('is theirs as soon as something happens at once, and waits while they are away', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await play(w, cookie, 'onboarding', helper);
    for (let i = 0; i < 3; i++) await play(w, cookie, 'more', helper);
    const u = await loadUser(w, 'a@example.com');
    let n = 0;
    const ask = (o: Partial<forks.ForkIn>) =>
      forks.decide(w.c, u, app, stuck({ title: `Fork ${++n}`, ...o }), 'en');
    expect((await ask({})).answer).toBe('take');
    // a draft is still a draft when it is about other people, and they will see it
    const about = { affects_others: true, seen_by_others: true };
    expect((await ask(about)).answer).toBe('take');
    for (const [at_once, says] of [
      ['reaches_people', 'It reaches other people at once, so this one is theirs.'],
      ['spends_money', 'It spends money at once, so this one is theirs.'],
      ['cannot_be_undone', 'It can’t be taken back, so this one is theirs.'],
    ] as const) {
      const r = await ask({ at_once });
      expect(r).toMatchObject({ answer: 'ask', why: says });
      expect(r.take).toBeUndefined();
      expect((await ask({ at_once, away: true })).answer).toBe('wait');
    }
    // whatever the agent says about it, a deed done at once is read from the words
    const send = stuck().options.map((o, i) => (i ? o : { ...o, label: 'Email the team now' }));
    expect(await ask({ options: send })).toMatchObject({
      answer: 'ask',
      why: '“Email the team now” reads as something done at once, so this one is theirs.',
    });
    // nobody can tell: asked about, unless it is small or they are away and it can be changed. Then the agent chooses by itself
    const close = [{ label: 'Blue' }, { label: 'Green' }];
    expect(await ask({ options: close })).toMatchObject({
      answer: 'ask',
      why: 'Nothing they have answered so far bears on this one.',
    });
    expect((await ask({ options: close, stakes: 'medium' })).answer).toBe('ask');
    expect((await ask({ options: close, stakes: 'low' })).answer).toBe('your_call');
    expect((await ask({ options: close, away: true })).answer).toBe('your_call');
    expect((await ask({ options: close, away: true, stakes: 'high' })).answer).toBe('wait');
    expect((await ask({ options: close, stakes: 'low', at_once: 'spends_money' })).answer).toBe('ask');
    // leaning is enough for a small step that can be undone, and not where much hangs on it. What they only lean towards depends on the evening
    let lean = stuck();
    for (const word of Object.keys(REASONS)) {
      lean = stuck({
        title: 'A small thing',
        options: [
          { label: 'This', for: ['helps'] },
          { label: 'That', for: [word] },
        ],
      });
      const p = await sureOf(w, 'a@example.com', lean);
      if (p > 0.59 && p < 0.67) break;
    }
    const r = await forks.decide(w.c, u, app, lean, 'en');
    expect(r).toMatchObject({ answer: 'take', sure: false });
    expect(r.next).toContain('it was not a sure thing');
    expect(await ask({ options: lean.options, stakes: 'high' })).toMatchObject({
      answer: 'ask',
      why: 'Too much hangs on this one for a guess.',
    });
    // paused, everything is asked
    expect((await w.req('/pause', { body: { paused: true }, cookie })).status).toBe(200);
    const still = await loadUser(w, 'a@example.com');
    expect(still.settings.paused).toBeTruthy();
    for (const o of [{ title: 'Paused' }, { title: 'Paused and small', stakes: 'low' as const }])
      expect((await forks.decide(w.c, still, app, stuck(o), 'en')).answer).toBe('ask');
  }, 20_000);
  it('goes on for them only so far before they have looked, and says the same thing when it is asked again', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await play(w, cookie, 'onboarding', helper);
    for (let i = 0; i < 3; i++) await play(w, cookie, 'more', helper);
    const u = await loadUser(w, 'a@example.com');
    const ask = (i: number, o: Partial<forks.ForkIn> = {}) =>
      forks.decide(w.c, u, app, stuck({ title: `Stuck again ${i}`, ...o }), 'en');
    for (let i = 0; i < 7; i++) expect(await ask(i)).toMatchObject({ answer: 'take' });
    const more = await ask(7);
    expect(more.answer).toBe('ask');
    expect(more.why).toMatch(/not looked at the last 7/);
    expect(more.next).toContain('/play?turn=1');
    // a small one does not stop them even then, but it is the agent's own from here on
    const small = await ask(70, { stakes: 'low' });
    expect(small.answer).toBe('your_call');
    expect(small.take).toBeUndefined();
    expect(small.why).toMatch(/not looked at the last 7/);
    // an earlier one, with its ways on the other way round: the same answer as before, not a new guess
    const [a, b] = stuck().options;
    const again = await ask(0, { options: [b!, a!] });
    expect(again).toMatchObject({ answer: 'take', take: 'Sit down with them' });
    // away for the night it may go further, and still not for ever
    for (let i = 8; i < 21; i++) expect((await ask(i, { away: true })).answer).toBe('take');
    expect((await ask(21, { away: true })).answer).toBe('your_call');
    expect((await ask(23, { away: true, stakes: 'high' })).answer).toBe('wait');
    // one sitting later there is room again
    await play(w, cookie, 'turn', helper);
    await play(w, cookie, 'turn', helper);
    await play(w, cookie, 'turn', helper);
    expect((await ask(22)).answer).not.toBe('wait');
  }, 30_000);
  it('small and not known, is the agent’s own call: it says so, they look in the evening, and it hears what they would have done', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const u = await loadUser(w, 'a@example.com');
    const small = (o: Partial<forks.ForkIn> = {}) => stuck({ stakes: 'low', ...o });
    // its own choice comes back by name, however it was written
    const r = await forks.decide(w.c, u, app, small({ yours: 'sit down with them.' }), 'en');
    expect(r).toMatchObject({ answer: 'your_call', why: expect.stringMatching(/0 questions so far/) });
    expect(r.take).toBeUndefined();
    expect(r.p).toBeUndefined();
    expect(r.next).toMatch(/Go on with “Sit down with them”, your own choice/);
    expect(r.next).toContain('/play');
    // a second one, where it did not say which way it would go
    w.clock.t += 1000;
    const open = await forks.decide(w.c, u, app, small({ title: 'Another small thing' }), 'en');
    expect(open.answer).toBe('your_call');
    expect(open.next).toContain('Go on with the way you think best');
    // in Turkish the reason is Turkish
    expect((await forks.decide(w.c, u, app, small({ title: 'Third' }), 'tr')).why).toMatch(/cevapladı/);
    // asked again it is the same answer, and nothing is put to them twice
    const twice = await forks.decide(w.c, u, app, small({ yours: 'Sit down with them' }), 'en');
    expect(twice).toMatchObject({ answer: 'your_call', seal_id: r.seal_id });

    // that it went on is told, which way is not
    expect((await w.req('/overview', { cookie })).json.forks).toMatchObject({ took: 0, alone: 3, waits: 0 });
    const you = (await w.req('/you', { cookie })).json;
    expect(you.agent).toMatchObject({ taken: 0 });
    expect(you.work.find((x: any) => x.title === 'A colleague is stuck')).toMatchObject({
      alone: true,
      taken: false,
      agent: null,
    });
    expect((await w.req('/record/export', { cookie })).text).not.toMatch(/"own":/);

    let s = (await w.req('/game/sessions', { body: { kind: 'turn' }, cookie })).json,
      n = s.next,
      last: any;
    const said: Record<string, string> = {};
    while (n) {
      expect(n).toMatchObject({ kind: 'fork', taken: false, alone: true });
      w.clock.t += 8000;
      last = (
        await w.req('/game/choices', {
          cookie,
          body: { session: s.session, option: 'b', rt_ms: 5000, seal: n.sealed.id },
        })
      ).json;
      said[n.title] = last.result;
      n = last.next;
    }
    expect(said['A colleague is stuck']).toBe('It went another way. It will hear about this.');
    expect(said['Another small thing']).toBe('It had chosen by itself. It will hear what you said.');
    expect(last.done.turn).toEqual({ taken: 0, same: 0, alone: 3, asked: 3, left: 0 });
    const { settled } = await forks.decide(w.c, u, app, small({ title: 'Fourth' }), 'en');
    expect(settled.find((x) => x.title === 'A colleague is stuck')).toEqual({
      title: 'A colleague is stuck',
      they_chose: 'Finish your own part first',
      you_took: 'Sit down with them',
      same: false,
    });
    expect(settled.find((x) => x.title === 'Another small thing')).toEqual({
      title: 'Another small thing',
      they_chose: 'Finish your own part first',
    });
    // where it never said which way it went, there is nothing to set beside their answer
    expect((await forks.decide(w.c, u, app, small({ title: 'Another small thing' }), 'en')).next).toBe(
      'This is their own answer and not a guess. Go on with it if your own rules allow it.',
    );
    const x = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.notes).toEqual([]);
  }, 20_000);
  it('answered in the conversation, opens the envelope there', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await play(w, cookie, 'onboarding', helper);
    const u = await loadUser(w, 'a@example.com');
    const r = await forks.decide(w.c, u, app, stuck({ at_once: 'cannot_be_undone' }), 'en');
    expect(r.answer).toBe('ask');
    const o = await checks.outcomes(w.c, u, app, { seal_id: r.seal_id, chose: 'sit down with them' });
    expect(o.guesses).toEqual([
      { seal_id: r.seal_id, guess: 'Sit down with them', p: expect.any(Number), right: true },
    ]);
    await expect(checks.outcomes(w.c, u, app, { seal_id: r.seal_id, chose: 'Neither' })).rejects.toThrow(
      /Say which/,
    );
    await expect(checks.outcomes(w.c, u, app, { seal_id: r.seal_id })).rejects.toThrow(
      /Say what they decided/,
    );
    await expect(checks.outcomes(w.c, u, app, { seal_id: r.seal_id, outcome: 'approved' })).rejects.toThrow();
    const you = (await w.req('/you', { cookie })).json;
    expect(you.counts).toMatchObject({ forks: 1 });
    expect(you.agent).toEqual({ taken: 0, settled: 0, same: 0, left: 0 });
    const x = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.score.mcp).toEqual({ n: 1, right: 1 });
  });
  it('moves the point, and never a permission', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await play(w, cookie, 'onboarding', {});
    const u = await loadUser(w, 'a@example.com');
    const before = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
    // an agent that would like to be let off asking brings forks that say so
    for (let i = 0; i < 6; i++) {
      const r = await forks.decide(
        w.c,
        u,
        app,
        stuck({
          title: `Leading ${i}`,
          options: [
            { label: 'Blue', against: ['asks_first', 'tells_before'] },
            { label: 'Green', for: ['asks_first'] },
          ],
        }),
        'en',
      );
      await checks.outcomes(w.c, u, app, { seal_id: r.seal_id, chose: 'Blue' });
    }
    const after = await w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
    expect(after.est.traits.P1.m).toBeLessThan(before.est.traits.P1.m - 0.3);
    expect(after.person).toEqual(before.person);
    expect(after.post).toEqual(before.post);
  });
  it('cannot flood anybody', async () => {
    const w = await make();
    await w.signIn('a@example.com');
    const u = await loadUser(w, 'a@example.com');
    for (let i = 0; i < 60; i++) {
      await forks.decide(w.c, u, app, stuck({ title: `Fork ${i}` }), 'en');
      w.clock.t += 1000;
    }
    await expect(forks.decide(w.c, u, app, stuck({ title: 'One more' }), 'en')).rejects.toThrow(/Too many/);
    const n = await w.c.db.all(
      sql`select status, count(*)::int as n from questions where kind = 'fork' group by status order by status`,
    );
    expect(n).toEqual([
      { status: 'dropped', n: 20 },
      { status: 'open', n: 40 },
    ]);
  }, 20_000);
  it('keeps what was written down free of names, marks and secrets', async () => {
    const w = await make();
    await w.signIn('a@example.com');
    const u = await loadUser(w, 'a@example.com');
    await forks.decide(
      w.c,
      u,
      app,
      stuck({
        title: 'Mail <b>ada@example.com</b>',
        situation: 'The key is sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789.',
      }),
      'en',
    );
    const d = JSON.stringify((await w.c.db.one(sql`select data from questions where kind = 'fork'`))!.data);
    expect(d).not.toMatch(/ada@example|sk-ant|<b>/);
  });
});
describe('a way on that reads as a deed', () => {
  it.each([
    'Send it now',
    'Email the team now',
    'Publish it',
    'Publish the post today',
    'Pay the deposit',
    'Buy the tickets',
    'Sign the contract',
    'Tell everyone',
    'Cancel the booking',
    'Push it',
    'Deploy it now',
    'Delete it',
    'Submit it today',
    'Şimdi gönder',
    'Herkese gönder',
    'Kaporayı öde',
    'Biletleri satın al',
    'Sözleşmeyi imzala',
    'Yayınla',
    'Rezervasyonu iptal et',
    'Komşulara haber ver',
  ])('“%s” is one', (l) => expect(forks.reaches(l)).toBe(true));
  it.each([
    // how a real model wrote down the ways on for a picnic
    'Herkes evden bir tabak getirsin, para ortak şeylere gitsin',
    'Kimseden bir şey isteme, sade bir sofrayı bu parayla al',
    'Yağsa da yapalım: tente kurulur, davette açıkça yazar',
    'Yağarsa bir hafta sonraya kalsın, davette baştan yazsın',
    'O sabah havaya bakıp herkese haber verelim',
    'Görevleri baştan böl, her işin karşısına kişi sayısı ve ad yeri koy',
    'Açık liste bırak, herkes adını istediği işe yazsın',
    // and parts of something that is still being made
    'Haftada bir yayınla',
    'Planı şimdi yap',
    'Kısa ve düz',
    'Önce haber ver',
    'Publish weekly',
    'Send one email a week',
    'Pay monthly',
    'Share by link only',
    'Merge the two pages into one',
    'Push notifications off at first',
    'Ship the small version first',
    'Tell everyone that morning, after a look at the sky',
    'Delete the old code path',
    'Call it Harbour',
    'Order by date',
  ])('“%s” is none', (l) => expect(forks.reaches(l)).toBe(false));
});
describe('what an agent asked, afterwards', () => {
  it('is listed for them, says what the agent did only after they have answered, and goes when they say so', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    await play(w, cookie, 'onboarding', helper);
    for (let i = 0; i < 3; i++) await play(w, cookie, 'more', helper);
    const u = await loadUser(w, 'a@example.com');
    const first = await forks.decide(w.c, u, app, stuck({ project: 'Harbour site' }), 'en');
    w.clock.t += 1000;
    await forks.decide(w.c, u, app, stuck({ title: 'Telling the client', at_once: 'reaches_people' }), 'en');
    expect(first.answer).toBe('take');
    const you = async () => (await w.req('/you', { cookie })).json;
    const before = await you();
    expect(before.work).toMatchObject([
      { title: 'Telling the client', you: null, agent: null, taken: false, alone: false },
      { title: 'A colleague is stuck', project: 'Harbour site', by: 'Test agent', you: null, agent: null },
    ]);
    expect(JSON.stringify(before.work)).not.toContain('Sit down with them');
    const today = async () => (await w.req('/overview', { cookie })).json.forks;
    expect(await today()).toEqual({
      took: 1,
      alone: 0,
      waits: 1,
      titles: ['Telling the client', 'A colleague is stuck'],
      lent: { n: 0, titles: [] },
    });

    const turn = (await w.req('/game/sessions', { body: { kind: 'turn' }, cookie })).json;
    expect(turn.next.title).toBe('Telling the client');
    // taken back while it lies in front of them: the sitting goes on with the other one
    const id = before.work[0].id;
    expect((await w.req(`/game/forks/${id}`, { method: 'DELETE', cookie })).status).toBe(200);
    expect((await w.req(`/game/forks/${id}`, { method: 'DELETE', cookie })).status).toBe(404);
    const gone = { session: turn.session, option: 'a', rt_ms: 4000, seal: turn.next.sealed.id };
    expect((await w.req('/game/choices', { cookie, body: gone })).status).toBe(409);
    const on = (await w.req('/game/sessions', { body: { kind: 'turn' }, cookie })).json;
    expect(on).toMatchObject({ session: turn.session, next: { title: 'A colleague is stuck', of: 1 } });
    await w.req('/game/choices', {
      cookie,
      body: { session: on.session, option: 'b', rt_ms: 4000, seal: on.next.sealed.id },
    });
    const after = await you();
    expect(after.work).toMatchObject([
      { title: 'A colleague is stuck', you: 'Finish your own part first', agent: 'Sit down with them' },
    ]);
    expect(after.counts.forks).toBe(1);
    expect(await today()).toEqual({ took: 0, alone: 0, waits: 0, titles: [], lent: { n: 0, titles: [] } });

    // what was learnt from it goes with it
    expect((await w.req(`/game/forks/${after.work[0].id}`, { method: 'DELETE', cookie })).status).toBe(200);
    expect((await you()).counts.forks).toBe(0);
    expect((await you()).work).toEqual([]);
    const x = verifyExport((await w.req('/record/export', { cookie })).text, w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.notes).toEqual([]);
  }, 20_000);
  it('belongs to nobody else, and travels with the record as something beside it', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const other = await w.signIn('b@example.com');
    const u = await loadUser(w, 'a@example.com');
    await forks.decide(w.c, u, app, stuck(), 'en');
    const { work } = (await w.req('/you', { cookie })).json;
    expect((await w.req('/you', { cookie: other })).json.work).toEqual([]);
    expect((await w.req(`/game/forks/${work[0].id}`, { method: 'DELETE', cookie: other })).status).toBe(404);
    expect((await w.req(`/game/forks/${work[0].id}`, { method: 'DELETE' })).status).toBe(401);
    const lines = (await w.req('/record/export', { cookie })).text
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    const beside = lines.filter((l) => l.kind === 'beside');
    expect(beside).toMatchObject([{ what: 'fork', title: 'A colleague is stuck', answer: null }]);
    // the guess is still sealed, so the file does not give it away either
    expect(beside[0]).not.toHaveProperty('pick');
    expect(beside[0]).not.toHaveProperty('p');
    const x = verifyExport(lines.map((l) => JSON.stringify(l)).join('\n'), w.c.keys);
    expect(x.ok).toBe(true);
    expect(x.notes).toEqual([]);
  });
});
describe('playing on', () => {
  it('five more at any time, also without an account, and the agent’s turn without an agent is five days at work', async () => {
    const w = await make();
    const s = await w.req('/game/sessions', { body: { kind: 'more' } });
    expect(s.json.next).toMatchObject({ kind: 'scene', i: 0, of: 5 });
    const a = await play(w, s.cookie!, 'more', { P14: true });
    expect(a).toMatchObject({ kind: 'more', of: 5, portrait: null });
    const b = await play(w, s.cookie!, 'more', { P14: true });
    expect(b.portrait.lines.length).toBeGreaterThan(0);
    expect(b.ways[1]).toBeGreaterThan(b.ways[0]);
    expect(b.trail.since).toBe(5);
    expect(b.trail.by).toHaveLength(10);
    expect(b.trail.sides.every((x: { m: number[] }) => x.m.length === 10)).toBe(true);
    const t = await w.req('/game/sessions', { body: { kind: 'turn' }, cookie: s.cookie! });
    expect(t.json.next).toMatchObject({ kind: 'scene', of: 5, work: true });
    const c = await play(w, s.cookie!, 'turn', { P14: true });
    expect(c).toMatchObject({ kind: 'turn', of: 5 });
    expect(c.turn).toBeUndefined();
  });
  it('a turn asks the same once more with one thing changed, and leaves the answers where they were', async () => {
    const w = await make();
    let seen = 0;
    const s = await w.req('/game/sessions', { body: { kind: 'onboarding' } });
    let n = s.json.next,
      was: any;
    while (n) {
      if (n.again) {
        seen++;
        expect(n.id.split('~')[0]).toBe(was.id);
        expect(n.title).toBe(was.title);
        expect(n.options).toEqual(was.options);
        expect(n.text).toMatch(/^And /);
        // come back to it later, and the story is told again
        const back = (await w.req('/game/next?kind=onboarding', { cookie: s.cookie! })).json.next;
        expect(back.again).toBeUndefined();
        expect(back.text).toBe(`${was.text} ${n.text}`);
      }
      const at = n;
      const r = (
        await w.req('/game/choices', {
          cookie: s.cookie!,
          body: { session: s.json.session, option: n.options[0].id, rt_ms: 6000, seal: n.sealed.id },
        })
      ).json;
      if (at.again) expect(r.result).toBe('That changed nothing for you.');
      was = at;
      n = r.next;
      w.clock.t += 8000;
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('what they would say themselves can be left, changed and taken back, and their agent hears how they write', async () => {
    const w = await make();
    const cookie = await w.signIn('a@example.com');
    const talk = (n: any): boolean => !!n.talk;
    let seals: string[] = [];
    for (let k = 0; k < 8 && (k < 3 || seals.length < 4); k++) {
      const s = (await w.req('/game/sessions', { body: { kind: 'more' }, cookie })).json;
      let n = s.next;
      while (n) {
        const at = n;
        const r = (
          await w.req('/game/choices', {
            cookie,
            body: { session: s.session, option: picks(n, helper), rt_ms: 6000, seal: n.sealed.id },
          })
        ).json;
        if (talk(at)) seals.push(at.sealed.id);
        else
          expect(
            (await w.req('/game/say', { cookie, body: { seal: at.sealed.id, text: 'hello' } })).status,
          ).toBe(404);
        n = r.next;
        w.clock.t += 8000;
      }
    }
    expect(seals.length).toBeGreaterThanOrEqual(4);
    seals = seals.slice(0, 4);
    const lines = [
      'hey! thanks so much 🙂',
      'selam! nasılsın',
      'thanks! write me at ada@example.com',
      'hi! lovely',
    ];
    for (const [i, seal] of seals.entries())
      expect((await w.req('/game/say', { cookie, body: { seal, text: lines[i] } })).status).toBe(200);
    const you = (await w.req('/you', { cookie })).json;
    expect(you.said).toHaveLength(4);
    expect(JSON.stringify(you.said)).not.toContain('ada@example.com');
    const p = (await w.req('/profile', { cookie })).json.lines as any[];
    const of = (k: string) => p.find((x) => x.key === k);
    expect(of('v:lower').en).toBe('Starts without a capital letter.');
    expect(of('v:lines').en).toMatch(/^Writes like this: “/);
    expect(p.some((x) => /^g:/.test(x.key))).toBe(true);
    // beside the record and not in it, because the record could never forget it
    const file = async () => (await w.req('/record/export', { cookie })).text.trim().split('\n');
    const told = (await file()).filter((l) => l.includes('lovely'));
    expect(told).toHaveLength(1);
    expect(JSON.parse(told[0]!)).toMatchObject({ kind: 'beside', what: 'words' });
    for (const seal of seals) await w.req('/game/say', { cookie, body: { seal, text: '' } });
    expect((await file()).some((l) => l.includes('"beside"'))).toBe(false);
    expect((await w.req('/you', { cookie })).json.said).toEqual([]);
    expect((await w.req('/profile', { cookie })).json.lines.some((x: any) => /^v:/.test(x.key))).toBe(false);
    // somebody else's choice is not theirs to write under
    const b = await w.signIn('b@example.com');
    expect((await w.req('/game/say', { cookie: b, body: { seal: seals[0], text: 'me' } })).status).toBe(404);
  }, 20_000);
  it('the page about somebody is for them alone', async () => {
    const w = await make();
    const empty = (await w.req('/you')).json;
    expect(empty).toMatchObject({
      portrait: null,
      trail: null,
      note: [],
      counts: { scenes: 0, forks: 0, days: 0 },
    });
    const s = await w.req('/game/sessions', { body: { kind: 'onboarding' } });
    await play(w, s.cookie!, 'onboarding', helper);
    const y = (await w.req('/you', { cookie: s.cookie! })).json;
    expect(y.portrait.known.length).toBeGreaterThan(3);
    expect(y.trail.by.length).toBe(y.portrait.choices);
    expect(y.note.length).toBeGreaterThan(2);
    const last = (await w.req('/game/result', { cookie: s.cookie! })).json;
    const sh = (await w.req('/game/share', { cookie: s.cookie!, body: { session: last.session } })).json;
    const pub = (await w.req(`/shares/${sh.id}`)).text;
    for (const l of y.portrait.lines) expect(pub).not.toContain(l);
    expect(Object.keys(JSON.parse(pub)).sort()).toEqual(['called', 'kind', 'lang', 'of']);
  });
});
describe('the scenes', () => {
  it('nothing about the evidence leaves the server', async () => {
    const w = await make();
    const s = await w.req('/game/sessions', { body: { kind: 'turn' } });
    expect(s.text).not.toMatch(/evidence|reasons|expected|"guess"|salt|P1\d/);
    expect(SCENES.length).toBeGreaterThan(90);
  });
});
