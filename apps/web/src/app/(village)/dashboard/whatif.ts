/**
 * What would be different (C181): the same worlds lived twice, with a thing done and with it not done, by the same dice. Nothing else differs, so
 * what comes out differently comes of it and not of who does such things.
 *
 * What people who did it look like afterwards says mostly who they were: of what is seen beside a choice about four parts in ten are of the
 * choice (`_local/research/yasayan`, note 3: 327 estimates of one question, our own panel, sixteen others). So only what was found by lot, by an
 * accident nobody chose, or in the same people against their own other years may move anything here. Where nobody knows, both sides are alike
 * and it is said that nobody knows.
 */
import { spot } from './atlas';
import type { Hinge, Which } from './hinges';
import { KINDS } from './rates';
import { Lives, WEEKS, type Hap, type How } from './lived';
import { DOES, LIKE, type Sort } from './states';
import type { Plan } from './worlds';

export type Grade = 'biliniyor' | 'zayif';
export type Fact = { text: string; grade: Grade; who: string; url: string; /** Said only where what they told is of this. */ of?: RegExp; /** Counted only among people who stayed in their country. */ near?: true };
/** What is known of it besides, on whom it was found, and what nobody could say. */
type Known = { facts: Fact[]; nobody: string[] };
const MOVE = 'https://docs.iza.org/dp6140.pdf', QUIT = 'https://www.wiwiss.fu-berlin.de/fachbereich/vwl/schoeb/forschung/diskussionspapiere/chadi-hetschko-2014.pdf', IDLE = 'https://doi.org/10.1136/oemed-2025-110194', GATE = 'https://escholarship.org/content/qt56k4264f/qt56k4264f.pdf', PHD = 'https://lup.lub.lu.se/search/files/194583123/WP24_5.pdf', MASTER = 'https://ccrc.tc.columbia.edu/?p=30612', HOME = 'https://warwick.ac.uk/news/pressreleases/moving_in_together_boosts_life_satisfaction_beyond_the_honeymoon_effect', RING = 'https://doi.org/10.1016/j.ssmph.2019.100533', CHILD = 'https://ideas.repec.org/p/wbk/wbrwps/11397.html', PART = 'https://www.frontiersin.org/articles/10.3389/fpsyg.2022.812831/full';
export const KNOWN: Partial<Record<Sort, Known>> = {
  tasinma: { facts: [{ text: 'Taşınanların yaşamdan memnuniyeti taşındıktan sonra ortalamada ne artıyor ne azalıyor.', grade: 'biliniyor', who: 'İngiltere, Avustralya ve ABD, aynı insanların yılları', url: MOVE }, { text: 'Aynı ülkede taşınmak kazancı bir yılda ölçülür biçimde değiştirmiyor.', grade: 'zayif', who: 'ABD, 1.495 taşınma, bizim ölçümümüz', url: '', near: true }], nobody: ['Arkadaşlıklarına ne olacağı', 'Yeni bir çevrenin ne kadar sürede kurulacağı', 'İlişkinin uzaktan sürüp sürmeyeceği', 'Pişman olup olmayacağın'] },
  isdegisme: { facts: [{ text: 'İşini sevmediği için değiştirenler ilk yıl işinden daha memnun, ikinci yıl bunun çoğu gitmiş oluyor.', grade: 'zayif', who: 'Almanya, 15.205 kişi', url: QUIT }], nobody: ['Orada ne kadar kalacağın', 'Pişman olup olmayacağın'] },
  isbirakma: { facts: [{ text: 'İşsiz geçen aylarda moral düşüyor, iş bulununca düzeliyor.', grade: 'biliniyor', who: '38 çalışmanın toplamı', url: IDLE }], nobody: ['Yeni iş bulmadan bırakmanın kalmaktan iyi mi kötü mü olduğu', 'Pişman olup olmayacağın'] },
  isegirme: { facts: [{ text: 'İşsizliğin sıkıntısı iş bulununca geçiyor.', grade: 'biliniyor', who: '38 çalışmanın toplamı', url: IDLE }], nobody: [] },
  iskurma: { facts: [{ text: 'İş kurma eğitimi verilenlerden daha çok kişi iş kurdu, ama kazançları artmadı.', grade: 'biliniyor', who: 'ABD, kurayla seçilen 4.197 kişi', url: GATE }], nobody: ['İşten ayrılıp kendi işini kurmanın gelirine ne yapacağı', 'Moraline ne yapacağı', 'İlişkine ne yapacağı'] },
  okulabaslama: { facts: [{ text: 'Doktoraya başlayanlarda ruh sağlığı ilacı kullanımı yıllar içinde artıyor, beşinci yılda onda dört fazla.', grade: 'zayif', who: 'İsveç, 20.000 doktora öğrencisi', url: PHD, of: /doktora|ph\.?d/iu }, { text: 'Yüksek lisans bitirenler ortalama yüzde 12 fazla kazanıyor, alandan alana çok değişiyor.', grade: 'zayif', who: 'ABD, Ohio', url: MASTER, of: /y[uü]ksek lisans|master|\bm\.?sc|\bmba/iu }], nobody: ['Moraline ne yapacağı', 'İlişkine ve arkadaşlıklarına ne yapacağı'] },
  birlikte: { facts: [{ text: 'Bir yıldır birlikte olan bir çiftte aynı eve çıkmak mutluluğu artırmıyor, olduğu yerde tutuyor.', grade: 'zayif', who: 'İngiltere ve Almanya, 1.103 kişi', url: HOME }], nobody: ['İlişkinizin daha uzun sürüp sürmeyeceği'] },
  evlilik: { facts: [{ text: 'Zaten birlikte yaşayan bir çiftte evlenmek günlük morali değiştirmiyor.', grade: 'biliniyor', who: 'Avustralya, Almanya ve ABD', url: RING }], nobody: ['Evliliğin ne kadar süreceği'] },
  cocuk: { facts: [{ text: 'Türkiye’de ilk çocuktan sonra çalışan kadınların sayısı onda dört azalıyor, on yıl sonra da öyle.', grade: 'biliniyor', who: 'Türkiye, 2006-2023', url: CHILD }], nobody: ['Pişman olup olmayacağın'] },
  ayrilma: { facts: [{ text: 'Ayrılığın ağırlığı kadınlarda çoğunlukla bir yıl içinde geçiyor, erkeklerde daha uzun sürüyor.', grade: 'zayif', who: 'Almanya, 1.609 ayrılık', url: PART }], nobody: ['Birine ne zaman rastlayacağın', 'Pişman olup olmayacağın'] },
  aliskanlik: { facts: [], nobody: ['Sağlıklı birinde sporun ya da düzenin işe ve ilişkilere ne yaptığı'] },
};

export type Row = { id: string; name: string; /** With it done, and with it not. */ yes: string; no: string; grade: Grade; /** What it is of, where a number of ours is behind it. */ from: string };
export type What = { /** Why there is nothing to see. */ note?: string; id: string; ask: string; does: string; not: string; rows: Row[]; facts: Fact[]; nobody: string[] };
/** Only what they decide themselves, and only what it is known what kind of thing it is. */
export const asked = (list: Hinge[]) => list.filter((h) => h.by === 'ben' && !h.whose && h.sort && h.does !== undefined && KNOWN[h.sort]);

/** What such a choice is itself is not something that comes of it. */
const SELF: Partial<Record<Sort, string>> = { okulabaslama: 'okul', isegirme: 'buldu', isdegisme: 'degisti', tasinma: 'sehir' };
const EVEN = 0.12, TELLS = 0.02, OURS = 'aynı kişilerin kendi yılları, 8.984 kişi';
/** Where they would stand: what is less than an eighth of a step is as ever. */
export const level = (x: number, up: string, down: string) => (x > 0.3 ? 'belirgin ' + up : x > 0.12 ? 'biraz ' + up : x >= -0.12 ? 'her zamanki gibi' : x >= -0.3 ? 'biraz ' + down : 'belirgin ' + down);
/** `n` worlds, each lived twice. The half year after it is what is looked at, or what is left of the year. */
export function whatIf(plan: Plan, now: number, h: Hinge, seed = 1, n = 1200): What | null {
  const known = h.sort && KNOWN[h.sort]; if (!known || h.does === undefined) return null; const L = new Lives(plan, now, 1, seed), at = L.ends.find((e) => e.x.id === h.id); if (!at) return null;
  const from = Math.min(WEEKS - 4, Math.floor((at.day + at.wide / 2) / 7) + 1), to = Math.min(WEEKS, from + 26), sides = [h.does, h.does ? 0 : 1] as Which[], how: How = { mood: new Float64Array(WEEKS), money: new Float64Array(WEEKS), sleep: new Float64Array(WEEKS), free: new Float64Array(WEEKS) };
  const got = sides.map((side) => { const sum = { mood: 0, money: 0, sleep: 0, free: 0 }, count = new Map<string, number>(); for (let w = 0; w < n; w++) { const log: Hap[] = []; L.live(w, log, -1, -1, new Map([[h.id, side]]), how, { id: h.id, t: from, by: new Map() }); for (const k of ['mood', 'money', 'sleep', 'free'] as const) for (let t = from; t < to; t++) sum[k] += how[k][t] / (to - from) / n; const seen = new Set<string>(); for (const e of log) { const id = KINDS[e.k].id; if (e.t >= from && !seen.has(id)) { seen.add(id); count.set(id, (count.get(id) ?? 0) + 1 / n); } } } return { sum, count }; });
  const [a, b] = got, like = LIKE[h.sort!], base = like ? DOES[like].base : undefined, grade: Grade = base === 'olcum' ? 'biliniyor' : 'zayif', rows: Row[] = [], d = (k: 'mood' | 'money' | 'sleep') => a.sum[k] - b.sum[k];
  if (Math.abs(d('mood')) > EVEN) rows.push({ id: 'mood', name: 'Moral', yes: level(d('mood'), 'yüksek', 'düşük'), no: 'her zamanki gibi', grade, from: OURS }); if (Math.abs(d('money')) > EVEN) rows.push({ id: 'money', name: 'Para', yes: level(d('money'), 'rahat', 'sıkışık'), no: 'her zamanki gibi', grade, from: OURS });
  const free = Math.round(a.sum.free) - Math.round(b.sum.free); if (Math.abs(free) >= 2) rows.push({ id: 'free', name: 'Boş zaman', yes: `haftada ${Math.round(a.sum.free)} saat`, no: `haftada ${Math.round(b.sum.free)} saat`, grade: 'zayif', from: 'iki yolda iş ve okulun aldığı saatlerden' });
  // What happens more often on one side only because of how they live there: nobody without work is promoted.
  const more = KINDS.filter((k) => k.id !== SELF[h.sort!] && !k.hard && !k.ill && k.sort !== 'dis').map((k) => ({ k, yes: a.count.get(k.id) ?? 0, no: b.count.get(k.id) ?? 0 })).filter((x) => Math.abs(x.yes - x.no) >= TELLS && Math.max(x.yes, x.no) >= 0.05).sort((x, y) => Math.abs(y.yes - y.no) - Math.abs(x.yes - x.no)).slice(0, 3), of = (p: number) => (p < 0.01 ? '100’de 1’den az' : '100’de ' + Math.round(100 * p));
  for (const x of more) rows.push({ id: x.k.id, name: x.k.name, yes: of(x.yes), no: of(x.no), grade: 'zayif', from: 'öyle yaşayanlarda sıklığı' });
  const there = spot((h.does ? h.b : h.a).city ?? '')?.land, here = spot(plan.home)?.land; const facts = known.facts.filter((f) => (!f.near || (!!there && there === here)) && (h.sort !== 'cocuk' || (L.who.land === 'TR' && L.who.woman === 1)) && (!f.of || f.of.test([h.ask, h.a.name, h.b.name, h.a.then, h.b.then].join(' ')))); return { ...(h.sort === 'cocuk' ? { note: 'Karar bugün verilse de doğum bu yıla yetişmez, bu yüzden bu yıl için bir fark görünmüyor.' } : {}), id: h.id, ask: h.ask, does: (h.does ? h.b : h.a).name, not: (h.does ? h.a : h.b).name, rows, facts, nobody: known.nobody };
}
