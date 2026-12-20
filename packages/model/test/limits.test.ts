import { describe, expect, it } from 'vitest';
import { classifyTool } from '@forenod/taxonomy';
import {
  guard,
  posterior,
  reasons,
  specific,
  standing,
  type Bundle,
  type Overall,
  type TypeRecord,
} from '../src/index.ts';

const DAY = 86_400_000;
const all: Overall = { firstAt: 0, n: 400, now: 40 * DAY, paused: false };
const record = (type: string, yes: number, no = 0, hits = yes + no): TypeRecord => {
  const ys = [...Array(no).fill(0), ...Array(yes).fill(1)] as (0 | 1)[];
  return {
    type,
    ys,
    hits: Array(hits).fill(true),
    days: ys.map((_, i) => `d${i % 7}`),
    post: posterior(type, yes, yes + no),
    plain: posterior(type, yes, yes + no),
    level: 'ask',
  };
};
const kinds = (type: string, r: TypeRecord) => standing(r, all).needs.map((n) => n.kind);

describe('what has to be true before anything is offered', () => {
  it('yeses without sealed guesses are not enough: being right has to have been shown', () => {
    expect(standing(record('shell.test', 40), all).ready).toBe(true);
    expect(kinds('shell.test', record('shell.test', 40, 0, 0))).toEqual(['sealed']);
    const some = standing(record('shell.test', 40, 0, 12), all);
    expect(some.ready).toBe(false);
    expect(some.needs).toEqual([{ kind: 'sealed', left: 8 }]);
  });
  it('a permission that would still ask every time is never offered', () => {
    for (const type of [
      'shell.test',
      'git.push_branch',
      'gh.pr_create',
      'gh.pr_comment',
      'shell.install_deps',
      'edit.config',
    ]) {
      let n = 1;
      while (n < 400 && !standing(record(type, n), all).ready) n++;
      expect(n, type).toBeLessThan(120);
      const usual = {
        novelty: 'routine',
        reversibility: type.startsWith('gh.') || type === 'git.push_branch' ? 'hard' : 'easy',
      } as const;
      expect(specific(type, record(type, n).post, usual), type).toBeGreaterThanOrEqual(0.9);
    }
  });
  it('only something harder to undo than its kind usually is leans towards other people', () => {
    const post = posterior('shell.test', 50, 50);
    const p = (reversibility: 'easy' | 'hard') =>
      specific('shell.test', post, { novelty: 'routine', reversibility });
    expect(p('hard')).toBeLessThan(p('easy'));
    const push = posterior('git.push_branch', 90, 90);
    expect(specific('git.push_branch', push, { novelty: 'routine', reversibility: 'hard' })).toBeCloseTo(
      push[0] / (push[0] + push[1]),
      6,
    );
  });
});

describe('the reason sealed with a guess', () => {
  const x = { novelty: 'routine', reversibility: 'trivial' } as const;
  it('says whose answers it rests on', () => {
    expect(
      reasons(
        ['shell.test'],
        x,
        { 'shell.test': posterior('shell.test', 41, 43) },
        { 'shell.test': [41, 43] },
      ),
    ).toBe('own 41/43; people 0.94');
    expect(reasons(['shell.test'], x, {}, {})).toBe('own 0/0; people 0.94');
  });
  it('says when something is new, hard to undo, or moved by the game', () => {
    const many = { 'shell.build': posterior('shell.build', 60, 60) };
    expect(
      reasons(['shell.build'], { novelty: 'first_in_repo', reversibility: 'hard' }, many, {
        'shell.build': [60, 60],
      }),
    ).toBe('own 60/60; people 0.92; first; hard');
    const bold = { P1: { m: -2, v: 0.2 } };
    expect(
      reasons(
        ['git.commit'],
        x,
        { 'git.commit': posterior('git.commit', 2, 2, bold) },
        { 'git.commit': [2, 2] },
      ),
    ).toContain('; game');
  });
  it('names the kind that decided when there are several', () => {
    expect(reasons(['git.commit', 'shell.install_deps'], x, {}, {})).toBe(
      'own 0/0; people 0.71; by shell.install_deps',
    );
  });
});

describe('the guard', () => {
  it('adds no question on a computer that an organisation manages', () => {
    const c = classifyTool({
      tool: 'Bash',
      input: { command: 'npm test' },
      place: { cwd: '/r', root: '/r', home: '/h' },
    })!;
    const b = {
      v: 1,
      expires_at: new Date(DAY).toISOString(),
      mode: 'active',
      posteriors: {},
      guard: { always: [c.type], predicted: false, budget: 0 },
    } as unknown as Bundle;
    const s = { c, novelty: 'seen', now: 0, attended: true, paused: false } as const;
    expect(guard(b, s, { today: 0 })).toMatchObject({ ask: true, why: 'always' });
    expect(guard(b, { ...s, managed: true }, { today: 0 }).ask).toBe(false);
  });
});
