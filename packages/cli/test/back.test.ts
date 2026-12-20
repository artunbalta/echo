import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lnGamma } from '@forenod/model';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { FEWER, TIMES, back, side } from '../src/commands/back.ts';
import type { Flags } from '../src/commands/index.ts';
import type { Gh } from '../src/commands/learn.ts';
import { useLang } from '../src/ui.ts';

// Every change here is invented, and `gh` is a function of the test's own: nobody's account on GitHub is ever asked.

const root = mkdtempSync(join(tmpdir(), 'forenod-back-'));
const NOW = Date.parse('2026-12-20T12:00:00Z');
const DAY = 86_400_000;
type State = 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED' | 'DISMISSED';
/** One change: how many days ago they looked at it, what they did with it, and what that was before it was dismissed. */
type Change = [days: number, state: State, was?: State][];

beforeAll(() => {
  process.env.FORENOD_HOME = join(root, '.forenod');
  useLang('en');
});
afterAll(() => {
  useLang('en');
  rmSync(root, { recursive: true, force: true });
});

const some = (n: number, of: (i: number) => Change): Change[] => Array.from({ length: n }, (_, i) => of(i));
/** `gh` as it would answer, page by page, with a book of what it was asked. */
function putGh(all: Change[], o: { me?: string; known?: number; stops?: number } = {}) {
  const asked: string[][] = [];
  const gh: Gh = (a) => {
    asked.push(a);
    if (a[1] === 'user') return { ok: !!(o.me ?? 'ada'), out: `${o.me ?? 'ada'}\n` };
    const page = Number((a.find((x) => x.startsWith('after=')) ?? 'after=0').slice(6));
    if (o.stops !== undefined && page >= o.stops) return { ok: false, out: 'Bad gateway' };
    const nodes = all.slice(page * 25, page * 25 + 25).map((c, i) => ({
      number: page * 25 + i + 1,
      repository: { nameWithOwner: 'acme/shop' },
      reviews: {
        totalCount: c.length,
        nodes: c.map(([days, state], j) => ({
          id: `PRR_${page}_${i}_${j}`,
          state,
          submittedAt: new Date(NOW - days * DAY).toISOString(),
        })),
      },
      timelineItems: {
        nodes: [
          // somebody else's, dismissed on the same change
          { previousReviewState: 'CHANGES_REQUESTED', review: { id: 'PRR_other' } },
          { previousReviewState: 'APPROVED', review: null },
          ...c.flatMap(([, , was], j) =>
            was ? [{ previousReviewState: was, review: { id: `PRR_${page}_${i}_${j}` } }] : [],
          ),
        ],
      },
    }));
    const more = (page + 1) * 25 < all.length;
    return {
      ok: true,
      out: JSON.stringify({
        data: {
          search: {
            issueCount: o.known ?? all.length,
            pageInfo: { hasNextPage: more, endCursor: more ? String(page + 1) : null },
            nodes,
          },
        },
      }),
    };
  };
  return { gh, asked };
}
async function run(all: Change[], f: Flags = {}, o: Parameters<typeof putGh>[1] = {}) {
  const { gh, asked } = putGh(all, o);
  const write = process.stdout.write.bind(process.stdout);
  let text = '';
  (process.stdout as any).write = (s: string) => {
    text += s;
    return true;
  };
  try {
    const code = await back(f, { gh, now: NOW });
    // eslint-disable-next-line no-control-regex
    return { code, asked, text: text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/ {2,}/g, '  ') };
  } finally {
    (process.stdout as any).write = write;
  }
}
/** `n` changes first looked at between 1 and 29 days after `from` days ago, `sent` of them sent back. */
const month = (from: number, n: number, sent: number): Change[] =>
  some(n, (i) => {
    const d = from - 1 - (28 * i) / n;
    return i < sent
      ? [
          [d, i % 2 ? 'CHANGES_REQUESTED' : 'COMMENTED'],
          // it came back better, and went through two hours later: that changes nothing of the first look
          [d - 1 / 12, 'APPROVED'],
        ]
      : [[d, 'APPROVED']];
  });

describe('one side of the two', () => {
  const at = (days: number) => new Date(NOW - days * DAY).toISOString();
  const r = (change: string, days: number, state: State) => ({ change, at: at(days), state });
  test('counts the first look at a change, in the days it fell in, and no later one', () => {
    const all = [
      r('a#1', 10, 'CHANGES_REQUESTED'),
      r('a#1', 8, 'CHANGES_REQUESTED'),
      r('a#1', 7, 'APPROVED'),
      // seen long before: not new to them now
      r('a#2', 200, 'APPROVED'),
      r('a#2', 5, 'CHANGES_REQUESTED'),
      // the same number in another repository is another change
      r('b#1', 4, 'APPROVED'),
      r('a#3', 40, 'COMMENTED'),
    ];
    expect(side(all, NOW - 30 * DAY, NOW)).toEqual({ changes: 2, asked: 1, held: 0, through: 1, unknown: 0 });
    expect(side(all, NOW - 60 * DAY, NOW - 30 * DAY)).toEqual({
      changes: 1,
      asked: 0,
      held: 1,
      through: 0,
      unknown: 0,
    });
  });
  test('takes what is said within the hour for one look, in whatever order it comes', () => {
    const minute = 1 / 1440;
    const all = [
      // remarks one by one, and then let in
      r('a#1', 3, 'COMMENTED'),
      r('a#1', 3 - 20 * minute, 'APPROVED'),
      // let in, and thought better of it
      r('a#2', 3 - 30 * minute, 'CHANGES_REQUESTED'),
      r('a#2', 3, 'APPROVED'),
      // let in the next day
      r('a#3', 3, 'COMMENTED'),
      r('a#3', 2, 'APPROVED'),
      // nobody can tell what it was any more
      r('a#4', 3, 'DISMISSED'),
      // but here they said more
      r('a#5', 3, 'DISMISSED'),
      r('a#5', 3 - 5 * minute, 'APPROVED'),
    ];
    expect(side(all, NOW - 30 * DAY, NOW)).toEqual({ changes: 4, asked: 1, held: 1, through: 2, unknown: 1 });
  });
  test('a change on the line belongs to the later side, and to one of them only', () => {
    const all = [r('a#1', 30, 'APPROVED')];
    expect(side(all, NOW - 30 * DAY, NOW).changes).toBe(1);
    expect(side(all, NOW - 60 * DAY, NOW - 30 * DAY).changes).toBe(0);
  });
});

describe('forenod lookback github', () => {
  test('asks for days and states, and for no word, title, name or code', async () => {
    const r = await run(month(30, 30, 10), { repo: 'acme/shop,acme/vault' });
    expect(TIMES).not.toMatch(/body|title|comments|login|path|diff|author\s*\{|headRef|files/i);
    expect(r.asked[0]).toEqual(['api', 'user', '--jq', '.login']);
    for (const a of r.asked.slice(1)) {
      expect(a).toContain(`query=${TIMES}`);
      const q = a.find((x) => x.startsWith('q='))!;
      // as many days again before the day it is asked from
      expect(q).toMatch(
        /^q=is:pr reviewed-by:ada -author:ada updated:>=2026-10-21 repo:acme\/shop repo:acme\/vault /,
      );
    }
    expect(r.text).toMatch(/Nothing is kept and nothing is sent/);
  });
  test('lays the days since beside as many before, and says what the count says', async () => {
    const r = await run([...month(60, 80, 40), ...month(30, 100, 20)]);
    expect(r.code).toBe(0);
    // which day it is depends on where this runs
    expect(r.text).toMatch(/2[0-2] Oct to (?:19|2[01]) Nov/);
    expect(r.text).toMatch(/looked at for the first time {2}80 {2}100/);
    expect(r.text).toMatch(/went back at that look {2}40 \(50 in 100\) {2}20 \(20 in 100\)/);
    expect(r.text).toMatch(/you asked for changes {2}20 {2}10/);
    expect(r.text).toMatch(/did not let it in {2}20 {2}10/);
    expect(r.text).toMatch(/went through {2}40 \(50 in 100\) {2}80 \(80 in 100\)/);
    expect(r.text).toMatch(/60% fewer went back: 20 of every 100, and 50 before\./);
    // 40 of 80 and 20 of 100 by Newcombe: 43 to 16 points
    expect(r.text).toMatch(/Luck does not explain it: .* between 43 fewer and 16 fewer\./);
    expect(r.text).toMatch(/held to 20% fewer\. This is enough\./);
    expect(r.text).toMatch(/not why/);
    // both pages of it were read, and every one after the first
    expect(r.asked.filter((a) => a[1] === 'graphql')).toHaveLength(8);
  });
  test('a fall that luck could explain is called that, and enough is not called sure', async () => {
    const r = await run([...month(60, 30, 12), ...month(30, 30, 9)]);
    expect(r.text).toMatch(/25% fewer went back: 30 of every 100, and 40 before\./);
    expect(r.text).toMatch(/Luck could explain it: .* between \d+ fewer and \d+ more\./);
    expect(r.text).toMatch(/The count is enough, and there are too few changes to be sure of it\./);
  });
  test('a whole fifth is enough, and a hair less is not, on the page as in the count', async () => {
    for (const [n, before, after] of [
      [50, 25, 20],
      [100, 10, 8],
      [30, 15, 12],
    ] as const) {
      const r = await run([...month(60, n, before), ...month(30, n, after)]);
      expect(r.text, `${before} and ${after} of ${n}`).toMatch(/20% fewer went back/);
      expect(r.text).toMatch(/The count is enough/);
    }
    // 51 to 41 is 19.6 in a hundred
    const less = await run([...month(60, 100, 51), ...month(30, 100, 41)]);
    expect(less.text).toMatch(/19% fewer went back: 41 of every 100, and 51 before\./);
    expect(less.text).toMatch(/This is not enough\./);
  });
  test('a small fall, none and a rise are not enough', async () => {
    const less = await run([...month(60, 100, 50), ...month(30, 100, 45)]);
    expect(less.text).toMatch(/10% fewer went back: 45 of every 100, and 50 before\./);
    expect(less.text).toMatch(/This is not enough\./);
    const same = await run([...month(60, 40, 10), ...month(30, 40, 10)]);
    expect(same.text).toMatch(/As many went back as before: 25 of every 100\./);
    expect(same.text).toMatch(/This is not enough\./);
    const more = await run([...month(60, 60, 12), ...month(30, 60, 30)]);
    expect(more.text).toMatch(/150% more went back: 50 of every 100, and 20 before\./);
    expect(more.text).toMatch(/Luck does not explain it: .* between \d+ more and \d+ more\./);
    expect(more.text).toMatch(/This is not enough\./);
  });
  test('says nothing from too few, from none before, and from a list that is cut short', async () => {
    const few = await run([...month(60, 60, 30), ...month(30, 19, 2)]);
    expect(few.text).toMatch(/Too few to compare\. It takes 20 changes on each side\./);
    expect(few.text).not.toMatch(/fewer went back|held to/);
    const none = await run([]);
    expect(none.code).toBe(0);
    expect(none.text).toMatch(/looked at for the first time {2}0 {2}0/);
    expect(none.text).toMatch(/Too few to compare/);
    const clean = await run([...month(60, 30, 0), ...month(30, 30, 3)]);
    expect(clean.text).toMatch(/Nothing went back in the days before/);
    const cut = await run([...month(30, 60, 10), ...month(60, 60, 30)], {}, { stops: 3 });
    expect(cut.text).toMatch(/GitHub stopped answering on the way/);
    expect(cut.text).toMatch(/Nothing is compared\. What is missing is missing from the days before\./);
    const full = await run([...month(30, 600, 100), ...month(60, 600, 300)], {}, { known: 1200 });
    expect(full.text).toMatch(/GitHub lists 1,000 of your 1,200 changes at a time/);
    expect(full.text).toMatch(/Nothing is compared/);
    expect(full.text).not.toMatch(/fewer went back|held to/);
  });
  test('counts what was dismissed later as what it was before', async () => {
    const r = await run([
      ...month(60, 30, 9),
      ...month(30, 30, 9),
      // let in, and dismissed by the next push; sent back, and dismissed by whoever could not wait
      ...some(10, (i) => [[40 + i, 'DISMISSED', 'APPROVED']]),
      ...some(5, (i) => [[40 + i, 'DISMISSED', 'CHANGES_REQUESTED']]),
    ]);
    expect(r.text).toMatch(/looked at for the first time {2}45 {2}30/);
    expect(r.text).toMatch(/went back at that look {2}14 \(31 in 100\) {2}9 \(30 in 100\)/);
    expect(r.text).not.toMatch(/left out/);
  });
  test('says how many it had to leave out', async () => {
    const r = await run([
      ...month(60, 30, 9),
      ...month(30, 30, 9),
      ...some(4, (i) => [[i + 2, 'DISMISSED']]),
    ]);
    expect(r.text).toMatch(/looked at for the first time {2}30 {2}30/);
    expect(r.text).toMatch(/4 more are left out: what you said was dismissed later/);
  });
  test('takes the day it began, and nothing that is not a day', async () => {
    const r = await run([...month(20, 5, 1)], { since: '2026-12-01' });
    expect(r.text).toMatch(/since 1 Dec/);
    const began = new Date('2026-12-01T00:00:00').getTime();
    const before = new Date(began - (NOW - began)).toISOString().slice(0, 10);
    expect(r.asked[1]!.find((x) => x.startsWith('q='))).toContain(`updated:>=${before}`);
    expect((await run([], { since: 'soon' })).code).toBe(1);
    expect((await run([], { since: '2027-02-01' })).code).toBe(1);
    expect((await run([], { repo: 'not a repo' })).code).toBe(1);
    // the flag with nothing after it means the thirty days there are without it
    expect((await run([], { since: true })).asked[1]!.find((x) => x.startsWith('q='))).toContain(
      '2026-10-21',
    );
  });
  test('says what to do without gh, without a sign-in and without an answer', async () => {
    const out = await run([], {}, { me: '' });
    expect(out.code).toBe(1);
    expect(out.text).toMatch(/gh auth login/);
    const mute = await run([], {}, { stops: 0 });
    expect(mute.code).toBe(1);
    expect(mute.text).toMatch(/GitHub did not answer/);
  });
  test('says all of it in Turkish', async () => {
    useLang('tr');
    const r = await run([...month(60, 80, 40), ...month(30, 100, 20)]);
    const small = await run([...month(60, 30, 12), ...month(30, 30, 9)]);
    const up = await run([...month(60, 60, 12), ...month(30, 60, 30)]);
    useLang('en');
    expect(r.text).toMatch(/Geri dönen %60 azaldı: 100 değişiklikte 20, önce 50\./);
    expect(r.text).toMatch(/Şans bunu açıklamıyor: gerçek fark 100 değişiklikte 43 az ile 16 az arasında\./);
    expect(r.text).toMatch(/Bir denemenin sınavı %20 daha az\. Bu yetiyor\./);
    expect(small.text).toMatch(/Bunu şans da açıklayabilir/);
    expect(up.text).toMatch(/Geri dönen %150 arttı/);
    for (const x of [r, small, up])
      expect(x.text).not.toMatch(/\b(?:fewer|more|went|changes|Nothing|between|since|enough|luck)\b/i);
  });
});

describe('what docs/TEAMS.md says of luck', () => {
  /** How often the count shows a fifth fewer when nothing changed, worked out over every pair of counts there could be. */
  const passes = (n: number, p: number): number => {
    const each = Array.from({ length: n + 1 }, (_, k) =>
      Math.exp(
        lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1) + k * Math.log(p) + (n - k) * Math.log(1 - p),
      ),
    );
    let sum = 0;
    for (let i = 1; i <= n; i++) for (let j = 0; j <= i * (1 - FEWER) + 1e-9; j++) sum += each[i]! * each[j]!;
    return Math.round(100 * sum);
  };
  test('is worked out, and not guessed', () => {
    expect([passes(50, 0.45), passes(50, 0.3)]).toEqual([16, 24]);
    expect([passes(200, 0.45), passes(200, 0.3)]).toEqual([2, 8]);
  });
});
