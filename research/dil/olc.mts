// @ts-nocheck
/**
 * İngilizce anlatılan bir hayattan ya da bir günden takvime ve hedeflere ne giriyor? Kayıtlar masanın kendi okuyucusundan geçer (C186).
 *   node --import tsx ../../research/dil/olc.mts <kayıtlar.json> [kaç kez] [--ayrinti]      (apps/web içinden, `ANTHROPIC_API_KEY` ile)
 * Tuttu: kayıtta istenen, kendi cümlesinden ve kabul edilen türlerden biriyle yazıldı. Yanlış: yazılmaması istenen cümleden bir kayıt çıktı.
 */
import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module';
process.env.TZ = 'Europe/Istanbul';
const R = new URL(process.env.KOPYA ? 'file://' + process.env.KOPYA + '/' : '../../apps/web/', import.meta.url).href, need = createRequire(R + 'package.json'), only = need.resolve('server-only'); need.cache[only] = { id: only, filename: only, loaded: true, exports: {} };
const { askCloud } = await import(R + 'src/lib/desk/cloud.ts'), { microsOf } = await import(R + 'src/lib/desk/spent.ts'), { readPlans } = await import(R + 'src/app/api/dashboard/plans.ts');
const [from, times = '3'] = process.argv.slice(2).filter((x) => !x.startsWith('--')), more = process.argv.includes('--ayrinti'), all = JSON.parse(readFileSync(from, 'utf8')); let cost = 0;
const ask = async (s, t, n) => { for (let k = 0; ; k++) try { return await askCloud(s, t, n, AbortSignal.timeout(60000), true, (u) => { cost += microsOf(u); }); } catch (e) { if (k > 3) throw e; await new Promise((ok) => setTimeout(ok, 1500 * (k + 1))); } };
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), on = (a, b) => { const x = key(a), y = key(b); return x === y || (x.length > 12 && y.includes(x)) || (y.length > 12 && x.includes(y)); };
const jobs = all.flatMap((r) => Array.from({ length: +times }, () => r)), sum = {}, miss = {}, false_ = {}, add = (k, i, v = 1) => { (sum[k] ??= [0, 0, 0, 0, 0])[i] += v; };
let at = 0; await Promise.all(Array.from({ length: 12 }, async () => { for (let r; (r = jobs[at++]); ) {
  const got = await readPlans(r.text, [], ask, r.kind === 'story'), used = new Set();
  for (const m of r.must) { const hit = got.find((g) => !used.has(g) && m.sorts.includes(g.sort) && on(g.quote, m.quote)); if (hit) used.add(hit); for (const k of [r.kind, m.sorts[0]]) { add(k, 1); if (hit) add(k, 0); } if (!hit) miss[r.id + ' ' + m.sorts.join('/') + ' | ' + m.quote] = (miss[r.id + ' ' + m.sorts.join('/') + ' | ' + m.quote] ?? 0) + 1; }
  for (const m of r.mustNot) { add(r.kind, 3); const bad = got.find((g) => on(g.quote, m.quote)); if (bad) { add(r.kind, 2); false_[r.id + ' ' + bad.sort + ': ' + bad.title + ' | ' + m.quote] = (false_[r.id + ' ' + bad.sort + ': ' + bad.title + ' | ' + m.quote] ?? 0) + 1; } }
  add(r.kind, 4, got.filter((g) => !r.must.some((m) => on(g.quote, m.quote)) && !r.mustNot.some((m) => on(g.quote, m.quote))).length);
} }));
for (const [k, [a, b, c, d, e]] of Object.entries(sum)) console.log(k.padEnd(9), 'tuttu', `${a}/${b}`, (100 * a / b).toFixed(0) + '%', ...(d ? ['yanlış', `${c}/${d}`, (100 * c / d).toFixed(0) + '%', 'fazladan', e] : [])); console.log('dolar', (cost / 1e6).toFixed(3));
if (more) { console.log('\nKAÇAN'); for (const [k, n] of Object.entries(miss).sort((a, b) => b[1] - a[1])) console.log(n, k); console.log('\nYANLIŞ'); for (const [k, n] of Object.entries(false_).sort((a, b) => b[1] - a[1])) console.log(n, k); }
