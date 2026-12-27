/** The second listener (C165): what is asked of it, what becomes of its answers, and who may see them. No network; everybody in here is invented. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { seen } = await import('../src/lib/desk/people.ts');
const { ledger, view, story } = (await import('../src/app/(village)/dashboard/deals.ts')) as any;
const { listen, round, SECOND, touched, unheard } = (await import('../src/app/(village)/dashboard/again.ts')) as any;
const says = (await import('../src/app/(village)/dashboard/dealsays.ts')) as any;
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: sirket } = await import('../src/app/api/masa/sirket/route.ts');

const at = (d: number, h = 9) => +new Date(2027, 0, d, h), NOW = at(11, 10), L0 = { deal: '', what: '', who: '', long: '', when: '', after: '' };
const say = (id: string, day: number, text: string, work: any[] | undefined, unit: string | null = null): any => ({ id, text, at: at(day) + Number(id.slice(1)) * 6e4, unit, ...(work ? { work: work.map((l) => ({ ...L0, quote: text, ...l })) } : {}) });
/** A sign shop: the letters are cut and then painted. The first listening gave the painting to the wrong person. */
const DUE = () => say('t1', 8, 'Menekşe Pansiyon’un tabelaları 18 Ocak’ta asılacak.', [{ sort: 'teslim', deal: 'Menekşe Pansiyon', when: '18 Ocak’ta' }]);
const CUT = () => say('t2', 8, 'Harfleri ben kesiyorum, on saat. Günde beş saatim var.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'harfler', who: 'ben', long: 'on saat' }, { sort: 'gun', who: 'ben', long: 'beş saat' }]);
const PAINT = () => say('t3', 8, 'Boyayı Lale yapar, dört saat. Harfler kesilmeden olmaz.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'boya', who: 'Baran', long: 'dört saat' }]);
const firm = (mina: any[], baran: any[], lale: any[] = []): any => ({ id: 'f', name: 'Nar Tabela', owner: 'lale', reads: true, units: [{ id: 'ato', name: 'Atölye' }, { id: 'sat', name: 'Satış' }], people: [{ id: 'mina', name: 'Mina Er', unit: 'sat', role: '', told: mina }, { id: 'baran', name: 'Baran Usta', unit: 'ato', role: '', told: baran }, { id: 'lale', name: 'Lale Tuna', unit: 'ato', role: '', told: lale }] });
const base = () => firm([DUE()], [CUT(), PAINT()]);
/** Answers each sentence by what is in it. */
const answers = (r: any, p: (text: string) => number) => async () => r.asked.map((q: any, i: number) => `${i + 1}: ${p(q.text)}`).join('\n');
const again = async (c: any, id: string, p: (text: string) => number) => { const r = round(c, id), a = await listen(r, answers(r, p)); for (const m of c.people) for (const t of m.told) if (t.id === id) t.again = a; return { r, a }; };
const look = (c: any, who = 'mina', now = NOW) => { const own = seen(c, who), L = ledger(own, now), d = L.deals[0]; return { own, L, d, v: view(L, own, d.id, now) }; }, part = (d: any, what: string) => d.pieces.find((p: any) => p.what === what);
const wrongly = (s: string) => (/boya" işini Baran/.test(s) ? 5 : /"boya" işine, "harfler" bitmeden/.test(s) ? 95 : /bitmeden/.test(s) ? 5 : 90);

test('each thing that was heard is asked in one plain sentence, and so is every order that was not', () => {
  const r = round(base(), 't3'); assert.deepEqual(r.from, ['t1', 't2', 't3']);
  assert.deepEqual(r.asked.map((q: any) => q.text), ['"Menekşe Pansiyon" için söz verilen gün 18 Ocak pazartesi.', '"harfler" işini Baran Usta yapacak.', '"harfler" işinin kalanı 10 saat sürer.', '"boya" işini Baran Usta yapacak.', '"boya" işinin kalanı 4 saat sürer.', '"harfler" işine, "boya" bitmeden başlanamayacağı söylendi.', '"boya" işine, "harfler" bitmeden başlanamayacağı söylendi.', 'Baran Usta günde 5 saat ayırabiliyor.']);
  assert.match(r.text, /^Mesajlar:\n1\. mesaj, 8 Ocak cuma, Mina Er: /); assert.match(r.text, /Bugün: 8 Ocak cuma/);
});
test('what is denied is taken out and asked about, and a missed order is put in', async () => {
  const c = base(); assert.equal(look(c).v.ways[0].end.day, '2027-01-13', 'believed, there is a day'); await again(c, 't3', wrongly);
  const { own, L, d, v } = look(c); assert.equal(part(d, 'boya').who, null); assert.deepEqual(part(d, 'boya').after, [part(d, 'harfler').id]); assert.equal(part(d, 'harfler').who, 'baran');
  assert.deepEqual([v.ways, v.gaps.map((g: any) => g.kind)], [[], ['kim']]); const u = says.unsure(L, own, d, 'mina'); assert.deepEqual(u.map((x: any) => x.text), ['Menekşe Pansiyon’un boya işini Baran yapacak.']); assert.equal(says.unsure(L, own, d, 'baran')[0].text, 'Menekşe Pansiyon’un boya işini ben yapacağım.'); assert.equal(says.covered(v.gaps[0], u), true);
});
test('every kind of thing that is denied leaves a question or a gap, never another number', async () => {
  for (const [no, kinds] of [[/kalanı 4 saat/, ['sure']], [/günde 5 saat/, ['saat']], [/söz verilen gün/, ['tarih']]] as [RegExp, string[]][]) { const c = base(); await again(c, 't3', (s) => (no.test(s) ? 5 : /bitmeden/.test(s) ? 5 : 90)); const { own, L, d, v } = look(c); assert.deepEqual(v.gaps.map((g: any) => g.kind), kinds); assert.equal(says.unsure(L, own, d, 'mina').length, 1); if (kinds[0] !== 'tarih') assert.deepEqual(v.ways, []); }
  const c = base(); c.people[1].told.push(say('t4', 9, 'Boya bitti.', [{ sort: 'bitti', what: 'boya', who: 'ben' }]), say('t5', 9, 'Vidalar için üç gün bekleyeceğiz.', [{ sort: 'bekle', deal: 'Menekşe Pansiyon', what: 'vidalar', long: 'üç gün' }]), say('t6', 9, 'Bir de ışık istediler, üç saat, ben yaparım.', [{ sort: 'ek', what: 'ışık', who: 'ben', long: 'üç saat' }]));
  await again(c, 't6', (s) => (/boya" işi bitti|iş günü beklenecek|sonradan istendi/.test(s) ? 5 : /bitmeden/.test(s) ? 5 : 90)); const { own, L, d, v } = look(c); assert.deepEqual(v.ways, []); assert.deepEqual(new Set(v.gaps.map((g: any) => g.kind)), new Set(['dis', 'ek'])); assert.equal(part(d, 'boya').finished, undefined, 'the four hours of it are counted again'); assert.equal(says.unsure(L, own, d, 'baran').length, 3);
  for (const g of v.gaps) assert.ok(says.asks(L, own, d, g, 'mina'));
});
test('where it is not sure either, what was heard stands; a missed order needs more than that', async () => { const c = base(); await again(c, 't3', () => 50); const { L, d } = look(c); assert.deepEqual([L.doubts, part(d, 'boya').who, part(d, 'boya').after], [[], 'baran', []]); });
test('what was found so once is not given up for one slip, and is for two', async () => {
  const c = base(), sure = (s: string) => (/bitmeden/.test(s) ? 5 : 90), slip = (s: string) => (/söz verilen gün/.test(s) ? 5 : sure(s)), more = (id: string, day: number) => c.people[1].told.push(say(id, day, 'Menekşe Pansiyon’un harflerine başladım.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'harfler', who: 'ben' }]));
  await again(c, 't3', sure); more('t4', 9); await again(c, 't4', slip); assert.equal(look(c).d.due?.day, '2027-01-18'); more('t5', 10); await again(c, 't5', slip); assert.equal(look(c).d.due, undefined); more('t6', 11); await again(c, 't6', sure); assert.equal(look(c).d.due?.day, '2027-01-18');
});
test('said again it is believed, and nobody is asked the same twice', async () => {
  const c = base(); await again(c, 't3', wrongly); c.people[1].told.push(say('t7', 9, 'Boyayı da ben yapacağım.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'boya', who: 'ben' }]));
  assert.equal(part(look(c).d, 'boya').who, 'baran', 'before anybody listened again'); await again(c, 't7', wrongly); assert.equal(part(look(c).d, 'boya').who, 'baran', 'and after'); assert.equal(look(c).v.ways[0].end.day, '2027-01-13');
  const e = base(); await again(e, 't3', wrongly); e.people[2].told.push(say('t7', 9, 'Boyayı ben yapacağım, günde dört saatim var.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'boya', who: 'ben' }, { sort: 'gun', who: 'ben', long: 'dört saat' }])); assert.equal(part(look(e).d, 'boya').who, 'lale'); assert.equal(look(e).L.doubts.length, 0);
});
test('spoken of since, it is not said back to them again; what is still not known is asked plainly', async () => {
  const c = base(), no = (s: string) => (/boya" işinin kalanı/.test(s) ? 5 : /bitmeden/.test(s) ? 5 : 90); await again(c, 't3', no); let x = look(c); assert.equal(says.unsure(x.L, x.own, x.d, 'mina').length, 1); assert.deepEqual(x.v.gaps.map((g: any) => g.kind), ['sure']);
  c.people[2].told.push(say('t4', 9, 'Boya işini yanlış duydun, onu ben yapıyorum.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'boya', who: 'ben' }])); await again(c, 't4', no); x = look(c); assert.equal(part(x.d, 'boya').who, 'lale'); assert.equal(part(x.d, 'boya').min, null); assert.deepEqual(says.unsure(x.L, x.own, x.d, 'mina'), []); assert.ok(x.v.gaps.some((g: any) => g.kind === 'sure'));
});
test('what the day was on an earlier day is told as it was known then', async () => { const c = base(); await again(c, 't3', wrongly); c.people[1].told.push(say('t7', 9, 'Boyayı da ben yapacağım.', [{ sort: 'is', deal: 'Menekşe Pansiyon', what: 'boya', who: 'ben' }])); const s = story(c, 'mina', ledger(c, NOW).deals[0].id, NOW); assert.equal(s.at(-2).day, undefined, 'on the eighth there was no day'); assert.equal(s.at(-1).day, '2027-01-13'); });
test('its answers hold no words, and are for whoever hears everything they were made from, while it stands', async () => {
  const c = base(); c.people[1].told[1].unit = 'ato'; const { a } = await again(c, 't3', wrongly); assert.doesNotMatch(JSON.stringify(a), /boya|Baran|harf|saat/i); assert.deepEqual(a.from, ['t1', 't2', 't3']);
  assert.ok(seen(c, 'lale').people[1].told.find((t) => t.id === 't3')!.again); assert.equal(JSON.stringify(seen(c, 'mina')).includes('again'), false, 'she does not hear the painting at all');
  const less = { ...c, people: c.people.map((m: any) => ({ ...m, told: m.told.filter((t: any) => t.id !== 't2') })) }; assert.equal(seen(less, 'lale').people[1].told[0].again, undefined, 'one of them was taken back'); assert.equal(look(less, 'lale').L.doubts.length, 0);
});
test('it is given only what whoever hears the saying hears, up to it, and only words that were read', () => {
  const c = base(); c.people[2].told = [say('t0', 8, 'Zambak Otel’den borcumuz var.', [], 'ato'), say('t9', 9, 'Yarın toplantı var.', [])]; let r = round(c, 't3'); assert.doesNotMatch(r.text, /Zambak|toplantı/); assert.match(round(c, 't9').text, /toplantı/, 'nothing was heard in it, so the delivery just spoken of is asked about'); assert.equal(round(c, 't0'), null, 'then there was no delivery yet');
  c.people[2].told.push(say('t4', 9, 'Boya dört değil altı saat sürer.', undefined)); assert.equal(round(c, 't4'), null, 'what was not read is not sent'); c.people[1].told.push(say('t5', 9, 'Boya bitti.', [{ sort: 'bitti', what: 'boya', who: 'ben' }])); r = round(c, 't5'); assert.ok(r); assert.doesNotMatch(r.text, /altı saat/);
  c.people[0].told[0].work = undefined; assert.equal(round(c, 't5'), null, 'a delivery that stands on words from before the reading was allowed stays as it is');
});
test('answers that are hardly there are no answers', async () => { const r = round(base(), 't3'); assert.equal(await listen(r, async () => 'Bilemiyorum.'), null); assert.equal(await listen(r, async () => '1: 90\n2: 5'), null); const got = await listen(r, async (s: string, turns: string[]) => { assert.equal(s, SECOND); assert.equal(turns.length, 1); return '1: 90\n2: 90\n3: 90\n4) 29\n5 - 30\n6: 70\n7: 71\n99: 3'; }); assert.equal(got.no.split(' ').length, 2); assert.equal(got.yes.split(' ').length, 5); });
test('the page asks once, about the last thing said, and whoever said it asks first', async () => {
  const c = base(), now = at(8, 9) + 4 * 6e4, tried = new Set<string>(); assert.equal(unheard(c, 'baran', now, tried), 't3'); assert.equal(unheard(c, 'mina', at(8, 9) + 3 * 6e4 + 1000, tried), undefined); assert.equal(unheard(c, 'mina', now + 6e4, tried), 't3'); tried.add('t3'); assert.equal(unheard(c, 'baran', now, tried), undefined); tried.clear();
  assert.equal(unheard({ ...c, reads: undefined }, 'baran', now, tried), undefined); await again(c, 't3', wrongly); assert.equal(unheard(c, 'baran', now, tried), undefined); assert.deepEqual(touched(ledger(c), 't2').map((d: any) => d.name), ['Menekşe Pansiyon']);
});

const ask = (body: unknown, jar: string, to = '/sirket') => new Request('http://masa.test/api/masa' + to, { method: 'POST', headers: { 'content-type': 'application/json', cookie: jar }, body: JSON.stringify(body) }); let n = 0;
const somebody = async (name: string) => { const r = await masa(ask({ op: 'kayit', mail: `sirket-iki${++n}@ornek.test`, name, password: 'uzun-sifre-1' }, '', '')); return { jar: r.headers.get('set-cookie')!.split(';')[0], id: ((await r.json()) as any).me.id as string }; }, go = async (who: { jar: string }, body: unknown) => { const r = await sirket(ask(body, who.jar)); return { s: r.status, ...((await r.json()) as any) }; };
test('on the server: it is asked with thinking, kept beside the saying, loses nothing said meanwhile, and a failure changes nothing', async () => {
  const real = globalThis.fetch, bodies: any[] = []; process.env.ANTHROPIC_API_KEY = 'deneme'; let mid: (() => Promise<unknown>) | undefined, fail = false;
  globalThis.fetch = (async (_: unknown, init?: RequestInit) => { const b = JSON.parse(String(init?.body)); bodies.push(b); const second = JSON.stringify(b.system).includes('Her cümle için'); if (second && mid) { const f = mid; mid = undefined; await f(); } if (second && fail) return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"x"}}', { status: 400, headers: { 'content-type': 'application/json' } }); const text = second ? Array.from({ length: 12 }, (_, i) => `${i + 1}: 3`).join('\n') : JSON.stringify(b.messages).includes('Kumaş geldi') ? 'yok' : '1 | is | teslim: Nil Otel | iş: perdeler | kim: ben | süre: altı saat'; return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: 'text', text }] }), { headers: { 'content-type': 'application/json' } }); }) as typeof fetch;
  try {
    const lale = await somebody('Lale Tuna'), onur = await somebody('Onur Aksu'), code = (await go(lale, { op: 'kur', name: 'Nar Atölye' })).company?.code; assert.ok(code); await go(onur, { op: 'katil', code, unit: null, role: '' }); await go(lale, { op: 'oku', on: true });
    const told = (r: any) => r.company.people.find((m: any) => m.id === onur.id).told, first = told(await go(onur, { op: 'anlat', text: 'Nil Otel’in perdelerini ben dikerim, altı saat.', all: true }))[0]; assert.equal(bodies.length, 1);
    fail = true; assert.equal(told(await go(onur, { op: 'dinle', id: first.id }))[0].again, undefined); fail = false;
    mid = () => go(onur, { op: 'anlat', text: 'Kumaş geldi.', all: true }); const after = await go(onur, { op: 'dinle', id: first.id }), last = bodies.find((b) => JSON.stringify(b.system).includes('Her cümle için')); assert.deepEqual([after.s, told(after).length], [200, 2], 'what was said while it listened is still there'); assert.ok(told(after)[1].again.no); assert.equal(last.thinking.type, 'adaptive');
    const count = bodies.length; await go(lale, { op: 'dinle', id: first.id }); assert.equal(bodies.length, count, 'it is not asked twice'); assert.equal((await go(lale, { op: 'dinle', id: 'uydurma1' })).s, 200); await go(lale, { op: 'oku', on: false }); await go(onur, { op: 'dinle', id: told(after)[0].id }); assert.equal(bodies.length, count, 'nor once the reading is off');
  } finally { globalThis.fetch = real; delete process.env.ANTHROPIC_API_KEY; }
});
