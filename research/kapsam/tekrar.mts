/**
 * What would have been missed (C160). The Home Office's own diary of its changes to the immigration rules, 2014 to 2026, is played back, and the watch is
 * run over it as it would have run then: the real papers, the real minutes at which they were put up, our reader, our door's 304s.
 *   cd apps/web && node --import tsx ../../research/kapsam/tekrar.mts
 * How often a look fails, how long we are down and when somebody opens a desk are NOT measured. They are supposed, and stand below by name.
 */
import { caught, happenings } from '../../apps/web/src/app/(village)/dashboard/official';
import type { Source } from '../../apps/web/src/app/(village)/dashboard/outside';
import { due, take, type Answer } from '../../apps/web/src/lib/disari/kaynak';
import { fresh, LIST } from '../../apps/web/src/lib/disari/izin';
import { dayOf, notices } from '../../apps/web/src/lib/disari/resmi';
import { body } from './kurgu';

const SUPPOSED = { fail: 0.03, outagesAYear: 2, outageDays: 3, visitsADay: 1 }, H = 36e5, DAY = 24 * H, watched = LIST.find((w) => w.policy.sourceId === 'govuk.duyuru')!;
const whole = JSON.parse(body('govuk.duyuru')), docs = whole.links.documents as { title: string }[], diary = (whole.details.change_history as { note: string; public_timestamp: string }[]).map((h) => ({ ...h, at: Date.parse(h.public_timestamp) }));
const full = notices(JSON.stringify(whole)); if (typeof full === 'string') throw Error(full);
const no = (s: string) => /\b(HC|CM|CP|CMND|HL)\s*\.?\s*(\d+)/i.exec(s)?.slice(1).join(' ').toUpperCase();
/** When a paper came up: its line in the diary, by its day or else by its number near that day; where the diary is silent, noon of its own day. */
let silent = 0; const when = docs.map((d) => { const day = dayOf(d.title)!, t = Date.parse((day.length === 7 ? day + '-15' : day) + 'T12:00:00Z'), e = diary.find((h) => dayOf(h.note) === day && (!no(h.note) || no(h.note) === no(d.title))) ?? diary.find((h) => dayOf(h.note) === day) ?? diary.find((h) => no(h.note) === no(d.title) && Math.abs(h.at - t) < 60 * DAY); if (!e && t > diary.at(-1)!.at) silent++; return e?.at ?? t; });
const START = Date.parse('2014-02-01T00:00:00Z'), END = Date.parse('2026-12-27T00:00:00Z');
const state = (t: number) => { const n = when.filter((w) => w <= t).length + ':' + diary.filter((h) => h.at <= t).length; return { tag: n, body: () => JSON.stringify({ ...whole, links: { documents: docs.filter((_, i) => when[i] <= t) }, details: { ...whole.details, change_history: whole.details.change_history.filter((h: { public_timestamp: string }) => Date.parse(h.public_timestamp) <= t) } }) }; };
function lot(seed: number) { let x = seed; return () => { x |= 0; x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function run(name: string, every: number, times: (r: () => number) => number[], seed = 7) {
  const r = lot(seed), down: [number, number][] = []; for (let y = START; y < END; y += 365 * DAY) for (let i = 0; i < SUPPOSED.outagesAYear; i++) { const a = y + r() * 365 * DAY; down.push([a, a + SUPPOSED.outageDays * DAY]); }
  let s: Source = fresh({ ...watched, policy: { ...watched.policy, every, next: '2099-01-01T00:00:00Z' } }), tag = '', looks = 0; const told: string[] = [];
  for (const t of times(r)) {
    if (due(s, t) !== 'yes') continue; looks++; const st = state(t), a: Answer = down.some(([x, y]) => t >= x && t < y) || r() < SUPPOSED.fail ? { ok: false, why: 'ulaşılamadı' } : st.tag === tag ? { ok: 'same' } : { ok: true, body: st.body() }; const n = s.versions.length;
    s = take(s, a, notices, t); if (a.ok) tag = st.tag; if (s.versions.length > n) told.push(...happenings([s], t).map((h) => h.id));
  }
  const c = caught([s], END), q = (p: number) => c.late[Math.min(c.late.length - 1, Math.floor(p * c.late.length))]?.toFixed(1), ids = new Set(told), born = when.filter((w) => w > START).length;
  // A paper is told for a month, so it is in the news of several versions; as an event it is one.
  console.log(`${name.padEnd(34)} bakış ${String(looks).padStart(6)} | defterdeki duyuru ${c.published}, görülen ${c.seen}, kaçan ${c.missed.length} | gecikme ortanca ${q(0.5)} sa, %95 ${q(0.95)} sa, en geç ${c.late.at(-1)?.toFixed(1)} sa | haber ${ids.size} / kâğıt ${born}`); return c;
}
const grid = (h: number) => () => Array.from({ length: Math.ceil((END - START) / (h * H)) }, (_, i) => START + i * h * H), visits = (perDay: number) => (r: () => number) => { const out: number[] = []; for (let d = START; d < END; d += DAY) for (let i = 0; i < perDay; i++) out.push(d + (8 + r() * 15) * H); return out.sort((a, b) => a - b); };
console.log(`Listede ${docs.length} kâğıt var: günü okunan ${Object.keys(full.fields.facts!).length}, numarası okunan ${Object.values(full.fields.facts!).filter((v) => v.split('|')[0]).length}. Defterde ${full.log!.length} duyuru satırı var; 2014'ten beri defterin hiç anmadığı kâğıt: ${silent}.`);
console.log('Varsayılan:', JSON.stringify(SUPPOSED));
const c = run('Altı saatte bir', 6, grid(1)); run('Günde bir', 24, grid(1)); run('Masa günde bir açılırsa (6 sa)', 6, visits(SUPPOSED.visitsADay)); run('Masa günde beş açılırsa (6 sa)', 6, visits(5)); for (const m of c.missed) console.log('  kaçan:', m);
