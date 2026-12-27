/**
 * How many of the choices that hang on time are heard out of ordinary speech, to the minute (C155).
 *   cd apps/web && node --import tsx ../../research/karar/karar.mts practice|practice2|held                       the rules alone
 *   cd apps/web && node --conditions=react-server --import tsx ../../research/karar/karar.mts practice cloud      with the reader of the live site (needs ANTHROPIC_API_KEY)
 *   cd apps/web && node --import tsx ../../research/karar/karar.mts practice 3398                                 with a llama-server listening there
 * With `-v` the practice misses are listed. The held set is never listed: whoever reads it can no longer be examined on it.
 */
import { readFileSync } from 'node:fs';
import { choices, counted, standingAs, type Choice } from '../../apps/web/src/app/(village)/dashboard/choice';
import type { Item, Profile } from '../../apps/web/src/app/(village)/dashboard/memory';
import { readHours } from '../../apps/web/src/app/api/dashboard/hours';

type Want = { capacity: number; need: number; taken: number; travel: number | null; weekday: string | null } | null;
type Case = { id: string; pages: { day: string; text: string }[]; expect: Want };
const args = process.argv.slice(2), set = args[0] ?? 'practice', by = args[1] && args[1] !== '-v' ? args[1] : 'rules', loud = args.includes('-v') && set !== 'held', cases = JSON.parse(readFileSync(new URL(`./${set}.json`, import.meta.url), 'utf8')) as Case[];
const DAYS = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi']; let asked = 0;
type Reader = (system: string, turns: string[], tokens: number) => Promise<string>;
const ask: Reader | null = by === 'rules' ? null : by === 'cloud' ? await (async () => { const { askCloud } = await import('../../apps/web/src/lib/desk/cloud'); return ((a, b, c) => askCloud(a, b, c, undefined, args.includes('think'))) as Reader; })() : (await import('../past/messy.mts')).over(by);
const got = async (c: Case): Promise<Want> => {
  const items: Item[] = [];
  for (const [i, g] of c.pages.entries()) {
    const at = new Date(`${g.day}T${String(19 + i).padStart(2, '0')}:00:00`), n = { id: 's' + i, kind: 'journal', title: '', text: g.text, at: at.toISOString(), links: [], src: 'Günlük' } as unknown as Item;
    if (ask) { asked++; const raw = await readHours(g.text, standingAs(choices({ items } as unknown as Profile, +at)[0]), ask); n.hours = counted(raw, +at); if (loud && args.includes('raw')) console.log(c.id, i, JSON.stringify(raw.map((r) => [r.sort, r.said, r.who, r.what, r.when]))); }
    items.push(n);
  }
  const x: Choice | undefined = choices({ items } as unknown as Profile, Date.parse(items.at(-1)!.at) + 1)[0]; if (!x) return null;
  return { capacity: x.now.capacity, need: x.now.need, taken: x.now.taken, travel: x.now.travel ?? null, weekday: x.day === undefined ? null : DAYS[new Date(x.day).getDay()] };
};
let there = 0, seen = 0, exact = 0, none = 0, quiet = 0, wrong = 0; const parts: Record<string, [number, number]> = {}, all: Want[] = [], few = ask && by === 'cloud' ? 16 : 1;
for (let i = 0; i < cases.length; i += few) all.push(...(await Promise.all(cases.slice(i, i + few).map(got))));
for (const [i, c] of cases.entries()) {
  const g = all[i], w = c.expect;
  if (!w) { none++; if (!g) quiet++; else if (loud) console.log(c.id, 'heard one where there is none', JSON.stringify(g)); continue; }
  there++; if (!g) { if (loud) console.log(c.id, 'missed'); continue; } seen++;
  const keys = Object.keys(w) as (keyof typeof w)[], off = keys.filter((k) => w[k] !== g[k]); for (const k of keys) { const p = (parts[k] ??= [0, 0]); p[1]++; if (w[k] === g[k]) p[0]++; }
  if (!off.length) exact++; else { wrong++; if (loud) console.log(c.id, off.map((k) => `${k}: ${g[k]} for ${w[k]}`).join(', ')); }
}
console.log(JSON.stringify({ set, by, cases: cases.length, there, seen, exact, wrong, none, quiet, parts, ...(ask ? { asked } : {}) }));
