import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  append,
  canonical,
  checkChain,
  commit,
  genesis,
  keyPair,
  merkleProof,
  merkleRoot,
  newId,
  opens,
  proves,
  rootBody,
  seal,
  sha,
  shaText,
  short,
  sign,
  sortLeaves,
  ulid,
  utf8ToBytes,
  verify,
  verifyExport,
  type ChainedEvent,
  type EventBody,
} from '../src/index.ts';

const U = 'usr_test';
const ev = (type: any, data: any, i = 0, source: any = { agent: 'claude_code' }): EventBody => ({
  id: newId('evt'),
  user: U,
  type,
  ts: new Date(1.8e12 + i * 1000).toISOString(),
  source,
  data,
});
function build(list: EventBody[]): ChainedEvent[] {
  let p = genesis(U);
  return list.map((e) => {
    const c = append(p, e);
    p = c.hash;
    return c;
  });
}

describe('canonical (RFC 8785)', () => {
  it('writes the example from the RFC', () => {
    const v = {
      numbers: [333333333.33333329, 1e30, 4.5, 2e-3, 0.000000000000000000000000001],
      string: '\u20ac$\u000F\u000aA\'\u0042\u0022\u005c\\"\/',
      literals: [null, true, false],
    };
    expect(canonical(v)).toBe(
      '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}',
    );
  });
  it('sorts by UTF-16 units', () => {
    expect(
      canonical({ '\u20ac': 1, '\r': 2, '\ufb33': 3, '1': 4, '\ud83d\ude00': 5, '\u0080': 6, '\u00f6': 7 }),
    ).toBe('{"\\r":2,"1":4,"\u0080":6,"ö":7,"€":1,"😀":5,"\ufb33":3}');
  });
  it('refuses what JSON cannot carry', () => {
    for (const v of [NaN, Infinity, '\ud800', () => 1, 10n, new Date()])
      expect(() => canonical(v as any)).toThrow();
    expect(canonical({ a: undefined, b: -0 })).toBe('{"b":0}');
  });
});

describe('hash', () => {
  it('agrees with node', () => {
    for (const s of ['', 'abc', 'ü'.repeat(1000)])
      expect(shaText(s)).toBe(createHash('sha256').update(s).digest('hex'));
    expect(Buffer.from(sha(utf8ToBytes('a'), utf8ToBytes('b'))).toString('hex')).toBe(
      createHash('sha256').update('ab').digest('hex'),
    );
  });
  it('ids rise', () => {
    const a = Array.from({ length: 2000 }, () => ulid());
    expect([...a].sort()).toEqual(a);
    expect(new Set(a).size).toBe(2000);
  });
});

describe('chain', () => {
  const es = build([
    ev('record.opened', {}),
    ev('agent.request', { action_type: 'shell.test' }, 1),
    ev('agent.outcome', { outcome: 'approved' }, 2),
  ]);
  it('holds', () => expect(checkChain(U, es).faults).toEqual([]));
  it('is what the spec says it is', () => {
    expect(genesis(U)).toBe(
      createHash('sha256')
        .update('forenod-genesis' + U)
        .digest('hex'),
    );
    const { prev, hash, ...b } = es[0]!;
    expect(hash).toBe(
      createHash('sha256').update(Buffer.from(prev, 'hex')).update(canonical(b)).digest('hex'),
    );
  });
  it('breaks when anything is changed, dropped, added or moved', () => {
    const c = structuredClone(es);
    (c[1]!.data as any).action_type = 'git.commit';
    expect(checkChain(U, c).faults.length).toBeGreaterThan(0);
    expect(checkChain(U, [es[0]!, es[2]!]).faults.length).toBeGreaterThan(0);
    expect(checkChain(U, [es[1]!, es[0]!, es[2]!]).faults.length).toBeGreaterThan(0);
    expect(checkChain('usr_other', es).faults.length).toBeGreaterThan(0);
  });
});

describe('seals', () => {
  const p = {
    seal_id: 's1',
    request: 'r',
    model: 'v0',
    p: 0.42,
    guess: 'reject',
    recommendation: 'ask' as const,
    baseline_rule_p: 0.71,
    created_at: '2027-01-08T14:03:22.501Z',
  };
  it('opens with its salt only', () => {
    const s = seal(p);
    expect(opens(s.commitment, s.salt, p)).toBe(true);
    expect(short(s.commitment)).toHaveLength(8);
    expect(opens(s.commitment, s.salt, { ...p, p: 0.43 })).toBe(false);
    expect(opens(s.commitment, seal(p).salt, p)).toBe(false);
    expect(() => commit(p, 'abcd')).toThrow();
  });
});

describe('merkle', () => {
  it('proves every leaf at every size, and nothing else', () => {
    for (let n = 1; n <= 17; n++) {
      const ls = Array.from({ length: n }, (_, i) => ({
        u: `p_${(i * 7919) % 100}`,
        h: shaText('h' + i),
        n: i,
      }));
      const root = merkleRoot(ls);
      expect(merkleRoot([...ls].reverse())).toBe(root);
      for (const l of ls) {
        const path = merkleProof(ls, l.u)!;
        expect(proves(l, path, root)).toBe(true);
        expect(proves({ ...l, h: shaText('x') }, path, root)).toBe(false);
      }
      expect(merkleProof(ls, 'nobody')).toBeNull();
      expect(sortLeaves(ls)).toHaveLength(n);
    }
  });
});

describe('signatures', () => {
  it('bind the domain, the value and the key', () => {
    const k = keyPair();
    const o = keyPair();
    const s = sign('forenod-root', { a: 1 }, k);
    expect(verify('forenod-root', { a: 1 }, s, [o.public, k.public])).toBe(true);
    expect(verify('forenod-grants', { a: 1 }, s, [k.public])).toBe(false);
    expect(verify('forenod-root', { a: 2 }, s, [k.public])).toBe(false);
    expect(verify('forenod-root', { a: 1 }, s, [o.public])).toBe(false);
    expect(verify('forenod-root', { a: 1 }, 'ed25519:zz', [k.public])).toBe(false);
  });
});

describe('verifyExport', () => {
  const key = keyPair();
  function file(mutate?: (e: ChainedEvent[]) => void) {
    const list: EventBody[] = [ev('record.opened', {})];
    let i = 1;
    for (const [pr, out] of [
      [0.9, 'approved'],
      [0.8, 'rejected'],
      [0.2, 'rejected'],
    ] as const) {
      const r = ev('agent.request', { action_type: 'shell.test' }, i++);
      const id = newId('seal');
      const payload = {
        seal_id: id,
        request: r.id,
        model: 'v0',
        p: pr,
        guess: pr >= 0.5 ? 'approve' : 'reject',
        recommendation: 'ask' as const,
        baseline_rule_p: 0.9,
        created_at: r.ts,
      };
      const s = seal(payload);
      list.push(
        r,
        ev('prediction.sealed', { seal_id: id, commitment: s.commitment, sealed_by: 'server' }, i++),
        ev('agent.outcome', { seal_id: id, outcome: out, action_type: 'shell.test' }, i++),
        ev('prediction.revealed', { seal_id: id, salt: s.salt, payload }, i++),
      );
    }
    const es = build(list);
    mutate?.(es);
    const head = es.at(-1)!.hash;
    const leaves = [
      { u: 'p_me', h: es[4]!.hash, n: 5 },
      { u: 'p_b', h: shaText('b'), n: 9 },
      { u: 'p_c', h: shaText('c'), n: 1 },
    ];
    const r = { date: '2027-01-08', root: merkleRoot(leaves), size: 3 };
    return [
      {
        kind: 'forenod.export',
        version: 1,
        user: U,
        pub: 'p_me',
        created_at: 'x',
        head,
        count: es.length,
        keys: [key.public],
      },
      ...es.map((e) => ({ kind: 'event', ...e })),
      {
        kind: 'root',
        ...r,
        sig: sign('forenod-root', rootBody(r), key),
        leaf: leaves[0],
        path: merkleProof(leaves, 'p_me'),
      },
    ]
      .map((x) => JSON.stringify(x))
      .join('\n');
  }
  it('accepts an honest file and recounts the score', () => {
    const r = verifyExport(file(), [key.public]);
    expect(r.ok).toBe(true);
    expect(r.score).toMatchObject({ n: 3, right: 2, baselineRight: 1 });
    expect(r.seals).toMatchObject({ made: 3, opened: 3, server: 3 });
    expect(r.roots).toMatchObject({ checked: 1, bad: [] });
  });
  it('catches a changed guess even when the chain is rebuilt around it', () => {
    const t = file((es) => {
      let p = genesis(U);
      es.forEach((e, i) => {
        if (e.type === 'prediction.revealed') (e.data as any).payload.p = 0.99;
        const c = append(p, e);
        es[i] = c;
        p = c.hash;
      });
    });
    const r = verifyExport(t, [key.public]);
    expect(r.ok).toBe(false);
    expect(r.seals.bad.length).toBe(3);
  });
  it('catches a history that is not the one the public root saw', () => {
    const t = file((es) => {
      let p = genesis(U);
      es.forEach((e, i) => {
        if (i === 0) (e.data as any).x = 1;
        const c = append(p, e);
        es[i] = c;
        p = c.hash;
      });
    });
    expect(verifyExport(t, [key.public]).ok).toBe(true); // its own root covers it
    const honest = file().split('\n');
    const forged = t.split('\n');
    forged[forged.length - 1] = honest.at(-1)!;
    expect(verifyExport(forged.join('\n'), [key.public]).roots.bad).toEqual(['2027-01-08']);
  });
  it('refuses another key', () => expect(verifyExport(file(), [keyPair().public]).roots.bad).toHaveLength(1));
  it('holds each daily root against the published log', () => {
    const text = file();
    const mine = JSON.parse(text.split('\n').at(-1)!);
    const there = { date: mine.date, root: mine.root, size: mine.size };
    expect(verifyExport(text, [key.public]).roots.log).toBeUndefined();
    const good = verifyExport(
      text,
      [key.public],
      [there, { date: '2027-01-07', root: shaText('x'), size: 2 }],
    );
    expect(good.ok).toBe(true);
    expect(good.roots.log).toEqual({ compared: 1, differ: [], missing: [] });
    // signed by us and shown to one person only: every check of the file itself passes, and the log still gives it away
    const other = verifyExport(text, [key.public], [{ ...there, root: shaText('another') }]);
    expect(other.roots.bad).toEqual([]);
    expect(other.ok).toBe(false);
    expect(other.roots.log!.differ).toEqual([mine.date]);
    const gone = verifyExport(text, [key.public], [{ date: '2027-01-01', root: shaText('x'), size: 2 }]);
    expect(gone.ok).toBe(false);
    expect(gone.roots.log!.missing).toEqual([mine.date]);
    const empty = verifyExport(text, [key.public], []);
    expect(empty.ok).toBe(false);
    expect(empty.roots.log).toEqual({ compared: 0, differ: [], missing: [mine.date] });
    const short = verifyExport(text, [key.public], [{ date: '2027-02-01', root: shaText('x'), size: 2 }]);
    expect(short.ok).toBe(true);
    expect(short.notes.join()).toContain('does not go back');
  });
  it('counts a guess locked on the person’s own computer apart, and says when a pilot is running', () => {
    const r = ev('agent.request', { action_type: 'shell.test' }, 1);
    const id = newId('seal');
    const payload = {
      seal_id: id,
      request: r.id,
      model: 'v0',
      p: 0.9,
      guess: 'approve',
      recommendation: 'ask' as const,
      baseline_rule_p: 0.9,
      created_at: r.ts,
    };
    const s = seal(payload);
    const es = build([
      ev('record.opened', {}),
      r,
      ev('prediction.sealed', { seal_id: id, commitment: s.commitment, sealed_by: 'local' }, 2),
      ev('agent.outcome', { seal_id: id, outcome: 'approved', action_type: 'shell.test' }, 3),
      ev('prediction.revealed', { seal_id: id, salt: s.salt, payload }, 4),
    ]);
    const text = (more: object) =>
      [
        {
          kind: 'forenod.export',
          version: 1,
          user: U,
          pub: 'p_me',
          created_at: 'x',
          head: es.at(-1)!.hash,
          count: es.length,
          keys: [key.public],
          ...more,
        },
        ...es.map((e) => ({ kind: 'event', ...e })),
      ]
        .map((x) => JSON.stringify(x))
        .join('\n');
    const v = verifyExport(text({}), [key.public]);
    expect(v).toMatchObject({ ok: true, blind: false, score: { n: 0, local: { n: 1, right: 1 } } });
    expect(verifyExport(text({ blind: true }), [key.public]).blind).toBe(true);
  });
});
