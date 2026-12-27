/** Whether a name heard wrong is known for who it is, and somebody new is left new (C148). `npx tsx research/past/names.mts <practice|held> <port>`. */
import { readFileSync } from 'node:fs';
import { readThings } from '../../apps/web/src/app/api/dashboard/mind.ts';
import { over, spent } from './messy.mts';
type Case = { known: string[]; text: string; heard: string; is: string | null };
const all = JSON.parse(readFileSync(new URL('./names.json', import.meta.url), 'utf8')) as Record<'practice' | 'held', Case[]>, [, , half = 'practice', at = '3398'] = process.argv, sum = { known: [0, 0], fresh: [0, 0] };
for (const c of all[half as 'practice']) {
  const people = (await readThings(c.text, c.known, [], [], over(at))).map((t) => t.name), low = (x: string) => x.toLocaleLowerCase('tr-TR'), first = (n: string) => people.some((p) => low(p).split(' ')[0] === low(n));
  const ok = c.is ? first(c.is) && !first(c.heard) : first(c.heard), s = c.is ? sum.known : sum.fresh; s[1]++; if (ok) s[0]++; else console.log(`${c.heard}: ${c.is ?? 'somebody new'}, read as ${people.join(', ') || 'nobody'}`);
}
console.log(`${half}: known for who they are ${sum.known.join('/')}, new left new ${sum.fresh.join('/')}, ${JSON.stringify(spent)}`);
