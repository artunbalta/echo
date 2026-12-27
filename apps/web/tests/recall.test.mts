/** What was so and what was known are two times (C162). Everybody here is made up. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { asked, holds, recall, rows, type Fact } from '../src/app/(village)/dashboard/recall';

const NOW = '2026-12-27', PEOPLE = ['Tuana', 'Alpay', 'Oya'], f = (id: string, at: string, text: string, more: Partial<Fact> = {}): Fact => ({ id, at, text, who: 'Tuana', ...more });
const ALL = [
  f('a', '2026-02-02', 'Tuana Lodos Yazılım’da işe başladı.', { rel: 'is', what: 'Lodos Yazılım', from: '2026-02-02' }), f('b', '2026-06-01', 'Tuana Mavera Lojistik’e geçmiş.', { rel: 'is', what: 'Mavera Lojistik', from: '2026-06-01' }),
  f('c', '2026-09-10', 'Meğer Tuana martta aslında Kestane Gıda’da çalışıyormuş.', { rel: 'is', what: 'Kestane Gıda', from: '2026-03-01', to: '2026-04-01' }), f('d', '2026-10-05', 'Tuana’yla çay içtik, biraz dertleştik.'), f('e', '2026-07-03', 'Alpay Bursa’ya taşındı.', { who: 'Alpay', rel: 'ev', what: 'Bursa', from: '2026-07-03' }),
];
const say = (q: string, all = ALL) => { const a = asked(q, PEOPLE, ['Lodos Yazılım', 'Mavera Lojistik', 'Kestane Gıda', 'Bursa'], NOW), r = recall(rows(all), a, q); return r.none ? null : r.hits[0]?.of; };

test('how it is, how it was, and what was believed are three questions', () => {
  assert.equal(say('Tuana şu an nerede çalışıyor?'), 'b'); assert.equal(say('Tuana martta hangi şirketteydi?'), 'c'); assert.equal(say('Martta Tuana’nın hangi şirkette olduğunu sanıyordum?'), 'a'); assert.equal(say('Tuana nisanda nerede çalışıyordu?'), 'a', 'what was learnt of one month says nothing of the next');
});
test('of one person there is one answer for each day, as known on each day', () => {
  const r = rows(ALL).filter((x) => x.rel === 'is'); for (let d = Date.UTC(2026, 1, 3); d < Date.UTC(2026, 11, 27); d += 5 * 864e5) for (let k = d; k < Date.UTC(2026, 11, 27); k += 9 * 864e5) { const day = new Date(d).toISOString().slice(0, 10), by = new Date(k).toISOString().slice(0, 10); assert.equal(r.filter((x) => holds(x, day, by)).length, 1, `${day} ${by}`); }
});
test('the other way round, and what was never said', () => { assert.equal(say('Mavera Lojistik’te kim çalışıyor?'), 'b'); assert.equal(say('Alpay hangi şehirde?'), 'e'); assert.equal(say('Alpay nerede çalışıyor?'), null); assert.equal(say('Oya nerede yaşıyor?'), null); });
test('a page that is taken away is gone from here too, and what it had put aside stands again', () => { assert.equal(say('Tuana martta hangi şirketteydi?', ALL.filter((x) => x.id !== 'c')), 'a'); assert.equal(say('Tuana şu an nerede çalışıyor?', ALL.filter((x) => x.id !== 'b')), 'a'); assert.ok(!JSON.stringify(rows(ALL.filter((x) => x.id !== 'b'))).includes('Mavera')); });
