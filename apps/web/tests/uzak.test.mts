/** The listener of the live site (C168): who may use it, how it is counted, what is sent, and what happens where it cannot. Nothing here leaves this process. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
Object.assign(process.env, { FORENOD_DESKS: 'memory', FORENOD_EAR: '1', GROQ_API_KEY: 'deneme-anahtari', FORENOD_EAR_DAILY: '40' });
const { memory } = await import('../src/lib/desk/back.ts');
const { cost, earOn, hear, KINDS, most, room, seat, shut, told } = await import('../src/lib/desk/hearing.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: dinle } = await import('../src/app/api/masa/dinle/route.ts');
const { due, LONG } = await import('../src/app/(village)/dashboard/ear.ts');
const far = await import('../src/app/(village)/dashboard/far.ts');
const { shows } = await import('../src/app/(village)/dashboard/voice.ts');

const real = globalThis.fetch, sent: { url: string; auth: string; form: FormData }[] = [];
const groq = (make: () => Response | Promise<Response>) => { sent.length = 0; globalThis.fetch = (async (url: string, init: RequestInit) => { sent.push({ url: String(url), auth: new Headers(init.headers).get('authorization') ?? '', form: init.body as FormData }); return make(); }) as never; };
const words = (text = ' Bugün Derin’le yürüdük. ', duration = 90) => () => Response.json({ text, duration });
let n = 0;
const join = async () => { const r = await masa(new Request('http://masa.test/api/masa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.' + ++n }, body: JSON.stringify({ op: 'kayit', mail: `ses${n}@ornek.test`, name: 'Deniz Er', password: 'uzun-sifre-1', yes: true }) })); return { jar: r.headers.get('set-cookie')!.split(';')[0], me: ((await r.json()) as { me: { ear?: boolean } }).me }; };
const say = (jar: string, more: Record<string, string> = {}, body: BodyInit = new Uint8Array(4000)) => new Request('http://masa.test/api/masa/dinle', { method: 'POST', headers: { 'content-type': 'audio/webm', ...(jar ? { cookie: jar } : {}), ...more }, body });
const asksRoom = async (jar: string, kisa = false) => ((await (await dinle(new Request('http://masa.test/api/masa/dinle', { method: 'POST', headers: { 'content-type': 'application/json', cookie: jar }, body: JSON.stringify({ op: 'yer', kisa }) }))).json()) as { room: boolean }).room;

test('a recording comes back as words, with the names told and nothing of the person', async () => {
  const { jar, me } = await join(); assert.equal(me.ear, true); assert.equal(await asksRoom(jar), true); groq(words());
  const r = await dinle(say(jar, { 'x-forenod-names': encodeURIComponent('Derin, Koray <x>, Kırık Ev') })); assert.deepEqual([r.status, await r.json(), r.headers.get('cache-control')], [200, { text: 'Bugün Derin’le yürüdük.' }, 'private, no-store']);
  const { url, auth, form } = sent[0]; assert.equal(url, 'https://api.groq.com/openai/v1/audio/transcriptions'); assert.equal(auth, 'Bearer deneme-anahtari');
  assert.deepEqual([...form.keys()].sort(), ['file', 'language', 'model', 'prompt', 'response_format', 'temperature']); assert.equal(form.get('prompt'), 'Derin, Koray x, Kırık Ev.'); assert.equal((form.get('file') as File).name, 'ses.webm'); assert.equal(sent.length, 1);
});
test('nobody else may use it, and no other site', async () => {
  const { jar } = await join(); groq(words());
  assert.equal((await dinle(say(''))).status, 401); assert.equal((await dinle(say(jar, { origin: 'https://baska.test' }))).status, 403); assert.equal((await dinle(say(jar, { 'sec-fetch-site': 'cross-site' }))).status, 403);
  assert.equal((await dinle(say(jar, { 'content-type': 'text/plain' }))).status, 403); assert.equal((await dinle(say(jar, {}, new Uint8Array(20)))).status, 400); assert.equal((await dinle(say(jar, {}, new Uint8Array(4_400_000)))).status, 413); assert.equal(sent.length, 0);
});
test('without a key, or at home, it is not there', async () => {
  const key = process.env.GROQ_API_KEY; process.env.GROQ_API_KEY = ''; assert.equal(earOn(), false); assert.equal((await dinle(say(''))).status, 503); process.env.GROQ_API_KEY = key;
  process.env.FORENOD_EAR = ''; assert.equal(earOn(), false, 'a key in the file of one’s own computer does not turn it on'); process.env.FORENOD_EAR = '1'; assert.equal(earOn(), true);
});
test('a full minute is waited for, a full day is said to everybody, and neither is counted', async () => {
  const a = await join(), b = await join(); groq(() => new Response('{}', { status: 429, headers: { 'retry-after': '7' } }));
  const r = await dinle(say(a.jar)); assert.deepEqual([r.status, r.headers.get('retry-after')], [429, '7']); assert.equal(await asksRoom(b.jar), true);
  groq(() => new Response('{}', { status: 500 })); assert.equal((await dinle(say(a.jar))).status, 503); assert.equal(await asksRoom(b.jar), true);
  groq(() => new Response('{}', { status: 429, headers: { 'retry-after': '860.4' } })); assert.equal((await dinle(say(a.jar))).status, 503); assert.equal(await asksRoom(b.jar), false);
  assert.equal((await dinle(say(b.jar))).status, 503); assert.equal(sent.length, 1, 'a full Groq is not asked again');
});
test('the day is shared: a question stops first, one person cannot take it all, and what cannot be counted is not sent', async () => {
  const db = memory(), now = Date.UTC(2026, 11, 28, 9), free = { plan: 'free' as const }, big = { plan: 'unlimited' as const };
  for (let i = 0; i < most(free); i++) assert.ok(await seat(db, free, 'a', now)); assert.equal(await room(db, free, 'a', false, now), false); assert.equal(await seat(db, free, 'a', now), null); assert.equal(await room(db, free, 'b', false, now), true);
  for (let i = most(free); i < 24; i++) assert.ok(await seat(db, big, 'c', now)); assert.deepEqual([await room(db, big, 'c', true, now), await room(db, big, 'c', false, now)], [false, true]);
  for (let i = 24; i < 40; i++) assert.ok(await seat(db, big, 'c', now)); assert.equal(await seat(db, big, 'c', now), null); assert.equal(await room(db, big, 'd', false, now), false); assert.equal(await room(db, big, 'd', false, now + 864e5), true);
  const s = await seat(db, big, 'e', now + 864e5); await s!.back(); assert.equal(await db.count('masa-ses-gun', 'hepsi', new Date(Date.UTC(2026, 11, 29)).toISOString()), 0);
  await shut(db, now + 864e5); assert.equal(await room(db, big, 'e', false, now + 864e5), false); assert.equal(await room(db, big, 'e', false, now + 864e5 + 36e5), true);
  const broken = { hit: async () => { throw Error(); }, count: async () => { throw Error(); }, back: async () => {} }; assert.equal(await room(broken, big, 'e', false), false); assert.equal(await seat(broken, big, 'e'), null);
});
test('names are cut between two of them, and what it costs is what was said', () => {
  const many = Array.from({ length: 60 }, (_, i) => 'Kişi Adı' + i).join(', '), s = told(many); assert.ok(s.length <= 400 && /Kişi Adı\d+$/.test(s) && many.startsWith(s + ',')); assert.equal(told('Derin, Koray'), 'Derin, Koray'); assert.equal(told(''), '');
  assert.deepEqual([cost(3600), cost(180), cost(2)], [40_000, 2000, cost(10)]); assert.deepEqual(Object.keys(KINDS).map((k) => /^audio\//.test(k)), [true, true, true, true]);
});
test('a telling is one recording: cut at a breath after four minutes, and never too heavy to send', () => {
  const c = { spoke: true, since: 0, loud: 0 }; assert.equal(due({ ...c, loud: 100_000 }, 101_000, LONG), false); assert.equal(due({ ...c, loud: 240_000 }, 240_300, LONG), false); assert.equal(due({ ...c, loud: 240_000 }, 240_700, LONG), true);
  assert.equal(due({ ...c, loud: 540_001 }, 540_001, LONG), true); assert.equal(due({ ...c, loud: 60_000 }, 60_000, LONG, 3_700_000), true); assert.equal(due({ ...c, loud: 6000 }, 6600), true, 'beside the page it is as it was');
});
test('the page waits a full minute out, tries a dropped line again, and gives up with the recording still in hand', async () => {
  const waits: number[] = [], pause = async (ms: number) => { waits.push(ms); }, b = new Blob([new Uint8Array(900)], { type: 'audio/webm;codecs=opus' }), answers: (() => Response)[] = []; let heads: Headers | undefined;
  globalThis.fetch = (async (_: string, init: RequestInit) => { heads = new Headers(init.headers); return answers.shift()!(); }) as never;
  answers.push(() => new Response('{}', { status: 429, headers: { 'Retry-After': '7' } }), () => new Response('{}', { status: 429 }), () => Response.json({ text: 'Yürüdük.' })); assert.equal(await far.writeFar(b, ['Çağla', 'Koray'], pause), 'Yürüdük.'); assert.deepEqual(waits, [7000, 6000]);
  answers.push(() => { throw TypeError('line'); }, () => Response.json({ text: 'Yürüdük.' })); assert.equal(await far.writeFar(b, ['Çağla', 'Koray'], pause), 'Yürüdük.');
  assert.deepEqual([heads!.get('content-type'), decodeURIComponent(heads!.get('x-forenod-names')!)], ['audio/webm', 'Çağla, Koray']);
  answers.push(...Array.from({ length: 2 }, () => () => new Response('{}', { status: 503 }))); await assert.rejects(far.writeFar(b, [], pause)); answers.push(() => Response.json({ error: 'dolu' }, { status: 503 })); await assert.rejects(far.writeFar(b, [], pause)); answers.push(() => new Response('{}', { status: 401 })); await assert.rejects(far.writeFar(b, [], pause)); assert.equal(answers.length, 0);
});
test('the browser alone, once they chose it; and it is asked before anything is sent', () => {
  const g = globalThis as unknown as Record<string, unknown>, was = [g.location, g.localStorage, g.MediaRecorder], kept = new Map<string, string>(); g.location = { hostname: 'forenod.com' }; g.MediaRecorder = class {}; g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  assert.equal(far.far(), false); far.hearBy(true); assert.equal(far.far(), true); assert.equal(far.choice(), null); far.choose('tarayici'); assert.equal(far.far(), false); far.choose('groq'); assert.equal(far.far(), true);
  g.location = { hostname: 'localhost' }; assert.equal(far.far(), false, 'never at home'); far.hearBy(false); [g.location, g.localStorage, g.MediaRecorder] = was;
});
test('the recording is believed unless most of it is missing', () => { assert.equal(far.fuller('bugün derinle modada kahve içtik', 'Bugün Derin’le Moda’da kahve içtik.'), 'Bugün Derin’le Moda’da kahve içtik.'); assert.equal(far.fuller('bugün derinle modada kahve içtik sonra eve döndük', 'Bugün.'), 'bugün derinle modada kahve içtik sonra eve döndük'); assert.equal(far.fuller('', 'Merhaba.'), 'Merhaba.'); assert.equal(far.fuller('merhaba', ''), 'merhaba'); });
test('words run along only where the browser can do both at once', () => {
  const g = globalThis as unknown as { SpeechRecognition?: unknown }, was = g.SpeechRecognition; g.SpeechRecognition = class {};
  assert.deepEqual(['Mozilla/5.0 (Macintosh) Chrome/143.0 Safari/537', 'Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537 Edg/143.0', 'Mozilla/5.0 (Linux; Android 15) Chrome/143.0 Mobile Safari/537', 'Mozilla/5.0 (Macintosh) Version/18 Safari/605', 'Mozilla/5.0 (iPhone) CriOS/143 Mobile Safari/604'].map((u) => shows(u)), [true, true, false, false, false]);
  g.SpeechRecognition = undefined; assert.equal(shows('Mozilla/5.0 (Macintosh) Chrome/143.0 Safari/537'), false); g.SpeechRecognition = was;
});
test.after(() => { globalThis.fetch = real; });
