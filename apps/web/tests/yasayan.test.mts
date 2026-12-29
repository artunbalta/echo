/**
 * What the worlds hold since C181: people close to them who live their own lives, how somebody is from week to week, what is known of a choice and
 * what nobody knows. The numbers are from `research/yasayan`; here it is only seen to that the desk does with them what is written there.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { baseOf, mixed } from '../src/app/(village)/dashboard/bases';
import type { Hinge } from '../src/app/(village)/dashboard/hinges';
import { lived, Lives, WEEKS, type How } from '../src/app/(village)/dashboard/lived';
import { away, closeOf, deeds, mayOf, shareOf } from '../src/app/(village)/dashboard/people';
import { APART, DOES, free, LEAST, LIKE, SORTS, startOf, steps } from '../src/app/(village)/dashboard/states';
import { asked, KNOWN, whatIf } from '../src/app/(village)/dashboard/whatif';
import { whoOf } from '../src/app/(village)/dashboard/lived';
import { hinge, NOW, planOf, side } from './yasanan.fixture.mts';

const TR = 'Türkiye', works = { days: 'is' as const, age: 29, works: true, studies: false, land: TR }, dice = (seed: number) => (i: number) => { let x = Math.imul(seed * 7919 + i + 1, 2654435761) ^ 0x9e3779b9; x = Math.imul(x ^ (x >>> 15), 2246822507); x = Math.imul(x ^ (x >>> 13), 3266489909); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const mine = (sort: Hinge['sort'], more: Partial<Hinge> = {}) => hinge('u', '2027-02-10', 0.5, { by: 'ben', sort, does: 0, ...more });

test('those close to them do things of their own, as often as people of their age and country, and nothing bad comes to anybody by name', () => {
  const g = { ...planOf(works).ground, close: [{ name: 'Selin', tie: 'arkadas' as const, age: 27, does: 'is' as const }], near: ['Selin', 'Can'] }, may = mayOf(g, []); assert.deepEqual(new Set(may.map((x) => x.d.id)), new Set(['is', 'sehir', 'ev']));
  const n = 20_000, i = may.findIndex((x) => x.x.name === 'Selin' && x.d.id === 'is'); let hit = 0; for (let w = 0; w < n; w++) if (deeds(may, dice(w)).some((e) => e.who === 'Selin' && e.id === 'is')) hit++; assert.ok(Math.abs(hit / n - shareOf(may[i].m, WEEKS)) < 0.012, `${hit / n} ${shareOf(may[i].m, WEEKS)}`);
  for (const { x, d } of may) for (const say of d.says) assert.doesNotMatch(say(x.name).join(' ') + d.name(x.name), /hasta|öldü|ayrıl|kovul|çıkarıl|üzgün|mutsuz|çünkü/iu);
});
test('what they told of somebody is not also left to chance, and of whom too little is known nothing comes', () => {
  const g = { ...planOf(works).ground, near: ['Can'], mate: 'Ece', close: [{ name: 'Annem', tie: 'aile' as const }, { name: 'Bora', tie: 'aile' as const, age: 16 }] }, ids = (list: Parameters<typeof mayOf>[1], who: string) => mayOf(g, list).filter((x) => x.x.name === who).map((x) => x.d.id);
  assert.deepEqual(ids([], 'Annem'), []); assert.deepEqual(ids([], 'Bora'), []); assert.ok(!closeOf(g).some((x) => x.name === 'Bora')); assert.deepEqual(ids([], 'Ece'), ['is'], 'whoever they live with does not move without them');
  assert.ok(!ids([{ whose: 'Can', sort: 'isdegisme' }], 'Can').includes('is')); assert.ok(ids([{ whose: 'Can', sort: 'isdegisme' }], 'Can').includes('sehir')); assert.ok(!ids([{ whose: 'Can', sort: 'tasinma' }], 'Can').includes('sehir'));
  assert.equal(away([{ who: 'Can', id: 'sehir', day: 40 }], []).get('Can'), 40);
});
test('whoever has moved away is at no table after that day', () => {
  let seen = 0; for (let k = 0; k < 6; k++) for (const w of lived(planOf({ ...works, near: ['Can', 'Lale', 'Rüya'], city: 'Bursa' }, [hinge('u' + k, '2027-0' + (2 + (k % 3)) + '-12', 0.5)]), NOW).stories.flatMap((s) => s.worlds)) { const day = w.folk.find((f) => f.id === 'sehir'); if (!day) continue; seen++; for (const b of w.film) if (b.day > day.day + 7 && ['kafe', 'gun'].includes(b.k)) assert.ok(!b.with.includes(day.who), `${b.k} ${b.day} ${day.day}`); } assert.ok(seen > 0);
});
test('what happens moves them and passes, and in ten thousand years nobody runs off the scale', () => {
  assert.ok(steps('ayrilik')[0]![0] < steps('ayrilik')[0]![30] && steps('ayrilik')[0]![90] === 0); for (const [id, d] of Object.entries(DOES)) for (const k of ['mood', 'money', 'sleep'] as const) for (const v of d[k] ?? []) assert.ok(Math.abs(v) <= 1, id); assert.deepEqual(startOf(), [0, APART]); assert.ok(startOf(-1)[0] < 0);
  const L = new Lives(planOf({ ...works, love: 'var' }), NOW), how: How = { mood: new Float64Array(WEEKS), money: new Float64Array(WEEKS), sleep: new Float64Array(WEEKS), free: new Float64Array(WEEKS) }; let low = 0, high = 0, sum = 0; for (let w = 0; w < 4000; w++) { L.live(w, null, -1, -1, undefined, how); for (const k of ['mood', 'money', 'sleep'] as const) for (const v of how[k]) { low = Math.min(low, v); high = Math.max(high, v); } for (const v of how.free) { assert.ok(v >= LEAST && v <= 60); } sum += how.mood[WEEKS - 1]; }
  assert.ok(low > -5 && high < 4, `${low} ${high}`); assert.ok(Math.abs(sum / 4000) < 0.15);
});
test('the hours of a week come out: more work, a longer way and a child leave fewer of them', () => {
  const at = (g: object) => { const p = planOf({ ...works, ...g }); return free(p.ground, whoOf(p), true, false); }; assert.ok(at({ hours: 60 }) < at({ hours: 40 })); assert.ok(at({ road: 90 }) < at({ road: 20 })); assert.ok(at({ kids: 1 }) < at({})); assert.ok(at({ hours: 100, road: 180, kids: 2 }) >= LEAST);
  const p = planOf(works, [mine('aliskanlik', { hours: 6 })]), how = (busy?: number[]): How => { const h: How = { mood: new Float64Array(WEEKS), money: new Float64Array(WEEKS), sleep: new Float64Array(WEEKS), free: new Float64Array(WEEKS) }; new Lives({ ...p, busy }, NOW, 1).live(0, null, -1, -1, undefined, h); return h; }, a = how(), b = how([0, 0, 10]); assert.equal(a.free[2] - b.free[2], 5); assert.equal(a.free[3], b.free[3]);
});
test('how they were measured to sleep is where their nights begin and how they look, and moves no chance', () => {
  const p = planOf(works, [hinge('is', '2027-02-10', 0.4)]), a = lived(p, NOW), b = lived({ ...p, slept: { usual: 6, lately: 4.9 } }, NOW), of = (x: typeof a) => x.stories.flatMap((s) => s.worlds); assert.deepEqual(a.often.map((x) => x.year), b.often.map((x) => x.year)); assert.deepEqual(of(a).map((w) => w.haps), of(b).map((w) => w.haps));
  const x = of(a)[0], y = of(b)[0]; assert.ok(y.mood[0] < x.mood[0] && y.mood[2] === x.mood[2]); assert.ok(Math.abs(y.how.sleep[0] - x.how.sleep[0] - (6 - 6.8)) < 0.11);
});
test('a thing done and not done, in the same worlds: what is measured is shown, and for the rest it is said that nobody knows', () => {
  const p = planOf({ ...works, love: 'var', pair: true, mate: 'Ece' }, [mine('ayrilma')]), x = whatIf(p, NOW, p.hinges[0])!; assert.match(x.rows.find((r) => r.id === 'mood')!.yes, /düşük/); assert.equal(x.rows.find((r) => r.id === 'mood')!.grade, 'biliniyor'); assert.ok(x.nobody.includes('Pişman olup olmayacağın'));
  const q = planOf(works, [mine('okulabaslama', { hours: 12, a: side('Başla', 'Başladın.', 'kampus'), b: side('Başlama', 'Başlamadın.', 'ev') })]), y = whatIf(q, NOW, q.hinges[0])!; assert.ok(y.rows.every((r) => r.yes !== r.no), 'nothing is said that is the same on both sides'); assert.ok(!y.rows.some((r) => r.id === 'okul'), 'what it is itself does not come of it'); assert.deepEqual(whatIf(q, NOW, q.hinges[0]), y, 'asked twice it is the same');
});
test('only what they decide themselves is asked so, a child brings nothing within the year, and every fact says where and on whom', () => {
  assert.equal(asked(planOf(works, [mine('ayrilma', { by: 'baska' })]).hinges).length, 0); assert.equal(asked(planOf(works, [mine('ayrilma', { whose: 'Can' })]).hinges).length, 0); const p = planOf({ ...works, pair: true, love: 'var' }, [mine('cocuk')]), x = whatIf(p, NOW, p.hinges[0])!; assert.match(x.note!, /bu yıla yetişmez/); assert.ok(!x.rows.some((r) => ['mood', 'money'].includes(r.id)));
  for (const [sort, k] of Object.entries(KNOWN)) { assert.ok((SORTS as readonly string[]).includes(sort)); for (const f of k!.facts) { assert.ok(f.who.length > 5); assert.doesNotMatch(f.text, /mutlaka|kesin|garanti/i); } } for (const id of Object.values(LIKE)) assert.ok(id === '' || DOES[id!]);
});
test('half of a chance is what was counted where it was counted, and nothing is put in its place where it was not', () => {
  const g = planOf(works).ground; assert.equal(baseOf({ sort: 'evlilik', step: 0, months: 11 }, g)!.p, 0.064); assert.equal(baseOf({ sort: 'evlilik', step: 2, months: 11 }, g), undefined); assert.equal(baseOf({ sort: 'aliskanlik', step: 0, months: 3 }, g), undefined); assert.ok(baseOf({ sort: 'teslim', step: 1, set: true, months: 1 }, g)!.p > baseOf({ sort: 'teslim', step: 1, months: 1 }, g)!.p);
  const out = { ...g, works: false }; assert.ok(baseOf({ sort: 'isegirme', step: 1, months: 9 }, out)!.p > baseOf({ sort: 'isegirme', step: 1, months: 2 }, out)!.p); assert.equal(baseOf({ sort: 'isegirme', step: 1, months: 2 }, g), undefined); assert.ok(Math.abs(mixed(0.8, 0.2) - 0.5) < 1e-9); assert.ok(mixed(0.999, 0.999) <= 0.97);
});
