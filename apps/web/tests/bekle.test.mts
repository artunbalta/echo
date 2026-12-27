/** A question after a result waits until the result can be there (C170). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { expecting, put, standing, until, type Ask } from '../src/app/(village)/dashboard/asks.ts';
import { awaits, known, line, near, said } from '../src/app/(village)/dashboard/due.ts';
import { readAsks, readDue } from '../src/app/api/dashboard/mind.ts';
import { empty, type Item } from '../src/app/(village)/dashboard/memory.ts';

const at = +new Date(2026, 11, 27, 20), day = (s: number) => new Date(s).toLocaleDateString('en-CA'), Q = 'ICML’den haber aldın mı?';
const desk = (asks: Ask[], over: Partial<Item> = {}) => ({ ...empty('Ada Tuna'), items: [{ id: 'g', title: 'Gün', kind: 'journal', text: '', src: 'El ile', at: new Date(at).toISOString(), links: [], asks, ...over } as Item] });

test('which questions wait for somebody else to make something known', () => {
  for (const q of [Q, 'Başvurduğun stajdan haber çıktı mı?', 'YKS sonucun açıklandı mı?', 'Bursun belli oldu mu?', 'Vize başvurun onaylandı mı?', 'Belediyeden cevap geldi mi?', 'Uzmanlık sınavının sonucu ne oldu?', 'Randevuna gittin mi, vizen çıktı mı?', 'ICML’den bir karar geldi mi?', 'Fırından bir dönüş aldın mı?', 'Oxford’dan sonucu ne zaman öğreneceksin?']) assert.ok(awaits(q), q);
  for (const q of ['Teyzene borcunu ödeyebildin mi?', 'Abinle barıştınız mı?', 'Okulu bitirince kalmaya mı yakınsın, dönmeye mi?', 'Sunum nasıl geçti?']) assert.ok(!awaits(q), q);
});
test('what is written down holds for a question that already stood there, and opens the day after its month', () => {
  const p = desk(put([{ text: Q, why: '' }, { text: 'Abinle barıştınız mı?', why: '' }], at));
  assert.deepEqual(standing(p, at).map((a) => a.text), ['Abinle barıştınız mı?']); assert.equal(expecting(p, at), 'ICML sonucu Mayıs’ta açıklanıyor, sonra sorarım.');
  assert.equal(standing(p, +new Date(2027, 4, 31, 23)).length, 1); assert.equal(standing(p, +new Date(2027, 5, 1, 9)).length, 2); assert.equal(expecting(p, +new Date(2027, 5, 1, 9)), undefined);
  assert.equal(expecting({ ...p, deaf: { ['soru.' + p.items[0].asks![0].id]: 1 } }, at), undefined);
  assert.equal(known(Q, +new Date(2027, 4, 20))?.month, '2027-05'); assert.equal(known(Q, +new Date(2027, 5, 2))?.month, '2028-05'); assert.equal(known('ICML’ye giderken Ece’yle barıştınız mı?', at), undefined);
});
test('their own words come before both', () => {
  const [a] = put([{ text: 'Belediyeden cevap geldi mi?', why: '', due: { of: 'Belediye', month: '2027-01' } }], at);
  assert.equal(day(until(a, 'Belediyeye dosya verdim. Belediye martta cevap verecek, yani mart sonunda açıklanacak.', at, true)!), '2027-04-01'); assert.equal(day(until(a, 'Belediyeye dosya verdim.', at, true)!), '2027-02-01');
  assert.equal(day(said(Q, Q + ' Şubatta.', at)!), '2027-03-01'); assert.equal(day(said(Q, Q + ' Yok daha, 12 Ocak’ta açıklanacak.', at)!), '2027-01-13');
  assert.equal(said(Q, Q + ' Evet kabul ettiler, temmuzda oraya gidiyorum.', at), undefined);
});
test('something begun this very day is not asked after the same week, and a story is not a day', () => {
  const [a] = put([{ text: 'Fırından haber çıktı mı?', why: '', waits: true }], at); assert.equal(day(until(a, 'Fırına iş için uğradım.', at, true)!), '2027-01-03'); assert.equal(until(a, 'Fırına iş için uğradım.', at, false), undefined);
  assert.equal(until(put([{ text: 'Belediyeden cevabı ne zaman alacaksın?', why: '', waits: true }], at)[0], '', at, true), undefined);
  assert.equal(until(put([{ text: 'Abinle barıştınız mı?', why: '' }], at)[0], '', at, true), undefined);
});
test('what the reader thinks is held to a month that is still to come', async () => {
  const says = (s: string) => readDue('EACL’e bildiri yolladım, fırına da uğradım.', ['EACL’den haber aldın mı?', 'Abinle barıştınız mı?', 'Fırından cevap geldi mi?'], '27 Aralık 2026', async () => s);
  assert.deepEqual(await says('1 | EACL | Şubat 2027\n2 | - | -\n3 | fırın | -'), [{ of: 'EACL', month: '2027-02' }, undefined, { of: 'fırın', month: '' }]); assert.deepEqual(await says('1 | Kongre kurulu | Ocak 2027\n3 | fırın | Mart 2031'), [{ of: '', month: '2027-01' }, undefined, { of: 'fırın', month: '' }]);
  assert.deepEqual(await says('1 | EACL | Ekim 2026'), [{ of: 'EACL', month: '' }, undefined, undefined]); assert.deepEqual(await readDue('x', [Q], '27 Aralık 2026', async () => { throw Error('dolu'); }), [undefined]); assert.deepEqual(await readDue('x', [Q], '', async () => '1 | ICML | Mayıs 2027'), [undefined]);
  assert.ok(!near('2026-11', at) && near('2026-12', at) && near('2027-12', at) && !near('2028-01', at) && !near('2027-13', at)); assert.equal(line({ of: 'EACL', month: '2027-02', sure: false }), 'EACL sonucu Şubat gibi belli olur, sonra sorarım.');
});
test('a month goes with the question it belongs to, and one that asks for the day asks for the result where the day is known', async () => {
  let n = 0; const saying = (things: string) => async (s: string, t: string[]) => (s.includes('en geç hangi ayda') ? (n++, /ödedin/.test(t.at(-1)!) ? '1 | - | -\n2 | EACL | Şubat 2027' : '1 | EACL | Şubat 2027') : /Sorular:/.test(t.at(-1)!) ? '' : s.includes('1) İŞLER') ? things : 'yok');
  const a = await readAsks('EACL’e bildiri yolladım. Teyzemden borç aldım.', [], [], saying('iş | Teyzesine borç | aldı | açık | Teyzene borcunu ödedin mi?\niş | EACL | yolladı | açık | EACL’den haber aldın mı?'), [], [], '27 Aralık 2026');
  assert.deepEqual(a.asks.map((x) => x.due?.month), [undefined, '2027-02']); assert.equal(n, 1); assert.equal((await readAsks('EACL’e bildiri yolladım.', [], [], saying('iş | EACL | yolladı | açık | EACL sonucunu ne zaman öğreneceksin?'), [], [], '27 Aralık 2026')).asks[0].text, 'Beklediğin EACL sonucu geldi mi?');
});
