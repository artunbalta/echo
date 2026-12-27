/** What an answer would be worth (C155): the numbers are those worked out by hand in the guide (12.4), and the desk's own use of them. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { answer } from '../src/app/(village)/dashboard/asks';
import { choices } from '../src/app/(village)/dashboard/choice';
import type { Profile } from '../src/app/(village)/dashboard/memory';
import { askRoad, ROAD, roadWorth, worthOf } from '../src/app/(village)/dashboard/value';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} for ${b}`);
const chance = [0.6, 0.4], answers = [[0.8, 0, 0.2], [0, 0.8, 0.2]], one = { A: [0, 1], B: [0.3, 0.3] }, other = { A: [0.1, 0.1], B: [0.3, 0.3] };

test('one page, two people: it is worth looking at for whoever it would change something for', () => {
  const a = worthOf(chance, one, answers, 0.02), b = worthOf(chance, other, answers, 0.02);
  assert.equal(a.first, 'B'); near(a.value, 0.144); near(a.net, 0.124); assert.deepEqual(a.after.map((x) => x.act), ['A', 'B', 'B']); near(a.after[0].p, 0.48);
  assert.equal(b.first, 'A'); near(b.value, 0); near(b.net, -0.02);
});
test('an answer that says nothing, or one too dear, is not worth having', () => {
  assert.ok(worthOf(chance, one, [[1], [1]], 0.02).net < 0); assert.ok(worthOf(chance, one, answers, 0.15).net < 0);
  assert.throws(() => worthOf([0.5, 0.4], one, answers, 0)); assert.throws(() => worthOf(chance, one, [[1, 0]], 0));
});
test('how long the way is, is asked only where it would change how the hours are spent', () => {
  // An hour's walk only just fits: every minute of the way comes out of it.
  assert.ok(roadWorth({ now: { capacity: 180, need: 180, taken: 60 } })!.net > 0);
  // Nothing fits, whatever the way: there is nothing to ask.
  assert.ok(roadWorth({ now: { capacity: 180, need: 240, taken: 0 } })!.net < 0);
  // Hours to spare: it fits whatever the way.
  assert.ok(roadWorth({ now: { capacity: 360, need: 120, taken: 0 } })!.net < 0);
  assert.equal(roadWorth({ now: { capacity: 180, need: 180, taken: 60, travel: 20 } }), null); near(ROAD.chance.reduce((s, p) => s + p, 0), 1);
});
test('asked once, and the answer is counted from the page it is kept on', () => {
  const page = (id: string, at: string, text: string) => ({ id, kind: 'journal', title: '', text, at: new Date(at).toISOString(), links: [], src: 'El ile' }), of = (...items: ReturnType<typeof page>[]) => ({ items } as unknown as Profile), a = page('a', '2027-01-07T20:00', 'Selda pazar yürüyelim dedi. Üç saatim var. Demo için iki saat hazırlık lazım.'), t = +new Date('2027-01-07T22:00');
  const q = askRoad(choices(of(a), t)[0])!; assert.equal(q.text, 'Pazar günü yol ne kadar sürer?'); assert.equal(q.item, 'a');
  for (const [said, min] of [['20 dakika', 20], ['yirmi dakika.', 20], ['Gidiş dönüş kırk dakika sürüyor.', 40], ['yarım saat', 30]] as const) { const text = answer(q.text, said), c = choices(of(a, page('b', '2027-01-07T21:00', text)), t)[0]; assert.equal(c.now.travel, min, text); assert.equal(askRoad(c), null); }
  // Staying at home to rest has no way there.
  assert.equal(askRoad(choices(of({ ...a, text: 'Pazar üç saatim var. Dinlenmek istiyorum. Demo için iki saat hazırlık lazım.' }), t)[0]), null);
});
