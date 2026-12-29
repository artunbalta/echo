/** Where things are without its being said, and the few things worth asking (C150). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dwell, inside, seat, spot } from '../src/app/(village)/dashboard/atlas.ts';
import { answer, along, reunions, same, standing, toward, worth } from '../src/app/(village)/dashboard/asks.ts';
import { lives, remembered, weave, type Understood } from '../src/app/(village)/dashboard/journal.ts';
import { empty, me, thoughts, tieKey, type Item, type Profile } from '../src/app/(village)/dashboard/memory.ts';

import { readAsks, readHomes, readThings } from '../src/app/api/dashboard/mind.ts';

const thing = (name: string, sort: Understood['things'][number]['sort'], who?: string) => ({ name, sort, as: [name], who });
const TOLD: Understood = {
  things: [thing('Lund Üniversitesi', 'okul'), thing('Hacettepe Üniversitesi', 'okul'), thing('İsveç', 'yer'), thing('Rüzgar', 'kisi', 'yakın arkadaşın'), thing('Mercan', 'kisi', 'liseden en iyi arkadaşın'), thing('Tuğra', 'kisi', 'eski sınıf arkadaşın')],
  ties: [{ a: 'ben', b: 'Lund Üniversitesi', how: 'okuyor', quote: 'Lund’da okuyorum.' }, { a: 'ben', b: 'Hacettepe Üniversitesi', how: 'okudu', quote: 'Hacettepe’de okudum.' }, { a: 'Rüzgar', b: 'Hacettepe Üniversitesi', how: 'oradan tanıdık', quote: 'Rüzgar da buradaki arkadaşlarımdan.' }],
};
const HOMES = [{ who: 'ben', place: 'Lund', why: 'orada okuyor' }, { who: 'Rüzgar', place: 'Lund', why: 'buradaki arkadaşı', from: 'Lund Üniversitesi', how: 'buradan tanıyor' }, { who: 'Mercan', place: 'Stockholm', why: 'orada çalışıyor', from: 'Hacettepe Üniversitesi' }];

test('schools and cities are where everybody knows them to be, and nothing is made up of the rest', () => {
  assert.deepEqual(seat('Imperial College London'), { city: 'Londra', land: 'İngiltere' });
  assert.equal(seat('ODTÜ')?.city, 'Ankara'); assert.equal(seat('TU Delft')?.land, 'Hollanda'); assert.equal(spot('abd')?.land, 'Amerika');
  assert.equal(seat('Atatürk Lisesi'), undefined); assert.equal(seat('Pırıl'), undefined); assert.equal(spot('Rüzgar'), undefined);
  assert.equal(inside('İngiltere'), 'İngiltere’de'); assert.equal(inside('Paris'), 'Paris’te');
});
test('whoever is known from where the teller is now is there too, and a school only guessed at gives way', () => {
  const u = dwell(TOLD, HOMES), between = (a: string, b: string) => u.ties.find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  assert.ok(between('Rüzgar', 'İsveç')?.thought); assert.ok(between('Rüzgar', 'Lund Üniversitesi')?.thought); assert.equal(between('Rüzgar', 'Hacettepe Üniversitesi'), undefined);
  assert.ok(between('Lund Üniversitesi', 'İsveç')?.thought); assert.ok(between('ben', 'İsveç')); assert.ok(between('Mercan', 'İsveç'));
  assert.ok(!u.ties.some((t) => t.a === 'Tuğra' && t.thought), 'nobody knows where an old classmate is');
});
test('a school the sentence itself names is not taken back', () => {
  const said = { ...TOLD, ties: [...TOLD.ties.slice(0, 2), { a: 'Rüzgar', b: 'Hacettepe Üniversitesi', how: 'oradan tanıdık', quote: 'Rüzgar’ı Hacettepe Üniversitesi’nden tanıyorum.' }] };
  assert.ok(dwell(said, HOMES).ties.some((t) => t.a === 'Rüzgar' && t.b === 'Hacettepe Üniversitesi' && !t.thought));
});
test('what was worked out is kept apart from what was said, on the map and when the page is read on', () => {
  const entry: Item = { id: 'e', kind: 'notes', story: true, title: 'Geçmişim', src: 'Ses', text: 'x', at: '2026-01-01T10:00:00.000Z', links: [me] }, p = weave({ ...empty('Ben'), items: [entry] }, entry, dwell(TOLD, HOMES)), id = (t: string) => p.items.find((n) => n.title === t)!.id;
  const all = thoughts(p); assert.ok(all.has(tieKey(id('Rüzgar'), id('İsveç')))); assert.ok(!all.has(tieKey(me, id('Lund Üniversitesi'))));
  assert.ok(remembered(p, p.items.find((n) => n.id === 'e')!).ties.some((t) => t.thought));
  assert.equal(lives(p), 'İsveç'); assert.equal(lives(empty('Ben')), '');
  const day = dwell({ things: [thing('Ilgaz', 'kisi')], ties: [] }, [{ who: 'ben', place: 'İsveç', why: '' }, { who: 'Ilgaz', place: 'İsveç', why: 'buradan yeni arkadaşı' }]); assert.deepEqual(day.ties.map((t) => [t.a, t.b]), [['Ilgaz', 'İsveç']]);
});
test('somebody dear who is in the same country now, and no word of having met', () => {
  const u = { ...TOLD, homes: HOMES }, text = 'Lund’da okuyorum. Mercan da Stockholm’de çalışıyor. Rüzgar buradan.';
  const q = reunions(u, text); assert.deepEqual(q.map((x) => x.text), ['İsveç’e geldiğinden beri Mercan’la hiç görüştün mü?']);
  assert.equal(reunions(u, text.replace('çalışıyor.', 'çalışıyor. Geçen ay buluştuk.')).length, 0);
  assert.equal(reunions(u, text.replace('çalışıyor.', 'çalışıyordu, geçen yıl kaybettik onu.')).length, 0, 'nobody asks after the dead');
  assert.equal(reunions({ ...u, homes: HOMES.map((h) => ({ ...h, place: 'Ankara', from: undefined })), ties: [] }, text).length, 0, 'whoever never moved is not asked since when');
  assert.equal(along('Nevra'), 'Nevra’yla'); assert.equal(along('Eren'), 'Eren’le'); assert.equal(toward('İngiltere'), 'İngiltere’ye'); assert.equal(toward('Japonya'), 'Japonya’ya');
});
test('a question is short, about somebody they named, and never put twice', () => {
  const seen = 'Mercan Stockholm’de. Babamla küstük.';
  assert.ok(worth('Babanla barıştınız mı?', seen, [])); assert.ok(worth('Artık Mercan’la konuşuyor musun?', seen, []));
  assert.ok(!worth('Artık Selim’le konuşuyor musun?', seen, []), 'nobody of that name'); assert.ok(!worth('Bunu anlat.', seen, [])); assert.ok(!worth('Babanla barıştınız mı?', seen, ['Babanla sonra barıştınız mı?'])); assert.ok(same('Mercan’la görüştün mü?', 'Mercan’la hiç görüştün mü?')); assert.ok(!same('Kerem’le hâlâ görüşüyor musun?', 'Ablanla hâlâ görüşüyor musun?'));
});
test('a friend one parted from who is in the same city again is asked after, without anybody having moved abroad', () => {
  const u = { things: [thing('Oktay', 'kisi', 'mahalle arkadaşın')], ties: [], homes: [{ who: 'ben', place: 'Samsun', why: '' }, { who: 'Oktay', place: 'Samsun', why: 'orada çalışıyor' }] }, text = 'Oktay vardı bizim mahalleden. Beraber simit sattık. Otogarda sarıldık. Yirmi sene oldu. Oktay doktor olmuş, bizim hastanede çalışıyormuş.';
  assert.deepEqual(reunions(u, text).map((q) => q.text), ['Oktay’la yeniden görüştünüz mü?']);
  const more = { ...u, things: [...u.things, thing('Sinan', 'kisi', 'oğlun')] }; assert.equal(reunions(more, 'Oktay vardı bizim mahalleden. Beraber simit sattık. O okudu, ben çalıştım. Giderken seni bulurum dedi. Otogarda sarıldık. Oktay doktor olmuş. Sinan askerden geldi. Akşamları beraberiz.').length, 1, 'what is told of the son is not of him');
  assert.equal(reunions(u, text + ' Oktay geçen hafta bize geldi.').length, 0, 'they have met since');
  assert.equal(reunions(u, 'Oktay mahalleden arkadaşım. Beraber simit satarız.').length, 0, 'they never parted');
  assert.equal(reunions({ ...u, homes: [u.homes[0], { who: 'Oktay', place: 'Ankara', why: '' }] }, text).length, 0, 'another city is not near');
});
test('"they study there too" goes to the school the whole text means, and not to the one named last', () => {
  const u = { ...TOLD, ties: [...TOLD.ties.slice(0, 2), { a: 'Rüzgar', b: 'Hacettepe Üniversitesi', how: 'okuyor', quote: 'O da orada okuyor.' }] }, has = (x: Understood, a: string, b: string) => x.ties.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a));
  const all = dwell(u, HOMES); assert.equal(has(all, 'Rüzgar', 'Hacettepe Üniversitesi'), false); assert.ok(has(all, 'Rüzgar', 'Lund Üniversitesi'));
  assert.ok(has(dwell({ ...u, ties: u.ties.map((t) => ({ ...t, quote: 'Rüzgar da Hacettepe Üniversitesi’nde okuyor.' })) }, HOMES), 'Rüzgar', 'Hacettepe Üniversitesi'), 'the sentence names it');
  assert.ok(has(dwell(u, HOMES.map((h) => (h.who === 'Rüzgar' ? { ...h, place: 'Ankara' } : h))), 'Rüzgar', 'Hacettepe Üniversitesi'), 'they live there');
});
test('a school the teller was never at is not where the two of them met', () => {
  const u = { things: [thing('Lund Üniversitesi', 'okul'), thing('Uppsala Üniversitesi', 'okul'), thing('Mercan', 'kisi', 'eski sevgilin')], ties: [{ a: 'ben', b: 'Lund Üniversitesi' }, { a: 'Mercan', b: 'Uppsala Üniversitesi' }], homes: [{ who: 'ben', place: 'Lund', why: '' }, { who: 'Mercan', place: 'Uppsala', why: '', from: 'Uppsala Üniversitesi' }] };
  assert.equal(reunions(u, 'Lund’da okuyorum. Eski sevgilim Mercan Uppsala Üniversitesi’nde.').length, 1);
  assert.equal(reunions({ ...u, ties: [...u.ties, { a: 'ben', b: 'Uppsala Üniversitesi' }] }, 'Mercan’ı Uppsala Üniversitesi’nden tanıyorum.').length, 0, 'met there, so they have met');
});
test('whoever the reading leaves without a place stays without one, whatever they are tied to', () => {
  const u = dwell({ things: [thing('Volvo', 'is'), thing('Sacit', 'kisi', 'iş arkadaşın'), thing('İsveç', 'yer')], ties: [{ a: 'Sacit', b: 'Volvo', how: 'aynı serviste çalışıyor', quote: 'Sacit’le aynı serviste çalışıyorduk.' }] }, [{ who: 'ben', place: 'Berlin', why: 'orada çalışıyor' }], { Volvo: { land: 'İsveç' } });
  assert.equal(u.ties.some((t) => t.a === 'Sacit' && t.b === 'İsveç'), false);
});
test('three stand there at most, and none that was answered or put away', () => {
  const asks = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, text: ['Babanla barıştınız mı?', 'Dava bitti mi?', 'Mercan’ı gördün mü?', 'Yazın dönecek misin?'][i], why: '', at: 0 })), p: Profile = { ...empty('Ben'), items: [{ id: 'e', kind: 'notes', story: true, title: 'Geçmişim', src: 'Ses', text: 'x', at: '2026-01-01T10:00:00.000Z', links: [me], asks }] };
  assert.deepEqual(standing(p).map((a) => a.id), ['a', 'b', 'c']); assert.deepEqual(standing({ ...p, deaf: { 'soru.a': 1 } }).map((a) => a.id), ['b', 'c', 'd']);
  assert.equal(answer('Dava bitti mi?', 'evet, kazandım'), 'Dava bitti mi? Evet, kazandım');
});
/** A reader who says what it is told to. */
const saying = (...said: string[]) => { let i = 0; return async () => said[i++] ?? ''; };
const LIFE = 'Ablam Selvi ile çok kötü kavga ettik. Dayım Hamdi vefat etti. Dava açtım şirkete. Bankadan kredi çektim. Son taksiti yatırdım. Kardeşim Oya ile küsmüştük. Yazın Oya geldi, barıştık.';
test('what was left open is asked; what was answered, who is dead and a thing twice are not', async () => {
  const people = 'Selvi | kavga ettiler, sonrası söylenmedi | açık | Selvi’yle barıştınız mı?\nHamdi | dayısı, araları bozuktu | açık | Hamdi’yle konuşuyor musun?\nOya | küsmüşlerdi | açık | Oya’yla aranız düzeldi mi?', things = 'iş | Dava | şirkete dava açtı | kapalı | -\niş | Kredi | son taksiti yatırdı | kapalı | -';
  const { asks } = await readAsks(LIFE, [], [], saying(people, things, '1 | 0 | kavga | cevabı yok\n2 | 7 | barıştılar | cevabı var\n3 | 0 | açtığı | cevabı yok'));
  assert.deepEqual(asks.map((a) => a.text), ['Selvi’yle barıştınız mı?', 'Dava nasıl sonuçlandı?']);
});
test('one more thing said of a quarrel does not end it, and an open question told elsewhere closes', async () => {
  const people = 'Selvi | kavga ettiler | açık | Selvi’yle barıştınız mı?', first = await readAsks('Ablam Selvi bağırdı. Kapıyı çarpıp çıktı.', [], [], saying(people, 'yok', '1 | 2 | çıktı | cevabı var')); assert.equal(first.asks.length, 1);
  const later = await readAsks('Dün Selvi ile kahve içtik, barıştık.', [], [], saying('yok', 'yok', '1 | 1 | barıştılar | cevabı var'), [], [{ id: 'u.selvi', text: 'Selvi’yle barıştınız mı?', why: '' }]); assert.deepEqual(later, { asks: [], closed: ['u.selvi'] });
});
test('how somebody else is getting on is not asked', async () => {
  const { asks } = await readAsks('Bora ile üniversitede hep beraberdik. Onat’la çok kötü kavga ettik.', [], [], saying('Bora | beraberlerdi, şimdisi söylenmedi | açık | Bora şu an ne yapıyor?\nOnat | kavga ettiler | açık | Onat’la aranız düzeldi mi?', 'yok', '')); assert.deepEqual(asks.map((a) => a.text), ['Onat’la aranız düzeldi mi?']);
});
test('two sentences that cannot both be so stand, whatever would pass for an answer', async () => {
  const { asks } = await readAsks('Her sabah fabrikaya gidiyorum. Marttan beri işsizim.', [], [], saying('yok', 'çelişki | İş | gidiyorum dedi, işsizim dedi | açık | Hâlâ fabrikada mı çalışıyorsun?', '1 | 2 | işsiz | cevabı var')); assert.equal(asks.length, 1);
  const later = await readAsks('Nişanlım memlekette kaldı. Geçen yaz evlendik.', [], [], saying('yok', 'çelişki | Evlilik | nişanlım kaldı dedi, geçen yaz evlendik dedi | açık | Evli misin, nişanlı mı?', '')); assert.equal(later.asks.length, 0);
});
test('where they live and where they are known from come from two questions, and only what is a place is taken', async () => {
  const things = [thing('Lund Üniversitesi', 'okul'), thing('Rüzgar', 'kisi', 'arkadaşın'), thing('Annem', 'kisi', 'annen')], homes = await readHomes('Lund Üniversitesi’nde okuyorum. Rüzgar buradan.', things, {}, saying('ben | okuyor | Lund, İsveç\nRüzgar | buradan | Lund, İsveç\nAnnem | bilinmiyor | köyde', 'Rüzgar | buradan | Lund Üniversitesi'));
  assert.deepEqual(homes.map((h) => [h.who, h.place, h.from]), [['ben', 'Lund', undefined], ['Rüzgar', 'Lund', 'Lund Üniversitesi']]);
});
test('a name with its ending written onto it is still a name', async () => {
  const text = 'Liseden sonra Erdemire girdim. Orada Hanefi ile tanıştım. Sonra ODTÜyü kazandım. Şimdi Ankarada oturuyorum. Hanefi de Ankarada.', got = await readThings(text, [], [], [], saying('Erdemir | is | eski işin |\nODTÜ | okul | okulun |\nHanefi | kisi | arkadaşın |\nMavi Otel | is | oteli |', ''));
  assert.deepEqual(got.map((t) => t.name).filter((n) => n !== 'Hanefi'), ['Erdemir', 'ODTÜ']);
});
test('a dot taken off as never told does not come back by a guess, and comes back once it is told', () => {
  const day = (text: string): Item => ({ id: 'd', kind: 'journal', title: 'Gün', src: 'Ses', text, at: '2026-01-05T10:00:00.000Z', links: [me] }), was = { ...thing('İsveç', 'yer'), id: 'x', title: 'İsveç', kind: 'places' as const, text: '', links: [], src: 'Ses' as const, at: '2026-01-01T10:00:00.000Z' };
  const on = (text: string, u: Understood, off: boolean) => { const e = day(text), p = { ...empty('Ben'), items: [e], ...(off ? { look: { key: 'k', at: 1, doubts: [], apart: [], did: [{ id: 'x', from: 'İsveç', to: '', at: 1, gone: was }] } } : {}) } as unknown as Profile; return weave(p, e, u).items.filter((n) => n.kind === 'places').map((n) => n.title); };
  const guess = dwell({ things: [thing('Ilgaz', 'kisi')], ties: [] }, [{ who: 'ben', place: 'İsveç', why: '' }, { who: 'Ilgaz', place: 'İsveç', why: 'buradan yeni arkadaşı' }]);
  assert.deepEqual(on('Ilgaz’la buluştuk.', guess, false), ['İsveç']); assert.deepEqual(on('Ilgaz’la buluştuk.', guess, true), []);
  assert.deepEqual(on('Bugün İsveç çok soğuktu.', { things: [thing('İsveç', 'yer')], ties: [] }, true), ['İsveç']);
});
