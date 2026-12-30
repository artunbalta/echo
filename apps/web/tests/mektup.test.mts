/** The letters that wait at the post, and the address of the calendar, from the first press to an account that is closed (C190). The post is a list in this file; nobody is written to. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test, { beforeEach } from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory'; process.env.RESEND_API_KEY = 'deneme';
const { back } = await import('../src/lib/desk/back.ts');
const { tend } = await import('../src/lib/desk/tend.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: defter } = await import('../src/app/api/masa/defter/route.ts');
const { GET: takvim } = await import('../src/app/api/masa/takvim/[jeton]/route.ts');
const { GET: sor, POST: bitir } = await import('../src/app/api/masa/mektup/[jeton]/route.ts');

type Sent = { id: string; to: string[]; subject: string; text: string; html: string; scheduled_at?: string; headers?: Record<string, string>; key?: string; off?: true };
let box: Sent[] = [], down = false, only_ = false; const past = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  if (!String(url).startsWith('https://api.resend.com/emails')) return past(url, init);
  if (down) return new Response('{}', { status: 500 });
  if (only_ && /cancel$/.test(String(url))) return Response.json({ name: 'restricted_api_key' }, { status: 401 });
  const back = /emails\/([\w-]+)\/cancel$/.exec(String(url)); if (back) { const m = box.find((x) => x.id === back[1]); if (!m) return new Response('{}', { status: 404 }); m.off = true; return Response.json({ id: back[1] }); }
  const key = new Headers(init.headers).get('idempotency-key') ?? undefined, same = key && box.find((x) => x.key === key); if (same) return Response.json({ id: same.id });
  const m = { ...JSON.parse(String(init.body)), id: 'm' + (box.length + 1), key } as Sent; box.push(m); return Response.json({ id: m.id });
}) as typeof fetch;
const waiting = () => box.filter((m) => m.scheduled_at && !m.off).map((m) => m.subject);
/** What is done after an answer has gone. */
const settled = async (is: () => boolean) => { for (let i = 0; i < 200 && !is(); i++) await new Promise((ok) => setTimeout(ok, 50)); assert.ok(is()); };
/** Nothing new for a while. */
const quiet = async () => { for (let was = -1; was !== box.length; ) { was = box.length; await new Promise((ok) => setTimeout(ok, 600)); } };
const ask = (body: unknown, jar = '') => new Request('http://masa.test/api/masa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.' + ++n, ...(jar ? { cookie: jar } : {}) }, body: JSON.stringify(body) });
let n = 0;
const fresh = async () => { const mail = `mektup${++n}@ornek.test`, r = await masa(ask({ op: 'kayit', mail, name: 'Defne', password: 'uzun-sifre-1', yes: true })); assert.equal(r.status, 200); return { mail, jar: r.headers.get('set-cookie')!.split(';')[0], me: ((await r.json()) as any).me }; };
const day = (k: number, h = 14) => { const d = new Date(Date.now() + k * 864e5); d.setUTCHours(h, 0, 0, 0); return d.toISOString(); };
const plan = (id: string, title: string, at: string) => ({ id, title, kind: 'meetings', text: title, src: 'El ile', at, links: [], filled: true, day: true, clock: true, state: 'olacak', from: ['g'], who: [] });
const desk = (...items: object[]) => ({ name: 'Defne', zone: 'UTC', items: [{ id: 'g', kind: 'journal', title: '', text: 'x', src: 'El ile', at: new Date().toISOString(), links: [], analysis: 'done' }, ...items] });
const write = async (jar: string, profile: object) => { const { rev } = (await (await defter(ask({ op: 'oku' }, jar))).json()) as any; assert.equal((await defter(ask({ op: 'yaz', profile, rev }, jar))).status, 200); };
const at = (jeton: string) => ({ params: Promise.resolve({ jeton }) }), tokenOf = (url: string) => url.split('/').pop()!;
/** What the one before left on its way arrives first. */
beforeEach(async () => { down = only_ = false; await quiet(); box = []; });

test('nothing is written to anybody who did not ask for it', async () => {
  const p = await fresh(); assert.equal(p.me.letters, true); assert.ok(!p.me.morning);
  await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)))); await new Promise((ok) => setTimeout(ok, 200));
  assert.deepEqual(box, []);
});
test('asked for, moved, called off and ended: the post always holds what is true now', async () => {
  const p = await fresh(); await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)), plan('b', 'Dişçi', day(5))));
  assert.equal((await masa(ask({ op: 'mektup', hour: 3 }, p.jar))).status, 400);
  const r = (await (await masa(ask({ op: 'mektup', hour: 8 }, p.jar))).json()) as any; assert.equal(r.me.morning, 8);
  await settled(() => waiting().some((s) => /Dişçi/.test(s)) && waiting().some((s) => /Pelin/.test(s)));
  const first = box.find((m) => /^Bugün: 14:00 Pelin/.test(m.subject))!; assert.deepEqual(first.to, [p.mail]); assert.equal(first.scheduled_at, day(2, 8)); assert.match(first.headers!['List-Unsubscribe'], /^<http.*\/api\/masa\/mektup\/.+>$/);
  await quiet(); const count = box.length; await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)), plan('b', 'Dişçi', day(5)))); await quiet();
  assert.equal(box.length, count, 'the same desk written again lays down nothing new');
  await write(p.jar, desk({ ...plan('a', 'Pelin’le logo', day(3)) }, { ...plan('b', 'Dişçi', day(5)), state: 'olmadi' }));
  await settled(() => !waiting().some((s) => /Bugün: 14:00 Dişçi/.test(s)) && box.some((m) => !m.off && m.scheduled_at === day(3, 8) && /Pelin/.test(m.subject)));
  assert.ok(first.off, 'the letter of the day it was to be on is taken back');
  const off = tokenOf(/<(.+)>/.exec(first.headers!['List-Unsubscribe'])![1]);
  assert.match(await (await sor(new Request('http://masa.test/x'), at(off))).text(), /Bitsin/); assert.ok(waiting().length, 'a program that only looks at the link ends nothing');
  assert.equal((await bitir(new Request('http://masa.test/x', { method: 'POST', body: 'List-Unsubscribe=One-Click' }), at(off))).status, 200);
  await settled(() => !waiting().length);
  assert.equal(((await (await masa(ask({ op: 'ben' }, p.jar))).json()) as any).me.morning ?? 0, 0);
  assert.match(await (await bitir(new Request('http://masa.test/x', { method: 'POST' }), at(off.slice(0, -3) + 'AAA'))).text(), /artık geçerli değil/);
});
test('where a letter could not be taken back again, none is laid down', async () => {
  const p = await fresh(); await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)))); only_ = true;
  const r = await masa(ask({ op: 'mektup', hour: 8 }, p.jar)); assert.equal(r.status, 503); assert.equal(((await r.json()) as any).error, 'postasiz'); await new Promise((ok) => setTimeout(ok, 200)); assert.deepEqual(box, []);
});
test('a page still being read is waited for: what it says may change the days', async () => {
  const p = await fresh(); await write(p.jar, desk()); await masa(ask({ op: 'mektup', hour: 8 }, p.jar)); await new Promise((ok) => setTimeout(ok, 300)); const was = box.length;
  const d = desk(plan('a', 'Pelin’le logo', day(2))); (d.items[0] as any).analysis = 'pending'; await write(p.jar, d); await new Promise((ok) => setTimeout(ok, 300)); assert.equal(box.length, was);
  (d.items[0] as any).analysis = 'done'; await write(p.jar, d); await settled(() => waiting().some((s) => /Pelin/.test(s)));
});
test('two writes at once lay down each letter once, and a post that is down is tried again the next time', async () => {
  const p = await fresh(); await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)))); await back()!.change(p.me.id, { morning: 8 }); down = true; await tend(back()!, p.me.id, 'http://masa.test'); assert.equal(box.length, 0);
  down = false; await Promise.all([1, 2, 3].map(() => tend(back()!, p.me.id, 'http://masa.test'))); await settled(() => waiting().length > 1);
  assert.equal(new Set(waiting()).size, waiting().length);
});
test('an account that is closed takes its letters with it, and its calendar is gone', async () => {
  const p = await fresh(); await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)))); await masa(ask({ op: 'mektup', hour: 8 }, p.jar)); await settled(() => waiting().length > 0);
  const { me } = (await (await masa(ask({ op: 'takvim', on: true }, p.jar))).json()) as any; assert.equal((await takvim(new Request('http://masa.test/x'), at(tokenOf(me.feed)))).status, 200);
  assert.equal((await masa(ask({ op: 'sil', password: 'uzun-sifre-1' }, p.jar))).status, 200); await settled(() => !waiting().length); await quiet(); assert.deepEqual(waiting(), []);
  assert.equal((await takvim(new Request('http://masa.test/x'), at(tokenOf(me.feed)))).status, 410);
});
test('the calendar has an address of its own, and turned off it is dead for ever', async () => {
  const p = await fresh(); await write(p.jar, desk(plan('a', 'Pelin’le logo', day(2)))); assert.ok(!p.me.feed);
  const on = async (v: boolean) => ((await (await masa(ask({ op: 'takvim', on: v }, p.jar))).json()) as any).me.feed as string | undefined;
  const one = (await on(true))!, get = (u: string, h: Record<string, string> = {}) => takvim(new Request('http://masa.test/x', { headers: h }), at(tokenOf(u)));
  assert.match(one, /^\/api\/masa\/takvim\/.+\.ics$/); const r = await get(one), text = await r.text(); assert.equal(r.headers.get('content-type'), 'text/calendar; charset=utf-8'); assert.match(text, /SUMMARY:Pelin’le logo/);
  assert.equal((await get(one, { 'if-none-match': r.headers.get('etag')! })).status, 304);
  await write(p.jar, desk(plan('a', 'Pelin’le logo', day(3)))); assert.equal((await get(one, { 'if-none-match': r.headers.get('etag')! })).status, 200);
  assert.ok(!(await on(false))); assert.equal((await get(one)).status, 410); const two = (await on(true))!; assert.notEqual(two, one); assert.equal((await get(one)).status, 410); assert.equal((await get(two)).status, 200);
  assert.equal((await get('/x/uydurma.ics')).status, 404);
});
