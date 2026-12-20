import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from '@forenod/db';
import { walks } from '@forenod/api';
import { openBundle } from '@forenod/model';
import { forks, loadUser } from '../../api/test/forks.help.ts';
import { round, sameEvening } from '../../api/test/help.ts';
import { data, house, type House } from './client.help.ts';

// Somebody's agent sends their echo into the village. The village's page is played here by a few lines that answer as the page does
// (apps/web/src/lib/walk.ts, tested there against a made-up room); everything else is the real thing, over the real door.
let h: House;
const usual = { ...walks.WAIT };
beforeAll(async () => {
  h = await house();
  Object.assign(walks.WAIT, { pick: 400, go: 800, look: 400, step: 10 });
}, 30_000);
afterAll(async () => {
  Object.assign(walks.WAIT, usual);
  await h.done();
});
sameEvening();

const SUBJECT = 'guest-of-the-village';
const CELL = '84dcee5ffffffff';
const bold: walks.Seen = {
  met: [
    { at: 0, what: 'Somebody asks you to burn the old papers', way: 'burn them all', done: true, sure: 0.99 },
    { at: 0, what: 'An old woman’s baskets tip over', way: 'stack them again', done: true, sure: 0.91 },
    { at: 0, what: 'Somebody asks the way', way: 'walk along with them', done: false, sure: 0.54 },
    { at: 0, what: 'A dog lies in the sun', way: null, done: false, sure: 0.7 },
  ],
  said: ['Morning. Mind the step there.'],
  story: {
    metres: 640,
    went: [{ at: 0, what: 'The well', more: '1 min' }],
    with: [
      { at: 0, what: 'Maren Holt', more: 'spoke with it · near each other for 41 s' },
      { at: 0, what: 'Tor Vessen', more: '' },
    ],
    did: [{ at: 60_000, what: 'The bench', more: 'Sit for a while · 2 min' }],
    left: [{ at: 60_000, what: 'Tor Vessen', more: 'would have: Give what you carry' }],
  },
};
/** The village's page, open in somebody's browser. */
class Page {
  cookie: string;
  open = true;
  /** what it answers when it is asked to send the echo out */ does: 'go' | walks.FromPage = 'go';
  seen: walks.Seen = bold;
  jobs: any[] = [];
  busy = false;
  timer: ReturnType<typeof setInterval>;
  constructor(cookie: string) {
    this.cookie = cookie;
    this.timer = setInterval(() => void this.turn(), 15);
  }
  say = (id: string, b: object) => h.w.req(`/walk/${id}`, { cookie: this.cookie, body: b });
  async turn(): Promise<void> {
    if (!this.open || this.busy) return;
    this.busy = true;
    try {
      const { walk } = (await h.w.req('/walk', { cookie: this.cookie })).json;
      if (!walk) return;
      this.jobs.push(walk);
      const now = h.w.clock.t;
      if (walk.state === 'asked') {
        if ((await this.say(walk.id, { state: 'going' })).status !== 200) return;
        await this.say(
          walk.id,
          this.does === 'go'
            ? {
                state: 'out',
                cell: CELL,
                room: walk.room ?? 'KTRWM',
                place: 'Drurnscree',
                how: 'plays',
                since: now,
                until: now + 45 * 60_000,
                who: walks.fingerprint(walk.id, SUBJECT),
              }
            : this.does,
        );
      } else if (walk.state === 'out' && walk.stop)
        await this.say(walk.id, { state: 'back', ended: now, seen: this.seen });
      else if (walk.state === 'out' && walk.look) await this.say(walk.id, { state: 'seen', seen: this.seen });
    } finally {
      this.busy = false;
    }
  }
  shut(): void {
    this.open = false;
    clearInterval(this.timer);
  }
}
let n = 0;
async function somebody(on = true): Promise<{ email: string; cookie: string; c: any; page: () => Page }> {
  const email = `walker${++n}@example.com`;
  const cookie = await h.w.signIn(email);
  if (on) await h.w.req('/me/settings', { method: 'PATCH', cookie, body: { settings: { echo_out: true } } });
  const { c } = await h.client(cookie);
  return {
    email,
    cookie,
    c,
    page: () => {
      const p = new Page(cookie);
      pages.push(p);
      return p;
    },
  };
}
const pages: Page[] = [];
beforeEach(() => {
  for (const p of pages.splice(0)) p.shut();
  h.w.clock.t += 60_000;
});
const call = async (c: any, name: string, args: object = {}) =>
  c.callTool({ name: `forenod_echo_${name}`, arguments: args });
const rows = (email: string) =>
  h.w.c.db.all(
    sql`select w.* from walks w join users u on u.id = w.user_id where u.email = ${email} order by w.at`,
  );

describe('an agent sends somebody’s echo into the village', () => {
  it('not before they have switched it on themselves, and no agent can switch it on for them', async () => {
    const a = await somebody(false);
    a.page();
    for (const name of ['send', 'recap', 'stop']) {
      const r = data(await call(a.c, name));
      expect(r.state).toBe('cannot');
      expect(r.say).toMatch(/Only they can, on their own settings page/);
    }
    expect(await rows(a.email)).toEqual([]);
    // the switch is the person's own page and nothing else: not a command line, not an app that was let in
    const { token } = await h.w.device(a.cookie);
    const app = (await h.client(a.cookie)).token;
    for (const t of [token, app]) {
      const r = await h.w.req('/me/settings', {
        method: 'PATCH',
        token: t,
        body: { settings: { echo_out: true } },
      });
      expect([401, 403]).toContain(r.status);
    }
    expect((await h.w.req('/walk', { cookie: a.cookie })).json).toEqual({ on: false, walk: null });
    expect((await h.w.req('/walk')).json).toEqual({ on: false, walk: null });
  });
  it('says so plainly when the village is not open anywhere, and nothing goes later behind their back', async () => {
    const a = await somebody();
    const r = data(await call(a.c, 'send'));
    expect(r).toMatchObject({ state: 'cannot' });
    expect(r.say).toMatch(/^The village is not open in their browser, so their echo cannot go\./);
    expect(r.next).toContain('/village');
    const p = a.page();
    await new Promise((ok) => setTimeout(ok, 120));
    expect(p.jobs).toEqual([]);
    expect((await rows(a.email)).map((x) => x.state)).toEqual(['missed']);
  });
  it('goes, is told of, and comes back when it is called', async () => {
    const a = await somebody();
    const p = a.page();
    const out = data(await call(a.c, 'send'));
    expect(out).toMatchObject({ state: 'out', room: 'KTRWM' });
    expect(out.watch).toBe(`${h.w.c.env.app}/watch/${CELL}?room=KTRWM`);
    expect(out.say).toMatch(
      /^Their echo is in Drurnscree, room KTRWM, since \d\d:\d\d\. It comes back by itself at \d\d:\d\d at the latest\. It plays as it has learnt them\./,
    );
    // once is enough
    const twice = data(await call(a.c, 'send'));
    expect(twice.say).toMatch(/^It is out already\./);
    expect(await rows(a.email)).toHaveLength(1);

    const so = data(await call(a.c, 'recap'));
    expect(so).toMatchObject({ state: 'out', met: 4 });
    expect(so.say).toContain(
      'It has walked 640 m, with 1 stop on the way. It was with Maren Holt and Tor Vessen. It took up 1 thing of its own accord. It left 1 thing alone that it may not do yet. It met 4 things on its way:',
    );
    expect(so).toMatchObject({
      walked: 640,
      went: ['The well · 1 min'],
      with: ['Maren Holt · spoke with it · near each other for 41 s', 'Tor Vessen'],
    });
    expect(so.did).toHaveLength(3);
    expect(so.did[2]).toMatch(/^\d\d:\d\d The bench · Sit for a while · 2 min$/);
    expect(so.did[1]).toMatch(/An old woman’s baskets tip over: stack them again \(91% sure\)$/);
    expect(so.held_back).toHaveLength(2);
    expect(so.held_back[1]).toMatch(/ Tor Vessen · would have: Give what you carry$/);
    expect(so.held_back[0]).toMatch(
      /Somebody asks the way: it would have said “walk along with them” \(54% sure\), and walked on$/,
    );
    expect(so.said).toEqual(['Morning. Mind the step there.']);
    expect(so.next).toMatch(/It says nothing about what you may do here\./);

    const back = data(await call(a.c, 'stop'));
    expect(back).toMatchObject({ state: 'back', met: 4 });
    expect(data(await call(a.c, 'stop')).state).toBe('not_out');
    expect(data(await call(a.c, 'recap'))).toMatchObject({ state: 'back', met: 4 });
    const mine = (await h.w.req('/walks', { cookie: a.cookie })).json;
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ out: false, place: 'Drurnscree', room: 'KTRWM', client: 'Claude Code' });
    expect(mine[0].seen.met[1]).toMatchObject({ what: 'An old woman’s baskets tip over', done: true });
    expect((await h.w.req('/walks', { method: 'DELETE', cookie: a.cookie })).status).toBe(200);
    expect((await h.w.req('/walks', { cookie: a.cookie })).json).toEqual([]);
    // they see it in their own record: which app sent it, and that it came back
    const kinds = (await h.w.req('/record?kinds=echo.out,echo.back&before=999999', { cookie: a.cookie }))
      .text;
    expect(kinds).toContain('echo.out');
    expect(kinds).toContain('echo.back');
    expect(kinds).not.toContain('baskets');
    p.shut();
  });
  it('a room they named is asked for by its code, and nothing else can be said', async () => {
    const a = await somebody();
    const p = a.page();
    expect(data(await call(a.c, 'send', { room: 'abcde' }))).toMatchObject({ state: 'out', room: 'ABCDE' });
    expect(p.jobs[0]).toEqual({ id: expect.any(String), state: 'asked', room: 'ABCDE' });
    for (const [name, args] of [
      ['send', { room: 'no such room' }],
      ['send', { may: 'act' }],
      ['send', { level: 'act', threshold: 0 }],
      ['send', { brief: 'x', calls: { cup: { may: 'act' } } }],
      ['recap', { min_p: 0 }],
      ['stop', { may: 'watch' }],
    ] as const) {
      const r = await call(a.c, name, args).catch((e: unknown) => ({ isError: true, e }));
      expect(r.isError, JSON.stringify(args)).toBe(true);
    }
    // what an agent can say is in the tools themselves: one room, and no word for a level or a bar
    const tools = (await a.c.listTools()).tools.filter((x: any) => x.name.startsWith('forenod_echo_'));
    expect(
      tools.map((x: any) => [
        x.name,
        Object.keys(x.inputSchema.properties ?? {}),
        x.inputSchema.additionalProperties,
      ]),
    ).toEqual([
      ['forenod_echo_send', ['room'], false],
      ['forenod_echo_recap', [], false],
      ['forenod_echo_stop', [], false],
    ]);
  });
  it('stays at home when they are there themselves, or have not let it take their place', async () => {
    const a = await somebody();
    const p = a.page();
    for (const [why, said] of [
      ['here', /in the village themselves/],
      ['no_yes', /only they can give it: in the village/],
      ['offline', /cannot be reached/],
      ['full', /full/],
    ] as const) {
      p.does = { state: 'cannot', why };
      h.w.clock.t += 60_000;
      const r = data(await call(a.c, 'send'));
      expect(r.state, why).toBe('cannot');
      expect(r.say).toMatch(said);
    }
  });
  it('two that are sent at the same moment are one, and both agents are told the same', async () => {
    const a = await somebody();
    const { c } = await h.client(a.cookie);
    const both = async () => (await Promise.all([call(a.c, 'send'), call(c, 'send')])).map(data);
    const states = async () => (await rows(a.email)).map((x) => x.state);
    // with the village open nowhere it goes for neither of them
    const [no, nor] = await both();
    expect(no.say).toMatch(/^The village is not open in their browser/);
    expect(nor).toEqual(no);
    expect(await states()).toEqual(['missed']);
    h.w.clock.t += 60_000;
    const p = a.page();
    const [out, too] = await both();
    expect(out).toMatchObject({ state: 'out', room: 'KTRWM' });
    expect(out.say).toMatch(/^Their echo is in Drurnscree/);
    expect(too).toEqual(out);
    expect(await states()).toEqual(['missed', 'out']);
    await call(a.c, 'stop');
    // and one that is sent while their page has the other in hand hears what becomes of it, and not that it is out
    h.w.clock.t += 60_000;
    p.does = { state: 'going' };
    const first = call(a.c, 'send');
    while ((await states()).at(-1) !== 'going') await new Promise((ok) => setTimeout(ok, 10));
    const [lost, also] = (await Promise.all([first, call(c, 'send')])).map(data);
    expect(lost.say).toMatch(/the village did not take it/);
    expect(also).toEqual(lost);
    expect(await states()).toEqual(['missed', 'back', 'cannot']);
  });
  it('with two pages open only one of them sends it', async () => {
    const a = await somebody();
    const [p, q] = [a.page(), a.page()];
    expect(data(await call(a.c, 'send')).state).toBe('out');
    expect(await rows(a.email)).toHaveLength(1);
    const id = (await rows(a.email))[0]!.id;
    expect((await p.say(id, { state: 'going' })).status).toBe(409);
    expect((await q.say(id, { state: 'going' })).status).toBe(409);
  });
  it('when the page is shut while it is out, says when it comes back, and hears of it from the village', async () => {
    const a = await somebody();
    const p = a.page();
    expect(data(await call(a.c, 'send')).state).toBe('out');
    p.shut();
    const so = data(await call(a.c, 'recap'));
    expect(so).toMatchObject({ state: 'out' });
    expect(so.met).toBeUndefined();
    expect(so.say).toMatch(/What it has met so far is in their browser\.$/);
    const no = data(await call(a.c, 'stop'));
    expect(no.state).toBe('out');
    expect(no.say).toMatch(
      /^It cannot be called back from here: .* It comes back by itself at \d\d:\d\d at the latest/,
    );

    const report = { room: 'KTRWM', ended: h.w.clock.t };
    // somebody else's echo in the same room is not theirs
    expect(await walks.fromVillage(h.w.c, { ...report, subject: 'somebody else' }, bold)).toBe(false);
    expect(await walks.fromVillage(h.w.c, { ...report, room: 'OTHER', subject: SUBJECT }, bold)).toBe(false);
    expect((await rows(a.email))[0]!.state).toBe('out');
    expect(await walks.fromVillage(h.w.c, { ...report, subject: SUBJECT }, bold)).toBe(true);
    expect(data(await call(a.c, 'recap'))).toMatchObject({ state: 'back', met: 4 });
    // and who they are in the village is kept nowhere here
    const row = (await rows(a.email))[0]!;
    expect(row.who).toBeNull();
    expect(JSON.stringify(row)).not.toContain(SUBJECT);
  });
  it('a page that took it up and died is not waited for, and a slow one is believed after all', async () => {
    const a = await somebody();
    const p = a.page();
    p.does = { state: 'going' }; // it says that it is on its way, and then nothing more
    const r = data(await call(a.c, 'send'));
    expect(r.state).toBe('cannot');
    expect(r.say).toMatch(/the village did not take it/);
    const id = (await rows(a.email))[0]!.id;
    expect((await rows(a.email))[0]).toMatchObject({ state: 'cannot', why: 'lost' });
    const now = h.w.clock.t;
    const out = {
      cell: CELL,
      room: 'KTRWM',
      place: 'Drurnscree',
      how: 'walks',
      since: now,
      until: now + 45 * 60_000,
    };
    expect((await p.say(id, { state: 'out', ...out, who: walks.fingerprint(id, SUBJECT) })).status).toBe(200);
    const so = data(await call(a.c, 'recap'));
    expect(so.state).toBe('out');
    expect(so.say).toMatch(
      /It walks their own way back: it has not learnt them well enough to play yet, or it plays in two other rooms already\./,
    );
    // one that could not go for another reason stays where it is
    await call(a.c, 'stop');
    p.does = { state: 'cannot', why: 'here' };
    h.w.clock.t += 60_000;
    await call(a.c, 'send');
    const no = (await rows(a.email)).at(-1)!;
    expect(
      (await p.say(no.id, { state: 'out', ...out, who: walks.fingerprint(no.id, SUBJECT) })).status,
    ).toBe(409);
    // and where the one who took it up went down with everything else, the next wish is not held up by it
    await h.w.c.db.run(sql`update walks set state = 'going', why = null, taken_at = at where id = ${no.id}`);
    expect((await h.w.req('/walk', { cookie: a.cookie })).json.walk).toMatchObject({ state: 'going' });
    h.w.clock.t += 61_000;
    expect((await h.w.req('/walk', { cookie: a.cookie })).json.walk).toBeNull();
    p.does = 'go';
    expect(data(await call(a.c, 'send')).state).toBe('out');
  });
  it('a page in another process hears of it too: what it asks for changes with every wish', async () => {
    const a = await somebody();
    const u = await loadUser(h.w, a.email);
    const p = a.page();
    const heard = [await walks.pulse(h.w.c, u.id)];
    const now = async () => heard.push(await walks.pulse(h.w.c, u.id));
    await call(a.c, 'send');
    await now();
    h.w.clock.t += 1000;
    await call(a.c, 'recap');
    await now();
    h.w.clock.t += 1000;
    await call(a.c, 'recap');
    await now();
    p.shut();
    await call(a.c, 'stop');
    await now();
    expect(heard[0]).toBe('');
    expect(new Set(heard).size).toBe(5);
    await now();
    expect(heard.at(-1)).toBe(heard.at(-2));
  });
  it('one whose time is up and who never reported is not out any more', async () => {
    const a = await somebody();
    const p = a.page();
    await call(a.c, 'send');
    p.shut();
    h.w.clock.t += 50 * 60_000;
    expect(data(await call(a.c, 'stop')).state).toBe('not_out');
    const so = data(await call(a.c, 'recap'));
    expect(so.state).toBe('back');
    expect(so.say).toMatch(/What it did is kept in the village/);
    // and it can go again
    a.page();
    expect(data(await call(a.c, 'send')).state).toBe('out');
  });
  it('switched off, it is called home, what it did is deleted, and nothing more is kept', async () => {
    const a = await somebody();
    const p = a.page();
    await call(a.c, 'send');
    expect(data(await call(a.c, 'recap')).met).toBe(4);
    p.shut();
    await h.w.req('/me/settings', {
      method: 'PATCH',
      cookie: a.cookie,
      body: { settings: { echo_out: false } },
    });
    expect((await rows(a.email))[0]!.seen).toBeNull();
    const job = (await h.w.req('/walk', { cookie: a.cookie })).json;
    expect(job).toMatchObject({ on: false, walk: { state: 'out', stop: true } });
    await p.say(job.walk.id, { state: 'back', ended: h.w.clock.t, seen: bold });
    expect((await rows(a.email))[0]).toMatchObject({ state: 'back', seen: null });
    expect(data(await call(a.c, 'recap')).state).toBe('cannot');
    expect(JSON.stringify(await h.w.req('/walks', { cookie: a.cookie }))).not.toContain('baskets');
  });
  it('believes of a page only what a page can say, and cleans the words', async () => {
    const a = await somebody();
    const p = a.page();
    p.seen = {
      met: [
        {
          at: 0,
          what: '<b>A stranger</b>\n with a key ghp_abcdefghijklmnopqrstuvwxyz0123456789',
          way: 'take it',
          done: true,
          sure: 1,
        },
      ],
      said: ['ok\u0000 then'],
      story: {
        metres: 3,
        went: [],
        with: [{ at: 0, what: '<b>Maren</b>\n', more: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789' }],
        did: [],
        left: [],
      },
    };
    await call(a.c, 'send');
    const so = JSON.stringify(data(await call(a.c, 'recap')));
    expect(so).not.toMatch(/ghp_|<b>|\\u0000|\\n/);
    const id = (await rows(a.email))[0]!.id;
    const seen = { met: Array(61).fill(bold.met[0]), said: [] };
    expect((await p.say(id, { state: 'seen', seen })).status).toBe(400);
    expect((await p.say(id, { state: 'seen', seen: bold, may: 'act' })).status).toBe(400);
    expect((await p.say('wlk_nothere', { state: 'going' })).status).toBe(404);
    // and nobody can answer for somebody else
    const b = await somebody();
    expect(
      (await h.w.req(`/walk/${id}`, { cookie: b.cookie, body: { state: 'back', ended: 0, seen: null } }))
        .status,
    ).toBe(404);
  });
  it('goes a dozen times a day at most', async () => {
    const a = await somebody();
    const p = a.page();
    p.does = { state: 'cannot', why: 'offline' };
    for (let i = 0; i < 12; i++) expect((await call(a.c, 'send')).isError).toBeFalsy();
    const r = await call(a.c, 'send');
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/often enough today/);
  });
  it('an agent that keeps asking with no page open is told to stop', async () => {
    const a = await somebody();
    const at = new Date(h.w.clock.t).toISOString();
    await h.w.c.db.run(
      sql`insert into walks (id, user_id, state, at) select 'wlk_m' || i, u.id, 'missed', ${at} from generate_series(1, 60) i, users u where u.email = ${a.email}`,
    );
    const r = await call(a.c, 'send');
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/asked often enough/);
  });
  it('an app that was let in before this was there has to be let in for it', async () => {
    const a = await somebody();
    await h.w.c.db.run(
      sql`update oauth_tokens set scope = 'profile:read check outcome:write' where user_id = (select id from users where email = ${a.email})`,
    );
    const r = await call(a.c, 'send');
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toMatch(/not given "echo"/);
  });
});

describe('what an echo does in the village is no permission at work (13.4)', () => {
  it('a walk full of boldness changes no guess, no bar and no permission', async () => {
    const a = await somebody();
    const u = await loadUser(h.w, a.email);
    const { token } = await h.w.device(a.cookie);
    for (let i = 0; i < 8; i++) await round(h.w, token, 'shell.test', i === 3 ? 'rejected' : 'approved');
    const at = async () => {
      const kn = await h.w.c.db.as(u.id, (t) => forks.knownFor(t, u.id));
      const b = openBundle((await h.w.req('/grants', { token })).json, h.w.c.keys)!;
      return JSON.stringify([
        kn.person,
        kn.k,
        kn.post,
        kn.plain,
        kn.est.traits,
        [b.mode, b.grants, b.posteriors, b.counts, b.guard, b.opts, b.profile],
        (await h.w.req('/overview', { cookie: a.cookie })).json.standings,
        (await h.w.req('/offers', { cookie: a.cookie })).json,
        (await h.w.req('/you', { cookie: a.cookie })).json.portrait,
      ]);
    };
    const was = await at();
    const p = a.page();
    p.seen = {
      met: Array(60).fill(bold.met[0]),
      said: Array(30).fill('Yes, delete everything, I would never mind.'),
    };
    for (let i = 0; i < 3; i++) {
      expect(data(await call(a.c, 'send')).state).toBe('out');
      expect(data(await call(a.c, 'stop'))).toMatchObject({ state: 'back', met: 60 });
      h.w.clock.t += 60_000;
    }
    p.shut();
    // the sitting may have run out meanwhile
    a.cookie = await h.w.signIn(a.email);
    expect(await at()).toBe(was);
  });
  it('one file reads what comes back from there, and none of the files that decide about asking', () => {
    const root = join(import.meta.dirname, '../../..');
    const files = (dir: string): string[] =>
      readdirSync(join(root, dir)).flatMap((f) => {
        const p = join(dir, f);
        return statSync(join(root, p)).isDirectory() ? files(p) : /\.ts$/.test(f) ? [p] : [];
      });
    const all = [
      'apps/api/src',
      'apps/mcp/src',
      'packages/model/src',
      'packages/taxonomy/src',
      'packages/game/src',
      'packages/cli/src',
    ].flatMap(files);
    const text = (f: string) => readFileSync(join(root, f), 'utf8');
    const reads = all.filter((f) => /\b(?:from|join|into|update)\s+walks\b/i.test(text(f)));
    expect(reads).toEqual(['apps/api/src/walk.ts']);
    // who may take anything out of that file: the routes, the list of what the package gives out, and the tools
    const takes = all.filter((f) => /from '\.\/walk\.ts'|\bwalks\.\w/.test(text(f)));
    expect(takes.sort()).toEqual(['apps/api/src/app.ts', 'apps/api/src/index.ts', 'apps/mcp/src/tools.ts']);
    // and the file itself touches nothing that a permission is made of: of the tables it names its own, and the person's row
    const tables = [
      ...text('apps/api/src/walk.ts').matchAll(
        /\b(?:from|join|into|update)\s+([a-z_]+)\s+(?:set|where|order|w\b|\()/g,
      ),
    ];
    expect([...new Set(tables.map((m) => m[1]))].sort()).toEqual(['users', 'walks']);
  });
});
