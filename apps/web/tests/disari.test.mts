/**
 * One page out there, two people, two outcomes (C156): the second acceptance story of the founder's guide (11.3), and what a source does when it is
 * redrawn, breaks, is taken back or cannot be reached (11.4, T03, T06, T07). Everything is made up and nothing goes out to a network.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { empty, type Item, type Profile } from '../src/app/(village)/dashboard/memory';
import { chain, doubt, events, fits, heading, instead, known, limit, review, road, score, type Source } from '../src/app/(village)/dashboard/outside';
import { dayIn, due, read, round, take, type Answer } from '../src/lib/disari/kaynak';
import { ADA, at, DENIZ, page, ROWS, source } from '../../../research/olay/kurgu';

const desk = (items: Item[], name = 'Ada', more: Partial<Profile> = {}): Profile => ({ ...empty(name), items: [...items].reverse(), ...more }), ada = desk(ADA), deniz = desk(DENIZ, 'Deniz');
/** Looked at on the 14th, the 21st, and on Tuesday the 22nd at 11.05, an hour after the change. */
const first = take(take(source(), page('v1'), ROWS, at(14, 11)), page('v1'), ROWS, at(21, 11)), second = take(first, page('v2'), ROWS, at(22, 11, 5)), NOW = at(22, 12);

test('two days a week are heard as a limit, every day as another, and a habit as none', () => {
  assert.deepEqual([limit(ada, NOW)?.days, limit(deniz, NOW)?.days], [2, 5]); assert.match(limit(ada, NOW)!.quote, /haftada en fazla iki gün/);
  const hear = (text: string) => limit(desk([{ ...ADA[0], text }]), NOW)?.days;
  assert.deepEqual(['Haftada iki günden fazla ofise gidemem.', 'En çok haftada 3 gün kampüse gelebilirim.', 'Hafta içi her gün okula gidebilirim.', 'Ofise hiç gidemem.', 'Sadece uzaktan çalışabilirim.'].map(hear), [2, 3, 5, 0, 0]);
  assert.deepEqual(['Haftada iki gün spor yapıyorum.', 'Haftada iki gün kampüse gidiyorum.', 'Haftada iki saat okula gitmek yetiyor.', 'Kampüs çok güzel.'].map(hear), [undefined, undefined, undefined, undefined]);
});
test('thinking of applying is thinking of applying', () => {
  const of = (text: string) => road(desk([{ ...ADA[1], text }]), source().entity, NOW)?.state;
  assert.deepEqual(['Kuzey Araştırma’ya geçmedim, başvurmayı düşünüyorum.', 'Kuzey Araştırma Programı’na başvurdum!', 'Kuzey Araştırma’dan kabul aldım.', 'Kuzey Araştırma’dan vazgeçtim, istemiyorum.', 'Kuzey Araştırma çok ünlü bir yer.'].map(of), ['dusunuyor', 'basvurdu', 'girdi', 'birakti', undefined]);
  assert.match(instead(ada, source().entity, NOW)!.quote, /uzaktan/); assert.match(instead(deniz, source().entity, NOW)!.quote, /evden/);
});
test('three days a week: she cannot, he can; two: only hers is opened again', () => {
  assert.deepEqual([fits(first.versions[0].fields, 2), fits(first.versions[0].fields, 5), fits(first.versions[0].fields, undefined)], [false, true, undefined]);
  const was = review(ada, first, at(21, 12))!; assert.equal(was.what, 'sigmiyor'); assert.equal(heading(was), 'Haftada üç gün istiyor, senin sınırın iki.'); assert.equal(review(deniz, first, at(21, 12)), null);
  const r = review(ada, second, NOW)!; assert.equal(r.what, 'acildi'); assert.equal(r.event!.eventType, 'conditionChanged'); assert.deepEqual(r.event!.changes, [{ field: 'onsiteDays', unit: 'dayPerWeek', oldValue: '3', newValue: '2' }]); assert.equal(r.road.state, 'dusunuyor');
  assert.deepEqual(chain(r, NOW), ['Bugün 10.00’da yayımlandı. 11.05’te öğrendim.', 'Haftalık sınırın iki gündü.', 'Yeni ilan iki günü kabul ediyor. Yalnızca bu yolun yeniden açıldı.']);
  assert.equal(chain(r, at(23, 9))[0], 'Salı 10.00’da yayımlandı. 11.05’te öğrendim.'); assert.equal(review(deniz, second, NOW), null, 'nothing changed for him, so nothing is said to him');
});
test('asked as of before the second version was known, the old condition stands', () => {
  for (const t of [at(22, 10, 30), at(22, 11, 4)]) { assert.equal(known(second, t).at(-1)!.fields.onsiteDays, 3); assert.equal(review(ada, second, t)!.what, 'sigmiyor'); assert.deepEqual(events(second, t), []); }
  assert.equal(events(second, at(22, 11, 5)).length, 1); assert.equal(review(ada, second, at(9, 12)), null, 'before she had written anything there was nobody to tell');
});
test('back to three days: her road closes again and what she wrote is untouched', () => {
  const back = take(second, page('geri'), ROWS, at(23, 13)), before = structuredClone(ada), r = review(ada, back, at(23, 14))!; assert.equal(r.what, 'kapandi'); assert.deepEqual(ada, before); assert.deepEqual(back.versions.map((v) => v.fields.onsiteDays), [3, 2, 3]);
});
test('looked at ten times, it is one version and one event', () => {
  let s = second; for (let i = 1; i <= 10; i++) s = take(s, page('v2'), ROWS, at(22, 12 + i)); assert.equal(s.versions.length, 2); assert.equal(events(s, at(23, 12)).length, 1); assert.deepEqual(take(s, page('geri'), ROWS, at(22, 22)), s, 'the same look handed in twice is one look');
});
test('drawn anew it says the same, and a page we no longer understand says nothing', () => {
  const drawn = take(second, page('yeni-gorunum'), ROWS, at(23, 9)); assert.equal(drawn.checks.at(-1)!.result, 'same'); assert.equal(drawn.versions.length, 2);
  const broken = take(second, page('bozuk'), ROWS, at(23, 9)); assert.equal(broken.checks.at(-1)!.result, 'parser'); assert.equal(broken.versions.length, 2); assert.equal(review(ada, broken, at(23, 10))!.what, 'acildi'); assert.match(doubt(review(ada, broken, at(23, 10))!, at(23, 10)), /ulaşamıyorum\. Son gördüğüm: Salı 11\.05|ulaşamıyorum\. Son gördüğüm: salı 11\.05/i);
});
test('taken back, put off and out of reach are three different things', () => {
  const t = at(23, 13), gone = take(second, page('cekildi'), ROWS, t), later = take(second, page('uzadi'), ROWS, t), lost = take(second, { ok: false, why: '503' }, ROWS, t), say = (s: Source, p = ada) => { const r = review(p, s, t); return r && [r.what, heading(r), r.missed]; };
  assert.deepEqual(say(gone), ['cekildi', 'İlan geri çekildi.', false]); assert.deepEqual(say(gone, deniz), ['cekildi', 'İlan geri çekildi.', false]);
  assert.deepEqual(say(later), ['tarih', 'Son başvuru artık 12 Şubat 17.00.', false]); assert.equal(say(later, deniz)![0], 'tarih');
  assert.deepEqual(say(lost), ['acildi', 'Bu yol yeniden açıldı.', true]); assert.equal(lost.versions.length, 2); assert.equal(say(lost, deniz), null);
});
test('what is not known to be allowed is not done, and a source that fails is left alone for longer', async () => {
  const never = async (): Promise<Answer> => { throw Error('looked'); }, with_ = (may: Partial<Source['policy']['may']>) => { const s = source(); return { ...s, policy: { ...s.policy, may: { ...s.policy.may, ...may } } }; };
  for (const may of [{ fetch: 'unknown' }, { fetch: 'denied' }, { extract: 'unknown' }] as const) { const s = with_(may); assert.equal(due(s, NOW), 'denied'); assert.deepEqual(await round([{ source: s, rows: ROWS }], never, () => NOW), [s]); }
  assert.equal(due({ ...source(), policy: { ...source().policy, next: '2026-12-20T00:00:00Z' } }, NOW), 'denied', 'its permission has not been looked over again'); assert.equal(review(ada, { ...second, policy: { ...second.policy, may: { ...second.policy.may, show: 'denied' } } }, NOW), null, 'permission taken back takes the card with it');
  let s = second, t = at(22, 13); const waits: number[] = []; for (let i = 0; i < 4; i++) { [s] = await round([{ source: s, rows: ROWS }], never, () => t); assert.equal(s.checks.at(-1)!.result, 'failed'); waits.push((Date.parse(s.wait!) - t) / 36e5); assert.equal(due(s, t + 60_000), 'later'); t = Date.parse(s.wait!) + 1; } assert.deepEqual(waits, [1, 2, 4, 8]);
  [s] = await round([{ source: s, rows: ROWS }], async () => page('v2'), () => t); assert.equal(s.wait, undefined); assert.equal(s.checks.at(-1)!.result, 'same');
});
test('where the page gives no time, the hours between two looks are what is said', () => {
  const body = (page('v2') as { body: string }).body.replace('22 Aralık 2026, 10.00', 'yakında'), r = review(ada, take(first, { ok: true, body }, ROWS, at(22, 11, 5)), NOW)!; assert.equal(r.now.publishedAt, null); assert.equal(chain(r, NOW)[0], 'Ne zaman değiştiği yazmıyor. Pazartesi 11.00’de eskisi duruyordu, bugün 11.05’te yenisini gördüm.');
  assert.equal(dayIn('29 Ocak 2027'), '2027-01-29', 'no midnight is made up'); assert.equal(typeof read('<p>Durum</p>', ROWS), 'string');
});
test('put away it stays away, until something new happens', () => {
  const p = desk(ADA, 'Ada', { deaf: { 'olay.kurgu.kuzey.2': NOW } }); assert.equal(review(p, second, NOW), null); assert.equal(review(p, take(second, page('geri'), ROWS, at(23, 13)), at(23, 14))!.what, 'kapandi');
});
test('the guide’s worked ordering comes to 78', () => assert.equal(score({ E: 1, T: 0.8, C: 1, Q: 1, age: 1, half: 4, I: 0.9, U: 0.7 }), 78));
