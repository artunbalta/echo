/** Looked at after the count, not promised in PLAN.md: where the full memory's misses come from, how good its good ones are, and what the first weeks look like. */
import { readFileSync, writeFileSync } from 'node:fs';
const lives = process.argv.slice(3).flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))) as { rows: number[][] }[], Y = 365.25, K = 3;
const take = (r: number[]) => r[1 + 3 * K], gain = (r: number[]) => r[2 + 3 * K], bad = (r: number[]) => r[3 + 3 * K] === 1, best = (r: number[]) => r[2 + 3 * 4];
const all = (from: number, to: number) => lives.flatMap((l) => l.rows.filter((r) => r[0] >= from && r[0] < to)), share = (x: number[][], f: (r: number[]) => boolean) => +(x.filter(f).length / Math.max(1, x.length)).toFixed(3), mean = (x: number[]) => +(x.reduce((a, b) => a + b, 0) / x.length).toFixed(3);
const out = {
  years: [0, 1, 2, 3, 4].map((y) => { const x = all(y * Y, (y + 1) * Y); return { wrong: share(x, bad), wouldNot: share(x, (r) => !bad(r) && take(r) < 0.4 && gain(r) >= 0.25), littleGood: share(x, (r) => !bad(r) && take(r) >= 0.4 && gain(r) < 0.25), both: share(x, (r) => !bad(r) && take(r) < 0.4 && gain(r) < 0.25), gain: mean(x.map(gain)), best: mean(x.map(best)) }; }),
  weeks: ([[0, 7], [7, 14], [14, 30], [30, 60], [60, 120], [120, 365]] as const).map(([a, b]) => ({ from: a, to: b, fits: share(all(a, b), (r) => !bad(r) && take(r) >= 0.4 && gain(r) >= 0.25) })),
};
writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
