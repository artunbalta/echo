import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TZ = 'Europe/Istanbul';
const D = '../src/app/(village)/dashboard/', { when, whenIn } = await import(D + 'when.ts'), { counted } = await import(D + 'choice.ts'), { inTurkish } = await import(D + 'english.ts'), { readTies, readThings } = await import('../src/app/api/dashboard/mind.ts');
/** A Tuesday. */
const from = +new Date('2027-03-09T19:30'), at = (s: string, back = false) => { const w = when(s, from, back); return w ? new Date(w.at).toLocaleString('sv').slice(5, 16).replace(/ 12:00$/, w.clock ? ' 12:00' : '') + (w.day ? '' : ' ~') : '-'; }, all = (rows: Record<string, string>, back = false) => { for (const [s, want] of Object.entries(rows)) assert.equal(at(s, back), want, s); };

test('a day said in English is the same day', () => {
  all({ 'on the sixteenth': '03-16', 'first of April': '04-01', 'April 23rd at 3': '04-23 15:00', 'October 16': '10-16', 'next Friday for seven forty': '03-19 19:40', 'this Friday now, same time': '03-12', 'in two weeks': '03-23', 'the day after tomorrow': '03-11', 'end of the month': '03-31', 'next week': '03-16 ~', 'in May': '05-01 ~' });
  all({ 'last night': '03-08', yesterday: '03-08', 'last Friday': '03-05', 'three days ago': '03-06' }, true);
});
test('and so is an hour, however it is said there', () => {
  all({ 'Thursday at twenty to eight in the morning': '03-11 07:40', 'Wednesday at quarter past four': '03-10 16:15', 'Thursday at half five': '03-11 17:30', 'tomorrow, quarter to ten': '03-10 09:45', 'on the sixteenth, at five fifty in the morning': '03-16 05:50', 'tonight at nine': '03-09 21:00', 'tomorrow at noon': '03-10 12:00', 'tomorrow at 5 pm': '03-10 17:00', "tomorrow at eight o'clock": '03-10 08:00' });
});
test('two languages in one breath are one day', () => {
  all({ "Perşembe sabahı four ten'de": '03-11 04:10', "May 8'de sabah 6:55": '05-08 06:55', 'yarın akşam seven twenty': '03-10 19:20', 'next Sunday öğleden sonra ikide': '03-21 14:00', "Wednesday, çarşamba, 14.50'de": '03-10 14:50' });
});
test('an hour and its minutes, one after the other, in Turkish', () => {
  all({ 'yarın altı kırkta': '03-10 18:40', 'yarın yedi otuz beşte': '03-10 19:35', 'yarın sekiz on beşte': '03-10 08:15', 'yarın on bir elli beşte': '03-10 11:55', 'perşembe on biri yirmi geçe': '03-11 11:20', 'yarın beşi çeyrek geçe': '03-10 17:15', 'yarın beşe yirmi beş kala': '03-10 16:35', 'yarın on beşte': '03-10 15:00', 'ayın yirmi dördünde': '03-24', 'yarın dörde çeyrek kala': '03-10 15:45' });
  // As a listener writes it down.
  all({ 'Perşembe 11.20 geçe': '03-11 11:20', "yarın 8'e 20 var": '03-10 19:40', "Çarşamba, 14, 50'de": '03-10 14:50' });
  const w = whenIn('dokuza çeyrek kala', 'Bu akşam dokuza çeyrek kala limanın önünde buluşuyoruz.', from)!; assert.equal(new Date(w.at).getHours(), 20);
});
test('words that only look like a time are left alone', () => {
  all({ 'one weekend': '-', 'I may go': '-', 'we agreed at one sixty five': '-', 'five to seven people': '-' }); assert.equal(inTurkish(' yarin dokuzda '), ' yarin dokuzda ');
});
test('a length of time is as long in both', () => {
  const min = (said: string) => counted([{ sort: 'is', said, who: '', what: '', when: '', quote: '' }], from)[0]?.min;
  for (const [s, want] of Object.entries({ 'two hours and forty minutes': 160, '40-minute': 40, 'three and a half hours': 210, '1 hour 20': 80, 'half an hour': 30, 'an hour and a half': 90, 'forty-five minutes': 45, 'a couple of hours': 120, "4 hours'um": 240, 'bir saat kırk dakikam': 100 })) assert.equal(min(s), want, s);
});
test('a day somewhere is no tie to it, and living there is', async () => {
  const text = 'Dün Edirne\'yi geçtim, akşam Musul\'daydım. Selim geçen ay Bursa\'ya taşındı.', things = [{ name: 'Edirne', as: ['Edirne'], sort: 'yer' as const }, { name: 'Musul', as: ['Musul'], sort: 'yer' as const }, { name: 'Bursa', as: ['Bursa'], sort: 'yer' as const }, { name: 'Selim', as: ['Selim'], sort: 'kisi' as const }];
  const ask = async (system: string) => (/bağların HEPSİNİ/.test(system) ? '1 | ben | geçti | Edirne\n1 | ben | yaşıyor | Musul\n2 | Selim | yaşıyor | Bursa' : 'ben | - | - | - | Musul\nSelim | - | - | - | Bursa');
  assert.deepEqual((await readTies(text, things, [], ask, {}, true)).map((t) => t.a + ' ' + t.b), ['Selim Bursa']);
});
test('somebody without a name is not one more person', async () => {
  const text = 'Seeing the accountant tomorrow about VAT. Ali is coming with me to Leeds. My mum rang twice.', ask = async (system: string) => (/adı geçen gerçek şeylerin/.test(system) ? 'The accountant | kisi | muhasebecin |\nAli | kisi | ortağın |\nLeeds | yer | gittiğin şehir |' : 'yok');
  assert.deepEqual((await readThings(text, [], [], [], ask)).map((t) => t.name), ['Ali', 'Leeds']);
});
test('a name taken back is not there, and one that is only absent is', async () => {
  const names = async (text: string, two: [string, string], known: string[] = []) => (await readThings(text, known, [], [], async (system: string) => (/adı geçen gerçek şeylerin/.test(system) ? two.map((n) => `${n} | kisi | arkadaşın |`).join('\n') : 'yok'))).map((t) => t.name);
  assert.deepEqual(await names("Dün Elif'le, ay pardon, Esra'yla sinemaya gittik. Çok güldük, Beşiktaş kalabalıktı.", ['Elif', 'Esra']), ['Esra']);
  assert.deepEqual(await names("Jake rang about the van, no, sorry, Jack did. We met in Leeds with Priya.", ['Jake', 'Jack']), ['Jack']);
  assert.deepEqual(await names("Selin'in, ya Selin değil, Selim'in doğum günüydü. Trabzon'da kutladık, Uğur da geldi.", ['Selin', 'Selim']), ['Selim']);
  assert.deepEqual(await names("Elif yok, Esra var bugün. Elif hastaymış, Beşiktaş'ta kaldı.", ['Elif', 'Esra']), ['Elif', 'Esra']);
  assert.deepEqual(await names("Elif bana sorry dedi, Esra güldü. Sonra Beşiktaş'a geçtik.", ['Elif', 'Esra']), ['Elif', 'Esra']);
});
test('a page in English keeps its plans under a Turkish title, and a time said over in Turkish is still its time', async () => {
  const { readPlans } = await import('../src/app/api/dashboard/plans.ts'), text = "Bus twelve died again. I've got a meeting with the safety people Thursday at twenty to eight in the morning, before my run.";
  const [a] = await readPlans(text, [], async () => '2 | gorusme | Güvenlik ekibiyle toplantı | Thursday at twenty to eight in the morning | - | olacak'); assert.equal(a.title, 'Güvenlik ekibiyle toplantı'); assert.equal(at(a.when), '03-11 07:40');
  const [b] = await readPlans(text, [], async () => '2 | gorusme | Güvenlik ekibiyle toplantı | perşembe sabah sekize yirmi kala | - | olacak'); assert.equal(at(b.when), '03-11 07:40');
  assert.deepEqual(await readPlans('Bugün hiçbir şey yapmadım, yattım.', [], async () => '1 | takvim | Uzay yolculuğu | yarın | - | olacak'), []);
});
