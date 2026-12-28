/**
 * Asked of everything they told (C175).
 *
 * The answer rests on numbered sentences and on the calendar, both of them theirs: a number nobody sent is dropped, and an answer that
 * rests on nothing is no answer. What is shown is looked up on their own desk, with the day it was said.
 *
 * Run:  node --import tsx --test tests/sorulan.test.mts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { question, rowsOf } from '../src/app/(village)/dashboard/answered';
import { empty, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { heldTo, readAnswer } from '../src/app/api/dashboard/answer';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { ANSWERS, asking } = await import('../src/lib/desk/keep');

const now = +new Date(2027, 0, 15, 20), at = (d: number, h = 12) => new Date(2027, 0, d, h).toISOString(), page = (id: string, d: number, text: string, x: Partial<Item> = {}): Item => ({ id, kind: 'journal', title: id, text, src: 'El ile', at: at(d), links: [], analysis: 'done', ...x }) as Item, row = (id: string, d: number, x: Partial<Item> = {}): Item => page(id, d, 'Söz.', { kind: 'meetings', title: id, filled: true, derived: true, day: true, state: 'olacak', ...x });
const desk = (...items: Item[]): Profile => ({ ...empty('Lale'), items: [page('s', 1, 'Ben Lale. Bursa’da yaşıyorum.', { story: true }), page('g', 9, 'Doktor memnun kaldı. Cevabı ay sonuna kadar düşünürüm dedim.'), ...items] });

test('an answer rests on what was sent, or it is none', () => {
  assert.deepEqual(heldTo('Tamam: {"cumle":[4,"2",99,4],"takvim":["T1",7],"cevap":"Ay sonuna kadar [4]."}', 5, 3), { say: 'Ay sonuna kadar.', said: [4, 2], days: [1] });
  assert.deepEqual(heldTo('{"cumle":[],"takvim":[],"cevap":"Bence Ankara."}', 5, 3), { say: '', said: [], days: [] }); assert.deepEqual(heldTo('{"cumle":[1],"cevap":""}', 5, 3), { say: '', said: [1], days: [] }); assert.equal(heldTo('bilmiyorum', 5, 3), null); assert.equal(heldTo('{"cumle":[1', 5, 3), null);
});
test('the reader is given all of it, the calendar and the question, and asked once more where it says nothing', async () => {
  const q = question(desk(row('Nil’le kahve', 18, { clock: true, at: at(18, 14) })), 'Ne zamana kadar düşüneceğim?', now)!, sent: string[] = []; let n = 0; const got = await readAnswer(q.body.text, q.body.question, q.body.today, q.body.rows, async (_, turns) => { sent.push(turns.at(-1)!); return n++ ? '{"cumle":[4],"takvim":[],"cevap":"Ay sonuna kadar."}' : 'şey'; });
  assert.equal(sent.length, 2); assert.match(sent[0], /Bugün: 15 Ocak 2027 Cuma\n[\s\S]*\[4\] Cevabı ay sonuna kadar düşünürüm dedim\.\n\nTakvim:\nT1 \| 18 Ocak Pazartesi 14\.00 \| Nil’le kahve \| olacak\n\nSoru: Ne zamana kadar düşüneceğim\?$/);
  assert.deepEqual(q.read(got), { say: 'Ay sonuna kadar.', lines: [{ id: 'g', text: 'Cevabı ay sonuna kadar düşünürüm dedim.', at: '2027-01-09' }], rows: [] }); await assert.rejects(readAnswer('[1] Söz.', 'Ne?', '', [], async () => 'hiç'));
});
test('what comes back is looked up on their own desk', () => {
  const q = question(desk(row('Dişçi', 16)), 'Bu hafta neyim var?', now)!; assert.deepEqual(q.read({ say: 'Yarın dişçin var.', said: [], days: [1] })!.rows.map((n) => n.id), ['Dişçi']); assert.equal(q.read({ say: 'Bir şey.', said: [77], days: [9] })!.say, ''); assert.equal(q.read({ say: 1 } as never), null); assert.equal(question(empty('Lale'), 'Ne?', now), null, 'nothing was told, nothing is sent');
});
test('the calendar goes with it: what is to come first, then what has been, and nothing from long ago', () => {
  assert.deepEqual(rowsOf(desk(row('Eski', -90), row('Kontrol', 7, { state: 'oldu' }), row('Yarınki', 16), row('Kurs', 18, { who: ['Nil'] }), row('Doğum', 7, { day: undefined, loose: 'ağustosta' }), row('Kalkan', 2)), now).map((r) => r.line), ['ağustosta | Doğum | olacak', 'yarın, 16 Ocak Cumartesi | Yarınki | olacak', '18 Ocak Pazartesi | Kurs | Nil | olacak', '7 Ocak Perşembe | Kontrol | oldu', '2 Ocak Cumartesi | Kalkan | günü geçti']);
});
test('reading all of it for an answer has its own count, and the free ones are fewer', async () => {
  const seen = new Map<string, number>(), db = { hit: async (k: string, id: string, until: string) => { const x = k + id + until; seen.set(x, (seen.get(x) ?? 0) + 1); return seen.get(x)!; } }, many = async (plan: string, n: number) => { let ok = 0; for (let i = 0; i < n; i++) if ((await asking(db as never, { id: 'a-' + plan, plan } as never, now + i * 36e5, true)).ok) ok++; return ok; };
  assert.equal(await many('free', 90), ANSWERS.free); assert.equal(await many('pro', 100), 100); let k = 0; for (let i = 0; i < 60; i++) if ((await asking(db as never, { id: 'z', plan: 'pro' } as never, now, true)).ok) k++; assert.equal(k, 40, 'no more than forty in an hour');
});
