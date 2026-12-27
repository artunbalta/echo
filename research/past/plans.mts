/** Whether the calendar, the goals and what became of them fill themselves from spoken pages (C149). `npx tsx research/past/plans.mts <practice|held> <port> [-v]`, or `rules` in place of the port for the rules alone. The held pages were written by somebody who had not seen the reader. */
import { readFileSync } from 'node:fs';
import { dated, fill, ruled, waiting, type News, type Plan } from '../../apps/web/src/app/(village)/dashboard/agenda.ts';
import { seal } from '../../apps/web/src/app/(village)/dashboard/seal.ts';
import { empty, me, type Item, type Profile } from '../../apps/web/src/app/(village)/dashboard/memory.ts';
import { flat } from '../../apps/web/src/app/api/dashboard/mind.ts';
import { readNews, readPlans } from '../../apps/web/src/app/api/dashboard/plans.ts';
import { over, spent } from './messy.mts';
type New = { sort: Plan['sort']; key: string[]; day: string | null; time: string | null; who: string[]; state: Plan['state'] };
type Old = { key: string[]; page: number; state: News['state']; day: string | null; time: string | null; how: 'kendi' | 'birakti' | 'birlikte' | null };
type Page = { at: string; text: string; new: New[]; old: Old[]; maybe: string[]; not: string[] };
const [, , half = 'practice', at = '3398', v] = process.argv, { people } = JSON.parse(readFileSync(new URL(`./plans-${half}.json`, import.meta.url), 'utf8')) as { people: { id: string; known: [string, string][]; pages: Page[] }[] };
const two = (n: number) => String(n).padStart(2, '0'), day = (t?: number) => { if (t === undefined) return null; const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; }, hour = (t: number) => { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); };
const hits = (keys: string[], s: string) => { const b = ' ' + flat(s); return keys.some((k) => b.includes(' ' + flat(k))); };
const n = { want: 0, got: 0, sort: 0, day: 0, days: 0, time: 0, times: 0, who: 0, whos: 0, old: 0, olds: 0, move: 0, moves: 0, how: 0, hows: 0, never: 0, nevers: 0, more: 0, wrong: 0 };
for (const p of people) {
  let desk: Profile = { ...empty('Ben'), items: p.known.map(([title, text], i) => ({ id: 'k' + i, title, text, kind: 'people', at: '2026-01-01T00:00:00Z', src: 'Ses', links: [me] })) }; const names = p.known.map(([a]) => a), about = p.known.map(([a, b]) => `${a} (${b})`), made: Plan[][] = [];
  for (const [i, g] of p.pages.entries()) {
    const when = +new Date(g.at), entry: Item = { id: 'g' + i, title: '', kind: 'journal', text: g.text, at: new Date(when).toISOString(), src: 'Ses', links: [me] }; entry.seals = seal(desk, g.text, when, entry.id);
    const open = waiting(desk, entry), today = new Date(when).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }), f = at === 'rules' ? { plans: ruled(entry, names), news: [] } : dated({ news: await readNews(g.text, today, open.map((o) => o.line), over(at)), plans: await readPlans(g.text, about, over(at)) }, when, open);
    made.push(f.plans); const used = new Set<Plan>(), say: string[] = [];
    for (const w of g.new) {
      n.want++; const c = f.plans.filter((x) => !used.has(x) && hits(w.key, x.title + ' ' + x.who.join(' ') + ' ' + x.quote)), hit = c.find((x) => x.sort === w.sort && hits(w.key, x.title)) ?? c.find((x) => hits(w.key, x.title)) ?? c.find((x) => x.sort === w.sort); if (!hit) { say.push('  – ' + w.sort + ' ' + w.key[0]); continue; }
      used.add(hit); n.got++; if (hit.sort === w.sort) n.sort++; else say.push(`  sort ${w.key[0]} ${w.sort}→${hit.sort}`);
      if (w.day || hit.at !== undefined) { n.days++; if (day(hit.at) === w.day) n.day++; else say.push(`  day ${w.key[0]} ${w.day}→${day(hit.at)}`); } if (w.time || hit.clock) { n.times++; if (w.time === (hit.clock ? hour(hit.at!) : null)) n.time++; else say.push(`  time ${w.key[0]} ${w.time}→${hit.clock && hour(hit.at!)}`); }
      for (const x of w.who) { n.whos++; if (hit.who.some((y) => flat(y).split(' ')[0] === flat(x).split(' ')[0])) n.who++; else say.push('  who ' + x); }
    }
    for (const k of g.not) { n.nevers++; const bad = f.plans.find((x) => !used.has(x) && hits([k], x.title)); if (bad) { n.never++; used.add(bad); say.push('  never ' + k + ': ' + bad.title); } }
    for (const x of f.plans) if (!used.has(x) && !hits(g.maybe, x.title + ' ' + x.quote) && !g.old.some((o) => hits(o.key, x.title))) { n.more++; say.push(`  more ${x.sort}: ${x.title}`); }
    const told = new Set<News>();
    for (const o of g.old) {
      n.olds++; const hit = f.news.find((x) => !told.has(x) && hits(o.key, x.about)), again = f.plans.find((x) => hits(o.key, x.title) && x.state === 'olacak' && x.at !== undefined); if (!hit && !(again && o.state === 'ertelendi')) { say.push(`  – old ${o.key[0]} ${o.state}`); continue; }
      if (hit) told.add(hit); const state = hit?.state ?? 'ertelendi'; if (state === o.state) n.old++; else say.push(`  old ${o.key[0]} ${o.state}→${state}`); if (o.state === 'ertelendi' && o.day) { n.moves++; const t = hit?.at ?? again?.at; if (day(t) === o.day) n.move++; else say.push(`  moved ${o.key[0]} ${o.day}→${day(t)}`); } if (o.how && hit) { n.hows++; if (['kendi', 'birakti', 'birlikte'][hit.how ?? 9] === o.how) n.how++; }
    }
    for (const x of f.news) if (!told.has(x) && !hits(g.maybe, x.about) && !g.new.some((w) => hits(w.key, x.about))) { n.wrong++; say.push(`  wrong ${x.about}: ${x.state}`); }
    desk = fill({ ...desk, items: [{ ...entry, ...f }, ...desk.items] }); if (v || half === 'practice') console.log(p.id, i, say.length ? '\n' + say.join('\n') : 'all right');
  }
  if (v) console.log(desk.items.filter((x) => x.filled).map((x) => `    ${x.kind} | ${x.title} | ${x.day ? x.at.slice(0, 16) : x.loose ?? ''} | ${x.state} | ${x.who?.join(',')}`).join('\n'));
}
console.log(`${half}: found ${n.got}/${n.want}, right shelf ${n.sort}/${n.got}, day ${n.day}/${n.days}, hour ${n.time}/${n.times}, with whom ${n.who}/${n.whos}; what became of it ${n.old}/${n.olds}, moved to the right day ${n.move}/${n.moves}, how ${n.how}/${n.hows}; written though it should not be ${n.never}/${n.nevers}, beyond the key ${n.more}, wrongly closed ${n.wrong}`, JSON.stringify(spent));
