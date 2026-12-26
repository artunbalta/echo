/** The count of the second round, one line a claim of PLAN.md. Written before the files were opened. */
import { readFileSync, writeFileSync } from 'node:fs';
type S = { fits: number[][]; blind: number; world: { right: number; said: number; city: boolean }; mood: number; q: [number, string, number, number, number][] };
const lives = process.argv.slice(3).flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))) as { seed: number; quiet: S; asks: S; guess: number[][] }[], Y = 365.25, mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
const spread = (v: number[]) => { const m = mean(v), se = Math.sqrt(mean(v.map((x) => (x - m) ** 2)) / (v.length - 1)); return { m: +m.toFixed(3), lo: +(m - 1.96 * se).toFixed(3), hi: +(m + 1.96 * se).toFixed(3) }; };
/** Lives are the sample: each first gets its own share. */
const told = (i: number, a: number, b: number) => spread(lives.map((l) => { const r = l.guess.filter((x) => x[0] >= a && x[0] < b), of = r.reduce((s, x) => s + x[2 + 3 * i], 0); return of ? r.reduce((s, x) => s + x[1 + 3 * i], 0) / of : NaN; }).filter((x) => !Number.isNaN(x)));
const K = ['hafiza', 'sonay', 'ilkgun'], years = [0, 1, 2, 3, 4], q = lives.flatMap((l) => l.asks.q), kinds: Record<string, [number, number, number]> = {};
for (const x of q) { const k = kinds[x[1]] ??= [0, 0, 0]; k[0]++; k[1] += x[2]; k[2] += x[3] ? 1 : 0; }
const out = {
  lives: lives.length,
  guess: Object.fromEntries(K.map((k, i) => [k, { first30: told(i, 0, 30), years: years.map((y) => told(i, y * Y, (y + 1) * Y)), quarters: Array.from({ length: 20 }, (_, p) => told(i, (p * Y) / 4, ((p + 1) * Y) / 4).m) }])),
  better: lives.filter((l) => { const s = (a: number, b: number) => { const r = l.guess.filter((x) => x[0] >= a && x[0] < b); return r.reduce((t, x) => t + x[1], 0) / r.reduce((t, x) => t + x[2], 0); }; return s(4 * Y, 5 * Y) > s(0, 60); }).length,
  questions: { year: +(q.length / lives.length / 5).toFixed(1), apt: +mean(q.map((x) => x[2])).toFixed(3), answered: +mean(q.map((x) => Number(x[3] > 0))).toFixed(3), kinds },
  ...Object.fromEntries((['quiet', 'asks'] as const).map((k) => [k, { fits: spread(lives.map((l) => mean(l[k].fits.map((r) => r[1])))), wrong: spread(lives.map((l) => mean(l[k].fits.map((r) => r[2])))), city: lives.filter((l) => l[k].world.city).length, people: +(lives.reduce((a, l) => a + l[k].world.right, 0) / lives.reduce((a, l) => a + l[k].world.said, 0)).toFixed(3), blind: +mean(lives.map((l) => l[k].blind)).toFixed(3), mood: +mean(lives.map((l) => l[k].mood)).toFixed(3) }])),
};
writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
