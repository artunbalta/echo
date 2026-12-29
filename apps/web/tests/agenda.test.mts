import assert from 'node:assert/strict';
import test from 'node:test';
import { ahead, dated, fill, mend, ruled, strike, timed, waiting, type Found, type News, type Plan } from '../src/app/(village)/dashboard/agenda.ts';
import { weave, withoutItem } from '../src/app/(village)/dashboard/journal.ts';
import { alerts, empty, me, type Item, type Profile } from '../src/app/(village)/dashboard/memory.ts';
import { envelopes, seal } from '../src/app/(village)/dashboard/seal.ts';
import { saidDay, when, whenIn } from '../src/app/(village)/dashboard/when.ts';
import { readNews, readPlans, spoken } from '../src/app/api/dashboard/plans.ts';

// Everybody here is invented.
const T0 = +new Date(2026, 10, 4, 21, 0), DAY = 864e5, two = (n: number) => String(n).padStart(2, '0'), said = (s: string, back = false, from = T0) => { const w = when(s, from, back); if (!w) return '-'; const d = new Date(w.at); return w.day ? `${d.getMonth() + 1}/${d.getDate()}` + (w.clock ? ` ${two(d.getHours())}:${two(d.getMinutes())}` : '') : 'loose'; };
const person = (title: string): Item => ({ id: 'k-' + title, title, kind: 'people', text: '', at: '2026-01-01T00:00:00Z', src: 'Ses', links: [me] });
const page = (id: string, text: string, at: number, more: Partial<Item> = {}): Item => ({ id, title: '', kind: 'journal', text, at: new Date(at).toISOString(), src: 'Ses', links: [me], ...more });
const desk = (...items: Item[]): Profile => fill({ ...empty('Miraç'), items: [...items, person('Okan'), person('Defne Uysal')] }), one = (p: Profile, title: string) => p.items.find((n) => n.filled && n.title === title)!, filled = (p: Profile) => p.items.filter((n) => n.filled);
const plan = (sort: Plan['sort'], title: string, quote: string, more: Partial<Plan> = {}): Plan => ({ sort, title, quote, who: [], state: 'olacak', ...more });
const news = (of: Item, state: News['state'], quote: string, more: Partial<News> = {}): News => ({ of: [of.id], about: of.title, state, quote, ...more });

test('a day and an hour are counted by rule, as people say them', () => {
  // The page was spoken on a Wednesday, 4 November, at nine in the evening.
  for (const [s, want, back] of [['yarın saat üçte', '11/5 15:00'], ['cuma akşam sekiz buçukta', '11/6 20:30'], ['haftaya salı', '11/10'], ['öbür gün sabah dokuzda', '11/6 09:00'], ["ayın 12'sinde", '11/12'], ['ayın on ikisinde sabah on birde', '11/12 11:00'], ["5 Aralık'ta", '12/5'], ['Aralığın beşinde', '12/5'], ['iki hafta sonra', '11/18'], ['hafta sonu', '11/7'], ['ay sonunda', '11/30'], ['yarın üçe çeyrek kala', '11/5 14:45'], ['önümüzdeki perşembe 15.30’da', '11/5 15:30'], ['pazartesi', '11/2', true], ['geçen hafta salı', '10/27', true], ['dün akşam', '11/3', true], ['cumaya akşam dokuza', '11/6 21:00'], ['3 Ocak', '1/3'], ['bu yaz', '-'], ['gelecek ay', 'loose'], ['iki buçuk saat', '-'], ['ikide bir', '-']] as [string, string, boolean?][]) assert.equal(said(s, back), want, s);
  // The model points at some of the words; the rest of the sentence has the date and the hour.
  const whole = (a: string, b: string) => { const d = new Date(whenIn(a, b, T0)!.at); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}`; }; assert.equal(whole('cuma günü sabah onda', 'Sınav 27 Kasım’daymış cuma günü sabah onda.'), '11/27 10'); assert.equal(whole('cuma akşamı', 'Cuma akşamı Okan gelecek, sekizde.'), '11/6 20'); assert.equal(said('cumartesi on birde'), '11/7 11:00');
  assert.equal(saidDay(T0 + DAY, T0, true), 'Yarın 21.00'); assert.equal(saidDay(T0 + 3 * DAY, T0), 'Cumartesi'); assert.equal(saidDay(+new Date(2027, 0, 3), T0), '3 Ocak 2027');
});
test('what is said is on the calendar at once, by rule, and nothing else is', () => {
  const rows = ruled(page('g', 'Bugün çok yağdı. Yarın saat üçte belediyede randevum var. Perşembe günü Okanla şantiyeye gideceğiz sabah dokuzda. Ablam hafta sonu Bodruma gidiyormuş. Canım künefe çekti. Dün Defne ile buluştuk. İşi bırakmaya karar verdim. Belki cuma sinemaya giderim.', T0), ['Okan', 'Defne Uysal']);
  assert.deepEqual(rows.map((r) => r.sort).sort(), ['gorusme', 'gorusme', 'karar', 'takvim']); assert.equal(said('yarın üçte'), '11/5 15:00'); assert.equal(rows.find((r) => r.sort === 'takvim')!.at, +new Date(2026, 10, 5, 15, 0)); assert.equal(rows.find((r) => r.sort === 'takvim')!.title, 'Belediyede randevum'); assert.ok(rows.some((r) => r.who.join() === 'Okan' && r.at === +new Date(2026, 10, 5, 9, 0))); assert.ok(rows.some((r) => r.who[0] === 'Defne Uysal' && r.state === 'oldu' && new Date(r.at!).getDate() === 3));
});
test('the pages make the calendar: said twice is one, moved is moved, and how it went is written on it', () => {
  const a = page('a', 'Perşembe Okanla şantiyeye gideceğiz. Yarın dişçim var. İngilizceyi bitirmek istiyorum.', T0, { plans: [plan('gorusme', 'Şantiye ziyareti', 'Perşembe Okanla şantiyeye gideceğiz.', { at: +new Date(2026, 10, 5, 9), clock: true, who: ['Okan'] }), plan('takvim', 'Dişçi randevusu', 'Yarın dişçim var.', { at: +new Date(2026, 10, 5, 12) }), plan('hedef', 'İngilizceyi bitirmek', 'İngilizceyi bitirmek istiyorum.')] });
  let p = desk(a); assert.equal(filled(p).length, 3); assert.deepEqual(one(p, 'Şantiye ziyareti').links, ['k-Okan']); assert.equal(ahead(p, T0).length, 2); assert.equal(timed(one(p, 'Şantiye ziyareti'), T0), 'Yarın 09.00');
  const b = page('b', 'Şantiyeyi pazartesiye aldılar. Dişçi işi tamam. İngilizceyi bitirmek istiyorum hâlâ.', T0 + DAY, { plans: [plan('hedef', 'İngilizceyi bitirmek', 'İngilizceyi bitirmek istiyorum hâlâ.')], news: [news(one(p, 'Şantiye ziyareti'), 'ertelendi', 'Şantiyeyi pazartesiye aldılar.', { at: +new Date(2026, 10, 9, 12) }), news(one(p, 'Dişçi randevusu'), 'oldu', 'Dişçi işi tamam.', { how: 0 })] });
  p = desk(a, b); assert.equal(filled(p).length, 3); assert.equal(+new Date(one(p, 'Şantiye ziyareti').at), +new Date(2026, 10, 9, 9), 'another day, the same hour'); const d = one(p, 'Dişçi randevusu'); assert.equal(d.state, 'oldu'); assert.equal(d.result, 'Dişçi işi tamam.'); assert.equal(d.actualChoice, 0); assert.equal(one(p, 'İngilizceyi bitirmek').from!.length, 2);
  assert.deepEqual(filled(fill(p)).map((n) => n.id).sort(), filled(p).map((n) => n.id).sort(), 'made anew it is the same');
  // A sentence taken out takes its record with it, and so does the page.
  assert.ok(!one(desk({ ...a, text: a.text.replace('Yarın dişçim var. ', '') }), 'Dişçi randevusu')); assert.equal(filled(fill(withoutItem(p, 'a'))).filter((n) => n.kind !== 'goals').length, 0);
});
test('what they put right by hand stands, and what they struck off does not come back', () => {
  const a = page('a', 'Yarın dişçim var.', T0, { plans: [plan('takvim', 'Dişçi randevusu', 'Yarın dişçim var.', { at: T0 + DAY })] }), p = desk(a), n = one(p, 'Dişçi randevusu'), to = +new Date(2026, 10, 8, 10), q = fill(mend(p, n.id, { title: 'Diş hekimi', at: to })); assert.equal(+new Date(one(q, 'Diş hekimi').at), to); assert.equal(filled(q).length, 1);
  assert.equal(filled(fill(strike(p, n.id))).length, 0); const r = fill({ ...p, fixes: [{ from: 'dişçim', to: 'göz doktorum' }] }); assert.ok(r.items.length);
});
test('what a connected calendar already holds is not written twice', () => {
  const own: Item = { id: 'c', external: 'x1', title: 'Okan ile şantiye', kind: 'events', text: 'Takvim kaydı', at: new Date(+new Date(2026, 10, 5, 9)).toISOString(), src: 'Takvim', links: [me] }, a = page('a', 'Yarın Okanla şantiyeye gideceğiz.', T0, { plans: [plan('gorusme', 'Şantiye ziyareti', 'Yarın Okanla şantiyeye gideceğiz.', { at: +new Date(2026, 10, 5, 9), who: ['Okan'] })] }); assert.equal(filled(desk(a, own)).length, 0);
});
test('an envelope is opened by whoever reads the page, in whatever words it was told', () => {
  const a = page('a', 'Yarın spor salonuna gideceğim.', T0), p0 = desk(a); a.seals = seal(p0, a.text, T0, 'a'); assert.equal(a.seals.length, 1); const b = page('b', 'O dediğim şey yattı ya.', T0 + DAY), open = waiting(desk(a), b); assert.equal(open.length, 1); assert.ok(open[0].ids.includes(a.seals[0].id));
  const { news: n } = dated({ plans: [], news: [{ of: 0, state: 'olmadi', quote: b.text, when: '' }] }, T0 + DAY, open), e = envelopes(desk(a, { ...b, news: n }), T0 + 2 * DAY); assert.equal(e[0].did, false); assert.equal(waiting(desk(a, { ...b, news: n }), page('c', 'x', T0 + 2 * DAY)).length, 0, 'and it is not asked about again');
});
test('the same thing on another day is not two things, and a meeting has somebody in it', () => {
  const a = page('a', 'Yarın dişçim var.', T0, { plans: [plan('takvim', 'Dişçi randevusu', 'Yarın dişçim var.', { at: T0 + DAY })] }), b = page('b', 'Gidemedim dişçiye. Yeni randevuyu cumaya verdiler.', T0 + DAY), open = waiting(desk(a), b), f: Found = { plans: [{ sort: 'takvim', title: 'Dişçi randevusu', quote: 'Yeni randevuyu cumaya verdiler.', when: 'cumaya', who: [], state: 'olacak' }, { sort: 'gorusme', title: 'Veli toplantısı', quote: 'Gidemedim dişçiye.', when: '', who: [], state: 'olacak' }], news: [{ of: 0, state: 'olmadi', quote: 'Gidemedim dişçiye.', when: '' }] }, d = dated(f, T0 + DAY, open);
  assert.equal(d.plans.length, 1); assert.equal(d.plans[0].sort, 'takvim'); assert.equal(d.news[0].state, 'ertelendi'); assert.equal(new Date(d.news[0].at!).getDate(), 6);
});
test('the reader is held to the page', async () => {
  const text = 'Yarın üçte Okanla buluşacağım. Hava güzeldi.', rows = await readPlans(text, ['Okan'], async () => '1 | gorusme | Okan ile buluşma | yarın üçte | Okan; Zeynep | olacak\n1 | gorusme | Okan ile buluşma | yarın | Okan | olacak\n7 | takvim | Uydurma | yarın | - | olacak\n2 | takvim | Paris uçuşu | salı | - | olacak\n2 | takvim | Güzel hava | salı | - | olacak');
  assert.deepEqual(rows.map((r) => [r.title, r.when, r.who.join()]), [['Okan ile buluşma', 'yarın üçte', 'Okan'], ['Güzel hava', '', '']]); assert.deepEqual(await readPlans('Hava güzeldi.', [], async () => 'yok'), []);
  const n = await readNews('Dişçi tamam. Toplantı cumaya kaldı.', '5 Kasım', ['takvim | Dişçi', 'gorusme | Toplantı'], async () => 'K1 | oldu | 1 | - | kendi\nK2 | ertelendi | 2 | cumaya | -\nK9 | oldu | 1 | - | -\nK1 | olmadi | 1 | - | -'); assert.deepEqual(n.map((x) => [x.of, x.state, x.when, x.how]), [[0, 'oldu', '', 0], [1, 'ertelendi', 'cumaya', undefined]]);
});
test('the calendar keeps nobody on the map, and only what is near rings', () => {
  const a = page('a', 'Yarın Okanla buluşacağım.', T0, { plans: [plan('gorusme', 'Okan ile buluşma', 'Yarın Okanla buluşacağım.', { at: T0 + DAY, clock: true, who: ['Okan'] })], autoLinks: ['k-Okan'], links: [me, 'k-Okan'] }), p = desk(a); assert.equal(alerts(p, false, T0).length, 1); assert.equal(alerts(p, false, T0 - 5 * DAY).length, 0);
  const alone: Profile = { ...p, items: p.items.map((n) => (n.id === 'k-Okan' ? { ...n, links: [], derived: true } : n)) }, q = weave(alone, alone.items.find((n) => n.id === 'a')!, { things: [], ties: [] }); assert.ok(!q.items.some((n) => n.id === 'k-Okan'), 'read again without him, he is gone'); assert.ok(q.items.some((n) => n.filled));
});
test('a past being told is asked what they are after, once, and the same thing is not a goal and a date', async () => {
  const text = 'Gemi inşaatı okudum. Kendi atölyemi açmak istiyorum. Vizemi yarın halletmem lazım.', asked: string[] = [], ask = async (system: string) => { asked.push(system); return asked.length % 2 ? '3 | takvim | Vize işi | yarın | - | olacak\n2 | hedef | Atölye | - | - | olacak' : '2 | Kendi atölyesini açmak | -\n3 | Vize işini halletmek | -\n9 | Uydurma | -'; };
  assert.deepEqual((await readPlans(text, [], ask, true)).map((r) => [r.sort, r.title]), [['takvim', 'Vize işi'], ['hedef', 'Kendi atölyesini açmak']]); assert.equal(asked.length, 2); asked.length = 0; await readPlans(text, [], ask); assert.equal(asked.length, 1, 'a day is not asked it');
});
test('a row that points at the wrong sentence is put on the one that holds its words', () => {
  const all = ['Adım Ozan.', "Eskişehir'de büyüdüm.", "Kerem'i burada tanıdım.", 'Perşembe günü saat üçte danışmanım Derya ile görüşeceğim.', 'Bir gün kendi atölyemi kurmak istiyorum.'];
  for (const no of [1, 2, 3, 4, 9, NaN]) assert.equal(spoken(all, no, 'Danışmanla görüşme', 'Perşembe günü saat üçte', 'Derya'), all[3], String(no));
  assert.equal(spoken(all, 5, 'Kendi atölyesini kurmak', '-', '-'), all[4]);
  // One that is right stays, also where its time was said in the sentence before.
  assert.equal(spoken(['Cumartesi boş.', 'Kerem ile yemek yiyoruz.'], 2, 'Kerem ile yemek', 'cumartesi', 'Kerem'), 'Kerem ile yemek yiyoruz.');
});

test('what is still to come is asked after once it has been', async () => {
  const { held, standing } = await import('../src/app/(village)/dashboard/asks.ts'), at = Date.parse('2026-12-27T09:00:00'), page = 'Lale ile toplantı yaptık, ayın dokuzunda çıkıyoruz. Cuma günü saat ikide müşteri sunumuna gireceğim. Salı günü denize girdim.', plans = [{ title: 'Müşteri sunumu', at: Date.parse('2027-01-01T14:00:00') }], on = (q: string) => { const t = held(q, page, plans, at); return t && new Date(t).toDateString(); };
  assert.equal(on('Cuma günkü müşteri sunumu nasıl geçti?'), 'Fri Jan 01 2027');
  assert.equal(on('Müşteri sunumu nasıl geçti?'), 'Fri Jan 01 2027');
  assert.equal(on('Ayın dokuzunda sürüm çıktı mı?'), 'Sat Jan 09 2027');
  assert.equal(on('Müşteri sunumuna hazır mısın?'), undefined, 'that can be asked before');
  assert.equal(on('Salı günü denize kiminle girdin?'), undefined, 'told as something that has been');
  assert.equal(on('Lale ile yeniden görüştün mü?'), undefined);
  const p: any = { name: 'A', items: [{ id: 'g', kind: 'journal', title: '', text: '', links: [], at: '2026-12-27', asks: [{ id: 'q', text: 'Sunum nasıl geçti?', why: '', at, from: at + 5 }] }] };
  assert.equal(standing(p, at).length, 0); assert.equal(standing(p, at + 6).length, 1);
});
test('a meeting goes to the right one of two people with one first name', () => {
  const long: Item = { ...person('Okan Yardımcı'), aka: ['Okan Yardımcı', 'Okan'] }, son: Item = { ...person('Okan (oğlun)'), aka: ['Okan (oğlun)', 'Okan'] }, met = (id: string, ...links: string[]) => page(id, 'Yarın Okan’la buluşacağım.', T0, { plans: [plan('gorusme', 'Okan ile buluşma', 'Yarın Okan’la buluşacağım.', { at: T0 + DAY, who: ['Okan'] })], links: [me, ...links] });
  assert.deepEqual(one(desk(met('a', 'k-Okan', 'k-Okan Yardımcı'), long), 'Okan ile buluşma').links, ['k-Okan'], 'both were told of: the one whose name it is');
  assert.deepEqual(one(desk(met('b', 'k-Okan Yardımcı'), long), 'Okan ile buluşma').links, ['k-Okan Yardımcı'], 'only he was told of that day'); assert.deepEqual(one(desk(met('c', 'k-Okan (oğlun)'), son), 'Okan ile buluşma').links, ['k-Okan (oğlun)']);
});
