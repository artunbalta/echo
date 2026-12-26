/**
 * What the lived lives say about a choice (C143): each road beside the others, what is traded for what, what would turn
 * the answer over, and what to do first. Every sentence here is made from a number that was counted, never the other way round.
 */
import { live, middle, ROADS, type Field, type Lives, type Model, type Pace, type Road, type Who } from './crossroads';

export const LANDS = { TR: 'Türkiye', GB: 'İngiltere', US: 'ABD', DE: 'Almanya', NL: 'Hollanda', FR: 'Fransa', IT: 'İtalya', ES: 'İspanya', CA: 'Kanada' } as const;
export type Land = keyof typeof LANDS;
export const ROAD_NAMES: Record<Road, string> = { is: 'İş', yukseklisans: 'Yüksek lisans', doktora: 'Doktora', kendi: 'Kendi işin' };
export type Day = { n: number; very: number; free: number; chal: number; secure: number; long: number; borrowed?: boolean };
export type Paper = { id: string; about: string[]; say: string; quote: string; title: string; year: number; who: string; url: string };
export type Headline = { say: string; title: string; site: string; date: string; url: string; about: string[]; land?: string };
export type Bundle = {
  model: Model; feel: Record<string, Record<Road, Day>>;
  admission: Record<'doktora' | 'yukseklisans', { gpa: number; spread: number; people: number; rate: Record<Field, number> }>;
  market: Record<Land, { now: number; year: number; usual: number }>;
  exam: Record<string, { n: number; better: number; lo?: number; hi?: number; held?: number }>; asked?: Record<string, number>;
  papers: { read: number; numbered: number; cards: Paper[] }; news: { from: string; to: string; read: number; items: Headline[] };
};
/** Who asks: the person, where, and the few things only they can know. `rate` is what they earn against others of their age and field, `grant` what the doctorate would pay against today's pay. */
export type Asker = { who: Omit<Who, 'pay'>; land: Land; fresh: boolean; rate?: number; grant?: number; places: number; gpa?: number };
export type Weighed = {
  road: Road; lives: Lives; /** Today's pay in the model's money. */ unit: number; pay: [number, number, number][]; total: number; ahead: number; thin: number; mood: number[]; pair: number[]; at: number[][];
  done: number; left: number; back: number; day: Day; fallen?: number;
};
export const N = 2000;
const EUROPE: Pace = { skip: 2, lift: 1.6 }, HOME: Pace = { skip: 0, lift: 0 };
/** A doctorate in Britain or on the continent is three or four years; the American one, which the lives were learned from, is longer. */
export const paceOf = (l: Land) => (['GB', 'DE', 'NL', 'FR', 'IT', 'ES'].includes(l) ? EUROPE : HOME);
/** Starting out in a bad year costs about 9% per five points of unemployment, half of it gone in five years, all in ten (Oreopoulos, von Wachter, Heisz). */
export const start = (b: Bundle, a: Asker) => (a.fresh ? -0.018 * (b.market[a.land].now - b.market[a.land].usual) : 0);

/** Where the diary has not said how old they are or what they studied, they are several people at once, and every number is the middle of all of them. */
export type Crowd = Asker | Asker[];
const all = (a: Crowd) => (Array.isArray(a) ? a : [a]);
export function lived(b: Bundle, who: Crowd, road: Road, seed = 7, n = N): Lives {
  const list = all(who), each = list.map((a, i) => { const l = one(b, a, road, seed + i * 101, Math.max(1, Math.round(n / list.length))); if (list.length > 1) { const u = today(b, a); for (let c = 0; c < l.pay.length; c++) l.pay[c] /= u; } return l; }); if (each.length === 1) return each[0];
  const bytes = (k: 'place' | 'pair' | 'kids' | 'done' | 'left' | 'master') => { const o = new Uint8Array(each.reduce((s, l) => s + l[k].length, 0)); let at = 0; for (const l of each) { o.set(l[k], at); at += l[k].length; } return o; }, reals = (k: 'pay' | 'mood') => { const o = new Float32Array(each.reduce((s, l) => s + l[k].length, 0)); let at = 0; for (const l of each) { o.set(l[k], at); at += l[k].length; } return o; };
  return { road, n: each.reduce((s, l) => s + l.n, 0), years: each[0].years, place: bytes('place'), pay: reals('pay'), mood: reals('mood'), pair: bytes('pair'), kids: bytes('kids'), done: bytes('done'), left: bytes('left'), master: bytes('master') };
}
function one(b: Bundle, a: Asker, road: Road, seed: number, n: number): Lives {
  const now = today(b, a), l = live(b.model, a.rate ? { ...a.who, pay: now / typical(b, a) } : a.who, road, n, seed, true, paceOf(a.land)), s = start(b, a);
  for (let i = 0; i < l.n; i++) for (let h = 0; h < l.years; h++) {
    const c = i * l.years + h; if (s && (road === 'is' || road === 'kendi')) l.pay[c] *= Math.exp(s * Math.max(0, 1 - h / 10));
    if (a.grant !== undefined && l.place[c] === 2) l.pay[c] = a.grant * now;
  }
  return l;
}
const typical = (b: Bundle, a: Asker) => b.model.typical[String(Math.min(40, Math.max(22, Math.round(a.who.age))))];
const known = new Map<string, number>();
/** Today's pay, in the model's own money: what others of their age and field in work earn, times how they stand among them. Only ratios of it are ever shown. */
export function today(b: Bundle, a: Asker) {
  const key = a.who.age + a.who.field; let m = known.get(key);
  if (m === undefined) { const l = live(b.model, { age: a.who.age, field: a.who.field, partner: false, kids: 0 }, 'is', 4000, 3); known.set(key, (m = middle(Array.from({ length: l.n }, (_, i) => l.pay[i * l.years])))); }
  return m * (a.rate ?? 1);
}
const sums = (l: Lives) => Array.from({ length: l.n }, (_, i) => { let s = 0; for (let h = 1; h < l.years; h++) s += l.pay[i * l.years + h]; return s; });
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

export function weigh(b: Bundle, a: Crowd, roads: Road[], n = N, seed = 7): Weighed[] {
  const now = all(a).length > 1 ? 1 : today(b, all(a)[0]), base = lived(b, a, 'is', seed, n), work = sums(base), mid = middle(work), end = middle(Array.from({ length: base.n }, (_, i) => base.pay[i * base.years + base.years - 1]));
  return ROADS.filter((r) => roads.includes(r)).map((road) => {
    const l = road === 'is' ? base : lived(b, a, road, seed, n), Y = l.years, col = (k: 'pay' | 'mood' | 'pair' | 'place' | 'done' | 'left', h: number) => Array.from({ length: l.n }, (_, i) => l[k][i * Y + h]), years = [...Array(Y).keys()], sum = sums(l);
    const any = (f: (i: number) => boolean) => { let n = 0; for (let i = 0; i < l.n; i++) if (f(i)) n++; return n / l.n; };
    // Another run of the work road to stand beside it, so the work road is compared with itself fairly.
    const rival = road === 'is' ? sums(lived(b, a, 'is', seed + 1, n)) : work;
    const quit = road === 'doktora' ? [...Array(l.n).keys()].filter((i) => l.left[i * Y + Y - 1]) : road === 'kendi' ? [...Array(l.n).keys()].filter((i) => l.place[i * Y + Y - 1] !== 3) : [];
    return {
      road, lives: l, unit: now, pay: years.map((h) => { const v = col('pay', h); return [middle(v, 0.1) / now, middle(v) / now, middle(v, 0.9) / now]; }), total: middle(sum) / mid, ahead: any((i) => sum[i] > rival[(i * 7 + 13) % rival.length]),
      thin: any((i) => [1, 2, 3].some((h) => l.pay[i * Y + h] < 0.5 * now)), mood: years.map((h) => mean(col('mood', h))), pair: years.map((h) => mean(col('pair', h))), at: years.map((h) => { const p = col('place', h); return [0, 1, 2, 3, 4].map((k) => p.filter((x) => x === k).length / l.n); }),
      done: road === 'yukseklisans' ? any((i) => l.master[i * Y + Y - 1] > 0) : mean(col('done', Y - 1)), left: mean(col('left', Y - 1)), back: any((i) => years.some((h) => h > 0 && (l.place[i * Y + h] === 1 || l.place[i * Y + h] === 2))), day: b.feel[all(a).length === 1 && all(a)[0].who.field in b.feel ? all(a)[0].who.field : 'diger'][road],
      fallen: quit.length > 60 ? middle(quit.map((i) => l.pay[i * Y + Y - 1])) / end : undefined,
    };
  });
}

/** The chance that at least one of `n` places says yes: the official share of applications accepted, and how much of the luck is the person's own. */
export function chance(b: Bundle, who: Crowd, degree: 'doktora' | 'yukseklisans', n = all(who)[0].places): number {
  if (Array.isArray(who)) return who.reduce((s, a) => s + chance(b, a, degree, n), 0) / who.length;
  const a = who;
  const m = b.admission[degree], lean = a.gpa ? (m.gpa * (a.gpa - 3.7)) / 0.2 : 0, Z = Array.from({ length: 41 }, (_, i) => -4 + i * 0.2), w = Z.map((z) => Math.exp((-z * z) / 2)), W = w.reduce((s, x) => s + x, 0);
  const yes = (c: number, k: number, x = 0) => Z.reduce((s, z, i) => s + (w[i] / W) * (1 - (1 - 1 / (1 + Math.exp(-(c + x + m.spread * z)))) ** k), 0);
  let lo = -8, hi = 8; for (let i = 0; i < 50; i++) { const c = (lo + hi) / 2; if (yes(c, 1) < m.rate[a.who.field]) lo = c; else hi = c; }
  return yes((lo + hi) / 2, n, lean);
}

/** One of the lives, told. */
export function story(l: Lives, i: number, age: number, until = l.years - 1): { age: number; text: string }[] {
  const Y = l.years, g = (k: 'place' | 'pair' | 'kids' | 'done' | 'left' | 'master', h: number) => l[k][i * Y + h], out: { age: number; text: string }[] = [];
  const say = (h: number, text: string) => { const had = out.find((x) => x.age === age + h); if (had) had.text += ', ' + text; else out.push({ age: age + h, text: text }); };
  say(0, ['işe devam etti', 'yüksek lisansa başladı', 'doktoraya başladı', 'kendi işini kurdu', 'işsiz kaldı'][l.road === 'kendi' ? 3 : l.road === 'doktora' ? 2 : l.road === 'yukseklisans' ? 1 : g('place', 0)]);
  for (let h = 1; h <= until; h++) {
    const p = g('place', h), q = g('place', h - 1), done = g('done', h) > g('done', h - 1), quit = g('left', h) > g('left', h - 1), ma = g('master', h) > g('master', h - 1);
    if (done) say(h, 'doktorayı bitirdi'); if (quit) say(h, 'doktorayı bıraktı'); if (ma) say(h, 'yüksek lisansı bitirdi'); else if (q === 1 && p !== 1) say(h, 'yüksek lisansı bıraktı');
    if (p !== q) { if (p === 2) say(h, 'doktoraya başladı'); else if (p === 1) say(h, 'yüksek lisansa başladı'); else if (p === 3) say(h, 'kendi işini kurdu'); else if (p === 4) say(h, q === 3 ? 'işini kapattı, boşta kaldı' : 'işsiz kaldı'); else say(h, q === 3 ? 'işini kapatıp maaşlı işe döndü' : q === 4 ? 'yeniden iş buldu' : 'işe girdi'); }
    if (g('pair', h) > g('pair', h - 1)) say(h, 'biriyle yaşamaya başladı'); if (g('pair', h) < g('pair', h - 1)) say(h, 'ayrıldı'); if (g('kids', h) > g('kids', h - 1)) say(h, g('kids', h) > 1 ? 'bir çocuğu daha oldu' : 'çocuğu oldu');
  }
  return out;
}

const pc = (x: number) => '%' + Math.round(x * 100), of100 = (x: number) => Math.round(x * 100), comma = (x: number) => x.toFixed(1).replace('.0', '').replace('.', ',');
export const times = (x: number) => (x < 0.05 ? 'sıfıra yakın' : comma(x) + ' katı');
/** Beside those who never went. */
const beside = (x: number) => (Math.abs(x - 1) < 0.055 ? 'aynı' : pc(Math.abs(x - 1)) + (x < 1 ? ' az' : ' fazla'));
export type Advice = { title: string; why: string[]; steps: { do: string; why: string }[]; turns: string[] };
const WHOSE: Record<Road, string> = { is: 'maaşlı çalışanlarda', yukseklisans: 'yüksek lisanslılarda', doktora: 'doktoralılarda', kendi: 'kendi işini yapanlarda' }, PATH: Record<Road, string> = { is: 'iş', yukseklisans: 'yüksek lisans', doktora: 'doktora', kendi: 'kendi işini kurma' };

export function advise(b: Bundle, who: Crowd, W: Weighed[]): Advice {
  const a = all(who)[0], sure = all(who).length === 1;
  const by = (r: Road) => W.find((w) => w.road === r), is = by('is'), doc = by('doktora'), mas = by('yukseklisans'), own = by('kendi'), why: string[] = [], steps: Advice['steps'] = [], turns: string[] = [], f = b.model.field[a.who.field];
  const joy = Math.max(...W.map((w) => w.mood[5])) - Math.min(...W.map((w) => w.mood[5])), off = W.filter((w) => w.road !== 'is').sort((x, y) => Math.abs(y.total - 1) - Math.abs(x.total - 1)), far = is && off[0] ? Math.abs(off[0].total - 1) : 0, any = is ?? W[0];
  if (is) for (const w of W) if (w.road !== 'is') why.push('On yılda toplanan parada ' + PATH[w.road] + ' yolunun ortası işin ortasından ' + (Math.abs(w.total - 1) < 0.015 ? 'farksız' : pc(Math.abs(w.total - 1)) + (w.total < 1 ? ' geride' : ' ileride')) + '. 100 hayatın ' + of100(w.ahead) + ' tanesinde öndeydi.');
  why.push('Asıl fark yolun içinde: ' + PATH[any.road] + ' yolunda on yıl sonra on kişiden biri bugünkü kazancın ' + times(any.pay[10][0]) + 'nın altında, biri ' + times(any.pay[10][2]) + 'nın üstünde.');
  if (W.length > 1) why.push(joy < 3 ? 'Keyif ayırmıyor: beş yıl sonra yollar arasındaki fark 100 üzerinden ' + comma(joy) + ' puan.' : 'Beş yıl sonra keyif farkı 100 üzerinden ' + Math.round(joy) + ' puan.');
  const word = { very: 'İşinden çok memnun olanlar', chal: 'İşi zihnini zorlayanlar', free: 'İşinde kendi kararını verenler', secure: 'İşini güvende görenler' } as const;
  if (W.length > 1) for (const { k } of (Object.keys(word) as (keyof typeof word)[]).map((k) => ({ k, d: Math.max(...W.map((w) => w.day[k])) - Math.min(...W.map((w) => w.day[k])) })).filter((x) => x.d > 0.05).sort((x, y) => y.d - x.d).slice(0, 2)) { const o = [...W].sort((x, y) => y.day[k] - x.day[k]), z = o[o.length - 1]; why.push(word[k] + ' en çok ' + WHOSE[o[0].road] + ' (' + pc(o[0].day[k]) + '), en az ' + WHOSE[z.road] + ' (' + pc(z.day[k]) + ').'); }
  // What to do first.
  if (doc || mas) { const d = doc ? 'doktora' : 'yukseklisans', few = chance(b, who, d, 3), many = chance(b, who, d, 8); steps.push({ do: is ? 'İkisine de başvur' : 'Önce başvur', why: 'Başvurmak seçmek değil. ' + (sure ? 'Alanında ' : '') + '3 yere başvuranın en az bir kabul alma şansı ' + pc(few) + ', 8 yere başvuranın ' + pc(many) + '. Kabul gelmeden karar da yok.' }); }
  if (is && (doc || mas)) steps.push({ do: 'Önce işi denersen kapı kapanmıyor', why: 'İş yolundaki 100 kişiden ' + of100(is.back) + ' tanesi on yıl içinde okula döndü.' });
  if (doc) steps.push({ do: 'Doktoraya girersen ikinci yılın sonunda bir daha karar ver', why: '100 kişiden ' + of100(doc.done) + ' tanesi bitirdi, ' + of100(doc.left) + ' tanesi bıraktı.' + (doc.fallen ? ' Bırakanların onuncu yıldaki kazancı hiç girmeyenlerle kıyaslayınca ' + beside(doc.fallen) + '.' : '') });
  if (own) steps.push({ do: 'Kendi işine başlamadan üç yıllık para ayır', why: '100 kişiden ' + of100(own.thin) + ' tanesi ilk üç yılın en az birinde bugünkü kazancının yarısının altına düştü' + (is ? '. İşte kalanlarda bu ' + of100(is.thin) + '.' : '.') + ' Beşinci yılda ' + of100(own.at[5][3]) + ' tanesi hâlâ kendi işindeydi.' });
  // What would turn it over.
  if (doc && is) {
    const work = middle(sums(is.lives)), at = (g: number) => middle(sums(lived(b, sure ? { ...a, grant: g } : all(who).map((x) => ({ ...x, grant: g })), 'doktora'))) / work, half = at(0.5); let lo = 0.1, hi = 2;
    if (at(lo) < 0.98 && at(hi) > 0.98) { for (let i = 0; i < 8; i++) { const g = (lo + hi) / 2; if (at(g) < 0.98) lo = g; else hi = g; } turns.push('Doktora sana bugünkü kazancının ' + pc((lo + hi) / 2) + ' kadarını öderse para farkı kapanıyor.' + (half < 0.96 ? ' Yarısını öderse on yılda ' + pc(1 - half) + ' geride kalıyorsun.' : '')); }
  }
  if (sure && (doc || mas)) turns.push(f.doktora > f.yukseklisans + 0.05 ? 'Alanında diploma para ediyor: doktora maaşı ' + pc(Math.exp(f.doktora) - 1) + ', yüksek lisans ' + pc(Math.exp(f.yukseklisans) - 1) + ' yukarı taşıyor.' : 'Aradığın paraysa alanında yüksek lisans yetiyor: maaşı ' + pc(Math.exp(f.yukseklisans) - 1) + ' yukarı taşıyor, doktora ' + pc(Math.exp(f.doktora) - 1) + '.');
  if (own?.fallen) turns.push('İşini kapatıp dönenlerin onuncu yıldaki kazancı işte kalanlarla kıyaslayınca ' + beside(own.fallen) + '. Belçika’da yapılan bir araştırma ise %27 az buldu. Denemenin bedeli bu ikisinin arasında.');
  if (a.fresh) { const s = start(b, a), m = b.market[a.land]; turns.push(LANDS[a.land] + ' için mezun işsizliği ' + m.year + ' yılında %' + comma(m.now) + ', 2010’dan beri ortalaması %' + comma(m.usual) + '. İşe şimdi girmek ilk yılın kazancını ' + pc(Math.abs(s)) + (s >= 0 ? ' yukarı' : ' aşağı') + ' itiyor, etkisi on yılda siliniyor.'); }
  const title = W.length < 2 ? ROAD_NAMES[W[0].road] + ' yolunda ne oluyor' : far < 0.08 && joy < 3 ? 'Bu kararı para da keyif de vermiyor' : is && off[0] ? 'Para ' + (off[0].total > 1 ? { is: '', yukseklisans: 'yüksek lisanstan', doktora: 'doktoradan', kendi: 'kendi işinden' }[off[0].road] : 'işten') + ' yana' + (far < 0.15 ? ', ama az farkla' : '') : 'İki yol da açık';
  return { title, why, steps, turns };
}
