/**
 * What was heard wrong is put right, and what belongs together is tied (C178).
 *
 * The map is held against everything that was told. What the reader is sure of is done; what it is not sure of is a question with its answers
 * beside it, and nothing moves until one is pressed. What they named themselves is never touched, and what they said are two stays two.
 *
 * Run:  node --import tsx --test tests/dogru.test.mts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { fill } from '../src/app/(village)/dashboard/agenda';
import { joined } from '../src/app/(village)/dashboard/joined';
import { empty, me, respelled, shelfOf, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { crooked, doubted, MANY, meantBy, righted, settled, sheet, straighten, undone, unlooked, type Found } from '../src/app/(village)/dashboard/straight';
import { heldTo, readStraight } from '../src/app/api/dashboard/straight';

const at = (d: number) => new Date(2027, 0, d, 12).toISOString(), now = +new Date(2027, 0, 20, 12), HOUR = 3_600_000;
const page = (id: string, d: number, text: string, x: Partial<Item> = {}): Item => ({ id, kind: 'journal', title: id, text, src: 'Ses', at: at(d), links: [], analysis: 'done', ...x }) as Item, it = (id: string, title: string, kind: Item['kind'], text = '', x: Partial<Item> = {}): Item => ({ id, title, kind, text, src: 'Ses', at: at(1), links: [], derived: true, aka: [title], ...x }) as Item;
/** Ezgi, Bursa'dan; Melisa diye bir arkadaşı var, ertesi gün Melis diye duyuldu. Boğaz diye geçen okuludur. */
const desk = (x: Partial<Profile> = {}, ...more: Item[]): Profile => ({ ...empty('Ezgi'), items: [
  page('s', 1, 'Ben Ezgi. Bursa’da büyüdüm. Uludağ Üniversitesi’nde kimya okuyorum. Arkadaşım Melisa Anadolu Üniversitesi’nde.', { story: true, links: ['melisa', 'uludag', 'anadolu', 'kimya'], ties: [{ a: me, b: 'uludag', quote: 'Uludağ Üniversitesi’nde kimya okuyorum.', as: 'okuyor' }, { a: 'melisa', b: 'anadolu', quote: 'Arkadaşım Melisa Anadolu Üniversitesi’nde.', as: 'okuyor' }] }),
  page('g', 9, 'Melis’le buluştum. Tezim boya duyarlı hücreler üzerine, Dirsun Hoca bakıyor. Siioyum artık kulüpte.', { links: ['melis', 'tez', 'hoca'], ties: [{ a: 'melis', b: 'uludag', quote: 'Melis’le buluştum.', thought: true }] }),
  it('melisa', 'Melisa', 'people', 'arkadaşın'), it('melis', 'Melis', 'people', 'buluştuğun kişi'), it('uludag', 'Uludağ Üniversitesi', 'education', 'okulun'), it('anadolu', 'Anadolu Üniversitesi', 'education'), it('kimya', 'Kimya', 'skills', 'bölümün'), it('tez', 'Boya duyarlı hücreler', 'skills', 'tezinin konusu'), it('hoca', 'Dirsun', 'people', 'hocan'), ...more], ...x });
const none: Found = { same: [], names: [], made: [], ties: [], wrong: [], none: [], words: [] }, no = (p: Profile, id: string) => sheet(p)!.ids.indexOf(id) + 1, of = (p: Profile, id: string) => p.items.find((n) => n.id === id), tied = (p: Profile, a: string, b: string) => p.items.flatMap((n) => n.ties ?? []).find((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a)), look = (p: Profile, f: Partial<Found>) => straighten(p, { ...none, ...f }, sheet(p)!, now), line = (p: Profile, q: string) => sheet(p)!.told.at.findIndex((x) => x.quote.includes(q)) + 1;

test('the map goes to the reader with where each thing was said, and only what is new sends it again', () => {
  const p = desk(), s = sheet(p)!; assert.equal(s.rows.length, 7); assert.match(s.rows[no(p, 'melisa') - 1], /^\d+ \| Melisa \| kisi \| arkadaşın \| \[4\]$/); assert.match(s.lines.join('\n'), /Melis \| bağlı \(çıkarım\) \| Uludağ Üniversitesi/); assert.ok(crooked(p, now));
  const q = look(p, {}); assert.ok(!crooked(q, now)); assert.ok(!crooked(fill(q), now)); assert.ok(crooked({ ...q, items: [...q.items, it('yeni', 'Rüya', 'people')] }, now)); assert.ok(!crooked({ ...q, items: q.items.filter((n) => n.id !== 'kimya') }, now));
  // Another page about those it knows is looked at once a day.
  const more = { ...q, items: [...q.items, page('g2', 10, 'Yoruldum.')] }; assert.ok(!crooked(more, now + HOUR)); assert.ok(crooked(more, now + 21 * HOUR)); assert.ok(!crooked(unlooked(more, now), now)); assert.ok(!crooked(empty('Ezgi'), now));
});
test('one friend heard under two names is one friend, and their words say the right name', () => {
  const p = desk(), q = look(p, { same: [{ a: no(p, 'melis'), b: no(p, 'melisa'), name: 'Melisa', sure: true, why: '' }], wrong: [sheet(p)!.bonds.findIndex((b) => b.a === 'melis') + 1] });
  assert.equal(of(q, 'melis'), undefined); assert.match(of(q, 'g')!.text, /^Melisa’yla buluştum\./); assert.ok(of(q, 'g')!.links.includes('melisa')); assert.equal(tied(q, 'melisa', 'uludag'), undefined); assert.ok(tied(q, 'melisa', 'anadolu')); assert.deepEqual(of(q, 'melisa')!.ear, ['Melis']); assert.deepEqual(righted(q).map((d) => [d.from, d.to, d.one]), [['Melis', 'Melisa', true]]); assert.ok(!doubted(q).length);
  // Taken back: they are two, and are never made one again.
  const two = undone(q, righted(q)[0]), names = two.items.filter((n) => n.kind === 'people').map((n) => n.title); assert.ok(names.includes('Melis') && names.includes('Melisa')); assert.equal(righted(two).length, 0); const a = two.items.find((n) => n.title === 'Melis')!.id, b = two.items.find((n) => n.title === 'Melisa')!.id; assert.equal(two.items.length, p.items.length); assert.equal(look(two, { same: [{ a: no(two, a), b: no(two, b), name: 'Melisa', sure: true, why: '' }] }).items.length, two.items.length);
});
test('what it is not sure of is asked, and nothing moves until an answer is pressed', () => {
  const p = desk(), f = { same: [{ a: no(p, 'melis'), b: no(p, 'melisa'), name: 'Melisa', sure: false, why: 'Bir kez geçti.' }], names: [{ no: no(p, 'hoca'), name: 'Dursun', say: 'Dursun', sort: 'kisi' as const, who: '', sure: false, why: '' }] }, q = look(p, f), asks = doubted(q);
  assert.equal(q.items.length, p.items.length); assert.deepEqual(asks.map((a) => a.text), ['Melis ile Melisa aynı kişi mi?', '“Dirsun” adını doğru mu duydum?']); assert.deepEqual(asks[0].pick, [['1', 'Aynı, adı Melisa'], ['2', 'Aynı, adı Melis'], ['-', 'Ayrı kişiler']]);
  const one = settled(q, asks[0].id, '1', now); assert.equal(of(one, 'melis'), undefined); assert.equal(of(one, 'melisa')!.named, true); assert.ok(!crooked(one, now)); const other = settled(q, asks[0].id, '2', now); assert.deepEqual(other.items.filter((n) => n.kind === 'people').map((n) => n.title).sort(), ['Dirsun', 'Melis']); assert.match(of(other, 's')!.text, /Arkadaşım Melis Anadolu/);
  const two = settled(q, asks[0].id, '-', now); assert.equal(doubted(two).length, 1); assert.equal(doubted(look(two, f)).length, 1); assert.deepEqual(sheet(two)!.apart, ['Melis ile Melisa']);
  const name = settled(q, asks[1].id, '1', now); assert.equal(of(name, 'hoca')!.title, 'Dursun'); assert.match(of(name, 'g')!.text, /Dursun Hoca/); const stays = settled(q, asks[1].id, '-', now); assert.equal(of(stays, 'hoca')!.title, 'Dirsun'); assert.ok(!doubted(look(stays, { ...f, same: [] })).length);
  // The same, said.
  assert.equal(meantBy(q, asks[0].id, 'Aynı kişi, Melisa.'), '1'); assert.equal(meantBy(q, asks[0].id, 'Hayır, ayrı insanlar.'), '-'); assert.equal(meantBy(q, asks[1].id, 'Evet, doğru.'), '-'); assert.equal(meantBy(q, asks[1].id, 'Hayır, Tursun.'), 'Tursun'); assert.equal(meantBy(q, asks[1].id, 'şey, bilmem ki o gün nasıldı'), null); assert.equal(of(settled(q, asks[1].id, 'Tursun', now), 'hoca')!.title, 'Tursun');
});
test('two who are told of side by side are asked about, and a name of their own giving stands', () => {
  const p = desk({}, it('selin', 'Selin', 'people'), it('selim', 'Selim', 'people')); p.items = p.items.map((n) => (n.id === 'g' ? { ...n, text: n.text + ' Selin ile Selim de geldi.' } : n)); const f = { same: [{ a: no(p, 'selin'), b: no(p, 'selim'), name: 'Selim', sure: true, why: '' }] };
  assert.equal(look(p, f).items.length, p.items.length); assert.equal(doubted(look(p, f)).length, 1); assert.equal(doubted(look(p, { same: [{ ...f.same[0], sure: false }] })).length, 0);
  const mine = { ...p, items: p.items.map((n) => (n.id === 'hoca' ? { ...n, named: true as const } : n)) }; assert.equal(of(look(mine, { names: [{ no: no(mine, 'hoca'), name: 'Dursun', say: 'Dursun', sort: 'kisi', who: '', sure: true, why: '' }] }), 'hoca')!.title, 'Dirsun'); assert.match(sheet(mine)!.rows.join('\n'), /Dirsun\* \| kisi/);
});
test('the same name in its right letters is only written right', () => {
  const p = desk({}, it('irem', 'Irem Şen', 'people', '', { aka: ['Irem', 'Irem Şen'] })), q = look({ ...p, items: p.items.map((n) => (n.id === 'g' ? { ...n, text: n.text + ' Irem’i gördüm.' } : n)) }, { names: [{ no: no(p, 'irem'), name: 'İrem Şen', say: 'İrem', sort: 'kisi', who: '', sure: true, why: '' }] }); assert.equal(of(q, 'irem')!.title, 'İrem Şen'); assert.match(of(q, 'g')!.text, /İrem’i gördüm/); assert.equal(righted(q).length, 0);
});
test('what belongs together is tied across days, and a school nobody listed is there', () => {
  const p = desk({}, it('bogaz', 'Bursa', 'places', 'büyüdüğün şehir')), q = look(p, { made: [{ key: 'Y1', name: 'Solar Kulübü', say: 'Kulüp', sort: 'topluluk', who: 'kulübün', said: line(p, 'kulüpte') }], ties: [{ a: String(no(p, 'tez')), b: String(no(p, 'uludag')), how: 'yapıldığı okul', said: line(p, 'Tezim') }, { a: String(no(p, 'tez')), b: String(no(p, 'hoca')), how: 'danışmanı', said: line(p, 'Tezim') }, { a: 'ben', b: 'Y1', how: 'yönetiyor', said: line(p, 'kulüpte') }], words: [{ said: line(p, 'kulüpte'), heard: 'Siioyum', right: 'CEO’yum' }] });
  assert.equal(tied(q, 'tez', 'uludag')?.as, 'yapıldığı okul'); assert.equal(tied(q, 'tez', 'hoca')?.thought, undefined); const club = q.items.find((n) => n.title === 'Solar Kulübü')!; assert.equal(club.kind, 'groups'); assert.ok(tied(q, me, club.id)); assert.ok(of(q, 'g')!.links.includes(club.id)); assert.match(of(q, 'g')!.text, /CEO’yum artık kulüpte/);
  assert.equal(look({ ...p, not: ['Solar Kulübü'] }, { made: [{ key: 'Y1', name: 'Solar Kulübü', say: '', sort: 'topluluk', who: '', said: 1 }] }).items.length, p.items.length);
});
test('a name written down on two shelves is put right on both, and in the sentence', () => {
  const p = desk({}, it('h1', 'Halifaks', 'places'), it('h2', 'Halifaks', 'projects', 'çalışılan şirket')); p.items = p.items.map((n) => (n.id === 'g' ? { ...n, text: n.text + ' Halifaks’tayım, Halifaks’a taşındım.' } : n)); const q = look(p, { names: [{ no: no(p, 'h1'), name: 'Halifax', say: 'Halifax', sort: 'yer', who: '', sure: true, why: '' }] });
  assert.match(of(q, 'g')!.text, /Halifax’tayım, Halifax’a taşındım/); assert.deepEqual(q.items.filter((n) => /Halifa/.test(n.title)).map((n) => n.title), ['Halifax', 'Halifax']);
});
test('two firms of nearly one name are two, and a name said short is not another', () => {
  const p = desk({}, it('f1', 'Bottega Ferrandi', 'projects', 'atölyen', { aka: ['Bottega Ferrandi', 'Bottega Ferrando'] })), made = (name: string, sort: 'is' | 'okul') => look(p, { made: [{ key: 'Y1', name, say: name, sort, who: '', said: 1 }] });
  const q = made('Bottega Ferrando', 'is'); assert.deepEqual(q.items.filter((n) => /Bottega/.test(n.title)).map((n) => [n.title, n.aka]), [['Bottega Ferrando', ['Bottega Ferrando']], ['Bottega Ferrandi', ['Bottega Ferrandi']]]); p.items = p.items.map((n) => (n.id === 'uludag' ? { ...n, aka: [...n.aka!, 'Uludağ', 'UÜ'] } : n)); assert.equal(made('Uludağ', 'okul').items.length, p.items.length); assert.equal(made('UÜ', 'okul').items.length, p.items.length);
});
test('a scrap of a sentence taken for somebody is taken off the map, and comes back when they say so', () => {
  const p = desk({}, it('habir', 'Habir', 'people', 'gelen kişi')); p.items = p.items.map((n) => (n.id === 'g' ? { ...n, text: n.text + ' Habir de Melisa geldi.', links: [...n.links, 'habir'], ties: [...n.ties!, { a: 'habir', b: 'melisa', quote: 'Habir de Melisa geldi.', as: 'arkadaş' }] } : n)); const f = { none: [{ no: no(p, 'habir'), sure: true, why: '' }], words: [{ said: line(p, 'Habir'), heard: 'Habir de', right: 'Ha bir de' }] };
  const q = look(p, f); assert.equal(of(q, 'habir'), undefined); assert.match(of(q, 'g')!.text, /Ha bir de Melisa geldi/); assert.ok(!of(q, 'g')!.links.includes('habir')); assert.equal(righted(q)[0].from, 'Habir'); const r = undone(q, righted(q)[0]); assert.equal(of(r, 'habir')!.named, true); assert.equal(tied(r, 'habir', 'melisa')?.as, 'arkadaş'); assert.ok(of(r, 'g')!.links.includes('habir')); assert.equal(righted(r).length, 0); assert.ok(look(r, { none: [{ no: no(r, 'habir'), sure: true, why: '' }] }).items.some((n) => n.id === 'habir'));
  // The city that also stood among the firms: the city stays, and nothing is said of it.
  const c = desk({}, it('bursa', 'Bursa', 'places', 'büyüdüğün şehir'), it('bursa2', 'Bursa', 'projects', 'çalıştığın şirket')), d = look(c, { none: [{ no: no(c, 'bursa2'), sure: true, why: '' }] }); assert.equal(of(d, 'bursa2'), undefined); assert.ok(of(d, 'bursa')); assert.equal(righted(d).length, 0);
  const ask = look(p, { none: [{ ...f.none[0], sure: false }] }), a = doubted(ask)[0]; assert.equal(a.text, '“Habir” diye biri var mı?'); assert.equal(meantBy(ask, a.id, 'Yok öyle biri.'), '1'); assert.equal(of(settled(ask, a.id, '1', now), 'habir'), undefined); assert.deepEqual(settled(ask, a.id, '1', now).not, ['Habir']); assert.equal(of(settled(ask, a.id, '-', now), 'habir')!.named, true);
});
test('a word heard wrong is right in its own sentence only, and on the calendar with it', () => {
  const p0 = desk(), p = fill({ ...p0, items: p0.items.map((n) => (n.id === 'g' ? { ...n, text: 'Sizin hep ne zaman geliyor dedi. Serhat’la salı toplantı var. İsimler hep karışıyor.', plans: [{ sort: 'gorusme', title: 'Serhat’la toplantı', quote: 'Serhat’la salı toplantı var.', who: ['Serhat'], state: 'olacak', at: +new Date(2027, 0, 26) }] } : n)) as Item[] });
  const q = fill(look(p, { words: [{ said: line(p, 'Sizin'), heard: 'hep', right: 'app' }, { said: line(p, 'Serhat'), heard: 'Serhat', right: 'Serhan' }] })); assert.equal(of(q, 'g')!.text, 'Sizin app ne zaman geliyor dedi. Serhan’la salı toplantı var. İsimler hep karışıyor.'); const m = q.items.filter((n) => n.kind === 'meetings'); assert.deepEqual(m.map((n) => [n.title, n.who, n.id]), [['Serhan’la toplantı', ['Serhan'], p.items.find((n) => n.kind === 'meetings')!.id]]); assert.equal(q.fixes, undefined);
  // While it is being asked, the sentence stays as it was heard.
  assert.match(of(look(desk(), { names: [{ no: no(desk(), 'hoca'), name: 'Dursun', say: 'Dursun', sort: 'kisi', who: '', sure: false, why: '' }], words: [{ said: line(desk(), 'Tezim'), heard: 'Dirsun', right: 'Dursun' }] }), 'g')!.text, /Dirsun Hoca/); assert.equal(respelled('okulu NDE', 'NDE', '’nde'), 'okulu ’nde'); assert.match(of(look(p, { words: [{ said: line(p, 'Sizin'), heard: 'hep', right: '’nde' }] }), 'g')!.text, /^Sizin’nde ne/);
});
test('what they work on has one name on the shelf, and what nobody ever said is gone', () => {
  const p0 = desk({}, it('hava', 'Zonguldak', 'places')), p = fill({ ...p0, items: p0.items.map((n) => (n.id === 'g' ? { ...n, plans: [{ sort: 'proje', title: 'Boya duyarlı hücre tezi', quote: 'Tezim boya duyarlı hücreler üzerine, Dirsun Hoca bakıyor.', who: [], state: 'olacak' }] } : n)) as Item[] }), work = p.items.find((n) => n.filled)!; assert.equal(shelfOf(work), 'projects');
  const q = fill(look(p, { same: [{ a: no(p, work.id), b: no(p, 'tez'), name: 'Boya duyarlı hücreler', sure: true, why: '' }] })); assert.deepEqual(q.items.filter((n) => shelfOf(n) === 'projects').map((n) => n.title), ['Boya duyarlı hücreler']); assert.equal(of(q, 'hava'), undefined); assert.ok(!crooked(q, now));
});
test('two copies of a desk keep what was asked, put right and said to be two', () => {
  const p = desk(), q = look(p, { same: [{ a: no(p, 'melis'), b: no(p, 'melisa'), name: 'Melisa', sure: false, why: '' }] }), two = settled(q, doubted(q)[0].id, '-', now), j = joined({ ...two, updated: 5 }, { ...look(p, {}), updated: 9 })!; assert.deepEqual(j.look!.apart, [['melis', 'melisa']]);
});
test('a big map is gone through once, and after that only what is new is held against it', async () => {
  const many = Array.from({ length: MANY }, (_, i) => it('yer' + i, 'Kasaba ' + i, 'places', '', { named: true })), p = desk({}, ...many); assert.equal(sheet(p)!.fresh, undefined); const q = look(p, {}); assert.equal(sheet(q)!.fresh, undefined);
  const more = { ...q, items: [...q.items, it('ruya', 'Rüya', 'people', 'kuzenin'), page('g2', 11, 'Rüya geldi. Melisa’yla tanıştı.', { links: ['ruya', 'melisa'] })] }, s = sheet(more)!; assert.deepEqual(s.fresh, { rows: [no(more, 'ruya')], said: [line(more, 'Rüya'), line(more, 'tanıştı')] });
  await readStraight(s.told.text, s.rows, s.lines, s.apart, async (_, t) => { assert.match(t.at(-1)!, /YENİ olan satırlar: \d+\. Yeni cümleler: \d+-\d+\./); return '{}'; }, s.fresh); assert.ok(!crooked(look(more, {}), now)); assert.equal(sheet({ ...desk(), look: q.look })!.fresh, undefined);
});
test('a shelf filled anew from a page that was read then is nothing new', () => {
  const p0 = desk(), plan = (title: string) => ({ plans: [{ sort: 'proje', title, quote: 'Tezim boya duyarlı hücreler üzerine, Dirsun Hoca bakıyor.', who: [], state: 'olacak' }] }), at = (title: string, id = 'g') => (p: Profile) => fill({ ...p, items: p.items.map((n) => (n.id === id ? { ...n, ...plan(title) } : n)) as Item[] }), q = look(at('Boya duyarlı hücre tezi')(p0), {}); assert.ok(!crooked(q, now));
  const r = at('Güneş hücresi tezi')(q); assert.notDeepEqual(r.items.filter((n) => n.filled).map((n) => n.id), q.items.filter((n) => n.filled).map((n) => n.id)); assert.ok(!crooked(r, now)); assert.ok(crooked(at('Kulüp sergisi', 'g2')({ ...q, items: [...q.items, page('g2', 11, 'Tezim boya duyarlı hücreler üzerine, Dirsun Hoca bakıyor.')] }), now));
});
test('an answer is held to what was sent', async () => {
  const raw = '{"ayni":[{"a":1,"b":9,"ad":"X","emin":true},{"a":2,"b":1,"ad":"Melisa","emin":"evet"}],"adlar":[{"no":"3","ad":"Dursun","tur":"kişi","emin":true}],"yeni":[{"no":"Y1","ad":"Uludağ","tur":"gezegen","cumle":1}],"baglar":[{"a":"ben","b":"Y1","cumle":1},{"a":"1","b":"ben","nasil":"arkadaşı","cumle":2}],"yanlis":["B1",7],"olmayan":[{"no":3,"emin":true},{"no":8}],"sozler":[{"cumle":1,"duyulan":"siioyum","dogrusu":"CEO’yum"}]}', got = heldTo(raw, 2, 3, 1)!;
  assert.deepEqual([got.same.length, got.same[0].sure, got.names[0].sort, got.made.length, got.ties, got.wrong, got.none.length], [1, false, 'kisi', 0, [{ a: '1', b: 'ben', how: 'arkadaşı', said: 2 }], [1], 1]); assert.equal(heldTo('yok', 2, 3, 1), null);
  let n = 0; const f = await readStraight('[1] Söz.\n[2] Söz.', ['1 | A | kisi | | [1]', '2 | B | kisi | | [2]', '3 | C | kisi | | '], ['A | x | B'], ['A ile B'], async (_, t, __, how) => { assert.equal(how, 'hard'); assert.match(t.at(-1)!, /Harita:\n1 \| A[\s\S]*Bağlar:\nB1 \| A \| x \| B\n\nAyrı olduklarını söyledi: A ile B$/); return n++ ? raw : 'şey'; }); assert.equal(f.wrong.length, 1); await assert.rejects(readStraight('[1] Söz.', [], [], [], async () => 'hiç'));
});
test('a name is written right with whatever hangs on it', () => {
  assert.equal(respelled('Melis’e, Melis’in, Melis’ten', 'Melis', 'Melisa'), 'Melisa’ya, Melisa’nın, Melisa’dan'); assert.equal(respelled('Uludak Üniversitesi’nde', 'Uludak Üniversitesi', 'Uludağ Üniversitesi'), 'Uludağ Üniversitesi’nde'); assert.equal(respelled('Boğaz’a, Boğaz’da', 'Boğaz', 'Boğaziçi Üniversitesi'), 'Boğaziçi Üniversitesi’ne, Boğaziçi Üniversitesi’nde'); assert.equal(respelled('Selina geldi', 'Selin', 'Selen'), 'Selina geldi');
});
