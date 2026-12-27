/** Deliveries out of what people told their company (C163): what is heard, what each of them may see of it, and what must never be in it. Everybody in here is invented. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { seen, shared } = await import('../src/lib/desk/people.ts');
const { ledger, story, view, planned } = (await import('../src/app/(village)/dashboard/deals.ts')) as any;
const says = (await import('../src/app/(village)/dashboard/dealsays.ts')) as any;
const { called, days, hours, overheard, shut, waits } = (await import('../src/app/(village)/dashboard/said.ts')) as any;
const { exampleFirm } = (await import('../src/app/(village)/dashboard/mates.ts')) as any;
const { busy, sentence } = (await import('../src/app/(village)/dashboard/busy.ts')) as any;
const { empty } = (await import('../src/app/(village)/dashboard/memory.ts')) as any;
const { readWork } = (await import('../src/app/api/dashboard/work.ts')) as any;
const { crew, lastOf } = (await import('../src/app/(village)/dashboard/crew.ts')) as any;

const at = (d: number, h = 9) => +new Date(2027, 0, d, h), NOW = at(11, 10);
type T = [day: number, text: string, unit?: string | null];
const firm = (p: Record<string, [string, string | null, ...T[]]>): any => ({ id: 'f', name: 'Nar Atölye', owner: 'lale', units: [{ id: 'uru', name: 'Ürün' }, { id: 'muh', name: 'Mühendislik', in: 'uru' }, { id: 'sat', name: 'Satış' }], people: Object.entries(p).map(([id, [name, unit, ...told]], n) => ({ id, name, unit, role: '', told: told.map(([d, text, u], i) => ({ id: id + i, text, at: at(d, 9) + i * 6e4 + n * 1e3, unit: u ?? null })) })) });
const DUE: T = [8, 'Defne Otel teslimi 18 Ocak pazartesi, söz verdik.'];
const base = (more: Record<string, T[]> = {}): any => firm({
  sel: ['Selin Kaya', 'sat', DUE, ...(more.sel ?? [])],
  lale: ['Lale Tuna', 'uru', [8, 'Defne Otel’in kapsamını ben yazıyorum, dört saat sürer. Günde iki saat ayırabilirim.'], ...(more.lale ?? [])],
  baran: ['Baran Usta', 'muh', [8, 'Defne Otel’in imalatını ben yapıyorum, on saat sürer. Günde beş saatim var.'], ...(more.baran ?? [])],
  mina: ['Mina Er', 'muh', [8, 'Defne Otel’in son kontrolünü ben yaparım, dört saat. Günde iki saat ayırabilirim.'], ...(more.mina ?? [])],
});
const look = (c: any, who: string, now = NOW) => { const own = seen(c, who), L = ledger(own, now), d = L.deals[0]; return { own, L, d, v: d && view(L, own, d.id, now) }; };
/** All that somebody is shown of it. */
const shown = (c: any, who: string, now = NOW) => { const { own, L, v } = look(c, who, now); assert.ok(v); return JSON.stringify([L, v, v && [says.row(L, own, v, who), says.tight(v), v.ways.map((w: any) => [says.wayName(v, w, (x: any) => says.who(L, own, x, who)), says.stands(v, w), says.granted(L, own, v, w, who, now), says.draft(L, own, v, w, who), says.decision(v, w), Array.from({ length: 9 }, (_, i) => says.onDay(L, v, w, i + 1, (x: any) => says.who(L, own, x, who)))]), says.sources(own, v.deal).map((x: any) => x.line), story(c, who, v.deal.id, now)]]); };

test('the made-up company has the guide’s own table in it, out of what its people said', () => {
  const c = seen(exampleFirm(NOW), 'o-ben'), L = ledger(c, NOW), v = view(L, c, L.deals[0].id, NOW);
  assert.equal(L.deals.length, 1); assert.deepEqual(v.ways.map((w: any) => [w.id, w.end.n, w.end.day]), [['simdi', 6, '2027-01-18'], ['ek', 7, '2027-01-19'], ['konus', 6, '2027-01-18'], ['ayri', 6, '2027-01-18']]); assert.equal(v.ways[3].later, '2027-01-19');
  assert.deepEqual(v.ways.map((w: any) => w.end.min / 60), [18, 23, 22, 18], 'twenty-three hours in writing, twenty-two where they talk first');
});
test('nothing is counted before everything it needs was said, and what is missing is named', () => {
  const c = base(); c.people[2].told = [{ ...c.people[2].told[0], text: 'Defne Otel’in imalatını ben yapıyorum, on saat sürer.' }]; const { L, own, v } = look(c, 'sel');
  assert.deepEqual(v.ways, []); assert.deepEqual(v.gaps, [{ kind: 'saat', who: 'baran' }]); assert.equal(says.asks(L, own, v.deal, v.gaps[0], 'sel'), 'Baran günde kaç saat ayırabiliyor?'); assert.equal(says.asks(L, own, v.deal, v.gaps[0], 'baran'), 'Günde kaç saat ayırabiliyorsun?');
});
test('what somebody may not hear changes nothing for them: not the day, not a word, not what is missing', () => {
  const hours = (h: string) => base({ mina: [[9, `Perşembe yokum. Günde ${h} saat ayırabilirim.`, 'muh']], baran: [[9, `Defne Otel’in imalatı ${h} saat daha sürer, bunu burada tutalım.`, 'muh']] });
  assert.equal(shown(hours('bir'), 'sel'), shown(hours('altı'), 'sel')); assert.equal(shown(hours('bir'), 'sel'), shown(base(), 'sel')); assert.notEqual(shown(hours('bir'), 'lale'), shown(hours('altı'), 'lale'), 'who hears it does see it');
  // Hours that were only ever told inside a unit are, for whoever is outside of it, hours nobody said.
  const hid = base(); for (const t of hid.people[2].told) t.unit = 'muh'; const none = base(); none.people[2].told = []; assert.equal(shown(hid, 'sel'), shown(none, 'sel'));
});
test('a word taken back takes with it all that stood on it', () => {
  const c = base({ baran: [[9, '13 Ocak çarşamba 14.00-16.00 arasında uygun değilim.']] }), had = look(c, 'sel'); assert.equal(had.L.away.length, 1); assert.equal(had.v.ways[0].end.n, 7);
  c.people[2].told = c.people[2].told.filter((t: any) => !t.text.includes('uygun')); assert.equal(shown(c, 'sel'), shown(base(), 'sel'));
  c.people[2].told = []; assert.ok(!/imalat/.test(shown(c, 'sel'))); assert.equal(look(c, 'sel').v.ways[0].end.n, 4, 'the rest of it is counted without what is no longer there');
});
test('of a private calendar only a day and two hours can be said', () => {
  const p = { ...empty('Mina'), items: [{ id: 'g1', title: 'Doktor Kerem Işık', kind: 'meetings', text: 'Kardiyoloji, Levent kliniği. Annem de gelecek.', at: new Date(at(13, 14)).toISOString(), src: 'Takvim', links: [] }, { id: 'g2', title: 'Dişçi', kind: 'meetings', text: '', at: new Date(at(13, 20)).toISOString(), src: 'Takvim', links: [] }, { id: 'g3', title: 'Piknik', kind: 'events', text: '', at: new Date(at(16, 11)).toISOString(), src: 'Takvim', links: [] }] }, c = base();
  assert.deepEqual(busy(p, c, 'mina', NOW), [{ id: 'g1', text: '13 Ocak Çarşamba 14.00-15.00 arasında uygun değilim.' }], 'not an evening, not a weekend'); assert.deepEqual(busy(p, c, 'sel', NOW), [], 'nothing is offered to somebody who has no part in a delivery'); assert.deepEqual(busy({ ...p, deaf: { 'mesgul.g1': 1 } }, c, 'mina', NOW), [], 'and never again after a no');
  const said = base({ mina: [[10, busy(p, c, 'mina', NOW)[0].text]] }); assert.deepEqual(busy(p, said, 'mina', NOW), []); assert.deepEqual(look(said, 'sel').L.away[0].shut, { day: '2027-01-13', from: 840, till: 900 });
  for (const who of ['sel', 'lale', 'baran', 'mina']) for (const w of ['Doktor', 'Kerem', 'Kardiyoloji', 'Levent', 'Annem', 'Dişçi', 'Piknik']) assert.ok(!shown(said, who).includes(w), w);
});
test('two who think differently are both kept, and whoever does it has the last word', () => {
  const c = base({ lale: [[9, 'Defne Otel’in imalatı bence Baran’da on beş saat sürer.']] }), { v, L } = look(c, 'sel'), k = L.deals[0].pieces.find((p: any) => p.what.startsWith("imalat")); assert.equal(k.min, 600); assert.deepEqual(k.others.map((o: any) => [o.who, o.min]), [['lale', 900]]);
  const w = v.ways.find((x: any) => x.id === 'dusunce'); assert.equal(w.end.n, v.ways[0].end.n + 1); assert.equal(v.ways[0].end.day, '2027-01-18');
});
test('what the customer asks for on top is in no plan until somebody says yes', () => {
  const ask: T = [11, 'Defne Otel bir tabela daha istedi.'], will: T = [11, 'Defne Otel’in tabelasını ben yaparım, beş saat sürer.'], c = base({ sel: [ask], baran: [will] }), { v } = look(c, 'sel'); assert.equal(v.ways[0].end.day, '2027-01-18'); assert.deepEqual(v.ways.map((w: any) => w.id), ['simdi', 'ek', 'konus', 'ayri']); assert.equal(planned(ledger(c, NOW), c, NOW).jobs.length, 3);
  assert.equal(look(base({ sel: [ask, ask], baran: [will] }), 'sel').d.pieces.length, 4, 'asked for twice is asked for once');
  for (const [id, days] of [['ek', ['2027-01-19', undefined]], ['ayri', ['2027-01-18', '2027-01-19']]] as const) { const word = says.decision(v, v.ways.find((w: any) => w.id === id)).text, after = look(base({ sel: [ask, [11, word]], baran: [will] }), 'sel').v; assert.deepEqual([after.ways[0].end.day, after.ways[0].later], days, word); }
});
test('late, it says what would make the day; and the way is really a way', () => {
  const c = base({ baran: [[9, 'Defne Otel’in imalatı on beş saat sürer.']] }), { v, L, own } = look(c, 'sel'); assert.equal(v.ways[0].end.day, '2027-01-19'); assert.equal(says.lateBy(v, v.ways[0]), 1); for (const w of v.ways.slice(1)) assert.ok(w.end.day <= '2027-01-18', w.id); assert.equal(says.wayName(v, v.ways[1], (x: any) => says.who(L, own, x)), 'Lale günde 4 saat ayırırsa');
  assert.equal(says.decision(v, v.ways[0]).text, 'Defne Otel teslimi 19 Ocak’a alındı.'); assert.equal(look(base({ baran: [[9, 'Defne Otel’in imalatı on beş saat sürer.']], sel: [[11, 'Defne Otel teslimi 19 Ocak’a alındı.']] }), 'sel').d.due.day, '2027-01-19');
});
test('one person on two deliveries has one day for both', () => {
  const c = base({ sel: [[8, 'Lara Kafe teslimi 14 Ocak, söz verdik.']], baran: [[8, 'Lara Kafe’nin rafını ben yapıyorum, on saat sürer.']] }), own = seen(c, 'sel'), L = ledger(own, NOW), plan = planned(L, own, NOW), v = L.deals.map((d: any) => view(L, own, d.id, NOW)); assert.equal(v[1].ways[0].end.day, '2027-01-12'); assert.equal(v[0].ways[0].end.day, '2027-01-18');
  const used = v[0].ways[0].run.used.filter((u: any) => u.hand === 'baran'), day = new Map<number, number>(); for (const u of used) day.set(u.n, (day.get(u.n) ?? 0) + u.min); assert.ok([...day.values()].every((m) => m <= 300)); assert.equal(plan.hands.filter((h: any) => h.id === 'baran').length, 1);
});
test('what was known on a day can be gone back to, and what came of it is held against it', () => {
  const c = base({ sel: [[19, 'Defne Otel’i teslim ettik.']] }), s = story(c, 'sel', look(c, 'sel').d.id, at(19, 12)); assert.deepEqual(s.map((x: any) => x.day), ['2027-01-15', '2027-01-19'], 'told on a Friday morning, it was for the Friday after'); assert.equal(look(c, 'sel', at(12)).d.delivered, undefined); const d = ledger(c, at(19, 12)).deals[0]; assert.equal(says.went(d, { holidays: [] }, s[0].day), '19 Ocak günü verildi. Sözden 1 gün geç. Son hesap 15 Ocak diyordu, 2 gün şaştı.');
});
test('days, hours and waits are counted by rule', () => {
  const m = at(11, 10); assert.deepEqual(days('salıdan perşembeye kadar', m), [{ day: '2027-01-12', to: '2027-01-14' }]); assert.deepEqual(days('haftaya', m), [{ day: '2027-01-18', to: '2027-01-22' }]); assert.deepEqual(days('çarşamba ve cuma', m), [{ day: '2027-01-13' }, { day: '2027-01-15' }]); assert.deepEqual(days('ayın 12’sinden 15’ine kadar', m), [{ day: '2027-01-12', to: '2027-01-15' }]);
  assert.deepEqual(hours('ikiden dörde kadar'), { from: 840, till: 960 }); assert.deepEqual(hours('14:00 ile 15:30 arası'), { from: 840, till: 930 }); assert.deepEqual(hours('öğleden sonra'), { from: 780, till: 1440 }); assert.equal(waits('iki üç gün'), 3); assert.equal(waits('bir hafta'), 5); assert.deepEqual(shut({ when: 'çarşamba', long: 'öğleden sonra' }, m), [{ day: '2027-01-13', from: 780, till: 1440 }]);
  assert.deepEqual(['kapsamını', 'veri bağlantısını', 'menüyü', 'son kontrolünü'].map(called), ['kapsam', 'veri bağlantısı', 'menü', 'son kontrolü']);
});
test('what is not about a delivery is heard as nothing', () => {
  const k = { people: ['Baran Usta', 'Mina Er'], units: ['Satış'], teller: 'Baran Usta', deals: [], pieces: [] }; for (const s of ['Toplantı iki saat sürdü, herkese teşekkürler.', 'Dükkân bugün on saat açıktı.', 'Mina dün üç müşteriyle görüştü.', 'Acaba cuma yetişir mi?', 'Kahve makinesi bozuldu, haberiniz olsun.']) assert.deepEqual(overheard(s, k), [], s);
});
test('a reader only points: words that do not stand there, and kinds there are none of, are let go', async () => {
  const k = { teller: 'Baran Usta', people: ['Mina Er'], units: [], open: [], before: [] }, say = (out: string, text = 'Defne Otel teslimi 18 Ocak pazartesi. Kurulumu ben yaparım, on saat sürer.') => readWork(text, k, async () => out), row = (l: any) => [l.sort, l.deal, l.what, l.who, l.long, l.when];
  const want = [['teslim', 'Defne Otel', '', '', '', '18 Ocak pazartesi'], ['is', 'Defne Otel', 'kurulum', 'ben', 'on saat', '']];
  assert.deepEqual((await say('1 | teslim | teslim: Defne Otel | gün: 18 Ocak pazartesi\n2 | is | teslim: Defne Otel | iş: kurulum | kim: ben | süre: on saat')).map(row), want); assert.deepEqual((await say('teslim | teslim: Defne Otel | gün: 18 Ocak pazartesi | -\n7 | is | teslim: Defne Otel | iş: kurulum | kim: ben | süre: on saat')).map(row), want, 'a number that is missing or wrong loses nothing');
  assert.deepEqual(await say('1 | teslim | teslim: Defne Otel | gün: 25 Ocak\n2 | maas | kim: ben | süre: on saat\n2 | gun | kim: ben | süre: altı saat\nyok'), []); assert.equal((await say('2 | is | teslim: Defne Otel | iş: kurulum | kim: Kerem | süre: on saat'))[0].who, '', 'nobody of that name was spoken of');
  assert.equal((await say('1 | bitti | teslim: Defne Otel | iş: kurulum | süre: on iki saatte', 'Kurulum on iki saatte biter.'))[0].sort, 'is', 'what will be done is not done'); assert.equal((await say('1 | bekle | teslim: Defne Otel | gün: 18 Ocağa', 'Defne Otel perdeleri 18 Ocağa bekliyor.'))[0].sort, 'teslim'); assert.equal((await say('1 | ek | teslim: Defne Otel | iş: tabela | kim: ben', 'Defne Otel bir de tabela istiyor.'))[0].who, '', 'who says it is asked for is not by that the one who does it');
  assert.deepEqual(await readWork('…', k, async () => { throw Error('asked'); }), [], 'and what is no word is not sent');
});
test('what a word was learned from can be taken back, and then it is gone from the others’ sentences too', () => {
  const read = (c: any, who: string, i: number, work: any[]) => { const t = c.people.find((m: any) => m.id === who).told[i]; t.work = work.map((l) => ({ deal: '', what: '', who: '', long: '', when: '', after: '', quote: t.text, ...l })); }, c = firm({ sel: ['Selin Kaya', 'sat', DUE, [8, 'Defne Otel’in oymasını Baran yapsın. Kaç saat tutar Baran?']], baran: ['Baran Usta', 'muh', [9, 'On bir, elim yatkın.']] });
  read(c, 'sel', 1, [{ sort: 'is', deal: 'Defne Otel', what: 'oyma', who: 'Baran' }]); read(c, 'baran', 0, [{ sort: 'is', deal: 'Defne Otel', what: 'oyma', who: 'ben', long: 'On bir' }]); const had = look(c, 'sel').d.pieces; assert.deepEqual(had.map((p: any) => [p.what, p.who, p.min]), [['oyma', 'baran', 660]]);
  c.people[0].told.pop(); assert.ok(!shown(c, 'sel').includes('oyma')); c.people[0].told = []; assert.deepEqual(ledger(c, NOW).deals, [], 'a name that only somebody else had said makes nothing');
});
test('the whole of it done is not a piece of it done, and an offer to do it is not a yes to the customer', () => {
  const read = (text: string, l: any) => { const c = base({ sel: [[10, 'Defne Otel bir tabela daha istedi.'], [11, text]] }), t = c.people[0].told.at(-1); t.work = [{ deal: 'Defne Otel', what: '', who: '', long: '', when: '', after: '', quote: text, ...l }]; return ledger(c, NOW).deals[0]; };
  assert.ok(read('Defne Otel’i kurduk, imzayı aldım.', { sort: 'bitti', what: 'otel' }).delivered); const done = read('Defne Otel bitti sayılır.', { sort: 'bitti', what: 'otel' }); assert.equal(done.delivered, undefined); assert.ok(done.pieces.filter((p: any) => !p.extra).every((p: any) => p.finished));
  assert.ok(read('Defne Otel’in tabelalarını astık, beğendiler.', { sort: 'bitti', what: 'asmak' }).delivered, 'putting it up is handing it over'); assert.equal(read('Defne Otel’in perdelerini astık, gerisi yarın.', { sort: 'bitti', what: 'perde' }).delivered, undefined); assert.equal(read('Kurulum bitti.', { sort: 'bitti', what: 'kurulum' }).delivered, undefined);
  assert.equal(read('Tabelayı ben yaparım.', { sort: 'ekal', what: 'tabela', who: 'ben' }).pieces.at(-1).extra, 'acik'); assert.equal(read('Tabelayı kabul ettik.', { sort: 'ekal', what: 'tabela' }).pieces.at(-1).extra, 'icinde');
});
test('what is waited for has been on its way since it was said', () => {
  const wait = (d: number) => base({ sel: [[d, 'Defne Otel için belediyenin onayı üç gün sürer.']] }), at_ = (c: any, now: number) => look(c, 'sel', now).v.plan.jobs.find((j: any) => j.wait)?.wait; const c = wait(11); c.people.slice(1).forEach((m: any) => (m.told = [])); assert.equal(at_(c, at(11, 10)), 3); assert.equal(at_(c, at(12, 10)), 2); assert.equal(at_(c, at(20, 10)), 1, 'that it is there is for somebody to say'); assert.equal(at_(wait(11), at(12, 10)), 3, 'and not before what has to come first is done');
});
test('beside somebody’s words stands no name that a listener was never told', () => {
  const c = base({ lale: [[9, 'Gizli Fuar teslimi 20 Ocak, söz verdik.', 'uru'], [9, 'Gizli Fuar’ın standını ben yaparım, iki saat sürer.', 'uru']] }), open = (all: boolean, who = 'lale') => ledger(shared(c, who, all)).deals.map((d: any) => d.name); assert.deepEqual(open(true), ['Defne Otel']); assert.deepEqual(open(false), ['Defne Otel', 'Gizli Fuar']); assert.deepEqual(open(false, 'baran'), ['Defne Otel'], 'told to one unit, and Baran speaks to another');
});
test('the scene has at the work exactly those whose hours go to it that day', () => {
  const { v } = look(base(), 'sel'), w = v.ways[0], land: any = { site: (key: string) => ({ key, x: 0, y: 0, facing: 0, depthM: 8, widthM: 6, door: 0 }), eye: () => ({}) }, as = { lale: 'p0', baran: 'p1', mina: 'p2' }, o = { id: 'x', w, v, as, sign: () => ({ text: '' }) };
  for (let n = 1; n <= lastOf(v, w); n++) assert.deepEqual(crew(o, n + 0.6, land).cast.map((a: any) => a.who).sort(), [...new Set(w.run.used.filter((u: any) => u.n === n).map((u: any) => (as as any)[u.hand]))].sort()); assert.equal(crew(o, lastOf(v, w) + 1.2, land).cast.length, 3); assert.deepEqual(crew(o, 3.7, land), crew(o, 3.7, land));
});
void sentence;
