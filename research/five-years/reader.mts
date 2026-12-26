/** How well are the entries read? One practice life's entries, against what the person was really asked to say. */
import { Life } from './hidden.mts';
import { play, facts, same } from './play.mts';
import { write, readDay, readDayGemma } from './voices.mts';
import { plain, type Reading } from '../../apps/web/src/app/(village)/dashboard/life.ts';
const seed = Number(process.argv[2] ?? 101), n = Number(process.argv[3] ?? 40), which = process.argv[4] ?? 'qwen', show = Number(process.argv[5] ?? 0);
const l = new Life(seed), c: Record<string, [number, number, number]> = {}; let k = 0, md = 0, shown = 0;
const t0 = Date.now();
const mark = (key: string, want: string[], got: string[], eq = (a: string, b: string) => a === b) => { const m = c[key] ??= [0, 0, 0]; const left = [...got]; for (const w of want) { m[0]++; const i = left.findIndex((g) => eq(w, g)); if (i >= 0) { m[1]++; left.splice(i, 1); } } m[2] += left.length; return want.length !== got.length || left.length > 0; };
const plainToo = process.argv[6] !== 'news';
await play(l, { until: 1826, tell: async (life, said, mood, days) => {
  if (!plainToo && !said.some((h) => h.news || h.loop || h.topic)) return { text: '', reading: facts(said, mood) };
  const text = await write(life, said, mood, days, life.age, 'makine mühendisi'), want = facts(said, mood), r = which === 'qwen' ? await readDay(text) : await readDayGemma(text);
  const s = (x: Reading) => ({ acts: x.acts.map((e) => e.a), who: x.acts.flatMap((e) => e.who.map((w) => e.a + plain(w))), news: x.news.map((h) => h.ne + (['yeni_yer', 'kapandi'].includes(h.ne) || plain(h.kim) === 'ben' ? '' : plain(h.kim))) });
  const a = s(want), b = s(r); const bad = [mark('iş', a.acts, b.acts), mark('kimle', a.who, b.who), mark('haber', [...new Set(a.news)], [...new Set(b.news)]), mark('yapılacak', want.todo.map((t) => t.text), r.todo.map((t) => t.text), same), mark('biten', want.done, r.done, same), mark('teklif', want.topics.map((t) => t.topic + t.state), r.topics.map((t) => t.topic + t.state)), mark('his', want.acts.filter((e) => e.felt).map((e) => e.a + e.felt), r.acts.filter((e) => e.felt).map((e) => e.a + e.felt))].some(Boolean);
  md += (r.mood - mood) ** 2;
  if (bad && shown++ < show) console.log('\n' + text + '\n  WANT', JSON.stringify([a.acts, a.who, a.news, want.todo.map((t) => t.text), want.done]), '\n  GOT ', JSON.stringify([b.acts, b.who, b.news, r.todo.map((t) => t.text), r.done]));
  if (++k >= n) { console.log(which, 'entries', k, 'seconds each', ((Date.now() - t0) / 1000 / k).toFixed(1), 'mood sd', Math.sqrt(md / k).toFixed(2)); for (const [q, v] of Object.entries(c)) console.log('  ' + q.padEnd(10), 'found', v[1] + '/' + v[0], 'invented', v[2]); process.exit(0); }
  return { text, reading: want };
} });
