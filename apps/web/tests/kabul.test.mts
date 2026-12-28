/** The guide's own list of what may go wrong (11.4), one by one (C169). What needs a browser is in `research/kabul`. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { memory, back } = await import('../src/lib/desk/back.ts');
const { kept, opened, closed, turn, used } = await import('../src/lib/desk/keep.ts');
const { DESK } = await import('../src/lib/desk/plans.ts');
const { founded, joined: came, left, told, companyOf, relistened, placed } = await import('../src/lib/desk/company.ts');
const { joined, seen } = await import('../src/app/(village)/dashboard/joined.ts');
const { empty } = await import('../src/app/(village)/dashboard/memory.ts');
const { withoutItem, weave, nextUp, read } = await import('../src/app/(village)/dashboard/journal.ts');
const { added } = await import('../src/app/(village)/dashboard/card.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: sirket } = await import('../src/app/api/masa/sirket/route.ts');
const { POST: defter } = await import('../src/app/api/masa/defter/route.ts');
const { POST: oku } = await import('../src/app/api/masa/oku/route.ts');

type Desk = ReturnType<typeof empty>;
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), T0 = Date.UTC(2026, 10, 2, 9);
/** The same, as slow as a line is: everything asked of it takes a while, a writing longest. */
function slow() { const db = memory(), late = <A extends unknown[], R>(f: (...a: A) => Promise<R>, ms: number) => async (...a: A) => { await wait(ms * (0.5 + Math.random())); return f(...a); }; return { ...db, read: late(db.read, 8), count: late(db.count, 4), step: late(db.step, 4), hit: late(db.hit, 4), back: late(db.back, 4), list: late(db.list, 4), write: late(db.write, 60) }; }
const day = (id: string, text: string, more: object = {}) => ({ id, title: 'Gün', kind: 'journal' as const, text, src: 'El ile' as const, at: new Date(T0).toISOString(), links: ['me'], ...more });
const desk = (items: unknown[], updated: number, more: object = {}): Desk => ({ ...empty('Deniz'), items, updated, ...more }) as Desk;
const words = (p: Desk | null) => p!.items.map((n) => n.text).sort();

test('T02 two browsers write at the same moment: neither is lost, whichever comes first', async () => {
  for (let round = 0; round < 6; round++) {
    const db = slow(), id = 'kisi-' + round, first = desk([day('a', 'ilk')], 1); assert.equal((await kept(db, id, first, 0)).ok, true);
    const page = async (n: number) => {
      // What a page does: writes over what it saw, and where somebody else was before it, makes one of both and writes again.
      let own = desk([...first.items, day('u' + n, 'taslak ' + n)], 2 + n), rev = 1, base = seen(first);
      for (;;) { const r = await kept(db, id, own, rev); if (r.ok) return; const theirs = r.profile as Desk; own = joined(theirs, own, base)!; base = seen(theirs); rev = r.rev; }
    };
    await Promise.all([page(1), page(2), page(3)]); assert.deepEqual(words((await opened(db, id)).profile as Desk), ['ilk', 'taslak 1', 'taslak 2', 'taslak 3']);
  }
});
test('T02 the same desk sent twice, because no answer came, is there once', async () => {
  const db = memory(), p = desk([day('a', 'bir')], 1); assert.equal((await kept(db, 'x', p, 0)).ok, true); const again = await kept(db, 'x', p, 0); assert.equal(again.ok, false);
  assert.deepEqual(words(joined((again as { profile: Desk }).profile, p, undefined)), ['bir']);
});
test('T02 a writing that never came to its end holds nobody up for good', async () => {
  const db = memory(), real = db.write; await kept(db, 'x', desk([day('a', 'bir')], 1), 0); db.write = async () => { throw Error('line'); }; await assert.rejects(kept(db, 'x', desk([], 2), 1)); db.write = real;
  const at = await opened(db, 'x'); assert.deepEqual(words(at.profile as Desk), ['bir'], 'what stood stands'); assert.equal((await kept(db, 'x', desk([day('b', 'iki')], 3), at.rev)).ok, true); assert.deepEqual(words((await opened(db, 'x')).profile as Desk), ['iki']);
});
test('T02 told on the phone while the computer stood open: the story has both, and only what is new is still to be read', () => {
  const story = added({ id: 'u-gecmis', kind: 'notes', links: ['me'], story: true, title: 'Geçmişim', src: 'Ses', text: '', at: '' } as never, 'Rize’de doğdum.', undefined, T0), was = desk([{ ...story, at: new Date(T0).toISOString(), analysis: 'done', read: 7 }], 10), life = was.items[0];
  const phone = desk([{ ...added(life, 'Kardeşim Lale.', 'kim', T0 + 5000), analysis: 'done', links: ['me', 'p1'], ties: [{ a: 'me', b: 'p1', quote: 'Kardeşim Lale.' }] }, { id: 'p1', title: 'Lale', kind: 'people', text: 'kardeşin', src: 'Ses', at: '', links: [], derived: true }], 20);
  const computer = desk([{ ...added(life, 'Ebru sanatıyla uğraşıyorum.', undefined, T0 + 9000), analysis: 'pending', todo: ['Ebru sanatıyla uğraşıyorum.'] }], 30);
  for (const one of [joined(phone, computer, seen(was))!, joined(computer, phone, seen(was))!]) {
    const s = one.items.find((n) => n.story)!; assert.equal(s.text, 'Rize’de doğdum.\n\nKardeşim Lale.\n\nEbru sanatıyla uğraşıyorum.'); assert.deepEqual([s.analysis, s.read, s.todo], ['pending', 7, ['Ebru sanatıyla uğraşıyorum.']]); assert.ok(one.items.some((n) => n.id === 'p1') && s.ties!.length === 1);
  }
});
test('T17 erased on one side it does not come back from the other, with whoever was known only from it', () => {
  const lale = { id: 'p1', title: 'Lale', kind: 'people' as const, text: '', src: 'Ses' as const, at: '', links: [], derived: true }, was = desk([day('a', 'Lale ile yürüdük.', { links: ['me', 'p1'], autoLinks: ['p1'] }), day('b', 'Evde kaldım.'), lale], 10), phone = { ...withoutItem(was, 'a'), updated: 20 }, computer = { ...was, items: [day('c', 'Akşam yemeği yaptım.'), ...was.items], updated: 30 };
  assert.deepEqual(phone.items.map((n) => n.id), ['b']);
  for (const one of [joined(phone, computer, seen(was))!, joined(computer, phone, seen(was))!]) assert.deepEqual(one.items.map((n) => n.id).sort(), ['b', 'c']);
  assert.ok(joined(phone, computer)!.items.some((n) => n.id === 'a'), 'where it is not known what both held, nothing told is thrown away');
  // Put right on one side, and only opened on the other: the right one stands, though the other wrote last.
  const right = { ...was, items: was.items.map((n) => (n.id === 'b' ? { ...n, text: 'Evde çalıştım.' } : n)), updated: 20 }; assert.ok(words(joined(right, computer, seen(was))).includes('Evde çalıştım.'));
});
test('T02 whoever was met for the first time on both sides is one person', () => {
  const p = (id: string) => ({ id, title: 'Selin', kind: 'people' as const, text: '', src: 'Ses' as const, at: '', links: [], derived: true }), was = desk([], 1), a = desk([day('a', 'Selin geldi.', { links: ['me', 'x1'], ties: [{ a: 'me', b: 'x1', quote: 'q' }] }), p('x1')], 2), b = desk([day('b', 'Selin aradı.', { links: ['me', 'x2'], ties: [{ a: 'me', b: 'x2', quote: 'q' }] }), p('x2')], 3), one = joined(a, b, seen(was))!, who = one.items.filter((n) => n.kind === 'people');
  assert.equal(who.length, 1); for (const n of one.items.filter((x) => x.kind === 'journal')) assert.deepEqual([n.links.at(-1), n.ties![0].b], [who[0].id, who[0].id]);
});

const somebody = async (db: ReturnType<typeof memory>, name: string, mail: string) => (await db.create(mail, 'x', name)) as Exclude<Awaited<ReturnType<typeof db.create>>, string | null>;
test('T02 at one company two sayings of one person at once are two, and the same one sent again is one', async () => {
  const db = slow(), lale = await somebody(db, 'Lale Tuna', 'sirket-a@ornek.test'), c = await founded(db, lale, 'Nar', []), me = (await db.person(lale.id))!;
  await Promise.all(['bir', 'iki', 'üç'].map((t) => told(db, c, me, t, true))); await Promise.all([told(db, c, me, 'dört', true, undefined, 'ayni'), told(db, c, me, 'dört', true, undefined, 'ayni')]);
  assert.deepEqual((await companyOf(db, me))!.people[0].told.map((t) => t.text).sort(), ['bir', 'dört', 'iki', 'üç']);
});
test('T16 T17 whoever left while a sentence of theirs was on its way is not brought back by it', async () => {
  const db = slow(), lale = await somebody(db, 'Lale Tuna', 'sirket-b@ornek.test'), onur = await somebody(db, 'Onur Aksu', 'onur@ornek.test'), c = await founded(db, lale, 'Nar', []); await came(db, onur, c.code!, null, ''); const him = (await db.person(onur.id))!, both = (await companyOf(db, him))!; await told(db, both, him, 'Kalıp bitti.', true, undefined, 'soz1');
  // It is being read while he leaves; and somebody else's page listens to it once more.
  await left(db, c.id, onur.id); assert.equal(await told(db, both, him, 'Boya kaldı.', true), null); await relistened(db, both, onur.id, 'soz1', { from: ['soz1'], yes: '', no: '' }); await placed(db, both, him, onur.id, null, 'boya');
  assert.deepEqual(await db.list(`sirket/${c.id}/kisi`), [lale.id + '.json']);
  // At the very same moment, too.
  const back_ = (await db.person(onur.id))!; await db.change(onur.id, { company: null }); await came(db, back_, c.code!, null, ''); const now = (await companyOf(db, (await db.person(onur.id))!))!; await Promise.all([told(db, now, him, 'Son söz.', true), left(db, c.id, onur.id)]); assert.deepEqual(await db.list(`sirket/${c.id}/kisi`), [lale.id + '.json']);
});
test('T17 a desk that is closed while another browser writes to it stays closed', async () => {
  const db = slow(); await kept(db, 'x', desk([day('a', 'bir')], 1), 0); await Promise.all([kept(db, 'x', desk([day('b', 'iki')], 2), 1), wait(3).then(() => closed(db, 'x'))]); assert.equal(await db.read('kisi/x.json'), null);
});

test('T15 the last listening is had once, by whoever is first; what failed is given back whole', async () => {
  const db = slow(), who = await somebody(db, 'K', 'k@ornek.test'), most = DESK.free.credits!; for (let i = 1; i < most; i++) await turn(db, who, true);
  const two = await Promise.all([turn(db, who, true, Date.now(), 40, 'Telefonda anlattığım.'), turn(db, who, true, Date.now(), 40, 'Bilgisayarda anlattığım.')]); assert.equal(two.filter((t) => t.ok).length, 1); assert.equal(await used(db, who), most);
  const back1 = await somebody(db, 'L', 'l@ornek.test'), four = await Promise.all([1, 2, 3, 4].map((i) => turn(db, back1, true, Date.now(), 40, 'söz ' + i))); assert.equal(await used(db, back1), 4); await Promise.all(four.map((t) => t.ok && t.giveBack())); assert.equal(await used(db, back1), 0);
});
test('T15 one telling read by two browsers is paid once', async () => {
  const db = slow(), who = await somebody(db, 'M', 'm@ornek.test'), at = Date.now(), text = 'Bugün Derin’le kahve içtik.', two = await Promise.all([turn(db, who, true, at, 40, text), turn(db, who, true, at, 40, text)]); assert.ok(two.every((t) => t.ok)); assert.equal(await used(db, who), 1);
  // The line dropped before the answer was here: read once more, and not paid once more.
  assert.equal((await turn(db, who, true, at, 40, text)).ok, true); assert.equal(await used(db, who), 1); assert.equal((await turn(db, who, true, at, 40, text + ' Sonra eve döndüm.')).ok, true); assert.equal(await used(db, who), 2);
  // Failed before anybody had it, it is as if it had not been asked.
  const l = await turn(db, who, true, at, 40, 'yarım'); assert.ok(l.ok); await l.giveBack(); assert.equal(await used(db, who), 2); await turn(db, who, true, at, 40, 'yarım'); assert.equal(await used(db, who), 3);
});

const { ruled, fill } = await import('../src/app/(village)/dashboard/agenda.ts');
const { glance, met } = await import('../src/app/(village)/dashboard/journal.ts');
const { rename, drop } = await import('../src/app/(village)/dashboard/card.ts');
const { choices } = await import('../src/app/(village)/dashboard/choice.ts');
const { moves } = await import('../src/app/(village)/dashboard/move.ts');
const { when } = await import('../src/app/(village)/dashboard/when.ts');
const NOW = Date.UTC(2026, 11, 27, 18), DAY = 864e5;
/** A desk told these one a day, up to yesterday, as the rules alone hear them. */
function telling(texts: string[], now = NOW): Desk {
  let p = desk([], 1); texts.forEach((text, i) => { const n = { ...day('g' + i, text), at: new Date(now - (texts.length - i) * DAY).toISOString(), analysis: 'done' as const, autoTitle: true } as Desk['items'][number]; n.plans = ruled(n, p.items.filter((x) => x.kind === 'people').map((x) => x.title)) as never; p = { ...p, items: [n, ...p.items] }; p = weave(p, p.items.find((x) => x.id === n.id)!, glance(n, text, met(p, n)), [], true); }); return fill(p);
}
test('T03 "I did not go to Oxford, I am thinking of applying" is no move and no school of theirs', () => {
  for (const said of ['Oxford’a geçmedim, başvurmayı düşünüyorum.', "Oxford'a geçmedim, başvurmayı düşünüyorum"]) {
    const p = telling([said]); assert.equal(moves(p, NOW, 'İstanbul').length, 0); const page = p.items.find((n) => n.kind === 'journal')!; assert.ok(!(page.ties ?? []).some((t) => /oku|öğrenci|taşın|yaşı/i.test(t.as ?? '')), JSON.stringify(page.ties)); assert.ok(!p.items.some((n) => n.state === 'oldu'));
  }
});
test('T03 "again" is asked only where somebody said it', async () => {
  const { readAsks } = await import('../src/app/api/dashboard/mind.ts'), of = async (text: string, row: string, facts: string[] = []) => (await readAsks(text, facts, [], async (_: string, turns: string[]) => (/Sorular:/.test(turns.at(-1)!) ? '1 | - | yok' : row))).asks[0];
  const row = "karar | Oxford | Oxford'a geçmedi, yeniden başvurmayı düşünüyor | açık | Oxford'a yeniden başvurmaya karar verdin mi?";
  assert.deepEqual(await of("Oxford'a geçmedim, başvurmayı düşünüyorum.", row), { text: "Oxford'a başvurmaya karar verdin mi?", why: "Oxford'a geçmedi, başvurmayı düşünüyor." });
  assert.equal((await of("Oxford'a yeniden başvurmayı düşünüyorum.", row)).text, "Oxford'a yeniden başvurmaya karar verdin mi?");
});
test('T04 somebody heard wrong is put right everywhere at once: on the map, in what they had taken on, in the hours it left', () => {
  const p = telling(['Mert burada, pazar yürüyelim dedi. Üç saatim var. Pazartesi demosu için üç saat hazırlık lazım.', 'Ece hazırlığın bir saatini üstlendi.']), ece = p.items.find((n) => n.title === 'Ece')!, on = (q: Desk) => JSON.stringify(choices(q, NOW)); assert.ok(ece && on(p).includes('Ece'));
  const q = fill(rename(p, ece.id, 'Elif')); assert.ok(!JSON.stringify(q.items.map((n) => [n.title, n.text])).includes('Ece') && !on(q).includes('Ece') && on(q).includes('Elif'));
  const taken = (x: Desk) => choices(x, NOW).flatMap((c) => c.hangs ?? []).filter((h) => h.who === 'Ece' || h.who === 'Elif').length; assert.ok(taken(q) >= 1);
  // The same where a reader heard it: what she took over, what it asked, and the meeting with her, whose day was put right by hand and which has been.
  const at = NOW - DAY, read = fill({ ...p, items: [{ ...day('g3', 'Ece ile konuştuk, güzel geçti.'), at: new Date(NOW).toISOString(), news: [{ of: ['u-p.g2.gorusme.ece-gorusme'], about: 'Ece ile görüşme', state: 'oldu', quote: 'Ece ile konuştuk, güzel geçti.' }] }, { ...day('g2', 'Pazartesi Ece ile görüşeceğim.'), at: new Date(at).toISOString(), plans: [{ sort: 'gorusme', title: 'Ece ile görüşme', quote: 'Pazartesi Ece ile görüşeceğim.', who: ['Ece'], state: 'olacak', at: at + 2 * DAY }], asks: [{ id: 's1', text: 'Ece ile nereden tanışıyorsunuz?', why: '', at }] }, ...p.items.map((n) => (n.id === 'g1' ? { ...n, hours: [{ part: 'taken', min: 60, who: 'Ece', quote: 'Ece hazırlığın bir saatini üstlendi.' }] } : n))] } as Desk), meeting = (x: Desk) => x.items.find((n) => n.kind === 'meetings'); assert.equal(meeting(read)?.state, 'oldu', JSON.stringify(meeting(read)));
  const hand = fill({ ...read, items: read.items.map((n) => (n.kind === 'meetings' ? { ...n, named: true, title: 'Kahve', moved: true, at: new Date(at + 3 * DAY).toISOString(), day: true } : n)) } as Desk), other = fill(rename(hand, ece.id, 'Elif')); assert.deepEqual([taken(read), taken(other)], [1, 1]);
  assert.deepEqual([meeting(other)?.state, meeting(other)?.title, meeting(other)?.at], ['oldu', 'Kahve', meeting(hand)?.at]); assert.ok(!JSON.stringify(other.items.map((n) => [n.title, n.text, n.asks, n.hours, n.who])).includes('Ece'));
  const nobody = fill(drop(read, ece.id)); assert.deepEqual([taken(nobody), meeting(nobody), nobody.items.find((n) => n.id === 'g2')!.asks], [0, undefined, []]);
  const gone = fill(drop(p, ece.id)); assert.equal(taken(gone), 0, 'whoever it was not has taken nothing on'); assert.ok(!gone.items.some((n) => n.kind === 'people' && n.title === 'Ece'));
});
test('T08 a rival that found money, or brought something out, takes nothing from them and gives them nothing', () => {
  const before = telling(['Bugün randevu ekranını bitirdik.']), own = (p: Desk) => p.items.filter((n) => ['goals', 'decisions', 'events', 'meetings', 'ideas'].includes(n.kind)).map((n) => n.title).sort();
  for (const said of ['Rakibimiz Kuzey Yazılım beş milyon dolar yatırım aldı.', 'Rakibimiz Kuzey Yazılım yeni bir randevu uygulaması çıkardı.']) { const p = telling(['Bugün randevu ekranını bitirdik.', said]); assert.deepEqual(own(p), own(before), said); assert.equal(moves(p, NOW, 'İstanbul').length, 0); }
});
test('T12 T13 the clocks go forward and back, a month ends, a year has a day more: a day said is that day, at that hour', () => {
  const was = process.env.TZ;
  try {
    for (const tz of ['Europe/London', 'America/New_York', 'Europe/Istanbul', 'Australia/Sydney']) {
      process.env.TZ = tz; const at = (y: number, m: number, d: number, h = 20) => +new Date(y, m - 1, d, h), says = (w: string, from: number, back = false) => { const r = when(w, from, back)!, d = new Date(r.at); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), ...(r.clock ? [d.getHours(), d.getMinutes()] : [])].join('-') + (r.clock || d.getHours() === 12 ? '' : ' saat ' + d.getHours()); };
      // The nights the clocks change in London, New York and Sydney in 2027.
      for (const [m, d] of [[3, 27], [10, 30], [3, 13], [11, 6], [4, 3], [10, 2]]) { const from = at(2027, m, d), on = (n: number) => { const x = new Date(2027, m - 1, d + n); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; }; assert.equal(says('yarın', from), on(1)); assert.equal(says('yarın üçte', from), on(1) + '-15-0'); assert.equal(says('yarın sabah dokuzda', from), on(1) + '-9-0'); assert.equal(says('iki gün sonra', from), on(2)); assert.equal(says('üç hafta sonra', from), on(21)); assert.equal(says('dün', at(2027, m, d + 2), true), on(1)); }
      assert.equal(says('bir ay sonra', at(2027, 1, 31)), '2027-2-28'); assert.equal(says('bir ay sonra', at(2028, 1, 31)), '2028-2-29'); assert.equal(says('seneye', at(2028, 2, 29)), '2029-2-28'); assert.equal(says('ayın 31’inde', at(2027, 4, 10)), '2027-5-31'); assert.equal(says('ayın 30’unda', at(2027, 1, 31)), '2027-3-30'); assert.equal(says('ay sonunda', at(2028, 2, 3)), '2028-2-29'); assert.equal(says('yarın', at(2028, 2, 28)), '2028-2-29'); assert.equal(says('yarın', at(2027, 2, 28)), '2027-3-1'); assert.equal(says('yarın', at(2026, 12, 31)), '2027-1-1');
      assert.equal(says('29 Şubat', at(2026, 12, 27)), '2028-2-29'); assert.equal(says('29 Şubat', at(2026, 12, 27), true), '2024-2-29'); const none = when('31 Nisan', at(2027, 1, 5))!; assert.deepEqual([new Date(none.at).getMonth(), none.day], [3, false], 'there is no such day, so only the month was said');
      const p = telling(['Selin ile görüştüm.'], at(2027, 3, 29)); for (const n of p.items.filter((x) => x.kind === 'meetings')) assert.equal(new Date(n.at).getDate(), 28);
    }
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});

const { honest, hollow, parroted } = await import('../src/app/(village)/dashboard/ear.ts');
test('T01 what a listener writes for a silence, a fan, a keyboard or a song is nobody’s words', () => {
  // What the same model wrote on 27 December 2026 for seven sounds without a word in them, alone and with three names told to it.
  const names = ['Derin', 'Moda', 'Selin']; for (const [s, n] of [['Altyazı M.K.', 8], ['İzlediğiniz için teşekkür ederim.', 15], ['Müzik', 12], ['Amin, Moda, Selin.', 15]] as const) { const t = honest(s); assert.ok(!t || parroted(t, names) || hollow(t, names, n), s); }
  // Said, they are an answer; and a few real words in a loud place are never thrown away.
  for (const [s, n] of [['Müzik.', 1.2], ['Derin, Selin.', 2.1], ['Moda’da Selin.', 3], ['Bugün çok yorgunum.', 15], ['Selin geldi.', 12]] as const) assert.ok(!hollow(s, names, n) && !parroted(s, names) && honest(s), s);
});

const asks = (body: unknown, jar = '', at = '/api/masa', ip = '10.7.0.1') => new Request('http://masa.test' + at, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(jar ? { cookie: jar } : {}) }, body: JSON.stringify(body) }), jarOf = (r: Response) => r.headers.get('set-cookie')?.split(';')[0] ?? '';
test('T18 T19 reading has an end for one person and for everybody, and past it what was told is kept', async () => {
  const db = memory(), a = await somebody(db, 'A', 'cok@ornek.test'), b = { ...(await somebody(db, 'B', 'az@ornek.test')), plan: 'pro' as const }, at = Date.UTC(2027, 0, 5), was = process.env.FORENOD_DAILY_READS; process.env.FORENOD_DAILY_READS = '300';
  try {
    let n = 0; while (n < 1000 && (await turn(db, b, false, at)).ok) n++; assert.equal(n, 240, 'an hour of one person'); let all = n; for (const who of [a, b]) for (let i = 0; i < 100; i++) if ((await turn(db, who, false, at + 3_600_000)).ok) all++; assert.ok(all < 300, 'a day of everybody'); assert.deepEqual(await turn(db, a, true, at + 7_200_000), { ok: false, why: 'yogun' }); assert.equal(await used(db, a, at), 0, 'and it is not counted as heard');
    assert.equal((await turn(db, b, true, at + DAY)).ok, true, 'the next day it is read');
  } finally { if (was === undefined) delete process.env.FORENOD_DAILY_READS; else process.env.FORENOD_DAILY_READS = was; }
  // With no reader at all the desk is opened, written and kept as before.
  const r = await masa(asks({ op: 'kayit', mail: 'okuyucusuz@ornek.test', name: 'Deniz Er', password: 'uzun-sifre-1' }, '', undefined, '10.7.0.2')), jar = jarOf(r); assert.equal(((await r.json()) as { me: { reader: boolean } }).me.reader, false); assert.equal((await oku(asks({ text: 'Bugün iyiydi.' }, jar, '/api/masa/oku?source=anla'))).status, 503);
  assert.equal((await defter(asks({ op: 'yaz', profile: desk([day('a', 'Bugün iyiydi.')], 1), rev: 0 }, jar, '/api/masa/defter'))).status, 200);
});
test('T19 two pages waiting are read one after the other, each once, also while a third is being told', async () => {
  const g = globalThis as unknown as { location?: unknown; fetch: unknown }, was = [g.location, g.fetch] as const, asked: string[] = []; g.location = { hostname: 'localhost' };
  g.fetch = async (_: string, o: { body: string; signal?: AbortSignal }) => {
    const b = JSON.parse(o.body) as { text: string; things?: unknown; today?: unknown; facts?: unknown }, kind = _.split('=')[1]; await wait(4); if (o.signal?.aborted) throw Error('left'); if (kind === 'gercek') return Response.json({ marks: [] }); if (kind === 'defter') return Response.json({ news: [], plans: [], hours: [] }); if (kind === 'sor') return Response.json({ asks: [], closed: [] });
    if (!b.things) { asked.push(b.text); const name = b.text.split(' ')[0]; return Response.json({ things: [{ name, sort: 'kisi', as: [name], who: '' }] }); } return Response.json({ ties: [], seats: {}, homes: [] });
  };
  try {
    // As the page does it: whenever something is written down it is looked at again whose turn it is, and whoever was being read is left if it is not theirs.
    const at = (h: number) => new Date(T0 + h * 3_600_000).toISOString(); let p = desk([day('b', 'Lara ile tiyatroya gittim.', { at: at(1), analysis: 'pending' }), day('a', 'Bora ile sergi konuştuk.', { at: at(0), analysis: 'pending' })], 1), on = '', ctl = new AbortController(), begun = 0;
    const look = (now: Desk) => { p = now; const n = nextUp(p.items), id = n?.id ?? ''; if (id === on) return; ctl.abort(); on = id; if (!n || ++begun > 12) return; const own = (ctl = new AbortController()); void read(() => p, n.id, own.signal, (x) => { if (!own.signal.aborted) look(x); }); };
    look(p); await wait(15); look({ ...p, items: [day('c', 'Efe ile maça gittik.', { at: at(2), analysis: 'pending' }), ...p.items] } as Desk); for (let i = 0; i < 100 && nextUp(p.items); i++) await wait(10);
    assert.equal(nextUp(p.items), undefined, 'all of it is read'); assert.deepEqual(asked, ['Bora ile sergi konuştuk.', 'Lara ile tiyatroya gittim.', 'Efe ile maça gittik.']); assert.equal(begun, 3); assert.deepEqual(p.items.filter((n) => n.kind === 'people').map((n) => n.title).sort(), ['Bora', 'Efe', 'Lara']);
  } finally { [g.location, g.fetch] = was; }
});
test('T20 with nothing left to be listened to, all that is theirs is still theirs: to read, put right, carry away, leave and erase', async () => {
  const r = await masa(asks({ op: 'kayit', mail: 'bitti@ornek.test', name: 'Deniz Er', password: 'uzun-sifre-1' }, '', undefined, '10.7.0.3')), jar = jarOf(r), db = back()!, id = ((await r.json()) as { me: { id: string } }).me.id, who = (await db.person(id))!; for (let i = 0; i < DESK.free.credits!; i++) await turn(db, who, true); assert.equal((await turn(db, who, true)).ok, false);
  const far = async (body: object) => { const x = await defter(asks(body, jar, '/api/masa/defter')); return [x.status, (await x.json()) as { rev: number; profile: Desk }] as const; };
  const [ok, { rev }] = await far({ op: 'yaz', profile: telling(['Ece hazırlığın bir saatini üstlendi, sonra Ece ile konuştuk.']), rev: 0 }); assert.equal(ok, 200); const [, { profile }] = await far({ op: 'oku' }), ece = profile.items.find((n) => n.title === 'Ece')!; assert.ok(ece);
  assert.equal((await far({ op: 'yaz', profile: rename(profile, ece.id, 'Elif'), rev }))[0], 200); const [, right] = await far({ op: 'oku' }); assert.ok(right.profile.items.some((n) => n.title === 'Elif')); assert.equal((await far({ op: 'yaz', profile: withoutItem(right.profile, 'g0'), rev: right.rev }))[0], 200); assert.ok(!(await far({ op: 'oku' }))[1].profile.items.some((n) => n.id === 'g0'));
  assert.equal((await masa(asks({ op: 'ad', name: 'Deniz Erol' }, jar))).status, 200); assert.equal((await masa(asks({ op: 'sil', password: 'uzun-sifre-1' }, jar))).status, 200); assert.equal(await db.person(id), null); assert.equal((await opened(db, id)).profile, null);
});
