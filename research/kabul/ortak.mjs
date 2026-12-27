import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
/** Pictures go to a folder of the machine's own, never into the repo. */
export const S = join(tmpdir(), 'kabul') + '/', U = process.env.MASA ?? 'http://masa.localhost:4781', DAY = 864e5;
const G = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'], gun = (n) => G[(new Date().getDay() + n) % 7], buyuk = (x) => x[0].toLocaleUpperCase('tr-TR') + x.slice(1);
export const TOLD = [`Mert burada, ${gun(2)} yürüyelim dedi. Üç saatim var. ${buyuk(gun(3))} demosu için üç saat hazırlık lazım.`, 'Ece hazırlığın bir saatini üstlendi.'];
mkdirSync(S, { recursive: true });
export { gun, buyuk };
export async function open({ name = '', width = 1200, height = 800, phone = false, told = TOLD, me = 'Selin Aras', at, args = [], before } = {}) {
  const b = await chromium.launch({ channel: 'chrome', args: ['--enable-precise-memory-info', '--js-flags=--expose-gc', ...args] }), c = await b.newContext({ viewport: { width, height }, locale: 'tr-TR', extraHTTPHeaders: { 'x-forwarded-for': [10, 0, 0, 0].map((x) => x || 1 + Math.floor(Math.random() * 250)).join('.') }, ...(phone ? { isMobile: true, hasTouch: true } : {}) }); c.setDefaultTimeout(30000); const p = await c.newPage(), t0 = Date.now(), errs = [], L = (...x) => console.log(name.padEnd(9), ((Date.now() - t0) / 1000).toFixed(1).padStart(5), ...x);
  p.on('pageerror', (e) => { errs.push(e.message.slice(0, 200)); }); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|ERR_FAILED/.test(m.text())) errs.push('konsol ' + m.text().slice(0, 200)); });
  await p.goto(U + '/start', { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForTimeout(400);
  const items = told.map((text, i) => ({ id: 'g' + i, title: 'Gün', autoTitle: true, kind: 'journal', text, src: 'El ile', at: at?.[i] ?? new Date(Date.now() - (told.length - i) * 36e5).toISOString(), links: ['me'], analysis: 'pending' })).reverse();
  const mail = (name || 'x').replace(/ /g, '-') + Date.now() + '@ornek.test'; await p.evaluate(async ([mail, items, me]) => { const post = (u, b) => fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json()); await post('/api/masa', { op: 'kayit', name: me, mail, password: 'Deneme-1234' }); if (items.length) await post('/api/masa/defter', { op: 'yaz', rev: 0, profile: { name: me, items, done: [], snooze: {}, saved: [], updated: 1 } }); }, [mail, items, me]);
  if (before) await before(p, c); await p.goto(U + '/dashboard', { timeout: 90000 }); return { b, c, p, L, errs, mail };
}
