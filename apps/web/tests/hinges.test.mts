/**
 * What is open in a life, from the reader's answer to the desk (C174).
 *
 * Only what stands on a sentence of theirs is kept, within the months ahead, and with two ways that differ. What ends is put away with
 * how likely it had been held. The same open end told the other way round keeps its sides. A page that is taken out takes along what
 * stood on it. And the looking has a limit of its own, for each plan.
 *
 * Run:  node --import tsx --test tests/hinges.test.mts
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { ahead, before, later, monthsFrom, pruned, settle, stale, toldOf, unlived, type Found, type Held, type Life } from '../src/app/(village)/dashboard/hinges';
import { empty, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { heldOf } from '../src/app/(village)/dashboard/worlds';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { checked, json, readHinges, readLife } = await import('../src/app/api/dashboard/hinges'), { relative } = await import('../src/app/api/dashboard/mind');

const now = Date.parse('2026-12-28T12:00:00Z'), date = new Date(now), page = (id: string, text: string, story = false): Item => ({ id, kind: 'journal', ...(story ? { story } : {}), title: id, text, src: 'El ile', at: new Date(now).toISOString(), links: [], analysis: 'done' }) as Item;
const p: Profile = { ...empty('Lale'), items: [page('s', 'Ben Lale, Bursa’da yaşıyorum. Ocakta sınav sonucum gelecek. Tutarsa Porto’ya gideceğim.', true), page('g', 'Bugün Nil aradı. Kursa yazılsam mı diye düşünüyorum.')] };
const uc = (id: string, x: object = {}) => ({ id, soru: id + ' olur mu?', kim: 'baska', ne_zaman: '2027-01', sart: '', a: { ad: 'Evet', olur: 'Oldu.', yer: 'is' }, b: { ad: 'Hayır', olur: 'Olmadı.', yer: 'ev' }, ihtimal_a: 60, etki: [], kisiler: ['Nil'], cumle: [2], neden: 'Çalıştın.', once: '', agirlik: 3, risk: 0.5, is: 0, ...x });
const found = (...uclar: object[]): Found => checked({ zemin: { gun: 'kampus', sehir: 'Bursa', es: '', cocuk: [], yakin: ['Nil'] }, kapanan: [], uclar }, 5, date), put = (f: Found, q = p, held = 0.6): Profile => ({ ...q, hinges: settle(q, f, toldOf(q)!, now, () => held) });

test('everything they told is numbered, and nothing told is nothing to read', () => { const t = toldOf(p)!; assert.equal(toldOf(empty('Ben')), null); assert.equal(t.at.length, 5); assert.match(t.text, /\[2\] Ocakta sınav sonucum gelecek\./); assert.deepEqual(t.at[4], { page: 'g', quote: 'Kursa yazılsam mı diye düşünüyorum.' }); assert.notEqual(toldOf({ ...p, items: p.items.slice(0, 1) })!.of, t.of); });
test('only what stands on their own words, in the months ahead, and can go two ways is kept', () => {
  const ids = (...x: object[]) => found(...x).list.map((h) => h.id); assert.deepEqual(ids(uc('sinav')), ['sinav']); assert.deepEqual(ids(uc('dayanaksiz', { cumle: [] }), uc('olmayan', { cumle: [99] }), uc('uzak', { ne_zaman: '2028-06' }), uc('tek', { b: { ad: 'Evet', olur: 'Oldu.', yer: 'ev' } }), uc('olum', { b: { ad: 'Kötü', olur: 'Deden vefat etti.', yer: 'ev' } }), uc('gunsuz', { ne_zaman: 'yakında' })), []);
  assert.equal(found(uc('gecmis', { ne_zaman: '2026-10' })).list[0].when, '2026-12'); assert.equal(found(uc('a'), uc('a')).list.length, 1); assert.equal(found(...Array.from({ length: 12 }, (_, i) => uc('u' + i))).list.length, 8); assert.notEqual(found(uc('yer', { b: { ad: 'Hayır', olur: 'Olmadı.', yer: 'is' } })).list[0].b.at, 'is');
  const h = found(uc('sinav'), uc('git', { kim: 'ben', ne_zaman: '2027-03', sart: 'sinav=a', etki: [{ olursa: 'yok=a', ihtimal_a: 10 }] }), uc('once', { ne_zaman: '2026-12', sart: 'git=a' })).list; assert.deepEqual(h[1].if, ['sinav', 0]); assert.deepEqual(h[1].shifts, []); assert.equal(h[2].if, undefined, 'it cannot wait for what comes after it'); assert.equal(h[0].bold, 0, 'nerve is only asked of their own choices'); assert.equal(h[1].bold, 0.5); assert.equal(h[0].size, 3);
});
test('an answer that is wrapped in words is read, one that is not whole is asked again, and then it is said', async () => {
  assert.deepEqual(json('İşte: {"a":1} umarım olur'), { a: 1 }); assert.equal(json('{"a":'), null); let n = 0; const ok = JSON.stringify({ zemin: { gun: 'is', sehir: 'Bursa' }, uclar: [uc('sinav')] });
  assert.equal((await readHinges(toldOf(p)!.text, 'bugün', date, [], async () => (n++ ? ok : '{"zemin":'))).list.length, 1); assert.equal(n, 2); await assert.rejects(readHinges('[1] Söz.', 'bugün', date, [], async () => 'olmadı'));
  const life = await readLife('[1] Söz.', 'bugün', ['2027-01'], [], async () => JSON.stringify({ aylar: [{ ay: '2027-01', olan: 'Nil’le yürüdün.', kim: ['Nil'], yer: 'kafe' }, { ay: '2031-01', olan: 'Uzak.', kim: [], yer: 'ev' }], yollar: [{ yol: 'sinav=a', o_gun: 'Sevindin.', o_gun_yer: 'is', sonra: 'Dinlendin.', sonra_yer: 'ev', keyif: 9 }, { yol: 'sinav=b', o_gun: 'Biri öldü.', sonra: 'Sustun.' }], insanlar: [{ ad: 'Nil', kadin: true, yas: 27 }] })); assert.deepEqual(Object.keys(life.months), ['2027-01']); assert.deepEqual(Object.keys(life.ways), ['sinav=0']); assert.equal(life.ways['sinav=0'].mood, 5); assert.deepEqual(life.folk, { Nil: { woman: true, age: 27 } });
});
const life = (...ids: string[]): Life => { const l = { text: 'Bir şey oldu.', with: [], at: 'ev' as const }; return { months: Object.fromEntries(monthsFrom(now).map((m) => [m, l])), ways: Object.fromEntries(ids.flatMap((i) => [i + '=0', i + '=1']).map((k) => [k, { day: l, after: l, mood: 3 }])) }; };
const lived = (q: Profile, ...ids: string[]): Profile => ({ ...q, hinges: { ...q.hinges!, life: life(...ids), lived: now } });
test('what has ended is put away with how likely it had been held, and is not open any more', () => {
  const was = put(found(uc('sinav'), uc('kurs', { kim: 'ben', cumle: [5] }))); assert.deepEqual(was.hinges!.list[0].on, [{ page: 's', quote: 'Ocakta sınav sonucum gelecek.' }]); assert.equal(before(was).length, 2); near(heldOf(was, now, 'sinav', 0), 0.6); near(heldOf(was, now, 'sinav', 1), 0.4);
  const f = { ...found(uc('kurs', { kim: 'ben', cumle: [5] }), uc('sinav')), shut: [{ id: 'sinav', was: 1 as const }, { id: 'bilinmeyen', was: 0 as const }] }, is = put(f, was, 0.4).hinges!; assert.deepEqual(is.list.map((h) => h.id), ['kurs']); assert.deepEqual(is.shut.map((s) => [s.id, s.name, s.was, s.p]), [['sinav', 'Hayır', 1, 0.4]]); assert.equal(settle({ ...was, hinges: is }, f, toldOf(was)!, now, () => 0).shut.length, 1, 'it ends once');
});
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ' + b);
test('the same open end told the other way round keeps its sides, and another question is lived anew', () => {
  const was = lived(put(found(uc('yon', { kim: 'ben' }), uc('is', { ne_zaman: '2027-02' }))), 'yon', 'is'), round = put(found(uc('yon', { kim: 'ben', a: { ad: 'Hayır', olur: 'Olmadı.', yer: 'ev' }, b: { ad: 'Evet', olur: 'Oldu.', yer: 'is' }, ihtimal_a: 30 }), uc('is', { ne_zaman: '2027-02', etki: [{ olursa: 'yon=a', ihtimal_a: 90 }] })), was).hinges!;
  assert.equal(round.list[0].a.name, 'Evet'); near(round.list[0].p, 0.7); assert.equal(round.list[0].bold, -0.5); assert.deepEqual(round.list[1].shifts, [{ id: 'yon', side: 1, p: 0.9 }]); assert.equal(Object.keys(round.life!.ways).length, 4);
  const other = put(found(uc('yon', { kim: 'ben', a: { ad: 'Porto', olur: 'Gittin.', yer: 'iskele' }, b: { ad: 'Bursa', olur: 'Kaldın.', yer: 'ev' } }), uc('is', { ne_zaman: '2027-02' })), was); assert.deepEqual(Object.keys(other.hinges!.life!.ways), ['is=0', 'is=1']); assert.equal(unlived(other, now), true); assert.equal(unlived(was, now), false);
});
test('it is read again when something was told, taken back or a month went by, and lived only where something is open', () => {
  const is = lived(put(found(uc('sinav'))), 'sinav'); assert.equal(stale(is, toldOf(is)!, now), false); assert.equal(stale(is, toldOf(is)!, now + 9 * 864e5), true, 'January'); const more = { ...is, items: [...is.items, page('y', 'Sonuç geldi.')] }; assert.equal(stale(more, toldOf(more)!, now), true); assert.equal(unlived(put(found()), now), false); assert.equal(ahead({ ...is, deaf: { 'uc.sinav': now } }, now).length, 0);
});
test('a page that was taken out takes along what stood on it', () => {
  const is = lived(put(found(uc('sinav'), uc('kurs', { cumle: [5] }), uc('ikisi', { cumle: [3, 5] }))), 'sinav', 'kurs', 'ikisi'), no = (id: string) => pruned({ ...is, items: is.items.filter((n) => n.id !== id) }); assert.equal(pruned(is), is); assert.deepEqual(no('g').hinges!.list.map((h) => [h.id, h.on.length]), [['sinav', 1], ['ikisi', 1]]); assert.equal(no('g').hinges!.life, undefined); assert.equal(pruned({ ...is, items: [] }).hinges, undefined);
});
test('of two copies of a desk the later reading stays, with everything either of them saw end', () => {
  const h = (at: number, ids: string[]): Held => ({ ...put(found(uc('sinav'))).hinges!, at, shut: ids.map((id, i) => ({ id, ask: '', name: '', was: 0, p: 0.5, at: i, by: 'baska', q: 0.5, bold: 0, work: 0 })) }), a = h(1, ['x']), b = h(2, ['y']); for (const m of [later(a, b)!, later(b, a)!]) { assert.equal(m.at, 2); assert.deepEqual(m.shut.map((s) => s.id).sort(), ['x', 'y']); } assert.equal(later(undefined, a), a); assert.equal(later({ ...a, life: life('sinav'), lived: 1 }, b)!.lived, 1);
});
test('"babam Cemal" is Cemal, however it was written down', () => {
  const r = (...x: string[]) => relative(x).slice(0, 3).join('|'); for (const x of [['Babam Cemal', 'kisi', 'babası', 'Cemal'], ['Babam', 'kisi', 'baban', 'Cemal'], ['Cemal', 'kisi', 'babam', '']]) assert.equal(r(...x), 'Cemal|kisi|baban'); assert.equal(r('Kız kardeşim', 'kisi', '', 'Alara'), 'Alara|kisi|kız kardeşin'); assert.equal(r('Annem', 'kisi', 'annen', ''), 'Annem|kisi|annen'); assert.equal(r('Baran', 'kisi', 'Nehir’in babası', ''), 'Baran|kisi|Nehir’in babası'); assert.equal(r('Babaeski', 'yer', 'gittiğin ilçe', ''), 'Babaeski|yer|gittiğin ilçe'); assert.equal(r('Karaca', 'kisi', 'patronun', ''), 'Karaca|kisi|patronun');
});
