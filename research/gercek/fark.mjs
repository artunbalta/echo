/**
 * Aynı kayıtları iki kez okutup aradaki farkı verir: önce puan.mts ikisini de --json ile yazar, sonra burada anlatan anlatan eşlenir.
 *   node fark.mjs <eski.json> <yeni.json> [--json dosya]
 * Bağımsız birim anlatandır; aralık onları yeniden örnekleyerek (2.000 tekrar) çıkar. Metin okumaz, yalnız sayı.
 */
import { readFileSync, writeFileSync } from 'node:fs';
const [A, B] = process.argv.slice(2, 4).map((f) => JSON.parse(readFileSync(f, 'utf8')).anlatanlar), ids = A.map((x) => x.id); if (ids.length !== B.length || ids.some((id, i) => B[i].id !== id)) throw Error('iki okuma aynı anlatanlardan değil');
const sum = (xs) => xs.reduce((a, { S }) => { const add = (x, y) => { for (const k of Object.keys(y)) if (typeof y[k] === 'number') x[k] = (x[k] ?? 0) + y[k]; else { x[k] ??= Array.isArray(y[k]) ? [] : {}; add(x[k], y[k]); } }; add(a, S); return a; }, {});
const f1 = ([tp, fp, fn]) => (2 * tp + fp + fn ? (200 * tp) / (2 * tp + fp + fn) : NaN), yak = ([tp, , fn]) => (tp + fn ? (100 * tp) / (tp + fn) : NaN), pay = (x) => (x?.[1] ? (100 * x[0]) / x[1] : NaN), iki = (S) => ['kurgu', 'duzeltme'].map((k) => S.neden[k] ?? [0, 0]).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
const M = { 'tuzağa düşme (kurgu + düzeltme)': (S) => pay(iki(S)), 'yalnız kurgu': (S) => pay(S.neden.kurgu), 'yalnız düzeltme': (S) => pay(S.neden.duzeltme), 'tuzağa benzeyen gerçek, duran': (S) => pay(S.gercek), 'kişi F1': (S) => f1(S.kisi), 'kişi yakalama': (S) => yak(S.kisi), 'yer, iş, okul, topluluk F1': (S) => f1(S.diger), 'bağ + tür F1': (S) => f1(S.bag), 'takvim işi F1': (S) => f1(S.is), 'takvim yakalama': (S) => yak(S.is), 'süre F1': (S) => f1(S.sure), 'sonradan ne oldu F1': (S) => f1(S.haber) };
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), out = {}, gruplar = { hepsi: ids.map((_, i) => i) }; for (const d of ['tr', 'en', 'karisik']) { const xs = ids.map((_, i) => i).filter((i) => A[i].dil === d); if (xs.length) gruplar[d] = xs; }
for (const [g, xs] of Object.entries(gruplar)) {
  const draws = Array.from({ length: g === 'hepsi' ? 2000 : 0 }, () => { const at = xs.map(() => xs[Math.floor(rnd() * xs.length)]); return [sum(at.map((i) => A[i])), sum(at.map((i) => B[i]))]; }), a = sum(xs.map((i) => A[i])), b = sum(xs.map((i) => B[i]));
  out[g] = Object.fromEntries(Object.entries(M).map(([n, f]) => { const d = draws.map(([x, y]) => f(y) - f(x)).filter((x) => !Number.isNaN(x)).sort((p, q) => p - q); return [n, { eski: f(a), yeni: f(b), fark: f(b) - f(a), ...(d.length ? { aralik: [d[Math.floor(d.length * 0.025)], d[Math.floor(d.length * 0.975)]] } : {}) }]; }));
}
const y = (x) => (Number.isNaN(x) ? '–' : x.toFixed(1)); for (const [g, m] of Object.entries(out)) { console.log(`\n${g} · ${gruplar[g].length} anlatan\n${'ölçü'.padEnd(34)}    eski    yeni    fark   %95`); for (const [n, x] of Object.entries(m)) console.log(n.padEnd(34) + [x.eski, x.yeni, x.fark].map((v) => y(v).padStart(8)).join('') + (x.aralik ? `   [${x.aralik.map(y).join(', ')}]` : '')); }
const j = process.argv.indexOf('--json'); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(out, null, 1));
