import assert from 'node:assert/strict';
import test from 'node:test';
import { added, amend, drop, known, rename, shelves, vocabulary } from '../src/app/(village)/dashboard/card.ts';
import { better, honest, once } from '../src/app/(village)/dashboard/ear.ts';
import { gist, merge } from '../src/app/(village)/dashboard/gist.ts';
import { join } from '../src/app/(village)/dashboard/account.ts';
import { comma, read, READER, remembered, weave, whois, type Understood } from '../src/app/(village)/dashboard/journal.ts';
import { settle } from '../src/app/(village)/dashboard/lay.ts';
import { empty, graphItems, me, tieKey, tieWords, written, type Item, type Profile } from '../src/app/(village)/dashboard/memory.ts';
import { fold, leftOut, mended, mistakable, readThings, readTies } from '../src/app/api/dashboard/mind.ts';
import { mark, messy } from '../../../research/past/messy.mts';

// Everybody here is invented.
const TEXT = "Kabataş'ta okudum. Taylan Alp birbirini ilkokuldan tanıyor. Taylan King's College'a gidiyor. Kıvanç Tolunay patronum. Kıvanç Sezer başka Kıvanç, Volta'da çalışıyor.";
const U: Understood = {
  things: [{ name: 'Kabataş Erkek Lisesi', sort: 'okul', as: ['Kabataş'] }, { name: 'Taylan', sort: 'kisi', as: ['Taylan'], who: 'liseden arkadaşın' }, { name: 'Alp', sort: 'kisi', as: ['Alp'] }, { name: "King's College", sort: 'okul', as: ["King's College"] }, { name: 'Kıvanç Tolunay', sort: 'kisi', as: ['Kıvanç Tolunay', 'Kıvanç'] }, { name: 'Kıvanç Sezer', sort: 'kisi', as: ['Kıvanç Sezer'] }, { name: 'Volta', sort: 'is', as: ['Volta'] }],
  ties: [{ a: 'ben', b: 'Kabataş Erkek Lisesi', how: 'okudu', quote: "Kabataş'ta okudum." }, { a: 'Taylan', b: 'Alp', how: 'arkadaş', quote: 'Taylan Alp birbirini ilkokuldan tanıyor.' }, { a: 'Taylan', b: "King's College", how: 'okuyor', quote: "Taylan King's College'a gidiyor." }, { a: 'Kıvanç Sezer', b: 'Volta', how: 'çalışıyor', quote: 'x' }],
};
const told = (text = TEXT): Item => ({ id: 'u-gecmis', kind: 'notes', title: 'Geçmişim', text, at: '2026-12-01T10:00:00.000Z', src: 'Ses', links: [me], story: true, parts: [{ text, at: 1 }] });
const desk = (entry = told()): Profile => { const p = { ...empty('Miraç'), items: [entry] }; return weave(p, entry, U); };
const id = (p: Profile, name: string) => p.items.find((n) => n.title === name)?.id ?? '-', story = (p: Profile) => p.items.find((n) => n.story)!, tied = (p: Profile, a: string, b: string) => p.items.flatMap((n) => n.ties ?? []).some((t) => tieKey(t.a, t.b) === tieKey(a === 'ben' ? me : id(p, a), b === 'ben' ? me : id(p, b)));

test('each is one, two of one name are two, and everybody is tied to what is theirs', () => {
  const p = desk(); assert.equal(p.items.length, 8); assert.ok(tied(p, 'Taylan', 'Alp') && tied(p, 'Taylan', "King's College") && tied(p, 'ben', 'Kabataş Erkek Lisesi') && tied(p, 'Kıvanç Sezer', 'Volta') && !tied(p, 'Kıvanç Tolunay', 'Volta'));
  const g = graphItems(p), t = g.find((n) => n.title === "King's College")!, y = g.find((n) => n.title === 'Taylan')!; assert.ok(!t.links.includes(me) && (t.links.includes(y.id) || y.links.includes(t.id)), 'a friend’s school hangs on the friend'); assert.equal(tieWords(p).get(tieKey(t.id, y.id)), 'okuyor');
});
test('read again, everybody stays who they were on the map', () => {
  const p = desk(), q = weave(p, story(p), U); assert.deepEqual(q.items.map((n) => n.id).sort(), p.items.map((n) => n.id).sort());
});
test('what is added later joins what is there', () => {
  const p = desk(), had = story(p), entry = { ...added(had, 'Alp de Volta’ya girdi. Oraya Selim de geldi.', 'kim', 5), links: had.links }; assert.equal(entry.parts?.length, 2);
  const q = weave({ ...p, items: p.items.map((n) => (n.id === had.id ? entry : n)) }, entry, merge(remembered(p, had), { things: [{ name: 'Selim', sort: 'kisi', as: ['Selim'] }], ties: [{ a: 'Alp', b: 'Volta', how: 'çalışıyor', quote: 'y' }, { a: 'Selim', b: 'Volta', how: 'çalışıyor', quote: 'y' }] }));
  assert.equal(q.items.length, 9); assert.ok(tied(q, 'Alp', 'Volta') && tied(q, 'Selim', 'Volta') && tied(q, 'Taylan', 'Alp')); assert.equal(id(q, 'Alp'), id(p, 'Alp'));
});
test('one taken for two people becomes two, and is never heard as one again', () => {
  const text = 'Ada Bora ile okudum. Ada Bora geldi.', entry = told(text), p = weave({ ...empty('Miraç'), items: [entry] }, entry, { things: [{ name: 'Ada Bora', sort: 'kisi', as: ['Ada Bora'] }], ties: [{ a: 'ben', b: 'Ada Bora', how: 'arkadaş', quote: text }] }), q = rename(p, id(p, 'Ada Bora'), 'Ada ve Bora');
  assert.ok(tied(q, 'ben', 'Ada') && tied(q, 'ben', 'Bora')); assert.equal(id(q, 'Ada Bora'), '-'); assert.equal(story(q).text, 'Ada ve Bora ile okudum. Ada ve Bora geldi.'); assert.equal(written('Dün Ada Bora aradı.', q.fixes), 'Dün Ada ve Bora aradı.');
  const again = weave(q, story(q), { things: [{ name: 'Ada Bora', sort: 'kisi', as: ['Ada Bora'] }], ties: [] }); assert.equal(again.items.filter((n) => n.kind === 'people').length, 2);
});
test('a name put right is right everywhere, joins whoever already had it, and is told to the listener', () => {
  const p = desk(), q = rename(p, id(p, "King's College"), 'Kings Koleji'); assert.ok(story(q).text.includes("Kings Koleji'a") && tied(q, 'Taylan', 'Kings Koleji')); assert.ok(vocabulary(q).includes('Kings Koleji')); assert.equal(weave(q, story(q), U).items.filter((n) => n.kind === 'education').length, 2);
  const r = rename(p, id(p, 'Kıvanç Sezer'), 'Kıvanç Tolunay'); assert.equal(r.items.filter((n) => n.title === 'Kıvanç Tolunay').length, 1); assert.ok(tied(r, 'Kıvanç Tolunay', 'Volta'));
  // A longer name is not a mistake in the short one: another of that name stays himself.
  assert.deepEqual(rename(p, id(p, 'Alp'), 'Alp Demiray').fixes, []);
});
test('nobody who was taken out comes back', () => { const p = drop(desk(), id(desk(), '-')), q = drop(p, id(p, 'Alp')), r = weave(q, story(q), U); assert.equal(id(r, 'Alp'), '-'); assert.ok(id(r, 'Taylan') !== '-'); });
test('a sentence changed is read alone, and whoever stood only in the old one is gone', () => {
  const p = desk(), l = Object.values(shelves(story(p))).flat().find((x) => x.text.startsWith('Kıvanç Sezer'))!, q = amend(p, l, 'Volta’ya Selim girdi.'); assert.equal(id(q, 'Kıvanç Sezer'), '-'); assert.ok(id(q, 'Volta') !== '-' && id(q, 'Kıvanç Tolunay') !== '-'); assert.deepEqual(story(q).todo, ['Volta’ya Selim girdi.']); assert.equal(story(q).analysis, 'pending');
  const only = desk(told('Taylan geldi.')), gone = amend(only, Object.values(shelves(story(only))).flat()[0], ''); assert.ok(!gone.items.some((n) => n.story));
});
test('every sentence is on the card once, under the heading it was said under', () => {
  const s = added(told(), 'Bir gün denizde kaybolduk. Çok güldük.', 'hikaye', 9), on = shelves(s), all = Object.values(on).flat(); assert.equal(all.length, 7); assert.deepEqual(on.hikaye.map((l) => l.part), [1, 1]); for (const l of all) assert.equal(s.parts![l.part].text.slice(l.from, l.to), l.text);
  assert.ok(known(desk(), ['education'])[0].item.title.startsWith('Kabataş'), 'one’s own school stands before a friend’s');
});
test('the reader is held to the text', async () => {
  const answers = ['ben | anlatan | Taylan |\nTaylan Alp | kisi | arkadaşın |\nZeynep | kisi | uydurma |\nVolta | is | şirket |', '2 | Taylan | arkadaş | Alp\n2 | Alp | evli | Zeynep\n99 | Taylan | kurucu | Volta'], ask = async (_: string, turns: string[]) => (/listeye girmedi/.test(turns.at(-1)!) ? 'yok' : answers.shift() ?? 'yok');
  const things = await readThings(TEXT, [], ['Taylan Alp'], ['Taylan Alp'], ask); assert.deepEqual(things.map((t) => t.name).sort(), ['Alp', 'Taylan', 'Volta']); assert.deepEqual((await readTies(TEXT, things, ['Taylan Alp'], ask)).map((t) => t.a + '-' + t.b), ['Taylan-Alp', 'ben-Taylan', 'ben-Alp']);
});
test('on an ordinary day "bizde" is the company told about on the first', async () => {
  const day = 'Bugün Taylan geldi. Artık o da bizde çalışacak.', ask = async (system: string, turns: string[]) => (/ad \| tür/.test(system) ? (/listeye girmedi/.test(turns.at(-1)!) ? 'yok' : 'Taylan | kisi | arkadaşın |') : /tanışma/.test(system) ? 'Taylan | - | - | Volta | -' : 'yok');
  const things = await readThings(day, ['Taylan (liseden arkadaşın)', 'Volta (kurduğun şirket)', 'Koray (abin)'], [], [], ask); assert.deepEqual(things.map((t) => t.name), ['Taylan', 'Volta']); assert.deepEqual((await readTies(day, things, [], ask)).map((t) => t.a + '-' + t.b + ' ' + t.how), ['Taylan-Volta işi', 'ben-Taylan arkadaşın']);
  assert.deepEqual((await readThings('Bugün Taylan geldi.', ['Volta (kurduğun şirket)'], [], [], ask)).map((t) => t.name), ['Taylan']);
});
test('a page whose names were all passed over is asked about once more, and one without names is not', async () => {
  const run = async (text: string, answers: string[]) => { const asked: boolean[] = [], things = await readThings(text, [], [], [], async (_: string, __: string[], ___: number, weigh?: boolean) => { asked.push(!!weigh); return answers[asked.length - 1] ?? 'yok'; }); return [things.map((t) => t.name), asked]; };
  assert.deepEqual(await run('Dün akşam Deren ile uzun uzun konuştuk.', ['yok', 'yok', 'Deren | kisi | arkadaşın |']), [['Deren'], [false, false, true]]);
  assert.deepEqual(await run('Dün akşam Deren ile uzun uzun konuştuk.', ['Deren | kisi | arkadaşın |']), [['Deren'], [false]]);
  assert.deepEqual(await run('Bugün çok yoruldum, erken yattım.', []), [[], [false]]);
});
test('a full name is there where only its own part was said, and a word is nobody', async () => {
  const say = (answer: string) => async (_: string, turns: string[]) => (/listeye girmedi/.test(turns.at(-1)!) ? 'yok' : answer), names = async (text: string, answer: string) => (await readThings(text, [], [], [], say(answer))).map((t) => t.name);
  assert.deepEqual(await names("Şu an Warwick'teyim. Kedi bile durmadı, o kedi.", 'Warwick Üniversitesi | okul | okulun |\nLund Üniversitesi | okul | uydurma |\nKedi | kisi | kedin |'), ['Warwick Üniversitesi']);
  assert.deepEqual(await names('Egenin halk oyunları topluluğu vardı.', 'Ege Üniversitesi Halk Oyunları Topluluğu | topluluk | oynadığın topluluk |\nHalk Bankası | is | uydurma |'), ['Ege Üniversitesi Halk Oyunları Topluluğu']);
  assert.deepEqual((await names('Doğa Toprak. Doğa yazıyor, Toprak kurguluyor.', 'Doğa Toprak | kisi | çalışanın |')).sort(), ['Doğa', 'Toprak']); assert.deepEqual(await names('Rauf Dikmen geldi. Rauf iyi adam.', 'Rauf Dikmen | kisi | yatırımcın |'), ['Rauf Dikmen']);
  assert.deepEqual(leftOut(['Bir de satranç takımı vardı.', 'Takımda Koray da vardı.'], [{ name: 'Koray', as: ['Koray'], sort: 'kisi' }]), ['satranç takımı']); assert.deepEqual(leftOut(['Satranç takımında ben de vardım.'], [{ name: 'Satranç takımı', as: ['Satranç takımı'], sort: 'topluluk' }]), []);
  assert.deepEqual(mended(['Marta.', 'Val para kazanmadı.', 'Martaval bizim.'], []), ['Martaval', 'para kazanmadı.', 'Martaval bizim.']); assert.deepEqual(mended(['Geldi Hong.', 'Kong güzeldi.'], ['Hong Kong']), ['Geldi Hong Kong', 'güzeldi.']);
});
test('a name heard wrong is asked about with what is known of whoever it sounds like, and somebody new stays new', async () => {
  assert.ok(mistakable('Koray', 'Koryay') && mistakable('Deniz', 'Dennis') && mistakable('Umay', 'Umai') && mistakable('Zerrin', 'Zerin')); assert.ok(!mistakable('Koray', 'Pelin') && !mistakable('Taylan', 'Taylan') && !mistakable('Kıvanç Sezer', 'Kıvan Tolunay'));
  const asked: string[] = [], reader = (which: string) => async (system: string, turns: string[]) => { if (/yanlış duyar/.test(system)) { asked.push(turns.at(-1)!); return which; } return /listeye girmedi/.test(turns.at(-1)!) ? 'yok' : 'Koryay | kisi | arkadaşın |\nPelin | kisi | arkadaşın |'; };
  const text = 'Koryay bugün stüdyodaydı. Pelin de geldi.', known = ['Koray (ortağın; Volta)', 'Volta (kurduğun şirket)'], one = await readThings(text, known, [], [], reader('Koryay | stüdyoda çalışıyor | Koray')), two = await readThings(text, known, [], [], reader('Koryay | yeni tanıtılıyor | yeni'));
  assert.equal(asked.length, 2); assert.match(asked[0], /Koryay: Koray \(ortağın; Volta\)/); assert.doesNotMatch(asked[0], /Pelin:/); assert.deepEqual(one.filter((t) => t.sort === 'kisi').map((t) => [t.name, ...t.as]), [['Koray', 'Koray', 'Koryay'], ['Pelin', 'Pelin']]); assert.deepEqual(two.filter((t) => t.sort === 'kisi').map((t) => t.name), ['Koryay', 'Pelin']);
  const p = desk(); assert.equal(whois(p, 'Taylan').split('; ')[0], 'liseden arkadaşın'); assert.match(whois(p, 'Taylan'), /King's College/);
});
test('a company heard two ways is one, two friends who sound alike are two', () => {
  const t = (name: string, sort: 'is' | 'kisi' | 'okul') => ({ name, sort, as: [name] }), text = 'Kervan diye bir şey kurduk. Kervanı büyüttük. Kervam iyi gidiyor. Selin ve Selim geldi. Boston University, Bolton University.', out = fold([t('Kervam', 'is'), t('Kervan', 'is'), t('Selin', 'kisi'), t('Selim', 'kisi'), t('Boston University', 'okul'), t('Bolton University', 'okul')], text);
  assert.deepEqual(out.map((x) => x.name), ['Kervan', 'Selin', 'Selim', 'Boston University', 'Bolton University']); assert.deepEqual(out[0].as, ['Kervam', 'Kervan']);
  for (const s of [...messy.practice, ...messy.held]) { const all = Object.entries(s.truth.nodes).map(([name, [sort]]) => ({ name, sort: sort as 'is', as: [name] })); assert.equal(fold(all, s.text).length, all.length, s.id); }
});
test('friends named in one breath are of one circle', () => { const u = gist('Liseden arkadaşlarım Ada ve Bora.', 2026); assert.ok(u.ties.some((t) => t.how === 'aynı çevre' && [t.a, t.b].sort().join() === 'Ada,Bora')); });
test('two names already known, side by side, are kept apart', () => { const k = ['Alp', 'Bosch', 'Yunus', 'Emre', 'Yunus Emre']; assert.equal(comma("Alp Bosch'a girdi.", k), "Alp, Bosch'a girdi."); assert.equal(comma('Yunus Emre geldi.', k), 'Yunus Emre geldi.'); assert.equal(comma('Alp Boschta.', k), 'Alp Boschta.'); });
test('by rule alone nothing is made up in ten bad transcripts’ worth of names', () => {
  let things = 0, ties = 0, wrong = 0; for (const s of [...messy.practice, ...messy.held]) { const m = mark(s, gist(s.text, 2026)); things += m.nodes; ties += m.ties; wrong += m.never.length; } assert.equal(wrong, 0); assert.ok(things >= 69 && ties >= 33, things + ' ' + ties);
});
test('where no reader stands beside the page the rules finish the reading, nothing is sent, and it is read properly the day there is one', async () => {
  const entry = { ...told("Ben Ozan. Eskişehir'de doğdum. Kerem ve Derya liseden arkadaşım, ikisi birbirini tanıyor."), analysis: 'pending' as const }; let p: Profile = { ...empty('Ben'), items: [entry] }; await read(() => p, entry.id, new AbortController().signal, (n) => (p = n));
  assert.equal(story(p).analysis, 'done'); assert.equal(story(p).read, 0); assert.ok(tied(p, 'Kerem', 'Derya'));
});
test('two copies made into one do not bring back what has been read again since', () => {
  const entry = told('Ben Ozan. Kerem diye biri var.'), of = (name: string, at: number) => ({ ...weave({ ...empty('Ozan'), items: [entry] }, entry, { things: [{ name, sort: 'kisi', as: [name] }], ties: [] }, [], true), updated: at }), wrong = of('Keremle', 1), right = of('Kerem', 2);
  for (const j of [join(wrong, right)!, join(right, wrong)!]) assert.deepEqual(j.items.filter((n) => n.kind === 'people').map((n) => n.title), ['Kerem']);
  const day: Item = { ...entry, id: 'u-gun', story: undefined, kind: 'journal', text: 'Selin geldi.' }, other = { ...weave({ ...empty('Ozan'), items: [day] }, day, { things: [{ name: 'Selin', sort: 'kisi', as: ['Selin'] }], ties: [] }, [], true), updated: 1 };
  assert.deepEqual(join(other, right)!.items.filter((n) => n.kind === 'people').map((n) => n.title).sort(), ['Kerem', 'Selin']);
});
/** A reader stands beside the page and answers as it is told to. */
async function beside(answer: (body: { things?: unknown }) => object | null, run: () => Promise<void>) {
  const g = globalThis as { location?: unknown; fetch: typeof fetch }, was = { location: g.location, fetch: g.fetch }; g.location = { hostname: 'localhost' };
  g.fetch = (async (_: unknown, o: { body: string }) => { const a = answer(JSON.parse(o.body)); return new Response(JSON.stringify(a ?? {}), { status: a ? 200 : 503 }); }) as unknown as typeof fetch;
  try { await run(); } finally { g.location = was.location; g.fetch = was.fetch; }
}
test('what was understood once is not lost to a reading that fails, and changes only when the new one is whole', async () => {
  const base = desk(), old = { ...base, items: base.items.map((n) => (n.story ? { ...n, analysis: 'pending' as const, read: READER - 1 } : n)) }, all = (p: Profile) => p.items.map((n) => n.id + JSON.stringify(n.ties ?? '')).sort(); let p = old, puts = 0; const put = (n: Profile) => { p = n; puts++; };
  for (const dies of [(b: { things?: unknown }) => null, (b: { things?: unknown }) => (b.things ? null : { things: U.things.slice(0, 2) })]) { p = old; puts = 0; await beside(dies, () => read(() => p, 'u-gecmis', new AbortController().signal, put)); assert.equal(puts, 1); assert.deepEqual(all(p), all(old)); assert.equal(story(p).analysis, 'failed'); assert.equal(story(p).read, READER - 1); }
  p = old; puts = 0; await beside((b) => (b.things ? { ties: U.ties } : { things: U.things }), () => read(() => p, 'u-gecmis', new AbortController().signal, put)); assert.equal(puts, 1); assert.equal(story(p).analysis, 'done'); assert.equal(story(p).read, READER); assert.ok(tied(p, 'Taylan', 'Alp'));
});
test('the second hearing is believed only where it lost nothing', () => {
  const live = 'Tevfikle okudum, sonra Londra’ya gittim ve orada kaldım.'; assert.equal(better(live, 'Tevfik ile okudum, sonra Londra’ya gittim ve orada kaldım.').slice(0, 10), 'Tevfik ile'); assert.equal(better(live, 'Tevfik.'), live); assert.equal(better(live, ''), live); assert.equal(better(live, live.repeat(3)), live);
  assert.equal(once('Geldim. Tamam mı? Tamam mı? Tamam mı? Tamam mı? Gittim.'), 'Geldim. Tamam mı? Gittim.'); assert.equal(honest('Okula gittim. Videoyu beğenmeyi unutmayın.'), 'Okula gittim.');
});
test('on the map what is tied stands together, no name over another, and it is the same map every time', () => {
  const n = (i: string, links: string[]) => ({ id: i, title: 'Birinin adı ' + i, links }) as Item, all = [n(me, [])]; for (let g = 0; g < 6; g++) { all.push(n('o' + g, [me])); for (let i = 0; i < 6; i++) all.push(n(`${g}.${i}`, ['o' + g])); }
  const s = settle(all, 912, 846), d = (a: string, b: string) => Math.hypot(s.get(a)!.x - s.get(b)!.x, s.get(a)!.y - s.get(b)!.y); let own = 0, other = 0; for (let g = 0; g < 6; g++) for (let i = 0; i < 6; i++) { own += d(`${g}.${i}`, 'o' + g) / 36; other += d(`${g}.${i}`, 'o' + ((g + 3) % 6)) / 36; } assert.ok(own * 2 < other, own + ' ' + other);
  for (const a of all) for (const b of all) if (a.id < b.id) assert.ok(Math.abs(s.get(a.id)!.x - s.get(b.id)!.x) > 60 || Math.abs(s.get(a.id)!.y - s.get(b.id)!.y) > 12, a.id + ' ' + b.id); assert.deepEqual(settle(all, 912, 846), s);
});
