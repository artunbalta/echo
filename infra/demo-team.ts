// `npm run demo:team`: a made-up team with three weeks behind it, in a folder of its own (.data/demo-team), at http://localhost:4748.
// Two of them have lent their echo. The people, their old reviews and every choice are invented, and every page says so. The numbers
// on the Friday page are counted from what these invented people did, by the same code that counts for anybody: they show what the page
// looks like, and say nothing about how well an echo knows a real person. Your own data is not touched.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { connect, sql } from '@forenod/db';
import { createApi, createCtx, forks, loans, readEnv, tick, type User } from '@forenod/api';

const root = resolve(import.meta.dirname, '..'),
  dir = resolve(root, process.env.FORENOD_DATA || '.data/demo-team');
const port = Number(process.env.PORT || 4748);
const DAY = 86_400_000,
  MIN = 60_000;
const mark = join(dir, 'sample.json'),
  today = new Date().toISOString().slice(0, 10);
const made: string | null = existsSync(mark) ? JSON.parse(readFileSync(mark, 'utf8')).made : null;
// Only a folder that says it holds the sample is ever cleared. It is made again on a new day, so that it always ends today.
if (made) {
  if (made !== today || process.argv.includes('--fresh')) rmSync(dir, { recursive: true, force: true });
} else if (existsSync(join(dir, 'pg'))) {
  console.error(
    `${dir} holds data that this did not make. The sample wants a folder of its own: leave FORENOD_DATA out.`,
  );
  process.exit(1);
}

type Fork = Omit<forks.ForkIn, 'at_once'>;
/** Twelve things a team keeps coming back to, each about one part of an invented shop. */
const ABOUT: ((x: string) => Omit<Fork, 'project'>)[] = [
  (x) => ({
    title: `Cover the ${x} with a test now?`,
    situation: 'It is written, and it works when tried by hand.',
    options: [
      { label: 'Write the test first', for: ['proof', 'safety'], against: ['speed'] },
      { label: 'Ship it and test later', for: ['speed', 'today'], against: ['proof'] },
    ],
  }),
  (x) => ({
    title: `When the service behind the ${x} does not answer`,
    situation: 'It happens about once a day. The page waits with it.',
    options: [
      { label: 'Give up after ten seconds and say so', for: ['safety', 'edge_cases'] },
      { label: 'Leave it as it is', for: ['simple', 'speed'], against: ['safety'] },
    ],
  }),
  (x) => ({
    title: `The new ${x} behind a switch?`,
    situation: 'It takes the place of the old one for everybody.',
    options: [
      { label: 'A few people first', for: ['way_back', 'safety'], against: ['speed'] },
      { label: 'Everybody at once', for: ['speed', 'simple'], against: ['way_back'] },
    ],
  }),
  (x) => ({
    title: `One change or two for the ${x}?`,
    situation: 'A clean-up came along with it. Together they touch forty files.',
    options: [
      { label: 'Two, the clean-up on its own', for: ['small_steps', 'clear'] },
      { label: 'One, it belongs together', for: ['speed', 'simple'] },
    ],
  }),
  (x) => ({
    title: `The ${x} is slow with many rows`,
    situation: 'Nobody has that many yet. Two customers will by spring.',
    options: [
      { label: 'Write it down for later', for: ['today', 'simple'] },
      { label: 'Make it fast now', for: ['finish', 'safety'], against: ['today'] },
    ],
  }),
  (x) => ({
    title: `The same code twice in the ${x}`,
    situation: 'Both copies are twelve lines long and differ in one.',
    options: [
      { label: 'Make one of them', for: ['order', 'one_place'] },
      { label: 'Leave both', for: ['simple', 'speed'] },
    ],
  }),
  (x) => ({
    title: `What to call the folder of the ${x}`,
    situation: 'Two words are used for the same thing in the code.',
    stakes: 'low',
    options: [
      { label: 'The word the customers use', for: ['clear', 'customer'] },
      { label: 'The word most files use', for: ['usual', 'order'] },
    ],
  }),
  (x) => ({
    title: `A line on why the ${x} waits twice?`,
    situation: 'It looks like a mistake, and it isn’t one.',
    stakes: 'low',
    options: [
      { label: 'Write the line', for: ['clear', 'explained'] },
      { label: 'The code says it', for: ['simple'] },
    ],
  }),
  (x) => ({
    title: `A loose or an exact type for the ${x}?`,
    situation: 'The other side sometimes sends a field nobody asked for.',
    options: [
      { label: 'The exact one', for: ['safety', 'clear'] },
      { label: 'A loose one, it changes often', for: ['speed'] },
    ],
  }),
  (x) => ({
    title: `The old code of the ${x} that nothing calls`,
    situation: 'It has been there for a year.',
    stakes: 'low',
    options: [
      { label: 'Take it out with this change', for: ['order', 'simple'] },
      { label: 'Leave it, it is another change', for: ['small_steps'] },
    ],
  }),
  (x) => ({
    title: `A general ${x}, or only what is needed?`,
    situation: 'There are two uses now, and there may be a third.',
    options: [
      { label: 'Only what is needed', for: ['simple', 'today'] },
      { label: 'The general one', for: ['later_easier'], against: ['simple'] },
    ],
  }),
  (x) => ({
    title: `A new package for the ${x}?`,
    situation: 'It saves about a day. It was last changed three years ago.',
    options: [
      { label: 'Write the forty lines ourselves', for: ['safety', 'by_oneself'] },
      { label: 'Take the package', for: ['speed', 'today'], against: ['safety'] },
    ],
  }),
];
const PARTS = ['refund', 'basket', 'search', 'sign-in', 'invoice', 'export', 'coupon', 'photo upload'];

if (!existsSync(join(dir, 'pg'))) {
  console.log('Making three weeks of an invented team. A few seconds.');
  mkdirSync(dir, { recursive: true });
  writeFileSync(mark, JSON.stringify({ made: 'unfinished' }));
  const now = Date.now();
  // from a Monday morning, three working weeks ago and a bit
  let t = now - 23 * DAY;
  while (new Date(t).getUTCDay() !== 1) t += DAY;
  t = Date.parse(`${new Date(t).toISOString().slice(0, 10)}T08:00:00Z`);
  let seed = 11;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  // the lot that picks which answers are checked has to fall the same way each time the sample is made
  Math.random = rnd;
  const env = readEnv({ PORT: String(port), FORENOD_DATA: dir });
  const c = await createCtx({ env, db: await connect({ dir: join(dir, 'pg') }), now: () => t });
  const app = createApi(async () => c);
  const req = async (
    path: string,
    o: { cookie?: string; body?: unknown; token?: string; method?: string },
  ) => {
    const r = await app.request(`${env.app}/v1${path}`, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
      headers: {
        'content-type': 'application/json',
        'x-tz': 'Europe/London',
        ...(o.token ? { authorization: `Bearer ${o.token}` } : { origin: env.app, cookie: o.cookie ?? '' }),
      },
      ...(o.body === undefined ? {} : { body: JSON.stringify(o.body) }),
    });
    const cookie = r.headers
      .getSetCookie()
      .find((x) => x.startsWith('forenod='))
      ?.split(';')[0];
    const v = (await r.json().catch(() => null)) as any;
    if (!r.ok) throw new Error(`${path}: ${r.status} ${JSON.stringify(v)}`);
    return { v, cookie };
  };
  const signIn = async (email: string, name?: string): Promise<string> => {
    const { url } = (await req('/auth/email', { body: { email } })).v;
    const { cookie } = await req('/auth/email/open', {
      body: { token: new URL(url).searchParams.get('t'), tz: 'Europe/London' },
    });
    if (name) await req('/me/settings', { cookie: cookie!, method: 'PATCH', body: { name } });
    return cookie!;
  };
  const userOf = async (email: string): Promise<User> =>
    (await c.db.one(sql`select * from users where email = ${email}`)) as unknown as User;

  const boss = await signIn('sample@example.com', 'Deniz (invented)');
  await req('/team', { cookie: boss, body: { name: 'An invented shop' } });
  const pay = (await req('/billing/checkout', { cookie: boss, body: { price: 'team_10' } })).v.url;
  await req(`/practice/checkout/${new URL(pay).pathname.split('/').pop()}`, { cookie: boss, body: {} });
  const mails = ['bora', 'nil', 'ece', 'can'].map((n) => `${n}@example.com`);
  const { links } = (await req('/team/invites', { cookie: boss, body: { emails: mails } })).v;
  const names = ['Bora', 'Nil', 'Ece', 'Can'].map((n) => `${n} (invented)`);
  const cookies: string[] = [];
  for (const [i, m] of mails.entries()) {
    cookies[i] = await signIn(m, names[i]);
    await req('/team/join', {
      cookie: cookies[i]!,
      body: { token: new URL(links[i]).searchParams.get('t') },
    });
  }
  /** what weighs for them, in the words that are on the table. It is how they choose here, and nobody but this file knows it. */
  type Lender = {
    i: number;
    handle: string;
    is: Record<string, number>;
    past: [string, 'a' | 'b', number][];
  };
  const LENDERS: Lender[] = [
    {
      i: 0,
      handle: 'bora',
      is: {
        proof: 1.2,
        safety: 0.9,
        way_back: 0.9,
        edge_cases: 0.6,
        speed: -0.5,
        small_steps: 0.6,
        clear: 0.4,
      },
      past: [
        ['tests', 'a', 16],
        ['edges', 'a', 14],
        ['way_back', 'a', 9],
        ['size', 'a', 8],
        ['later', 'a', 6],
        ['explain', 'a', 8],
        ['names', 'b', 5],
        ['verdict', 'a', 6],
      ],
    },
    {
      i: 1,
      handle: 'nil',
      is: { simple: 1.2, today: 0.9, speed: 0.5, usual: 0.6, order: 0.3, safety: 0.2, later_easier: -0.6 },
      past: [
        ['simple', 'a', 14],
        ['leftovers', 'a', 8],
        ['later', 'b', 14],
        ['usual', 'a', 9],
        ['tests', 'b', 6],
        ['explain', 'b', 6],
      ],
    },
  ];
  for (const x of LENDERS) {
    const code = (await req('/device/code', { body: { name: 'Sample Mac', os: 'darwin', version: '0.1.0' } }))
      .v;
    await req('/device/answer', { cookie: cookies[x.i]!, body: { code: code.user_code, yes: true } });
    const { access_token } = (await req('/device/token', { body: { device_code: code.device_code } })).v;
    let n = 0;
    const choices = x.past.flatMap(([kind, way, k]) =>
      Array.from({ length: k }, () => ({
        key: createHash('sha256').update(`github:sample:${x.handle}:${n}`).digest('hex').slice(0, 24),
        kind,
        way,
        at: new Date(t - (5 + 4 * n++) * DAY).toISOString(),
        project: 'invented/shop',
        on: 'An invented change',
      })),
    );
    await req('/learn', { token: access_token, body: { source: 'github', v: 1, choices } });
    await req('/echo', {
      cookie: cookies[x.i]!,
      // the first lets whoever runs the team read what it got wrong, and the second does not
      body: { yes: true, terms: loans.LENDING, handle: x.handle, everyone: true, shows: x.i === 0 },
    });
  }
  const gumbel = (): number => -Math.log(-Math.log(Math.min(0.999999, Math.max(1e-6, rnd()))));
  const weigh = (is: Record<string, number>, o: Fork['options'][number]): number =>
    (o.for ?? []).reduce((a, w) => a + (is[w] ?? 0), 0) -
    (o.against ?? []).reduce((a, w) => a + (is[w] ?? 0), 0);
  const choose = (is: Record<string, number>, f: Fork, sharp: number): number =>
    f.options.map((o, i) => [sharp * weigh(is, o) + gumbel(), i] as const).sort((a, b) => b[0] - a[0])[0]![1];
  /** an agent on its own goes for what is quickest to finish, most of the time */ const AGENT = {
    speed: 1,
    today: 0.6,
    simple: 0.7,
    proof: 0.3,
  };
  const asking = [await userOf(mails[2]!), await userOf(mails[3]!)];
  const all = ABOUT.flatMap((f) => PARTS.map(f))
    .map((f) => [rnd(), f] as const)
    .sort((a, b) => a[0] - b[0])
    .map((x) => x[1]);
  const wants = new Map<string, number>();
  let k = 0;
  while (t < now - 5 * MIN) {
    const wd = new Date(t).getUTCDay();
    const start = t;
    if (wd > 0 && wd < 6)
      for (let i = 0; i < 3 + Math.floor(rnd() * 3) && t < now - 5 * MIN; i++) {
        t += (30 + Math.floor(rnd() * 70)) * MIN;
        const f = all[k++ % all.length]!,
          x = LENDERS[rnd() < 0.65 ? 0 : 1]!;
        wants.set(`${x.handle}:${f.title}`, choose(x.is, f, 1.6));
        await forks
          .decide(
            c,
            asking[+(rnd() < 0.5)]!,
            rnd() < 0.6 ? { id: 'sample', name: 'Claude Code' } : { id: 'sample2', name: 'Codex' },
            {
              ...f,
              project: 'shop',
              at_once: 'nothing',
              as: x.handle,
              yours: f.options[choose(AGENT, f, 1.5)]!.label,
            },
            'en',
          )
          .catch((e: Error) => console.log(e.message));
      }
    t = Math.min(now, Math.max(t, start + 9 * 60 * MIN));
    await tick(c).catch((e: Error) => console.log('tick', e.message));
    // most evenings they settle what waits, without having looked at what was said
    if (wd > 0 && wd < 6 && t < now)
      for (const x of LENDERS)
        if (rnd() < 0.75)
          for (const q of await c.db.all(
            sql`select q.id, q.data from questions q where q.user_id = (select id from users where email = ${mails[x.i]!}) and q.kind = 'lent' and q.status in ('open', 'shown') order by q.created_at`,
          )) {
            if (rnd() < 0.12) continue;
            const way = wants.get(`${x.handle}:${q.data.title}`);
            if (way !== undefined) await loans.settleAsk(c, await userOf(mails[x.i]!), q.id, 'abcd'[way]!);
          }
    if (t >= now) break;
    t = start + DAY;
  }
  t = now;
  await tick(c).catch((e: Error) => console.log('tick', e.message));
  await c.idle();
  const n = (await c.db.one(
    sql`select (select count(*)::int from asks) as a, (select count(*)::int from asks where settled_at is not null) as s, (select count(*)::int from outbox where kind = 'friday') as f`,
  ))!;
  console.log(`Sample: ${n.a} questions to two lent echoes, ${n.s} of them settled, ${n.f} Friday letters.`);
  await c.db.close();
  writeFileSync(mark, JSON.stringify({ made: today }));
}
if (!process.argv.includes('--only-make')) {
  process.env.PORT = String(port);
  process.env.FORENOD_DATA = dir;
  process.env.FORENOD_SAMPLE = '1';
  process.env.FORENOD_NO_CLOCK = '1';
  console.log(
    `  Sign in as sample@example.com (runs the team), bora@example.com (lent an echo) or ece@example.com (asks it),\n  with the link that shows on the page. Then: http://localhost:${port}/app/team/friday`,
  );
  await import('./start.mjs' as string);
}
