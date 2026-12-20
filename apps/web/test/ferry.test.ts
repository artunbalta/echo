import { describe, expect, it } from 'vitest';
import { moves } from '../src/components/landing/ferry';

describe('the point on the first page', () => {
  const all = moves('en');
  const ends = Object.keys(all.at).filter((k) => k.split('/').length === all.asks.length);
  it('has a place and a letter for every way to answer', () => {
    expect(ends).toHaveLength(all.asks.reduce((a, x) => a * x.options.length, 1));
    for (const at of Object.values(all.at)) {
      expect(Number.isFinite(at.x) && Number.isFinite(at.y)).toBe(true);
      expect(at.says).toBeTruthy();
      expect(at.p).toBeGreaterThanOrEqual(all.luck);
      expect(at.p).toBeLessThan(0.75);
    }
  });
  it('starts where everybody stands, and goes where the answers point', () => {
    expect(all.at['']).toMatchObject({ x: 0, y: 0 });
    expect(all.at.a!.y).toBeGreaterThan(0);
    expect(all.at.b!.y).toBeLessThan(0);
    expect(all.at['a/a']!.x).toBeGreaterThan(0);
    expect(all.at['a/c']!.x).toBeLessThan(0);
  });
  it('writes another letter for somebody else, and is surer of somebody who keeps to one way', () => {
    expect(new Set(ends.map((k) => all.at[k]!.says)).size).toBe(3);
    expect(all.at['a/a/a']!.says).toMatch(/I need the right ones today/);
    expect(all.at['a/c/c']!.says).toMatch(/no trouble/);
    expect(all.at['a/a/a']!.p).toBeGreaterThan(all.at['a/a/b']!.p);
  });
  it('says the same in both languages', () => {
    const tr = moves('tr');
    expect(Object.keys(tr.at)).toEqual(Object.keys(all.at));
    for (const k of Object.keys(all.at)) expect(tr.at[k]!.p).toBe(all.at[k]!.p);
    expect(tr.asks.every((a, i) => a.title && a.title !== all.asks[i]!.title)).toBe(true);
  });
});
