/**
 * MADE-UP DIARIES WITH KNOWN ANSWERS (stage 9). Half a year of somebody's pages about ten people: what they said, on which day, and what was really so in each month,
 * also where they only learnt later that they had been wrong. The wording comes from two files written by somebody who had not seen any of the ways it is searched.
 */
import { readFileSync } from 'node:fs';

export type Rel = 'is' | 'ev' | 'okul' | 'takim' | 'sevgili' | 'spor' | 'gezi' | 'borc';
export const RELS: Rel[] = ['is', 'ev', 'okul', 'takim', 'sevgili', 'spor', 'gezi', 'borc'];
export type Bank = Record<Rel, Record<'anlat' | 'eski' | 'niyet' | 'simdi' | 'gecmis' | 'sanmak' | 'ters', string[]>> & { gurultu: string[] };
export const bank = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as Bank;
/** One page. `rel` and `what` are what the reading of it kept; they are missing where the reading kept nothing. `from` and `to` are days, `to` not included; only what was learnt later of one month has an end. Of trips the last one counts until the next. */
export type Page = { id: string; at: string; text: string; who?: string; rel?: Rel; what?: string; from?: string; to?: string };
export type Kind = 'simdi' | 'gecmis' | 'sanmak' | 'ters' | 'yok';
/** `truth` are the pages that answer it; `stale` those that say the same thing of the same person and are not so for the time asked about. */
export type Question = { id: string; kind: Kind; text: string; who?: string; rel: Rel; month?: string; truth: string[]; stale: string[]; /** The answer for that time is not today's. */ conflict: boolean };
export type World = { id: string; now: string; people: string[]; pages: Page[]; questions: Question[] };

export function dice(seed: number) { let a = seed >>> 0; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { r, int: (n: number) => Math.floor(r() * n), of: <T>(l: readonly T[]) => l[Math.floor(r() * l.length)], mix: <T>(l: readonly T[]) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; } }; }

// ─── Turkish endings ─────────────────────────────────────────────────────────────────────────
const V = 'aeıioöuü', last = (w: string) => [...w.toLocaleLowerCase('tr-TR')].reverse().find((c) => V.includes(c)) ?? 'e';
export function ending(w: string, of: string, proper: boolean): string {
  const v = last(w), open = V.includes(w.toLocaleLowerCase('tr-TR').at(-1)!), hard = /[fstkçşhp]$/i.test(w), i = 'aı'.includes(v) ? 'ı' : 'ei'.includes(v) ? 'i' : 'ou'.includes(v) ? 'u' : 'ü', a = 'aıou'.includes(v) ? 'a' : 'e', d = hard ? 't' : 'd', q = proper ? '’' : '';
  return w + q + ({ in: (open ? 'n' : '') + i + 'n', i: (open ? 'y' : '') + i, e: (open ? 'y' : '') + a, de: d + a, den: d + a + 'n', le: (open ? 'y' : '') + 'l' + a } as Record<string, string>)[of];
}
const LOW: Rel[] = ['spor', 'borc'];
export function fill(t: string, x: { K?: string; Y?: string; AY?: string }, rel?: Rel): string {
  const s = t.replace(/\{(K|Y|AY)(?::(\w+))?\}/g, (_, k: 'K' | 'Y' | 'AY', e?: string) => { const w = x[k]; if (!w) throw Error(`${k} eksik: ${t}`); return e ? ending(w, e, k === 'K' || (k === 'Y' && !LOW.includes(rel!))) : w; }); return s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
}

// ─── Names, two sets that share none ─────────────────────────────────────────────────────────
const NAMES = { ayar: { K: ['Tuana', 'Alpay', 'Binnur', 'Cevat', 'Dilara', 'Ersin', 'Feray', 'Gökçe', 'Hasibe', 'İlker', 'Jale', 'Levent', 'Macide', 'Nedim'], is: ['Lodos Yazılım', 'Kestane Gıda', 'Mavera Lojistik', 'Zümrüt Tekstil', 'Pervane Ajans', 'Kıvılcım Enerji'], ev: ['Ankara', 'Eskişehir', 'Trabzon', 'Bursa', 'Mersin', 'Berlin'], okul: ['Hacettepe', 'Anadolu Üniversitesi', 'Bilkent', 'Ege Üniversitesi', 'Marmara Üniversitesi'], takim: ['Atlas', 'Pusula', 'Fener', 'Yelken', 'Köprü'], sevgili: ['Rüya', 'Tolga', 'Sinem', 'Volkan', 'Aslıhan'], spor: ['yüzme', 'tenis', 'eskrim', 'voleybol', 'pilates'], gezi: ['Kapadokya', 'Roma', 'Datça', 'Prag', 'Artvin', 'Lizbon'], borc: ['kamera', 'çadır', 'gitar', 'merdiven', 'valiz'] },
  sakli: { K: ['Oya', 'Perihan', 'Ragıp', 'Sevda', 'Tarkan', 'Ufuk', 'Vildan', 'Yekta', 'Zerrin', 'Rıza', 'Münevver', 'Şule', 'Necati', 'Handan'], is: ['Poyraz Mimarlık', 'Çınar Sigorta', 'Turkuaz Medya', 'Defne Kozmetik', 'Granit İnşaat', 'Martı Turizm'], ev: ['İzmir', 'Konya', 'Samsun', 'Antalya', 'Gaziantep', 'Viyana'], okul: ['Boğaziçi', 'Gazi Üniversitesi', 'Sabancı', 'Çukurova Üniversitesi', 'Akdeniz Üniversitesi'], takim: ['Çapa', 'Ufka', 'Mercan', 'Kutup', 'Rota'], sevgili: ['Bahar', 'Onur', 'Pelin', 'Serkan', 'Gülşen'], spor: ['koşu', 'boks', 'dalış', 'basketbol', 'yoga'], gezi: ['Bozcaada', 'Atina', 'Safranbolu', 'Budapeşte', 'Kaş', 'Tiflis'], borc: ['ütü', 'projektör', 'termos', 'hoparlör', 'tripod'] } } as const;
const MONTH = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'], pad = (n: number) => String(n).padStart(2, '0'), day = (m: number, d: number) => `2026-${pad(m)}-${pad(d)}`, first = (m: number) => day(m, 1), after = (m: number) => (m === 12 ? '2027-01-01' : first(m + 1));
export const NOW = '2026-12-27';

/** A fact is told in the first days of a month, so that every month has one answer. */
export function world(set: 'ayar' | 'sakli', n: number, b: Bank): World {
  const d = dice((set === 'ayar' ? 7001 : 91001) + n * 97), N = NAMES[set], people = d.mix(N.K).slice(0, 10), pages: Page[] = [], id = () => 'p' + pages.length; type Fact = { page: string; v: string; m: number; to: number; known: string; corr?: true }; const facts = new Map<string, Fact[]>(), used: Record<string, number> = {};
  // Every wording is used before one comes back.
  const word = (k: string, l: string[]) => { const i = used[k] ??= d.int(l.length); used[k]++; return l[i % l.length]; }, put = (p: Omit<Page, 'id'>) => { const x = { id: id(), ...p }; pages.push(x); return x.id; };
  /** One time in seven the reading of the page kept nothing of it. */
  const kept = <T extends object>(x: T) => (d.r() < 1 / 7 ? {} : x);
  for (const K of people) for (const rel of d.mix(RELS).slice(0, 5)) {
    const vals = d.mix(N[rel] as readonly string[]), turns = rel === 'borc' ? 1 : 1 + d.int(4), when = d.mix([6, 7, 8, 9, 10, 11, 12]).slice(0, turns).sort((a, c) => a - c), l: Fact[] = [];
    when.forEach((m, i) => { const at = day(m, 1 + d.int(3)), to = rel === 'gezi' ? m + 1 : when[i + 1] ?? 13; l.push({ page: put({ at, text: fill(word(rel + 'anlat', b[rel].anlat), { K, Y: vals[i] }, rel), who: K, ...kept({ rel, what: vals[i], from: at }) }), v: vals[i], m, to, known: at }); });
    // Later they learn that in one of those months it was something else.
    if (rel !== 'borc' && when.length && d.r() < 0.35) { const m = when[0] + d.int(Math.max(1, 11 - when[0])), later = Math.min(12, m + 1 + d.int(3)); if (m < later) { const at = day(later, 5 + d.int(20)), v = vals[when.length] ?? vals.at(-1)!; if (!l.some((f) => f.v === v)) l.push({ page: put({ at, text: fill(word(rel + 'eski', b[rel].eski), { K, Y: v, AY: MONTH[m - 1] }, rel), who: K, ...kept({ rel, what: v, from: first(m), to: after(m) }) }), v, m, to: m + 1, known: at, corr: true }); } }
    facts.set(K + ' ' + rel, l);
  }
  // Mentioned, and not so.
  for (let i = 0; i < 26; i++) { const K = d.of(people), rel = d.of(RELS), had = facts.get(K + ' ' + rel)?.map((f) => f.v) ?? [], Y = d.mix(N[rel] as readonly string[]).find((v) => !had.includes(v)); if (Y) put({ at: day(6 + d.int(7), 4 + d.int(22)), text: fill(word(rel + 'niyet', b[rel].niyet), { K, Y }, rel), who: K }); }
  for (let i = 0; i < 70; i++) { const t = word('gurultu', b.gurultu), K = d.of(people); put({ at: day(6 + d.int(7), 1 + d.int(26)), text: fill(t, { K }), ...(t.includes('{K') ? { who: K } : {}) }); }

  // ─── What is asked ───────────────────────────────────────────────────────────────────────────
  const qs: Question[] = [], ask = (kind: Kind, rel: Rel, x: { K?: string; Y?: string; m?: number }, truth: Fact[], all: Fact[], conflict: boolean) => qs.push({ id: `${set}${n}.${qs.length}`, kind, text: fill(word(rel + kind, b[rel][kind === 'yok' ? 'simdi' : kind]), { ...x, AY: x.m ? MONTH[x.m - 1] : undefined }, rel), who: x.K, rel, ...(x.m ? { month: first(x.m) } : {}), truth: truth.map((f) => f.page), stale: all.filter((f) => !truth.some((g) => g.v === f.v)).map((f) => f.page), conflict });
  const told = (l: Fact[], end: string) => l.filter((f) => f.known < end), real = (l: Fact[], m: number) => l.find((f) => f.corr && f.m === m) ?? l.filter((f) => !f.corr && f.m <= m && m < f.to).at(-1), latest = (l: Fact[]) => l.filter((f) => !f.corr).at(-1), then = (l: Fact[], m: number) => { const k = told(l, after(m)); return real(k, m) ?? undefined; };
  const all = d.mix([...facts]).map(([k, l]) => ({ K: k.split(' ')[0], rel: k.split(' ')[1] as Rel, l }));
  for (const { K, rel, l } of all.slice(0, 14)) { const f = latest(l); if (f) ask('simdi', rel, { K }, [f], l, l.length > 1); }
  // Of the past, first those where the answer is not today's.
  const past = d.mix(all).flatMap(({ K, rel, l }) => (rel === 'borc' ? [] : d.mix([6, 7, 8, 9, 10, 11]).filter((m) => real(l, m)).slice(0, 2).map((m) => ({ K, rel, l, m, f: real(l, m)!, b: then(l, m) })))), hard = (x: (typeof past)[0]) => Number(x.f.v !== latest(x.l)?.v);
  for (const x of [...past].sort((a, c) => hard(c) - hard(a)).slice(0, 12)) ask('gecmis', x.rel, { K: x.K, m: x.m }, [x.f], x.l, !!hard(x));
  for (const x of past.filter((x) => x.b).sort((a, c) => Number(c.b!.v !== c.f.v) - Number(a.b!.v !== a.f.v)).slice(0, 8)) ask('sanmak', x.rel, { K: x.K, m: x.m }, [x.b!], x.l, x.b!.v !== x.f.v || x.b!.v !== latest(x.l)?.v);
  const on = all.filter((x) => x.rel !== 'gezi').map((x) => ({ ...x, f: latest(x.l)! })).filter((x) => x.f), whose = (rel: Rel, v: string) => on.filter((x) => x.rel === rel && x.f.v === v);
  const both = d.mix(on).filter((x, i, a) => a.findIndex((y) => y.rel === x.rel && y.f.v === x.f.v) === i).slice(0, 6); for (const x of both) { const every = all.filter((y) => y.rel === x.rel).flatMap((y) => y.l.filter((f) => f.v === x.f.v)), yes = whose(x.rel, x.f.v).map((y) => y.f); ask('ters', x.rel, { Y: x.f.v }, yes, [], every.length > yes.length); qs.at(-1)!.stale = every.filter((f) => !yes.includes(f)).map((f) => f.page); }
  for (const K of d.mix(people)) { if (qs.filter((q) => q.kind === 'yok').length >= 5) break; const rel = d.mix(RELS).find((r) => !facts.has(K + ' ' + r)); if (rel) ask('yok', rel, { K }, [], [], false); }
  return { id: set + n, now: NOW, people, pages: [...pages].sort((a, c) => a.at.localeCompare(c.at) || +a.id.slice(1) - +c.id.slice(1)), questions: qs };
}
