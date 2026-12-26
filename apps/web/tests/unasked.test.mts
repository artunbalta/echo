import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { facts, names, readDay, wishes } from '../src/app/(village)/dashboard/hear.ts';
import { askers, batch, listen, pour, roadsOf, say, type Sum, type Turns } from '../src/app/(village)/dashboard/ahead.ts';
import { empty, example, type Item, type Profile } from '../src/app/(village)/dashboard/memory.ts';
import { chance, weigh, type Asker, type Bundle } from '../src/app/(village)/dashboard/weigh.ts';
const file = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), b = file('../public/life/yol.json') as Bundle & { turns: Turns }, film = file('../public/life/kerem.json') as { intro: string; frames: { d: number; t: string }[] };
const DAY = 864e5, T0 = Date.parse('2026-06-01T18:00:00Z'), page = (d: number, text: string, kind: Item['kind'] = 'journal'): Item => ({ id: 'u-' + d + text.length, title: 'x', kind, text, at: new Date(T0 + d * DAY).toISOString(), src: 'Whisper', links: ['me'] }), desk = (...items: Item[]): Profile => ({ ...empty('Ben'), items });
const heard = (t: string) => wishes(t).map((w) => w.wish + '/' + w.stand).sort().join(' ');

test('what is turned over in passing is heard, and how firmly', () => {
  for (const [t, want] of [
    ['Toplantı uzadı da uzadı. Eve gelirken yine doktora düşündüm, bilmiyorum. Makarna yaptım.', 'doktora/dusunuyor'], ['PhD’ye başvurdum sonunda, içim rahat.', 'doktora/karar'], ['Doktora işinden vazgeçtim, bana göre değil.', 'doktora/vazgecti'],
    ['kendi işimi kursam mı diye düşünüyorum bazen ya', 'kendi/dusunuyor'], ['Yüksek lisans yapmak istiyorum galiba.', 'yukseklisans/dusunuyor'], ['Bu işten ayrılsam mı acaba, her gün aynı.', 'is/dusunuyor'], ['İstifa ettim. Garip bir his.', 'is/karar'],
    ['Londra’ya taşınmayı düşünüyorum, orada hayat başka.', 'tasinma/dusunuyor'], ['Sevgilimle aynı eve çıkalım mı diye konuştuk, kafam karışık.', 'birlikte/dusunuyor'], ['Belki ocaktaki hackathona gireriz.', 'yarisma/dusunuyor'],
  ]) assert.equal(heard(t), want, t);
});
test('a doctor, a usual day and somebody else’s plan are none of it', () => {
  for (const t of ['Doktora gitmem lazım, dizim ağrıyor.', 'Yarın doktora gideceğim, belki ilaç yazar.', 'Bugün işe gittim, akşam arkadaşlarla buluştuk.', 'Selin doktoraya başvurmuş, çok sevindim.', 'Kuzenim İzmir’e taşınıyor, yardım ettim.', 'Televizyonda yarışma izledik.', 'Akşam ne yesem karar veremedim.', 'Abim kendi işini kuruyor.', 'Arkadaşım evleniyor, düğünü haftaya.', 'Yeni iş arkadaşım Burak çok komik.']) assert.equal(heard(t), '', t);
  // Five years of somebody who never had such a plan, only jobs left and houses moved to.
  assert.deepEqual([...new Set(film.frames.flatMap((f) => wishes(f.t)).filter((w) => w.stand !== 'oldu').map((w) => w.wish + '/' + w.stand))], ['is/karar']);
});
test('facts are kept only when they are the writer’s own', () => {
  const f = facts('Ben Deniz, 26 yaşındayım. İzmir’de yaşıyorum ve makine mühendisliğinden mezun oldum. Maaşım 60 bin, burs 30 bin diyorlar. Doktora için 3 yere başvurdum. Ortalamam 3,4.', 2026);
  assert.deepEqual([f.born, f.land, f.city, f.field, f.pay, f.grant, f.places, f.gpa], [2000, 'TR', 'izmir', 'muhendislik', 60000, 30000, 3, 3.4]);
  const other = facts('Kuzenim psikoloji okuyor, 22 yaşında. Abim Berlin’de yaşıyor.', 2026); assert.deepEqual([other.born, other.field, other.land], [undefined, undefined, undefined]); assert.equal(facts('Berlin’de yaşıyorum.', 2026).land, 'DE');
});
test('a day is read: what, with whom, how it was', () => {
  const r = readDay('Umut’la sahilde yürüdük, çok iyi geldi. Gece geç saate kadar çalıştım. Kombi bakımını yaptırmam lazım. Keyfim yok.', ['Umut']);
  assert.deepEqual(r.acts.map((a) => a.a), ['yuruyus', 'gec']); assert.deepEqual(r.acts[0].who, ['Umut']); assert.equal(r.acts[0].felt, 1); assert.ok(r.mood <= 3); assert.equal(r.todo.length, 1); assert.deepEqual(names('Moda’da Ece ile oturduk.').people, ['Ece']);
  assert.deepEqual([names('akşam umutla sahilde yürüdük').people, names('umutla bekliyorum').people, names('ayşeyle kahve içtik').people, names('arabayla döndük').people, names('akşam umutla yürüdük', ['Umut Kara']).people], [['Umut'], [], ['Ayşe'], [], ['Umut Kara']]);
  assert.deepEqual(readDay('Yarın koşacağım. Konsere gidemedim.').acts, [], 'not done, not counted');
});
test('several mentions become one thought; letting go and mishearing both end it', () => {
  const p = desk(page(0, 'Doktora yapmayı düşünüyorum.'), page(5, 'Doktora yine aklımda.'), page(9, 'Kendi işimi kursam mı diyorum.')), l = listen(p, T0 + 10 * DAY); assert.deepEqual(l.thoughts.map((t) => [t.wish, t.times]), [['doktora', 2], ['kendi', 1]]);
  assert.deepEqual(listen(desk(...p.items, page(9.5, 'Doktora fikrinden vazgeçtim.')), T0 + 10 * DAY).thoughts.map((t) => t.wish), ['kendi']);
  const deaf = { ...p, deaf: { doktora: T0 + 9.6 * DAY } }; assert.deepEqual(listen(deaf, T0 + 10 * DAY).thoughts.map((t) => t.wish), ['kendi']); assert.ok(listen({ ...deaf, items: [...p.items, page(12, 'Doktora yine aklımda.')] }, T0 + 13 * DAY).thoughts.some((t) => t.wish === 'doktora'));
  assert.equal(listen(p, T0 + 200 * DAY).thoughts.length, 0, 'what is never said again is let go');
});
test('a room full of people does not speak for one of them', () => {
  const m = (d: number) => page(d, 'Doktora yapmayı düşünüyorum dedim.', 'meetings'); assert.equal(listen(desk(m(0)), T0 + DAY).thoughts.length, 0); assert.equal(listen(desk(m(0), m(3)), T0 + 4 * DAY).thoughts.length, 1);
  assert.deepEqual(listen(desk(page(0, 'Doktora yapmayı düşünüyorum.'), m(2)), T0 + 3 * DAY).thoughts.map((t) => [t.times, t.said.length]), [[2, 1]]); assert.equal(listen(desk(page(0, 'Doktoradan vazgeçtim.'), m(2)), T0 + 3 * DAY).thoughts.length, 0);
});
test('what somebody else brought up counts when it stayed', () => { assert.equal(heard('Hocam doktora yapmayı hiç düşündün mü dedi. Güldüm geçtim ama aklımda kaldı.'), 'doktora/dusunuyor'); assert.equal(heard('Selin doktoraya başvurmuş. Akşam yemek yedik.'), ''); });
test('one line is enough, and what is not known is averaged, not made up', () => {
  const l = listen(desk(page(0, 'belki doktora yaparım bir gün')), T0 + DAY), a = askers(l.self, l.state, T0 + DAY); assert.equal(a.length, 6); assert.ok(new Set(a.map((x) => x.who.age)).size > 3 && new Set(a.map((x) => x.who.field)).size > 3); assert.deepEqual(roadsOf(l), ['is', 'doktora']);
  const s = batch(b, l, T0 + DAY, 1), o = say(b, l, s, T0 + DAY); assert.deepEqual(o.missing, ['yaşın', 'okuduğun alan']); assert.equal(o.cards.length, 1); assert.ok(s.every((x) => x.total > 0.3 && x.total < 2));
});
test('done is done: it is not weighed any more', () => { for (const [t, w] of [['Sonunda taşındım, ev çok güzel.', 'tasinma/oldu'], ['Yeni işe başladım bugün.', 'is/oldu'], ['Kendi atölyemi açtım.', 'kendi/oldu'], ['Taşınalı iki hafta oldu.', 'tasinma/oldu']]) assert.equal(heard(t), w, t); assert.equal(listen(desk(page(0, 'Taşınmayı düşünüyorum.'), page(9, 'Taşındım!')), T0 + 10 * DAY).thoughts.length, 0); });
test('more lives settle the number instead of moving it', () => {
  const l = listen(desk(page(0, '26 yaşındayım, bilgisayar mühendisiyim. Doktora yapmayı düşünüyorum.')), T0 + DAY); const run = (from: number) => { let s: Sum[] = []; for (let k = from; k < from + 24; k++) s = batch(b, l, T0 + DAY, k).map((x, i) => pour(s[i], x)); return s; }, x = run(1), y = run(101);
  assert.ok(Math.abs(x[1].total - y[1].total) < 0.02, x[1].total + ' ' + y[1].total); assert.ok(Math.abs(x[0].total - 1) < 1e-9); assert.equal(x[1].lives, 24000);
});
test('a crowd of one is that one', () => {
  const a: Asker = { who: { age: 26, field: 'muhendislik', partner: false, kids: 0 }, land: 'TR', fresh: false, places: 5 }; assert.equal(weigh(b, [a], ['is', 'doktora'])[1].total, weigh(b, a, ['is', 'doktora'])[1].total); assert.ok(Math.abs(chance(b, [a, a], 'doktora') - chance(b, a, 'doktora')) < 1e-9);
});
test('every sentence is finished and none of them is a question', () => {
  const all = ['Doktora yapsam mı diyorum.', 'Yüksek lisans aklımda.', 'Yeni bir işe başvurmayı düşünüyorum.', 'Kendi işimi kursam mı.', 'Hackathona katılsam mı acaba.', 'İzmir’e taşınmayı düşünüyorum.', 'Sevgilimle aynı eve çıkmayı düşünüyorum.'];
  const p = desk(...all.map((t, i) => page(i, t + ' Umut’la buluştuk, iyi geldi.')), page(8, 'Gece geç saate kadar çalıştım, keyfim yok.'), page(9, 'Evdeydim, sıkıldım.'), page(10, 'Evdeydim, canım sıkkın.')), now = T0 + 11 * DAY, l = listen(p, now), o = say(b, l, batch(b, l, now, 1), now); assert.equal(o.cards.length, 7);
  for (const c of o.cards) for (const s of [c.head, c.if, c.not, c.first]) { assert.ok(s.length > 12 && /[.]$/.test(s), c.wish + ': ' + s); assert.doesNotMatch(s, /undefined|NaN|\?|Infinity|\.\./, s); } assert.doesNotMatch([o.state.line, ...o.state.why, o.stay!.line].join(' '), /undefined|NaN|\?/);
});
test('the example is an invented person with something on its mind', () => {
  const p = example(), l = listen(p, Date.now()); assert.notEqual(p.name, 'Artun Balta'); assert.deepEqual(l.thoughts.map((t) => t.wish).sort(), ['doktora', 'tasinma', 'yarisma']); assert.equal(l.thoughts[0].wish, 'doktora'); assert.equal(l.self.field, 'bilgisayar'); assert.ok(l.self.born && new Date().getFullYear() - l.self.born <= 24); assert.ok(l.state.days >= 13);
});
