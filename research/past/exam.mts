/**
 * How much of a life told in one go is understood (C146). `npx tsx research/past/exam.mts` from the root.
 * Every story carries what is true in it: age, city, country, field, studying, working, whom they live with, children, what they are
 * weighing, who is named and what they build. One point each; naming somebody who is not there loses the point for names.
 */
import { readFileSync } from 'node:fs';
import { past } from '../../apps/web/src/app/(village)/dashboard/past.ts';
import { facts, names, wishes } from '../../apps/web/src/app/(village)/dashboard/hear.ts';

type Truth = { born: number; city: string; land: string; field?: string; studies?: boolean; works?: boolean; home?: boolean; kids?: number; wants: string[]; people: string[]; projects?: string[] };
export type Story = { id: string; year: number; text: string; truth: Truth };
export const stories = JSON.parse(readFileSync(new URL('./stories.json', import.meta.url), 'utf8')) as { practice: Story[]; held: Story[] };
const low = (s = '') => s.toLocaleLowerCase('tr').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i');
const KIN = /^(Annem|Babam|Ablam|Abim|Kardeşim|Eşim|Oğlum|Kızım|Sevgilim|Teyzem|Dayım|Halam|Amcam)$/;
type Read = { self: ReturnType<typeof facts>; said: { wish: string; stand: string }[]; people: string[]; projects: string[] };

export function count(set: Story[], read: (s: Story) => Read) {
  let right = 0, all = 0; const missed: string[] = [];
  for (const s of set) {
    const r = read(s), t = s.truth, is = (what: string, a: unknown, b: unknown) => { all++; if (a === b) right++; else missed.push(`${s.id} ${what}: ${JSON.stringify(a)}, should be ${JSON.stringify(b)}`); };
    is('born', r.self.born, t.born); is('city', low(r.self.city), low(t.city)); is('land', r.self.land, t.land); if (t.field) is('field', r.self.field, t.field);
    is('studies', !!r.self.studies, !!t.studies); is('works', !!r.self.works, !!t.works); is('home', !!r.self.home, !!t.home); is('kids', r.self.kids ?? 0, t.kids ?? 0);
    is('wants', r.said.filter((w) => ['dusunuyor', 'karar'].includes(w.stand)).map((w) => w.wish).sort().join(), [...t.wants].sort().join());
    for (const n of t.people) is(n, r.people.includes(n), true); is('nobody else', r.people.filter((n) => !t.people.includes(n) && !KIN.test(n)).join(), ''); for (const n of t.projects ?? []) is(n, r.projects.includes(n), true);
  }
  return { right, all, missed };
}
export const now = (s: Story): Read => past(s.text, s.year, []);
/** What read the diary until now, given the same story. */
export const before = (s: Story): Read => ({ self: facts(s.text, s.year), said: wishes(s.text), people: names(s.text).people, projects: [] });

if (process.argv[1]?.endsWith('exam.mts')) for (const k of ['practice', 'held'] as const) { const a = count(stories[k], before), b = count(stories[k], now); console.log(`${k}: the diary's reader ${a.right}/${a.all}, this one ${b.right}/${b.all}`); for (const m of b.missed) console.log('  ' + m); }
