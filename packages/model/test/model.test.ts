import { keyPair } from '@forenod/record';
import { classifyTool, ruleTable } from '@forenod/taxonomy';
import { describe, expect, it } from 'vitest';
import {
  BAR,
  REHEARSAL,
  betaCdf,
  betaQuantile,
  challenger,
  decide,
  gameStrength,
  guard,
  metrics,
  openBundle,
  posterior,
  predict,
  priorMean,
  rng,
  signBundle,
  standing,
  statements,
  tripsBreaker,
  weekly,
  type Bundle,
  type Decision,
  type TypeRecord,
} from '../src/index.ts';
import { host, place } from '../../taxonomy/test/repo.ts';
const DAY = 86_400_000;
const now = Date.parse('2027-02-01T12:00:00Z');
const days = (n: number, d = 3) => Array.from({ length: n }, (_, i) => `d${i % d}`);
const rec = (n: number, o: Partial<TypeRecord> = {}): TypeRecord => ({
  type: 'shell.test',
  ys: Array(n).fill(1),
  hits: Array(n).fill(true),
  days: days(n),
  post: posterior('shell.test', n, n),
  plain: posterior(o.type ?? 'shell.test', n, n),
  level: 'ask',
  ...o,
});
const all = { firstAt: now - 8 * DAY, n: 80, now, paused: false };
describe('arithmetic', () => {
  it('beta quantiles match the closed form in the spec', () => {
    expect(betaQuantile(0.05, 31, 1)).toBeCloseTo(0.05 ** (1 / 31), 6);
    expect(betaQuantile(0.5, 4, 4)).toBeCloseTo(0.5, 8);
    for (const [a, b] of [
      [2, 5],
      [0.5, 0.5],
      [200, 3],
    ] as const)
      for (const q of [0.05, 0.5, 0.9]) expect(betaCdf(betaQuantile(q, a, b), a, b)).toBeCloseTo(q, 6);
  });
});
describe('prediction', () => {
  it('starts from the population and moves with the person', () => {
    const p0 = predict(['shell.install_deps'], { novelty: 'seen', reversibility: 'easy' }, {});
    expect(p0.p).toBeCloseTo(ruleTable()['shell.install_deps']!, 3);
    const p = predict(
      ['shell.install_deps'],
      { novelty: 'seen', reversibility: 'easy' },
      { 'shell.install_deps': posterior('shell.install_deps', 1, 10) },
    );
    expect(p.p).toBeLessThan(0.4);
    expect(p.guess).toBe('reject');
    expect(p.baseline).toBe(0.71);
  });
  it('is more careful when it is new or hard to undo, and never surer', () => {
    const at = (s: number, n: number, novelty: any, reversibility: any) =>
      predict(
        ['shell.install_deps'],
        { novelty, reversibility },
        { 'shell.install_deps': posterior('shell.install_deps', s, n) },
      ).p;
    expect(at(20, 20, 'first_in_repo', 'easy')).toBeLessThan(at(20, 20, 'seen', 'easy'));
    expect(at(20, 20, 'first_in_repo', 'hard')).toBeLessThan(at(20, 20, 'first_in_repo', 'easy'));
    for (const [nv, rv] of [
      ['first_in_repo', 'easy'],
      ['seen', 'hard'],
      ['first_in_repo', 'irreversible'],
    ] as const)
      expect(at(0, 20, nv, rv)).toBe(at(0, 20, 'seen', 'easy'));
    expect(
      predict(
        ['shell.install_deps'],
        { novelty: 'routine', reversibility: 'hard' },
        { 'shell.install_deps': posterior('shell.install_deps', 14, 33) },
      ).guess,
    ).toBe('reject');
  });
  it('the game shifts the prior the way the table says', () => {
    const t = { P1: { m: 1.5, v: 0.2 }, P4: { m: 0, v: 0.2 } };
    expect(priorMean('edit.code', t)).toBeLessThan(priorMean('edit.code'));
    expect(priorMean('shell.test', { P4: { m: 1.5, v: 0.1 } })).toBeGreaterThan(priorMean('shell.test'));
    expect(priorMean('edit.code', { P1: { m: 1.5, v: 1 } })).toBeCloseTo(priorMean('edit.code'), 9);
  });
  it('the game counts for more when it was right', () => {
    const t = { P1: { m: 2, v: 0.05 }, P2: { m: 2, v: 0.05 } };
    const m = priorMean('git.push_branch', t);
    const good = gameStrength([{ type: 'git.push_branch', s: Math.round(m * 60), n: 60 }], t);
    const bad = gameStrength([{ type: 'git.push_branch', s: 60, n: 60 }], t);
    expect(good).toBeGreaterThan(bad);
    expect(bad).toBe(2);
  });
});
describe('earning autonomy', () => {
  it('thirty clean approvals over three days are just enough', () => {
    expect(standing(rec(30), all).ready).toBe(true);
    expect(standing(rec(29), all)).toMatchObject({ ready: false, needs: [{ kind: 'decisions', left: 1 }] });
  });
  it('every rule can hold it back', () => {
    const kinds = (r: TypeRecord, o = all) => standing(r, o).needs.map((x) => x.kind);
    expect(kinds(rec(30, { days: days(30, 2) }))).toContain('days');
    expect(kinds(rec(60, { ys: [...Array(55).fill(1), 0, 1, 1, 1, 1] }))).toContain('approvals');
    expect(kinds(rec(40, { hits: Array(40).fill(false) }))).toContain('accuracy');
    expect(kinds(rec(40, { post: posterior('shell.test', 34, 40) }))).toContain('sure');
    expect(kinds(rec(40), { ...all, firstAt: now - 2 * DAY })).toContain('shadow_days');
    expect(kinds(rec(40), { ...all, n: 40 })).toContain('shadow_n');
    expect(standing(rec(60), { ...all, paused: true }).ready).toBe(false);
    expect(standing(rec(99, { never: true }), all).next).toBeNull();
    expect(standing(rec(500, { type: 'shell.delete' }), all).next).toBeNull();
    expect(standing(rec(500, { type: 'unknown' }), all).next).toBeNull();
  });
  it('some types need a longer record', () => {
    const r = (n: number) =>
      rec(n, { type: 'shell.install_deps', post: posterior('shell.install_deps', n, n) });
    expect(standing(r(30), all).ready).toBe(false);
    expect(standing(r(59), all).ready).toBe(false);
    expect(standing(r(90), all).ready).toBe(true);
  });
  it('the game does not shorten the wait by one decision', () => {
    const t = { P4: { m: 2, v: 0.05 } };
    const r = (n: number) => rec(n, { post: posterior('shell.test', n, n, t, 20) });
    expect(standing(r(29), all)).toMatchObject({ ready: false, needs: [{ kind: 'decisions', left: 1 }] });
    expect(standing(r(30), all).ready).toBe(true);
  });
  it('after a rollback it takes fifteen yeses in a row', () => {
    expect(standing(rec(60, { rolledBackAt: now - DAY, streakSince: 14 }), all).ready).toBe(false);
    expect(standing(rec(60, { rolledBackAt: now - DAY, streakSince: 15 }), all).ready).toBe(true);
  });
  it('quiet comes after a hundred more', () => {
    expect(standing(rec(200, { level: 'act_and_tell', since: 99 }), all).ready).toBe(false);
    expect(standing(rec(200, { level: 'act_and_tell', since: 100 }), all)).toMatchObject({
      ready: true,
      next: 'act_quietly',
    });
  });
  it('two rollbacks in a week stop everything', () => {
    expect(tripsBreaker([now - 6 * DAY, now], now)).toBe(true);
    expect(tripsBreaker([now - 8 * DAY, now], now)).toBe(false);
  });
  it('a rehearsal is quick', () =>
    expect(
      standing(rec(4, { post: posterior('shell.test', 4, 4) }), { ...all, firstAt: now, n: 4 }, REHEARSAL)
        .ready,
    ).toBe(true));
  expect(BAR.min).toBe(30);
});
const key = keyPair();
const bundle = (o: Partial<Bundle> = {}): Bundle => ({
  v: 1,
  user: 'usr_1',
  device: 'dev_1',
  issued_at: new Date(now - 1000).toISOString(),
  expires_at: new Date(now + DAY).toISOString(),
  hard_never_version: 1,
  mode: 'active',
  grants: [
    {
      id: 'grt_1',
      type: 'shell.test',
      level: 'act_and_tell',
      agent: 'claude_code',
      scope: '*',
      min_p: 0.9,
      granted_at: 'x',
    },
  ],
  revoked: [],
  posteriors: { 'shell.test': [41.2, 1.1] },
  limits: { tools: null, grants: null, seals_left: null },
  guard: { always: [], predicted: false, budget: 0 },
  opts: { corrections: false, repo_names: false, full_commands: false },
  owners: [],
  profile: [],
  stats: { day: 9, sealed: 80, auto_today: 0, offers: 0 },
  ...o,
});
const c = (command: string) => classifyTool({ tool: 'Bash', input: { command }, place, host })!;
const sit = (command: string, o: any = {}) => ({
  c: c(command),
  novelty: 'seen' as const,
  agent: 'claude_code',
  repo: 'rh_1',
  now,
  attended: true,
  managed: false,
  paused: false,
  rehearsal: false,
  ...o,
});
describe('the one place that can say yes', () => {
  it('says yes to what was granted', () =>
    expect(decide(bundle(), sit('npm test'))).toMatchObject({ allow: true, grants: ['grt_1'] }));
  it('and asks in every other case', () => {
    const no = (b: Bundle | null, s: any) => expect(decide(b, s).allow).toBe(false);
    no(null, sit('npm test'));
    no(bundle({ expires_at: new Date(now - 1).toISOString() }), sit('npm test'));
    no(bundle({ mode: 'paused' }), sit('npm test'));
    no(bundle({ hard_never_version: 99 }), sit('npm test'));
    no(bundle({ revoked: ['grt_1'] }), sit('npm test'));
    no(bundle({ issued_at: new Date(now + DAY).toISOString() }), sit('npm test'));
    no(bundle({ posteriors: { 'shell.test': [5, 5] } }), sit('npm test'));
    no(bundle({ posteriors: {} }), sit('npm test', { novelty: 'first_in_repo' }));
    for (const o of [
      { attended: false },
      { managed: true },
      { paused: true },
      { agent: 'codex' },
      { novelty: 'first_in_repo' },
      { localRevoked: ['shell.test'] },
      { rehearsal: true },
    ])
      no(bundle(), sit('npm test', o));
    for (const x of ['npm test && git commit -am x', 'npm test && rm a', 'rm a', 'zorp', 'npm run build'])
      no(bundle(), sit(x));
    no(
      bundle({
        grants: [
          {
            id: 'g',
            type: 'shell.test',
            level: 'act_and_tell',
            agent: 'claude_code',
            scope: ['rh_2'],
            min_p: 0.9,
            granted_at: 'x',
          },
        ],
      }),
      sit('npm test'),
    );
    no(
      bundle({
        grants: [
          {
            id: 'g',
            type: 'shell.delete',
            level: 'act_quietly',
            agent: 'claude_code',
            scope: '*',
            min_p: 0,
            granted_at: 'x',
          },
        ],
        posteriors: { 'shell.delete': [999, 1] },
      }),
      sit('rm a'),
    );
  });
  it('believes only a bundle with a good signature', () => {
    const s = signBundle(bundle(), key);
    expect(openBundle(s, [key.public])).not.toBeNull();
    expect(openBundle({ ...s, grants: [] }, [key.public])).toBeNull();
    expect(openBundle(s, [keyPair().public])).toBeNull();
    expect(openBundle({ ...s, expires_at: '2099-01-01T00:00:00Z' }, [key.public])).toBeNull();
    expect(openBundle(null, [key.public])).toBeNull();
  });
  it('the guard only adds questions', () => {
    const g = (o: any, x = 'git push origin main', t = 0) =>
      guard(bundle({ guard: { always: [], predicted: false, budget: 0, ...o } }), sit(x), { today: t });
    expect(g({}).ask).toBe(false);
    expect(g({ always: ['git.push_default'] })).toMatchObject({ ask: true, why: 'always' });
    expect(g({ always: ['publish'] }).ask).toBe(true);
    // a push it cannot pin down may be one to the main branch, and it says so
    expect(g({ always: ['git.push_default'] }, 'git push origin who-knows')).toMatchObject({
      why: 'always',
      type: 'git.push_default',
      sure: false,
    });
    expect(g({ always: ['git.push_branch'] }, 'git push origin who-knows')).toMatchObject({
      type: 'git.push_branch',
      sure: true,
    });
    expect(g({ always: ['git.push_default'] }, 'git status').ask).toBe(false);
    expect(g({ budget: 5 }, 'npm install x', 0)).toMatchObject({ ask: true, why: 'learning' });
    expect(g({ budget: 5 }, 'npm install x', 5).ask).toBe(false);
    expect(
      guard(
        bundle({
          guard: { always: [], predicted: true, budget: 0 },
          posteriors: { 'shell.install_deps': [2, 12] },
        }),
        sit('npm install x'),
        { today: 0 },
      ),
    ).toMatchObject({ ask: true, why: 'predicted' });
  });
});
describe('the measure', () => {
  const r = rng(5);
  const sim = (n: number, rate: Record<string, number>): Decision[] => {
    const s: Record<string, [number, number]> = {};
    return Array.from({ length: n }, (_, i) => {
      const type = Object.keys(rate)[i % Object.keys(rate).length]!;
      const [a, b] = (s[type] ??= [0, 0]);
      const post = { [type]: posterior(type, a, b) };
      const pr = predict([type], { novelty: 'seen', reversibility: 'easy' }, post);
      const y = (r() < rate[type]! ? 1 : 0) as 0 | 1;
      s[type] = [a + y, b + 1];
      return {
        id: `e${i}`,
        ts: now - (n - i) * 600_000,
        type,
        y,
        outcome: y ? 'approved' : 'rejected',
        p: pr.p,
        b: pr.baseline,
        sealedBy: 'server',
        f: { novelty: 'seen', prompt_streak: i % 7, tod: 'evening', weekday: 'tue' },
      };
    });
  };
  it('someone unlike the crowd gives a clear lift; someone like it gives almost none', () => {
    const odd = metrics(
      sim(400, { 'shell.install_deps': 0.1, 'edit.config': 0.15, 'shell.test': 0.99 }).map((d) => ({
        y: d.y!,
        p: d.p!,
        b: d.b,
        type: d.type,
        ts: d.ts,
      })),
    );
    expect(odd.lift).toBeGreaterThan(0.4);
    expect(odd.ci![0]).toBeGreaterThan(0);
    const same = metrics(
      sim(400, { 'shell.install_deps': 0.71, 'edit.config': 0.78 }).map((d) => ({
        y: d.y!,
        p: d.p!,
        b: d.b,
        type: d.type,
        ts: d.ts,
      })),
    );
    expect(Math.abs(same.lift)).toBeLessThan(0.05);
  });
  it('writes the weekly report', () => {
    const ds = sim(200, { 'shell.install_deps': 0.1, 'shell.test': 1 });
    const w = weekly(ds, now - 7 * DAY, now, { traits: { P1: { m: 1, v: 0.2 } } });
    expect(w.decisions).toBe(200);
    expect(w.right).toBeGreaterThan(w.baseline);
    expect(w.rows[0]!.n).toBe(100);
    expect(w.misses.length).toBeGreaterThan(0);
    expect(w.game!.n).toBe(200);
    expect(statements(ds).map((s) => s.key)).toEqual(
      expect.arrayContaining(['yes:shell.test', 'no:shell.install_deps']),
    );
  });
  it('the challenger learns what v0 cannot: the same action, another moment', () => {
    const g = rng(9);
    const rows = Array.from({ length: 400 }, (_, i) => {
      const tired = i % 2 === 0;
      return {
        type: 'edit.code',
        y: (g() < (tired ? 0.3 : 0.97) ? 1 : 0) as 0 | 1,
        f: { prompt_streak: tired ? 8 : 0, novelty: 'seen' as const },
      };
    });
    const m = challenger.fit(rows);
    expect(challenger.ask(m, ['edit.code'], { prompt_streak: 8 })).toBeLessThan(0.5);
    expect(challenger.ask(m, ['edit.code'], { prompt_streak: 0 })).toBeGreaterThan(0.85);
  });
});
