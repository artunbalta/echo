import { describe, expect, it } from 'vitest';
import { openLine, ownOf, packLine } from '../src/line.ts';

describe('a few counts as one line', () => {
  const own = ownOf('the same past');
  it('comes back as it went in, in capitals or with space around it too', () => {
    for (const numbers of [
      [0],
      [1, 2, 3],
      [127, 128, 16_383, 16_384, 2 ** 31, 2 ** 40 - 1],
      Array(30).fill(7),
    ]) {
      const l = packLine('test', 1, own, numbers);
      expect(l).toMatch(/^forenod-test-1-[0-9a-hjkmnp-tv-z]+$/);
      expect(openLine('test', l)).toEqual({ rules: 1, own, numbers });
      expect(openLine('test', `  ${l.toUpperCase()}\n`)).toEqual({ rules: 1, own, numbers });
    }
  });
  it('is not taken when a letter of it was lost, changed or swapped', () => {
    const l = packLine('test', 1, own, [120, 64, 60, 55]);
    const at = 'forenod-test-1-'.length;
    let passed = 0;
    for (let i = at; i < l.length; i++) {
      expect(openLine('test', l.slice(0, i) + l.slice(i + 1))).toBeNull();
      for (const c of '0123456789abcdefghjkmnpqrstvwxyz')
        if (c !== l[i] && openLine('test', l.slice(0, i) + c + l.slice(i + 1))) passed++;
    }
    expect(passed).toBe(0);
  });
  it('is only read as what it is of, and by the rules that counted it', () => {
    const l = packLine('test', 2, own, [1]);
    expect(openLine('look', l)).toBeNull();
    expect(openLine('test', l)!.rules).toBe(2);
    // saying it was counted by others does not make it so
    expect(openLine('test', l.replace('-2-', '-3-'))).toBeNull();
    expect(openLine('test', '')).toBeNull();
    expect(openLine('test', 'forenod-test-1-')).toBeNull();
    expect(openLine('test', `forenod-test-1-${'0'.repeat(5000)}`)).toBeNull();
  });
  it('takes whole numbers and nothing else', () => {
    for (const n of [-1, 0.5, NaN, 2 ** 40]) expect(() => packLine('test', 1, own, [n])).toThrow(/count/);
  });
  it('knows the same past again', () => {
    expect(ownOf('a')).toBe(ownOf('a'));
    expect(ownOf('a')).not.toBe(ownOf('b'));
    expect(ownOf('a')).toBeLessThan(2 ** 24);
  });
});
