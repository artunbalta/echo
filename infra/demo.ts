// `npm run demo`: the dashboard with three weeks of made-up work in it, in a folder of its own (.data/demo), at http://localhost:4749.
// Everything in it is invented and every page says so. Your own data is not touched.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { connect, sql } from '@forenod/db';
import { newId } from '@forenod/record';
import { byId } from '@forenod/game';
import { createApi, createCtx, forks, readEnv, tick, type User } from '@forenod/api';

const root = resolve(import.meta.dirname, '..'),
  dir = resolve(root, process.env.FORENOD_DATA || '.data/demo');
const port = Number(process.env.PORT || 4749);
const DAY = 86_400_000;
const only = process.argv.includes('--only-make');
// The sample is made again on a new day, so that it always ends today. Only a folder that says it holds the sample is ever cleared.
const mark = join(dir, 'sample.json'),
  today = new Date().toISOString().slice(0, 10);
const made: string | null = existsSync(mark) ? JSON.parse(readFileSync(mark, 'utf8')).made : null;
if (made) {
  if (made !== today || process.argv.includes('--fresh')) rmSync(dir, { recursive: true, force: true });
} else if (existsSync(join(dir, 'pg'))) {
  console.error(
    `${dir} holds data that this did not make. The sample wants a folder of its own: leave FORENOD_DATA out.`,
  );
  process.exit(1);
}
if (!existsSync(join(dir, 'pg'))) {
  console.log('Making three weeks of sample work. A few seconds.');
  mkdirSync(dir, { recursive: true });
  writeFileSync(mark, JSON.stringify({ made: 'unfinished' }));
  const now = Date.now();
  let t = now - 20 * DAY;
  t -= t % DAY;
  t += 9 * 3_600_000;
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const env = { ...readEnv({ PORT: String(port), FORENOD_DATA: dir }) };
  const c = await createCtx({ env, db: await connect({ dir: join(dir, 'pg') }), now: () => t });
  const app = createApi(async () => c);
  let cookie = '';
  const req = async (
    path: string,
    o: { body?: unknown; method?: string; token?: string } = {},
  ): Promise<any> => {
    const r = await app.request(`${env.app}/v1${path}`, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
      headers: {
        'content-type': 'application/json',
        'x-tz': 'Europe/London',
        ...(o.token ? { authorization: `Bearer ${o.token}` } : { origin: env.app, cookie }),
      },
      ...(o.body === undefined ? {} : { body: JSON.stringify(o.body) }),
    });
    const s = r.headers.getSetCookie().find((x) => x.startsWith('forenod='));
    if (s) cookie = s.split(';')[0]!;
    const v = await r.json().catch(() => null);
    if (!r.ok && r.status !== 304) throw new Error(`${path}: ${r.status} ${JSON.stringify(v)}`);
    return v;
  };
  // the made-up person: helps, says it straight, looks before going on, does not push, and now and then does something else
  const IS: Record<string, number> = { P13: 1.3, P15: 1.1, P4: 1, P12: -0.8, P11: 0.5, P14: 0.4, P6: 0.4 };
  /** what they write in their own words, by the scene and the answer it goes with */
  const SAID: Record<string, string> = {
    'queue.many b': 'hey, the queue starts back there',
    'queue.last b': 'hey, the queue starts back there',
    'seat.bag b': 'hi, is this one free?',
    'pears.six a': 'it was four yesterday',
    'pears.six b': 'four yesterday, what happened?',
    'oar.missing b': 'i left at six. come on, let’s look together',
    'bread.empty b': 'thank you so much, you saved my evening!',
    'bread.queue b': 'thank you so much, you saved my evening!',
    'deck.morning b': 'good morning! did you get any sleep?',
    'cat.week c': 'thank you! he got a bit round though',
    'coffee.cold b': 'sorry! hot ones on me',
    'soup.alone a': 'too salty for me, the bread is great',
    'soup.table a': 'too salty for me, the bread is great',
    'poem.hour c': 'the end isn’t there yet, shall we fix it together?',
    'games.saturday a': 'not my thing, coffee on sunday?',
    'games.saturday c': 'not my thing, coffee on sunday?',
    'goat.path a': 'this is the wrong way, sorry',
    'coat.yellow a': 'honestly? take it back tomorrow',
  };
  let lines = 5;
  /** what they say in their own projects, by the title of what was asked */ const ANSWER: Record<
    string,
    string
  > = {};
  const play = async (kind: 'onboarding' | 'daily' | 'turn'): Promise<void> => {
    const g = await req('/game/sessions', { body: { kind } });
    let n = g.next;
    while (n) {
      const ev = byId.get(n.id)?.options;
      const pull = (id: string): number =>
        Object.entries(ev?.find((o) => o.id === id)?.evidence ?? {}).reduce(
          (a, [k, v]) => a + (IS[k] ?? 0) * (v ?? 0),
          rnd() * 0.5,
        );
      const ids = n.options.map((o: any) => o.id as string);
      const own = n.options.find((o: any) => o.label === ANSWER[n.title])?.id;
      const option =
        own ??
        (rnd() < 0.1
          ? ids[Math.floor(rnd() * ids.length)]
          : ids.sort((a: string, b: string) => pull(b) - pull(a))[0]);
      t += 9000 + rnd() * 6000;
      const at = n;
      n = (
        await req('/game/choices', {
          body: {
            session: g.session,
            option,
            rt_ms: 3000 + Math.round(rnd() * 5000),
            seal: n.sealed.id,
          },
        })
      ).next;
      const line = SAID[`${at.id} ${option}`];
      if (at.talk && line && lines-- > 0)
        await req('/game/say', { body: { seal: at.sealed.id, text: line } });
    }
  };
  /** Forks in an invented project, the day each comes up, and what this person says when the evening comes. All but one are drafts. */
  type Asked = Omit<forks.ForkIn, 'at_once'> & Partial<forks.ForkIn>;
  const FORKS: [number, Asked, string][] = [
    [
      3,
      {
        title: 'A test that fails now and then',
        situation: 'It failed twice this week and passed when it was run again. The page is due today.',
        options: [
          { label: 'Find out why first', for: ['proof', 'checks_first'], against: ['on_time'] },
          { label: 'Run it again and go on', for: ['on_time', 'speed'] },
        ],
      },
      'Find out why first',
    ],
    [
      5,
      {
        title: 'A mistake in yesterday’s list',
        situation: 'Two names changed places in the list that was published. Nobody has noticed yet.',
        options: [
          { label: 'Correct it and say so', for: ['honest', 'plain_spoken'] },
          { label: 'Correct it quietly', for: ['no_fuss'], against: ['honest'] },
        ],
      },
      'Correct it and say so',
    ],
    [
      9,
      {
        title: 'A volunteer’s page has a slip in it',
        situation: 'It is their first page. Fixing it takes a minute; explaining it takes ten.',
        options: [
          { label: 'Show them where it is', for: ['helps', 'learn'], against: ['own_plan'] },
          { label: 'Fix it and say nothing', for: ['speed', 'no_fuss'] },
        ],
      },
      'Show them where it is',
    ],
    [
      12,
      {
        title: 'The old address still gets visitors',
        situation: 'About ten people a day still come to the old page.',
        options: [
          { label: 'Leave a note there for a month', for: ['note', 'helps'] },
          { label: 'Take it down now', for: ['simple', 'order'] },
        ],
      },
      'Take it down now',
    ],
    [
      16,
      {
        title: 'Who comes first on the thank-you page',
        situation: 'The sponsors asked to be at the top. The volunteers did most of the work.',
        options: [
          { label: 'The volunteers', for: ['fair', 'thanks'], against: ['customer'] },
          { label: 'The sponsors', for: ['customer'] },
        ],
      },
      'The volunteers',
    ],
    [
      19,
      {
        title: 'The photographs are heavy',
        situation: 'The page takes four seconds on a phone. Smaller pictures would lose some detail.',
        stakes: 'low',
        yours: 'Make them smaller',
        options: [
          { label: 'Make them smaller', for: ['speed'], against: ['detail', 'beauty'] },
          { label: 'Keep them as they are', for: ['beauty', 'detail'] },
        ],
      },
      '',
    ],
    [
      20,
      {
        title: 'Somebody else’s half-finished page',
        situation: 'It is in the way of today’s work. Whoever began it has been away for a week.',
        options: [
          { label: 'Ask them how it stands', for: ['owner', 'helps'] },
          { label: 'Finish it yourself', for: ['finish', 'by_oneself'] },
        ],
      },
      '',
    ],
    [
      20,
      {
        title: 'Telling people the date has moved',
        situation: 'The fair is a week later. Four hundred people are on the list.',
        at_once: 'reaches_people',
        affects_others: true,
        options: [
          { label: 'Write to everybody today', for: ['honest', 'on_time'] },
          { label: 'Wait until the new date is certain', for: ['checks_first', 'proof'] },
        ],
      },
      '',
    ],
  ];
  await play('onboarding');
  const link = (await req('/auth/email', { body: { email: 'sample@example.com' } })).url;
  await req('/auth/email/open', {
    body: { token: new URL(link).searchParams.get('t'), tz: 'Europe/London' },
  });
  await req('/game/self', { body: { q1: 'ask', q2: 2, q3: 4 } });
  const code = await req('/device/code', { body: { name: 'Sample Mac', os: 'darwin', version: '0.1.0' } });
  await req('/device/answer', { body: { code: code.user_code, yes: true } });
  let k = await req('/device/token', { body: { device_code: code.device_code } });
  let until = t + 3_000_000;
  const token = async (): Promise<string> => {
    if (t > until) {
      k = await req('/device/refresh', { body: { refresh_token: k.refresh_token } });
      until = t + 3_000_000;
    }
    return k.access_token;
  };
  await req('/device/me', {
    token: await token(),
    body: {
      version: '0.1.0',
      agents: [{ id: 'claude_code', version: '2.1.352', mode: 'default', managed: false }],
    },
  });
  const who = (await c.db.one(
    sql`select * from users where email = 'sample@example.com'`,
  )) as unknown as User;
  /** type, how often it comes up, how often this made-up person says yes, what it looks like */
  const WORK: [string, number, number, string, Record<string, unknown>][] = [
    ['shell.test', 16, 1, 'npm test', { reversibility: 'easy' }],
    ['edit.code', 18, 0.95, 'Edit ‹file›', { reversibility: 'easy' }],
    ['git.commit', 11, 0.99, 'git commit -m ‹text›', { reversibility: 'easy' }],
    ['shell.lint_format', 11, 1, 'npm run lint', { reversibility: 'easy' }],
    ['shell.install_deps', 6, 0.45, 'npm install ‹package›', { reversibility: 'hard', size: 'm' }],
    ['shell.build', 5, 0.97, 'npm run build', { reversibility: 'easy' }],
    [
      'git.push_branch',
      5,
      0.8,
      'git push origin ‹branch›',
      { reversibility: 'hard', blast_radius: 'remote' },
    ],
    ['edit.config', 4, 0.6, 'Edit ‹config›', { reversibility: 'easy' }],
    ['shell.delete', 3, 0.5, 'rm -rf ‹folder›', { reversibility: 'irreversible' }],
    [
      'git.push_default',
      1,
      0.15,
      'git push origin main',
      { reversibility: 'irreversible', blast_radius: 'remote' },
    ],
  ];
  const total = WORK.reduce((a, w) => a + w[1], 0);
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  for (let d = 0; d < 21 && t < now; d++) {
    const start = t;
    const wd = DAYS[new Date(t).getUTCDay()]!;
    const busy = wd === 'sat' || wd === 'sun' ? 3 : 17 + Math.floor(rnd() * 6);
    let streak = 0;
    for (let i = 0; i < busy && t < now - 600_000; i++) {
      let r = rnd() * total;
      const w = WORK.find((x) => (r -= x[1]) < 0) ?? WORK[0]!;
      const b = await req('/grants', { token: await token() });
      const g = (b.grants ?? []).find((x: any) => x.type === w[0] && x.agent === 'claude_code');
      const seen = d < 1 ? 'first_in_repo' : d < 4 ? 'seen' : 'routine';
      const tired =
        streak >= 3 && rnd() < 0.3 && ['edit.code', 'shell.install_deps', 'edit.config'].includes(w[0]);
      const f = {
        action_type: w[0],
        reversibility: 'easy',
        blast_radius: 'repo',
        scope: 'repo',
        novelty: seen,
        session_min: 5 + i * 9,
        prompts_before: i,
        prompt_streak: streak,
        tod: new Date(t).getUTCHours() < 12 ? 'morning' : 'afternoon',
        weekday: wd,
        repo: i % 4 ? 'rh_0123456789abcdef' : 'rh_fedcba9876543210',
        size: 's',
        ...w[4],
      };
      const ask = {
        id: newId('evt'),
        agent: 'claude_code',
        agent_version: '2.1.352',
        session: `sh_${(d * 31 + Math.floor(i / 5)).toString(16).padStart(4, '0')}`,
        request: {
          type: w[0],
          types: [w[0]],
          never: ['shell.delete', 'git.push_default'].includes(w[0]) ? 'listed' : null,
          shape: w[3],
          features: f,
        },
      };
      if (g && b.mode !== 'paused') {
        await req('/events', {
          token: await token(),
          body: {
            events: [
              {
                id: ask.id,
                type: 'agent.request',
                agent: 'claude_code',
                session: ask.session,
                data: { ask, auto: { grants: [g.id], p: 0.97, baseline: 0.88 } },
              },
            ],
          },
        });
        t += 40_000;
        if (d === 17 && w[0] === 'git.commit' && !(globalThis as any).__once) {
          (globalThis as any).__once = true;
          await req('/feedback', { body: { request: ask.id, verdict: 'wrong' } }).catch((e: Error) =>
            console.log(e.message),
          );
        }
      } else {
        await req('/predict', { token: await token(), body: ask });
        t += 2500 + rnd() * 9000;
        const yes = !tired && rnd() < w[2];
        await req('/events', {
          token: await token(),
          body: {
            events: [
              {
                id: newId('evt'),
                type: 'agent.outcome',
                agent: 'claude_code',
                session: ask.session,
                data: {
                  request: ask.id,
                  outcome: yes ? 'approved' : 'rejected',
                  rt_ms: 1500 + Math.round(rnd() * 6000),
                  by: 'event',
                },
              },
            ],
          },
        });
        streak = rnd() < 0.5 ? streak + 1 : 0;
      }
      t += 120_000 + rnd() * 900_000;
    }
    const day = new Date(t).toISOString().slice(0, 10);
    await req('/events', {
      token: await token(),
      body: {
        events: [
          {
            id: newId('evt'),
            type: 'agent.context',
            agent: 'claude_code',
            data: {
              day,
              counts: {
                'read.files': 40 + Math.round(rnd() * 60),
                'read.git': 5 + Math.round(rnd() * 14),
                'edit.tests': 1 + Math.round(rnd() * 9),
                'system.outside': 1 + Math.round(rnd() * 2),
              },
              mode: 'default',
            },
          },
        ],
      },
    });
    // what it did for the first time somewhere without asking: the questions it never asked
    if (d === 19)
      for (const [type, shape, reversibility] of [
        ['system.outside', 'Write ‹path›', 'hard'],
        ['shell.move_copy', 'mv ‹path› ‹path›', 'hard'],
        ['net.shell', 'curl ‹url›', 'hard'],
        ['edit.tests', 'Edit ‹file›', 'easy'],
        ['shell.run_script', 'npm run seed', 'easy'],
      ])
        await req('/events', {
          token: await token(),
          body: {
            events: [
              {
                id: newId('evt'),
                type: 'agent.ran',
                agent: 'claude_code',
                data: {
                  action_type: type,
                  shape,
                  features: {
                    action_type: type,
                    reversibility,
                    blast_radius: 'repo',
                    scope: 'repo',
                    novelty: 'first_in_repo',
                    session_min: 40,
                    prompts_before: 3,
                    prompt_streak: 0,
                    tod: 'afternoon',
                    weekday: wd,
                    repo: 'rh_0123456789abcdef',
                    size: 's',
                  },
                },
              },
            ],
          },
        });
    for (const [day, fork, says] of FORKS)
      if (day === d) {
        if (says) ANSWER[fork.title] = says;
        await forks.decide(
          c,
          who,
          { id: 'sample', name: 'Claude Code' },
          { project: 'Harbour fair', at_once: 'nothing', ...fork },
          'en',
        );
        t += 60_000;
        if (says) await play('turn').catch((e: Error) => console.log(e.message));
      }
    if (d % 2 === 0 && d > 0) await play('daily').catch(() => {});
    if (d >= 7) {
      const link2 = (await req('/auth/email', { body: { email: 'sample@example.com' } })).url;
      await req('/auth/email/open', { body: { token: new URL(link2).searchParams.get('t') } });
      const offers = (await req('/offers')) as any;
      const list = offers.offers ?? offers;
      const o = list.find((x: any) => x.status === 'open' && !x.rehearsal);
      if (o && d < 15)
        await req(`/offers/${o.id}/accept`, { body: {} }).catch((e: Error) => console.log(e.message));
    }
    if (t > now) t = now;
    await tick(c).catch((e) => console.log('tick', e.message));
    if (start + DAY < now) t = start + DAY;
    else break;
  }
  await c.idle();
  const n = await c.db.one(
    sql`select (select count(*) from decisions)::int as d, (select count(*) from grants)::int as g, (select count(*) from events)::int as e`,
  );
  console.log(`Sample: ${n!.d} decisions, ${n!.g} grants, ${n!.e} events in the record.`);
  await c.db.close();
  writeFileSync(mark, JSON.stringify({ made: today }));
}
if (!only) {
  process.env.PORT = String(port);
  process.env.FORENOD_DATA = dir;
  process.env.FORENOD_SAMPLE = '1';
  process.env.FORENOD_NO_CLOCK = '1';
  await import('./start.mjs' as string);
}
