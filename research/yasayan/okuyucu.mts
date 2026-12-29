/**
 * The product's own reader before the groups of `hucre.py`: it reads what any of them might have said, and gives its chance, as it does for
 * whoever uses the desk. Only made-up sentences about groups of thirty people or more are sent, never anything of one of them.
 *
 *   KOPYA=<apps/web> node --import tsx okuyucu.mts <kur-hucre.json> <out.json>
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const V = process.env.KOPYA!, { readHinges, json } = await import(V + '/src/app/api/dashboard/hinges.ts'), { askCloud } = await import(V + '/src/lib/desk/cloud.ts');
type Cell = { id: string; metin: string[]; soru: string };
const [inn, out] = process.argv.slice(2), cells: Cell[] = JSON.parse(readFileSync(inn, 'utf8')), done: Record<string, unknown> = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}, now = new Date('2026-12-29T12:00:00Z'); let spent = 0;
const ask = (s: string, t: string[], n: number, w?: boolean | 'hard') => askCloud(s, t, n, undefined, w, (u: { fresh: number; wrote: number; kept: number; out: number }) => { spent += (u.fresh + 1.25 * u.wrote + 0.1 * u.kept) * 0.1e-6 + u.out * 0.5e-6; });
/** Which of the two ways the group's share is of. Asked three times over, for it was got wrong now and then. */
const WAY = `Bir insanın önündeki bir şeyin iki yolu var, a ve b. Bir de bir yıl sonra onun için söylenen bir cümle var. a yolu olduysa bu cümle doğru mudur, b yolu olduysa doğru mudur? Yalnız JSON yaz: {"a_olduysa":true,"b_olduysa":false}`, vote = (l: string[]) => ['a', 'b', ''].find((w) => l.filter((y) => y === w).length >= 2) ?? '';
async function one(c: Cell) {
  if (done[c.id]) return; const text = '— Geçmişi —\n' + c.metin.map((m, i) => `[${i + 1}] ${m}`).join('\n');
  try {
    const f = await readHinges(text, '29 Aralık 2026, Salı', now, [], ask); let p: number | null = null, of = '', yol = '';
    for (const x of f.list) { const w = vote(await Promise.all([0, 1, 2].map(async () => { const j = json(await ask(WAY, [`Soru: ${x.ask}\na: ${x.a.then}\nb: ${x.b.then}\n\nCümle: ${c.soru}.`], 60, true)); return j?.a_olduysa && !j?.b_olduysa ? 'a' : j?.b_olduysa && !j?.a_olduysa ? 'b' : ''; }))); if (w) { yol = w; p = w === 'a' ? x.p : 1 - x.p; of = x.ask + ' | ' + x.a.then + ' | ' + x.b.then; break; } }
    done[c.id] = { p, yol, of, uc: f.list.length, kim: f.list[0]?.by };
  } catch (e) { console.log(c.id, String(e).slice(0, 120)); }
}
const q = [...cells]; await Promise.all(Array.from({ length: 10 }, async () => { for (let c = q.shift(); c; c = q.shift()) await one(c); }));
writeFileSync(out, JSON.stringify(done, null, 1)); console.log('okundu', Object.keys(done).length, 'boş', Object.values(done).filter((d) => (d as { p: unknown }).p === null).length, 'yaklaşık $', spent.toFixed(3));
