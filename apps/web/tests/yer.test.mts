/** What was said is on the map, and the saying is not; a desk opened afresh opens where they were, with the words still in the box (C166). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { empty, graphItems, isTelling, me, touching, type Item, type Kind, type Profile } from '../src/app/(village)/dashboard/memory';
import { parroted } from '../src/app/(village)/dashboard/ear';
import { vocabulary } from '../src/app/(village)/dashboard/card';
import { leavePlace, resume, saying, stand } from '../src/app/(village)/dashboard/place';

const thing = (id: string, kind: Kind, title: string, more: Partial<Item> = {}): Item => ({ id, kind, title, text: '', at: '2026-12-20T09:00:00Z', src: 'Whisper', links: [], derived: true, ...more });
const day = (id: string, text: string, links: string[], more: Partial<Item> = {}) => thing(id, 'journal', text.slice(0, 24), { text, links: [me, ...links], autoLinks: links, derived: undefined, analysis: 'done', ...more });
const desk = (...items: Item[]): Profile => ({ ...empty('Selin'), items });
const ends = (p: Profile) => { const near = touching(graphItems(p)); return (a: string, b: string) => !!near.get(a)?.has(b); };

test('a day in which nothing happened puts nothing on the map', () => {
  const p = desk(day('g1', 'Evdeydim, pek bir şey olmadı.', [])); assert.deepEqual(graphItems(p), []); assert.equal(p.items.length, 1, 'it is still in the diary');
});
test('two people told on one evening are tied to nothing by that; what was said of them ties them', () => {
  const p = desk(thing('derin', 'people', 'Derin'), thing('koray', 'people', 'Koray'), thing('odtu', 'education', 'ODTÜ'), day('g1', 'Derin ODTÜ’de okuyor. Koray’ı da aradım.', ['derin', 'koray', 'odtu'], { ties: [{ a: 'derin', b: 'odtu', quote: 'Derin ODTÜ’de okuyor.', as: 'okuyor' }] })), tied = ends(p);
  assert.ok(!graphItems(p).some(isTelling)); assert.ok(tied('derin', 'odtu')); assert.ok(!tied('derin', 'koray') && !tied('koray', 'odtu'));
  assert.ok(tied('koray', me), 'whoever belongs to nothing else is theirs'); assert.ok(tied('derin', me) !== tied('odtu', me), 'of what belongs together one hangs on them, and the rest on it');
});
test('a plan hangs on whoever it is with and on the place in its own words, not on another place of the same day', () => {
  const p = desk(thing('derin', 'people', 'Derin'), thing('sahne', 'places', 'Bahariye Sahnesi'), thing('moda', 'places', 'Moda'), thing('ada', 'places', 'Ada Kafe', { aka: ['Ada'] }),
    thing('oyun', 'events', 'Derin’in oyunu', { text: 'Cuma günü Bahariye Sahnesi’nde Derin’in oyununa gideceğim, bir adamla da tanışacağım.', filled: true, from: ['g1'], who: ['Derin'], links: ['derin'] }), day('g1', 'Moda’da yürüdüm. Ada Kafe kapanmış. Cuma günü …', ['derin', 'sahne', 'moda', 'ada'])), tied = ends(p);
  assert.ok(tied('oyun', 'derin') && tied('oyun', 'sahne')); assert.ok(!tied('oyun', 'moda')); assert.ok(!tied('oyun', 'ada'), 'a longer word that begins like a name is not that name');
});
test('nothing hangs in the air, and no line goes to what is not there', () => {
  const p = desk(thing('a', 'people', 'Nehir'), thing('n', 'notes', 'Sohbet', { src: 'ChatGPT', text: 'uzun bir sohbet', derived: undefined, links: [me] }), thing('f', 'ideas', 'Kitap kulübü', { src: 'ChatGPT', links: ['n'] }), day('g1', 'Nehir’i gördüm.', ['a']), { ...day('s', 'Ben Selin.', ['a']), kind: 'notes', story: true }), g = graphItems(p), ids = new Set([me, ...g.map((n) => n.id)]), near = touching(g);
  assert.deepEqual([...ids].sort(), ['a', 'f', me].sort(), 'an idea brought from a talk is an idea; the talk is not'); for (const n of g) { assert.ok(n.links.every((l) => ids.has(l)), n.title); assert.ok(near.get(n.id)!.size, n.title); }
  assert.deepEqual(p.items.find((n) => n.id === 'f')!.links, ['n'], 'what is kept is not touched');
});
test('a desk opened afresh is where it was, for the one whose it is, and for a day', () => {
  const kept = new Map<string, string>(); (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  assert.deepEqual(resume('selin'), { page: undefined, half: undefined }); stand('sen'); saying('soru.yas', 'Yirmi iki yaşındayım martta'); stand('sen');
  const back = resume('selin'); assert.equal(back.page, 'sen'); assert.equal(back.half?.slot, 'soru.yas'); assert.equal(back.half?.words, 'Yirmi iki yaşındayım martta'); assert.equal(resume('selin', Date.now() + 2 * 864e5).half, undefined);
  assert.deepEqual(resume('koray'), { page: undefined, half: undefined }, 'somebody else on the same tab sees none of it'); resume('selin'); saying('', ''); assert.deepEqual(resume('selin'), { page: 'sen', half: undefined }); leavePlace(); assert.equal(kept.size, 0);
  (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: () => { throw Error('kapalı'); }, setItem: () => { throw Error('kapalı'); } }; assert.doesNotThrow(() => { resume('selin'); stand('sen'); saying('gun', 'x'); });
});
test('nothing opens the microphone but a press on it', () => {
  const read = (f: string) => readFileSync(new URL('../src/app/(village)/dashboard/' + f, import.meta.url), 'utf8'), board = read('Dashboard.tsx'), from = board.indexOf('reply={(id) => {'), reply = board.slice(from, board.indexOf('watch={', from)), add = read('Diary.tsx').split('function add() {')[1].split('\n  }')[0];
  assert.ok(from > 0 && !/start\(/.test(reply)); assert.ok(!/start\(/.test(add));
});
test('the listener is told the names, and what it only says back to us is not taken for speech', () => {
  const p = desk(thing('m', 'places', 'Moda'), thing('d', 'people', 'Derin'), thing('k', 'people', 'Koray'), thing('t', 'people', 'Tolga'), day('g1', 'Bugün uzun uzun yürüdüm.', [])), names = vocabulary(p); assert.deepEqual(names, ['Derin', 'Koray', 'Tolga', 'Moda']);
  assert.ok(parroted('Derin, Koray, Tolga, Moda.', names)); assert.ok(parroted('Koray, Tolga, Moda', names)); for (const s of ['Derin ve Koray', 'Derin, Koray', 'Moda’da Derin, Koray, Tolga', 'Derin, Koray, Tolga geldi', '']) assert.ok(!parroted(s, names), s); assert.ok(!parroted('Merhaba', []));
});
