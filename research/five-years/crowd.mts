/** The hundred unwritten lives (seeds 201-300): the same engine, reading errors at the measured rate. */
import { writeFileSync } from 'node:fs';
import { Life } from './hidden.mts';
import { play, world, knows, ARMS, type Slips } from './play.mts';
const good: Slips = { actMiss: 0.02, actWrong: 0.01, whoMiss: 0.02, newsMiss: 0.1, todoMiss: 0.18, doneMiss: 0.18, topicMiss: 0.1, feltFlip: 0.03, moodSd: 0.5 };
const small: Slips = { actMiss: 0.15, actWrong: 0.12, whoMiss: 0.16, newsMiss: 0.3, todoMiss: 0.18, doneMiss: 0.5, topicMiss: 0.6, feltFlip: 0.22, moodSd: 0.8 };
const [from, n, which, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4], process.argv[5]], lives: object[] = [], K = [...ARMS, 'tavan'] as const;
const AGES = [3, 30, 60, 90, 135, 180, 270, 365, 550, 730, 910, 1095, 1280, 1460, 1640, 1815];
for (let s = from; s < from + n; s++) {
  const l = new Life(s), rows: number[][] = [], known: Record<number, object> = {}, w: object[] = []; let k = 0;
  const { visits, memory } = await play(l, { slips: which === 'small' ? small : good, onVisit: (v, life, m) => { while (k < AGES.length && v.day >= AGES[k]) known[AGES[k++]] = knows(life, m); } });
  for (const v of visits) rows.push([v.day, ...K.flatMap((a) => { const j = v.judged[a]; return [+j.take.toFixed(3), +j.gain.toFixed(3), j.wrong ? 1 : 0]; }), v.reminded ? 1 : 0, v.reminded && !v.reminded.wrong ? 1 : 0, v.does ? 1 : 0]);
  const bare = new Life(s); for (let d = 0; d < 1826; d++) bare.step();
  lives.push({ seed: s, rows, known, world: world(l, memory), moods: [l.moods, bare.moods].map((m) => [0, 1, 2, 3, 4].map((y) => { const q = m.slice(Math.floor(y * 365.25), Math.floor((y + 1) * 365.25)); return q.reduce((a, b) => a + b, 0) / q.length; })), kinds: visits.reduce((a: Record<string, number>, v) => { const q = v.advice ? (v.advice.act ?? v.advice.kind) : 'yok'; a[q] = (a[q] ?? 0) + 1; return a; }, {}) });
}
writeFileSync(out, JSON.stringify(lives));
