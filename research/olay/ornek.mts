/**
 * One change out there, two people (C156, the guide's 11.3), told from start to end without a network:
 *   cd apps/web && node --import tsx ../../research/olay/ornek.mts
 * With a file name after it, what was seen is also written there, for the desk on this computer to read (FORENOD_DISARI).
 */
import { writeFileSync } from 'node:fs';
import { empty, type Item } from '../../apps/web/src/app/(village)/dashboard/memory';
import { chain, doubt, heading, review, type Source } from '../../apps/web/src/app/(village)/dashboard/outside';
import { take, type Answer } from '../../apps/web/src/lib/disari/kaynak';
import { ADA, at, DENIZ, page, ROWS, source } from './kurgu';

const LOOKS: [string, Answer, number][] = [['İlk sürüm: haftada üç gün', page('v1'), at(14, 11)], ['Aynı sayfa', page('v1'), at(21, 11)], ['İkinci sürüm: haftada iki gün', page('v2'), at(22, 11, 5)], ['Sayfa yeniden çizildi, koşul aynı', page('yeni-gorunum'), at(22, 15)], ['Sayfaya ulaşılamadı', { ok: false, why: '503' }, at(22, 19)]];
let s: Source = source();
for (const [what, a, t] of LOOKS) {
  s = take(s, a, ROWS, t); console.log(`\n${new Date(t).toISOString().slice(0, 16).replace('T', ' ')}  ${what}  (${s.checks.at(-1)!.result}, ${s.versions.length} sürüm)`);
  for (const [name, items] of [['Ada  ', ADA], ['Deniz', DENIZ]] as const) { const r = review({ ...empty(name), items: [...items].reverse() as Item[] }, s, t); console.log(`  ${name} ${r ? heading(r) + ' ' + chain(r, t).join(' ') + ' ' + doubt(r, t) : 'değişen bir şey yok, ona bir şey söylenmez'}`); }
}
if (process.argv[2]) { writeFileSync(process.argv[2], JSON.stringify([s])); console.log('\nYazıldı:', process.argv[2]); }
