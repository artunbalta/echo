import assert from 'node:assert/strict';
import { test } from 'node:test';

/** What became of a thing they spoke of before (C173): asked of the page as it was told, sentence by sentence, and only what is answered is written. */
process.env.TZ = 'Europe/Istanbul';
const { readNews } = await import('../src/app/api/dashboard/plans.ts'), { when } = await import('../src/app/(village)/dashboard/when.ts'), { reading } = await import('../src/app/api/dashboard/readers.ts'), D = '../src/app/(village)/dashboard/';
const OPEN = ['takvim | Direksiyon sınavı | 4 Mart Perşembe', 'gorusme | Lale ile yemek | 5 Mart Cuma | Lale'];

test('the lines it thinks in are no answers, and an answer without its mark is one', async () => {
  const text = 'Anneme sınava almadılar dedim. Yok öyle bir şey, girdim, geçtim. Lale cuma gelemiyor, pazartesi yiyeceğiz.';
  const n = await readNews(text, '4 Mart Perşembe', OPEN, async () => "C | 1 | K1, annesine almadılar demiş, yalan\nC | 2 | K1, girmiş, geçmiş\nC | 3 | K2, pazartesiye kalmış\nS | K1 | oldu | 2 | - | kendi\nK2 | ertelendi | 3 | pazartesi | -"); assert.deepEqual(n.map((x) => [x.of, x.state, x.when]), [[0, 'oldu', ''], [1, 'ertelendi', 'pazartesi']]);
  assert.deepEqual(await readNews(text, '4 Mart', OPEN, async () => 'C | 1 | -\nC | 2 | -\nS | yok'), []); assert.deepEqual(await readNews(text, '4 Mart', OPEN, async () => 'yok'), []);
});
test('an answer that points at two sentences is about the last of them', async () => {
  const text = 'Başvuruyu gönderdim. Hava güzeldi. Taslaklarda duruyormuş, süresi geçti.', n = await readNews(text, '4 Mart', ['takvim | Burs başvurusu'], async () => 'S | K1 | olmadi | 1, 3 | - | kendi'); assert.deepEqual(n.map((x) => [x.state, x.quote]), [['olmadi', 'Taslaklarda duruyormuş, süresi geçti.']]);
});
test('what became of a thing is asked of the page as it was told, and all else of what is so', async () => {
  const seen: Record<string, string> = {}, ask = async (system: string, turns: string[]) => { seen[/hangisinin ne olduğunu/.test(system) ? 'haber' : /deftere girecekleri/.test(system) ? 'takvim' : 'saat'] = turns.at(-1)!; return 'yok'; };
  await reading('defter', { text: '(burada gerçek olmayan bir şey anlattı). Girdim, geçtim.', told: 'Almadılar dedim. Girdim, geçtim.', known: [], today: '4 Mart', open: OPEN }, ask); assert.ok(/Almadılar dedim/.test(seen.haber) && !/Almadılar/.test(seen.takvim) && /gerçek olmayan/.test(seen.takvim));
  await reading('defter', { text: 'Girdim, geçtim.', known: [], today: '4 Mart', open: OPEN }, ask); assert.ok(/Girdim, geçtim/.test(seen.haber), 'and where nothing was taken out, of that');
});
test('on the desk: a true end taken for part of the lie is still written, and quoted as it was said', async () => {
  const { read } = await import(D + 'journal.ts'), { readBy } = await import(D + 'nearby.ts'), { empty } = await import(D + 'memory.ts'), { fill } = await import(D + 'agenda.ts'), was = globalThis.fetch, day = (s: string) => new Date(s).toISOString(), page = (id: string, text: string, at: string) => ({ id, title: 'Gün', kind: 'journal' as const, text, src: 'Ses' as const, at: day(at), links: [], analysis: 'pending' as const });
  let p = { ...empty('Deneme'), items: [page('b', 'Anneme sınava almadılar dedim. Yok öyle bir şey, girdim, geçtim.', '2027-03-04T19:30'), page('a', 'Perşembe direksiyon sınavım var.', '2027-03-02T19:30')] };
  const ask = async (system: string, turns: string[]) => { const text = turns.at(-1)!; if (/YAŞANMAMIŞ/.test(system)) return /almadılar/.test(text) ? '1 | yalan | kurgu | sınava almadılar | -\n2 | yalan sürüyor | kurgu | hepsi | -' : '1 | sınav | gerçek'; if (/deftere girecekleri/.test(system)) return /direksiyon/.test(text) ? '1 | takvim | Direksiyon sınavı | Perşembe | - | olacak' : 'yok'; if (/hangisinin ne olduğunu/.test(system)) return /girdim, geçtim/.test(text) ? 'S | K1 | oldu | 2 | - | kendi' : 'S | yok'; return 'yok'; };
  readBy(true, () => {}); globalThis.fetch = (async (url: string, o: RequestInit) => Response.json(await reading(String(url).split('=')[1] as 'anla', JSON.parse(String(o.body)), ask))) as typeof fetch;
  try { for (const id of ['a', 'b']) await read(() => p, id, new AbortController().signal, (x: typeof p) => (p = x)); } finally { globalThis.fetch = was; readBy(false, () => {}); }
  const e = p.items.find((n: { id: string }) => n.id === 'b')! as unknown as { news: { state: string; quote: string }[] }; assert.deepEqual(e.news.map((n) => [n.state, n.quote]), [['oldu', 'Yok öyle bir şey, girdim, geçtim.']]);
  const done = fill(p).items.find((n: { filled?: true }) => n.filled) as unknown as { state: string; result: string }; assert.equal(done.state, 'oldu'); assert.equal(done.result, 'Yok öyle bir şey, girdim, geçtim.');
});
test('a date in English with more said after it, or with a Turkish ending, is that date', () => {
  const at = +new Date('2027-08-11T19:00'), on = (s: string) => new Date(when(s, at)!.at).toLocaleString('sv-SE').slice(0, 16); assert.equal(on("Monday the twenty-third, still two o'clock"), '2027-08-23 14:00'); assert.equal(on('the twenty-third, two o’clock'), '2027-08-23 14:00'); assert.equal(on("September twelve'e"), '2027-09-12 12:00'); assert.equal(on('Friday the thirteenth'), '2027-08-13 12:00');
});
test('a postponement is one: not of what stands on that day already, not written twice, and the hour goes with it', async () => {
  const { dated, waiting, fill } = await import(D + 'agenda.ts'), { empty } = await import(D + 'memory.ts'), at = +new Date('2027-03-02T19:30'), iso = (s: string) => new Date(s).toISOString(), day = (n?: number) => new Date(n!).toLocaleString('sv-SE').slice(0, 16);
  const open = [{ ids: ['a'], about: 'Direksiyon sınavı', at: +new Date('2027-03-04T14:00'), clock: true as const, line: 'takvim | Direksiyon sınavı' }, { ids: ['b'], about: 'Kazan tamiri', at: +new Date('2027-03-03T09:00'), clock: true as const, line: 'gorusme | Kazan tamiri | 3 Mart | Usta Remzi' }], news = (of: number, quote: string, when: string) => ({ of, state: 'ertelendi' as const, quote, when });
  assert.deepEqual(dated({ plans: [], news: [news(0, 'Perşembe sınavım var, uyku yok.', 'perşembe')] }, at, open).news, []); assert.equal(dated({ plans: [], news: [news(0, 'Sınavı perşembe beşe aldılar.', 'perşembe saat beşte')] }, at, open).news.length, 1);
  const q = 'Remzi yarın gelemiyor, cumaya kaldı.', plan = (title: string, who: string[]) => ({ sort: 'gorusme' as const, title, quote: q, when: 'cumaya', who, state: 'olacak' as const }), one = dated({ plans: [plan('Ustanın eve gelişi', ['Remzi'])], news: [news(1, q, 'cumaya')] }, at, open); assert.equal(one.plans.length, 0); assert.equal(day(one.news[0].at), '2027-03-05 12:00');
  assert.equal(dated({ plans: [plan('Lale ile yemek', ['Lale'])], news: [news(1, q, 'cumaya')] }, at, open).plans.length, 1, 'somebody else is another thing');
  const w = 'Cuma sabahı yedide de İzmir’e uçuyorum.', fly = dated({ plans: [{ sort: 'takvim' as const, title: 'İzmir uçuşu', quote: w, when: 'Cuma sabahı yedide', who: [], state: 'olacak' as const }], news: [news(1, w, 'Cuma sabahı yedide')] }, at, open); assert.deepEqual([fly.plans.length, fly.news.length], [1, 0], 'a new thing taken for the old one stays itself');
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
