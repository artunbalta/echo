/** One's own desk, asked (C162): the answer is a sentence they said themselves. Everybody here is made up. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { weave, type Understood } from '../src/app/(village)/dashboard/journal';
import { empty, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { readAsked } from '../src/app/api/dashboard/heed';
import { ask, memory } from '../src/app/(village)/dashboard/told';

const NOW = Date.parse('2026-12-27T12:00:00Z'), k = (name: string, sort: Understood['things'][number]['sort'], who?: string) => ({ name, sort, as: [name], who });
const page = (p: Profile, id: string, at: string, text: string, things: Understood['things'], ties: [string, string, string, string][], more: Partial<Item> = {}) => { const e: Item = { id, title: text.slice(0, 40), kind: 'journal', text, at: at + 'T10:00:00Z', src: 'Ses', links: [], ...more }; return weave({ ...p, items: [e, ...p.items] }, e, { things, ties: ties.map(([a, b, how, quote]) => ({ a, b, how, quote })) }); };
let P = page(empty('Miraç'), 'hikaye', '2026-10-01', 'Ankara’da büyüdüm. ODTÜ’de okudum. Mezun olunca Lodos Yazılım’da çalıştım. Ablam Selin Bursa’da yaşıyor. Tuana’yla üniversiteden tanışıyoruz.', [k('Ankara', 'yer'), k('ODTÜ', 'okul'), k('Lodos Yazılım', 'is'), k('Selin', 'kisi', 'ablan'), k('Bursa', 'yer'), k('Tuana', 'kisi')], [['ben', 'Ankara', 'büyüdü', 'Ankara’da büyüdüm.'], ['ben', 'ODTÜ', 'okudu', 'ODTÜ’de okudum.'], ['ben', 'Lodos Yazılım', 'çalıştı', 'Mezun olunca Lodos Yazılım’da çalıştım.'], ['Selin', 'Bursa', 'yaşıyor', 'Ablam Selin Bursa’da yaşıyor.']], { story: true });
P = page(P, 'g1', '2026-10-12', 'Bugün Tuana’yla kahve içtik. Tuana Kestane Gıda’da işe başlamış. Çok yorgundum.', [k('Tuana', 'kisi'), k('Kestane Gıda', 'is')], [['Tuana', 'Kestane Gıda', 'çalışıyor', 'Tuana Kestane Gıda’da işe başlamış.']]);
P = page(P, 'g2', '2026-11-20', 'Mavera Lojistik’te işe başladım. Ofis Kadıköy’de.', [k('Mavera Lojistik', 'is')], [['ben', 'Mavera Lojistik', 'çalışıyor', 'Mavera Lojistik’te işe başladım.']]);
P = page(P, 'g3', '2026-12-03', 'Tuana Pervane Ajans’a geçmiş. Selin aradı, fıstığa alerjisi olduğunu öğrenmişler.', [k('Tuana', 'kisi'), k('Pervane Ajans', 'is'), k('Selin', 'kisi')], [['Tuana', 'Pervane Ajans', 'çalışıyor', 'Tuana Pervane Ajans’a geçmiş.']]);
P = page(P, 'g4', '2026-12-10', 'Arabanın muayenesi ocakta bitiyor. Matkabımı Tuana’ya verdim, geri isteyeceğim.', [k('Tuana', 'kisi')], []);
const say = (q: string, p = P) => ask(memory(p), q, NOW)!;

test('the answer is their own sentence with the day it was said, and what was so before stands under it', () => {
  const a = say('Tuana nerede çalışıyor?'); assert.deepEqual(a.first, { id: 'g3', text: 'Tuana Pervane Ajans’a geçmiş.', at: '2026-12-03' }); assert.deepEqual(a.before.map((x) => x.id), ['g1']);
  assert.equal(say('Tuana ekimde nerede çalışıyordu?').first?.id, 'g1'); assert.equal(say('Ben nerede çalışıyorum?').first?.id, 'g2'); assert.equal(say('Ekimde nerede çalışıyordum?').first?.text, 'Mezun olunca Lodos Yazılım’da çalıştım.');
});
test('what no reading kept is found by its words', () => { assert.match(say('Selin’in neye alerjisi var?').first!.text, /fıstığa/); assert.match(say('Matkabım kimde?').first!.text, /Matkabımı/); assert.match(say('arabanın muayenesi ne zaman bitiyor').first!.text, /ocakta/); });
test('where nothing answers it nothing is made up: what is near is called near', () => {
  const a = say('Selin nerede çalışıyor?'); assert.equal(a.first, undefined); assert.ok(a.near.length); const b = say('Pasaportum nerede?'); assert.equal(b.first, undefined); assert.equal(b.near.length, 0);
  const c = say('Martta Tuana nerede çalışıyordu?'); assert.equal(c.month, '2026-03', 'nothing was known of March, and that is said'); assert.equal(c.first?.id, 'g3');
});
test('a name alone brings what was last told of them', () => { const a = say('Tuana'); assert.equal(a.first?.at, '2026-12-10'); assert.deepEqual(a.beside.map((x) => x.at), ['2026-12-03', '2026-10-12', '2026-10-12']); });
test('the other way round it is only who is there', () => { const a = say('Mavera Lojistik’te kim çalışıyor?'); assert.equal(a.first?.id, 'g2'); assert.deepEqual(a.before, []); assert.match(say('Kim Bursa’da yaşıyor?').first!.text, /Selin/); });
test('what the desk only worked out for itself is never given as said, and a page taken away answers no more', () => {
  const guess: Profile = { ...P, items: P.items.map((n) => (n.id === 'g3' ? { ...n, ties: n.ties!.map((t) => ({ ...t, thought: true as const, quote: 'sanırım orada' })) } : n)) }; assert.ok(!JSON.stringify(memory(guess).rows).includes('sanırım orada'));
  const less = { ...P, items: P.items.filter((n) => n.id !== 'g3') }; assert.equal(say('Tuana nerede çalışıyor?', less).first?.id, 'g1'); assert.ok(!JSON.stringify(memory(less).rows).includes('Pervane'));
});
test('of two people with one first name both are meant, unless the whole name is said', () => {
  let p = page(empty('X'), 'a', '2026-11-01', 'Ece Kara Bursa’da yaşıyor.', [k('Ece Kara', 'kisi'), k('Bursa', 'yer')], [['Ece Kara', 'Bursa', 'yaşıyor', 'Ece Kara Bursa’da yaşıyor.']]); p = page(p, 'b', '2026-11-02', 'Ece Tan Mersin’de yaşıyor.', [k('Ece Tan', 'kisi'), k('Mersin', 'yer')], [['Ece Tan', 'Mersin', 'yaşıyor', 'Ece Tan Mersin’de yaşıyor.']]);
  const both = say('Ece nerede yaşıyor?', p); assert.equal(both.who.length, 2); assert.equal(new Set([both.first?.id, ...both.beside.map((x) => x.id)]).size, 2); assert.equal(say('Ece Kara nerede yaşıyor?', p).first?.id, 'a');
});
test('a name that is also a word is only a name where it is written as one', () => {
  let p = page(empty('X'), 'a', '2026-11-01', 'Can Bey aradı. Can’ın köpeği hastaymış.', [k('Can', 'kisi')], []); p = page(p, 'b', '2026-11-05', 'Canım çok sıkıldı. Kimse canımı sıkmasın.', [], []);
  const of = memory(p).rows.filter((r) => r.who === 'Can').map((r) => r.text); assert.deepEqual(of, ['Can Bey aradı.', 'Can’ın köpeği hastaymış.']); assert.equal(say('canın köpeği nasıl?', p).first?.text, 'Can’ın köpeği hastaymış.');
});
test('whoever listens to the question is believed over its words, and only the question is given to them', async () => {
  const m = memory(P), q = 'Tuana ekmek parasını nereden çıkarıyor bu ara?'; let sent = ''; const h = await readAsked(q, async (_, turns) => { sent = turns.at(-1)!; return ' aa.'; });
  assert.equal(sent, q); assert.deepEqual(h, { rel: 'is', thought: false }); assert.equal(ask(m, q, NOW, h)!.first?.id, 'g3');
  assert.equal(await readAsked(q, async () => 'Bunu bilemem'), null, 'an answer that is none leaves it to the words'); assert.deepEqual(await readAsked('Tuana', async () => 'IA'), { thought: false });
  assert.equal(ask(m, 'Selin hangi şehirde?', NOW, { thought: false })!.first?.text, 'Ablam Selin Bursa’da yaşıyor.', 'where they name nothing, a plain word does');
  // What was believed in a month is what had been said by its end.
  assert.equal(ask(m, 'Ekimde Tuana’yı nerede biliyordum?', NOW, { rel: 'is', thought: true })!.first?.id, 'g1');
});
