/**
 * What is asked, and when (C175).
 *
 * An open end whose day has come and gone asks by itself which way it went, and is answered with one press. Everything else that is
 * asked comes from whoever has read all of it, never more than there is room for, and never what is watched in the months already.
 * And what the pages show of it: on which shelf, from where, which part of a long sentence, and who is somebody.
 *
 * Run:  node --import tsx --test tests/gunu.test.mts
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fill, standing as coming } from '../src/app/(village)/dashboard/agenda';
import { theirs } from '../src/app/(village)/dashboard/ahead';
import { FEW, put, raised, standing } from '../src/app/(village)/dashboard/asks';
import { promises } from '../src/app/(village)/dashboard/seal';
import { when } from '../src/app/(village)/dashboard/when';
import { before, dueAt, ended, notYet, owed, settle, toldOf, type Found, type Hinge } from '../src/app/(village)/dashboard/hinges';
import { broughtBy, empty, piece, shelfOf, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { heldOf, known } from '../src/app/(village)/dashboard/worlds';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { checked, readHinges } = await import('../src/app/api/dashboard/hinges'), { leftOut, readThings, yours } = await import('../src/app/api/dashboard/mind'), { readNews } = await import('../src/app/api/dashboard/plans');

const at = (m: number, d: number, h = 12, y = 2027) => +new Date(y, m - 1, d, h), now = at(12, 28, 12, 2026), page = (id: string, text: string, x: Partial<Item> = {}): Item => ({ id, kind: 'journal', title: id, text, src: 'El ile', at: new Date(now).toISOString(), links: [], analysis: 'done', ...x }) as Item;
const uc = (id: string, x: Partial<Hinge> = {}): Hinge => ({ id, ask: id + ' olur mu?', past: id + ' oldu mu?', by: 'baska', when: '2027-01-15', a: { name: 'Oldu', then: 'Oldu.', at: 'is' }, b: { name: 'Olmadı', then: 'Olmadı.', at: 'ev' }, p: 0.7, shifts: [], with: [], why: '', first: '', size: 2, bold: 0, work: 0, on: [{ page: 'g', quote: 'Söz.' }], ...x });
const desk = (list: Hinge[], x: Partial<Profile> = {}): Profile => ({ ...empty('Lale'), items: [page('s', 'Ben Lale, Bursa’da yaşıyorum. Nil en yakın arkadaşım.', { story: true }), page('g', 'Bugün Nil aradı, kiramı mart sonuna kadar ödemem lazım.')], hinges: { at: now, of: 'x', pages: ['s', 'g'], ground: { days: 'is', city: 'Bursa', pair: false, kids: 0, near: [] }, list, shut: [] }, ...x });

test('it is asked the day after, or the first of the month after, and never before', () => {
  const p = desk([uc('sinav')]); assert.equal(owed(p, at(1, 15, 23)), undefined); const a = owed(p, at(1, 16, 0))!; assert.equal(a.text, 'sinav oldu mu?'); assert.deepEqual(a.pick, [['0', 'Oldu'], ['1', 'Olmadı'], ['-', 'Daha belli değil']]);
  const m = desk([uc('tez', { when: '2027-06', past: undefined })]); assert.equal(owed(m, at(6, 30, 23)), undefined); assert.equal(owed(m, at(7, 1, 0))!.text, 'tez olur mu?', 'one read before it had a past');
});
test('one at a time, the weightiest first; not where its door is still shut, nor what they took out or put away', () => {
  const p = desk([uc('kurs', { size: 1 }), uc('is', { size: 3 }), uc('sehir', { size: 3, when: '2027-01-02', if: ['is', 0] })]), t = at(2, 1); assert.equal(owed(p, t)!.hinge, 'is');
  assert.equal(owed({ ...p, deaf: { ['soru.' + owed(p, t)!.id]: 1 } }, t)!.hinge, 'kurs'); assert.equal(owed({ ...p, deaf: { 'uc.is': 1 } }, t)!.hinge, 'kurs'); assert.equal(owed(ended(p, 'is', 0, t, 0.7), t)!.hinge, 'sehir'); assert.equal(owed(desk([]), t), undefined);
});
test('one press puts it away with how likely it had been held, and what hung on it follows', () => {
  const p = desk([uc('is'), uc('sehir', { if: ['is', 0], shifts: [] }), uc('ev', { if: ['sehir', 1] }), uc('kal', { if: ['is', 1] }), uc('tez', { shifts: [{ id: 'is', side: 1, p: 0.2 }] })]), t = at(1, 20), no = ended(p, 'is', 1, t, 0.3).hinges!, yes = ended(p, 'is', 0, t, 0.7).hinges!;
  assert.deepEqual(no.list.map((h) => [h.id, h.if, h.p]), [['kal', undefined, 0.7], ['tez', undefined, 0.2]]); assert.deepEqual(yes.list.map((h) => h.id), ['sehir', 'ev', 'tez']); assert.deepEqual(yes.list.at(-1)!.shifts, []); assert.equal(yes.list.at(-1)!.p, 0.7);
  assert.deepEqual(no.shut.map((s) => [s.id, s.name, s.was, s.p]), [['is', 'Olmadı', 1, 0.3]]); assert.deepEqual(known({ ...p, hinges: yes }), { n: 1, hit: 1 }); assert.equal(ended(p, 'yok', 0, t, 0.5), p); assert.ok(heldOf(p, now, 'is', 0) > 0.6);
});
test('not known yet: asked again in two weeks, also after it was read again', () => {
  const p = notYet(desk([uc('sinav')]), 'sinav', at(1, 20)), h = p.hinges!.list[0]; assert.equal(h.when, '2027-02'); assert.equal(owed(p, at(2, 2)), undefined); assert.equal(owed(p, at(2, 3, 13))!.hinge, 'sinav');
  const read = (q: Profile, when: string, t: number) => settle(q, { ground: q.hinges!.ground, list: [{ ...uc('sinav', { when }), said: [1] }], shut: [] } as Found, toldOf(q)!, t, () => 0.5).list[0]; assert.equal(dueAt(read(p, '2027-02', at(1, 25))), h.due); assert.equal(read(p, '2027-04', at(1, 25)).due, undefined, 'they said themselves that it is put off');
  const month = desk([uc('sinav', { when: '2027-01' })]); assert.equal(dueAt(read(month, '2027-02', at(2, 1, 9))), at(2, 1, 0), 'its month was over before it was read again'); assert.equal(read(month, '2027-01', at(1, 10)).due, undefined);
});
test('what has ended is not opened again, and the reader is told so', () => {
  const p = ended(desk([uc('is'), uc('tez')]), 'is', 0, at(1, 20), 0.7); assert.match(before(p).join('\n'), /is \| is olur mu\? \| belli oldu: Oldu, yeniden yazma/);
  assert.deepEqual(settle(p, { ground: p.hinges!.ground, list: [{ ...uc('is'), said: [1] }, { ...uc('tez'), said: [1] }], shut: [] } as Found, toldOf(p)!, at(1, 21), () => 0.5).list.map((h) => h.id), ['tez']);
});
const ask = (text: string, page?: string) => ({ text, why: 'Aylarını doğru yaşatırım.', page });
test('what is missing is asked on the page it came from, no more than there is room for', () => {
  const p = raised(desk([uc('Porto’ya taşınmak')]), [ask('Nil’le ne zamandır konuşmuyorsunuz?', 'g'), ask('Kiranı kim ödüyor?', 'yok'), ask('Bursa’da kalmak sana ne kazandırıyor?')], [], now); assert.deepEqual(p.items.map((n) => n.asks?.length), [2, 1]); assert.equal(standing(p, now).length, FEW);
  assert.deepEqual(raised(p, [ask('Nil’in işi nasıl gidiyor?')], [], now).items, p.items, 'no room'); const id = standing(p, now)[0].id, q = raised(p, [ask('Nil’in işi nasıl gidiyor?')], [id], now); assert.ok(q.deaf!['soru.' + id]); assert.equal(standing(q, now).length, FEW, 'one was answered and one takes its place');
});
test('never what is watched already, what was asked in other words, or somebody nobody named', () => {
  const p = desk([uc('sinav', { ask: 'Sınavı ocakta geçer misin?', past: 'Sınavı ocakta geçtin mi?' })]), none = (t: string, q = p) => assert.equal(standing(raised(q, [ask(t)], [], now), now).filter((a) => a.text === t).length, 0, t); none('Ocakta sınavı geçtin mi?'); none('Koray’la barıştınız mı?');
  const had = raised(p, [ask('Kiranı kim ödüyor?')], [], now); none('Senin kiranı kim ödüyor?', had); assert.equal(standing({ ...p, items: p.items.map((n) => ({ ...n, asks: put([{ text: 'Sınavı geçtin mi?', why: '' }], now) })) }, now).length, 0);
});
test('what had been asked page by page makes way, and what waits for its day stays', () => {
  const old = put([{ text: 'Nil şimdi nerede?', why: '' }, { text: 'Belediyeden cevap geldi mi?', why: '', waits: true }], now), p = desk([]), q = raised({ ...p, items: p.items.map((n) => (n.id === 'g' ? { ...n, asks: old } : n)) }, [], [], now); assert.deepEqual(q.items[1].asks!.map((a) => a.text), ['Belediyeden cevap geldi mi?']);
});
test('the reader is told what stands asked, and says what it misses and what was answered', async () => {
  const raw = { zemin: { gun: 'is' }, uclar: [], sorular: [{ soru: 'Kiranı kim ödüyor?', neden: 'Ay sonunu bilirim.', cumle: [2] }, { soru: 'Soru değil', neden: '', cumle: 1 }, { soru: 'Nil’le aran nasıl?', cumle: 99 }], cevaplanan: [1, 'x', 0] }, f = checked(raw, 3, new Date(now)); assert.deepEqual(f.asks, [{ text: 'Kiranı kim ödüyor?', why: 'Ay sonunu bilirim.', said: 2 }, { text: 'Nil’le aran nasıl?', why: '', said: 0 }]); assert.deepEqual(f.answered, [1]);
  let sent = ''; await readHinges('[1] Söz.', 'bugün', new Date(now), [], async (_, t) => ((sent = t.at(-1)!), JSON.stringify(raw)), ['Kiranı kim ödüyor?'], ['Nil nerede?']); assert.match(sent, /Daha önce sorulanlar:\n- Nil nerede\?\n\nDuran sorular:\n1\. Kiranı kim ödüyor\?/);
  assert.equal(checked({ zemin: {}, uclar: [{ id: 'is', soru: 'Olur mu?', sonra: 'Oldu mu?', ne_zaman: '2027-01', a: { ad: 'Evet', olur: 'Oldu.' }, b: { ad: 'Hayır', olur: 'Olmadı.' }, cumle: [1] }] }, 1, new Date(now)).list[0].past, 'Oldu mu?');
});
test('where they work is what they have done, and what they told needs no label', () => {
  const s = (text: string, derived = true) => shelfOf({ kind: 'projects', derived, text }); assert.equal(s('haftada iki gün çalıştığın Rotterdam ofisi'), 'career'); assert.equal(s('kurduğun girişim'), 'projects'); assert.equal(s('çalıştığın ofis', false), 'projects'); assert.equal(shelfOf({ kind: 'people', derived: true, text: 'çalıştığın yerden' }), 'people'); assert.equal(broughtBy({ src: 'El ile' }), ''); assert.equal(broughtBy({ src: 'LinkedIn' }), 'LinkedIn');
});
test('of three wishes in one breath each is shown with its own', () => {
  const t = 'Bu sene hedefim tezi haziranda bitirmek, bir de Almanca öğrenmeye başlamak istiyorum, bir de para biriktirmek istiyorum çünkü hep ay sonu sıfırlanıyor.'; assert.match(piece(t, 'Tezi bitirmek'), /^Bu sene hedefim tezi/); assert.match(piece(t, 'Almanca öğrenmek'), /^…bir de Almanca/); assert.match(piece(t, 'Para biriktirmek'), /^…bir de para .*sıfırlanıyor$/); assert.equal(piece('Yarın dişçim var.', 'Dişçi'), 'Yarın dişçim var'); assert.ok(piece('söz '.repeat(80), 'Başka').length < 135);
});
test('whoever tells it is not on their own map, nor is a title or a surname by itself', async () => {
  const T = 'Ben Derin Soylu, babam Cemal. Patronum Zerrin Hanım çok şey öğretti. Pieter hoca aradı. Ablamın eşi Onur geldi, Umut da vardı. Lotte Hollandalı.', say = async (_: string, turns: string[]) => (/listeye girmedi/.test(turns.at(-1)!) ? 'Soylu | kisi | anlatanın soyadı |\nHanım | kisi | adın parçası değil, atla |\nHollandalı | kisi | atla |' : 'Derin Soylu | kisi | anlatan (ben) |\nCemal Soylu | kisi | baban |\nZerrin Hanım | kisi | eski patronun |\nPieter Hoca | kisi | tez hocan |\nOnur | kisi | ablamın eşi |\numut | kisi | arkadaşın |\nLotte | kisi | ev arkadaşın |');
  const r = await readThings(T, ['Pieter de Wit (tez hocan)'], [], [], say, 'Derin Soylu'); assert.deepEqual(r.map((t) => [t.name, t.who]), [['Cemal', 'baban'], ['Zerrin Hanım', 'eski patronun'], ['Pieter de Wit', 'tez hocan'], ['Onur', 'ablanın eşi'], ['Umut', 'arkadaşın'], ['Lotte', 'ev arkadaşın']]);
  assert.deepEqual(leftOut(['Dün Zerrin Hanım aradı.'], [{ name: 'Zerrin', as: [], sort: 'kisi' }]), []); assert.equal(yours('çalıştığım ofis'), 'çalıştığın ofis'); assert.equal(yours('patronun, Zerrin Hanım', 'Zerrin'), 'patronun'); assert.equal(yours('annen, ilkokul öğretmeni', 'Sevgi'), 'annen, ilkokul öğretmeni');
});
test('a teacher called by a first name is not taken for a friend of that name', async () => { const r = await readThings('Ece hoca geldi.', ['Ece Tan (liseden arkadaşın)'], [], [], async () => 'Ece Hoca | kisi | dans hocan |'); assert.equal(r[0].name, 'Ece Hoca'); });
test('one meeting said twice is one: a time and then its day, and the same thing once more on the page that settled it', () => {
  const plan = (sort: string, title: string, quote: string, x: object = {}) => ({ sort, title, quote, who: [], state: 'olacak', ...x }), wrote = (id: string, t: number, text: string, plans: object[], news: object[] = []) => page(id, text, { at: new Date(t).toISOString(), plans, news } as never), list = (...items: Item[]) => fill({ ...empty('Lale'), items }).items.filter((n) => n.filled).map((n) => [n.title, n.loose ?? '', n.day ? new Date(n.at).getDate() : 0, n.state]);
  const loose = wrote('a', now, 'Ocak ortasında Nil ile konuşacağız.', [plan('gorusme', 'Kadro konuşması', 'Ocak ortasında Nil ile konuşacağız.', { who: ['Nil'], loose: 'ocak ortasında' })]), said = (d: number, m: number, title: string) => wrote('b', at(12, 29, 18, 2026), 'Nil aradı, günü söyledi.', [plan('gorusme', title, 'Nil aradı, günü söyledi.', { who: ['Nil'], at: at(m, d, 14), clock: true })]);
  assert.deepEqual(list(loose, said(15, 1, 'Tam zamanlı iş görüşmesi')), [['Kadro konuşması', '', 15, 'olacak']]); assert.equal(list(loose, said(15, 2, 'Tam zamanlı iş görüşmesi')).length, 2, 'another month'); assert.equal(list(loose, said(15, 1, 'Nil’in doğum günü yemeği')).length, 2, 'a dinner is no talk about work');
  const due = wrote('a', now, 'Babamın kontrolü yedi ocakta.', [plan('takvim', 'Babanın kontrolü', 'Babamın kontrolü yedi ocakta.', { at: at(1, 7) })]), id = fill({ ...empty('Lale'), items: [due] }).items[0].id;
  assert.deepEqual(list(due, wrote('b', at(1, 7, 18), 'Babamın kontrolü iyi geçti.', [plan('takvim', 'Babanın kontrolü', 'Babamın kontrolü iyi geçti.', { state: 'oldu' })], [{ of: [id], about: 'Babanın kontrolü', state: 'oldu', quote: 'Babamın kontrolü iyi geçti.' }])), [['Babanın kontrolü', '', 7, 'oldu']]);
});
test('the new year just gone is not the one to come, and a word given has the time said beside it', () => {
  const day = (t: number) => new Date(t).toDateString(); assert.equal(day(when('yılbaşı', at(1, 1), true)!.at), day(at(12, 31, 12, 2026))); assert.equal(day(when('yılbaşında', at(1, 1))!.at), day(at(12, 31)));
  const due = (t: string) => Math.round((promises(t, now)[0].due - now) / 864e5); assert.equal(due('Yük testini yapmam lazım, laboratuvar şubatın ilk haftası boşmuş.'), 42); assert.equal(due('Yük testini yapmam lazım.'), 14); assert.equal(due('Yük testini yapmam lazım, haziranda mezun oluyorum.'), 14, 'half a year away is not its day'); assert.equal(due('Yarın yük testini yapmam lazım, şubatta tatil var.'), 1);
});
test('a question nobody answered goes by itself, and not while they were away', () => {
  const p = raised(desk([]), [ask('Kiranı kim ödüyor?', 'g')], [], now), wrote = (...days: number[]) => ({ ...p, items: [...p.items, ...days.map((d) => page('gun' + d, 'Bugün işe gittim.', { at: new Date(now + d * 864e5).toISOString() }))] }), later = now + 13 * 864e5;
  assert.equal(standing(wrote(1, 4, 9), later).length, 0); assert.equal(standing(wrote(9), later).length, 1); assert.equal(standing(wrote(1, 4, 9), now + 10 * 864e5).length, 1);
});
test('nobody is sent for a walk with somebody they met once, nor told what does everybody good', () => {
  const a = (who: string | undefined, why: string) => ({ who, why }) as never; assert.equal(theirs(a('Sofia', 'Bir süredir kimseyle görüştüğünü yazmadın.'), ['Umut']), undefined); assert.ok(theirs(a('Umut', 'Onunla günlerin daha iyi geçti.'), ['Umut'])); assert.equal(theirs(a(undefined, 'Çoğu insana iyi gelir.'), []), undefined);
});
test('where somebody is from is a place, and nobody by itself', async () => {
  const r = await readThings('Ev arkadaşım Baran Ankaralı, Adama yarın gideceğim.', [], [], [], async () => 'Baran | kisi | ev arkadaşın |\nAnkaralı | kisi | arkadaşın |\nAdama | kisi | borcun olan |\nAnkaralı | yer | Baran’ın şehri |'); assert.deepEqual(r.map((t) => [t.name, t.sort]), [['Baran', 'kisi'], ['Ankara', 'yer']]);
  assert.equal(yours('gittiği yüksek lisans programı'), 'gittiğin yüksek lisans programı'); assert.equal(yours('ablanın gittiği okul'), 'ablanın gittiği okul');
});
test('what the reader notes for itself is no part of a name, and a month is no place', async () => {
  const say = async () => 'Not: İzmir kelimesi [2] ve [3]’te geçiyor, ancak yer adı | yer | doğduğun şehir | İzmir\nSofia: [1]’de geçen Portekizli bir kız. Yeni kayıt: Sofia | kisi | [1]’de geçen arkadaşın | Sofia\nEylül | yer | ayın adı |\nMilano | yer | değişim için gittiği şehir; yer kaydı olarak | Milano\nHalep | yer | yok | Halep\nAlmanca kursu: [2]’de geçen bir kurs | topluluk | kaydolmayı düşündüğü kurs | Almanca kursu';
  const r = await readThings('Dün Sofia ile tanıştım, Halep’i sordum.\nEylül ayında İzmir’den Milano’ya gittim. Almanca kursu buldum.', [], [], [], say); assert.deepEqual(r.map((t) => [t.name, t.sort, t.who]), [['Sofia', 'kisi', 'arkadaşın'], ['Milano', 'yer', 'değişim için gittiğin şehir'], ['Almanca kursu', 'topluluk', 'kaydolmayı düşündüğün kurs']]);
  assert.deepEqual((await readThings('Radyoda Rıfat Kaptan vardı, Cemal da aradı.', [], [], [], async () => 'Rıfat Kaptan | kisi | [1] cümlesinde gerçek olmayan bir anlatının içinde geçen kişi |\nCemal | kisi | [1] cümlesinde geçen kişi |')).map((t) => [t.name, t.who]), [['Cemal', undefined]]);
  assert.equal(yours('anlatanın yaşadığı şehir, Yıldız Teknik’in bulunduğu yer', 'İstanbul'), 'yaşadığın şehir, Yıldız Teknik’in bulunduğu yer'); assert.equal(yours('ablasının eşi', 'Onur'), 'ablanın eşi'); assert.equal(yours('Baran’ın yaşadığı şehir', 'Berlin'), 'Baran’ın yaşadığı şehir'); assert.equal(yours('öğrenmeye başlamak istediği dil', 'Almanca'), 'öğrenmeye başlamak istediğin dil');
});
test('the number beside a shelf is what its page says', () => {
  const row = (id: string, kind: string, x: object) => ({ id, kind, title: id, text: '', src: 'El ile', at: new Date(now).toISOString(), links: [], filled: true, derived: true, ...x }) as never, p = { ...empty('Lale'), items: [row('a', 'meetings', { day: true, state: 'olacak', at: new Date(now + 864e5).toISOString() }), row('b', 'meetings', { day: true, state: 'oldu', at: new Date(now - 864e5).toISOString() }), row('c', 'events', { loose: 'ağustosta', state: 'olacak' }), row('d', 'goals', { state: 'olacak' }), row('e', 'goals', { state: 'oldu', over: now })] };
  const n = (k: string) => { const { next, loose } = coming(p, k as never, now); return next.length + loose.length; }; assert.deepEqual(['events', 'meetings', 'goals', 'ideas'].map(n), [2, 1, 1, 0]);
});

test('"tomorrow at ten I see my teacher, I have to show her the drawings" is for tomorrow, not for a fortnight', () => {
  const at = +new Date(2026, 11, 28, 20), [p] = promises('Yarın saat onda hocayla görüşmem var, ona çizimleri göstermem lazım.', at);
  assert.equal(Math.round((p.due - at) / 864e5), 1);
  const [q] = promises('Cuma günü jüri var, onu bu akşam bitirmem lazım.', at);
  assert.equal(Math.round((q.due - at) / 864e5), 0);
});

test('nothing is put off by a sentence that says nothing of the kind', async () => {
  const open = ['gorusme | Selin Aras ile online görüşme | ocakta | Selin Aras'], answer = (row: string) => async () => row;
  const day = 'Annemle konuştum, babamın kontrolü ocağın yedisindeymiş, biraz gergin sesi. Akşam evde kaldım.';
  assert.deepEqual(await readNews(day, '30 Aralık Çarşamba', open, answer('K1 | ertelendi | 1 | - | -')), []);
  assert.equal((await readNews('Selin Hanım bugün konuşamayacakmış, görüşme kaldı.', '30 Aralık Çarşamba', open, answer('K1 | ertelendi | 1 | - | -')))[0]?.state, 'ertelendi');
  assert.equal((await readNews('Selin Hanım aradı, perşembeye aldık.', '30 Aralık Çarşamba', open, answer('K1 | ertelendi | 1 | perşembeye | -')))[0]?.when, 'perşembeye');
});

test('a son with the surname of whoever tells it stays himself, beside another of his name', async () => {
  const told = ['Kerem Soylu (oğlun)', 'Kerem Aksu (iş yerindeki şefin)'], say = async () => 'Kerem Soylu | kisi | oğlun |';
  assert.deepEqual((await readThings('Oğlum Kerem askerden geldi.', told, [], [], say, 'Derin Soylu')).map((t) => t.name), ['Kerem Soylu']);
  assert.deepEqual((await readThings('Oğlum Kerem askerden geldi.', [], [], [], say, 'Derin Soylu')).map((t) => t.name), ['Kerem'], 'and nobody is given a surname that was never said');
});
