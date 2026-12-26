import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { prize } from '../src/app/(village)/dashboard/hours.ts';
import { advise, chance, lived, start, story, today, weigh, type Asker, type Bundle } from '../src/app/(village)/dashboard/weigh.ts';
import { middle } from '../src/app/(village)/dashboard/crossroads.ts';
const file = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), b = file('../public/life/yol.json') as Bundle;
const a: Asker = { who: { age: 26, field: 'muhendislik', partner: false, kids: 0, mood: 73 }, land: 'TR', fresh: false, places: 5 };

test('a doctoral student is paid a stipend, not what the field pays outside', () => {
  // Real students in the survey earned about half of what working graduates of their age did.
  const now = today(b, a), l = lived(b, a, 'doktora'), v: number[] = []; for (let i = 0; i < l.n; i++) if (l.place[i * l.years + 1] === 2) v.push(l.pay[i * l.years + 1] / now);
  assert.ok(middle(v) > 0.3 && middle(v) < 0.65, String(middle(v)));
});
test('what the doctorate pays moves the answer, and by nothing else', () => {
  const at = (grant: number) => weigh(b, { ...a, grant }, ['is', 'doktora']).find((w) => w.road === 'doktora')!.total; assert.ok(at(0.2) < at(0.6) && at(0.6) < at(1.2));
  assert.equal(weigh(b, { ...a, grant: 0.2 }, ['is', 'doktora'])[0].total, 1);
});
test('one application is the official share accepted, and more never lower it', () => {
  assert.ok(Math.abs(chance(b, a, 'doktora', 1) - b.admission.doktora.rate.muhendislik) < 0.002); let last = 0; for (let n = 1; n < 12; n++) { const p = chance(b, a, 'doktora', n); assert.ok(p > last && p < 1); last = p; }
  assert.ok(chance(b, { ...a, gpa: 3.9 }, 'doktora', 5) > chance(b, { ...a, gpa: 3.1 }, 'doktora', 5));
  // The same person asks every place, so five answers are worth less than five separate coins.
  assert.ok(chance(b, a, 'doktora', 5) < 1 - (1 - b.admission.doktora.rate.muhendislik) ** 5);
});
test('a bad year only weighs on somebody just starting', () => {
  assert.equal(start(b, a), 0); assert.ok(start({ ...b, market: { ...b.market, TR: { now: 16, year: 2024, usual: 11 } } }, { ...a, fresh: true }) < -0.08);
});
test('every sentence of the advice is finished, for every pair of roads and every field', () => {
  for (const field of Object.keys(b.model.field) as Asker['who']['field'][]) for (const land of ['TR', 'GB'] as const) { const W = weigh(b, { ...a, land, who: { ...a.who, field } }, ['is', 'yukseklisans', 'doktora', 'kendi']), s = advise(b, { ...a, land, who: { ...a.who, field } }, W); for (const x of [s.title, ...s.why, ...s.steps.flatMap((y) => [y.do, y.why]), ...s.turns]) assert.ok(x && !/undefined|NaN|Infinity/.test(x), x); assert.ok(s.steps.length > 2); }
  for (const road of ['is', 'doktora', 'kendi'] as const) { const l = lived(b, a, road); for (let i = 0; i < 40; i++) assert.ok(story(l, i, 26).every((s) => s.text && !/undefined/.test(s.text))); }
});
test('places are drawn without return, and a stronger team wins more', () => {
  const c = { hours: 10, weeks: 8, teams: 60, prizes: 3, strong: 1 }; assert.ok(Math.abs(prize(c) - 3 / 60) < 1e-9); assert.ok(prize({ ...c, strong: 4 }) > 3 * prize(c)); assert.equal(prize({ ...c, teams: 3 }), 1);
});
