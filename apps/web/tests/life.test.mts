import assert from 'node:assert/strict';
import test from 'node:test';
import { Memory, acc, gen, same, wit, type Reading } from '../src/app/(village)/dashboard/life.ts';
import { toIntro, toReading } from '../src/app/(village)/dashboard/reading.ts';

const quiet: Reading = { mood: 3, acts: [], todo: [], done: [], news: [], topics: [] };
const start = () => new Memory({ city: 'İstanbul', people: [{ name: 'Nil', role: 'sevgili' }, { name: 'Umut', role: 'arkadas' }, { name: 'Annem', role: 'anne', city: 'İzmir' }], places: [{ name: 'Kadıköy Havuzu', kind: 'havuz' }, { name: 'Pusula', kind: 'is' }], acts: ['yuzme'] });
/** Every suggestion over a stretch of quiet visits. */
const said = (m: Memory, from: number, n = 40) => Array.from({ length: n }, (_, i) => { m.read(from + i * 3, quiet); return m.advise(from + i * 3); }).filter((a) => !!a);

test('what does somebody good is learned from their own days', () => {
  const m = start(), before = m.sense('is/kitap').mean;
  for (let d = 0; d < 90; d += 3) m.read(d, { ...quiet, mood: d % 2 ? 5 : 2, acts: d % 2 ? [{ a: 'kitap', who: [] }] : [{ a: 'oyun', who: [] }] });
  assert.ok(m.sense('is/kitap').mean > before + 0.2);
  assert.ok(m.sense('is/oyun').mean < 0);
});
test('somebody who left and a place that shut are never suggested again', () => {
  const m = start();
  m.read(3, { ...quiet, news: [{ kim: 'Nil', ne: 'ayrildik' }, { kim: 'ben', ne: 'kapandi', yer: 'Kadıköy Havuzu' }] });
  const all = said(m, 6);
  assert.ok(all.length > 20);
  assert.ok(all.every((a) => a.who !== 'Nil' && a.act !== 'yuzme'));
});
test('a friend in another city is rung, not met', () => {
  const m = start();
  m.read(3, { ...quiet, news: [{ kim: 'Umut', ne: 'tasindi', yer: 'Ankara' }] });
  assert.equal(m.who('Umut')!.state, 'uzakta');
  for (const a of said(m, 6)) if (a.who === 'Umut' || a.who === 'Annem') assert.equal(a.act, 'telefon');
});
test('a move closes the old places and leaves the old friends behind', () => {
  const m = start();
  m.read(3, { ...quiet, news: [{ kim: 'ben', ne: 'tasindim', yer: 'İzmir' }] });
  assert.equal(m.city, 'İzmir');
  assert.equal(m.who('Umut')!.state, 'uzakta');
  assert.equal(m.who('Annem')!.state, 'var');
  assert.ok([...m.places.values()].every((s) => s.shut));
});
test('an errand is asked about at most three times, and not once it is done', () => {
  const ask = (done: boolean) => { const m = start(); m.read(0, { ...quiet, todo: [{ text: 'dişçiye gitmek' }] }); if (done) m.read(3, { ...quiet, done: ['dişçiye gitmek'] }); let n = 0; for (let d = 6; d < 100; d += 3) { m.read(d, quiet); if (m.remind(d)) n++; } return n; };
  assert.equal(ask(true), 0);
  assert.ok(ask(false) >= 1 && ask(false) <= 3);
});
test('Turkish endings and two ways of saying one errand', () => {
  assert.deepEqual([wit('Umut'), wit('Esra'), acc('Annem'), gen('Defne')], ['Umut’la', 'Esra’yla', 'anneni', 'Defne’nin']);
  assert.ok(same('faturayı yatırmak', 'elektrik faturasını yatırmak'));
  assert.ok(!same('dişçiye gitmek', 'faturayı ödemek'));
});
test('a reading keeps only what the entry says', () => {
  const r = toReading({ ruh: 9, yapilan: [{ is: 'yuruyus', kim: ['Umut', 'Zeynep'], yer: 'Maçka Parkı', his: 'iyi' }, { is: 'ucmak', kim: [], yer: '', his: 'yok' }, { is: 'yuzme', kim: [], yer: 'havuz', his: 'yok' }], haber: [{ ne: 'tasindi', kim: 'Zeynep', yer: 'Bursa' }] }, 'Umut’la Maçka Parkı’nda yürüdük, sonra havuz.');
  assert.equal(r.mood, 5);
  assert.deepEqual(r.acts, [{ a: 'yuruyus', who: ['Umut'], place: 'Maçka Parkı', felt: 1 }, { a: 'yuzme', who: [], place: undefined, felt: 0 }]);
  assert.deepEqual(r.news, []);
});
test('somebody is not read as their own friend, and a gym is not where they work', () => {
  const i = toIntro({ sehir: 'İstanbul', kisiler: [{ ad: 'Kerem', kim: 'kardes', sehir: '' }, { ad: 'Defne', kim: 'kardes', sehir: '' }], yerler: [{ ad: 'Moda Spor salonu', ne: 'is' }, { ad: 'iş yeri', ne: 'is' }], sevdikleri: ['yuzme'] }, 'Kerem');
  assert.deepEqual(i.people.map((p) => p.name), ['Defne']);
  assert.deepEqual(i.places, [{ name: 'Moda Spor salonu', kind: 'salon' }]);
});
test('a new cat without a name is not a cat called me', () => {
  const m = start();
  m.read(3, { ...quiet, news: [{ kim: 'ben', ne: 'sahiplendim' }] });
  assert.equal(m.who('ben'), undefined);
  m.read(6, { ...quiet, news: [{ kim: 'Zeytin', ne: 'sahiplendim' }] });
  assert.equal(m.who('Zeytin')!.role, 'kedi');
});

/** Somebody with a habit: Umut every other entry, swimming every entry, for four months. */
const habit = () => { const m = start(); for (let d = 0; d < 120; d += 3) m.read(d, { ...quiet, acts: [{ a: 'yuzme', who: [] }, ...(d % 2 ? [{ a: 'bulusma' as const, who: ['Umut'] }] : [])] }); return m; };
const asked = (m: Memory, from: number, to: number, r: Partial<Reading> = {}) => { for (let d = from; d < to; d += 3) { m.read(d, { ...quiet, ...r }); const q = m.ask(d); if (q) return { ...q, on: d }; } return null; };

test('what they will do next is learned from what they do', () => {
  const p = (m: Memory, k: string) => m.expect(3).find((x) => x.key === k)!.p, m = habit();
  assert.ok(p(m, 'is/yuzme') > 2 * p(start(), 'is/yuzme'));
  assert.ok(p(m, 'kisi/umut') > p(m, 'is/kitap'));
});
test('a friend who goes quiet against their own habit is asked about, and not suggested meanwhile', () => {
  const m = habit(), q = asked(m, 120, 200, { acts: [{ a: 'yuzme', who: [] }] })!;
  assert.equal(q.about, 'sessiz'); assert.equal(q.who, 'Umut'); assert.match(q.line, /Umut’la bayağıdır görüşmedin/);
  assert.notEqual(m.advise(q.on)?.who, 'Umut');
  m.answered(q.id, q.on, { news: [{ kim: 'Umut', ne: 'kustuk' }] });
  assert.equal(m.who('Umut')!.state, 'gitti');
});
test('a quarrel is asked after once they have had some days, and dropped when they would rather not', () => {
  const m = start(); m.read(3, { ...quiet, news: [{ kim: 'Umut', ne: 'kustuk' }] });
  assert.equal(m.ask(3), null);
  const q = asked(m, 6, 40)!; assert.equal(q.line, 'Umut’la küsmüştünüz. Aranız nasıl?'); assert.ok(q.on >= 12);
  m.answered(q.id, q.on, { refused: true });
  assert.equal(asked(m, q.on + 3, 160), null);
});
test('a move told only in an answer is heard', () => {
  const m = habit(), q = asked(m, 120, 200)!;
  m.answered(q.id, q.on, { news: [{ kim: 'ben', ne: 'tasindim', yer: 'İzmir' }] });
  assert.equal(m.city, 'İzmir');
});
test('a quarrel is never read as making up, nor the other way round', () => {
  const read = (text: string, ...haber: object[]) => toReading({ ruh: 3, haber }, text).news.map((n) => n.ne + ' ' + n.kim + (n.yer ? ' ' + n.yer : ''));
  assert.deepEqual(read('umutla çok fena tartıştık küstük artık hiç görüşmüyoruz', { ne: 'baristik', kim: 'Umut', yer: '' }), ['kustuk Umut']);
  assert.deepEqual(read('Umut’la küstük, konuşmuyoruz.', { ne: 'baristik', kim: 'Umut', yer: '' }), ['kustuk Umut']);
  assert.deepEqual(read('Umut’la küsmüştük, dün barıştık. Levent’le hâlâ görüşmüyoruz.', { ne: 'kustuk', kim: 'Umut', yer: '' }, { ne: 'baristik', kim: 'Levent', yer: '' }), ['baristik Umut', 'kustuk Levent']);
  assert.deepEqual(read('Barış ile kahve içtik, Umut da geldi.', { ne: 'baristik', kim: 'Umut', yer: '' }), []);
});
test('a father who came home from hospital is well, and he is not the writer', () => {
  const r = toReading({ ruh: 4, haber: [{ ne: 'hastalandi', kim: 'Babam', yer: 'hastane' }, { ne: 'iyilestim', kim: 'Babam', yer: '' }] }, 'Babam nihayet iyileşti ve hastaneden çıktı.');
  assert.deepEqual(r.news.map((n) => n.ne + ' ' + n.kim), ['iyilesti Babam']);
});
test('a new flat in a new city is a new city', () => {
  const news = (text: string, yer: string, ...more: object[]) => toReading({ ruh: 3, haber: [{ ne: 'tasindim', kim: 'ben', yer }, ...more] }, text).news.map((n) => n.ne + ' ' + n.yer);
  assert.deepEqual(news('istanbula geldim kurtuluşta yeni bir eve taşındım', 'Kurtuluş'), ['tasindim İstanbul', 'tasindim Kurtuluş']);
  assert.deepEqual(news('Umut Ankara’ya taşındı. Ben de Karşıyaka’da yeni bir eve taşındım.', 'Karşıyaka', { ne: 'tasindi', kim: 'Umut', yer: 'Ankara' }), ['tasindim Karşıyaka', 'tasindi Ankara']);
});
test('nobody is asked whether they still speak to the person they married', () => {
  const m = start(); m.asks = true;
  m.read(3, { ...quiet, news: [{ kim: 'Nil', ne: 'tasindi', yer: 'Ankara' }] }); m.read(9, { ...quiet, news: [{ kim: 'Nil', ne: 'evlendik' }] });
  for (let d = 12; d < 90; d += 3) { m.read(d, { ...quiet, acts: [{ a: 'yuruyus', who: ['Nil'] }] }); assert.notEqual(m.ask(d)?.about, 'tasindi'); }
});
