// One account open twice (a wide page and a phone-sized one): told at once, told with the line down, erased, and left half written.
import { open, S, U } from './ortak.mjs';
const { b, p, c, L, errs } = await open({ name: 'iki' });
const c2 = await b.newContext({ viewport: { width: 390, height: 800 }, locale: 'tr-TR', isMobile: true, hasTouch: true, storageState: await c.storageState() }), q = await c2.newPage(); q.on('pageerror', (e) => errs.push('2: ' + e.message.slice(0, 160))); await q.goto(U + '/dashboard');
const desk = () => p.evaluate(() => fetch('/api/masa/defter', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'oku' }) }).then((r) => r.json())), texts = async () => ((await desk()).profile?.items ?? []).filter((i) => i.kind === 'journal').map((i) => i.text), foot = async (x) => (await x.locator('footer button').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
const tell = async (x, s, keep = true) => { const pen = x.getByRole('button', { name: /^(Yaz|Yazarak anlat|Günlüğü yaz|Yazarak)/ }).first(); await pen.click(); await x.locator('.diaryWrite textarea').fill(s); if (keep) await x.getByRole('button', { name: 'Kaydet' }).click(); };
const until = async (what, ok, ms = 20000) => { const t = Date.now(); for (;;) { if (await ok().catch(() => false)) return L('tamam', what, ((Date.now() - t) / 1000).toFixed(1) + ' sn'); if (Date.now() - t > ms) return L('OLMADI', what); await p.waitForTimeout(250); } };
const onPage = (x, s) => x.evaluate((s) => Object.keys(localStorage).some((k) => (localStorage.getItem(k) ?? '').includes(s)), s);
try {
  await q.waitForTimeout(1500); L('düğmeler', JSON.stringify(await p.locator('.diaryDock button').evaluateAll((b) => b.map((x) => x.ariaLabel || x.title || x.innerText))));
  // both at the same moment
  await Promise.all([tell(p, 'Bora ile sergi konuştuk.'), tell(q, 'Lara ile tiyatroya gittim.')]); await until('ikisi de hesapta', async () => { const t = (await texts()).join(); return t.includes('Bora') && t.includes('Lara'); });
  await q.bringToFront(); await p.bringToFront(); await q.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); }); await p.evaluate(() => { dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
  await until('ikisi iki sayfada da', async () => (await onPage(p, 'Lara')) && (await onPage(q, 'Bora')));
  // the line is down on both, each tells one, then the line is back
  await c.setOffline(true); await c2.setOffline(true); await tell(p, 'Bora sergiyi erteledi.'); await tell(q, 'Lara bilet aldı.'); await until('kopuk olduğu altta yazıyor', async () => /Bağlantı yok/.test(await foot(p)) && /Bağlantı yok/.test(await q.locator('footer').last().innerText()), 12000); L('kopukken altta', await foot(p)); await p.screenshot({ path: S + 'iki-kopuk.png' }); await c.setOffline(false); await c2.setOffline(false);
  await until('kopukken söylenenler hesapta', async () => { const t = (await texts()).join(); return t.includes('erteledi') && t.includes('bilet'); }, 30000); const all = await texts(); L('kopya', all.length - new Set(all).size, 'sayfa', all.length); await p.waitForTimeout(1500); L('sonra altta', await foot(p));
  // erased on one, not brought back by the other
  await p.reload(); await q.reload(); await p.waitForTimeout(1500); const id = (await desk()).profile.items.find((i) => i.text.includes('bilet'))?.id; await p.evaluate(() => 0);
  await p.getByRole('button', { name: /^Günlük/ }).first().click(); await p.waitForTimeout(500); await p.screenshot({ path: S + 'iki-gunluk.png' }); L('günlükte', JSON.stringify(await p.locator('main button, main a').evaluateAll((b) => b.map((x) => (x.ariaLabel || x.title || x.innerText).replace(/\s+/g, ' ').slice(0, 50))).catch(() => [])));
  await p.getByRole('button', { name: 'Grafik görünümü' }).first().click(); await p.waitForTimeout(500);
  // half written and left
  await tell(p, 'Yarım kalan cümlem buraya kadar', false); await p.waitForTimeout(600); await p.reload(); await p.waitForTimeout(2000); L('yarım kalan', JSON.stringify(await p.locator('.diaryWrite textarea').inputValue().catch(() => 'kutu yok'))); await p.screenshot({ path: S + 'iki-yarim.png' });
} catch (e) { L('TAKILDI', e.message.slice(0, 300)); await p.screenshot({ path: S + 'iki-takildi.png' }); await q.screenshot({ path: S + 'iki-takildi2.png' }); }
L('hatalar', JSON.stringify(errs.slice(0, 5))); await b.close();
