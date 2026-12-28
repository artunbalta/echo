/**
 * What somebody has in hand for weeks stands under Projects whether it has a name or not, and a journey told on two days is one (C177).
 *
 * Run:  node --import tsx --test tests/yolculuk.test.mts
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { dated, fill, standing, waiting, type Found, type Plan } from '../src/app/(village)/dashboard/agenda';
import { alongside, legOf } from '../src/app/(village)/dashboard/leg';
import { known, vocabulary } from '../src/app/(village)/dashboard/card';
import { met } from '../src/app/(village)/dashboard/journal';
import { empty, shelfOf, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { when } from '../src/app/(village)/dashboard/when';

const require_ = createRequire(import.meta.url), SERVER_ONLY = require_.resolve('server-only');
require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
const { readWorks, readPlans } = await import('../src/app/api/dashboard/plans');

const at = (m: number, d: number, h = 12) => +new Date(2027, m - 1, d, h), day = (n: Item) => { const d = new Date(n.at); return d.getDate() + '.' + (d.getMonth() + 1); };
const plan = (sort: string, title: string, quote: string, x: object = {}): Plan => ({ sort, title, quote, who: [], state: 'olacak', ...x }) as Plan;
const page = (id: string, t: number, ...plans: Plan[]): Item => ({ id, kind: 'journal', title: id, text: [...new Set(plans.map((x) => x.quote))].join(' '), src: 'El ile', at: new Date(t).toISOString(), links: [], analysis: 'done', plans }) as Item;
const desk = (...items: Item[]): Profile => fill({ ...empty('Lale'), items }), days = (p: Profile) => p.items.filter((n) => n.kind === 'events' || n.kind === 'meetings').map((n) => n.title + ' ' + (n.day ? day(n) : '-')).sort(), works = (p: Profile) => standing(p, 'projects', at(3, 1));
const GO = plan('takvim', "İzmir'e uçuş", "Yarın İzmir'e uçuyorum, on birinde dönüyorum.", { at: at(1, 2, 7), clock: true }), BACK = plan('takvim', "İzmir'den dönüş", GO.quote, { at: at(1, 11) });

test('a way back said again in other words is the same one, on the day that was said last', () => {
  const p = desk(page('a', at(1, 1), GO, BACK), page('b', at(1, 7), plan('takvim', 'Dönüş yolculuğu', 'Yarın öğlen dönüş.', { at: at(1, 8) }))); assert.deepEqual(days(p), ["İzmir'den dönüş 8.1", "İzmir'e uçuş 2.1"]);
  assert.equal(p.items.find((n) => n.title === "İzmir'den dönüş")!.text, 'Yarın öğlen dönüş.', 'the sentence shown is the one that says the day'); assert.deepEqual(days(fill(p)), days(p), 'made anew it is the same');
  assert.deepEqual(days(desk(page('a', at(1, 1), GO, BACK), page('b', at(1, 7), plan('takvim', 'Dönüş', 'Dönüşü uzattık.')))), ["İzmir'den dönüş 11.1", "İzmir'e uçuş 2.1"], 'with no day in it nothing moves');
  assert.deepEqual(days(desk(page('a', at(1, 1), GO), page('b', at(1, 1, 22), plan('takvim', 'Uçak', 'Yarın yedide uçağım var.', { at: at(1, 2, 7), clock: true })))), ["İzmir'e uçuş 2.1"], 'and one setting out on one day is one');
});
test('another journey is another one', () => {
  const out = plan('takvim', "Berlin'e uçuş", 'Yirmisinde uçuyorum, yirmi dördünde dönüyorum.', { at: at(1, 20) }), home = plan('takvim', 'Dönüş', out.quote, { at: at(1, 24) });
  assert.deepEqual(days(desk(page('a', at(1, 1), GO, BACK), page('b', at(1, 7), out, home))), ["Berlin'e uçuş 20.1", 'Dönüş 24.1', "İzmir'den dönüş 11.1", "İzmir'e uçuş 2.1"].sort());
  assert.deepEqual(days(desk(page('a', at(1, 1), BACK), page('b', at(1, 7), plan('takvim', "Konya'dan dönüş", 'x y z.', { at: at(1, 14) })))), ["Konya'dan dönüş 14.1", "İzmir'den dönüş 11.1"].sort(), 'from another town');
  const gone = desk(page('a', at(1, 1), GO, BACK), page('b', at(1, 14), plan('takvim', 'Dönüş', 'Cuma dönüyorum.', { at: at(1, 16) }))); assert.equal(days(gone).length, 3, 'the first one is over');
  const one = 'Yarın sabah Ankara’ya gidip akşam dönüyorum.', p = desk(page('a', at(1, 4), plan('takvim', "Ankara'ya gidiş", one, { at: at(1, 5) }), plan('takvim', "Ankara'dan dönüş", one, { at: at(1, 5) }))); assert.equal(days(p).length, 2, 'going and coming back on one day are two');
  assert.equal(days(desk(page('a', at(1, 4), plan('gorusme', 'Annenlere ziyaret', 'q w e.', { at: at(1, 9), who: ['Annem'] }), plan('takvim', 'Annenlerden dönüş', 'q w e.', { at: at(1, 13) })))).length, 2, 'nor is a visit the way back from it');
});
test('what is a way and what only sounds like one', () => {
  for (const t of ['Müşteriye fiyat dönüşü', 'İşe dönüş', 'Pieter hocaya geri dönüş', 'Uçak bileti almak', "Annemin İzmir'den dönüşü", "Babanın Ankara'ya gidişi", 'İzmir gidiş dönüş', 'Tren maketi', 'Kargo dönüşü', 'Dişçi randevusu']) assert.equal(legOf(t), undefined, t);
  assert.deepEqual(legOf("Ankara'ya imza gidişi"), { back: false, to: 'Ankara' }); assert.deepEqual(legOf("Umut'la Berlin'e yolculuk", ['Umut']), { back: false, to: 'Berlin' }); assert.equal(legOf('Otobüs yolculuğu', [], [], 'Yarın yedide otobüsüm var, dönüyorum.')!.back, true); assert.equal(legOf('Uçuş', [], [], 'Yarın yedide uçuyorum.')!.back, false);
  assert.ok(alongside(legOf("Türkiye'den dönüş")!, legOf("İzmir'den dönüş")!)); assert.ok(!alongside(legOf("İzmir'den dönüş")!, legOf("İzmir'e dönüş")!));
});
test('the day of the way back is counted from the day of going', () => {
  const q = 'Cumartesi annemlere gidiyoruz, çarşamba dönüyoruz.', f = (first: string, then: string, a: object = {}): Found => ({ plans: [{ sort: 'takvim', title: "Bursa'ya gidiş", quote: q, when: first, who: [], state: 'olacak', ...a }, { sort: 'takvim', title: "Bursa'dan dönüş", quote: q, when: then, who: [], state: 'olacak' }], news: [] }), on = (x: Found) => dated(x, at(4, 5), []).plans.map((p) => new Date(p.at!).getDate());
  assert.deepEqual(on(f('Cumartesi', 'çarşamba')), [10, 14]); assert.deepEqual(on(f('Cumartesi', 'çarşamba', { sort: 'gorusme', title: 'Annenlere ziyaret', who: ['Annem'] })), [10, 14]); assert.deepEqual(on(f('Yarın sabah', 'akşam')), [6, 6]);
  const n = (s: string) => new Date(when(s, at(1, 4))!.at).getDate(); assert.equal(n('sekizinde dönüyorum'), 8); assert.equal(n('ikisinde'), 2); assert.equal(when('ikisinde de yağmur yağdı', at(1, 4)), undefined, 'in both of them'); assert.ok(when('sekizde', at(1, 4))!.clock, 'at eight');
});
test('a meeting is not over before its day has come', () => {
  const a = page('a', at(1, 1), plan('gorusme', 'Selin ile iş görüşmesi', 'Selin’le ayın on beşinde ikide görüşeceğiz.', { at: at(1, 15, 14), clock: true, who: ['Selin'] }), plan('takvim', 'Rapor teslimi', 'Raporu on beşinde vereceğim.', { at: at(1, 15) })), b = page('b', at(1, 2)), open = waiting(desk(a, b), b), of = (x: string) => open.findIndex((o) => o.about === x);
  const said = (state: 'oldu' | 'olmadi' | 'ertelendi', x: string, w = '', day = at(1, 2)) => dated({ plans: [], news: [{ of: of(x), state, quote: 'Selin’e yazdım, tamam dedi.', when: w }] }, day, open).news.map((n) => n.state);
  assert.deepEqual(said('oldu', 'Selin ile iş görüşmesi'), []); assert.deepEqual(said('oldu', 'Selin ile iş görüşmesi', '', at(1, 15, 20)), ['oldu']); assert.deepEqual(said('olmadi', 'Selin ile iş görüşmesi'), ['olmadi']); assert.deepEqual(said('ertelendi', 'Selin ile iş görüşmesi', 'yarın'), ['ertelendi']); assert.deepEqual(said('oldu', 'Rapor teslimi'), ['oldu'], 'what is done alone can be done early');
  const p = desk(a, page('b', at(1, 2), plan('gorusme', 'Selin ile görüşme', 'Bugün Selin’le konuştuk.', { at: at(1, 2), who: ['Selin'], state: 'oldu' }))), m = p.items.filter((n) => n.kind === 'meetings'); assert.deepEqual(m.map((n) => n.state + ' ' + new Date(n.at).getDate()).sort(), ['olacak 15', 'oldu 2'], 'they spoke today, and they meet on the fifteenth');
  const met = desk(a, { ...b, text: 'Selin’le bugün görüştük, iyi geçti.', news: [{ of: open[of('Selin ile iş görüşmesi')].ids, about: 'Selin ile iş görüşmesi', state: 'oldu', quote: 'Selin’le bugün görüştük, iyi geçti.' }] }).items.filter((n) => n.kind === 'meetings'); assert.deepEqual(met.map((n) => n.state + ' ' + new Date(n.at).getDate()), ['oldu 2'], 'they met before the day that was set');
});
test('a thesis without a name stands under Projects, once, until it is done', () => {
  const tez = plan('proje', 'Hanlar tezi', 'Tezim eski hanlar üzerine.'), more = plan('proje', 'Yüksek lisans tezi', 'Tezin üçüncü bölümünü yazdım.'), p = desk(page('a', at(1, 1), tez, plan('hedef', 'Tezi bitirmek', 'Haziranda bitirmek istiyorum.')), page('b', at(1, 9), more, plan('proje', 'Kira takip uygulaması', 'Uygulamanın girişini bitirdim.')));
  assert.deepEqual(works(p).next.map((n) => n.title).sort(), ['Hanlar tezi', 'Kira takip uygulaması']); assert.equal(standing(p, 'goals', at(3, 1)).next.length, 1); const n = p.items.find((x) => x.title === 'Hanlar tezi')!; assert.equal(shelfOf({ ...n, text: 'Çalıştığım ofiste tezimi yazıyorum.' }), 'projects');
  const open = waiting(p, page('c', at(2, 1))).find((o) => o.about === 'Hanlar tezi')!; assert.match(open.line, /^proje \| Hanlar tezi/);
  const done = desk(page('a', at(1, 1), tez), { ...page('c', at(2, 1)), text: 'Tezi teslim ettim.', news: [{ of: open.ids, about: 'Hanlar tezi', state: 'oldu', quote: 'Tezi teslim ettim.' }] }); assert.equal(works(done).next.length, 0); assert.equal(works(done).mine.length, 1);
  assert.equal(works(desk(page('a', at(1, 1), plan('proje', 'Albüm', 'Albüm bitti.', { state: 'oldu' })))).next.length, 0, 'told of only when it was over');
});
test('what has a name of its own is not written twice, and a firm is no project', () => {
  const thing = (id: string, title: string, text: string): Item => ({ id, title, kind: 'projects', text, links: [], src: 'Ses', at: new Date(at(1, 1)).toISOString(), derived: true }), p = desk(page('a', at(1, 1), plan('proje', 'Pırıl uygulaması', 'Pırıl’ın girişini bitirdim.'), plan('proje', 'Kuzey okul binası', 'Kuzey bana okul binasını verdi.')), thing('x', 'Pırıl', 'geliştirdiğin uygulama'), thing('y', 'Kuzey', 'çalıştığın ofis'));
  assert.deepEqual(works(p).mine.map((n) => n.title).sort(), ['Kuzey okul binası', 'Pırıl']);
  // It is written by the desk, so it is no name to be listened for, nor a thing for the reader to meet, nor one on the card.
  assert.ok(!vocabulary(p).includes('Kuzey okul binası')); assert.ok(!met(p, page('z', at(2, 1))).includes('Kuzey okul binası')); assert.ok(!known(p, ['projects']).some((k) => k.item.title === 'Kuzey okul binası'));
});
test('what the reader says is held against the page', async () => {
  const ask = (said: string) => async () => said, text = 'Belgesel için arşive gittim. Akşam yağmur yağdı.', one = async (said: string, works: string[] = [], t = text) => (await readWorks(t, works, ask(said))).map((p) => p.title + (p.state === 'oldu' ? ' bitti' : ''));
  assert.deepEqual(await one('1 | Balıkçılar belgeseli | sürüyor'), ['Belgesel'], 'the subject was the shown one’s'); assert.deepEqual(await one('1 | Balıkçılar belgeseli | sürüyor', ['Balıkçılar belgeseli']), ['Balıkçılar belgeseli'], 'theirs is theirs');
  assert.deepEqual(await one('2 | Roman taslağı | sürüyor'), []); assert.deepEqual(await one('9 | Belgesel | sürüyor'), []); assert.deepEqual(await one('yok'), []); assert.deepEqual(await one('1 | Hanlar tezi | bitti', ['Hanlar tezi'], 'Dün teslim ettim, bitti.'), ['Hanlar tezi bitti']);
  const two = "Beşinde Trabzon'dan dönüyorum, yirmi ikisinde yine dönüyorum."; assert.equal((await readPlans(two, [], ask("1 | takvim | Trabzon'dan dönüş | Beşinde | - | olacak\n1 | takvim | Trabzon'dan dönüş | yirmi ikisinde | - | olacak"))).length, 2);
});
