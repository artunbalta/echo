/** The rule reader beside what the larger model read from the same 412 entries (that one was right about 95 in 100 of the time). `day.mts kerem.json [from] [to] [show]` */
import { readFileSync } from 'node:fs';
import { readDay } from '../../apps/web/src/app/(village)/dashboard/hear.ts';
import { plain } from '../../apps/web/src/app/(village)/dashboard/life.ts';
const [, , file, from = '0', to = '9999', show = '0'] = process.argv, k = JSON.parse(readFileSync(file, 'utf8')) as { know: { people: { name: string }[] }; frames: { d: number; t: string; m: number; a: [string, string[], string][]; n: { ne: string; kim: string }[]; w?: { p: [string][] } }[] };
let known = k.know.people.map((p) => p.name), shown = 0; const c: Record<string, [number, number, number]> = {}, x: number[] = [], y: number[] = [];
const mark = (key: string, want: string[], got: string[]) => { const m = (c[key] ??= [0, 0, 0]), left = [...got]; let bad = false; for (const w of want) { m[0]++; const i = left.indexOf(w); if (i >= 0) { m[1]++; left.splice(i, 1); } else bad = true; } m[2] += left.length; return bad || left.length > 0; };
for (const f of k.frames) {
  if (f.w) known = f.w.p.map((p) => p[0]); if (f.d < +from || f.d >= +to) continue;
  const r = readDay(f.t, known), bad = [mark('ne yaptı', [...new Set(f.a.map(([a]) => a))], [...new Set(r.acts.map((e) => e.a))]), mark('kiminle', [...new Set(f.a.flatMap(([, w]) => w.map(plain)))], [...new Set(r.acts.flatMap((e) => e.who.map(plain)))]), mark('haber', [...new Set(f.n.map((n) => n.ne))], [...new Set(r.news.map((n) => n.ne))])].some(Boolean); x.push(r.mood); y.push(f.m);
  if (bad && shown++ < +show) console.log(f.t, '\n   İSTENEN', JSON.stringify([f.a.map(([a, w]) => a + ':' + w), f.n.map((n) => n.ne + ':' + n.kim)]), '\n   BULUNAN', JSON.stringify([r.acts.map((e) => e.a + ':' + e.who), r.news.map((n) => n.ne + ':' + n.kim)]));
}
const mean = (v: number[]) => v.reduce((s, a) => s + a, 0) / v.length, mx = mean(x), my = mean(y), cov = mean(x.map((a, i) => (a - mx) * (y[i] - my))), r = cov / Math.sqrt(mean(x.map((a) => (a - mx) ** 2)) * mean(y.map((a) => (a - my) ** 2)));
console.log(x.length, 'yazı · keyif uyumu r', r.toFixed(2), '· ortalama fark', mean(x.map((a, i) => Math.abs(a - y[i]))).toFixed(2), '· ortalamalar', mx.toFixed(2), my.toFixed(2)); for (const [q, v] of Object.entries(c)) console.log('  ' + q.padEnd(10), `buldu ${v[1]}/${v[0]} (${((100 * v[1]) / v[0]).toFixed(0)}%) · fazladan ${v[2]}`);
const grid = [1, 2, 3, 4, 5].map((a) => [1, 2, 3, 4, 5].map((b) => x.filter((v, i) => v === b && y[i] === a).length)); console.log('satır büyük model, sütun kurallar\n' + grid.map((g) => g.join('\t')).join('\n'));
