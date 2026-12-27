/**
 * The closed trial of PLAN.md.  node --import tsx deneme.mts ayar | prova | sinav   (from apps/web: ../../research/bilgi/deneme.mts)
 * `ayar` learns and tunes and never touches the kept worlds; `prova` walks the whole road on four worlds of its own and shows no numbers; `sinav` runs the kept worlds once and writes sonuc.json.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { costs, near, rng, world, type World } from './dunya';
import { begin, best, BIN, byChance, byDoubt, byLine, byScore, byMended, byWords, COST, go, learn, type Learned, loss, mended, type Mind, open, open_, ridge, signs, value, type Chooser, type Ways } from './secim';

const mode = process.argv[2] ?? 'ayar', at = (f: string) => new URL('./' + f, import.meta.url), many = (from: number, n: number, matched: boolean) => Array.from({ length: n }, (_, i) => world(from + i * 7919, matched)), mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
type Arm = { name: string; choose: (seed: number) => Chooser; most: number; ways?: Ways; mixed?: boolean };
/** Everybody in these worlds, once with each way of choosing. The rows are worlds, so that people who share programmes stay together. */
function run(ws: World[], k: Learned, a: Arm) {
  return ws.map((w, i) => w.people.map((p, j) => { const seed = i * 1000 + j, keep = begin(w, p, k, p.heard, a.ways), other = w.people[(j + 1) % w.people.length], pick = a.mixed ? begin(w, p, k, other.heard, a.ways) : keep, before = loss(keep), had = best(keep).act, r = go(keep, a.choose(seed), a.most, pick), after = r.loss - COST * r.asked; return { loss: r.loss, asked: r.asked, moved: best(keep).act !== had, better: after < before - 1e-9, worse: after > before + 1e-9, empty: r.pages.filter((q) => q.says === null && q.kind !== 'dizin').length }; }));
}
const flat = <T,>(a: T[][]) => a.flat(), of = (r: ReturnType<typeof run>) => mean(flat(r).map((x) => x.loss));
/** Best there could be, everything known and nothing paid. */
const bound = (ws: World[]) => ws.map((w) => w.people.map((p) => Math.min(p.rest, ...p.options.map((x) => costs(w.programmes[x.p], p.limits, x.base)), ...w.programmes.flatMap((g, i) => (g.hidden && near(g, p.tags) ? [costs(g, p.limits, p.base[i])] : [])))));
function taught(ws: World[]): Learned {
  const k = learn(ws), sum = [[0, 0], [0, 0], [0, 0]], X: number[][] = [], Z: number[][] = [], y: number[] = [], r = rng(5), rows: [Mind, ReturnType<typeof open_>[0], number][] = [];
  // From where everybody begins, and from where they stand after one page or two: a line that has only seen beginnings does not know when to stop.
  for (const w of ws) for (const p of w.people) for (const before of [0, 1, 2]) {
    const first: ReturnType<typeof open_> = [], to = () => { const m = begin(w, p, k); for (const q of first) open(m, q); return m; }; for (let i = 0; i < before; i++) { const l = open_(to()).filter((q) => q.kind === 'dizin' || to().hold.has(q.p)); first.push(l[Math.floor(r() * l.length)]); }
    const m = to(), was = loss(m), risk = best(m).risk; for (const q of open_(m).filter((q) => q.kind === 'dizin' || m.hold.has(q.p) || r() < 0.05)) { const n = to(); open(n, q); const g = was - loss(n); if (q.kind === 'dizin') { sum[BIN(risk)][0] += g - COST; sum[BIN(risk)][1]++; } rows.push([m, q, g]); }
  }
  k.list = sum.map(([a, b]) => (b ? a / b : 0)); for (const [m, q, g] of rows) { X.push(signs(m, q)); Z.push(mended(m, q)); y.push(g); } k.weights = ridge(X, y, 3); k.mended = ridge(Z, y, 3); return k;
}
const arms = (k: Learned): Record<string, (most: number) => Arm> => ({
  rastgele: (most) => ({ name: 'Rastgele', most, choose: (s) => byChance(rng(s + 77)) }), kelime: (most) => ({ name: 'BM25 ve tazelik', most, choose: () => byWords }), puan: (most) => ({ name: 'Sabit puan (4.5)', most, choose: () => byScore }), belirsiz: (most) => ({ name: 'En belirsiz koşul', most, choose: () => byDoubt }), dogrusal: (most) => ({ name: 'Kazancı öğrenen doğrusal model', most, choose: () => byLine(k.weights!) }),
});
const OURS = (most: number): Arm => ({ name: 'Bilgi değeri', most, choose: () => value() }), BOTH = (k: Learned, most: number): Arm => ({ name: 'Düzeltilmiş bilgi değeri', most, choose: () => byMended(k.mended!) });
/** Half of the difference lies on each side of it, worlds drawn again two thousand times. */
function between(a: number[][], b: number[][]): [number, number, number] { const d = a.map((w, i) => w.map((x, j) => x - b[i][j])), r = rng(11), all: number[] = []; for (let n = 0; n < 2000; n++) { let s = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = d[Math.floor(r() * d.length)]; for (const x of w) { s += x; c++; } } all.push(s / c); } all.sort((x, y) => x - y); return [mean(d.flat()), all[49], all[1949]]; }
const only = (r: ReturnType<typeof run>) => r.map((w) => w.map((x) => x.loss)), n3 = (x: number) => Number(x.toFixed(4));

function tuned(matched: boolean) {
  const k = taught(many(1000, 40, matched)), val = many(500_000, 20, matched), A = arms(k), out: Record<number, { arm: string; most: number; loss: number }[]> = {};
  for (const budget of [1, 3, 5]) out[budget] = Object.entries(A).map(([arm, f]) => { const tries = (arm === 'dogrusal' ? [budget] : Array.from({ length: budget + 1 }, (_, i) => i)).map((most) => ({ arm, most, loss: of(run(val, k, f(most))) })); return tries.reduce((a, b) => (b.loss < a.loss - 1e-9 ? b : a)); });
  return { k, val, A, out };
}
if (mode === 'ayar') for (const matched of [true, false]) {
  const { k, val, out } = tuned(matched); console.log(matched ? '\nUYAN' : '\nUYMAYAN', 'hız', k.speed.map(n3).join(' '), 'dizin', k.list.map(n3).join(' ')); console.log('hiç', n3(of(run(val, k, OURS(0)))), 'üst sınır', n3(mean(bound(val).flat())));
  for (const b of [1, 3, 5]) { const r = run(val, k, OURS(b)); console.log(b, 'bakış:', out[b].map((x) => `${x.arm}(${x.most}) ${n3(x.loss)}`).join('  '), '| bilgi değeri', n3(of(r)), 'bakılan', n3(mean(r.flat().map((x) => x.asked))), '| düzeltilmiş', n3(of(run(val, k, BOTH(k, b))))); }
}
if (mode === 'sinav' || mode === 'prova') {
  if (mode === 'sinav' && existsSync(at('sonuc.json'))) throw Error('The kept worlds have been run once already: sonuc.json'); const out: Record<string, unknown> = { frozen: Object.fromEntries(['PLAN.md', 'dunya.ts', 'secim.ts', 'deneme.mts'].map((f) => [f, createHash('sha256').update(readFileSync(at(f))).digest('hex').slice(0, 12)])) };
  for (const matched of [true, false]) {
    const { k, A, out: chosen } = tuned(matched), test = mode === 'prova' ? many(700_000, 4, matched) : many(9_000_000, 60, matched), row = (a: Arm) => { const r = run(test, k, a), x = r.flat(); return { r, says: { ad: a.name, enCok: a.most, kayip: n3(of(r)), bakilan: n3(mean(x.map((y) => y.asked))), secimDegisti: n3(mean(x.map((y) => Number(y.moved)))), iyilesti: n3(mean(x.map((y) => Number(y.better)))), kotulesti: n3(mean(x.map((y) => Number(y.worse)))), bosCikan: n3(mean(x.map((y) => y.empty))) } }; }, none = row({ name: 'Hiç bakma', most: 0, choose: () => value() });
    const part: Record<string, unknown> = { kisi: test.length * 10, dunya: test.length, ustSinir: n3(mean(bound(test).flat())), hic: none.says };
    for (const b of [1, 3, 5]) {
      const ours = row(OURS(b)), rivals = chosen[b].map((c) => ({ key: c.arm, val: c.loss, ...row(A[c.arm](c.most)) })), rival = rivals.reduce((a, c) => (c.val < a.val ? c : a)), d = between(only(rival.r), only(ours.r)), people = only(rival.r).flatMap((w, i) => w.map((x, j) => x - only(ours.r)[i][j])), sd = Math.sqrt(mean(people.map((x) => (x - mean(people)) ** 2)));
      part['bakis' + b] = { bilgi: ours.says, rakipler: rivals.map((x) => x.says), enGucluRakip: rival.says.ad, fark: d.map(n3), sapma: n3(sd), duzeltilmis: ((m) => ({ ...m.says, fark: between(only(rival.r), only(m.r)).map(n3), hesabaGore: between(only(ours.r), only(m.r)).map(n3) }))(row(BOTH(k, b))), herBiri: Object.fromEntries(rivals.map((x) => [x.key, between(only(x.r), only(ours.r)).map(n3)])), gerekenKisi: Math.ceil(((2.8 * sd) / Math.max(1e-6, Math.abs(d[0]))) ** 2) };
      if (b === 3) { const less = (name: string, a: Partial<Arm>) => { const r = row({ ...OURS(3), name, ...a }); return { ...r.says, fark: between(only(r.r), only(ours.r)).map(n3) }; }; part.cikarinca = [less('Sınırlar karıştırılmış', { mixed: true }), less('Dizine bakamıyor', { choose: () => value({ list: false }) }), less('Zamanı bilmiyor', { ways: { ageless: true } }), less('İkinci adıma bakmıyor', { choose: () => value({ two: false }) }), less('Durmuyor', { choose: () => value({ stop: false }) })]; }
    }
    out[matched ? 'uyan' : 'uymayan'] = part;
  }
  if (mode === 'prova') console.log('yol açık', JSON.stringify(out).length); else { writeFileSync(at('sonuc.json'), JSON.stringify(out, null, 1) + '\n'); console.log(JSON.stringify(out, null, 1)); }
}
