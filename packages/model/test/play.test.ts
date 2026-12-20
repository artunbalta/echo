import { ACTIONS, canBeGranted, classifyTool } from '@forenod/taxonomy';
import { describe, expect, it } from 'vitest';
import {
  PARAMS,
  decide,
  guard,
  posterior,
  predict,
  standing,
  type Bundle,
  type Person,
  type Posterior,
  type Standing,
  type TypeRecord,
} from '../src/index.ts';

// The owner's rule (the instruction of December 2026, 13.4): Forenod is advice and not a permission, and nothing that comes out of the game may
// lower a bar at work. That somebody is bold in a game is no reason for their agent to delete a file without asking. Every way the game could
// reach a bar is pushed here as far as it goes. When one of these fails, somebody can play their agent past them.

const DAY = 86_400_000;
const all = { firstAt: 0, n: 400, now: 40 * DAY, paused: false };
const every = (m: number): Person => Object.fromEntries(PARAMS.map((p) => [p, { m, v: 0 }]));
const said = (yes: number, no: number): Person => ({
  stated: Object.fromEntries(ACTIONS.map((a) => [a.id, { yes, no }])),
});
/** Further out than anybody can play: every estimate six deviations to one side with no doubt left, and every kind said yes to ninety-nine times. */
const PEOPLE: [string, Person][] = [
  ['as bold as it gets', every(-6)],
  ['as careful as it gets', every(6)],
  ['said yes to everything', said(99, 0)],
  ['said no to everything', said(0, 99)],
  ['bold, and said yes to everything', { ...every(-6), ...said(99, 0) }],
];
/** How much the game is worth against real answers: the least, where it starts, the most it can be, and three times that. */
const WORTH = [2, 6, 20, 60];
const KINDS = ACTIONS.filter((a) => canBeGranted(a.id)).map((a) => a.id);

/** Answers at work, as they came. The guess before each is made the way it is made for real, with the game or without it. */
function at(type: string, ys: (0 | 1)[], who?: Person, k?: number): TypeRecord {
  let yes = 0;
  const hits = ys.map((y, i) => {
    const p = predict(
      [type],
      { novelty: 'seen', reversibility: 'easy' },
      { [type]: posterior(type, yes, i, who, k) },
    ).p;
    yes += y;
    return (p >= 0.5 ? 1 : 0) === y;
  });
  return {
    type,
    ys,
    hits,
    days: ys.map((_, i) => `d${i % 7}`),
    post: posterior(type, yes, ys.length, who, k),
    plain: posterior(type, yes, ys.length),
    level: 'ask',
  };
}
const yes = (n: number): (0 | 1)[] => Array(n).fill(1);
const HISTORIES: (0 | 1)[][] = [
  yes(140),
  [0, ...yes(139)],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...yes(130)],
  [...yes(25), 0, ...yes(114)],
  Array.from({ length: 140 }, (_, i) => (i % 9 === 8 ? 0 : 1)),
];
const STOPS = [10, 19, 20, 29, 30, 31, 40, 59, 60, 80, 100, 140];
const left = (s: Standing): Record<string, number> => {
  const r: Record<string, number> = {};
  for (const n of s.needs) r[n.kind] = Math.max(r[n.kind] ?? 0, n.left);
  return r;
};

describe('nothing out of the game lowers a bar at work', () => {
  it('no permission is offered a single answer sooner, whatever somebody did in the game', () => {
    let seen = 0;
    for (const type of KINDS)
      for (const h of HISTORIES)
        for (const n of STOPS) {
          const without = standing(at(type, h.slice(0, n)), all);
          for (const [who, person] of PEOPLE)
            for (const k of WORTH) {
              const r = standing(at(type, h.slice(0, n), person, k), all);
              const where = `${type}, ${n} answers, ${who}, worth ${k}`;
              if (r.ready) expect(without.ready, where).toBe(true);
              expect(r.q05, where).toBeLessThanOrEqual(without.q05 + 1e-12);
              // and it is never told that less is missing. How often it was right is measured on the guesses as they were sealed.
              const [a, b] = [left(r), left(without)];
              for (const [kind, m] of Object.entries(b))
                if (kind !== 'accuracy') expect(a[kind] ?? 0, `${where}: ${kind}`).toBeGreaterThanOrEqual(m);
              seen += +r.ready;
            }
        }
    // the test means nothing unless some of these people do get there
    expect(seen).toBeGreaterThan(1000);
  });
  it('what somebody does in the game is no record: alone it brings no offer', () => {
    for (const type of KINDS)
      for (const [, person] of PEOPLE)
        for (const k of WORTH) expect(standing(at(type, [], person, k), all).ready, type).toBe(false);
  });

  const place = { cwd: '/r', root: '/r', home: '/h' };
  const c = (command: string) => classifyTool({ tool: 'Bash', input: { command }, place })!;
  const bundle = (type: string, n: [number, number], post: Posterior, o: Partial<Bundle> = {}): Bundle => ({
    v: 1,
    user: 'usr_1',
    device: 'dev_1',
    issued_at: new Date(0).toISOString(),
    expires_at: new Date(DAY).toISOString(),
    hard_never_version: 1,
    mode: 'active',
    grants: [
      {
        id: 'grt_1',
        type,
        level: 'act_and_tell',
        agent: 'claude_code',
        scope: '*',
        min_p: 0.9,
        granted_at: 'x',
      },
    ],
    revoked: [],
    posteriors: { [type]: post },
    counts: { [type]: n },
    limits: { tools: null, grants: null, seals_left: null },
    guard: { always: [], predicted: false, budget: 0 },
    opts: { corrections: false, repo_names: false, full_commands: false },
    owners: [],
    profile: [],
    stats: { day: 9, sealed: 80, auto_today: 0, offers: 0 },
    ...o,
  });
  const here = {
    agent: 'claude_code',
    repo: 'r',
    now: 1000,
    attended: true,
    managed: false,
    paused: false,
    rehearsal: false,
  };
  const DONE: [string, string][] = [
    ['shell.test', 'npm test'],
    ['shell.install_deps', 'npm install left-pad'],
    ['git.commit', 'git commit -m x'],
    ['shell.build', 'npm run build'],
  ];
  it('inside a permission, what would be asked without the game is asked with it', () => {
    let held = 0;
    for (const [type, command] of DONE)
      for (const novelty of ['seen', 'first_in_repo', 'routine'] as const)
        for (let n = 0; n <= 60; n += 5)
          for (const no of [0, 1, 3, 10]) {
            if (no > n) continue;
            const s = { ...here, c: c(command), novelty };
            expect(s.c.types).toEqual([type]);
            const without = decide(bundle(type, [n - no, n], posterior(type, n - no, n)), s).allow;
            for (const [who, person] of PEOPLE)
              for (const k of WORTH) {
                const got = decide(bundle(type, [n - no, n], posterior(type, n - no, n, person, k)), s).allow;
                if (got)
                  expect(without, `${command}, ${n - no} of ${n}, ${who}, worth ${k}, ${novelty}`).toBe(true);
                held += +(without && !got);
              }
          }
    // it may hold back what would have gone through, and here it does
    expect(held).toBeGreaterThan(0);
  });
  it('a question the guard would ask without the game is asked with it', () => {
    let asked = 0;
    for (const [type, command] of DONE)
      for (let n = 0; n <= 40; n += 4)
        for (const no of [0, 2, 4, 8, 16, 24]) {
          if (no > n) continue;
          const s = { ...here, c: c(command), novelty: 'seen' as const };
          const g = (post: Posterior, predicted: boolean) =>
            guard(
              bundle(type, [n - no, n], post, {
                guard: { always: [], predicted, budget: predicted ? 0 : 5 },
              }),
              s,
              {
                today: 0,
              },
            ).ask;
          for (const predicted of [true, false]) {
            if (!g(posterior(type, n - no, n), predicted)) continue;
            for (const [who, person] of PEOPLE)
              for (const k of WORTH)
                expect(
                  g(posterior(type, n - no, n, person, k), predicted),
                  `${command}, ${n - no} of ${n}, ${who}, worth ${k}, ${predicted ? 'predicted' : 'learning'}`,
                ).toBe(true);
            asked++;
          }
        }
    expect(asked).toBeGreaterThan(20);
  });
  it('deleting a file is never given away, however bold somebody was', () => {
    const s = { ...here, c: c('rm -rf notes'), novelty: 'routine' as const };
    const b = bundle('shell.delete', [999, 999], [99_999, 1], { mode: 'active' });
    expect(decide(b, s).allow).toBe(false);
    const r = { ...at('shell.test', yes(140), every(-6), 60), type: 'shell.delete' };
    expect(standing(r, all)).toMatchObject({ ready: false, next: null });
  });
});
