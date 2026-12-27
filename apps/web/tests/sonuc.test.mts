/** Whether the sums came true (C158): what was said before the end was told, beside the end. */
import assert from 'node:assert/strict';
import test from 'node:test';
const { settled } = await import('../src/app/(village)/dashboard/settle.ts');
const { empty } = await import('../src/app/(village)/dashboard/memory.ts');
const day = (d: number, h = 19) => new Date(2027, 0, d, h).toISOString();
const page = (id: string, text: string, at: string) => ({ id, title: 'Günlük', kind: 'journal' as const, text, at, src: 'El ile' as const, links: ['me'], analysis: 'done' as const });
/** Friday: three hours, three hours of work, and a walk on Sunday. */
const FOUR = page('g4', 'Mert burada, pazar yürüyelim dedi. Üç saatim var. Pazartesi demosu için üç saat hazırlık lazım.', day(8)), HELP = page('g5', 'Selin hazırlığın bir saatini üstlendi.', day(9));
const KNOWN = page('g2', 'Mert ve Selin, okuldan arkadaşlarım.', day(5));
const desk = (...items: ReturnType<typeof page>[]) => ({ ...empty('Deniz'), items: [KNOWN, ...items].reverse() }), now = Date.parse(day(14)), of = (...items: ReturnType<typeof page>[]) => settled(desk(...items), now).map((s) => [s.min, s.short, s.did, s.hit]);

test('nothing is said of a choice nobody told the end of', () => { assert.deepEqual(of(FOUR), []); assert.deepEqual(of(FOUR, HELP, page('x', 'Bugün hava çok güzeldi, kitap okudum.', day(11))), []); });
test('an hour of walking and an hour taken over: it said that it fits, and it did', () => assert.deepEqual(of(FOUR, HELP, page('x', "Mert'le bir saat yürüdük. Demo hazırlığı da yetişti.", day(10, 22))), [[60, 0, true, true]]));
test('two hours of it: it said an hour short, and it was not done', () => assert.deepEqual(of(FOUR, HELP, page('x', "Mert'le iki saat yürüdük. Hazırlığı bitiremedim.", day(10, 22))), [[120, 60, false, true]]));
test('where it was wrong it says so', () => assert.deepEqual(of(FOUR, page('x', "Mert'le iki saat yürüdük ama hazırlık bitti.", day(10, 22))), [[120, 120, true, false]]));
test('they did not go, and the work was done', () => assert.deepEqual(of(FOUR, page('x', "Mert'le yürüyüşe gitmedim. Hazırlığı bitirdim.", day(10, 22))), [[0, 0, true, true]]));
test('where it is not said which way was gone and it would have mattered, nothing is counted', () => { assert.deepEqual(of(FOUR, page('x', 'Demo hazırlığı bitti.', day(10, 22))), []); });
test('what is told with the end cannot help the sums', () => {
  // The page that tells the end also says that Selin had taken an hour of it over: before that page nobody knew, and the sums had said an hour short.
  assert.deepEqual(of(FOUR, page('x', "Selin hazırlığın bir saatini üstlendi. Mert'le bir saat yürüdük. Hazırlık bitti.", day(10, 22))), [[60, 60, true, false]]);
});
test('what is told before the day is a plan and not its end', () => assert.deepEqual(of(FOUR, page('x', 'Hazırlık bitti.', day(9, 12))), []));
