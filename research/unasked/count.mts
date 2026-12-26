/** The reader held against the answer key. `count.mts FILE [show]` */
import { readFileSync } from 'node:fs';
import { wishes } from '../../apps/web/src/app/(village)/dashboard/hear.ts';
const [, , file, show] = process.argv, rows = JSON.parse(readFileSync(file, 'utf8')) as { topic: string | null; stance: string | null; text: string; style: string; say: string }[];
let own = 0, heard = 0, stand = 0, extra = 0, quiet = 0, fals = 0, other = 0, otherFalse = 0; const by = new Map<string, [number, number]>(), st = new Map<string, [number, number]>();
for (const r of rows) {
  const got = wishes(r.text).filter((g) => g.stand !== 'oldu'), mine = r.topic && r.stance !== 'baskasi', hit = got.find((g) => g.wish === r.topic), bump = (m: typeof by, k: string, ok: boolean) => { const v = m.get(k) ?? [0, 0]; v[1]++; if (ok) v[0]++; m.set(k, v); };
  if (mine) { own++; if (hit) heard++; bump(by, r.topic!, !!hit); if (hit) bump(st, r.stance!, hit.stand === r.stance); if (hit?.stand === r.stance) stand++; extra += got.filter((g) => g.wish !== r.topic).length; bump(by, 'üslup: ' + r.style.slice(0, 22), !!hit); }
  else if (r.topic) { other++; if (got.length) otherFalse++; } else { quiet++; if (got.length) fals++; }
  if (show && ((mine && (!hit || hit.stand !== r.stance || got.length > 1)) || (!mine && got.length))) console.log(`${r.topic ?? '-'}/${r.stance ?? '-'} → ${got.map((g) => g.wish + '/' + g.stand).join(' ') || 'yok'}  [${r.say}]\n    ${r.text.replace(/\n/g, ' ')}`);
}
const p = (a: number, b: number) => `${a}/${b} = ${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
console.log('duydu', p(heard, own), '| duruşu da doğru', p(stand, own), '| yanında yanlış konu', p(extra, own), '\nkonusuz yazıda yanlış alarm', p(fals, quiet), '| başkasınınkini ona yazdı', p(otherFalse, other), '\nduyduklarının kaçı gerçekten onundu', p(heard, heard + extra + fals + otherFalse));
for (const m of [by, st]) console.log([...m].map(([k, [a, b]]) => `${k} ${a}/${b}`).join(' · '));
