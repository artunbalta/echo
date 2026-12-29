/**
 * What was still open before anybody else is asked in (C187): an hour that belongs to the day spoken of just before it, so many of the hours
 * just named, the film of five years in English, and a villager who knows whether they are a husband or a wife.
 * Run:  node --import tsx --test apps/web/tests/yakin.test.mts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url), only = need.resolve('server-only'); need.cache[only] = { id: only, filename: only, path: only, loaded: true, exports: {}, children: [], paths: [] } as never;
(globalThis as { deskTongue?: string }).deskTongue = 'en';
const { carried, readPlans } = await import('../src/app/api/dashboard/plans.ts'), { someOf, counted } = await import('../src/app/(village)/dashboard/choice.ts'), { readHours } = await import('../src/app/api/dashboard/hours.ts'), { chapters, headline, inEnglish } = await import('../src/app/(village)/dashboard/life/story.ts');
const file = (p: string) => JSON.parse(readFileSync(new URL('../public/life/' + p, import.meta.url), 'utf8'));

test('an hour said after "tomorrow" is of tomorrow, and of no other day when another one came between', () => {
  const off = ['Yarın mesaim yok, sonunda!', 'Öğlene kadar uyurum.', 'Berfin kirayı konuşalım dedi.'];
  assert.equal(carried('beşi çeyrek geçe', 'Beşi çeyrek geçe eve gelecekmiş.', off), 'Yarın beşi çeyrek geçe');
  assert.equal(carried('at half five', 'She is coming at half five.', ['Tomorrow I am off.']), 'Tomorrow at half five');
  for (const [w, q, b] of [['yedide', 'Ayşe yedide geliyor.', ['Yarın sınav var.', 'Bugün yoruldum.']], ['bu akşam yedide', 'Bu akşam yedide Ayşe geliyor.', ['Yarın sınav var.']], ['cuma üçte', 'Cuma üçte dişçi.', ['Yarın sınav var.']], ['yedide', 'Ayşe yedide geliyor.', ['Bugün iyiydi ama yarın sınav var.']], ['', 'Dişçi var.', ['Yarın izinliyim.']], ['at three', 'The dentist is at three.', ['Tomorrow is my day off.', 'Tonight I sleep early.']]] as [string, string, string[]][]) assert.equal(carried(w, q, b), w, q);
});
test('what already happened keeps its own hour', async () => {
  const rows = await readPlans('Yarın sınavım var. Üçte Okan’la buluştuk.', ['Okan'], async () => '2 | gorusme | Okan’la buluşma | Üçte | Okan | oldu'); assert.deepEqual(rows.map((r) => r.when), ['Üçte']);
});
test('"five of them" and "beşi" are hours where hours were just spoken of, and nothing where they were not', () => {
  const six = ['I have six hours free on Saturday.'], alti = ['Cumartesi altı saatim boş.'];
  for (const [w, b, want] of [['five of them', six, '5 saat'], ['two of those', six, '2 saat'], ['beşi', alti, '5 saat'], ['üçünü', alti, '3 saat'], ['ikisi', ['Kırk dakikam var.'], '2 dakika'], ['five of them', ['Nothing here.'], undefined], ['half of them', six, undefined], ['yarısı', alti, undefined], ['onu', alti, undefined], ['iki saat', alti, undefined]] as [string, string[], string | undefined][]) assert.equal(someOf(w, b), want, w);
});
test('the work that takes five of the six hours is counted', async () => {
  const at = Date.parse('2027-02-16T09:00:00Z'), of = async (text: string, said: string) => counted(await readHours(text, '', async () => said), at).map((x) => [x.part, x.min]);
  assert.deepEqual(await of('I have six hours free on Saturday. The tax file will eat five of them.', '1 | bos | six hours | - | boş vakit | Saturday\n2 | is | five of them | - | vergi dosyası | -'), [['capacity', 360], ['need', 300]]);
  assert.deepEqual(await of('Cumartesi altı saatim boş. Beşi vergi dosyasına gider.', '1 | bos | altı saatim | - | boş vakit | Cumartesi\n2 | is | Beşi | - | vergi dosyası | -'), [['capacity', 360], ['need', 300]]);
});
test('the film of five years has its English: every sentence, every place, and the village stays the same', () => {
  const film = file('kerem.json'), en = file('kerem.en.json'), f = inEnglish(film, en), NAME = /Maçka|Kadıköy|Bostanlı|[iİ]nciraltı|İrem|Ayşe|Barış|Kurtuluş|Karşıyaka|Kültürpark|Üç Basamak|Gölgelik|Eskişehir/gi;
  const read = [f.intro, ...f.frames.flatMap((x: (typeof f.frames)[number]) => [x.t, x.o?.l, x.o?.y, x.o?.bad, x.h?.l, x.h?.y, x.q?.l, x.q?.y, x.q?.a]), ...chapters(f).map((c) => c.text)].filter(Boolean) as string[]; assert.ok(read.length > 1200);
  for (const s of read) assert.ok(!/[ığşİĞŞ]|(?<!['’])\b(?:ve|bir|için|gün|çok|ile)\b/.test(s.replace(NAME, '')), s);
  assert.equal(f.frames.length, film.frames.length); f.frames.forEach((x, i) => { assert.deepEqual(x.a, film.frames[i].a); assert.equal(x.w?.c, film.frames[i].w?.c); assert.deepEqual(x.w?.p, film.frames[i].w?.p); assert.equal(x.w?.y.length, film.frames[i].w?.y.length); });
  const k = { kim: 'Annem', ne: 'hastalandi' }; assert.equal(headline(k), 'His mother fell ill'); assert.equal(headline({ kim: 'Nil', ne: 'evlendik' }), 'Married Nil'); assert.equal(headline({ kim: 'ben', ne: 'hastalandim' }), null);
});
test('the ceremonies of the practice records stand word for word in what was told', () => {
  const all = JSON.parse(readFileSync(new URL('../../../research/toren/alistirma.json', import.meta.url), 'utf8')) as { text: string; must: { quote: string }[]; mustNot: { quote: string }[] }[]; assert.ok(all.length >= 16); for (const r of all) for (const q of [...r.must, ...r.mustNot]) assert.ok(r.text.includes(q.quote), q.quote);
});
