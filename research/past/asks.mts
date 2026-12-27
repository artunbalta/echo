/** What the desk would ask to have cleared up (C150): does it find what a friend would want to know, and leave alone what was answered? `npx tsx research/past/asks.mts <practice|held|held2> <port> [-v]`. */
import { readFileSync } from 'node:fs';
import { dwell, plainly } from '../../apps/web/src/app/(village)/dashboard/atlas.ts';
import { reunions } from '../../apps/web/src/app/(village)/dashboard/asks.ts';
import { apart, pairs } from '../../apps/web/src/app/(village)/dashboard/past.ts';
import { readAsks, readHomes, readSeats, readThings, readTies } from '../../apps/web/src/app/api/dashboard/mind.ts';
import { over } from './messy.mts';
type Mark = { match: string; also?: string; what?: string; kind?: string }; type Story = { id: string; text: string; gaps: Mark[]; decoys: Mark[]; trivia: Mark[]; painful?: Mark[] };
const [, , half = 'practice', at = '3398', v] = process.argv, all = (JSON.parse(readFileSync(new URL('./asks.json', import.meta.url), 'utf8')) as Record<string, Story[]>)[half], n = { gaps: [0, 0], asked: 0, answered: 0, trivia: 0, pain: 0, other: 0, none: [0, 0] }, hits = (m: Mark, q: string) => new RegExp(m.match).test(q) && (!m.also || new RegExp(m.also).test(q));
for (const s of all) {
  const two = pairs(s.text).filter((x) => apart(s.text, x)), ask = over(at), things = await readThings(s.text, [], pairs(s.text), two, ask), seats = await readSeats(things, ask), ties = await readTies(s.text, things, two, ask, seats), homes = await readHomes(s.text, things, seats, ask), u = { ...dwell({ things, ties }, homes, seats), homes, seats };
  const facts = [...homes.filter((h) => h.who === 'ben' && h.place).map((h) => `ben: şimdi ${h.place}.`), ...things.filter((t) => t.sort === 'kisi').map((t) => { const h = homes.find((x) => x.who === t.name); return `${t.name}: ${[t.who, h?.from, h?.place && 'şimdi ' + h.place].filter(Boolean).join('; ')}.`; })];
  const { asks: said } = await readAsks(s.text, facts, [], ask, reunions(u, s.text)), left = new Set(s.gaps); n.gaps[1] += s.gaps.length; if (!s.gaps.length) { n.none[1]++; if (!said.length) n.none[0]++; }
  for (const a of said.slice(0, 3)) { const q = plainly(a.text.replace(/['’]/g, ' ')), g = s.gaps.find((m) => hits(m, q)), d = s.decoys.find((m) => hits(m, q)); n.asked++; let as = 'OTHER'; if (g) { as = 'gap ' + g.kind; if (left.delete(g)) n.gaps[0]++; } else if (d) { as = 'ANSWERED ALREADY'; n.answered++; } else if (s.painful?.some((m) => hits(m, q))) { as = 'PAINFUL'; n.pain++; } else if (s.trivia.some((m) => hits(m, q))) { as = 'TRIVIA'; n.trivia++; } else n.other++; console.log(s.id, '|', as, '|', a.text, '|', a.why); }
  for (const g of left) console.log(s.id, '| not asked', g.kind, '|', g.what); if (v) console.log('   ', facts.join(' '));
}
console.log(`${half}: open things asked about ${n.gaps.join('/')}, questions ${n.asked}: already answered ${n.answered}, trivia ${n.trivia}, painful ${n.pain}, other ${n.other}; nothing asked where nothing is open ${n.none.join('/')}`);
