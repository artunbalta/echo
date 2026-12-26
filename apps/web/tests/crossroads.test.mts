import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ROADS, column, live, middle, share, type Field, type Model, type Road } from '../src/app/(village)/dashboard/crossroads.ts';
const dir = new URL('../../../research/crossroads/', import.meta.url), m = JSON.parse(readFileSync(new URL('model.json', dir), 'utf8')) as Model;
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

test('the page lives the same lives as the research', () => {
  const rows = JSON.parse(readFileSync(new URL('model-check.json', dir), 'utf8')) as { who: [number, number, number, string, number, number, number, number]; path: Road; [k: string]: unknown }[];
  for (const r of rows) {
    const [age, ab, pa, fam, C, K, inc, mood] = r.who, field = ({ fen: 'muhendislik', toplum: 'toplum', isletme: 'isletme' } as Record<string, Field>)[fam], l = live(m, { age, field, ab, pa, partner: !!C, kids: K, pay: inc / m.typical[String(age)], mood }, r.path, 6000, 3, false), near = (k: string, got: number, by: number) => assert.ok(Math.abs(got - (r[k] as number)) < by, `${r.path} ${age} ${k}: ${got.toFixed(3)} against ${(r[k] as number).toFixed(3)}`);
    near('inc5', middle(column(l, 'pay', 5)), 0.05 * (r.inc5 as number)); near('hi', middle(column(l, 'pay', 5), 0.9), 0.07 * (r.hi as number)); near('mood5', mean(column(l, 'mood', 5)), 1); // Somebody studying without a job stands at the school here and counts as out of work there.
    near('W5', share(column(l, 'place', 5), (x) => x < 4), r.path === 'doktora' || r.path === 'yukseklisans' ? 0.08 : 0.05);
    near('C5', share(column(l, 'pair', 5)), 0.03); near('K10', mean(column(l, 'kids', 10)), 0.06); near('dd8', share(column(l, 'done', 8)), 0.03); near('ma5', share(column(l, 'master', 5)), 0.03); near('quit5', share(column(l, 'left', 5)), 0.03);
  }
});
test('the same question twice gives the same lives', () => {
  const who = { age: 26, field: 'fizik' as const, partner: false, kids: 0 };
  for (const r of ROADS) assert.deepEqual(live(m, who, r, 50), live(m, who, r, 50));
});
