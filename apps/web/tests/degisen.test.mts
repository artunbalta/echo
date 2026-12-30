/** A meeting whose hour or day is another one now (C190): "this, and not that". Invented people. */
import assert from 'node:assert/strict';
import test from 'node:test';
const { moved, settle, ruled, fill } = await import('../src/app/(village)/dashboard/agenda.ts');
const at = (s: string) => +new Date(s), NOW = at('2026-12-30T21:00'); // a Wednesday
const open = [
  { ids: ['a'], about: "Yunus Emre'de dükkân bakmak", sort: 'gorusme' as const, at: at('2027-01-01T10:00'), clock: true as const, with: true as const, who: ['Serdar Bey'] },
  { ids: ['b'], about: 'Dişçi randevusu', sort: 'takvim' as const, at: at('2027-01-04T15:00'), clock: true as const },
  { ids: ['c'], about: "Pelin'le kahve", sort: 'gorusme' as const, at: at('2027-01-02T12:00'), with: true as const, who: ['Pelin'] },
  { ids: ['d'], about: 'Kendi dükkânını açmak', sort: 'hedef' as const },
];
const one = (text: string) => { const m = moved(text, NOW, open); assert.equal(m.length, 1, text + ' → ' + JSON.stringify(m)); return [m[0].of[0], new Date(m[0].at!).toString().slice(0, 21), !!m[0].clock]; };

test('the hour of what is ahead moves, whatever tense it is said in', () => {
  const to = (h: string) => ['a', 'Fri Jan 01 2027 ' + h, true];
  assert.deepEqual(one('Haa, cumadaki dükkân görüşmesi on değil on bir buçukta olmuş, Serdar Bey mesaj attı.'), to('11:30'));
  assert.deepEqual(one('Cuma günü saat onda değil on birde buluşuyormuşuz Serdar Bey’le.'), to('11:00'));
  assert.deepEqual(one('Dükkâna 10 değil 11.30’da bakacağız.'), to('11:30'));
  assert.deepEqual(one('Serdar Bey aradı, onda değil artık öğleden sonra ikide gösterecek.'), to('14:00'));
  assert.deepEqual(one('Serdar called, it is not at ten but at half past eleven on Friday.'), to('11:30'));
  assert.deepEqual(one('Friday with Serdar is at half past eleven, not ten.'), to('11:30'));
});
test('the day moves and the hour it had goes with it', () => {
  assert.deepEqual(one('Dişçi pazartesi değil salıymış.'), ['b', 'Tue Jan 05 2027 15:00', true]);
  assert.deepEqual(one("Pelin'le cumartesi değil pazar buluşuyoruz."), ['c', 'Sun Jan 03 2027 12:00', false]);
  assert.deepEqual(one('Dişçi pazartesi değil salı saat dörtte.'), ['b', 'Tue Jan 05 2027 16:00', true]);
});
test('what is not said of anything ahead moves nothing', () => {
  for (const t of ['Bugün iyi değil biraz daha kötüyüm.', 'Dün gece üçte değil dörtte yattım.', 'O benim değil Umut’un kitabı.', 'Kirası on değil on iki bin olmuş.', 'Otobüs onda değil on birde geldi.', 'Bu iş kolay değil, iki ay sürer.', 'Not bad but tired at ten.', 'Perşembe değil cuma iyi olurdu tatil için.'])
    assert.deepEqual(moved(t, NOW, open), [], t);
  assert.deepEqual(moved('Cumadaki dükkân görüşmesi on değil on bir buçukta olmuş.', NOW, []), []);
});
test('the second meeting the reader made of it goes, and the first stands at its new hour', () => {
  const text = 'Pelin’le buluştuk. Haa, cumadaki dükkân görüşmesi on değil on bir buçukta olmuş, Serdar Bey mesaj attı.', q = 'Haa, cumadaki dükkân görüşmesi on değil on bir buçukta olmuş, Serdar Bey mesaj attı.';
  const f = settle({ plans: [{ sort: 'gorusme', title: 'Dükkân görüşmesi', quote: q, who: ['Serdar'], state: 'oldu', at: at('2026-12-25T11:30'), clock: true }, { sort: 'gorusme', title: 'Pelin’le buluşma', quote: 'Pelin’le buluştuk.', who: ['Pelin'], state: 'oldu', at: at('2026-12-30T12:00') }], news: [] }, moved(text, NOW, open));
  assert.deepEqual(f.plans.map((p) => p.title), ['Pelin’le buluşma']); assert.equal(f.news.length, 1);
  const page = (id: string, s: string, t: string, x: object) => ({ id, kind: 'journal', title: '', text: t, src: 'El ile', at: new Date(s).toISOString(), links: [], analysis: 'done', ...x });
  const first = 'Cuma günü saat onda bir dükkâna bakmaya gideceğim, emlakçı Serdar Bey gösterecek.';
  const p0 = fill({ name: 'D', done: [], snooze: {}, items: [page('g1', '2026-12-29T20:00', first, { plans: [{ sort: 'gorusme', title: 'Dükkâna bakmak', quote: first, who: ['Serdar Bey'], state: 'olacak', at: at('2027-01-01T10:00'), clock: true }] })] } as never), id = p0.items.find((n) => n.filled)!.id;
  const p = fill({ ...p0, items: [...p0.items, page('g2', '2026-12-30T21:00', q, { news: moved(q, NOW, [{ ...open[0], ids: [id], about: 'Dükkâna bakmak' }]) })] } as never), all = p.items.filter((n) => n.filled);
  assert.equal(all.length, 1); assert.equal(+new Date(all[0].at), at('2027-01-01T11:30')); assert.equal(all[0].state, 'olacak'); assert.equal(all[0].clock, true);
});
test('before it is read, no second meeting is put down for it either', () => {
  assert.deepEqual(ruled({ text: 'Cuma günü toplantı onda değil on birde olacak.', at: new Date(NOW).toISOString() }, []), []);
});
test('the shop they want to open does not take the name of the one they work in', () => {
  const g = { id: 'g', kind: 'notes', story: true, title: 'Geçmişim', text: 'Bir pastanede çalışıyorum, adı Mavi Fırın. Kendi yerimi açmak istiyorum.', src: 'El ile', at: '2026-12-29T06:00:00Z', links: [], plans: [{ sort: 'proje', title: 'Mavi Fırın', quote: 'Kendi yerimi açmak istiyorum.', who: [], state: 'olacak' }, { sort: 'proje', title: 'Mavi Fırın’ın yeni menüsü', quote: 'Bir pastanede çalışıyorum, adı Mavi Fırın.', who: [], state: 'olacak' }] };
  const work = { id: 'w', kind: 'projects', derived: true, title: 'Mavi Fırın', text: 'çalıştığın pastane', src: 'El ile', at: g.at, links: [], aka: ['Mavi Fırın'] };
  assert.deepEqual(fill({ name: 'D', done: [], snooze: {}, items: [g, work] } as never).items.filter((n) => n.filled).map((n) => n.title), ['Mavi Fırın’ın yeni menüsü']);
});
test('what hangs on a name stands apart from it', () => {
  const q = 'Akşam Onur’la tartıştık.', p = fill({ name: 'D', done: [], snooze: {}, items: [{ id: 'g', kind: 'journal', title: '', text: q, src: 'El ile', at: new Date(NOW).toISOString(), links: [], analysis: 'done', plans: [{ sort: 'gorusme', title: 'Onurla tartışma', quote: q, who: ['Onur'], state: 'oldu', at: NOW }] }] } as never);
  assert.deepEqual(p.items.filter((n) => n.filled).map((n) => n.title), ["Onur'la tartışma"]);
});
