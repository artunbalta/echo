/** Who is where now, though nobody said it, and which school is where (C150). `npx tsx research/past/where.mts <practice|held> <port> [-v]`. */
import { readFileSync } from 'node:fs';
import { dwell, plainly, seat, spot } from '../../apps/web/src/app/(village)/dashboard/atlas.ts';
import { among } from '../../apps/web/src/app/(village)/dashboard/journal.ts';
import { gist } from '../../apps/web/src/app/(village)/dashboard/gist.ts';
import { apart, pairs } from '../../apps/web/src/app/(village)/dashboard/past.ts';
import { readHomes, readSeats, readThings, readTies } from '../../apps/web/src/app/api/dashboard/mind.ts';
import { over } from './messy.mts';
type Place = { city: string | null; country: string | null }; type Story = { id: string; text: string; me: Place; institutions: Record<string, Place & { match: string }>; people: Record<string, { match: string; now: Place | null; known_from: string | null; why: string }> };
const [, , half = 'practice', at = '', v] = process.argv, rules = !/^\d+$/.test(at), all = (JSON.parse(readFileSync(new URL('./where.json', import.meta.url), 'utf8')) as Record<string, Story[]>)[half], n = { me: [0, 0], school: [0, 0, 0], here: [0, 0], wrong: 0, blank: [0, 0], from: [0, 0], missing: 0 };
const land = (x?: string | null) => (x ? plainly(spot(x)?.land ?? x) : ''), town = (x?: string | null) => (x ? plainly(spot(x)?.city ?? x) : '');
for (const s of all) {
  const two = pairs(s.text).filter((x) => apart(s.text, x)); let u = gist(s.text, 2026), known: Record<string, { city?: string; land: string }> = {};
  if (!rules) { const things = await readThings(s.text, [], pairs(s.text), two, over(at)), seats = await readSeats(things, over(at)), ties = await readTies(s.text, things, two, over(at), seats), homes = await readHomes(s.text, things, seats, over(at)); known = seats; u = dwell({ things, ties: [...ties, ...among({ things, ties }, u)] }, homes, seats); if (v) { console.log(s.id, seats); for (const h of homes) console.log('   ', h.who, '|', h.from ?? '-', '|', h.how ?? '', '|', h.why, '|', h.place || '-'); } } else u = dwell(u);
  const to = (name: string) => u.ties.flatMap((t) => (t.a === name ? [t.b] : t.b === name ? [t.a] : [])), sort = new Map(u.things.map((t) => [t.name, t.sort])), places = (name: string) => to(name).filter((x) => sort.get(x) === 'yer'), stay = (name: string) => u.ties.filter((t) => (t.a === name || t.b === name) && (sort.get(t.a) === 'yer' || sort.get(t.b) === 'yer') && (t.thought || /yaş|otur|taşın|yerleş|orada/.test(t.how))).map((t) => (t.a === name ? t.b : t.a)), right = (x: string, p: Place) => { const q = spot(x); return q?.city ? town(x) === town(p.city) || (!p.city && land(x) === land(p.country)) : land(x) === land(p.country); };
  n.me[1]++; const mine = stay('ben'); if (mine.some((x) => right(x, s.me))) n.me[0]++; else console.log(s.id, 'teller', s.me, 'read as', mine);
  for (const [name, i] of Object.entries(s.institutions)) { n.school[1]++; const got = u.things.find((t) => (t.sort === 'okul' || t.sort === 'is') && new RegExp(i.match).test(plainly(t.name))), q = known[got?.name ?? ''] ?? seat(got?.name ?? name); if (q && land(q.land) === land(i.country)) n.school[0]++; else if (q && i.country) { n.school[2]++; console.log(s.id, 'school', name, i.country, 'taken for', q); } else if (i.country) console.log(s.id, 'school not known', name); }
  for (const [name, p] of Object.entries(s.people)) {
    const got = u.things.find((t) => t.sort === 'kisi' && new RegExp('^(' + p.match + ')').test(plainly(t.name))), where = got ? stay(got.name) : []; if (!got) n.missing++;
    if (p.known_from && got) { n.from[1]++; const m = s.institutions[p.known_from]?.match; if (m && to(got.name).some((x) => new RegExp(m).test(plainly(x)))) n.from[0]++; else console.log(s.id, name, 'known from', p.known_from, 'tied to', to(got.name)); }
    if (p.now) { n.here[1]++; if (where.some((x) => right(x, p.now!))) n.here[0]++; else console.log(s.id, name, p.now, 'read as', where, '|', p.why); if (where.some((x) => land(x) !== land(p.now!.country))) n.wrong++; } else { n.blank[1]++; if (where.length) { n.wrong++; console.log(s.id, name, 'cannot be known, read as', where, '|', p.why); } else n.blank[0]++; }
  }
}
console.log(`${half}${rules ? ', by rule' : ''}: teller ${n.me.join('/')}, schools and firms placed ${n.school[0]}/${n.school[1]} (wrong ${n.school[2]}), people whose place follows ${n.here.join('/')}, left open where it cannot be known ${n.blank.join('/')}, put in a wrong place ${n.wrong}, known from the right place ${n.from.join('/')}, people not found ${n.missing}`);
