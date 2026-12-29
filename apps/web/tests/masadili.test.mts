import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.TZ = 'Europe/Istanbul';
/** The desk in English (C186). What it says in Turkish is held by every other test in this folder: none of them sets this. */
(globalThis as { deskTongue?: string }).deskTongue = 'en';
const D = '../src/app/(village)/dashboard/', load = (f: string) => import(D + f + '.ts');
const { tongue, either } = await load('tongue'), { worded, strange, learn, learnt, teach } = await load('words'), { ours, heardAs } = await load('wrote'), { undotted, unsaidIn, untaught } = await load('taught'), { heldTo, readEnglish } = await import('../src/app/api/dashboard/tongue.ts');
const { STOP, SENTENCE } = await load('stops'), { aboutIn, factsIn } = await load('toldIn'), { past } = await load('past'), { found } = await load('found'), { when } = await load('when'), { dwell } = await load('atlas'), { tongueOf, ownTongue, keepTongue } = await load('tongueOf');
const TURKISH = /[çğışöüÇĞİŞÖÜ]/;

test('the desk speaks one language for a whole page', () => { assert.equal(tongue(), 'en'); assert.equal(either('desk', 'masa'), 'desk'); });

test('a word of ours is shown in English, a word of theirs as it was written', () => {
  learn(undefined); assert.equal(worded('annen'), 'your mother'); assert.equal(worded('Marcus'), 'Marcus'); assert.equal(strange('annen'), false); assert.equal(strange('Toprak sensörleri tezi'), true);
  teach({ 'Toprak sensörleri tezi': 'Soil sensors thesis' }); assert.equal(worded('Toprak sensörleri tezi'), 'Soil sensors thesis'); assert.equal(strange('Toprak sensörleri tezi'), false); assert.deepEqual(Object.keys(learnt()!), ['Toprak sensörleri tezi']);
  // Half of it known is not known: it was shown as "your spouse, elektrik mühendisi".
  assert.equal(strange('annen, elektrik mühendisi'), true);
  // Turkish does not say husband or wife, so it is asked for once, and what comes back is what stands.
  assert.equal(strange('eşin'), true); assert.ok(!TURKISH.test(worded('eşin'))); teach({ 'eşin': 'your husband' }); assert.equal(worded('eşin'), 'your husband'); assert.equal(strange('eşin'), false);
  assert.equal(strange('Will you get into the program at Duke?'), false, 'what is English already is not sent'); learn(undefined);
});
test('only what the desk wrote is put into English, never a sentence of theirs', () => {
  const own = 'I met iris. Kursa yazıldım ve çok sevindim.', a = { things: [{ name: 'Kurs kaydı', who: 'tanıdığın biri', as: ['Kursa yazıldım'] }], ties: [{ how: 'arkadaşın', quote: 'Kursa yazıldım ve çok sevindim.' }] };
  const l = unsaidIn(a, own); assert.ok(l.includes('Kurs kaydı')); assert.ok(!l.some((x: string) => own.includes(x)));
});
test('a name written small comes back without the Turkish dot', () => {
  assert.deepEqual(undotted({ a: ['İris', 'İzmir', 'İlk gün'] }, 'My friend iris lives in İzmir.'), { a: ['Iris', 'İzmir', 'İlk gün'] });
});
test('what came back is held to its number, and what did not stays as it was', async () => {
  assert.deepEqual(heldTo('1 | your sister\n3 | Third — line\n9 | none\nchat', ['a', 'b', 'c']), ['your sister', null, 'Third, line']);
  assert.deepEqual(heldTo('1 | ' + 'x'.repeat(200), ['kısa']), [null], 'a line grown long is not a translation');
  let asked = 0; assert.deepEqual(await readEnglish([], 'x', async () => { asked++; return ''; }), { said: [] }); assert.equal(asked, 0);
});

test('a sentence does not end after Dr.', () => {
  const t = 'My boss is Dr. Patel. I like her! Danışmanım Prof. Ada Kaya. Bu 3.5 sürdü.', l = ['My boss is Dr. Patel.', 'I like her!', 'Danışmanım Prof. Ada Kaya.', 'Bu 3.5 sürdü.'];
  assert.deepEqual(t.split(STOP), l); assert.deepEqual([...t.matchAll(SENTENCE)].map((m) => m[0]), l);
});
test('a life told in English is sorted by what each sentence is about', () => {
  for (const [s, want] of Object.entries({ 'I grew up in Toledo.': 'kok', "Hi, I'm Tessa.": 'kok', 'My best friend is Bree.': 'kim', 'I studied biology at Ohio State.': 'okul', 'I work at a lab.': 'is', "I'm trying to save money.": 'istek', "I'd love to open a bakery.": 'istek', "I'm scared I'll fail it again.": 'zor', "I can't sleep.": 'zor', "I'm not worried about it, I work a lot.": 'is' })) assert.equal(aboutIn(s), want, s);
  const f = factsIn(["I'm twenty four and I live in Columbus, Ohio, with my roommate.", "I've been working as a lab technician at a hospital.", "I've been seeing Marcus for eight months."], 2026); assert.deepEqual(f.self, { born: 2002, city: 'Columbus', works: true, love: true, home: false }); assert.equal(f.job, 'lab technician');
  assert.equal(factsIn(["I'm 30 minutes away.", 'I ran five miles.'], 2026).self.born, undefined);
  const p = past("I'm thirty one and I live in Lagos. I'm scared I'll fail the exam. I'd love to have more time.", 2026); assert.equal(p.line, 'aged 31 · Lagos'); assert.equal(p.hard.length, 1); assert.ok(p.heard.zor && p.heard.istek);
});
test('a day written in figures is that day, and never an hour of today', () => {
  const at = +new Date('2026-12-29T09:00'), day = (s: string) => { const w = when(s, at); return w ? new Date(w.at).toLocaleDateString('sv') + (w.clock ? ' ' + new Date(w.at).toTimeString().slice(0, 5) : '') : null; };
  for (const [s, want] of Object.entries({ 'on 3/14': '2027-03-14', "14/3'te sınavım var": '2027-03-14', '15.03.2027': '2027-03-15', '15/3 saat 14.30': '2027-03-15 14:30', 'by 2027-02-01': '2027-02-01', 'on 1/15 at 3pm': '2027-01-15 15:00', 'saat 14.30': '2026-12-29 14:30' })) assert.equal(day(s), want, s);
  for (const s of ['I am on call 24/7', 'on 3/4', 'on 03/04/2027', '1/2 cup', 'mortgage 15/16']) assert.equal(day(s), null, s);
});
test('a town the list does not know stays the place they live in, and no country is put in its stead', () => {
  const u = { things: [{ name: 'Springbrook', sort: 'yer', as: ['Springbrook'], who: '' }, { name: 'Ruhi', sort: 'kisi', as: ['Ruhi'], who: '' }], ties: [] }, d = dwell(u, [{ who: 'ben', place: 'Amerika', town: 'Springbrook', why: 'I live in Springbrook.' }, { who: 'Ruhi', place: 'Amerika', town: 'Springbrook', why: 'So does Ruhi.' }]);
  assert.deepEqual(d.things.map((t: { name: string }) => t.name), ['Springbrook', 'Ruhi']); assert.deepEqual(d.ties.map((t: { a: string; b: string }) => t.a + '>' + t.b), ['ben>Springbrook', 'Ruhi>Springbrook']);
});

test('what the desk writes for a company in English is heard as it was meant', async () => {
  for (const [en, tr] of Object.entries({ 'We promised Liman Otel for 7 January.': 'Liman Otel teslimi 7 Ocak, söz verdik.', 'I can give 5 hours a day.': 'Günde 5 saat ayırabiliyorum.', 'I am not free on 6 January between 14.00 and 15.00.': '6 Ocak 14.00-15.00 arasında uygun değilim.', 'We accepted the extra for Liman Otel, it is in the same delivery.': 'Liman Otel ekini kabul ettik, aynı teslime giriyor.', 'We will deliver the extra for Liman Otel apart.': 'Liman Otel ekini ayrı teslim edeceğiz.' })) assert.equal(ours(en), tr, en);
  assert.equal(ours('It rained all day.'), 'It rained all day.'); assert.equal(heardAs('It rained all day.'), null);
  const h = heardAs('Long day. I can give half an hour a day.')!; assert.equal(h.back('Günde yarım saat ayırabiliyorum.'), 'I can give half an hour a day.');
  const { exampleFirm } = await load('mates'), { ledger, view } = await load('deals'), { decision, unsure, asks: _ } = await load('dealsays'), { sentence } = await load('busy'), now = Date.parse('2026-12-29T09:00:00'), c = exampleFirm(now), L = ledger(c, now), d = L.deals[0], v = view(L, c, d.id, now)!;
  // The same company and the same days as in Turkish (`mates.test.mts` and `teslim.test.mts` hold those).
  assert.deepEqual(Object.fromEntries(v.ways.map((w: { id: string; end: { day: string } }) => [w.id, w.end.day])), { simdi: '2027-01-06', ek: '2027-01-07', konus: '2027-01-06', ayri: '2027-01-06' });
  for (const w of v.ways) { const said = decision(v, w); if (said) assert.notEqual(ours(said.text), said.text, said.text); }
  for (const m of c.people) for (const u of unsure(L, c, d, m.id)) if (u.fix) assert.notEqual(ours(u.fix), u.fix, u.fix);
  assert.notEqual(ours(sentence(now)), sentence(now));
});

test('every study and every piece of news has its English', () => {
  const b = JSON.parse(readFileSync(new URL('../public/life/yol.json', import.meta.url), 'utf8')) as { papers: { cards: { say: string; who: string }[] }; news: { items: { say: string }[] } };
  for (const s of [...b.papers.cards.flatMap((c) => [c.say, c.who]), ...b.news.items.map((n) => n.say)]) { const en = found(s); assert.notEqual(en, s, s); assert.ok(!TURKISH.test(en.replace('TÜBİTAK', '')), en); }
});

test('the language is the desk’s own, and the site’s only where nothing was told yet', async () => {
  const kept = new Map<string, string>(); (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const says = (profile: unknown) => async () => Response.json({ profile }), never = async () => { throw Error('not asked'); }, item = { id: 'a' };
  assert.equal(ownTongue({ items: [item] }), 'tr', 'whoever told something before there was a choice told it to a Turkish desk'); assert.equal(ownTongue({ items: [] }), undefined); assert.equal(ownTongue({ lang: 'en', items: [item] }), 'en');
  assert.equal(await tongueOf(null, 'en', never), 'en'); assert.equal(await tongueOf('eski', 'en', says({ items: [item] })), 'tr'); assert.equal(await tongueOf('eski', 'en', never), 'tr', 'known in this browser from then on');
  assert.equal(await tongueOf('yeni', 'en', says({ items: [] })), 'en'); assert.equal(await tongueOf('oteki', 'tr', says({ lang: 'en', items: [item] })), 'en');
  keepTongue('oteki', 'tr'); assert.equal(await tongueOf('oteki', 'en', never), 'tr'); assert.equal(await tongueOf('kopuk', 'en', async () => { throw Error('no line'); }), 'en');
});
test('a Turkish title on an English desk is found and asked for, and what they told is not', () => {
  learn(undefined); const p = { name: 'Tessa', items: [{ id: 'g', kind: 'goals', title: 'Beş bin dolar biriktirmek', text: "I'm saving.", filled: true, derived: true, links: [], at: '2026-12-29', src: 'Ses' }, { id: 'j', kind: 'journal', title: 'Uzun bir gün', text: "I'm saving. Bugün çok yoruldum.", links: [], at: '2026-12-29', src: 'Ses' }], saved: [], done: [], snooze: {} };
  assert.deepEqual(untaught(p), ['Beş bin dolar biriktirmek']);
});

test('what somebody is after is heard in English too, and nothing of the shown example is', async () => {
  const { readPlans, readNews } = await import('../src/app/api/dashboard/plans.ts'), only = (row: string) => async () => row, titles = async (text: string, row: string, story = false, after = '') => { let n = 0; return (await readPlans(text, [], async () => (story && n++ ? after : row), story)).map((p) => p.sort + ' ' + p.title); };
  // The title is in Turkish and the page in English: not one word is the same, and it was thrown away for that.
  assert.deepEqual(await titles("I'm trying to put aside five thousand by the summer. Work was slow.", '1 | hedef | Beş bin dolar biriktirmek | - | - | olacak'), ['hedef Beş bin dolar biriktirmek']);
  assert.deepEqual(await titles('Work was slow today. I had soup for dinner.', '2 | hedef | Maraton koşmak | - | - | olacak'), [], 'carried over from the example');
  assert.deepEqual(await titles('Bugün iş yavaştı. Akşam çorba içtim.', '2 | hedef | Beş bin dolar biriktirmek | - | - | olacak'), [], 'a Turkish page is held to its own words as before');
  // Thought of and wanted in one breath is one thing.
  assert.deepEqual(await titles("I keep thinking about opening my own bakery one day. My sister lives in Leeds.", '1 | fikir | Fırın açmak | - | - | olacak', true, '1 | Kendi fırınını açmak | -'), ['hedef Kendi fırınını açmak']);
  // It is known again by what they said of it, and not by a small word both sentences have.
  const open = ['hedef | Beş bin dolar biriktirmek | “I want to have five thousand in my savings before the summer”'];
  assert.deepEqual((await readNews('I finally hit five thousand in my savings account.', '14 Mayıs Cuma', open, only('K1 | oldu | 1 | - | kendi'))).map((n) => [n.of, n.state]), [[0, 'oldu']]);
  assert.deepEqual(await readNews('I want to have a quiet day before the weekend.', '14 Mayıs Cuma', open, only('K1 | oldu | 1 | - | kendi')), []);
});
test('an open line carries their own words where they are English, and stays as it was where they are Turkish', async () => {
  const { waiting } = await load('agenda'), at = '2026-12-20T09:00:00.000Z', line = (title: string, text: string) => { const e = { id: 'j1', kind: 'journal', title: 'g', text, src: 'Ses', at, links: [], plans: [{ sort: 'hedef', title, quote: text, who: [], state: 'olacak' }] }, now = { ...e, id: 'j2', at: '2026-12-28T09:00:00.000Z', plans: [] }; return waiting({ name: 'Tessa', items: [e, now] }, now).map((o: { line: string }) => o.line); };
  assert.deepEqual(line('Beş bin dolar biriktirmek', 'I want to have five thousand in my savings.'), ['hedef | Beş bin dolar biriktirmek | “I want to have five thousand in my savings.”']);
  assert.deepEqual(line('Beş bin lira biriktirmek', 'Kenara beş bin lira koymak istiyorum.'), ['hedef | Beş bin lira biriktirmek']);
});
test('what the example is said to be based on stands word for word in its diary', async () => {
  const { example } = await load('memory'), p = example(Date.parse('2026-12-29T09:00:00')), body = p.items.map((n: { text?: string }) => n.text ?? '').join('\n'), quotes = p.hinges.list.flatMap((h: { on: { quote: string }[] }) => h.on.map((o) => o.quote)); assert.ok(quotes.length >= 8); for (const q of quotes) assert.ok(body.includes(q), q);
});
test('a plan and a message of the server have their English', () => { for (const s of ['Ücretsiz', 'Önce hesabına gir.', 'Granola’ya ulaşılamadı. Biraz sonra yeniden dene.', 'Bu saat için bu kadar. Bir saat sonra yeniden dene.']) { assert.notEqual(worded(s), s); assert.ok(!TURKISH.test(worded(s)), worded(s)); } });
