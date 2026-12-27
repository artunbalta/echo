/**
 * THE SECOND LISTENER AS THE PRODUCT RUNS IT (C165): after every saying, about the delivery it speaks of, and the last answer to a sentence counts. In the
 * trial it was asked once, at the end. Only for the practice talks: the kept ones were read once and are no proof any more. Every company in it is made up.
 *   cd apps/web
 *   node --conditions=react-server --import tsx ../../research/jev/urun.mts <cases.json> <kept answers.json> <kept reading.json> [more readings]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { companyOf, level, meant, type Case } from '../teslim/duyma.mts';
import type { Again, Line } from '../../apps/web/src/lib/desk/people';
import { listen, round } from '../../apps/web/src/app/(village)/dashboard/again';
import { first, ledger, live, view, type Ledger } from '../../apps/web/src/app/(village)/dashboard/deals';
import { alike, noon } from '../../apps/web/src/app/(village)/dashboard/said';
const { askCloud } = await import('../../apps/web/src/lib/desk/cloud'), { microsOf } = await import('../../apps/web/src/lib/desk/spent');
const [, , file, keep, ...kept] = process.argv, load = (p: string) => JSON.parse(readFileSync(p, 'utf8')), cases = load(file) as Case[], readings = kept.map(load) as Record<string, Line[]>[], had: Record<string, Again | null> = existsSync(keep) ? load(keep) : {}; let paid = 0, asked = 0;
const all = readings.flatMap((work, r) => cases.map((k) => { const c = companyOf(k, work); for (const m of c.people) for (const t of m.told) t.work ??= []; return { r, k, c }; })), jobs = all.flatMap(({ r, c }) => c.people.flatMap((m) => m.told.map((t) => ({ r, c, t })))), took: number[] = [];
const one = async ({ r, c, t }: (typeof jobs)[number]) => { const id = r + '.' + t.id; if (!(id in had)) { const x = round(c, t.id); had[id] = null; if (x) { asked++; const s = performance.now(); try { had[id] = await listen(x, (s, turns, n) => askCloud(s, turns, n, undefined, true, (u) => { paid += microsOf(u); })); } catch { delete had[id]; } took.push(performance.now() - s); } } if (had[id]) t.again = had[id]!; };
const list = [...jobs]; await Promise.all(Array.from({ length: 8 }, async () => { for (let x = list.shift(); x; x = list.shift()) await one(x); })); writeFileSync(keep, JSON.stringify(had));
type Row = Record<'bugün' | 'her sözde' | 'yalnız sonda', string>; const rows: Row[] = [];
for (const { k, c } of all) {
  const G = meant(k), base = companyOf(k), now = noon(k.now) - 3 * 36e5, f = (x: Ledger): Ledger => ({ ...x, give: [...x.give, ...[...k.people.map((_, i) => 'p' + i), ...k.units.map((_, i) => 'b.u' + i)].filter((w) => !x.give.some((y) => y.who === w && !y.deal)).map((who) => ({ who, min: 240, by: { who, told: '', at: 0, quote: '' } }))] }), end = (L: Ledger, id: string) => view(level(f(L), now), base, id, now)?.ways[0]?.end.day;
  const lastly = { ...c, people: c.people.map((m) => ({ ...m, told: m.told.map((t) => (t.at === Math.max(...c.people.flatMap((y) => y.told.map((z) => z.at))) ? t : { ...t, again: undefined })) })) }, A = first(c), B = ledger(c), C = ledger(lastly), left = [...A.deals];
  for (const g of G.deals) { const d = left.map((x) => ({ x, n: alike(x.name, g.name) })).filter((y) => y.n).sort((x, y) => y.n - x.n)[0]?.x; if (d) left.splice(left.indexOf(d), 1); if (!live(g)) continue; const want = end(G, g.id); if (!want) continue; const say = (L: Ledger) => { const day = d && end(L, d.id); return day === want ? 'aynı' : day ? 'yanlış' : 'sordu'; }; rows.push({ 'bugün': say(A), 'her sözde': say(B), 'yalnız sonda': say(C) }); }
}
for (const w of ['bugün', 'her sözde', 'yalnız sonda'] as const) console.log(w.padEnd(14), ['aynı', 'sordu', 'yanlış'].map((v) => `${v} ${rows.filter((r) => r[w] === v).length}`).join('  '), '/', rows.length);
took.sort((a, b) => a - b); console.log(jobs.length, 'söz,', asked, 'kez soruldu, ortanca', Math.round((took[took.length >> 1] ?? 0) / 100) / 10, 's, yavaş onda bir', Math.round((took[Math.floor(took.length * 0.9)] ?? 0) / 100) / 10, 's, ~$' + (paid / 1e6).toFixed(4));
