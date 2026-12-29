/** Accounts, credits and plans of the desk (C151), with invented people and nothing outside this process. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const { DESK, asPlan, gives, dollars } = await import('../src/lib/desk/plans.ts');
const { seal, unseal, cookie, taken, COOKIE } = await import('../src/lib/desk/session.ts');
const { memory, back, secret } = await import('../src/lib/desk/back.ts');
const { asking, book, kept, opened, spent, turn, used, month, within, whoIs } = await import('../src/lib/desk/keep.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: defter } = await import('../src/app/api/masa/defter/route.ts');
const { POST: oku } = await import('../src/app/api/masa/oku/route.ts');
const { POST: dinle } = await import('../src/app/api/masa/dinle/route.ts');

const ask = (body: unknown, jar = '', more: Record<string, string> = {}, url = 'http://masa.test/api/masa') => new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': more.ip ?? '10.0.0.1', ...(jar ? { cookie: jar } : {}), ...more }, body: JSON.stringify(body) });
const jarOf = (r: Response) => r.headers.get('set-cookie')?.split(';')[0] ?? '';
let n = 0;
const fresh = async (password = 'uzun-sifre-1') => { const mail = `kisi${++n}@ornek.test`, r = await masa(ask({ op: 'kayit', mail, name: 'Deniz Er', password }, '', { ip: '10.1.0.' + n })); assert.equal(r.status, 200); return { mail, password, jar: jarOf(r), me: ((await r.json()) as any).me }; };

test('a session says whose it is, and nobody else can write one', () => {
  const pass = { uid: '0b9c7f2e-1111-4222-8333-444455556666', v: 3, until: Date.now() + 1000 }, t = seal(pass, 'k');
  assert.deepEqual(unseal(t, 'k'), pass);
  assert.equal(unseal(t, 'other'), null);
  assert.equal(unseal(t, 'k', 'sifre'), null, 'a session is not a password link');
  assert.equal(unseal(t, 'k', 'masa', pass.until + 1), null);
  assert.equal(unseal(t.slice(0, -2) + 'AA', 'k'), null);
  assert.equal(unseal(Buffer.from(JSON.stringify([pass.uid, 4, pass.until])).toString('base64url') + '.' + t.split('.')[1], 'k'), null);
  assert.equal(unseal(t, ''), null, 'no key, nobody');
  assert.equal(taken(`a=1; ${COOKIE}=${t}; b=2`), t);
  assert.match(cookie(t, true), /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure$/);
});

test('signing up opens a desk, the same address twice does not, and a wrong password says no more than that', async () => {
  const p = await fresh();
  assert.equal(p.me.plan, 'free');
  assert.equal('password' in p.me, false);
  assert.equal((await masa(ask({ op: 'kayit', mail: p.mail.toUpperCase(), name: 'B', password: 'uzun-sifre-2' }))).status, 409);
  assert.equal((await masa(ask({ op: 'kayit', mail: 'a@b.test', name: 'B', password: 'kisa' }))).status, 400);
  const wrong = await masa(ask({ op: 'gir', mail: p.mail, password: 'baska-sifre' })), nobody = await masa(ask({ op: 'gir', mail: 'yok@ornek.test', password: 'baska-sifre' }));
  assert.deepEqual([wrong.status, await wrong.json()], [nobody.status, await nobody.json()]);
  assert.equal((await masa(ask({ op: 'gir', mail: p.mail, password: p.password }))).status, 200);
  assert.equal((await masa(ask({ op: 'ben' }, '', { origin: 'https://baska.test', host: 'masa.test' }))).status, 403);
});

test('one account is never opened by another, and what it may do cannot be asked for', async () => {
  const a = await fresh(), b = await fresh(), desk = (body: unknown, jar: string) => defter(ask(body, jar)), profile = { name: 'A', items: [{ id: 'x', title: 'yalnız A' }] };
  assert.equal((await desk({ op: 'oku' }, '')).status, 401);
  assert.equal((await desk({ op: 'yaz', profile, rev: 0 }, a.jar)).status, 200);
  assert.equal(((await (await desk({ op: 'oku' }, a.jar)).json()) as any).profile.items.length, 1);
  assert.equal(((await (await desk({ op: 'oku', id: a.me.id }, b.jar)).json()) as any).profile, null);
  const r = await masa(ask({ op: 'ad', name: 'Yeni', plan: 'unlimited', forenod_plan: 'unlimited' }, b.jar));
  assert.deepEqual([((await r.json()) as any).me].map((m) => [m.name, m.plan]), [['Yeni', 'free']]);
});

test('two browsers: the second to write is given both and loses nothing', async () => {
  const db = memory(), at = async (rev: number, name: string) => kept(db, 'kisi-bir-1', { name, items: [] }, rev);
  assert.deepEqual(await at(0, 'ilk'), { ok: true, rev: 1 });
  const late = await at(0, 'ikinci');
  assert.equal(late.ok, false);
  assert.deepEqual({ rev: late.rev, profile: (late as any).profile.name }, { rev: 1, profile: 'ilk' });
  assert.deepEqual(await at(1, 'ikinci'), { ok: true, rev: 2 });
  assert.equal(((await opened(db, 'kisi-bir-1')).profile as any).name, 'ikinci');
});

test('a changed password closes every other session; a closed account leaves nothing', async () => {
  const p = await fresh(), other = jarOf(await masa(ask({ op: 'gir', mail: p.mail, password: p.password })));
  assert.equal((await masa(ask({ op: 'sifre', password: 'yanlis-sifre', fresh: 'yepyeni-sifre' }, p.jar))).status, 401);
  const r = await masa(ask({ op: 'sifre', password: p.password, fresh: 'yepyeni-sifre' }, p.jar)), now = jarOf(r);
  assert.equal(await whoIs(ask({}, other)), null);
  assert.equal((await whoIs(ask({}, now)))?.id, p.me.id);
  await defter(ask({ op: 'yaz', profile: { name: 'A', items: [] }, rev: 0 }, now));
  assert.equal((await masa(ask({ op: 'sil', password: 'yepyeni-sifre' }, now))).status, 200);
  assert.equal(await whoIs(ask({}, now)), null);
  assert.equal((await opened(back()!, p.me.id)).profile, null);
});

test('the link for a forgotten password works once, and no answer says who has an account', async () => {
  const p = await fresh(), link = seal({ uid: p.me.id, v: 0, until: Date.now() + 1000 }, secret(), 'sifre');
  assert.equal((await masa(ask({ op: 'unuttum', mail: 'yok@ornek.test' }))).status, 200);
  assert.equal((await masa(ask({ op: 'yenile', token: p.jar.split('=')[1], password: 'yepyeni-sifre' }))).status, 400, 'a session is no such link');
  assert.equal((await masa(ask({ op: 'yenile', token: link, password: 'yepyeni-sifre' }))).status, 200);
  assert.equal((await masa(ask({ op: 'yenile', token: link, password: 'bir-daha-sifre' }))).status, 400);
});

test('credits: one for a telling, none for the rest of it, given back when nothing came of it, and no end where the plan has none', async () => {
  const db = memory(), who = (await db.create('k@ornek.test', 'x', 'K')) as any, most = DESK.free.credits!;
  for (let i = 1; i <= most; i++) { const t = await turn(db, who, true); assert.ok(t.ok && t.used === i); }
  assert.deepEqual(await turn(db, who, true), { ok: false, why: 'kredi' });
  assert.equal(await used(db, who), most, 'what was refused is not counted');
  assert.equal((await turn(db, who, false)).ok, true, 'the telling that was begun is finished');
  const b = (await db.create('l@ornek.test', 'x', 'L')) as any, t = await turn(db, b, true); assert.ok(t.ok); await t.giveBack();
  assert.equal(await used(db, b), 0);
  const free = { ...who, plan: 'unlimited' as const };
  for (let i = 0; i < 40; i++) assert.equal((await turn(db, free, true)).ok, true);
  const long = Date.UTC(2027, 0, 5);
  assert.deepEqual(await turn(db, who, true, long), { ok: false, why: 'kredi' }, 'what is given once does not come again with the month');
  const up = (await db.create('n@ornek.test', 'x', 'N')) as any, paid = { ...up, plan: 'pro' as const };
  for (let i = 0; i < most; i++) await turn(db, up, true);
  const first = await turn(db, paid, true);
  assert.ok(first.ok && first.used === 1, 'whoever moves up begins with all of it');
  assert.equal(await used(db, paid, long), 0, 'for Pro a new month begins again');
  assert.equal((await turn(db, up, true, long)).ok, false, 'and coming back is no way to the free ones again');
  assert.equal(month(Date.UTC(2026, 11, 27)), '2027-01-01T00:00:00.000Z');
});

test('nobody reads for nothing by never saying it is the first', async () => {
  const db = memory(), who = (await db.create('m@ornek.test', 'x', 'M')) as any; let i = 0;
  while (i < 5000 && (await turn(db, who, false, Date.UTC(2027, 0, 1) + i * 60_000)).ok) i++;
  assert.equal(i, DESK.free.credits! * 8);
  assert.equal(await within(db, 'x', 'y', 1), true);
  assert.equal(await within(db, 'x', 'y', 1), false);
  assert.equal(await within({ ...db, hit: async () => { throw Error(); } }, 'x', 'y', 1), false, 'where tries cannot be counted nobody is let in');
});

test('what reading cost is written down in dollars, for them and for all, and shown only where nobody counts', async () => {
  const { microsOf, tenths, plus, none, useOf } = await import('../src/lib/desk/spent.ts');
  // Four readings of invented people as the live reader billed them on 27 December 2026.
  for (const [u, dollars] of [[{ fresh: 4064, wrote: 16431, kept: 1225, out: 4528 }, 0.00474], [{ fresh: 4922, wrote: 8793, kept: 8640, out: 5128 }, 0.00424], [{ fresh: 19902, wrote: 12490, kept: 57160, out: 16649 }, 0.01245], [{ fresh: 39560, wrote: 39232, kept: 131388, out: 37389 }, 0.02887]] as const) assert.ok(Math.abs(microsOf(u) / 1e6 - dollars) < 6e-6, String(microsOf(u)));
  assert.deepEqual(plus(none(), useOf({ input_tokens: 3, output_tokens: 4, cache_creation_input_tokens: null, cache_read_input_tokens: 5 })), { fresh: 3, wrote: 0, kept: 5, out: 4 });
  assert.deepEqual([tenths(4740, 0.73), tenths(4740, 0.75), tenths(0, 0), tenths(999, 0.998)], [5, 4, 0, 1]);
  let sum = 0; for (let i = 0; i < 1000; i++) sum += tenths(4740, i / 1000); assert.equal(sum, 4740, 'over many it is neither more nor less');
  const db = memory(), a = (await db.create('para1@ornek.test', 'x', 'A')) as any, b = (await db.create('para2@ornek.test', 'x', 'B')) as any, now = Date.UTC(2027, 0, 9), use = { fresh: 0, wrote: 0, kept: 0, out: 6000 };
  await book(db, a, use, now); await book(db, a, use, now); await book(db, b, use, now); assert.deepEqual(await spent(db, a, now), { mine: 0.006, all: 0.009 }); assert.deepEqual(await spent(db, a, now + 40 * 864e5), { mine: 0, all: 0 });
  await book({ hit: async () => { throw Error(); } }, a, use, now);
  const { about } = await import('../src/lib/desk/keep.ts'); assert.equal('spent' in (await about(db, a, true)), false); assert.deepEqual(Object.keys((await about(db, { ...a, plan: 'unlimited' }, true)).spent!), ['mine', 'all']);
});

test('nobody is read for without a session, and only what is a reading is read', async () => {
  const p = await fresh(), at = (s: string) => 'http://masa.test/api/masa/oku?source=' + s, key = process.env.ANTHROPIC_API_KEY; process.env.ANTHROPIC_API_KEY = 'yok';
  try {
    assert.equal((await oku(ask({}, '', {}, at('anla')))).status, 401);
    await masa(ask({ op: 'evet', yes: true }, p.jar));
    assert.equal((await oku(ask({}, p.jar, {}, at('whisper')))).status, 400);
    assert.equal((await oku(ask({ text: 'x'.repeat(400_000) }, p.jar, {}, at('anla')))).status, 413);
  } finally { if (key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = key; }
});

test('the plans: what costs more holds more, an unknown one is the free one, and prices are written in one place', () => {
  assert.equal(asPlan('admin'), 'free'); assert.equal(asPlan('constructor'), 'free'); assert.equal(asPlan(undefined), 'free');
  assert.deepEqual([dollars(DESK.pro.month), dollars(DESK.ultra.month), DESK.ultra.credits], ['$15', '$49', DESK.pro.credits! * 10]);
  for (const g of ['worlds', 'enter', 'roads', 'asks', 'apps'] as const) { assert.equal(gives('free', g), g === 'asks', g); assert.equal(gives('pro', g), true); assert.equal(gives('ultra', g), true); assert.equal(gives('unlimited', g), true); }
  assert.ok(DESK.free.worlds < DESK.pro.worlds && DESK.free.credits! < DESK.pro.credits!);
  for (const f of ['components/landing/life/DeskPlans.tsx', 'app/(village)/dashboard/Settings.tsx', 'app/(site)/pricing/page.tsx']) assert.doesNotMatch(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/\$15 a month, Ultra \$49\.'/, '').replace(/<b>\$0<\/b>/, '').replace(/From \$8,000|From \$500 a month|\$500, once/g, ''), /\$\d/, f);
});

test('looking ahead is not a listening of theirs, and has a limit of its own', async () => {
  const { looking, LOOKS, OPENS } = await import('../src/lib/desk/keep'), n = new Map<string, number>(), hit = async (a: string, b: string, c: string) => { const k = [a, b, c].join(); n.set(k, (n.get(k) ?? 0) + 1); return n.get(k)!; }, day = 864e5, now = Date.parse('2026-12-28T10:00:00Z'), ask = (id: string, plan: 'free' | 'pro', at = now, what: 'yol' | 'ay' = 'yol') => looking({ hit } as never, { id, plan }, what, at);
  for (let i = 0; i < OPENS.day; i++) assert.equal((await ask('a', 'pro')).ok, true); assert.equal((await ask('a', 'pro')).ok, false); assert.equal((await ask('a', 'pro', now, 'ay')).ok, true, 'the months are counted by themselves'); assert.equal((await ask('b', 'pro')).ok, true); assert.equal((await ask('a', 'pro', now + day)).ok, true);
  let free = 0; for (let d = 0; d < 40; d++) for (let i = 0; i < 3; i++) if ((await ask('c', 'free', now + d * day)).ok) free++; assert.equal(free, LOOKS.free); assert.equal((await looking({ hit: async () => { throw Error(); } } as never, { id: 'd', plan: 'pro' }, 'yol')).ok, false, 'where it cannot be counted it is not asked');
});

test('the landing says what was counted: every figure is in the research it names', async () => {
  const { SURE, FIVE } = await import('../src/components/landing/life/figures.ts'), res = (p: string) => readFileSync(new URL('../../../research/' + p + '/RESULTS.md', import.meta.url), 'utf8'), pc = (x: number) => '%' + String(x).replace('.', ',');
  const said = res('crossroads').split('\n').find((l) => l.includes('aynı insanlarda Forenod'))!;
  for (const f of SURE) assert.ok(said.includes(pc(f.ours)) && said.includes('%' + f.model), f.what[0]);
  const row = (v: readonly number[]) => v.map(pc).join(' | ');
  for (const v of [FIVE.all, FIVE.first, FIVE.same]) assert.ok(res('five-years').includes(row(v)), row(v));
});

test('told when no listening is left: kept whole and waiting, and what was understood before stands', async () => {
  const { read } = await import('../src/app/(village)/dashboard/journal.ts'), { readBy } = await import('../src/app/(village)/dashboard/nearby.ts'), { empty } = await import('../src/app/(village)/dashboard/memory.ts'), real = globalThis.fetch;
  const day = (id: string, text: string, more: object = {}) => ({ id, title: 'Gün', kind: 'journal' as const, text, src: 'El ile', at: new Date().toISOString(), links: ['ben'], analysis: 'pending' as const, ...more });
  let p = { ...empty('Deniz'), items: [day('a', 'Bugün Mert ile balık tuttuk.')] } as any, told: (number | null)[] = [];
  readBy(true, (n) => told.push(n)); globalThis.fetch = (async () => new Response('{"error":"kredi"}', { status: 402 })) as typeof fetch;
  try { await read(() => p, 'a', new AbortController().signal, (x) => (p = x)); } finally { globalThis.fetch = real; readBy(false, () => {}); }
  const a = p.items.find((n: any) => n.id === 'a');
  assert.equal(a.waits, true); assert.equal(a.analysis, 'failed'); assert.equal(a.text, 'Bugün Mert ile balık tuttuk.'); assert.ok(told.includes(null));
  // A reader that is only out of reach is another matter: that one can be tried again.
  p = { ...empty('Deniz'), items: [day('b', 'Bugün Mert ile balık tuttuk.')] } as any; readBy(true, () => {}); globalThis.fetch = (async () => new Response('{}', { status: 503 })) as typeof fetch;
  try { await read(() => p, 'b', new AbortController().signal, (x) => (p = x)); } finally { globalThis.fetch = real; readBy(false, () => {}); }
  const b = p.items.find((n: any) => n.id === 'b'); assert.equal(b.analysis, 'failed'); assert.equal(b.waits, undefined);
});

test('what is kept at the reader to make it cheaper changes no word of what it is asked', async () => {
  const { messages } = await import('../src/lib/desk/cloud.ts'), page = 'Metin: Bugün göle gittik.\n\nSelin de geldi.';
  for (const turns of [[page], ['örnek', 'cevap', page + '\n\nŞimdiye kadar bulunanlar: Selin'], ['örnek', 'cevap', page + '\n\nİnsanlar: Selin'], ['a', 'b', 'c', 'd', page]]) {
    const sent = messages(turns);
    assert.deepEqual(sent.map((m) => m.content.map((c) => c.text).join('')), turns);
    assert.deepEqual(sent.map((m) => m.role), turns.map((_, i) => (i % 2 ? 'assistant' : 'user')));
    assert.ok(sent.flatMap((m) => m.content).filter((c) => 'cache_control' in c).length <= 3, 'with the instructions, no more than the four places there are');
  }
});

test('asking takes nothing from what is left to be listened to, and has an end of its own', async () => {
  const db = memory(), who = (await db.create('soru@ornek.test', 'x', 'S')) as any, at = Date.UTC(2027, 0, 5);
  for (let i = 0; i < 120; i++) assert.equal((await asking(db, who, at)).ok, true); assert.equal((await asking(db, who, at)).ok, false, 'an hour has an end'); assert.equal((await asking(db, who, at + 3_600_000)).ok, true);
  assert.equal(await used(db, who, at), 0); assert.equal((await turn(db, who, true, at)).ok, true, 'a page is still read');
  const jar = (await fresh()).jar, r = await oku(ask({ text: 'x' }, '', {}, 'http://masa.test/api/masa/oku?source=soru')); assert.ok([401, 503].includes(r.status), 'nobody who is not signed in is listened to'); assert.ok(jar);
});

test('a key for meeting notes goes to Granola and nowhere else, only for whoever is signed in and has apps in their plan', async () => {
  const { POST: granola } = await import('../src/app/api/masa/granola/route.ts'), key = 'grn_' + 'x'.repeat(66), url = 'http://masa.test/api/masa/granola', call = (body: unknown, jar = '', more = {}) => granola(ask(body, jar, more, url));
  const real = globalThis.fetch, warn = console.warn, seen: { url: string; auth: string }[] = [], lines: string[] = []; let next: () => Response = () => Response.json({});
  globalThis.fetch = (async (u: string, init: { headers: { Authorization: string } }) => (seen.push({ url: String(u), auth: init.headers.Authorization }), next())) as never; console.warn = (...a) => void lines.push(a.join(' '));
  try {
    const p = await fresh();
    assert.equal((await call({ key })).status, 401);
    assert.equal((await call({ key }, p.jar, { origin: 'https://baska.test', host: 'masa.test' })).status, 403);
    assert.equal((await call({ key }, p.jar)).status, 402, 'the free plan has no apps in it');
    assert.equal(seen.length, 0, 'and Granola was asked nothing');
    await back()!.change(p.me.id, { plan: 'unlimited' });
    for (const bad of [{}, { key: 'kisa' }, { key: key + '\nx: y' }, { key: 5 }, { key, note: '../users' }, { key, note: 'not_a?include=transcript' }]) assert.equal((await call(bad, p.jar)).status, 400, JSON.stringify(bad).slice(0, 40));
    assert.equal(seen.length, 0);
    next = () => Response.json({ notes: [{ id: 'not_1', title: null, created_at: '2026-12-28T10:00:00Z', owner: { name: 'Mert', email: 'mert@ornek.test' } }, { title: 'kimliksiz' }], hasMore: true, cursor: 'c' });
    assert.deepEqual(await (await call({ key }, p.jar)).json(), { me: 'Mert', notes: [{ id: 'not_1', title: '', at: '2026-12-28T10:00:00Z' }] });
    next = () => Response.json({ summary_text: 'Bütçe konuşuldu.', created_at: '2026-12-27T10:00:00Z', calendar_event: { scheduled_start_time: '2026-12-28T13:00:00Z' }, attendees: [{ name: 'Mert', email: 'mert@ornek.test' }], private_notes_text: 'özel', transcript: null });
    const one = await call({ key, note: 'not_1' }, p.jar); assert.equal(one.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await one.json(), { summary: 'Bütçe konuşuldu.', at: '2026-12-28T13:00:00Z' }, 'who was there and what was scribbled beside it are not passed on');
    assert.deepEqual(seen, [{ url: 'https://public-api.granola.ai/v1/notes?page_size=30', auth: 'Bearer ' + key }, { url: 'https://public-api.granola.ai/v1/notes/not_1', auth: 'Bearer ' + key }]);
    for (const [theirs, ours] of [[401, 400], [403, 403], [404, 404], [429, 429], [500, 502], [302, 502]] as const) { next = () => new Response(null, { status: theirs }); const r = await call({ key }, p.jar), e = ((await r.json()) as any).error; assert.equal(r.status, ours, String(theirs)); assert.ok(e.length > 10 && !e.includes(key)); }
    next = () => { throw Error(key); }; const down = await call({ key }, p.jar); assert.equal(down.status, 502); assert.ok(!(await down.text()).includes(key));
    assert.ok(!lines.join().includes('grn_'), 'a key is written to no log');
  } finally { globalThis.fetch = real; console.warn = warn; }
});

test('what is most their own is read only for somebody who said yes to it, and the yes is taken back as easily (C189)', async () => {
  const keys = { ANTHROPIC_API_KEY: 'yok', GROQ_API_KEY: 'yok', FORENOD_EAR: '1' }, was = Object.keys(keys).map((k) => [k, process.env[k]] as const); Object.assign(process.env, keys);
  try {
    const look = (jar: string) => oku(ask({}, jar, {}, 'http://masa.test/api/masa/oku?source=bilinmeyen')).then(async (r) => [r.status, ((await r.json()) as any).error]);
    const hear = (jar: string) => dinle(ask({ op: 'yer', kisa: true }, jar, {}, 'http://masa.test/api/masa/dinle')).then(async (r) => [r.status, ((await r.json()) as any).error]);
    const p = await fresh(); assert.equal(p.me.yes, false, 'an account made without the tick has not said it');
    assert.deepEqual(await look(p.jar), [403, 'evet']); assert.deepEqual(await hear(p.jar), [403, 'evet']);
    for (const no of ['true', 1, null, undefined]) assert.equal(((await (await masa(ask({ op: 'evet', yes: no }, p.jar))).json()) as any).me.yes, false, 'only a yes is a yes');
    const said = await masa(ask({ op: 'evet', yes: true }, p.jar)); assert.equal(((await said.json()) as any).me.yes, true);
    assert.deepEqual(await look(p.jar), [400, 'eksik'], 'from here on it is looked at what was asked'); assert.notEqual((await hear(p.jar))[1], 'evet');
    assert.equal(((await (await masa(ask({ op: 'evet', yes: false }, p.jar))).json()) as any).me.yes, false); assert.deepEqual(await look(p.jar), [403, 'evet']);
    assert.equal((await masa(ask({ op: 'evet', yes: true }))).status, 401, 'and nobody says it for somebody else');
    const r = await masa(ask({ op: 'kayit', mail: 'evetli@ornek.test', name: 'Deniz Er', password: 'uzun-sifre-1', yes: true }, '', { ip: '10.1.9.1' })); assert.equal(((await r.json()) as any).me.yes, true, 'said at the door');
    const again = await masa(ask({ op: 'gir', mail: 'evetli@ornek.test', password: 'uzun-sifre-1' }, '', { ip: '10.1.9.2' })); assert.equal(((await again.json()) as any).me.yes, true, 'and kept');
  } finally { for (const [k, v] of was) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
