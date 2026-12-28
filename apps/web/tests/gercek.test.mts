import assert from 'node:assert/strict';
import { test } from 'node:test';

/** Said, and not so (C172): what they took back and what was made up is out of the page before anybody reads it, and what is quoted is what was said. */
process.env.TZ = 'Europe/Istanbul';
const D = '../src/app/(village)/dashboard/', { lines, real, struck } = await import(D + 'unsaid.ts'), { readUnreal } = await import('../src/app/api/dashboard/real.ts');
const DAY = `Sabah Burcu'yla, Bilge'yle demek istiyorum, kahvaltı ettik. Rüyamda Bilge'yle bir ada almışız, sonra kalktım işe gittim. Salı dişçim var, saat ikide. Kart üçte diyor aslında.`;
const BACK = `B | 1 | kahvaltı Burcu'yla, yok Bilge'yle
B | 4 | kart üçte diyor; ama 3 ikide diyor
D | kahvaltıdaki kişi | 1 | Burcu'yla, Bilge'yle demek istiyorum | 1 | Bilge'yle
D | dişçinin saati | 3 | saat ikide | 4 | saat üçte`, MADE = `1 | kahvaltı | gerçek
2 | rüya | kurgu | Bilge'yle bir ada almışız | Bilge
3 | dişçi | gerçek
4 | doğru saat | gerçek`;
const answers = (back: string, made: string, sure = '') => async (system: string) => (/kendisinin düzelttiği/.test(system) ? back : /YAŞANMAMIŞ/.test(system) ? made : sure);
const marks = (text: string, back: string, made: string, known: string[] = [], sure = '') => readUnreal(text, known, answers(back, made, sure));
const page = (text: string, m: Awaited<ReturnType<typeof marks>>) => real(struck(text, m)).fix(text);

test('a name taken back, a dream and a wrong hour are not in what the readers get', async () => {
  const r = real(struck(DAY, await marks(DAY, BACK, MADE))), now = r.fix(DAY);
  assert.ok(!/Burcu/.test(now) && /Sabah Bilge'yle, kahvaltı ettik/.test(now)); assert.ok(!/ada almışız/.test(now) && /içinde Bilge da geçti/.test(now) && /sonra kalktım işe gittim/.test(now)); assert.ok(/saat üçte\./.test(now) && !/ikide/.test(now));
  // The sentences stand where they stood, and each is quoted as it was said.
  assert.equal(lines(now).length, 4); for (const [i, l] of lines(now).entries()) assert.equal(r.back(l), lines(DAY)[i]);
});
test('a page where all is so is handed on untouched', async () => {
  const text = 'Öğlen Tuna aradı.\nCuma buluşuyoruz, film gibi bir gündü.', r = real(struck(text, await marks(text, 'B | 2 | cuma buluşma\nD | yok', '1 | aradı | gerçek\n2 | benzetme | gerçek'))); assert.equal(r.fix(text), text); assert.equal(r.back('Öğlen Tuna aradı.'), 'Öğlen Tuna aradı.'); assert.deepEqual(await marks(text, 'yok', 'yok'), []);
});
test('put right at the end of the page, a wrong name is put right where it was said', async () => {
  const text = `Esma'yla üç gündür konuşmuyoruz. Taşınmayı düşünüyormuş. Esma deyip durmuşum, Ezgi o, ev arkadaşım.`, now = page(text, await marks(text, "D | kiminle konuşmadığı | 1 | Esma'yla | 3 | Ezgi", '', ['Esma (sınıf arkadaşın)', 'Ezgi (ev arkadaşın)']));
  assert.equal(now, "Ezgi'yle üç gündür konuşmuyoruz.\nTaşınmayı düşünüyormuş.\nEzgi deyip durmuşum, Ezgi o, ev arkadaşım.");
  // Somebody of theirs spoken of elsewhere stays who they are; a name nobody has is gone from everywhere.
  const two = `Esma aradı. Akşam Esma'yla sinemaya gittik. Ezgi'yleydi o.`, back = "D | sinema | 2 | Esma'yla | 3 | Ezgi'yle"; assert.ok(/^Esma aradı\.\nAkşam Ezgi'yle/.test(page(two, await marks(two, back, '', ['Esma (ablan)'])))); assert.ok(!/Esma/.test(page(two, await marks(two, back, ''))));
});
test('what is to be put right is asked of once more, and only then', async () => {
  const text = "Göktürk'ün Kuşadası'nda evi var. Göktürk artık Söke'de çalışıyor.", back = "D | nerede | 1 | Kuşadası'nda | 2 | Söke'de"; let asked: string[][] = []; const ask = (sure: string, b = back) => async (s: string, turns: string[]) => { asked.push([s, turns.at(-1)!]); return answers(b, '', sure)(s); };
  assert.deepEqual(await readUnreal(text, [], ask('1 | evi ayrı, işi ayrı | a')), []); assert.equal(asked.length, 3); assert.ok(asked[2][1].endsWith("1. a: Göktürk'ün Kuşadası'nda evi var. b: Göktürk'ün Söke'de evi var."));
  assert.equal((await readUnreal(text, [], ask('1 | düzeltmiş | b'))).length, 1); asked = []; await readUnreal(text, [], ask('', 'D | yok')); assert.equal(asked.length, 2, 'where nothing was taken back nobody is asked again');
});
test('of two things said the last is right, whichever the reader takes, unless they came back to the first', async () => {
  const text = "Kızın adı Derya. Aklımda sulu bir isim kalmış, Deniz'di."; assert.equal(page(text, await marks(text, "D | adı | 2 | Deniz | 1 | Derya", '')).split('\n')[0], 'Kızın adı Deniz.');
  const back = 'Yola perşembe çıkıyoruz. Cuma mıydı. Perşembe, takvimde yazıyor.'; assert.equal(page(back, await marks(back, 'D | yol | 2 | Cuma | 1 | perşembe', '')).split('\n')[0], 'Yola perşembe çıkıyoruz.');
});
test('the ending of a name goes with the name that takes its place', async () => {
  const with_ = async (a: string, b: string) => page(`Dün ${a} buluştuk. ${b} demek istedim.`, await marks(`Dün ${a} buluştuk. ${b} demek istedim.`, `D | kiminle | 1 | ${a} | 2 | ${b}`, '')).split('\n')[0];
  assert.equal(await with_("Selami'yle", 'Selim'), "Dün Selim'le buluştuk."); assert.equal(await with_("Selim'le", 'Selami'), "Dün Selami'yle buluştuk.");
  const club = "Kulübe yazıldım, Kutu Kutu'ya. Kutu kutu pense. Kulüp Kare Kare Atölye."; assert.equal(page(club, await marks(club, "D | adı | 1 | Kutu Kutu'ya | 3 | Kare Kare Atölye", '')), "Kulübe yazıldım, Kare Kare Atölye'ye.\nKutu kutu pense.\nKulüp Kare Kare Atölye.");
  const text = 'Kemi and I covered it. Femi and I covered it, not my sister.'; assert.ok(/^Femi and I covered it\./.test(page(text, await marks(text, 'D | who | 1 | Kemi and I covered it | 2 | Femi and I covered it', ''))));
});
test('where it thinks again of a sentence its last word counts', async () => {
  assert.deepEqual(await marks(DAY, '', '1 | kahvaltı | kurgu | hepsi | -\n2 | rüya | gerçek\nBir daha bakayım.\n1 | kahvaltı | gerçek'), []);
  const text = 'Cuma dokuzda konuşacağız. Burada yedi oluyor.', m = await marks(text, 'D | saat | 1 | dokuzda | 2 | yedi oluyor\nHmm.\nD | saat | 1 | dokuzda | 2 | yedide', ''); assert.equal(m.length, 1); assert.equal(m[0].put, 'yedide');
  const card = 'Toplantı ayın on üçünde. Kartta yirmi yazıyormuş.'; assert.equal(page(card, await marks(card, 'D | gün | 1 | ayın on üçünde | 2 | ayın yirmisinde', '')).split('\n')[0], 'Toplantı ayın yirmisinde.');
});
test('what it did not find on the page is let go', async () => {
  assert.deepEqual(await marks("Annem Selin'i bekliyormuş.", "D | ad | 1 | Selin'i | 1 | Selim'i", ''), [], 'a right name nobody said'); assert.equal((await marks("Annem Selin'i bekliyormuş.", "D | ad | 1 | Selin'i | 1 | Selim'i", '', ['Selim (abin)'])).length, 1, 'unless they have somebody of that name');
  assert.deepEqual(struck('Tuna geldi.', [{ no: 1, sort: 'kurgu', said: 'Ada geldi', put: '', folk: [] }]), []); assert.deepEqual(await marks('Tuna geldi.', '', '7 | yok böyle bir cümle | kurgu | hepsi | -'), []);
  assert.deepEqual(await marks('Tuna geldi, Tuna.', 'D | her şey | 1 | hepsi | 1 | Tuna', ''), [], 'nobody takes back all they said');
});
test('somebody of theirs in a dream is named though the reader forgot, and a harbour is not the Harbour Stage', async () => {
  const text = "Rüyada Tuna'yla uçuyorduk. Liman gören bir evim olsaydı.", m = await marks(text, '', '1 | rüya | kurgu | hepsi | -\n2 | hayal | kurgu | hepsi | -', ['Tuna (kuzenin)', 'Liman Sahne (iş yerin)']); assert.deepEqual(m.map((x) => x.folk), [['Tuna'], []]);
});
test('words pointed at in the wrong sentence are found in the one beside it', () => {
  assert.deepEqual(struck('Dün eve geldim. Dizide Rauf diye biri vardı, adam kaçtı.', [{ no: 1, sort: 'kurgu', said: 'Rauf diye biri vardı, adam kaçtı', put: '', folk: [] }]).map((x: [string, string]) => x[0]), ['Dizide Rauf diye biri vardı, adam kaçtı.']);
});
test('a sentence that is all made up leaves one line, and many of them one', () => {
  const text = 'Eve geldim. Piyango çıksa ada alırdım. Adı da hazır, Mavi. Yarın Tuna gelecek.', r = real(struck(text, [2, 3].map((no: number) => ({ no, sort: 'kurgu' as const, said: '', put: '', folk: [] })))); assert.equal(lines(r.fix(text)).length, 3); assert.equal(r.back('Yarın Tuna gelecek.'), 'Yarın Tuna gelecek.'); assert.ok(!/Mavi|ada al/.test(r.fix(text)));
});
test('on the desk: the calendar has the right hour, and the page still says what they said', async () => {
  const { read } = await import(D + 'journal.ts'), { readBy } = await import(D + 'nearby.ts'), { empty } = await import(D + 'memory.ts'), { reading } = await import('../src/app/api/dashboard/readers.ts'), was = globalThis.fetch, seen: string[] = [];
  const at = new Date('2027-03-07T19:30').toISOString(); let p = { ...empty('Deneme'), items: [{ id: 'a', title: 'Gün', kind: 'journal' as const, text: DAY, src: 'Ses' as const, at, links: [], analysis: 'pending' as const }] };
  const answer = async (system: string, turns: string[]) => { const page = turns.at(-1)!; if (/YAŞANMAMIŞ|kendisinin düzelttiği|Hangisi|hangisi gerçekten doğru/.test(system)) return answers(BACK, MADE)(system); seen.push(page); if (/deftere girecekleri/.test(system)) return '3 | takvim | Dişçi randevusu | Salı saat üçte | - | olacak'; if (/adı geçen gerçek şeylerin/.test(system)) return 'Bilge | kisi | arkadaşın |'; return 'yok'; };
  readBy(true, () => {}); globalThis.fetch = (async (url: string, o: RequestInit) => Response.json(await reading(String(url).split('=')[1] as 'anla', JSON.parse(String(o.body)), answer))) as typeof fetch;
  try { await read(() => p, 'a', new AbortController().signal, (x: typeof p) => (p = x)); } finally { globalThis.fetch = was; readBy(false, () => {}); }
  const e = p.items.find((n: { id: string }) => n.id === 'a')! as { analysis: string; plans: { at: number; clock: boolean; quote: string }[]; text: string }; assert.equal(e.analysis, 'done'); assert.equal(e.text, DAY); assert.ok(seen.length > 2 && seen.every((s) => !/Burcu|ada almış|ikide/.test(s)), 'no reader sees them');
  assert.equal(new Date(e.plans[0].at).getHours(), 15); assert.equal(e.plans[0].quote, 'Salı dişçim var, saat ikide.'); assert.deepEqual(p.items.filter((n: { kind: string }) => n.kind === 'people').map((n: { title: string }) => n.title), ['Bilge']);
});
test('where it cannot be asked the page is read as it stands', async () => {
  const { read } = await import(D + 'journal.ts'), { readBy } = await import(D + 'nearby.ts'), { empty } = await import(D + 'memory.ts'), { reading } = await import('../src/app/api/dashboard/readers.ts'), was = globalThis.fetch; let p = { ...empty('Deneme'), items: [{ id: 'a', title: 'Gün', kind: 'journal' as const, text: 'Öğlen Tuna aradı.', src: 'Ses' as const, at: new Date('2027-03-07T19:30').toISOString(), links: [], analysis: 'pending' as const }] };
  readBy(true, () => {}); globalThis.fetch = (async (url: string, o: RequestInit) => { const type = String(url).split('=')[1]; return type === 'gercek' ? Response.json({ error: 'okunamadi' }, { status: 503 }) : Response.json(await reading(type as 'anla', JSON.parse(String(o.body)), async (s) => (/adı geçen gerçek şeylerin/.test(s) ? 'Tuna | kisi | arkadaşın |' : 'yok'))); }) as typeof fetch;
  try { await read(() => p, 'a', new AbortController().signal, (x: typeof p) => (p = x)); } finally { globalThis.fetch = was; readBy(false, () => {}); }
  assert.equal(p.items.find((n: { id: string }) => n.id === 'a')!.analysis, 'done'); assert.ok(p.items.some((n: { title: string }) => n.title === 'Tuna'));
});
