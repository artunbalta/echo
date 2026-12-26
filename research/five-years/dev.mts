/** Development lives only (seeds 101-160). The sealed ones are never run from here. */
import { Life } from './hidden.mts';
import { play, world, ARMS, type Slips } from './play.mts';
const slips: Slips = { actMiss: 0.02, actWrong: 0.01, whoMiss: 0.02, newsMiss: 0.1, todoMiss: 0.18, doneMiss: 0.18, topicMiss: 0.1, feltFlip: 0.03, moodSd: 0.5 };
if (process.argv[4] === 'clean') for (const k of Object.keys(slips) as (keyof Slips)[]) slips[k] = 0;
import { TUNE } from '../../apps/web/src/app/(village)/dashboard/life.ts';
if (process.env.HALF) TUNE.half = Number(process.env.HALF); if (process.env.EXPLORE) TUNE.explore = Number(process.env.EXPLORE);
const from = Number(process.argv[2] ?? 101), n = Number(process.argv[3] ?? 10);
const K = [...ARMS, 'tavan'] as const, sum: Record<string, number[][]> = Object.fromEntries(K.map((k) => [k, [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0])]));
const rem = [0, 0], remw: Record<string, number> = {}, early = Array.from({ length: 8 }, () => [0, 0, 0]);
const wrongs: Record<string, number> = {}, kinds: Record<string, number[]> = {}; let visitsN = 0, w = { right: 0, said: 0, missing: 0, invented: 0, city: 0 }; const lift: number[] = [];
for (let s = from; s < from + n; s++) {
  const l = new Life(s), { visits, memory } = await play(l, { slips });
  const l0 = new Life(s); for (let d = 0; d < 1826; d++) l0.step();
  lift.push(l.moods.reduce((a, b) => a + b, 0) / 1826 - l0.moods.reduce((a, b) => a + b, 0) / 1826);
  visitsN += visits.length;
  for (const v of visits) if (v.reminded) { rem[0]++; rem[1] += Number(v.reminded.does); const k = v.reminded.wrong ?? 'yerinde'; remw[k] = (remw[k] ?? 0) + 1; }
  for (const v of visits) if (v.day < 360) { const q = early[Math.floor(v.day / 45)]; q[0]++; q[1] += v.judged.hafiza.take * v.judged.hafiza.gain; q[2] += v.judged.tavan.take * v.judged.tavan.gain; }
  for (const v of visits) for (const k of K) { const j = v.judged[k], q = sum[k][Math.min(4, Math.floor(v.day / 365.25))]; q[0]++; q[1] += j.take * j.gain; q[2] += j.take; q[3] += j.wrong ? 1 : 0; q[4] += !j.wrong && j.take >= 0.4 && j.gain >= 0.25 ? 1 : 0; if (k === 'hafiza') { if (j.wrong) wrongs[j.wrong] = (wrongs[j.wrong] ?? 0) + 1; const kk = kinds[v.advice?.kind ?? 'yok'] ??= [0, 0, 0]; kk[0]++; kk[1] += j.take; kk[2] += j.gain; } }
  const x = world(l, memory); w.right += x.right; w.said += x.said; w.missing += x.missing; w.invented += x.invented; w.city += Number(x.city);
}
const f = (x: number, d = 2) => x.toFixed(d).padStart(6);
console.log('visits per life', Math.round(visitsN / n), 'mood lift', f(lift.reduce((a, b) => a + b, 0) / n, 3));
for (const [t, i] of [['value', 1], ['take', 2], ['wrong', 3], ['fits', 4]] as const) { console.log(t); for (const k of K) console.log('  ' + k.padEnd(8), sum[k].map((q) => f(q[i] / q[0])).join(' ')); }
console.log(wrongs, Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, [v[0], +(v[1] / v[0]).toFixed(2), +(v[2] / v[0]).toFixed(2)]])));
console.log('world', w, 'reminders', rem, remw);
console.log('first year by 45 days, share of ceiling', early.map((q) => f(q[1] / q[2])).join(' '));
