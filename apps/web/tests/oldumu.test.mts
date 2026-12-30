/** What is asked about by itself and what is not any more (C190). Invented people. */
import assert from 'node:assert/strict';
import test from 'node:test';
const A = '../src/app/(village)/dashboard/';
const { unheard, heardOf, HEARD, fill } = await import(A + 'agenda.ts');
const { moot, owed } = await import(A + 'hinges.ts');
const { past, lineOf } = await import(A + 'past.ts');
const { holds } = await import(A + 'worlds.ts');
const { ahead } = await import(A + 'ahead.ts');
const at = (s: string) => +new Date(s), iso = (s: string) => new Date(s).toISOString();
const page = (id: string, s: string, text: string, x: object = {}) => ({ id, kind: 'journal', title: '', text, src: 'El ile', at: iso(s), links: [], analysis: 'done', ...x });
const plan = (id: string, title: string, s: string, x: object = {}) => ({ id, title, kind: 'meetings', text: title, src: 'El ile', at: iso(s), links: [], filled: true, day: true, state: 'olacak', from: ['g'], who: [], ...x });
const desk = (items: object[], x: object = {}) => ({ name: 'Defne', done: [], snooze: {}, items, ...x }) as never;

test('what had its hour and was not heard of is asked about, and not before it is over', () => {
  const p = desk([plan('a', "Pelin'le logo", '2026-12-30T14:00', { clock: true, long: 90 }), plan('b', 'Kira sözleşmesi', '2026-12-31T00:00')]);
  assert.equal(unheard(p, at('2026-12-30T15:00')), undefined);
  assert.equal(unheard(p, at('2026-12-30T15:31'))!.text, "“Pelin'le logo” oldu mu?");
  assert.equal(unheard(p, at('2026-12-31T17:00'))!.item, 'a', 'a day without an hour is not over before the evening');
  assert.equal(unheard(p, at('2026-12-31T18:30'))!.item, 'b');
  assert.equal(unheard(p, at('2027-01-09T09:00')), undefined, 'after a week it is let be');
  assert.equal(unheard(desk([plan('a', 'X', '2026-12-30T14:00', { clock: true })], { deaf: { ['soru.' + HEARD + 'a']: 1 } }), at('2026-12-30T20:00')), undefined);
  assert.equal(unheard(desk([plan('a', 'X', '2026-12-30T14:00', { clock: true, state: 'oldu' }), plan('c', 'Y', '2026-12-30T14:00', { clock: true, filled: undefined })]), at('2026-12-30T20:00')), undefined);
});
test('one press is a page like any other, and the record is what it says', () => {
  const said = 'Yarın saat ikide Pelin’le logo için buluşacağız.', first = fill(desk([page('g', '2026-12-29T20:00', said, { plans: [{ sort: 'gorusme', title: 'Pelin’le logo', quote: said, who: ['Pelin'], state: 'olacak', at: at('2026-12-30T14:00'), clock: true }] })]));
  const q = unheard(first, at('2026-12-30T19:00'))!; assert.ok(q);
  for (const [did, state] of [[true, 'oldu'], [false, 'olmadi']] as const) {
    const h = heardOf(first, q.id, did)!, p = fill({ ...first, items: [...first.items, page('u', '2026-12-30T19:00', h.text, { news: h.news })] } as never), n = p.items.filter((x: any) => x.filled && /logo/i.test(x.title));
    assert.equal(n.length, 1); assert.equal(n[0].state, state); assert.equal(unheard(p, at('2026-12-30T19:01')), undefined);
  }
});
const h = { id: 'k', ask: 'Banka kredi başvurunu onaylar mı?', a: { name: 'Kredi çıktı' }, b: { name: 'Kredi çıkmadı' } };
test('an open end somebody has spoken of since it was read is not asked again until it is read again', () => {
  const hinges = { at: at('2026-12-31T21:00'), of: 'x', list: [h] }, before = page('g1', '2026-12-31T20:00', 'Bankaya kredi başvurusu yaptım.'), with_ = (t: string) => desk([before, page('g2', '2027-01-02T20:00', t)], { hinges });
  assert.equal(moot(desk([before], { hinges }), h as never), false);
  assert.equal(moot(with_('Banka aradı, kredi çıkmış, çok sevindim.'), h as never), true);
  assert.equal(moot(with_('Bugün bankada sıra bekledim.'), h as never), false, 'one word of it is not it');
  assert.equal(moot(with_('Kardeşim geldi, balık yedik.'), h as never), false);
});
test('the second of two ends begins small, unless it is a name', () => {
  assert.equal(holds(h as never, 0.5).name, 'Kredi çıktı ya da kredi çıkmadı');
  assert.equal(holds({ ask: 'Umut mu gelecek, Selin mi?', a: { name: 'Umut' }, b: { name: 'Selin' } } as never, 0.5).name, 'Umut ya da Selin');
});
test('who they are is what the whole of it says, not what somebody of theirs is', () => {
  const told = past('Ben Defne, otuz bir yaşındayım, Eskişehir’de oturuyorum. Kardeşim Umut üniversitede okuyor, son sınıf. İki yıldır bir pastanede çalışıyorum.', 2026);
  assert.ok(!told.self.studies); assert.match(told.line, /31 yaşında/); assert.ok(!/öğrenci/.test(told.line), told.line);
  assert.match(lineOf(told, 2026, { works: true, studies: false, place: 'Mavi Fırın' }), /Mavi Fırın/);
  assert.match(lineOf(told, 2026, { works: false, studies: true, place: 'Mavi Fırın' }), /öğrenci/);
  const me = past('Yirmi iki yaşındayım, üniversite okuyorum, son sınıftayım.', 2026); assert.match(me.line, /öğrenci/);
});
