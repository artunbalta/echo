import { describe, expect, it } from 'vitest';
import { openLook, packLook, type Look } from '../src/index.ts';

const look: Look = {
  calls: 81065,
  asked: 4,
  no: 1,
  days: 174,
  sessions: 40,
  never: 44904,
  auto: true,
  kinds: [
    { type: 'read.files', n: 28241, asked: 0 },
    { type: 'system.outside', n: 9180, asked: 3 },
  ],
  at: [0, 17, 18, 81064],
};
describe('a look back, in an address', () => {
  it('comes back as it went in', () => {
    expect(openLook(packLook(look))).toEqual(look);
    expect(openLook('#' + packLook(look))).toEqual(look);
  });
  it('holds numbers and names of kinds, and not which tools are connected', () => {
    const s = packLook({
      ...look,
      kinds: [
        { type: 'mcp.acme_payroll.read', n: 5, asked: 1 },
        { type: 'mcp.linear.read', n: 7, asked: 0 },
        ...look.kinds,
      ],
    });
    expect(s).not.toMatch(/acme|linear/);
    expect(openLook(s)!.kinds).toContainEqual({ type: 'mcp.read', n: 12, asked: 1 });
    expect(s).toMatch(/^[\w=&:,.]+$/);
  });
  it('takes nothing else from an address somebody made up', () => {
    for (const s of [
      '',
      '#',
      '#top',
      'calls=0&asked=0',
      'calls=-1',
      'calls=1e9',
      packLook({ ...look, asked: 99999 }),
      packLook({ ...look, no: 5 }),
      packLook({ ...look, days: 0 }),
      packLook(look).replace('never=44904', 'never=<b>'),
    ])
      expect(openLook(s), s).toBeNull();
    const odd = openLook(packLook(look).replace('read.files', 'you.won_a_prize'))!;
    expect(odd.kinds.map((k) => k.type)).toEqual(['system.outside']);
    expect(openLook(packLook(look).replace(/at=.*/, 'at=zzzzzz.1.1.1'))!.at).toEqual([]);
  });
  it('leaves the places out when there are too many', () => {
    const at = Array.from({ length: 5000 }, (_, i) => i * 3);
    const s = packLook({ ...look, asked: 5000, at });
    expect(s.length).toBeLessThan(400);
    expect(openLook(s)).toMatchObject({ asked: 5000, at: [] });
  });
});
