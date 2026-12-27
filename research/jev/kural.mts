/** The rule of words alone (`recall.ts`), on the same questions.   cd apps/web && node --import tsx ../../research/jev/kural.mts questions.json out.json */
import { readFileSync, writeFileSync } from 'node:fs';
import { asked } from '../../apps/web/src/app/(village)/dashboard/recall';
const Q = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { id: string; text: string }[];
writeFileSync(process.argv[3], JSON.stringify(Object.fromEntries(Q.map((q) => { const a = asked(q.text, [], [], '2026-12-27'); return [q.id, { rel: a.rel ?? null, thought: a.by < '2026-12-27' && a.by === a.on }]; })))); console.log(Q.length);
