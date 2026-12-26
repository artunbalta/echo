/** The same lives, with a desk that asks and one that does not; and, with nobody advising at all, how well it comes to know what they will do. */
import { writeFileSync } from 'node:fs';
import { Life } from './hidden.mts';
import { play, world, type Slips } from './play.mts';
import { plain } from '../../apps/web/src/app/(village)/dashboard/life.ts';
const slips: Slips = { actMiss: 0.02, actWrong: 0.01, whoMiss: 0.02, newsMiss: 0.1, todoMiss: 0.18, doneMiss: 0.18, topicMiss: 0.1, feltFlip: 0.03, moodSd: 0.5 };
const [from, n, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]], lives: object[] = [], Y = 365.25;
const fits = (j: { take: number; gain: number; wrong?: string }) => (!j.wrong && j.take >= 0.4 && j.gain >= 0.25 ? 1 : 0);
for (let s = from; s < from + n; s++) {
  const row: Record<string, unknown> = { seed: s };
  for (const ask of [false, true]) {
    const l = new Life(s), blind: number[] = [], LOST = new Set(['kustuk', 'ayrildik', 'oldu', 'uzakta']);
    // Every so often: of the people who are really gone, how many does the desk still think are around?
    const { visits, memory } = await play(l, { slips, ask, onVisit: (_v, life, m) => { let b = 0; for (const p of life.people) { const k = m.who(p.name); if (k && k.state !== 'gitti' && p.to <= life.day && LOST.has(p.gone ?? '')) b++; } blind.push(b); void plain; } });
    row[ask ? 'asks' : 'quiet'] = { fits: visits.map((v) => [v.day, fits(v.judged.hafiza), v.judged.hafiza.wrong ? 1 : 0]), blind: blind.reduce((a, b) => a + b, 0) / blind.length, world: world(l, memory), mood: l.moods.reduce((a, b) => a + b, 0) / l.moods.length, visits: visits.length,
      q: visits.filter((v) => v.question).map((v) => [v.day, v.question!.about, v.asked!.apt ? 1 : 0, v.asked!.reply ? (v.asked!.reply.refused ? 2 : 1) : 0, v.asked!.reply?.news?.length ?? 0]) };
    if (process.env.SHOW && ask) for (const v of visits.filter((x) => x.question)) console.log(v.day, v.question!.about, v.question!.line, '|', v.question!.why, '|', v.asked!.apt ? 'yerinde' : 'BOŞ', '|', v.asked!.text ?? '(cevap yok)');
  }
  const l = new Life(s), { visits } = await play(l, { slips, deliver: null, guess: true });
  row.guess = visits.map((v) => [v.day, ...['hafiza', 'sonay', 'ilkgun'].flatMap((k) => { const g = v.guess![k]; return [g.right, g.of, g.top.filter((t) => t[1]).length]; })]);
  lives.push(row);
}
if (out) writeFileSync(out, JSON.stringify(lives));
type L = { quiet: S; asks: S; guess: number[][] }; type S = { fits: number[][]; blind: number; world: { right: number; said: number; missing: number }; mood: number; visits: number; q: [number, string, number, number, number][] };
const all = lives as L[], mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length), yr = (d: number) => Math.min(4, Math.floor(d / Y));
for (const k of ['quiet', 'asks'] as const) console.log(k, 'fits', [0, 1, 2, 3, 4].map((y) => mean(all.flatMap((l) => l[k].fits.filter((r) => yr(r[0]) === y).map((r) => r[1]))).toFixed(3)).join(' '), 'wrong', [0, 1, 2, 3, 4].map((y) => mean(all.flatMap((l) => l[k].fits.filter((r) => yr(r[0]) === y).map((r) => r[2]))).toFixed(4)).join(' '), 'blind', mean(all.map((l) => l[k].blind)).toFixed(3), 'world', (all.reduce((a, l) => a + l[k].world.right, 0) / all.reduce((a, l) => a + l[k].world.said, 0)).toFixed(3), 'mood', mean(all.map((l) => l[k].mood)).toFixed(3));
const kinds: Record<string, number[]> = {}; for (const l of all) for (const q of l.asks.q) { const k = kinds[q[1]] ??= [0, 0, 0, 0]; k[0]++; k[1] += q[2]; k[2] += q[3] === 1 ? 1 : 0; k[3] += q[4] ? 1 : 0; }
console.log('questions a year', (mean(all.map((l) => l.asks.q.length)) / 5).toFixed(1), 'apt', (Object.values(kinds).reduce((a, k) => a + k[1], 0) / Object.values(kinds).reduce((a, k) => a + k[0], 0)).toFixed(3)); for (const [k, v] of Object.entries(kinds)) console.log('  ', k.padEnd(13), v[0], 'apt', (v[1] / v[0]).toFixed(2), 'answered', (v[2] / v[0]).toFixed(2), 'new facts', v[3]);
const EDGE = [0, 14, 30, 60, 120, 240, 365, 730, 1095, 1461, 1827]; for (const [i, k] of ['hafiza', 'sonay', 'ilkgun'].entries()) console.log('guess', k.padEnd(7), EDGE.slice(1).map((e, j) => { const r = all.flatMap((l) => l.guess.filter((x) => x[0] >= EDGE[j] && x[0] < e)); return (r.reduce((a, x) => a + x[1 + 3 * i], 0) / r.reduce((a, x) => a + x[2 + 3 * i], 0)).toFixed(3) + '/' + (mean(r.map((x) => x[3 + 3 * i])) / 3).toFixed(2); }).join('  '));
