import assert from 'node:assert/strict';
import { test } from 'node:test';

/** Days and hours that were counted wrong, and what a page may do to a plan that is written down already (C173). */
process.env.TZ = 'Europe/Istanbul';
const D = '../src/app/(village)/dashboard/', { when } = await import('../src/app/(village)/dashboard/when.ts');

test('a date in English with more said after it, or with a Turkish ending, is that date', () => {
  const at = +new Date('2027-08-11T19:00'), on = (s: string) => new Date(when(s, at)!.at).toLocaleString('sv-SE').slice(0, 16); assert.equal(on("Monday the twenty-third, still two o'clock"), '2027-08-23 14:00'); assert.equal(on('the twenty-third, two o’clock'), '2027-08-23 14:00'); assert.equal(on("September twelve'e"), '2027-09-12 12:00'); assert.equal(on('Friday the thirteenth'), '2027-08-13 12:00');
});
test('what stands on that day already is not put off, the hour goes with it, and what was put off on a page is not over on it', async () => {
  const { dated, waiting, fill } = await import(D + 'agenda.ts'), { empty } = await import(D + 'memory.ts'), at = +new Date('2027-03-02T19:30'), iso = (s: string) => new Date(s).toISOString(), day = (n?: number) => new Date(n!).toLocaleString('sv-SE').slice(0, 16);
  const open = [{ ids: ['a'], about: 'Direksiyon sınavı', at: +new Date('2027-03-04T14:00'), clock: true as const }, { ids: ['b'], about: 'Kazan tamiri', at: +new Date('2027-03-03T09:00'), clock: true as const }], news = (of: number, quote: string, when: string) => ({ of, state: 'ertelendi' as const, quote, when });
  assert.deepEqual(dated({ plans: [], news: [news(0, 'Perşembe sınavım var, uyku yok.', 'perşembe')] }, at, open).news, []); assert.equal(dated({ plans: [], news: [news(0, 'Sınavı perşembe beşe aldılar.', 'perşembe saat beşte')] }, at, open).news.length, 1);
  const page = (id: string, text: string, when: string, more: object) => ({ id, title: 'Gün', kind: 'journal' as const, text, src: 'Ses' as const, at: iso(when), links: [], ...more }), first = page('1', 'Yarın dokuzda kazan tamiri var.', '2027-03-02T19:30', { plans: [{ sort: 'takvim', title: 'Kazan tamiri', quote: 'Yarın dokuzda kazan tamiri var.', at: +new Date('2027-03-03T09:00'), clock: true, who: [], state: 'olacak' }] });
  const held = (second: object) => fill({ ...empty('Deneme'), items: [first, second] } as never).items.filter((n: { filled?: true }) => n.filled) as unknown as { at: string; clock?: true; state: string; id: string }[];
  const [moved] = held(page('2', 'Kazan tamiri cumaya kaldı.', '2027-03-03T19:30', { plans: [{ sort: 'takvim', title: 'Kazan tamiri', quote: 'Kazan tamiri cumaya kaldı.', at: +new Date('2027-03-05T12:00'), who: [], state: 'olacak' }] })); assert.equal(day(Date.parse(moved.at)), '2027-03-05 09:00');
  const all = held(page('2', 'Kazan tamiri bitti dedim. Bitmedi, cumaya kaldı.', '2027-03-03T19:30', { news: [{ of: [moved.id], about: 'Kazan tamiri', state: 'ertelendi', quote: 'Bitmedi, cumaya kaldı.', at: +new Date('2027-03-05T12:00') }], plans: [{ sort: 'takvim', title: 'Kazan tamiri', quote: 'Kazan tamiri bitti dedim.', who: [], state: 'oldu' }] })); assert.deepEqual(all.map((n) => [n.state, day(Date.parse(n.at))]), [['olacak', '2027-03-05 09:00']]);
  assert.equal(waiting({ ...empty('Deneme'), items: [first] } as never, page('2', '', '2027-03-03T19:30', {}) as never)[0].at, +new Date('2027-03-03T09:00'));
});
test('the night shift is not the night, and nine in the morning is nine', async () => {
  const { whenIn } = await import(D + 'when.ts'), at = +new Date('2027-06-10T19:20'), on = (w: string, s: string) => new Date(whenIn(w, s, at)!.at).toLocaleString('sv-SE').slice(0, 16);
  assert.equal(on('Pazartesi ikide', 'Pazartesi ikide amirle görüşeceğim, gece vardiyasından çıkmak istiyorum.'), '2027-06-14 14:00'); assert.equal(on('on birde', 'Gece vardiyası on birde başlıyor yarın.'), '2027-06-10 23:00'); assert.equal(on('Monday at two', 'Monday at two I see the boss, I want off the night shift.'), '2027-06-14 14:00');
  const w = 'Yirmi dördüne attılar, gene perşembe, bu defa dokuza on var.'; assert.equal(on(w, w), '2027-06-24 08:50', 'the date and the weekday beside it'); assert.equal(on('yirmi beşine kadar perşembe', 'yirmi beşine kadar perşembe'), '2027-06-17 12:00');
  assert.equal(on('on Thursday', 'He says he will come on Thursday, nine in the morning, to repair it.'), '2027-06-17 09:00'); assert.equal(on('Friday eight in the evening', 'Friday eight in the evening.'), '2027-06-11 20:00'); assert.equal(on('half past nine in the morning tomorrow', 'half past nine in the morning tomorrow'), '2027-06-11 09:30');
});
test('the one after the next one, in both languages', () => {
  const at = +new Date('2027-09-08T20:00'), on = (s: string) => new Date(when(s, at)!.at).toLocaleString('sv-SE').slice(0, 10); // A Wednesday.
  for (const s of ['the Saturday after next', 'Saturday week', 'a week on Saturday', 'öbür cumartesi', 'And the eighteenth, the Saturday, is the show']) assert.equal(on(s), '2027-09-18', s); for (const s of ['öbür hafta salı', 'haftaya değil öbür hafta salı', 'Tuesday week']) assert.equal(on(s), '2027-09-21', s);
  assert.equal(on('iki hafta sonra cuma'), '2027-09-24'); assert.equal(on('in two weeks'), '2027-09-22'); assert.equal(on('öbür gün'), '2027-09-10'); assert.equal(on('haftaya salı'), '2027-09-14'); assert.equal(on('cumartesi'), '2027-09-11');
});
test('a plan titled in the other language is kept where the words for its day come from that sentence, and a made-up one is not', async () => {
  const { readPlans } = await import('../src/app/api/dashboard/plans.ts'), text = "Van'i bıraktım. Cuma günü de ten fifty'de mammogram'ım var. Hava güzeldi.", of = async (row: string) => (await readPlans(text, [], async () => row)).map((p) => p.title);
  assert.deepEqual(await of("2 | takvim | Mamografi randevusu | Cuma günü de ten fifty'de | - | olacak"), ['Mamografi randevusu']); assert.deepEqual(await of('3 | takvim | Dişçi randevusu | - | - | olacak'), []); assert.deepEqual(await of('3 | takvim | Dişçi randevusu | salı sabahı | - | olacak'), []);
});
test('"Sunday\'s the gala" and "the twenty-eighth I\'m on the train" are days', () => {
  const at = +new Date('2027-09-20T19:20'), on = (s: string) => new Date(when(s, at)!.at).toLocaleString('sv-SE').slice(0, 16);
  assert.equal(on("Sunday's my granddaughter's swimming gala, half one."), '2027-09-26 13:30'); assert.equal(on("on Tuesday the twenty-eighth I'm on the 10.38 train"), '2027-09-28 10:38'); assert.equal(on("tomorrow's the exam"), '2027-09-21 12:00');
});
