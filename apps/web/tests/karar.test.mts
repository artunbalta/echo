/**
 * A choice that hangs on time (C155): five tellings of an invented person, and what the fifth changes. The numbers are worked out by hand in the
 * founder's guide (section 1.4 and 5.8) and stand here as they are there.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
const { choices, gaps, most } = await import('../src/app/(village)/dashboard/choice.ts');
const { empty } = await import('../src/app/(village)/dashboard/memory.ts');

/** Friday, 8 January 2027 is the day of the fourth. */
const day = (d: number, h = 19) => new Date(2027, 0, d, h).toISOString();
const page = (id: string, text: string, at: string) => ({ id, title: 'Günlük', kind: 'journal' as const, text, at, src: 'El ile' as const, links: ['me'], analysis: 'done' as const });
const TOLD = [
  page('g1', "Leeds'te yaşıyorum. Üniversitede biyoloji okuyorum.", day(4)),
  page('g2', "Mert ve Selin, okuldan arkadaşlarım. İkisi çarşambaları birlikte çalışıyor.", day(5)),
  page('g3', "Selin'le Norda'da da çalışıyoruz. Mert'le eskiden pazar yürüyüşleri yapardık. Özledim.", day(6)),
  page('g4', 'Mert burada, pazar yürüyelim dedi. Üç saatim var. Pazartesi demosu için üç saat hazırlık lazım.', day(8)),
  page('g5', 'Selin hazırlığın bir saatini üstlendi. Mert pazar akşamı dönüyor.', day(9)),
];
const desk = (n: number, more: ReturnType<typeof page>[] = []) => ({ ...empty('Deniz'), items: [...more, ...TOLD.slice(0, n).reverse()] });
const WALKS = [0, 60, 120], AT = Date.parse(day(9, 20));

test('three tellings hold no choice: a walk they used to take is not a plan', () => assert.deepEqual(choices(desk(3), AT), []));

test('the fourth: three hours, three hours of work, and what is short in each way of spending them', () => {
  const [c, ...rest] = choices(desk(4), AT);
  assert.equal(rest.length, 0);
  assert.deepEqual([c.now.capacity, c.now.need, c.now.taken, c.now.travel], [180, 180, 0, undefined]);
  assert.deepEqual(gaps(c.now, WALKS), [0, 60, 120]);
  assert.equal(new Date(c.day!).getDay(), 0, 'it is about Sunday');
  assert.deepEqual(c.who, ['Mert']);
});

test('the fifth: an hour is taken over, a walk of an hour fits, and how it stood before is still there', () => {
  const [c] = choices(desk(5), AT);
  assert.deepEqual(gaps(c.now, WALKS), [0, 0, 60]);
  assert.equal(most(c.now), 60);
  assert.deepEqual(c.steps.map((s) => gaps(s.now, WALKS)), [[0, 60, 120], [0, 0, 60]]);
  assert.deepEqual(c.steps.at(-1)!.new.map((f) => [f.part, f.min, f.who, f.quote]), [['taken', 60, 'Selin', 'Selin hazırlığın bir saatini üstlendi']]);
  assert.deepEqual(gaps(choices(desk(5), Date.parse(day(8, 23)))[0].now, WALKS), [0, 60, 120], 'what was known on Friday night is what was known on Friday night');
});

test('she only gave her word: without it the hour is short again', () => {
  const [c] = choices(desk(5), AT);
  assert.deepEqual(c.hangs.map((f) => f.who), ['Selin']);
  assert.deepEqual(gaps({ ...c.now, taken: 0 }, WALKS), [0, 60, 120]);
  const [no] = choices(desk(5, [page('g6', 'Selin hazırlığa yetişemeyecekmiş, benim yapmam lazım.', day(9, 21))]), Date.parse(day(9, 22)));
  assert.deepEqual(gaps(no.now, WALKS), [0, 60, 120]); assert.equal(no.steps.length, 3);
});

test('the way there: twenty minutes and forty minutes of walking fit, forty-one do not', () => {
  const [c] = choices(desk(5, [page('g6', 'Yürüyüşe gidiş geliş yol 20 dakika sürüyor.', day(9, 21))]), Date.parse(day(9, 22)));
  assert.equal(c.now.travel, 20);
  assert.deepEqual(gaps(c.now, WALKS), [0, 20, 80]);
  assert.deepEqual([most(c.now), ...gaps(c.now, [40, 41])], [40, 0, 1]);
});

test('taken back, it is as if it had not been said; played, it was never done', () => {
  const five = desk(5), without = { ...five, items: five.items.filter((n) => n.id !== 'g5') };
  assert.deepEqual(gaps(choices(without, AT)[0].now, WALKS), [0, 60, 120]);
  const played = { ...five, items: [{ ...page('o1', 'Mert ile iki saat yürüdün. Dört saatim var.', day(9, 20)), kind: 'plays' as const, src: 'Oyun' as const }, ...five.items] };
  assert.deepEqual(choices(played, AT), choices(five, AT));
});
