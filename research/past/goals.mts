/** Whether what somebody is after, said while they tell their past, ends up among their goals (C149). `npx tsx research/past/goals.mts <practice|held> [address of a desk running here]`. */
import { readFileSync } from 'node:fs';
import { past } from '../../apps/web/src/app/(village)/dashboard/past.ts';
/** What counts as having said each wish of the key; fixed before the held half was counted. */
const WANT: Record<string, RegExp> = { kendi: /kendi (iş|şirket|dükkan|dükkân|yer|atölye|stüdyo|kafe|marka)|açmak|kurmak/, doktora: /doktora|phd/, yukseklisans: /yüksek ?lisans|master/, tasinma: /taşın|yerleş|yaşamak|evi(ne|me)|eve çık|dönmek|gitmek/, is: /\biş\b|işe|iş değiş|teklif|çalışmak|geçmek/ };
type Story = { id: string; year: number; text: string; truth: { wants: string[] } };
const [, , half = 'practice', at] = process.argv, all = (JSON.parse(readFileSync(new URL('./stories.json', import.meta.url), 'utf8')) as Record<string, Story[]>)[half], low = (x: string) => x.toLocaleLowerCase('tr-TR'), sum = { wants: 0, rules: 0, reader: 0, both: 0, ruleGoals: 0, readerGoals: 0 };
for (const s of all) {
  const rules = past(s.text, s.year).aims.map((a) => a.text + ' ' + a.quote); let reader: string[] = [];
  if (at) { const r = await fetch(`${at}/api/dashboard?source=defter`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forenod': 'local', Origin: at }, body: JSON.stringify({ text: s.text, known: [], today: `27 Aralık ${s.year} Pazar`, open: [], story: true }) }), j = (await r.json()) as { plans?: { sort: string; title: string; quote: string }[] }; if (!r.ok) throw Error(String(r.status)); reader = (j.plans ?? []).filter((p) => p.sort === 'hedef').map((p) => p.title + ' ' + p.quote); if (half === 'practice') console.log(s.id, (j.plans ?? []).map((p) => `${p.sort}: ${p.title}`)); }
  const hit = (l: string[], w: string) => l.some((x) => WANT[w].test(low(x))); sum.wants += s.truth.wants.length; sum.ruleGoals += rules.length; sum.readerGoals += reader.length;
  for (const w of s.truth.wants) { const a = hit(rules, w), b = hit(reader, w); if (a) sum.rules++; if (b) sum.reader++; if (a || b) sum.both++; }
  if (half === 'practice') console.log(s.id, 'wants', s.truth.wants, 'rules', rules.map((r) => r.slice(0, 70)));
}
console.log(half, JSON.stringify(sum));
