/** A company's memory (C152): who may hear what, and whom a name means. Everybody in here is invented. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { about, above, doing, hears, meant, named, seen, unitsIn } = await import('../src/lib/desk/people.ts');
const { back } = await import('../src/lib/desk/back.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: sirket } = await import('../src/app/api/masa/sirket/route.ts');
const { around, colleague, exampleFirm, firmMap, forWork, spelled, twin, which, whose } = (await import('../src/app/(village)/dashboard/mates.ts')) as any;
const { empty, me } = await import('../src/app/(village)/dashboard/memory.ts');

const u = (id: string, name: string, up?: string) => ({ id, name, ...(up ? { in: up } : {}) }), t = (text: string, unit: string | null = null, at = 1) => ({ id: text.slice(0, 9), text, at, unit });
const firm = (): any => ({
  id: 'f', name: 'Nar Atölye', owner: 'lale', code: 'gizlikod', units: [u('fin', 'Finans'), u('sat', 'Satış'), u('uru', 'Ürün'), u('mob', 'Mobil', 'uru'), u('tas', 'Tasarım', 'uru')],
  people: [
    { id: 'ben', name: 'Ece Baran', unit: 'mob', role: 'uygulama', told: [t('Giriş ekranı bitti.', 'mob', 5)] },
    { id: 'ece1', name: 'Ece Demir', unit: 'fin', role: 'bütçe', told: [t('Bütçeyi kapattım.', 'fin', 3)] },
    { id: 'ece2', name: 'Ece Kaya', unit: 'sat', role: 'büyük müşteriler', told: [] },
    { id: 'onur', name: 'Onur Aksu', unit: 'tas', role: 'arayüz', told: [t('Ece Kaya sunum istedi. Yarın veriyorum.', null, 4)] },
    { id: 'mert', name: 'Mert Yalın', unit: 'mob', role: 'test', told: [] },
    { id: 'mert2', name: 'Mert Öz', unit: 'fin', role: 'fatura', told: [] },
    { id: 'lale', name: 'Lale Tuna', unit: 'uru', role: 'ürün başı', lead: true, told: [t('Sürüm ayın dokuzunda.', 'uru', 2)] },
  ],
});
const one = (m: any) => m && ('one' in m ? m.one.id : m.some.map((x: any) => x.id));

test('a name is whoever the sentence speaks of, and never the one who says it', () => {
  const c = firm();
  assert.equal(one(meant(c, 'ben', 'Ece', 'Bütçeyi Ece gönderdi.')), 'ece1');
  assert.equal(one(meant(c, 'ben', 'Ece', 'Finanstaki Ece aradı.')), 'ece1');
  assert.equal(one(meant(c, 'ben', 'Ece', 'Ece müşterilerle görüştü, satıştan iyi haber var.')), 'ece2');
  assert.deepEqual(one(meant(c, 'ben', 'Ece', 'Ece ile kahve içtik.')), ['ece1', 'ece2'], 'nothing settles it, so it is asked');
  assert.equal(one(meant(c, 'onur', 'Ece', 'Uygulamayı Ece bitirdi.')), 'ben');
  assert.equal(one(meant(c, 'ben', 'Ece Kaya')), 'ece2');
  assert.equal(one(meant(c, 'ben', 'Mert', 'Mert geldi.')), 'mert', 'the one of their own unit');
  assert.equal(one(meant(c, 'ben', 'Mert', 'Mert faturayı kesti.')), 'mert2');
  assert.equal(meant(c, 'ben', 'Zeki', 'Zeki geldi.'), null);
  assert.deepEqual(named(c, 'ben', 'Onur’un ekranını gördüm. Ecem geldi. Finanstan Ece’ye yazdım.').map((x: any) => x.mate.id), ['onur', 'ece1']);
});

test('a unit hears itself, what is inside of it and what it is inside of; another does not', () => {
  const c = firm(), who = (id: string) => c.people.find((m: any) => m.id === id), said = (id: string) => who(id).told[0];
  assert.deepEqual(above(c.units, 'mob'), ['mob', 'uru']);
  assert.equal(hears(c, who('mert'), 'ben', said('ben')), true);
  assert.equal(hears(c, who('lale'), 'ben', said('ben')), true);
  assert.equal(hears(c, who('onur'), 'ben', said('ben')), false, 'design is beside mobile, not in it');
  assert.equal(hears(c, who('mert'), 'lale', said('lale')), true);
  assert.equal(hears(c, who('ece1'), 'lale', said('lale')), false);
  const mine = seen(c, 'ece1');
  assert.equal(mine.code, undefined);
  assert.deepEqual(mine.people.flatMap((m: any) => m.told.map((x: any) => x.text)), ['Bütçeyi kapattım.', 'Ece Kaya sunum istedi. Yarın veriyorum.']);
  assert.equal(seen(c, 'baskasi').people.every((m: any) => !m.told.length), true);
  assert.equal(seen(c, 'lale').code, 'gizlikod');
  // Where somebody's unit is gone, what was told inside of it is not everybody's.
  const less = { ...c, units: c.units.filter((x: any) => x.id !== 'fin') };
  assert.equal(hears(less, who('onur'), 'ece1', said('ece1')), false);
});

test('it can say what somebody does, from themselves and from others', () => {
  const c = firm();
  assert.deepEqual(doing(c, 'ece2').map((w: any) => [w.by.id, w.line]), [['onur', 'Ece Kaya sunum istedi.']]);
  assert.deepEqual(about(c, 'ben', 'finanstaki Ece ne yapıyor?').map((x: any) => [x.title, x.words.length]), [['Ece Demir', 1]]);
  assert.deepEqual(about(c, 'ben', 'Ece ne yapıyor?').map((x: any) => x.title), ['Ece Demir', 'Ece Kaya']);
  assert.deepEqual(about(c, 'ben', 'finansta ne oldu?').map((x: any) => [x.title, x.words[0]?.line]), [['Finans', 'Bütçeyi kapattım.']]);
  assert.deepEqual(about(c, 'ben', 'bugün hava nasıl?'), []);
  assert.deepEqual(unitsIn('finans, satış; ürün: mobil, web'), [{ name: 'Finans' }, { name: 'Satış' }, { name: 'Ürün' }, { name: 'Mobil', in: 'Ürün' }, { name: 'Web', in: 'Ürün' }]);
});

test('on one’s own desk: a colleague is known, somebody from elsewhere is left alone, and what cannot be told apart is asked once', () => {
  const c = firm(), person = (id: string, title: string, text = '') => ({ id, title, kind: 'people', text, links: [], at: '2026-12-01', src: 'El ile', derived: true }), day = (text: string) => ({ id: 'g' + text.length, title: 'gün', kind: 'journal', text, links: [], at: '2026-12-02', src: 'El ile' });
  const desk = (items: any[], more = {}) => ({ ...empty('Ece Baran'), items, ...more }), of = (p: any, n: any) => { const w = colleague(p, c, 'ben', n); return w && ('one' in w ? w.one.id : 'maybe' in w ? '?' + w.maybe.id : w.some.length); };
  const ece = person('p1', 'Ece'), onur = person('p2', 'Onur'), old = person('p3', 'Onur', 'liseden arkadaşın');
  assert.equal(of(desk([ece, day('Bütçeyi Ece gönderdi.')]), ece), 'ece1');
  assert.equal(of(desk([onur, day('Onur arayüzü bitirdi.')]), onur), 'onur');
  assert.equal(of(desk([onur, day('Onur ile sinemaya gittik.')]), onur), '?onur', 'only the name says so');
  assert.equal(of(desk([old, day('Onur ile sinemaya gittik.')]), old), null);
  assert.equal(of(desk([onur, day('Onur arayüzü bitirdi.')], { team: { p2: '-' } }), onur), null, 'they said it is not him');
  const p = desk([ece, day('Ece ile toplantıya girdik.')]), q = whose(p, c, 'ben');
  assert.deepEqual(q.map((x: any) => [x.text, x.pick.map((y: any) => y[0])]), [['Ece derken hangisi?', ['ece1', 'ece2', '-']]]);
  assert.deepEqual(whose({ ...p, deaf: { ['soru.' + q[0].id]: 1 } }, c, 'ben'), []);
  assert.deepEqual(whose({ ...p, team: { p1: 'ece2' } }, c, 'ben'), []);
  assert.deepEqual(['finanstaki', 'Ece Kaya', 'ikisi de değil', 'bilmem'].map((x) => which(c, 'ben', 'Ece', x)), ['ece1', 'ece2', '-', null]);
});

test('said by an Ece, “Ece” is the other one, and each is read by their whole name', () => {
  const c = firm(), p = { ...empty('Ece Baran'), items: [] as any[] }, day = 'Bütçeyi Ece gönderdi. Ece’nin müşterileri aradı, satış iyi. Ece ile kahve içtik. Onur geldi.', x = spelled(p, c, 'ben', day);
  assert.equal(twin(c, 'ben', 'Ece Baran'), true);
  assert.equal(twin(c, 'onur', 'Onur Aksu'), false);
  assert.equal(x.text, 'Bütçeyi Ece Demir gönderdi. Ece Kaya’nin müşterileri aradı, satış iyi. Ece ile kahve içtik. Onur geldi.');
  assert.equal(x.back(x.text), day);
  assert.equal(spelled(p, c, 'ben', 'Cuma Ece ile müşteri sunumuna gireceğim.').text, 'Cuma Ece Kaya ile müşteri sunumuna gireceğim.');
  assert.equal(spelled(p, c, 'ben', 'Cuma Ece ile otele gideceğiz.', [{ quote: 'Cuma Ece ile otele gideceğiz', who: ['Ece Kaya'] }]).text, 'Cuma Ece Kaya ile otele gideceğiz.');
  const old = { id: 'p1', title: 'Ece', kind: 'people', text: 'kız kardeşin', links: [], at: '', src: 'El ile' };
  assert.equal(spelled({ ...p, items: [old] }, c, 'ben', 'Ece aradı, özlemiş.').text, 'Ece aradı, özlemiş.');
  assert.deepEqual(around(c, 'ben', 'Onur ile konuştuk.'), [{ name: 'Onur Aksu', who: 'iş arkadaşın, Tasarım, arayüz' }]);
});

test('of a day only what is about work stands ready for the company', () => {
  const c = firm();
  assert.equal(forWork(c, 'ben', 'Annemle konuştum. Onur ekranı bitirdi. Akşam koştum. Müşteri toplantısı yarına kaldı.'), 'Onur ekranı bitirdi. Müşteri toplantısı yarına kaldı.');
  assert.equal(forWork(c, 'ben', 'Annemle konuştum. Akşam koştum.'), '');
  assert.equal(forWork(null, 'ben', 'Toplantı vardı.'), '');
});

test('the map has everybody in their place, and a line where one spoke of another', () => {
  const m = firmMap(firm()), of = (id: string) => m.items.find((n: any) => n.id === id);
  assert.deepEqual([of('b.mob').links, of('b.fin').links, of('mert').links], [['b.uru'], [me], ['b.mob']]);
  assert.equal([...of('ece2').links, ...of('onur').links].some((x: string) => x === 'onur' || x === 'ece2'), true);
  assert.equal(firmMap(exampleFirm(Date.now())).items.length, 12);
});

const ask = (body: unknown, jar: string, at = '/sirket') => new Request('http://masa.test/api/masa' + at, { method: 'POST', headers: { 'content-type': 'application/json', cookie: jar }, body: JSON.stringify(body) });
let n = 0;
const somebody = async (name: string, mail = `biri${++n}@ornek.test`) => { const r = await masa(ask({ op: 'kayit', mail, name, password: 'uzun-sifre-1' }, '', '')); assert.equal(r.status, 200); return { jar: r.headers.get('set-cookie')!.split(';')[0], id: ((await r.json()) as any).me.id as string }; };
const go = async (who: { jar: string }, body: unknown) => { const r = await sirket(ask(body, who.jar)); return { s: r.status, ...((await r.json()) as any) }; };

test('an office signs up from one address, by its invitation', async () => {
  const boss = await somebody('Lale Tuna', 'sirket2@ornek.test'), code = (await go(boss, { op: 'kur', name: 'Kalabalık' })).company.code, up = async (i: number, davet?: string) => (await masa(new Request('http://masa.test/api/masa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.9.9' }, body: JSON.stringify({ op: 'kayit', mail: `ofis${i}@ornek.test`, name: 'Biri', password: 'uzun-sifre-1', davet }) }))).status;
  for (let i = 0; i < 20; i++) assert.equal(await up(i, code), 200);
  const plain = []; for (let i = 20; i < 34; i++) plain.push(await up(i, i % 2 ? 'uydurma1' : undefined));
  assert.equal(plain.filter((s) => s === 200).length, 12, 'without one it is as it was');
});

test('a company from its founding to the last one out', async () => {
  const lale = await somebody('Lale Tuna', 'sirket1@ornek.test'), ece = await somebody('Ece Demir'), onur = await somebody('Onur Aksu'), none = await somebody('Can Yok');
  assert.equal((await go({ jar: '' }, { op: 'bak' })).s, 401);
  assert.equal((await go(ece, { op: 'kur', name: 'X' })).s, 402, 'not in their plan');
  const made = await go(lale, { op: 'kur', name: 'Nar <b>Atölye</b>', units: 'Finans; Ürün: Mobil, Tasarım' });
  assert.equal(made.s, 200); assert.equal(made.company.name.includes('<'), false);
  const code = made.company.code, unit = (c: any, name: string) => c.units.find((x: any) => x.name === name).id;
  assert.equal((await go(lale, { op: 'kur', name: 'İkinci' })).s, 409);
  assert.equal((await go(ece, { op: 'davet', code: 'yanlis123' })).s, 404);
  assert.deepEqual(Object.keys((await go(ece, { op: 'davet', code })).invite), ['id', 'name', 'units'], 'who is in it is not told before joining');
  const inn = await go(ece, { op: 'katil', code, unit: unit(made.company, 'Finans'), role: 'bütçe' });
  assert.deepEqual([inn.s, inn.me.plan, inn.company.code], [200, 'company', undefined]);
  await go(onur, { op: 'katil', code, unit: unit(made.company, 'Tasarım'), role: 'arayüz' });
  await go(ece, { op: 'anlat', text: 'Maaşlar yattı.' }); await go(ece, { op: 'anlat', text: 'Bütçe kapandı.', all: true });
  const hear = async (who: { jar: string }) => (await go(who, { op: 'bak' })).company.people.flatMap((m: any) => m.told.map((x: any) => x.text));
  assert.deepEqual(await hear(ece), ['Bütçe kapandı.', 'Maaşlar yattı.']);
  assert.deepEqual(await hear(onur), ['Bütçe kapandı.']);
  assert.equal((await go(none, { op: 'bak' })).company, null);
  assert.equal((await go(none, { op: 'anlat', text: 'x' })).s, 404);
  // Joining twice keeps what was told; only whoever runs it moves others about.
  await go(ece, { op: 'katil', code, unit: null, role: '' });
  assert.equal((await hear(ece)).length, 2);
  assert.equal((await go(ece, { op: 'yer', who: onur.id, unit: null, role: 'x' })).s, 403);
  assert.equal((await go(ece, { op: 'cikar', who: onur.id })).s, 403);
  assert.equal((await go(ece, { op: 'birim', units: 'Hukuk' })).s, 403);
  const more = await go(lale, { op: 'birim', units: 'Hukuk; Ürün: Mobil, Araştırma' });
  assert.deepEqual(more.company.units.map((x: any) => x.name), ['Finans', 'Ürün', 'Mobil', 'Tasarım', 'Hukuk', 'Araştırma']);
  const less = await go(lale, { op: 'birim', drop: unit(more.company, 'Tasarım') });
  assert.equal(less.company.people.find((m: any) => m.id === onur.id).unit, unit(more.company, 'Ürün'), 'they go to the unit theirs was in');
  // A unit taken away does not open what was told inside of it.
  await go(lale, { op: 'birim', drop: unit(more.company, 'Finans') });
  assert.deepEqual(await hear(onur), ['Bütçe kapandı.']);
  const fresh = await go(lale, { op: 'kod' });
  assert.notEqual(fresh.company.code, code);
  assert.equal((await go(none, { op: 'davet', code })).s, 404);
  const own = (await go(ece, { op: 'bak' })).company.people.find((m: any) => m.id === ece.id).told[0].id;
  await go(onur, { op: 'geri', id: own }); assert.equal((await hear(ece)).length, 2, 'only one’s own');
  await go(ece, { op: 'geri', id: own }); assert.deepEqual(await hear(ece), ['Maaşlar yattı.']);
  const out = await go(ece, { op: 'ayril' });
  assert.deepEqual([out.company, out.me.plan, out.me.company], [null, 'free', null]);
  assert.equal((await go(lale, { op: 'bak' })).company.people.length, 2);
  await go(lale, { op: 'cikar', who: onur.id });
  assert.equal((await go(onur, { op: 'bak' })).me.plan, 'free');
  await go(lale, { op: 'ayril' });
  assert.deepEqual(await back()!.list('sirket/' + made.company.id + '/kisi'), []);
  assert.equal((await go(none, { op: 'katil', code: fresh.company.code })).s, 404, 'the last one out closes it');
});

test('what is told is read only where whoever runs the company said so, and never with a word its listeners may not hear', async () => {
  const lale = await somebody('Lale Tuna', 'sirket3@ornek.test'), ece = await somebody('Ece Demir'), onur = await somebody('Onur Aksu'), asked: string[] = [], real = globalThis.fetch;
  process.env.ANTHROPIC_API_KEY = 'deneme'; let fail = false;
  globalThis.fetch = (async (_: unknown, init?: RequestInit) => { asked.push(String(init?.body)); if (fail) return new Response('{"type":"error","error":{"type":"invalid_request_error","message":"x"}}', { status: 400, headers: { 'content-type': 'application/json' } }); return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: 'text', text: '1 | is | teslim: Nil Otel | iş: perdeler | kim: ben | süre: altı saat' }] }), { headers: { 'content-type': 'application/json' } }); }) as typeof fetch;
  try {
    const made = await go(lale, { op: 'kur', name: 'Nar Atölye', units: 'Finans; Tasarım' }), code = made.company.code, unit = (name: string) => made.company.units.find((x: any) => x.name === name).id, told = (c: any, who: { id: string }) => c.company.people.find((m: any) => m.id === who.id).told[0];
    await go(ece, { op: 'katil', code, unit: unit('Finans'), role: '' }); await go(onur, { op: 'katil', code, unit: unit('Tasarım'), role: '' });
    assert.equal(told(await go(ece, { op: 'anlat', text: 'Zambak Otel’den borç var, içeride kalsın.' }), ece).work, undefined); assert.equal(asked.length, 0, 'nothing is read before that');
    assert.equal((await go(ece, { op: 'oku', on: true })).s, 403); assert.equal((await go(lale, { op: 'oku', on: true })).company.reads, true); assert.equal((await go(ece, { op: 'bak' })).company.reads, true, 'everybody sees that it is on');
    const said = told(await go(onur, { op: 'anlat', text: 'Nil Otel’in perdelerini ben dikerim, altı saat.', all: true }), onur); assert.deepEqual([said.work[0].what, said.work[0].who, said.work[0].long], ['perdeler', 'ben', 'altı saat']);
    const all = told(await go(ece, { op: 'anlat', text: 'Nil Otel’in faturası üç saat sürer.', all: true }), ece); assert.ok(all && asked.length > 1); for (const x of asked) assert.ok(!x.includes('Zambak'), 'what was told to a unit is not read beside what everybody hears'); assert.ok(asked.at(-1)!.includes('perdelerini ben dikerim'), 'what was just said to everybody is');
    fail = true; const kept = await go(onur, { op: 'anlat', text: 'Kumaş geldi, yarın başlıyorum.', all: true }); assert.equal(kept.s, 200); assert.equal(told(kept, onur).work, undefined, 'where it cannot be read it is told all the same'); fail = false;
    const n = asked.length; await go(lale, { op: 'oku', on: false }); await go(onur, { op: 'anlat', text: 'Nil Otel perdeleri bitti.', all: true }); assert.equal(asked.length, n, 'and it stops when it is turned off');
  } finally { globalThis.fetch = real; delete process.env.ANTHROPIC_API_KEY; }
});
