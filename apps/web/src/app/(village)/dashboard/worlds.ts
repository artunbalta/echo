/**
 * The worlds that go on without them (C145). Out of the thousands of lives lived behind the desk, the twenty kinds that come up
 * most, each with its own echo making its own choices. How often a road is taken at all is the echo's leaning: what they said,
 * what they did, and what they chose when they stepped into one of these worlds themselves. Playing is how it learns.
 */
import { askers, type Listened } from './ahead';
import { live, type Lives, type Road } from './crossroads';
import { wishes, WISHES, type Wish } from './hear';
import { prize } from './hours';
import { CITIES, plain, toward, wit } from './life';
import type { Choice, Profile } from './memory';
import { past } from './past';
import { lived, times, today, type Asker, type Bundle } from './weigh';

const DAY = 864e5, sig = (x: number) => 1 / (1 + Math.exp(-x)), logit = (p: number) => Math.log(p / (1 - p));
// ── what the echo would do ────────────────────────────────────────────────────────────
export type Fork = Wish | 'birak' | 'kapat' | 'aksam';
/** How much of each choice is a risk, and how much of it is work before people. `first` is where it stands before a word was said. */
export const FORKS: Record<Fork, { risk: number; work: number; first: number }> = {
  doktora: { risk: 0.4, work: 0.6, first: 0.12 }, yukseklisans: { risk: 0.2, work: 0.4, first: 0.12 }, kendi: { risk: 1, work: 0.6, first: 0.1 }, is: { risk: 0.5, work: 0.2, first: 0.25 },
  tasinma: { risk: 0.7, work: 0, first: 0.15 }, birlikte: { risk: 0.3, work: -0.6, first: 0.3 }, yarisma: { risk: 0.4, work: 0.7, first: 0.25 }, birak: { risk: 0.3, work: -0.5, first: 0.15 }, kapat: { risk: -0.8, work: -0.3, first: 0.3 }, aksam: { risk: 0, work: 1, first: 0.5 },
};
const ALL = Object.keys(FORKS) as Fork[];
/** Somebody who means to do a thing does it a little more often than not: 54 of 100 in the largest count of it (Rhodes & de Bruijn 2013). For one who is only weighing it there is no such count; three in ten is a guess, and it is the first thing their own choices move. */
const SAID = { karar: 0.54, dusunuyor: 0.3 } as const;
export type Lean = { p: Record<Fork, number>; /** choices made in these worlds */ n: number; hit: number; /** of the last game */ last?: { n: number; hit: number } };
export const picksOf = (p: Profile) => p.items.filter((n) => n.picks?.length).sort((a, b) => a.at.localeCompare(b.at));
/** The likeliest leaning given everything they did: a few numbers, refitted from nothing every time, so a game that is deleted is forgotten. */
export function lean(p: Profile, l: Heard, now: number): Lean {
  const mean = ALL.map((d) => logit(FORKS[d].first)), games = picksOf(p), obs: { d: number; y: number; w: number }[] = [];
  for (const t of l.thoughts) mean[ALL.indexOf(t.wish)] = logit(t.stand === 'karar' ? SAID.karar : SAID.dusunuyor);
  // What they really did or let go counts for more than what they chose in play.
  const done = new Map<Wish, { y: number; at: number }>(); for (const n of [...p.items].sort((a, b) => a.at.localeCompare(b.at))) if (!n.filled && ['journal', 'notes', 'decisions'].includes(n.kind)) for (const w of n.story ? past(n.text, new Date(n.at).getFullYear()).said : wishes(n.text)) if (w.stand === 'oldu' || w.stand === 'vazgecti') done.set(w.wish, { y: Number(w.stand === 'oldu'), at: Date.parse(n.at) || 0 });
  for (const [w, x] of done) obs.push({ d: ALL.indexOf(w), y: x.y, w: 1.6 * 0.5 ** ((now - x.at) / (730 * DAY)) });
  for (const g of games) for (const x of g.picks!) if (x.d in FORKS) obs.push({ d: ALL.indexOf(x.d as Fork), y: Number(x.yes), w: 0.8 * 0.5 ** (Math.max(0, now - x.at) / (365 * DAY)) });
  const n = ALL.length, D = n + 2, prec = [...ALL.map(() => 1 / 1.1 ** 2), 1 / 0.7 ** 2, 1 / 0.7 ** 2], x = new Array(D).fill(0), at = (i: number) => mean[i] + x[i] + FORKS[ALL[i]].risk * x[n] + FORKS[ALL[i]].work * x[n + 1];
  for (let step = 0; step < 12 && obs.length; step++) {
    const g = x.map((v, i) => -prec[i] * v), H = prec.map((v, i) => prec.map((_, j) => (i === j ? v : 0)));
    for (const o of obs) { const q = sig(at(o.d)), e = o.w * (o.y - q), k = o.w * q * (1 - q), f = [[o.d, 1], [n, FORKS[ALL[o.d]].risk], [n + 1, FORKS[ALL[o.d]].work]]; for (const [i, a] of f) { g[i] += e * a; for (const [j, c] of f) H[i][j] += k * a * c; } }
    const by = solve(H, g); by.forEach((v, i) => (x[i] += v)); if (Math.max(...by.map(Math.abs)) < 1e-6) break;
  }
  const score = (v: Choice[]) => ({ n: v.length, hit: v.filter((q) => q.p >= 0.5 === q.yes).length }), all = score(games.flatMap((g) => g.picks!));
  return { p: Object.fromEntries(ALL.map((d, i) => [d, sig(at(i))])) as Lean['p'], ...all, last: games.length ? score(games[games.length - 1].picks!) : undefined };
}
type Heard = { thoughts: { wish: Wish; stand: string }[] };
function solve(A: number[][], b: number[]) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; for (let k = i + 1; k < n; k++) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x as number[];
}

// ── the worlds ────────────────────────────────────────────────────────────────────────
export type Spot = 'ev' | 'is' | 'kampus' | 'dukkan' | 'kafe' | 'iskele' | 'sahne' | 'yeni';
/** Something that happens in a world: `d` where the echo chose it. */
export type Turnout = { h: number; text: string; d?: Fork; yes?: boolean; at?: [Spot, Spot] };
export type World = { id: string; /** Of all the lives lived, how many went like this. */ p: number; name: string; sub: string; says: string; place: number[]; pay: number[]; mood: number[]; pair: number[]; kids: number[]; done: number[]; master: number[]; moved: number; contest: number; city: string; events: Turnout[] };
export type Dealt = { worlds: World[]; /** Everything that is not in the twenty. */ rest: number; lives: number; lean: Lean; /** Their age today; 0 where nobody has said. */ born: number; /** Where they live, and where they may move to. */ home: string; away: string };
export const SHOWN = 20, NONE = 99;
const YEARS = 11, ROAD_WISH: [Road, Wish][] = [['doktora', 'doktora'], ['yukseklisans', 'yukseklisans'], ['kendi', 'kendi']];
/** İzmir, where the diary said İzmir. */
export function cityOf(l: Listened): string {
  const said = l.thoughts.find((t) => t.wish === 'tasinma')?.said ?? []; for (const s of [...said].reverse()) for (const w of s.quote.split(/[\s,.;:!?]+/)) { const k = plain(w); if (CITIES.includes(k)) return w.replace(/['’].*$/, ''); } return '';
}
/** Where they live now: what they said, or the city their pages speak of most. */
export function homeCity(p: Profile, l: Listened): string {
  const away = plain(cityOf(l)), seen = new Map<string, number>(), name = (k: string) => k[0].replace('i', 'İ').toLocaleUpperCase('tr-TR') + k.slice(1); if (l.self.city && plain(l.self.city) !== away) return name(plain(l.self.city));
  for (const n of p.items) for (const w of (n.title + ' ' + n.text).split(/[\s,.;:!?()]+/)) { if (!/^\p{Lu}/u.test(w)) continue; const k = plain(w); if (k !== away && CITIES.includes(k)) seen.set(k, (seen.get(k) ?? 0) + 1); } const top = [...seen].sort((a, b) => b[1] - a[1])[0]; return top ? name(top[0]) : '';
}
type Life = { L: Lives; i: number; unit: number; road: Road; key: string[]; moved: number; job: number; contest: number; won: boolean; together: number };
/** Somebody of 23 or less is taken to be starting out, whatever they have done beside their studies. */
const young = (l: Listened, now: number) => !!l.self.born && new Date(now).getFullYear() - l.self.born < 24;
/** How each choice of a first road is shared out: they exclude one another, so the odds are weighed against staying. */
export function roads(l: Listened, k: Lean): [Road, number][] {
  const open = ROAD_WISH.filter(([, w]) => l.thoughts.some((t) => t.wish === w)).map(([r, w]) => [r, k.p[w] / (1 - k.p[w])] as [Road, number]), all = 1 + open.reduce((s, x) => s + x[1], 0); return [['is', 1 / all], ...open.map(([r, o]) => [r, o / all] as [Road, number])];
}
export class Deal {
  private readonly lives: Life[] = []; private readonly who: Asker[]; readonly city: string; private readonly works: boolean; private readonly has: (w: Wish) => boolean; private readonly had: boolean;
  constructor(private readonly b: Bundle, private readonly l: Listened, readonly k: Lean, now: number) { this.who = askers(l.self, l.state, now); this.city = cityOf(l); this.works = !!l.self.works && !l.self.studies && !young(l, now); this.has = (w) => l.thoughts.some((t) => t.wish === w); this.had = !!l.self.master; }
  /** About `n` more lives, in the proportions the echo would choose. */
  pour(n: number, seed: number) {
    const together = this.has('birlikte') && !this.who[0].who.partner ? this.k.p.birlikte : 0;
    for (const [road, share] of roads(this.l, this.k)) for (const t of together ? [0, 1] : [0]) {
      const m = Math.round(n * share * (together ? (t ? together : 1 - together) : 1)); if (!m) continue;
      const who = this.who.map((a) => (t ? { ...a, who: { ...a.who, partner: true } } : a)), L = lived(this.b, who.length === 1 ? who[0] : who, road, seed * 131 + t * 17, m), unit = who.length === 1 ? today(this.b, who[0]) : 1, r = roll(seed * 7 + t + road.length * 31);
      for (let i = 0; i < L.n; i++) { const go = (w: Wish) => this.has(w) && r() < this.k.p[w], x: Life = { L, i, unit, road, key: [], moved: go('tasinma') ? 1 + Math.floor(r() * 2) : NONE, job: go('is') ? 1 : NONE, contest: go('yarisma') ? 0 : NONE, won: r() < 0.05, together: t }; x.key = traits(x, this.had); this.lives.push(x); }
    }
  }
  top(count = SHOWN): Dealt {
    // Kinds of lives, told apart by as little as will give enough of them.
    const N = this.lives.length, most = this.lives[0]?.key.length ?? 0; let groups = new Map<string, Life[]>();
    for (let k = 3; k <= most; k++) { groups = new Map(); for (const x of this.lives) { const s = x.key.slice(0, k).join('/'), g = groups.get(s); if (g) g.push(x); else groups.set(s, [x]); } if ([...groups.values()].filter((g) => g.length > N * 0.004).length >= count) break; }
    const best = [...groups].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).slice(0, count), worlds = best.map(([id, g]) => this.world(id, g, N)), in20 = worlds.reduce((s, w) => s + w.p, 0);
    return { worlds, rest: Math.max(0, 1 - in20), lives: N, lean: this.k, born: this.who.length === 1 ? this.who[0].who.age : 0, home: '', away: this.city };
  }
  /** One of a kind: the life that stands closest to the middle of its own. */
  private world(id: string, g: Life[], N: number): World {
    const end = (x: Life, k: 'pay' | 'mood') => x.L[k][x.i * YEARS + 10] / (k === 'pay' ? x.unit : 1), mid = (k: 'pay' | 'mood') => { const v = g.map((x) => end(x, k)).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; }, mp = mid('pay'), mm = mid('mood'), off = (x: Life) => Math.abs(end(x, 'pay') - mp) / (mp + 0.2) + Math.abs(end(x, 'mood') - mm) / 40;
    const x = g.reduce((a, b) => (off(b) < off(a) ? b : a)), row = (k: 'place' | 'pay' | 'mood' | 'pair' | 'kids' | 'done' | 'master') => Array.from({ length: YEARS }, (_, h) => x.L[k][x.i * YEARS + h] / (k === 'pay' ? x.unit : 1)), w = { place: row('place'), pay: row('pay'), mood: row('mood'), pair: row('pair'), kids: row('kids'), done: row('done'), master: row('master') }, there = this.city || 'Başka şehir';
    const home = w.pair[10] ? (w.kids[10] ? 'çocuklu' : 'biriyle') : w.kids[10] ? 'çocuğunla' : 'yalnız', [name, said] = NAMES[x.key[0]], pay = x.key.length > 3 && id.split('/').length > 3 ? { cok: 'çok kazanan', az: 'az kazanan', orta: '' }[id.split('/')[3] as 'cok'] : '';
    const says = [this.works ? said.replace('İşe girdin, orada kaldın', 'İşinde kaldın').replace('İşe girdin,', 'Önce işinde kaldın,') : said, x.moved < NONE ? (this.city ? toward(this.city) : 'Başka bir şehre') + ' taşındın.' : '', w.pair[10] ? (w.kids[10] ? 'Biriyle yaşıyorsun, ' + (w.kids[10] > 1 ? w.kids[10] + ' çocuğun' : 'bir çocuğun') + ' var.' : 'Biriyle yaşıyorsun.') : w.kids[10] ? 'Çocuğunla yaşıyorsun.' : 'Yalnız yaşıyorsun.'].filter(Boolean).join(' ');
    return { id, p: g.length / N, name, sub: [x.moved < NONE ? there : '', home, pay].filter(Boolean).join(', '), says, ...w, moved: x.moved, contest: x.contest, city: this.city, events: this.tell(x, w) };
  }
  private tell(x: Life, w: Pick<World, 'place' | 'pair' | 'kids' | 'done' | 'master'>): Turnout[] {
    const e: Turnout[] = [], stay = this.works ? 'İşinde kaldı' : 'İşe girdi', asked = ROAD_WISH.filter(([, k]) => this.has(k));
    if (x.road !== 'is') { const [, k] = ROAD_WISH.find(([r]) => r === x.road)!; e.push({ h: 0, d: k, yes: true, text: { doktora: 'Doktoraya başladı', yukseklisans: 'Yüksek lisansa başladı', kendi: 'Kendi işini kurdu', is: '' }[x.road], at: [x.road === 'kendi' ? 'dukkan' : 'kampus', 'is'] }); }
    else if (asked.length) e.push({ h: 0, d: asked[0][1], yes: false, text: stay, at: [asked[0][0] === 'kendi' ? 'dukkan' : 'kampus', 'is'] }); else e.push({ h: 0, text: stay });
    if (this.has('tasinma')) e.push(x.moved < NONE ? { h: x.moved, d: 'tasinma', yes: true, text: (this.city ? toward(this.city) : 'Başka şehre') + ' taşındı', at: ['iskele', 'ev'] } : { h: 1, d: 'tasinma', yes: false, text: 'Taşınmadı', at: ['iskele', 'ev'] });
    if (this.has('yarisma')) e.push(x.contest < NONE ? { h: 2, d: 'yarisma', yes: true, text: x.won ? 'Yarışmada ödül aldı' : 'Yarışmaya girdi', at: ['sahne', 'kafe'] } : { h: 2, d: 'yarisma', yes: false, text: 'Yarışmaya girmedi', at: ['sahne', 'kafe'] });
    if (this.has('is') && x.job < NONE) e.push({ h: 1, d: 'is', yes: true, text: 'İş değiştirdi' }); if (x.together) e.push({ h: 0, d: 'birlikte', yes: true, text: 'Aynı eve çıktılar' });
    for (let h = 1; h < YEARS; h++) {
      const a = w.place[h - 1], b = w.place[h], say = (text: string, d?: Fork, yes?: boolean, at?: [Spot, Spot]) => e.push({ h, text, d, yes, at });
      if (w.done[h] > w.done[h - 1]) say('Doktorası bitti'); else if (a === 2 && b !== 2) say('Doktorayı bıraktı', 'birak', true, ['is', 'kampus']); if (w.master[h] > w.master[h - 1]) say('Yüksek lisansı bitti'); else if (a === 1 && b !== 1) say('Yüksek lisansı bıraktı', 'birak', true, ['is', 'kampus']);
      if (b === 2 && a !== 2) say('Doktoraya başladı', 'doktora', true, ['kampus', 'is']); if (b === 1 && a !== 1) say('Yüksek lisansa başladı', 'yukseklisans', true, ['kampus', 'is']); if (b === 3 && a !== 3) say('Kendi işini kurdu', 'kendi', true, ['dukkan', 'is']); if (a === 3 && b !== 3) say('İşini kapattı', 'kapat', true, ['is', 'dukkan']); if (b === 4 && a !== 4) say('İşsiz kaldı');
      if (w.pair[h] > w.pair[h - 1]) say('Biriyle yaşamaya başladı'); if (w.pair[h] < w.pair[h - 1]) say('Ayrıldılar'); if (w.kids[h] > w.kids[h - 1]) say('Çocuğu oldu');
    }
    return e.sort((p, q) => p.h - q.h);
  }
}
const roll = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const NAMES: Record<string, [string, string]> = {
  'doktora:bitti': ['Doktora bitti', 'Doktoranı bitirdin.'], 'doktora:yarim': ['Doktora yarım', 'Doktoraya başladın, yarıda bıraktın.'], 'doktora:suruyor': ['Doktora sürüyor', 'Doktoran hâlâ sürüyor.'],
  'yukseklisans:bitti': ['Yüksek lisans', 'Yüksek lisansını bitirdin.'], 'yukseklisans:yarim': ['Yarım kalan okul', 'Yüksek lisansa başladın, bitirmedin.'],
  'kendi:duruyor': ['Kendi işin', 'Kendi işini kurdun, hâlâ ayakta.'], 'kendi:kapandi': ['Kapanan iş', 'Kendi işini kurdun, sonra kapattın.'],
  'is:doktora': ['Sonra doktora', 'İşe girdin, sonra doktoraya döndün.'], 'is:yukseklisans': ['Sonra okul', 'İşe girdin, sonra yüksek lisansa döndün.'], 'is:kendi': ['Sonra kendi işin', 'İşe girdin, sonra kendi işini kurdun.'], 'is:bos': ['Arada işsiz', 'İşe girdin, arada işsiz kaldığın yıllar oldu.'], 'is:is': ['İş', 'İşe girdin, orada kaldın.'],
};
/** What tells one kind of life from another, the plainest first. */
function traits(x: Life, had: boolean): string[] {
  const g = (k: 'place' | 'pair' | 'kids' | 'done' | 'left' | 'master', h = 10) => x.L[k][x.i * YEARS + h], years = (p: number) => { let n = 0; for (let h = 1; h < YEARS; h++) if (g('place', h) === p) n++; return n; }, pay = x.L.pay[x.i * YEARS + 10] / x.unit;
  const way = x.road === 'doktora' ? (g('done') ? 'bitti' : g('place') === 2 ? 'suruyor' : 'yarim') : x.road === 'yukseklisans' ? (g('master') && !had ? 'bitti' : 'yarim') : x.road === 'kendi' ? (g('place') === 3 ? 'duruyor' : 'kapandi') : years(2) ? 'doktora' : years(1) ? 'yukseklisans' : years(3) > 1 ? 'kendi' : years(4) > 1 ? 'bos' : 'is';
  return [x.road + ':' + way, x.moved < NONE ? 'gitti' : 'kaldi', g('pair') ? (g('kids') ? 'cocuk' : 'cift') : g('kids') ? 'tekcocuk' : 'tek', pay > 1.9 ? 'cok' : pay < 0.9 ? 'az' : 'orta', g('kids') > 1 ? 'kardes' : '', String(x.job < NONE)];
}

// ── stepping into one ─────────────────────────────────────────────────────────────────
export type Dilemma = { d: Fork; ask: string; yes: { label: string; at: Spot }; no: { label: string; at: Spot }; /** The echo's own answer, held before theirs. */ p: number };
export type Step = { h: number; ask: string; did: string; yes: boolean; p: number; d: Fork; then: string[] };
export const TURNS = 6;
/** One life, theirs to decide. Whatever nobody decides (a degree finished, a job lost, a child) comes from the same real lives as everything else here. */
export class Walk {
  h: number; place: number; pair: number; kids: number; doc: number; ma: number; moved: number; pay: number; mood: number; contest = NONE; since = 0; turn = 0; readonly log: Step[] = []; readonly picks: Choice[] = []; readonly start: number;
  private pool: Lives | null = null; private base = 0; private i = 0; private readonly who: Asker; private readonly unit: number; private readonly r: () => number; private asked = new Map<Fork, number>(); readonly friends: string[]; readonly city: string; readonly born: number; private readonly works: boolean;
  constructor(private readonly b: Bundle, private readonly l: Listened, private readonly k: Lean, from: World | null, h: number, private seed: number, now: number) {
    const all = askers(l.self, l.state, now); this.who = all[seed % all.length]; this.unit = today(b, this.who); this.r = roll(seed + 5); this.city = cityOf(l); this.friends = [...new Set(l.state.close.map((c) => c.name.split(' ')[0]))].slice(0, 3); this.born = all.length === 1 ? this.who.who.age : 0; this.works = !!l.self.works && !l.self.studies && !young(l, now);
    this.start = this.h = from ? h : 0; const at = <K extends 'place' | 'pair' | 'kids' | 'done' | 'master' | 'pay' | 'mood'>(q: K, none: number) => from?.[q][h] ?? none;
    this.place = at('place', 0); this.pair = at('pair', Number(this.who.who.partner)); this.kids = at('kids', this.who.who.kids); this.doc = at('done', 0); this.ma = at('master', Number(!!this.who.who.ma)); this.pay = at('pay', 1); this.mood = Math.round(at('mood', this.who.who.mood ?? 73)); this.moved = from && from.moved <= h ? from.moved : NONE; if (h === 0) this.place = 0; this.fresh();
  }
  private road(): Road { return (['is', 'yukseklisans', 'doktora', 'kendi', 'is'] as const)[this.place]; }
  private fresh() { const w = this.who.who; this.pool = live(this.b.model, { ...w, age: Math.min(45, w.age + this.h), partner: !!this.pair, kids: this.kids, ma: !!this.ma, mood: this.mood }, this.road(), 900, this.seed++); this.base = this.h; this.i = Math.floor(this.r() * 900); }
  get over() { return this.turn >= TURNS; }
  /** What comes up this year: what they have been turning over first, then what the life itself brings. */
  next(): Dilemma {
    const can: Record<Fork, boolean> = { doktora: this.place !== 2 && !this.doc, yukseklisans: !this.ma && !this.doc && this.place !== 1 && this.place !== 2, kendi: this.place !== 3 && this.place !== 2, is: this.place === 0, tasinma: this.moved === NONE, birlikte: !this.pair, yarisma: true, birak: (this.place === 2 || this.place === 1) && this.h > this.since, kapat: this.place === 3 && this.h > this.since, aksam: true };
    const said = this.l.thoughts.map((t) => t.wish as Fork), want = (d: Fork) => { const last = this.asked.get(d), i = said.indexOf(d); if (!can[d] || last === this.turn - 1 || (last !== undefined && d !== 'aksam' && d !== 'birak' && d !== 'kapat')) return -1; if (i >= 0) return 5 - i; if (d === 'birak' || d === 'kapat') return last === undefined ? 3.4 : 1.9; if (d === 'aksam') return last === undefined ? 3.6 : 2; return 1 + this.r() * 0.8; };
    const d = ALL.map((x) => [x, want(x)] as const).sort((a, b) => b[1] - a[1])[0][0]; this.asked.set(d, this.turn); return { d, ...this.word(d), p: this.k.p[d] };
  }
  private word(d: Fork): Omit<Dilemma, 'd' | 'p'> {
    const f = this.friends[(this.asked.size + this.turn) % Math.max(1, this.friends.length)], stay = this.place === 0 && (this.works || this.h > this.start) ? 'İşinde kal' : this.place === 3 ? 'İşinin başında kal' : 'İşe gir', now: Spot = this.place === 1 || this.place === 2 ? 'kampus' : this.place === 3 ? 'dukkan' : 'is', to = this.city ? toward(this.city) : 'başka bir şehre';
    switch (d) {
      case 'doktora': return { ask: 'Doktora kabulü geldi. Dört yıl sürecek.', yes: { label: 'Doktoraya başla', at: 'kampus' }, no: { label: stay, at: now === 'kampus' ? 'is' : now } };
      case 'yukseklisans': return { ask: 'Yüksek lisans kabulü geldi. İki yıl sürecek.', yes: { label: 'Okula dön', at: 'kampus' }, no: { label: stay, at: now } };
      case 'kendi': return { ask: 'Fikrine ilk müşteri çıktı. İşten ayrılmadan yetişemezsin.', yes: { label: 'Kendi işini kur', at: 'dukkan' }, no: { label: stay, at: now } };
      case 'is': return { ask: 'Başka bir yerden iş teklifi geldi.', yes: { label: 'Teklifi kabul et', at: 'yeni' }, no: { label: 'Yerinde kal', at: 'is' } };
      case 'tasinma': return { ask: this.city ? this.city + loc(this.city) + ' iş var, ev de bulundu.' : 'Başka bir şehirde iş var, ev de bulundu.', yes: { label: cap(to) + ' taşın', at: 'iskele' }, no: { label: 'Burada kal', at: 'ev' } };
      case 'birlikte': return { ask: 'Görüştüğün biri var. Aynı eve çıkma lafı açıldı.', yes: { label: 'Aynı eve çıkın', at: 'ev' }, no: { label: 'Biraz daha bekle', at: 'kafe' } };
      case 'yarisma': return { ask: 'Hafta sonu yarışma var.' + (f ? ' ' + f + ' takım arıyor.' : ''), yes: { label: 'Yarışmaya gir', at: 'sahne' }, no: { label: 'Hafta sonunu boş bırak', at: 'kafe' } };
      case 'birak': return this.place === 2 ? { ask: 'Tez ilerlemiyor, hocan da geç dönüyor.', yes: { label: 'Bırak, işe gir', at: 'is' }, no: { label: 'Devam et', at: 'kampus' } } : { ask: 'Dersler ağır, para az.', yes: { label: 'Bırak, işe gir', at: 'is' }, no: { label: 'Devam et', at: 'kampus' } };
      case 'kapat': return { ask: 'Bu yıl işten az para kaldı.', yes: { label: 'Kapat, işe gir', at: 'is' }, no: { label: 'Bir yıl daha dene', at: 'dukkan' } };
      default: return this.asked.get('aksam') === this.turn && this.log.some((x) => x.d === 'aksam') ? { ask: 'Pazar sabahı. Yarına yetişecek iş var, hava da güzel.', yes: { label: 'Otur, bitir', at: now }, no: { label: f ? cap(wit(f)) + ' yürü' : 'Dışarı çık', at: 'kafe' } } : { ask: 'Cuma akşamı. İş yetişmedi' + (f ? ', ' + f + (soft(f) ? ' de' : ' da') + ' seni bekliyor.' : ', arkadaşların da seni bekliyor.'), yes: { label: 'Kal, işi bitir', at: now }, no: { label: f ? cap(wit(f)) + ' buluş' : 'Arkadaşlarına git', at: 'kafe' } };
    }
  }
  /** Their choice, and the year that followed it. */
  choose(q: Dilemma, yes: boolean, at: number): Step {
    const then: string[] = [], had = { pair: this.pair, kids: this.kids, doc: this.doc, ma: this.ma, place: this.place }; this.picks.push({ d: q.d, yes, p: q.p, at });
    if (yes) {
      const go = (p: number) => { this.place = p; this.since = this.h + 1; this.fresh(); };
      if (q.d === 'doktora') go(2); else if (q.d === 'yukseklisans') go(1); else if (q.d === 'kendi') go(3); else if (q.d === 'birak' || q.d === 'kapat') go(0); else if (q.d === 'birlikte') { this.pair = had.pair = 1; this.fresh(); } else if (q.d === 'tasinma') this.moved = this.h; else if (q.d === 'yarisma') { this.contest = this.h; then.push(this.r() < prize({ hours: 24, weeks: 1, teams: 60, prizes: 3, strong: 1 }) ? 'Yarışmada ödül aldınız.' : 'Yarışmadan ödül çıkmadı.'); }
    }
    this.year(); this.turn++;
    if (this.doc > had.doc) then.push('Doktoran bitti.'); if (this.ma > had.ma) then.push('Yüksek lisansın bitti.'); if (this.place === 4 && had.place !== 4) then.push('İşsiz kaldın.'); if (this.pair > had.pair) then.push('Biriyle yaşamaya başladın.'); if (this.pair < had.pair) then.push('Ayrıldınız.'); if (this.kids > had.kids) then.push('Bir çocuğun oldu.');
    then.push(this.place === 4 ? 'Keyfin 100 üzerinden ' + this.mood + '.' : paid(this.pay) + ', keyfin 100 üzerinden ' + this.mood + '.'); const s: Step = { h: this.h, d: q.d, ask: q.ask, did: (yes ? q.yes : q.no).label, yes, p: q.p, then }; this.log.push(s); return s;
  }
  private year() {
    const L = this.pool!, Y = L.years, k = Math.min(Y - 1, this.h + 1 - this.base), g = (q: 'place' | 'pair' | 'kids' | 'done' | 'master', i: number, h: number) => L[q][i * Y + h], road = L.road;
    // Only lives in which nothing was decided for them.
    const fits = (i: number) => { for (let j = 1; j <= k; j++) { const p = g('place', i, j); if (road === 'doktora' ? p !== 2 && !g('done', i, j) : road === 'yukseklisans' ? p !== 1 && !g('master', i, j) : road === 'kendi' ? p !== 3 : p !== 0 && p !== 4) return false; } return g('place', i, k) !== 0 || L.pay[i * Y + k] > 0.3 * this.unit; }, kin = (i: number) => g('pair', i, k - 1) === this.pair && g('kids', i, k - 1) === this.kids;
    const find = (ok: (i: number) => boolean) => { for (let j = 0; j < L.n; j++) { const i = (this.i + j) % L.n; if (ok(i)) return i; } return -1; }; let i = find((x) => fits(x) && kin(x)), own = true; if (i < 0) { i = find(fits); own = false; } if (i < 0) i = this.i; this.i = i; this.h++;
    this.place = g('place', i, k); if (own) { this.pair = g('pair', i, k); this.kids = g('kids', i, k); } this.doc = Math.max(this.doc, g('done', i, k)); this.ma = Math.max(this.ma, g('master', i, k)); this.pay = L.pay[i * Y + k] / this.unit; this.mood = Math.round(L.mood[i * Y + k]);
    if (this.place === 4 || (road !== 'is' && this.place === 0)) { const p = this.place; this.place = 0; this.fresh(); this.place = p; }
  }
}
/** Against what they earn today. */
export const paid = (x: number) => (x < 0.05 ? 'Kazancın sıfıra yakın' : Math.abs(x - 1) < 0.05 ? 'Kazancın bugünkü kadar' : 'Kazancın bugünkünün ' + times(x));
const cap = (s: string) => s[0].toLocaleUpperCase('tr-TR') + s.slice(1);
const soft = (w: string) => 'eiöü'.includes([...w.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aeıioöuü'.includes(c)) ?? 'e');
/** İzmir’de, Zonguldak’ta. */
export const loc = (w: string) => '’' + ('çfhkpsşt'.includes(w.at(-1)!) ? 't' : 'd') + (soft(w) ? 'e' : 'a');
export const nameOf = (d: Fork) => (d in WISHES ? WISHES[d as Wish] : { birak: 'Yarıda bırakmak', kapat: 'İşi kapatmak', aksam: 'İşi arkadaşının önüne koymak' }[d as 'birak']);
