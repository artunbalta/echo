import { describe, expect, it } from 'vitest';
import {
  append,
  genesis,
  newId,
  seal,
  type ChainedEvent,
  type EventType,
  type SealedPayload,
} from '@forenod/record';
import { clamp, posterior, predict, rng, type Posterior } from '@forenod/model';
import { SCENES } from '@forenod/game';
import { actionType } from '@forenod/taxonomy';
import { analyse, fingerprint, print, readRecord } from '../pilot.ts';

const DAY = 86_400_000;
const FROM = new Date('2027-01-07T00:00:00').getTime();
const KINDS = [
  'shell.test',
  'edit.code',
  'git.commit',
  'shell.install_deps',
  'git.push_branch',
  'edit.config',
  'shell.build',
];
const rep = { trivial: 'trivial', easy: 'easy', hard: 'hard', irreversible: 'irreversible' } as const;
/** A made-up month. `own` is how often this person says yes to each kind; without it they are like everybody else. */
function month(
  o: { own?: Record<string, number>; seed?: number; perDay?: number; model?: boolean; tired?: number } = {},
): string {
  const next = rng(o.seed ?? 5);
  const user = 'usr_test';
  let prev = genesis(user);
  const all: ChainedEvent[] = [];
  const counts = new Map<string, { s: number; n: number }>();
  const put = (
    type: EventType,
    at: number,
    data: Record<string, unknown>,
    source: { agent: string; session?: string },
    id = newId('evt'),
  ): string => {
    const e = append(prev, { id, user, type, ts: new Date(at).toISOString(), source, data });
    prev = e.hash;
    all.push(e);
    return id;
  };
  SCENES.slice(0, 14).forEach((s, i) =>
    put(
      'game.choice',
      FROM - DAY + i * 20_000,
      { scene: s.id, choice: s.options[0]!.id, rt_ms: 4000, position: i % 3, version: 1 },
      { agent: 'game' },
    ),
  );
  for (let day = 0; day < 30; day++)
    for (let i = 0; i < (o.perDay ?? 24); i++) {
      const at = FROM + day * DAY + 9 * 3_600_000 + i * 900_000;
      const session = `sh_${day.toString(16)}${Math.floor(i / 6)}abcd`;
      const type = KINDS[Math.floor(next() * KINDS.length)]!;
      const t = actionType(type);
      const streak = Math.floor(next() * 8);
      const c = counts.get(type) ?? { s: 0, n: 0 };
      const x = { novelty: 'routine' as const, reversibility: rep[t.rev] };
      const posts: Record<string, Posterior> = { [type]: posterior(type, c.s, c.n) };
      const pr = predict([type], x, posts);
      const id = put(
        'agent.request',
        at,
        { action_type: type, shape: null, features: { action_type: type, ...x, prompt_streak: streak } },
        { agent: 'claude_code', session },
      );
      const make = (p: number, model: string): { pay: SealedPayload; s: ReturnType<typeof seal> } => {
        const pay: SealedPayload = {
          seal_id: newId('seal'),
          request: id,
          model,
          p,
          guess: p >= 0.5 ? 'approve' : 'reject',
          recommendation: 'ask',
          baseline_rule_p: pr.baseline,
          created_at: new Date(at).toISOString(),
        };
        return { pay, s: seal(pay) };
      };
      const mine = make(pr.p, 'v0.1');
      put(
        'prediction.sealed',
        at + 100,
        {
          seal_id: mine.pay.seal_id,
          request: id,
          commitment: mine.s.commitment,
          sealed_by: i % 23 === 22 ? 'local' : 'server',
        },
        { agent: 'claude_code', session },
      );
      const other =
        o.model === false ? null : make(clamp(t.base + (next() - 0.5) * 0.06, 0.01, 0.99), 'a-model');
      if (other) {
        if (i % 17 === 16)
          put(
            'prediction.skipped',
            at + 3000,
            { request: id, why: 'too_late', model: 'a-model' },
            { agent: 'baseline' },
          );
        else
          put(
            'prediction.sealed',
            at + 1500,
            {
              seal_id: other.pay.seal_id,
              request: id,
              commitment: other.s.commitment,
              sealed_by: 'server',
              model: 'a-model',
            },
            { agent: 'baseline' },
          );
      }
      const yes =
        next() < clamp((o.own?.[type] ?? t.base) - (o.tired ?? 0) * Math.log2(1 + streak), 0.01, 0.99);
      const outcome = i % 29 === 28 ? 'unknown' : yes ? 'approved' : 'rejected';
      put(
        'agent.outcome',
        at + 4000,
        { request: id, seal_id: mine.pay.seal_id, action_type: type, outcome, rt_ms: 4000 },
        { agent: 'claude_code', session },
      );
      put(
        'prediction.revealed',
        at + 4000,
        { seal_id: mine.pay.seal_id, salt: mine.s.salt, payload: mine.pay },
        { agent: 'claude_code', session },
      );
      if (other && i % 17 !== 16)
        put(
          'prediction.revealed',
          at + 4000,
          { seal_id: other.pay.seal_id, salt: other.s.salt, payload: other.pay },
          { agent: 'baseline' },
        );
      if (outcome !== 'unknown') counts.set(type, { s: c.s + +yes, n: c.n + 1 });
    }
  return [
    JSON.stringify({
      kind: 'forenod.export',
      version: 1,
      user,
      pub: 'x',
      created_at: new Date(FROM + 31 * DAY).toISOString(),
      head: prev,
      count: all.length,
      keys: [],
    }),
    ...all.map((e) => JSON.stringify({ kind: 'event', ...e })),
  ].join('\n');
}
const AFTER = FROM + 31 * DAY;
const quick = { from: FROM, now: AFTER, draws: 400 };
const STRICT = {
  'shell.install_deps': 0.15,
  'edit.config': 0.25,
  'git.push_branch': 0.97,
  'edit.code': 0.99,
};

describe('the analysis of the sealed month', () => {
  it('finds a person who differs from most people', () => {
    const a = analyse(month({ own: STRICT }), quick);
    expect(a.check.ok).toBe(true);
    expect(a.h1!.verdict).toBe('supported');
    expect(a.h1!.lift.value).toBeGreaterThan(0.1);
    expect(a.h1!.lift.low).toBeGreaterThan(0);
    expect(a.h1!.right.forenod).toBeGreaterThan(a.h1!.right.model);
    expect(a.table!.lift.low).toBeGreaterThan(0);
    expect(a.h2!.types).toBe(KINDS.length);
    expect(a.h2!.n).toBe(KINDS.length * 20);
    expect(print(a)).toContain('Supported.');
  });
  it('finds nothing in a person who is like everybody else', () => {
    const a = analyse(month({ seed: 11 }), quick);
    expect(a.h1!.verdict).not.toBe('supported');
    expect(Math.abs(a.h1!.lift.value)).toBeLessThan(0.05);
  });
  it('says what was left out, and why', () => {
    const { counts } = readRecord(month(), FROM, FROM + 30 * DAY);
    expect(counts).toMatchObject({
      asked: 720,
      local: 30,
      modelLate: 30,
      unclear: 0,
      open: 0,
      auto: 0,
      practice: 0,
      days: 30,
      models: ['a-model'],
    });
    expect(counts.used).toBe(690);
    expect(counts.withModel).toBe(660);
  });
  it('leaves out what was asked while Forenod was paused', () => {
    const lines = month().split('\n');
    const ev = lines.slice(1).map((l) => JSON.parse(l));
    const at = (day: number, hour: number) => new Date(FROM + day * DAY + hour * 3_600_000).toISOString();
    const put = (ts: string, data: object) => {
      const i = ev.findIndex((e) => e.ts > ts);
      ev.splice(i, 0, {
        kind: 'event',
        id: `evt_p${i}`,
        type: 'mode.changed',
        ts,
        source: { agent: 'web' },
        data,
      });
    };
    put(at(2, 0), { paused: true });
    put(at(3, 0), { paused: false });
    put(at(5, 8), { paused: true, until: at(5, 10) });
    const { counts } = readRecord(
      [lines[0], ...ev.map((e) => JSON.stringify(e))].join('\n'),
      FROM,
      FROM + 30 * DAY,
    );
    expect(counts.paused).toBe(24 + 4);
    expect(counts.asked).toBe(720);
    expect(print(analyse([lines[0], ...ev.map((e) => JSON.stringify(e))].join('\n'), quick))).toContain(
      '28 while Forenod was paused',
    );
  });
  it('shows no result before the last day is over', () => {
    const text = month({ own: STRICT });
    const a = analyse(text, { ...quick, now: FROM + 12 * DAY });
    expect(a.h1).toBeNull();
    expect(a.h2).toBeNull();
    const said = print(a);
    expect(said).toContain('Results are shown after it.');
    expect(said).not.toMatch(/bits|lift|Right:|H1/);
  });
  it('sees tiredness when it is there', () => {
    const a = analyse(month({ tired: 0.12, seed: 3 }), quick);
    expect(a.h3!.slope.low).toBeGreaterThan(0);
    expect(a.h3!.bands[2]!.no / a.h3!.bands[2]!.n).toBeGreaterThan(a.h3!.bands[0]!.no / a.h3!.bands[0]!.n);
  });
  it('is loud about a record that was changed, and calm without a model', () => {
    const text = month({ model: false });
    const a = analyse(text, quick);
    expect(a.h1).toBeNull();
    expect(print(a)).toContain('H1  Not tested');
    expect(print(analyse(text.replace('"outcome":"rejected"', '"outcome":"approved"'), quick))).toContain(
      'DOES NOT HOLD TOGETHER',
    );
  });
  it('has a fingerprint of everything that could change a guess', () => {
    const f = fingerprint();
    expect(f.all).toMatch(/^[0-9a-f]{64}$/);
    expect(f.files.map((x) => x.path)).toEqual(
      expect.arrayContaining([
        'infra/pilot.ts',
        'apps/api/src/llm.ts',
        'packages/model/src/predict.ts',
        'packages/taxonomy/src/types.ts',
      ]),
    );
    expect(fingerprint().all).toBe(f.all);
  });
});
