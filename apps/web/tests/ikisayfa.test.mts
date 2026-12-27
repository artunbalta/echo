/** Two open pages of one desk, each a page of its own with the real saving behind it (C169): a phone and a computer, two tabs, a line that is gone and comes back. */
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
const need = createRequire(import.meta.url), only = need.resolve('server-only');
need.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as never;
process.env.FORENOD_DESKS = 'memory';
const dir = mkdtempSync(join(tmpdir(), 'masa-')); process.env.FORENOD_ACCOUNT = join(dir, 'hesap.json'); test.after(() => rmSync(dir, { recursive: true }));
const { POST: yerel } = await import('../src/app/api/dashboard/route.ts');
const { POST: masa } = await import('../src/app/api/masa/route.ts');
const { POST: defter } = await import('../src/app/api/masa/defter/route.ts');
const { back } = await import('../src/lib/desk/back.ts');
const { opened } = await import('../src/lib/desk/keep.ts');
const { empty } = await import('../src/app/(village)/dashboard/memory.ts');
const { withoutItem } = await import('../src/app/(village)/dashboard/journal.ts');
const { KEY } = await import('../src/app/(village)/dashboard/stored.ts');
type Desk = ReturnType<typeof empty>;
type Account = typeof import('../src/app/(village)/dashboard/account.ts');

/** Whatever a page asks of the browser it asks of its own: every page runs in a place of its own. */
type Browser = { store: Map<string, string>; line: boolean; full?: boolean; jar: string; sent: number; /** On one's own computer. */ home?: boolean };
const here = new AsyncLocalStorage<Browser>(), g = globalThis as Record<string, unknown>, later = globalThis.setTimeout;
g.location = { get hostname() { return here.getStore()?.home ? 'localhost' : 'masa.test'; } };
g.localStorage = { getItem: (k: string) => here.getStore()!.store.get(k) ?? null, setItem: (k: string, v: string) => { const b = here.getStore()!; if (b.full && k.endsWith('sync')) throw Error('full'); b.store.set(k, v); }, removeItem: (k: string) => void here.getStore()!.store.delete(k) };
g.setTimeout = ((f: () => void, ms = 0) => { const t = later(f, ms); if (ms > 1000) t.unref(); return t; }) as never;
g.fetch = async (url: string, o: RequestInit) => {
  const b = here.getStore()!; await new Promise((ok) => later(ok, 1 + Math.random() * 8)); if (!b.line) throw new TypeError('fetch failed'); b.sent++;
  const r = b.home ? await yerel(new Request('http://localhost:4747' + url, { ...o, headers: { ...(o.headers as object), host: 'localhost:4747', origin: 'http://localhost:4747', 'content-length': String(Buffer.byteLength(o.body as string)) } })) : await defter(new Request('http://masa.test' + url, { ...o, headers: { ...(o.headers as object), cookie: b.jar } })); await new Promise((ok) => later(ok, 1 + Math.random() * 8)); if (!b.line) throw new TypeError('answer lost'); return r;
};
let made = 0, pages = 0;
async function person(): Promise<{ jar: string; me: never; id: string }> { const r = await masa(new Request('http://masa.test/api/masa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.' + ++made }, body: JSON.stringify({ op: 'kayit', mail: `sayfa${made}@ornek.test`, name: 'Deniz Er', password: 'uzun-sifre-1' }) })), { me } = (await r.json()) as { me: { id: string } }; return { jar: r.headers.get('set-cookie')!.split(';')[0], me: me as never, id: me.id }; }
const browser = (jar: string): Browser => ({ store: new Map(), line: true, jar, sent: 0 });
/** A page as the desk is one: it opens, is told, puts away, and shows what it is given. */
async function open(b: Browser, me: never) {
  const a = (await import('../src/app/(village)/dashboard/account.ts?sayfa=' + ++pages)) as Account, page = { desk: empty('Ben') as Desk, trouble: '' }, on = <T,>(f: () => T) => here.run(b, f), show = (p: Desk) => { page.desk = p; b.store.set(KEY + 'self', JSON.stringify(p)); };
  const put = (p: Desk) => on(() => { show({ ...p, updated: Math.max(Date.now(), (page.desk.updated || 0) + 1) }); a.keepAccount(page.desk); });
  await on(async () => { a.signedIn(me, { elsewhere: (theirs) => { const [now] = a.meet(theirs, page.desk); show(a.newer(now) as Desk); a.keepAccount(page.desk); }, trouble: (w) => { page.trouble = w; } }); const kept = b.store.get(KEY + 'self'), { profile } = await a.openAccount(kept ? JSON.parse(kept) : null); if (profile) show(profile as Desk); });
  return { page, tell: (id: string, text = id) => put({ ...page.desk, items: [{ id, title: 'Gün', kind: 'journal', text, src: 'El ile', at: new Date().toISOString(), links: ['me'] }, ...page.desk.items] }), change: (id: string, text: string) => put({ ...page.desk, items: page.desk.items.map((n) => (n.id === id ? { ...n, text } : n)) }), erase: (id: string) => put(withoutItem(page.desk, id) as Desk), /** Until nothing waits any more. */ settle: () => on(async () => { for (let i = 0; i < 6; i++) if (await a.settleAccount()) return true; return false; }), again: () => on(() => a.againAccount()), has: () => page.desk.items.map((n) => n.text).sort().join() };
}
const kept = async (id: string) => ((await opened(back()!, id)).profile as Desk).items.map((n) => n.text).sort().join();

test('a phone and a computer told at the same moment: both have both', async () => {
  for (let i = 0; i < 5; i++) {
    const p = await person(), phone = await open(browser(p.jar), p.me), computer = await open(browser(p.jar), p.me); phone.tell('telefon'); computer.tell('bilgisayar'); assert.deepEqual(await Promise.all([phone.settle(), computer.settle()]), [true, true]);
    assert.equal(await kept(p.id), 'bilgisayar,telefon'); phone.tell('sonra'); await phone.settle(); assert.equal(await kept(p.id), 'bilgisayar,sonra,telefon'); assert.equal(phone.has(), 'bilgisayar,sonra,telefon');
  }
});
test('with no line it waits, and it is said that it waits; when the line is back it goes, and what was erased elsewhere stays erased', async () => {
  const p = await person(), one = browser(p.jar), phone = await open(one, p.me); phone.tell('ilk'); phone.tell('silinecek'); await phone.settle(); const computer = await open(browser(p.jar), p.me); assert.equal(computer.has(), 'ilk,silinecek');
  one.line = false; phone.tell('yolda'); assert.equal(await phone.settle(), false); assert.equal(phone.page.trouble, 'yazilmadi'); computer.erase('silinecek'); await computer.settle(); assert.equal(await kept(p.id), 'ilk');
  one.line = true; phone.again(); assert.equal(await phone.settle(), true); assert.equal(await kept(p.id), 'ilk,yolda'); assert.equal(phone.has(), 'ilk,yolda'); assert.equal(phone.page.trouble, '');
});
test('told with no line, and the page closed: opened again it is there, and goes', async () => {
  const p = await person(), one = browser(p.jar), phone = await open(one, p.me); phone.tell('ilk'); phone.tell('silinecek'); await phone.settle(); const computer = await open(browser(p.jar), p.me); one.line = false; phone.tell('yolda'); await phone.settle();
  computer.erase('silinecek'); computer.tell('evde'); await computer.settle(); one.line = true; const again = await open(one, p.me); assert.equal(again.has(), 'evde,ilk,yolda'); await again.settle(); assert.equal(await kept(p.id), 'evde,ilk,yolda');
});
test('the answer that was lost: what was written once is there once', async () => {
  const p = await person(), one = browser(p.jar), phone = await open(one, p.me); phone.tell('ilk'); const going = phone.settle(); await new Promise((ok) => later(ok, 9)); one.line = false; await going; one.line = true; phone.again(); await phone.settle(); assert.equal(await kept(p.id), 'ilk'); assert.equal(phone.has(), 'ilk');
});
test('two tabs of one browser: what one erased is not brought back by the other, before or after it is opened again', async () => {
  const p = await person(), b = browser(p.jar), left = await open(b, p.me); left.tell('bir'); left.tell('iki'); await left.settle(); const right = await open(b, p.me); assert.equal(right.has(), 'bir,iki'); left.erase('iki'); await left.settle(); right.tell('üç'); await right.settle(); assert.equal(await kept(p.id), 'bir,üç');
  left.change('bir', 'bir, düzeltildi'); await left.settle(); assert.equal(await kept(p.id), 'bir, düzeltildi,üç'); const third = await open(b, p.me); assert.equal(third.has(), 'bir, düzeltildi,üç'); right.erase('üç'); await right.settle(); await third.settle(); const fourth = await open(b, p.me); assert.equal(fourth.has(), 'bir, düzeltildi');
});
test('a browser that is full keeps no marks: then nothing told is lost', async () => {
  const p = await person(), b = browser(p.jar); b.full = true; const one = await open(b, p.me), two = await open(browser(p.jar), p.me); one.tell('dolu'); two.tell('boş'); await Promise.all([one.settle(), two.settle()]); assert.equal(await kept(p.id), 'boş,dolu'); const again = await open(b, p.me); assert.equal(again.has(), 'boş,dolu');
});
test('somebody else signing in on this computer finds nothing of whoever was here', async () => {
  const p = await person(), q = await person(), b = browser(p.jar), one = await open(b, p.me); one.tell('benim'); await one.settle(); b.jar = q.jar; const other = await open(b, q.me); assert.equal(other.has(), ''); other.tell('onun'); await other.settle(); assert.deepEqual([await kept(p.id), await kept(q.id)], ['benim', 'onun']);
});
test('many small things on two pages at once, erased and told and put right: both end the same, with everything that was not erased', async () => {
  for (let round = 0; round < (Number(process.env.TUR) || 6); round++) {
    const p = await person(), pages2 = [await open(browser(p.jar), p.me), await open(browser(p.jar), p.me)], live = new Set<string>(); let k = 0;
    for (let i = 0; i < 14; i++) { const x = pages2[Math.random() < 0.5 ? 0 : 1], own = x.page.desk.items.map((n) => n.id).filter((id) => live.has(id)); if (own.length && Math.random() < 0.3) { const id = own[Math.floor(Math.random() * own.length)]; x.erase(id); live.delete(id); } else { const id = 'k' + round + '-' + ++k; x.tell(id); live.add(id); } if (Math.random() < 0.6) void x.settle(); if (Math.random() < 0.3) await new Promise((ok) => later(ok, 12)); }
    for (let i = 0; i < 3; i++) for (const x of pages2) { await x.settle(); } for (const x of pages2) { x.tell('son' + pages2.indexOf(x)); await x.settle(); } pages2[0].change('son0', 'son0'); await pages2[0].settle();
    assert.equal(await kept(p.id), [...live, 'son0', 'son1'].sort().join()); assert.equal(pages2[0].has(), await kept(p.id));
  }
});

test('told with no line and opened again: made one with the file it is newer than the file, and another open page does not write over it', async () => {
  for (const home of [true, false]) {
    rmSync(process.env.FORENOD_ACCOUNT!, { force: true });
    const p = home ? null : await person(), make = (): Browser => ({ ...browser(p?.jar ?? ''), home }), at = async () => (home ? (JSON.parse(readFileSync(process.env.FORENOD_ACCOUNT!, 'utf8')) as Desk).items.map((n) => n.text).filter((t) => /^iki/.test(t)).sort().join() : kept(p!.id));
    const a = await open(make(), p?.me ?? (null as never)); a.tell('iki1'); await a.settle(); const one = make(), b = await open(one, p?.me ?? (null as never)); one.line = false; b.tell('iki2'); await b.settle(); a.tell('iki3'); await a.settle(); one.line = true;
    // Opened again and closed before a word of it was sent; opened once more, with the other page still writing.
    const c = await open(one, p?.me ?? (null as never)); one.line = false; await c.settle(); one.line = true; const d = await open(one, p?.me ?? (null as never)); assert.ok(d.has().includes('iki2'), d.has()); await d.settle(); a.tell('iki4'); await a.settle(); assert.equal(await at(), 'iki1,iki2,iki3,iki4');
  }
});
test('on one’s own computer, in two browsers: the file has what both were told, and what was erased in one stays erased', async () => {
  rmSync(process.env.FORENOD_ACCOUNT!, { force: true });
  const at = () => (JSON.parse(readFileSync(process.env.FORENOD_ACCOUNT!, 'utf8')) as Desk).items.map((n) => n.text).sort().join(), home = (): Browser => ({ ...browser(''), home: true }), a = await open(home(), null as never), other = home(), b = await open(other, null as never);
  a.tell('biri'); b.tell('öteki'); await Promise.all([a.settle(), b.settle()]); assert.equal(at(), 'biri,öteki'); const c = await open(other, null as never); assert.equal(c.has(), 'biri,öteki'); a.tell('sonra'); await a.settle(); c.erase('biri'); await c.settle(); assert.equal(at(), 'sonra,öteki'); a.tell('en son'); await a.settle(); assert.equal(at(), 'en son,sonra,öteki'); assert.equal(a.has(), at());
});
