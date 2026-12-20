import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { sql } from '@forenod/db';
import { packLine } from '@forenod/taxonomy/line.ts';
import { REVIEW_RULES } from '@forenod/taxonomy/reviews.ts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { world, type World } from '../../../apps/api/test/help.ts';
import { command } from '../src/commands/index.ts';
import { QUERY, learn, read, sinceOf, toSend, type Gh } from '../src/commands/learn.ts';
import { partOf } from '../src/commands/pretest.ts';

// `gh` here is a small program of the test's own. Every review in it is invented, and nobody's account on GitHub is ever asked.

const root = realpathSync(mkdtempSync(join(tmpdir(), 'forenod-learn-')));
const bin = join(root, 'bin');
const log = join(root, 'asked.jsonl');
let w: World,
  url = '',
  cookie = '',
  server: ReturnType<typeof serve>;
let printed = '';
const write = process.stdout.write.bind(process.stdout);
async function quiet(f: () => Promise<number>): Promise<{ code: number; text: string }> {
  printed = '';
  (process.stdout as any).write = (s: string) => {
    printed += s;
    return true;
  };
  try {
    return { code: await f(), text: printed };
  } finally {
    (process.stdout as any).write = write;
  }
}
const run = (...argv: string[]) => quiet(() => command(argv));
async function login(): Promise<void> {
  const p = run('login', '--server', url);
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 40));
    const m = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(printed);
    if (m) {
      await w.req('/device/answer', { body: { code: m[1], yes: true }, cookie });
      break;
    }
  }
  await p;
}
interface Inv {
  state?: string;
  body?: string;
  said?: string[];
  days?: number;
  repo?: string;
  title?: string;
}
/** Invented changes with invented reviews, as `gh api graphql` prints them. */
const pages = (all: Inv[], size = 25) => {
  const nodes = all.map((x, i) => {
    const at = new Date(Date.now() - (x.days ?? i + 2) * 86_400_000).toISOString();
    const said = x.said ?? [];
    return {
      number: i + 1,
      title: x.title ?? `Change number ${i}`,
      repository: { nameWithOwner: x.repo ?? 'acme/shop' },
      reviews: {
        totalCount: 1,
        nodes: [
          {
            id: `PRR_${i}`,
            state: x.state ?? 'COMMENTED',
            body: x.body ?? '',
            submittedAt: at,
            comments: {
              totalCount: said.length,
              nodes: said.map((body, j) => ({ id: `PRRC_${i}_${j}`, body, createdAt: at })),
            },
          },
        ],
      },
    };
  });
  const out: object[] = [];
  for (let i = 0; i < Math.max(1, nodes.length); i += size)
    out.push({
      data: {
        search: {
          issueCount: nodes.length,
          pageInfo: { hasNextPage: i + size < nodes.length, endCursor: `c${i / size + 1}` },
          nodes: nodes.slice(i, i + size),
        },
      },
    });
  return out;
};
const YEAR: Inv[] = [
  ...Array.from({ length: 12 }, () => ({
    state: 'CHANGES_REQUESTED',
    said: ['Please add a test for the refund, because this broke twice last year.', 'Thanks for doing this!'],
  })),
  ...Array.from({ length: 9 }, () => ({ said: ['What happens if the list is empty?'] })),
  ...Array.from({ length: 6 }, () => ({ state: 'APPROVED', said: ['The name is fine'] })),
  ...Array.from({ length: 4 }, () => ({ state: 'APPROVED' })),
  { said: ['```suggestion\nconst token = "ghp_abcdefghijklmnopqrstuvwxyz0123"\n```'] },
  {
    title: 'Rotate ghp_abcdefghijklmnopqrstuvwxyz0123456789 for ada@example.com',
    repo: 'acme/vault',
    said: ['Do we need this class?\n```ts\nexport class Secret { key = "hunter2hunter2" }\n```'],
  },
  { days: 900, said: ['Can we simplify this?'] },
];
/** A stand-in for GitHub's own program: it prints what it was told to and writes down what it was asked. */
function putGh(o: { me?: string; pages?: object[] } = {}): void {
  mkdirSync(bin, { recursive: true });
  writeFileSync(
    join(root, 'said.json'),
    JSON.stringify({ me: o.me ?? 'ada', pages: o.pages ?? pages(YEAR) }),
  );
  writeFileSync(
    join(bin, 'gh'),
    `#!${process.execPath}
const fs = require('node:fs');
const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ a, prompt: process.env.GH_PROMPT_DISABLED }) + '\\n');
const s = JSON.parse(fs.readFileSync(${JSON.stringify(join(root, 'said.json'))}, 'utf8'));
if (!s.me) { console.error('To get started with GitHub CLI, please run:  gh auth login'); process.exit(4); }
if (a[0] === 'api' && a[1] === 'user') { console.log(s.me); process.exit(0); }
if (a[0] === 'api' && a[1] === 'graphql') {
  const after = (a.find((x) => x.startsWith('after=')) || 'after=c0').slice(7);
  const p = s.pages[Number(after)];
  if (!p) process.exit(1);
  console.log(JSON.stringify(p));
  process.exit(0);
}
process.exit(2);
`,
  );
  chmodSync(join(bin, 'gh'), 0o755);
}
const asked = (): { a: string[]; prompt: string }[] =>
  existsSync(log)
    ? readFileSync(log, 'utf8')
        .trim()
        .split('\n')
        .map((l) => JSON.parse(l))
    : [];
/** The whole of it with somebody at the terminal, who answers as told. */
function at(answers: boolean[], flags: Record<string, string | boolean> = {}) {
  const asked: string[] = [];
  return quiet(() =>
    learn(flags, ['github'], {
      live: true,
      ask: async (q, o) => {
        asked.push(q);
        return o?.assume ? true : (answers.shift() ?? false);
      },
    }),
  ).then((r) => ({ ...r, asked }));
}
const rows = async () =>
  (await w.c.db.all(sql`select kind, way, data, because from learnt order by at desc`)) as any[];

beforeAll(async () => {
  Object.assign(process.env, {
    HOME: join(root, 'home'),
    FORENOD_HOME: join(root, 'home', '.forenod'),
    CLAUDE_CONFIG_DIR: join(root, 'home', '.claude'),
    CODEX_HOME: join(root, 'home', '.codex'),
    FORENOD_NO_BACKGROUND: '1',
    // only the stand-in, and not whatever `gh` there is on this computer
    PATH: `${bin}:/usr/bin:/bin`,
  });
  mkdirSync(join(root, 'home'), { recursive: true });
  putGh();
  w = await world();
  await new Promise<void>((r) => {
    server = serve({ fetch: w.app.fetch, port: 0 }, (i) => {
      url = `http://localhost:${(i as AddressInfo).port}`;
      r();
    });
  });
  w.c.env.app = url;
  w.clock.t = Date.now();
  cookie = await w.signIn('ada@example.com');
});
afterAll(async () => {
  server.close();
  await w.done();
  rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
  rmSync(log, { force: true });
  putGh();
});

describe('forenod lookback github', () => {
  test('is reached from the command line, reads the day, and asks the stand-in for no words', async () => {
    const r = await run('lookback', 'github', '--since', '10d', '--repo', 'acme/shop');
    expect(r.code).toBe(0);
    // everything invented for this file is on its first look: in the last ten days, and in the ten before
    expect(r.text).toMatch(/changes you looked at for the first time\s+\d+\s+\d+/);
    expect(r.text).toMatch(/Too few to compare/);
    const text = JSON.stringify(asked());
    expect(text).toContain('repo:acme/shop');
    expect(text).not.toMatch(/\bbody\b|\btitle\b|comments/);
  });
});
describe('forenod learn github', () => {
  test('before there is an account it only reads, says what it made of it, and sends nothing', async () => {
    const r = await run('learn', 'github');
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/signed in as ada/);
    // 12 asks for a test, 9 for an empty list, 6 names that are fine, 1 class: 28 of 41 remarks
    expect(r.text).toMatch(/\b41\b.*remarks of yours read/);
    expect(r.text).toMatch(/\b28\b.*understood as a choice \(68 in 100\)/);
    expect(r.text).toMatch(/\b13\b.*left out/);
    expect(r.text).toMatch(/12.*thanks, agreement or an answer/);
    expect(r.text).toMatch(/1.*only code, a suggestion or a quote/);
    expect(r.text).toMatch(/18.*times you held a change, or let it in/);
    expect(r.text).toMatch(/4.*approvals without a remark/);
    expect(r.text).toMatch(/Not set up yet/);
    expect(await w.c.db.one(sql`select count(*)::int as n from learnt`)).toEqual({ n: 0 });
  });
  test('asks GitHub only for their own reviews, and never for code, a diff, a file or a key', async () => {
    await run('learn', 'github', '--repo', 'acme/shop', '--repo=acme/vault', '--since', '90d');
    const all = asked();
    expect(all.length).toBeGreaterThan(1);
    expect(all.every((x) => x.prompt === '1')).toBe(true);
    const text = JSON.stringify(all);
    expect(text).not.toMatch(/diffHunk|\bdiff\b|patch|\bpath\b|files|auth token|GH_TOKEN|bodyHTML/);
    const q = all[1]!.a.find((x) => x.startsWith('q='))!;
    expect(q).toContain('reviewed-by:ada');
    expect(q).toContain('-author:ada');
    expect(q).toContain('repo:acme/shop repo:acme/vault');
    expect(QUERY).toContain('reviews(author: $me');
  });
  test('reads every page, and says so when GitHub stops on the way', async () => {
    const all = pages(YEAR, 10);
    putGh({ pages: all });
    expect((await run('learn', 'github')).text).toMatch(/\b41\b.*remarks/);
    putGh({ pages: all.slice(0, 2) });
    expect((await run('learn', 'github')).text).toMatch(/GitHub stopped answering on the way/);
  });
  test('says what to do without gh, or when nobody is signed in to it', async () => {
    const gone: Gh = () => ({ ok: false, out: '', missing: true });
    expect((await quiet(() => learn({}, ['github'], { gh: gone }))).text).toMatch(/cli\.github\.com/);
    putGh({ me: '' });
    const r = await run('learn', 'github');
    expect(r.code).toBe(1);
    expect(r.text).toMatch(/gh auth login/);
    expect((await run('learn', 'github', '--since', 'soon')).code).toBe(1);
    expect((await run('learn', 'github', '--repo', 'not a repo')).code).toBe(1);
    expect((await run('learn', 'gitlab')).code).toBe(1);
  });
  test('shows three as they would go, and sends nothing after a no', async () => {
    await login();
    const r = await at([false]);
    expect(r.asked).toHaveLength(1);
    expect(r.asked[0]).toMatch(/Send these \d+ choices/);
    expect(r.text.match(/"key":"[0-9a-f]{24}"/g)).toHaveLength(3);
    expect(r.text).toMatch(/Nothing was sent/);
    expect(await rows()).toEqual([]);
  });
  test('the first yes sends choices and no sentence of theirs; the second, on its own, sends the reasons', async () => {
    const r = await at([true, false]);
    expect(r.asked[1]).toMatch(/Keep these 12 lines/);
    expect(r.text).toMatch(/because this broke twice last year/);
    let all = await rows();
    expect(all).toHaveLength(40);
    expect(all.every((x) => x.because === null)).toBe(true);
    const text = JSON.stringify(all);
    expect(text).not.toMatch(/broke twice|hunter2|const token|export class|ghp_|ada@example/);
    expect(text).toMatch(/Rotate/);
    // what was too long ago was not read
    expect(all.filter((x) => x.kind === 'simple')).toHaveLength(1);

    const again = await at([true, true]);
    expect(again.text).toMatch(/40 were known already/);
    all = await rows();
    expect(all).toHaveLength(40);
    expect(all.filter((x) => x.because)).toHaveLength(12);
    expect(all.find((x) => x.because).because).toBe('because this broke twice last year');
  });
  test('--yes is a yes to the choices, and never to their own words', async () => {
    expect((await run('learn', '--forget', '--yes')).text).toMatch(/Gone: 40/);
    const r = await run('learn', 'github', '--yes', '--no-titles');
    expect(r.text).toMatch(/Learnt from 40/);
    expect(r.text).toMatch(/--yes does not count as one/);
    const all = await rows();
    expect(all.every((x) => x.because === null && x.data.on === null)).toBe(true);
  });
  test('is listed, and deleted one at a time, words only, or all of it', async () => {
    await at([true, true]);
    const l = await run('learn', '--list');
    expect(l.text).toMatch(/40 choices read out of your past reviews/);
    expect(l.text).toMatch(/A change came without a test: Ask for a test first/);
    expect(l.text).toMatch(/20 more: --all/);
    const id = /lrn_\w+/.exec(l.text)![0];
    expect((await run('learn', '--forget', id)).text).toMatch(/Gone: 1\b/);
    expect((await run('learn', '--forget', id)).code).toBe(1);
    expect((await run('learn', '--forget', 'words')).text).toMatch(/Your words are gone/);
    expect((await rows()).some((x) => x.because)).toBe(false);
    // without a yes nothing goes
    expect((await run('learn', '--forget')).text).toMatch(/Nothing was deleted/);
    expect(await rows()).toHaveLength(39);
    expect((await run('learn', '--forget', '--yes')).text).toMatch(/Gone: 39/);
    expect((await run('learn', '--list')).text).toMatch(/Nothing from your past was learnt/);
  });
  test('says all of it in Turkish', async () => {
    const r = await run('learn', 'github', '--lang', 'tr');
    expect(r.text).toMatch(/yazdığın not okundu/);
    expect(r.text).toMatch(/Önce test iste/);
    expect(r.text).not.toMatch(/\b(?:remarks|choices|left out|Nothing)\b/);
    await run('learn', '--list', '--lang', 'en');
  });
});
/** Somebody invented who asks for a test far more often than people in general do, from one change to the next. */
const TESTER: Inv[] = Array.from({ length: 90 }, (_, i) => ({
  days: 3 + i * 3,
  said:
    i % 5 < 3
      ? ['Please add a test for this one.', ...(i % 2 ? ['Can we simplify this?'] : [])]
      : [
          [
            'What happens if the list is empty?',
            'Can we simplify this?',
            'Could you add a comment on why this is here?',
          ][i % 3]!,
        ],
}));
const line = (text: string): string | undefined => /forenod-test-\S+/.exec(text)?.[0];
describe('forenod learn github --test', () => {
  const files = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? files(join(d, f.name)) : [`${join(d, f.name)} ${statSync(join(d, f.name)).mtimeMs}`],
    );
  const fetched: string[] = [];
  const real = globalThis.fetch;
  beforeEach(() => {
    putGh({ pages: pages(TESTER) });
    fetched.length = 0;
    globalThis.fetch = (async (...a: Parameters<typeof fetch>) => {
      fetched.push(String(a[0]));
      return real(...a);
    }) as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = real;
    process.env.FORENOD_HOME = join(root, 'home', '.forenod');
  });
  test('shows the score beside the two that do not know the person, and keeps and sends nothing', async () => {
    const was = files(join(root, 'home'));
    const r = await run('learn', 'github', '--test');
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/Nothing is kept and nothing is sent/);
    expect(r.text).toMatch(/117.*remarks of yours read/);
    expect(r.text).toMatch(/4\d.*the oldest, were only learnt from/);
    expect(r.text).toMatch(/\d\d.*were guessed, on \d+ changes since/);
    const n = [...r.text.matchAll(/^ {2}(\d+) +(your echo|always what|a coin)/gm)].map((m) => Number(m[1]));
    expect(n).toHaveLength(4);
    expect(n[0]!).toBeGreaterThan(n[2]!);
    expect(r.text).toMatch(/points better than going by what reviewers in general ask for\. Luck does not/);
    expect(r.text).toMatch(/it promises nothing/);
    // only their score: nothing about which change, which remark, or what they tend to ask for
    expect(r.text).not.toMatch(/Change number|acme|[Tt]est for|Ask for a test/);
    expect(fetched).toEqual([]);
    expect(files(join(root, 'home'))).toEqual(was);
    expect(line(r.text)).toBeUndefined();
  });
  test('works for somebody who has no account and has never set anything up', async () => {
    process.env.FORENOD_HOME = join(root, 'nobody');
    const r = await run('learn', 'github', '--test');
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/your echo/);
    expect(r.text).not.toMatch(/Not set up/);
    expect(existsSync(join(root, 'nobody'))).toBe(false);
  });
  test('says it is too few to say, and how many it would take', async () => {
    putGh({ pages: pages(YEAR) });
    const r = await run('learn', 'github', '--test', '--group');
    expect(r.text).toMatch(/Too few to say\./);
    expect(r.text).toMatch(/\d+ are missing, or some \d+ more remarks of the kind you write/);
    expect(r.text).not.toMatch(/your echo|in 100/);
    expect(r.text).toMatch(/no line for the group/);
    // nobody to learn from at all
    putGh({ pages: pages([{ said: ['Thanks!'] }]) });
    expect((await run('learn', 'github', '--test')).text).toMatch(
      /70 are missing, or some 402 more remarks\./,
    );
  });
  test('makes a line for a group only after a yes of their own, which --yes is not', async () => {
    const no = await run('learn', 'github', '--test', '--group', '--yes');
    expect(no.text).toMatch(/--yes does not count as one/);
    expect(line(no.text)).toBeUndefined();
    const said = await at([false], { test: true, group: true });
    expect(said.asked).toEqual(['Make the line?']);
    expect(said.text).toMatch(/whoever you give yours to could read it out of the line if they tried/);
    expect(line(said.text)).toBeUndefined();
    const yes = await at([true], { test: true, group: true });
    const l = line(yes.text)!;
    const p = partOf(l)!;
    expect(p.part.guesses).toBeGreaterThan(30);
    // the same past gives the same line
    expect(line((await at([true], { test: true, group: true })).text)).toBe(l);
    expect(fetched).toEqual([]);
  });
  const made = (own: number, n: [number, number, number, number]) => packLine('test', REVIEW_RULES, own, n);
  test('adds up what several said yes to, and never says what one of them had', async () => {
    const all = [
      made(1, [71, 83, 61, 52]),
      made(2, [89, 77, 62, 53]),
      made(3, [97, 79, 63, 56]),
      made(4, [113, 74, 59, 54]),
    ];
    const r = await run('learn', '--add', ...all);
    expect(r.code).toBe(0);
    expect(r.text).toMatch(/4 people, 370 guesses/);
    expect(r.text).toMatch(/^ {2}78 +their echoes/m);
    expect(r.text).toMatch(/points better than going by what reviewers in general ask for/);
    for (const one of ['71', '89', '97', '113', '83', '77', '79', '74'])
      expect(r.text).not.toMatch(new RegExp(`\\b${one}\\b`));
    expect(fetched).toEqual([]);
    // the same person twice is one person
    const twice = await run('learn', '--add', ...all, all[0]!);
    expect(twice.text).toMatch(/1 came twice, and was counted once/);
    expect(twice.text).toMatch(/4 people/);
  });
  test('gives no total of two, since each could take their own off it', async () => {
    const two = [made(1, [71, 83, 61, 52]), made(2, [89, 77, 62, 53])];
    for (const some of [two, [two[0]!], [two[0]!, two[0]!, two[0]!]]) {
      const r = await run('learn', '--add', ...some);
      expect(r.code).toBe(1);
      expect(r.text).toMatch(/A total is of 3 people or more/);
      expect(r.text).not.toMatch(/in 100|echoes|\b(?:83|77)\b/);
    }
  });
  test('takes no line that is broken, made up or counted by other rules', async () => {
    const l = made(1, [71, 83, 61, 52]);
    expect((await run('learn', '--add', l, `${l.slice(0, -1)}0`, l)).text).toMatch(/Line 2 is not whole/);
    expect((await run('learn', '--add', made(1, [71, 101, 61, 52]))).text).toMatch(/not whole/);
    expect((await run('learn', '--add', made(1, [3, 100, 61, 52]))).text).toMatch(/not whole/);
    const other = packLine('test', REVIEW_RULES + 1, 1, [71, 83, 61, 52]);
    expect((await run('learn', '--add', other)).text).toMatch(/another version of these rules/);
    expect((await run('learn', '--add')).text).toMatch(/--test --group/);
  });
  test('says all of it in Turkish', async () => {
    const r = await run('learn', 'github', '--test', '--lang', 'tr');
    expect(r.text).toMatch(/Hiçbir şey saklanmaz, hiçbir şey gönderilmez/);
    expect(r.text).toMatch(/puan iyiydi\. Şansla açıklanmaz/);
    expect(r.text).not.toMatch(/\b(?:your|remarks|guessed|points|coin)\b/);
    const few = made(1, [71, 83, 61, 52]);
    expect((await run('learn', '--add', few, '--lang', 'tr')).text).toMatch(/Toplam en az 3 kişiyle/);
    await run('learn', '--list', '--lang', 'en');
  });
});
describe('its parts', () => {
  test('--since', () => {
    const now = Date.parse('2026-12-20T12:00:00Z');
    const days = (s?: string) => Math.round((now - sinceOf(s, now)!) / 86_400_000);
    expect(days()).toBe(365);
    expect(days('90d')).toBe(90);
    expect(days('8w')).toBe(56);
    expect(days('2y')).toBe(731);
    expect(sinceOf('soon', now)).toBeNull();
    expect(sinceOf('2026-13-41', now)).toBeNull();
    // the first minute of that day here, and not in Greenwich
    const began = new Date(sinceOf('2026-03-04', now)!);
    expect([began.getFullYear(), began.getMonth() + 1, began.getDate()]).toEqual([2026, 3, 4]);
    expect([began.getHours(), began.getMinutes()]).toEqual([0, 0]);
    expect(sinceOf('2027-01-01', now)).toBeNull();
  });
  test('a review that was never sent in, and one from before, are not read', () => {
    const p = pages([{ said: ['Can we simplify this?'] }]) as any;
    p[0].data.search.nodes[0].reviews.nodes[0].submittedAt = null;
    const gh: Gh = () => ({ ok: true, out: JSON.stringify(p[0]) });
    expect(read(gh, { me: 'ada', repos: [], since: 0 })!.reviews).toEqual([]);
  });
  test('what is more than the point can use stays here', () => {
    const all = Array.from({ length: 200 }, (_, i) => ({
      from: `C${i}`,
      kind: 'tests' as const,
      way: 'a' as const,
      at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
      project: 'acme/shop',
      on: 'Refunds',
    }));
    const s = toSend(all, true);
    expect(s).toHaveLength(120);
    expect(s[0]!.at).toBe(all.at(-1)!.at);
    expect(new Set(s.map((x) => x.key)).size).toBe(s.length);
    expect(JSON.stringify(s)).not.toContain('C199');
  });
});
