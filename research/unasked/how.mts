/** "How are we doing?" held against what the person was told to be. `how.mts FILE [show]` */
import { readFileSync } from 'node:fs';
import { listen } from '../../apps/web/src/app/(village)/dashboard/ahead.ts';
import { empty } from '../../apps/web/src/app/(village)/dashboard/memory.ts';
const [, , file, show] = process.argv, rows = JSON.parse(readFileSync(file, 'utf8')) as { before: string; now: string; who: string; text: string[] }[], T = Date.parse('2026-06-01T20:00:00Z'), DAY = 864e5, AT = [0, 4, 7, 11, 17, 20, 23, 26];
const WANT: Record<string, string> = { 'iyi iyi': 'İyi durumdasın.', 'orta orta': 'Ne iyi ne kötü, ortadasın.', 'kotu kotu': 'Zor bir dönemdesin.', 'iyi kotu': 'Bir düşüştesin.', 'kotu iyi': 'Toparlıyorsun.' }, by = new Map<string, Map<string, number>>(); let right = 0, turned = 0, turns = 0, opposite = 0;
for (const r of rows) {
  const p = { ...empty('Ben'), items: r.text.map((text, i) => ({ id: 'g' + i, title: '', kind: 'journal' as const, text, at: new Date(T + AT[i] * DAY).toISOString(), src: '', links: ['me'] })) }, s = listen(p, T + 27 * DAY).state, key = r.before + ' ' + r.now, want = WANT[key], low = r.now === 'kotu', said = s.line;
  const m = by.get(key) ?? new Map<string, number>(); m.set(said, (m.get(said) ?? 0) + 1); by.set(key, m); if (said === want) right++; if (r.before !== r.now) { turns++; if (said === want) turned++; }
  // The mistake that would hurt: telling somebody who is doing badly that they are well, or the other way round.
  const well = /^(İyi|Topar)/.test(said), bad = /^(Zor|Bir düş)/.test(said); if ((low && well) || (r.now === 'iyi' && bad)) opposite++;
  if (show && said !== want) console.log(key, '→', said, s.before?.toFixed(1), s.mood?.toFixed(1), '\n   ' + r.text.map((x) => x.replace(/\n/g, ' ')).join('\n   '));
}
const p = (a: number, b: number) => `${a}/${b} = ${((100 * a) / Math.max(1, b)).toFixed(0)}%`; console.log('tam doğru', p(right, rows.length), '(beşte bir şansla 20%) · dönüşü yakaladı', p(turned, turns), '· tam tersini söyledi', p(opposite, rows.filter((r) => r.now !== 'orta').length));
for (const [k, m] of by) console.log(k.padEnd(10), [...m].sort((a, b) => b[1] - a[1]).map(([l, n]) => n + ' ' + l).join(' · '));
