/**
 * A SECOND LISTENER for what a company was told (after C163). What the reader heard is said back one plain sentence at a time; somebody else is asked of each
 * how likely it is so. Beside those: orders between two pieces of work that were not heard. Every company in it is made up.
 *   cd apps/web
 *   node --conditions=react-server --import tsx ../../research/jev/duyulan.mts kur  <cases.json> <out.json> <kept reading.json> [more readings]
 *   node --conditions=react-server --import tsx ../../research/jev/duyulan.mts puan <cases.json> <in.json> <answers.json | -> <kept reading.json> [more]
 * Answers: { "<id>": [how likely each sentence is so, in the order asked] }.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { companyOf, level, meant, type Case } from '../teslim/duyma.mts';
import type { Company, Line } from '../../apps/web/src/lib/desk/people';
import { ledger, live, view, type Deal, type Ledger } from '../../apps/web/src/app/(village)/dashboard/deals';
import { alike, noon } from '../../apps/web/src/app/(village)/dashboard/said';

const DAYS = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'], MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const date = (d: string) => { const x = new Date(noon(d)); return `${x.getDate()} ${MONTHS[x.getMonth()]} ${DAYS[x.getDay()]}`; }, long = (m: number) => [Math.floor(m / 60) ? `${Math.floor(m / 60)} saat` : '', m % 60 ? `${m % 60} dakika` : ''].filter(Boolean).join(' '), clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** `want`: whether it should be so. `of`: the deliveries it bears on. `mend`: what is left of what was heard where the answer is the other one; "ask" where the page would then have to ask. */
type Asked = { text: string; kind: string; want: boolean; of: string[]; mend: () => void | 'ask' };
export function questions(c: Company, L: Ledger): Asked[] {
  const name = (id: string) => c.people.find((p) => p.id === id)?.name ?? (id.startsWith('b.') ? c.units.find((u) => u.id === id.slice(2))?.name : undefined) ?? id.replace(/^x\./, ''), out: Asked[] = [], open = L.deals.filter(live), at = open.length > 1 ? (d: Deal) => `"${d.name}" teslimindeki ` : () => '';
  const works = (who: string) => open.filter((d) => d.pieces.some((p) => !p.off && p.who === who)).map((d) => d.id);
  for (const d of open) {
    const own = d.pieces.filter((p) => !p.off), a = at(d), of = [d.id]; if (d.due) out.push({ text: `"${d.name}" için söz verilen gün ${date(d.due.day)}.`, kind: 'gun', want: true, of: [], mend: () => { d.due = undefined; } });
    for (const p of own) {
      if (p.wait) { out.push({ text: `${a}"${p.what}" için ${p.wait} iş günü beklenecek.`, kind: 'bekle', want: true, of, mend: () => { p.wait = undefined; p.out = true; } }); continue; }
      const rest = p.min === null ? null : Math.max(0, p.min - p.done);
      if (p.finished || rest === 0) { out.push({ text: `${a}"${p.what}" işi bitti.`, kind: 'bitti', want: true, of, mend: () => { p.finished = undefined; if (!p.min || rest === 0) return 'ask'; } }); continue; }
      if (p.who) out.push({ text: `${a}"${p.what}" işini ${name(p.who)} yapacak.`, kind: 'kim', want: true, of, mend: () => { p.who = null; } });
      if (rest !== null) out.push({ text: `${a}"${p.what}" işinin kalanı ${long(rest)} sürer.`, kind: 'sure', want: true, of, mend: () => { p.min = null; } });
      if (p.extra) out.push({ text: `${a}"${p.what}" sonradan istendi ve ${{ acik: 'alınıp alınmayacağına daha karar verilmedi', icinde: 'aynı teslime alındı', ayri: 'ayrı teslim edilecek' }[p.extra]}.`, kind: 'ek', want: true, of, mend: () => 'ask' });
    }
    // Every two of them: the order that was heard, and the one that was not.
    const rest = own.filter((p) => !p.finished), leads = (from: string, to: string): boolean => { const p = own.find((x) => x.id === from); return !!p && p.after.some((x) => x === to || leads(x, to)); };
    for (const p of rest) for (const q of rest) if (p !== q) { const had = p.after.includes(q.id); if (!had && (leads(p.id, q.id) || leads(q.id, p.id) || p.what === q.what)) continue; out.push({ text: `${a}"${p.what}" işine, "${q.what}" bitmeden başlanamayacağı söylendi.`, kind: 'sira', want: had, of, mend: () => { if (had) p.after = p.after.filter((x) => x !== q.id); else if (!leads(q.id, p.id)) p.after.push(q.id); } }); }
  }
  for (const g of [...L.give]) { const of = g.deal ? [g.deal] : works(g.who); if (of.length) out.push({ text: `${name(g.who)} ${g.deal ? `"${L.deals.find((d) => d.id === g.deal)?.name}" için ` : ''}günde ${long(g.min)} ayırabiliyor.`, kind: 'gunluk', want: true, of, mend: () => { L.give = L.give.filter((x) => x !== g); return 'ask'; } }); }
  for (const x of [...L.away]) { const of = works(x.who); if (of.length) out.push({ text: `${name(x.who)} ${date(x.shut.day)}${x.shut.to ? ` ile ${date(x.shut.to)} arasında` : ' günü'} ${x.shut.from !== undefined || x.shut.till !== undefined ? `${clock(x.shut.from ?? 0)}-${clock(x.shut.till ?? 1440)} saatlerinde ` : ''}yok.`, kind: 'yok', want: true, of, mend: () => { L.away = L.away.filter((y) => y !== x); } }); }
  return out;
}
const load = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
if (process.argv[1]?.endsWith('duyulan.mts')) {
  const [, , what, file, mid, ...rest] = process.argv, cases = load(file) as Case[], kept = what === 'kur' ? rest : rest.slice(1), readings = kept.map(load) as Record<string, Line[]>[];
  if (what === 'kur') {
    const out = readings.flatMap((work, r) => cases.map((k) => { const c = companyOf(k, work), q = questions(c, ledger(c)); return { id: `${r}.${k.id}`, told: k.told.map((t, i) => `${i + 1}. mesaj, ${date(t.day)}, ${t.by}: ${t.text}`), now: date(k.now), heard: q.filter((x) => x.want).map((x) => x.text), asked: q.map((x) => x.text) }; })).filter((x) => x.asked.length);
    writeFileSync(mid, JSON.stringify(out, null, 1)); console.log(out.length, 'okuma,', out.reduce((s, x) => s + x.asked.length, 0), 'soru');
  } else {
    const answers = rest[0] === '-' ? null : (load(rest[0]) as Record<string, (number | null)[]>), T = +(process.env.ESIK ?? 0.5), KINDS = process.env.TUR?.split(',');
    type Row = { case: string; before: string; ask: string; mend: string }; const rows: Row[] = [], hits: Record<string, [number, number]> = {};
    readings.forEach((work, r) => { for (const k of cases) {
      const G = meant(k), base = companyOf(k), c = companyOf(k, work), now = noon(k.now) - 3 * 36e5, a = answers?.[`${r}.${k.id}`];
      const f = (x: Ledger): Ledger => ({ ...x, give: [...x.give, ...[...k.people.map((_, i) => 'p' + i), ...k.units.map((_, i) => 'b.u' + i)].filter((w) => !x.give.some((y) => y.who === w && !y.deal)).map((who) => ({ who, min: 240, by: { who, told: '', at: 0, quote: '' } }))] }), end = (L: Ledger, id: string) => view(level(f(L), now), base, id, now)?.ways[0]?.end.day;
      const L = ledger(c), M = ledger(c), q = questions(c, M), bad = new Set<string>(), must = new Set<string>();
      if (a && a.length !== q.length) throw Error(`${r}.${k.id}: cevaplar başka bir okumanın`);
      q.forEach((x, i) => { const p = a?.[i]; if (p === undefined || p === null || (KINDS && !KINDS.includes(x.kind))) return; const off = x.want ? p < T : p > 1 - T; if (!off) return; (hits[x.kind + (x.want ? '' : '+')] ??= [0, 0])[0]++; x.of.forEach((d) => bad.add(d)); if (x.mend() === 'ask') x.of.forEach((d) => must.add(d)); });
      const left = [...L.deals]; for (const g of G.deals) { const d = left.map((x) => ({ x, n: alike(x.name, g.name) })).filter((y) => y.n).sort((x, y) => y.n - x.n)[0]?.x; if (d) left.splice(left.indexOf(d), 1); if (!live(g)) continue; const want = end(G, g.id); if (!want) continue; const say = (day?: string) => (day === want ? 'ayni' : day ? 'yanlis' : 'sordu'), before = say(d && end(L, d.id)); rows.push({ case: k.id, before, ask: before === 'sordu' || !d ? 'sordu' : bad.has(d.id) ? 'sordu' : before, mend: !d ? 'sordu' : must.has(d.id) ? 'sordu' : say(end(M, d.id)) }); }
    } });
    const n = (f: (r: Row) => string, v: string) => rows.filter((r) => f(r) === v).length, line = (t: string, f: (r: Row) => string) => console.log(t.padEnd(26), 'aynı', n(f, 'ayni'), ' sordu', n(f, 'sordu'), ' yanlış', n(f, 'yanlis'), ' /', rows.length);
    line('bugün', (r) => r.before); if (answers) { line('şüphede sor', (r) => r.ask); line('şüpheyi çıkar', (r) => r.mend); console.log('itiraz', JSON.stringify(Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v[0]])))); }
    if (process.env.YAZ) writeFileSync(process.env.YAZ, JSON.stringify(rows));
  }
}
