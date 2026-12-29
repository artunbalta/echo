/**
 * The sealed exam (C181): what is closed, that it cannot be changed after, how it is opened, and how much may be said of it when. The rules
 * are `research/yasayan/MUHUR.md`, numbered here as they are there. Nobody here is real.
 *
 * Run:  node --import tsx --test tests/muhur.test.mts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ended, notYet, pruned, type Hinge } from '../src/app/(village)/dashboard/hinges';
import { empty, type Profile } from '../src/app/(village)/dashboard/memory';
import { joined } from '../src/app/(village)/dashboard/joined';
import { added, close, DAY, drafts, followed, guessed, holds, lost, pressed, season_, tally, told, together, unworded, type Note } from '../src/app/(village)/dashboard/sealed';
import { hinge, NOW, planOf } from './yasanan.fixture.mts';

const TR = 'Türkiye', page = (id: string) => ({ id, title: id, kind: 'journal' as const, text: 'Bir gün.', at: new Date(NOW - DAY).toISOString(), src: 'El ile' as const, links: [] });
const desk = (list: Hinge[], ground = {}): Profile => { const w = planOf({ days: 'is', age: 27, works: true, studies: false, love: 'yok', land: TR, ...ground } as never, list as never); return { ...empty('Deneme'), updated: 1, items: [page('a'), page('b')] as never, hinges: { at: NOW, of: 'x', pages: ['a', 'b'], ground: w.ground, list, shut: [] } }; };
const near = hinge('yakin', '2027-02-10', 0.7, { on: [{ page: 'a', quote: 'q' }] } as never), far = hinge('uzak', '2027-10', 0.4), after = hinge('bagli', '2027-03', 0.5, { if: ['yakin', 0] } as never), theirs = hinge('kendi', '2027-03-05', 0.6, { by: 'ben', does: 0, sort: 'basvuru', on: [{ page: 'b', quote: 'q' }] } as never);
const seal = async (p: Profile, now = NOW) => added(p, await Promise.all(drafts(p, now).map(close)));

test('1: what is known within a season and hangs on nothing else is closed, once, and the first chance counts', async () => {
  const p = await seal(desk([near, far, after, theirs])), own = p.sealed!.filter((n) => n.sort === 'uc'), kinds = p.sealed!.filter((n) => n.sort === 'olay'); assert.deepEqual(own.map((n) => n.of).sort(), ['kendi', 'yakin']);
  assert.ok(kinds.length >= 4 && kinds.length <= 14 && kinds.every((n) => n.p >= 0.03 && n.base > 0 && n.of !== 'durgun')); assert.equal(own.find((n) => n.of === 'kendi')!.base, 0.54, 'a stranger knows how often people do what they mean to'); assert.equal(own.find((n) => n.of === 'yakin')!.base, 0.5);
  assert.equal(drafts({ ...p, hinges: { ...p.hinges!, list: [{ ...near, p: 0.2 }, theirs] } }, NOW + DAY).length, 0, 'the same thing held otherwise next day is not closed again');
});
test('3: a mark of all of it is made when it is closed, and nothing in it can be changed without that being seen', async () => {
  const p = await seal(desk([near])), n = p.sealed![0]; assert.match(n.hash, /^[0-9a-f]{64}$/); assert.match(n.salt, /^[0-9a-f]{64}$/); assert.ok(await holds(n)); for (const x of [{ p: 0.1 }, { to: n.to + 1 }, { ask: 'Başka?' }, { base: 0.9 }, { at: n.at - 1 }]) assert.equal(await holds({ ...n, ...x }), false);
  assert.ok(await holds({ ...n, end: 1, on: NOW, own: 0.25 }), 'what came of it, and what they guessed, is beside it and not in it'); assert.notEqual((await close(n)).hash, n.hash, 'the same words closed twice do not look alike');
});
test('5: what they told or pressed opens it; what nobody said is never taken for no', async () => {
  let p = await seal(desk([near, theirs])); const at = (id: string, x = p) => x.sealed!.find((n) => n.of === id)!; p = followed(ended(p, 'yakin', 1, NOW + 40 * DAY, 0.3), NOW + 40 * DAY); assert.deepEqual([at('yakin').end, at('yakin').by], [0, 'anlattin']);
  assert.equal(followed(p, NOW + 41 * DAY), p, 'nothing new, nothing written'); const kind = p.sealed!.find((n) => n.sort === 'olay')!, went = followed({ ...p, hinges: { ...p.hinges!, ground: { ...p.hinges!.ground, since: { [kind.of]: '2027-02' } } } }, NOW + 50 * DAY); assert.equal(at(kind.of, went).end, 1); assert.ok(went.sealed!.filter((n) => n.sort === 'olay' && n.of !== kind.of).every((n) => n.end === undefined));
  const over = NOW + 95 * DAY, due = season_(p, over); assert.ok(due.length > 3); const some = told(p, [due[0].id], over); assert.equal(some.sealed!.filter((n) => n.sort === 'olay' && n.end === 1).length, 1); assert.equal(some.sealed!.filter((n) => n.sort === 'olay' && n.end === 0).length, due.length - 1);
  const late = followed(p, NOW + 140 * DAY); assert.ok(late.sealed!.every((n) => n.end !== undefined) && late.sealed!.filter((n) => n.sort === 'olay').every((n) => n.end === '?'), 'a month after its day it is not known');
});
test('5: one the desk no longer has among what is open is asked after by the envelope, once more after a week, and then left', async () => {
  let p = await seal(desk([near])); const day = NOW + 60 * DAY; assert.equal(lost(p, day), undefined, 'the desk asks after it itself'); p = { ...p, hinges: { ...p.hinges!, list: [] } }; const a = lost(p, day)!; assert.ok(a.id.startsWith('muhur.') && a.pick.length === 4);
  p = pressed(p, a.id, '?', day); assert.equal(lost(p, day + DAY), undefined); const b = lost(p, day + 8 * DAY)!; assert.equal(b.id, a.id); p = pressed(p, b.id, '?', day + 8 * DAY); assert.equal(p.sealed!.find((n) => n.of === 'yakin')!.end, '?');
  const q = await seal(desk([near])), taken = followed({ ...q, deaf: { 'uc.yakin': NOW } }, NOW + DAY); assert.equal(taken.sealed!.find((n) => n.of === 'yakin')!.end, 'x', 'they said it is not so: it stays in the count and is not scored'); assert.equal(followed(notYet(q, 'yakin', day), day).sealed!.find((n) => n.of === 'yakin')!.end, undefined);
});
test('6: a page that is taken out takes its words along, and the envelope keeps its place', async () => {
  const p = await seal(desk([near, theirs])), n = p.sealed!.length, less = pruned({ ...p, items: p.items.slice(1) }), all = unworded(less.sealed, new Set(less.items.map((x) => x.id)))!; assert.equal(all.length, n); const gone = all.filter((x) => !x.ask); assert.equal(gone.length, 1); assert.deepEqual([gone[0].end, gone[0].yes, gone[0].of], ['x', '', '']); assert.ok(!JSON.stringify(gone).includes(near.ask)); assert.equal(tally(all).void, 1);
});
test('two copies of one desk: the first chance, and what either knows', async () => {
  const p = await seal(desk([near])), later = await seal({ ...desk([{ ...near, p: 0.2 }]), sealed: undefined, updated: 2 }, NOW + DAY), id = p.sealed!.find((n) => n.of === 'yakin')!.id, two = joined(guessed(p, id, 0.75), { ...later, sealed: later.sealed!.map((n) => (n.of === 'yakin' ? { ...n, end: 1 as const, on: NOW + 5 * DAY } : n)) })!, n = two.sealed!.filter((x) => x.of === 'yakin'); assert.equal(n.length, 1); assert.deepEqual([n[0].id, n[0].end, n[0].own], [id, 1, 0.75]); assert.ok(await holds(n[0]));
  assert.equal(together(undefined, p.sealed), p.sealed); assert.equal(joined({ ...p, updated: 9 }, { ...empty('Deneme'), updated: 10, wiped: NOW })!.sealed, undefined, 'erased is erased');
});
test('8: fifty before the bands, and "better" only from two hundred or where the purse has grown twentyfold', () => {
  const make = (n: number, p: number, base: number, every: number): Note[] => Array.from({ length: n }, (_, i) => ({ id: 'n' + i, sort: 'uc', of: 'n' + i, ask: 'q', yes: 'e', no: 'h', at: NOW, to: NOW, p, base, v: 1, salt: '', hash: '', pages: [], end: i % every === 0 ? 1 : 0, on: NOW + i * DAY }) as Note);
  assert.equal(tally(make(49, 0.25, 0.25, 4)).says, 'liste'); assert.deepEqual([tally(make(50, 0.25, 0.25, 4)).says, tally(make(50, 0.25, 0.25, 4)).better], ['bant', false]); assert.deepEqual([tally(make(200, 0.26, 0.25, 4)).says, tally(make(200, 0.26, 0.25, 4)).better], ['sonuc', false]);
  const good = tally(make(120, 0.2, 0.6, 5)); assert.ok(good.purse >= 20 && good.better, 'far better is seen early: ' + good.purse); const bad = tally(make(120, 0.6, 0.2, 5)); assert.ok(bad.purse < 1.01 && !bad.better, 'and far worse never is: ' + bad.purse);
});
test('8: with nothing to know, the purse grows twentyfold in fewer than one desk of twenty', () => {
  let seed = 7, won = 0; const die = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let d = 0; d < 400; d++) { const all = Array.from({ length: 150 }, (_, i): Note => { const base = 0.1 + 0.6 * die(), p = Math.min(0.97, Math.max(0.03, base + 0.3 * (die() - 0.5))); return { id: 'n' + i, sort: 'uc', of: 'n' + i, ask: 'q', yes: '', no: '', at: NOW, to: NOW, p, base, v: 1, salt: '', hash: '', pages: [], end: die() < base ? 1 : 0, on: NOW + Math.floor(i / 3) * DAY }; }); let most = 0; for (let n = 10; n <= 150; n += 20) most = Math.max(most, tally(all.slice(0, n)).purse); if (most >= 20) won++; }
  assert.ok(won / 400 < 0.05, won + ' of 400');
});
