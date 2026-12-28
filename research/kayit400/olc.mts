// @ts-nocheck
/**
 * Kayıtları, sayfanın kendi okuma yolundan geçirir: her anlatanın masası, on kaydı sırayla okur. Hiçbir şey puanlanmaz, yalnız masada ne durduğu yazılır.
 *   node --import tsx ../../research/kayit400/olc.mts <kayıtlar.json> <çıktı.json> <okuyucu|kural> [duyulanlar.json]      (apps/web içinden)
 * `duyulanlar`: { "A01-01": "dinleyicinin yazdığı" }; verilirse masa metni değil onu okur.
 */
import { AsyncLocalStorage } from 'node:async_hooks'; import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
process.env.TZ = 'Europe/Istanbul';
const R = new URL(process.env.KOPYA ? 'file://' + process.env.KOPYA + '/' : '../../apps/web/', import.meta.url).href, need = createRequire(R + 'package.json'), only = need.resolve('server-only'); need.cache[only] = { id: only, filename: only, loaded: true, exports: {} };
const D = R + 'src/app/(village)/dashboard/', { askCloud } = await import(R + 'src/lib/desk/cloud.ts'), { microsOf } = await import(R + 'src/lib/desk/spent.ts'), { reading } = await import(R + 'src/app/api/dashboard/readers.ts'), { read, READER } = await import(D + 'journal.ts'), { empty, me } = await import(D + 'memory.ts'), { ruled, fill } = await import(D + 'agenda.ts'), { heard } = await import(D + 'choice.ts'), { vocabulary } = await import(D + 'card.ts');
const [, , from, to, kol = 'okuyucu', duy] = process.argv, all = JSON.parse(readFileSync(from, 'utf8')), said = duy ? JSON.parse(readFileSync(duy, 'utf8')) : {}, box = new AsyncLocalStorage(), real = globalThis.fetch;
globalThis.location = { hostname: kol === 'kural' ? 'forenod.com' : 'localhost' };
globalThis.fetch = async (url, o) => { if (!String(url).startsWith('/api/dashboard')) return real(url, o); const type = String(url).split('=')[1], body = JSON.parse(o.body), b = box.getStore();
  for (let k = 0; ; k++) try { const x = await reading(type, body, (s, t, n, w) => askCloud(s, t, n, o.signal, w || (type !== 'anla' && type !== 'soru'), (u) => { b.cost += microsOf(u); b.calls++; })); return Response.json(x ?? {}, { status: x ? 200 : 400 }); } catch (e) { if (k < 3 && (e.status === 429 || e.status >= 500)) { await new Promise((r) => setTimeout(r, 4000 * (k + 1))); continue; } b.fails.push(type + ' ' + (e.status ?? '') + ' ' + String(e.message).slice(0, 80)); return Response.json({ error: 'okunamadi' }, { status: 503 }); } };
const SHELF = { kisi: 'people', okul: 'education', is: 'projects', yer: 'places', topluluk: 'groups' }, t0 = Date.now();
/** Önceden tanınanlar, geçmişini anlatmış birinin masasındaki gibi durur. */
function desk(t) {
  const at = new Date(+new Date(t.kayitlar[0].gun) - 20 * 864e5).toISOString(), items = t.bilinen.map((b, i) => ({ id: 'b' + i, title: b.ad, kind: SHELF[b.tur], text: b.kim, links: [], src: 'Ses', at, derived: true })), [city] = t.yer.split(',').map((x) => x.trim()); let home = items.find((n) => n.kind === 'places' && n.title === city);
  if (!home) items.push((home = { id: 'yer', title: city, kind: 'places', text: 'yaşadığın yer', links: [], src: 'Ses', at, derived: true })); const ids = items.map((n) => n.id);
  return { ...empty(t.anlatan), items: [{ id: 'hikaye', title: 'Geçmişim', kind: 'journal', story: true, text: '', src: 'Ses', at, links: ids, autoLinks: ids, analysis: 'done', read: READER, ties: [{ a: me, b: home.id, quote: '', as: 'yaşıyor' }] }, ...items] };
}
async function one(t) {
  let p = desk(t); const rows = [];
  for (const k of t.kayitlar) {
    const text = said[k.id] ?? k.metin, b = { cost: 0, calls: 0, fails: [] }, t1 = Date.now(), known = p.items.filter((n) => n.kind === 'people').map((n) => n.title), at = new Date(k.gun).toISOString(), entry = { id: k.id, title: 'Gün', autoTitle: true, kind: 'journal', text, src: 'Ses', at, links: [me], analysis: 'pending', ...(kol === 'kural' ? { plans: ruled({ text, at }, known) } : {}) };
    const names = vocabulary(p); p = { ...p, items: [entry, ...p.items] }; await box.run(b, () => read(() => p, k.id, new AbortController().signal, (x) => { p = x; }));
    const e = p.items.find((n) => n.id === k.id), of = new Map(p.items.map((n) => [n.id, n])), name = (i) => (i === me ? 'ben' : of.get(i)?.title), bir = (i) => { const n = of.get(i); return n && { id: n.id, ad: n.title, raf: n.kind, aka: n.aka ?? [], kim: n.text }; };
    rows.push({ id: k.id, durum: e.analysis, okundu: e.read ?? 0, sure: Date.now() - t1, bedel: b.cost, soru: b.calls, hata: b.fails, adlar: names, bagli: [...new Set([...e.links, ...(e.ties ?? []).flatMap((x) => [x.a, x.b])])].filter((i) => i !== me).map(bir).filter(Boolean), baglar: (e.ties ?? []).map((x) => ({ a: x.a, b: x.b, aAd: name(x.a), bAd: name(x.b), nasil: x.as ?? '', cikarim: !!x.thought })), isler: e.plans ?? [], haber: e.news ?? [], takvim: fill(p).items.filter((n) => n.filled).map((n) => ({ ad: n.title, durum: n.state, at: n.day ? n.at : undefined })), saatler: (kol === 'kural' ? heard(e, known) : e.hours ?? []).map((h) => ({ part: h.part, min: h.min, quote: h.quote })), sorular: (e.asks ?? []).map((a) => a.text) });
  }
  console.error(t.id, ((Date.now() - t1_) / 1000).toFixed(0) + ' s', rows.filter((r) => r.durum !== 'done').length ? 'okunamayan ' + rows.filter((r) => r.durum !== 'done').length : '');
  return { id: t.id, kayitlar: rows, son: fill(p).items.filter((n) => Object.values(SHELF).includes(n.kind) || n.filled).map((n) => ({ id: n.id, ad: n.title, raf: n.kind, aka: n.aka ?? [], at: n.at, gun: !!n.day, saat: !!n.clock, durum: n.state })) };
}
const t1_ = Date.now(), out = []; let next = 0; await Promise.all(Array.from({ length: 14 }, async () => { while (next < all.length) { const i = next++; out[i] = await one(all[i]); } }));
writeFileSync(to, JSON.stringify({ kol, ses: !!duy, okuyucu: READER, anlatanlar: out })); const r = out.flatMap((x) => x.kayitlar); console.log(kol, out.length, 'anlatan', r.length, 'kayıt', ((Date.now() - t0) / 1000).toFixed(0) + ' s', 'bedel $' + (r.reduce((s, x) => s + x.bedel, 0) / 1e6).toFixed(3), 'sonuna kadar okunmayan', r.filter((x) => x.durum !== 'done').length, 'hata', r.reduce((s, x) => s + x.hata.length, 0));
