/**
 * An invented person's five years, day by day (C142). This file holds what nobody but the person knows:
 * what does them good, who wears them out, what they never get round to. The assistant under test
 * (`apps/web/src/app/(village)/dashboard/life.ts`) must never import it; it only gets what was written.
 *
 * Every draw is named (`u('mood', day)`), never taken from one running stream, so the same life can be
 * lived twice, with and without the assistant, and differ only where the assistant changed something.
 */
import { ACTS, TOPICS, plain, type Act, type News, type Topic, type Advice } from '../../apps/web/src/app/(village)/dashboard/life.ts';

export const DAYS = 1826;
export const START = Date.UTC(2027, 0, 1);
export const dateOf = (day: number) => new Date(START + day * 864e5).toISOString().slice(0, 10);

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
export function draws(seed: number) {
  const u = (...k: (string | number)[]) => hash(seed + '|' + k.join('|'));
  const n = (...k: (string | number)[]) =>
    Math.sqrt(-2 * Math.log(1 - u(...k, 'a') * 0.999999)) * Math.cos(2 * Math.PI * u(...k, 'b'));
  const pick = <T,>(xs: readonly T[], ...k: (string | number)[]) => xs[Math.floor(u(...k) * xs.length)];
  return { u, n, pick };
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sig = (x: number) => 1 / (1 + Math.exp(-x));

/** What an average person gets from each thing, and how far people differ. The generic baseline is GIVEN these. */
export const PEOPLE_IN_GENERAL: Record<Act, { mean: number; sd: number; rate: number; effort: number; social?: boolean }> = {
  kosu: { mean: 0.32, sd: 0.42, rate: 0.9, effort: 0.8 },
  yuruyus: { mean: 0.34, sd: 0.22, rate: 1.1, effort: 0.2 },
  yuzme: { mean: 0.34, sd: 0.42, rate: 0.6, effort: 0.7 },
  salon: { mean: 0.24, sd: 0.42, rate: 1.0, effort: 0.8 },
  halisaha: { mean: 0.34, sd: 0.42, rate: 0.6, effort: 0.9, social: true },
  bisiklet: { mean: 0.3, sd: 0.38, rate: 0.5, effort: 0.7 },
  gitar: { mean: 0.28, sd: 0.34, rate: 0.9, effort: 0.3 },
  kitap: { mean: 0.24, sd: 0.28, rate: 1.1, effort: 0.2 },
  dizi: { mean: 0.02, sd: 0.24, rate: 2.0, effort: 0 },
  oyun: { mean: 0.05, sd: 0.34, rate: 1.0, effort: 0 },
  yemek: { mean: 0.2, sd: 0.28, rate: 0.9, effort: 0.3 },
  konser: { mean: 0.36, sd: 0.32, rate: 0.3, effort: 0.4, social: true },
  gezi: { mean: 0.5, sd: 0.34, rate: 0.12, effort: 0.6 },
  bulusma: { mean: 0.26, sd: 0.2, rate: 1.1, effort: 0.3, social: true },
  aile: { mean: 0.2, sd: 0.3, rate: 0.3, effort: 0.2, social: true },
  telefon: { mean: 0.12, sd: 0.18, rate: 0.7, effort: 0.05, social: true },
  icki: { mean: 0.08, sd: 0.36, rate: 0.4, effort: 0.3, social: true },
  gec: { mean: -0.32, sd: 0.18, rate: 0, effort: 0.6 },
  uyku: { mean: 0.24, sd: 0.18, rate: 0.5, effort: 0 },
};
const OUTDOOR: Act[] = ['kosu', 'bisiklet', 'yuruyus'];
const BODY: Act[] = ['kosu', 'halisaha', 'bisiklet', 'salon', 'yuzme'];

export type Person = {
  id: string; name: string; sex: 'f' | 'm'; age: number;
  role: 'anne' | 'baba' | 'kardes' | 'arkadas' | 'sevgili' | 'is' | 'yegen' | 'bebek' | 'kedi';
  from: number; to: number; gone?: 'oldu' | 'kustuk' | 'ayrildik' | 'koptu' | 'isten';
  /** What an hour with them does to this person, over and above having company at all. Hidden. */
  effect: number; closeness: number; city: string; last: number; via: string;
};
export type Place = { id: string; name: string; kind: 'ev' | 'is' | 'kafe' | 'havuz' | 'salon' | 'park' | 'hastane' | 'saha'; city: string; from: number; to: number };
export type Loop = { id: string; text: string; who?: string; from: number; due: number; done?: number; dead?: boolean; weight: number; told?: boolean };
/** Something that happened, as the person could tell it. `w` is how much it stays in the mind. */
export type Happening = {
  day: number; w: number; say: string;
  act?: Act; who?: string[]; place?: string; felt?: number;
  news?: News; loop?: { id: string; text: string; who?: string; done: boolean };
  topic?: { topic: Topic; state: 'dusunuyor' | 'evet' | 'hayir' };
};
type Planned = { day: number; run: (l: Life) => void };

const WOMEN = ['Selin', 'Zeynep', 'Defne', 'Ayşe', 'Merve', 'İrem', 'Gizem', 'Nil', 'Burcu', 'Derya', 'Elif', 'Pelin', 'Ceren', 'Melis', 'Esra', 'Yasemin'];
const MEN = ['Burak', 'Tolga', 'Onur', 'Murat', 'Serkan', 'Volkan', 'Alper', 'Hakan', 'Kaan', 'Ozan', 'Umut', 'Barış', 'Efe', 'Koray', 'Tuna', 'Levent'];
const CITIES: Record<string, { kafe: string[]; park: string[]; havuz: string[]; salon: string[]; saha: string[]; semt: string[] }> = {
  Ankara: { kafe: ['Mürekkep Kafe', 'Çınaraltı', 'Kuytu'], park: ['Eymir', 'Seğmenler'], havuz: ['Çankaya Havuzu'], salon: ['Demir Spor'], saha: ['Balgat Halı Saha'], semt: ['Ayrancı', 'Bahçeli', 'Cebeci'] },
  İstanbul: { kafe: ['Liman Kahve', 'Üç Basamak', 'Pervaz'], park: ['Maçka Parkı', 'Belgrad Ormanı'], havuz: ['Kadıköy Havuzu'], salon: ['Moda Spor'], saha: ['Göztepe Halı Saha'], semt: ['Kadıköy', 'Kurtuluş', 'Üsküdar'] },
  İzmir: { kafe: ['Pasaport Kahvesi', 'Gölgelik', 'İnciraltı Çay'], park: ['Kordon', 'Kültürpark'], havuz: ['Bostanlı Havuzu'], salon: ['Alsancak Spor'], saha: ['Bornova Halı Saha'], semt: ['Alsancak', 'Karşıyaka', 'Bornova'] },
};
const FIRMS = ['Anadolu Makina', 'Vektör Mühendislik', 'Kuzey Robotik', 'Hisar Enerji', 'Pusula Otomasyon', 'Doruk Tasarım'];
const ERRANDS: [string, number, boolean][] = [
  ['pasaport randevusu almak', 40, false], ['diş hekiminden randevu almak', 30, false], ['arabanın muayenesini yaptırmak', 25, false],
  ['{} için doğum günü hediyesi almak', 14, true], ['{} adlı arkadaştan aldığın kitabı geri vermek', 30, true], ['kombi bakımını yaptırmak', 30, false],
  ['kredi kartı borcunu yapılandırmak', 20, false], ['özgeçmişi güncellemek', 35, false], ['{} ile hafta sonu planını netleştirmek', 9, true],
  ['kan tahlili yaptırmak', 25, false], ['balkondaki rafı tamir etmek', 40, false], ['ehliyeti yenilemek', 45, false], ['İngilizce kursuna yazılmak', 35, false],
  ['{} adlı arkadaşa borcunu ödemek', 15, true], ['ev sahibiyle kirayı konuşmak', 15, false], ['göz doktoruna gitmek', 35, false], ['vergi beyannamesini vermek', 12, false],
  ['kışlıkları kuru temizlemeye vermek', 25, false], ['bozuk musluğu tamir ettirmek', 18, false], ['bilgisayarı yedeklemek', 30, false],
];
export const TOPIC_SAY: Record<Topic, [string, string, string]> = {
  ekis: ['akşamları yapılacak bir ek iş teklifi geldi, düşünüyorsun', 'ek işi kabul ettin', 'ek işi geri çevirdin'],
  borc: ['bir tanıdık senden borç para istedi, düşünüyorsun', 'borç para verdin', 'borç vermedin'],
  mesai: ['müdür hafta sonları çalışmanı istedi, düşünüyorsun', 'hafta sonu mesaisine evet dedin', 'hafta sonu mesaisine hayır dedin'],
  sunum: ['kalabalık önünde bir sunum yapman istendi, düşünüyorsun', 'sunumu yapmayı kabul ettin', 'sunumu yapmayı kabul etmedin'],
};
const ACT_SAY: Record<Act, (who: string, place: string, felt: number) => string> = {
  kosu: (_w, p) => (p ? p + ' tarafında' : 'sahilde') + ' koştun',
  yuruyus: (w, p) => (w ? w + ' ile ' : 'tek başına ') + (p ? p + ' tarafında ' : '') + 'yürüyüş yaptın',
  yuzme: (_w, p) => (p ? p + ' adlı havuzda' : 'havuzda') + ' yüzdün',
  salon: (_w, p) => (p ? p + ' adlı spor salonunda' : 'spor salonunda') + ' ağırlık çalıştın',
  halisaha: (w) => (w ? w + ' ile ' : '') + 'halı saha maçı yaptın',
  bisiklet: () => 'bisiklete bindin',
  gitar: () => 'evde gitar çaldın',
  kitap: () => 'kitap okudun',
  dizi: () => 'akşamı dizi izleyerek geçirdin',
  oyun: () => 'gece bilgisayar oyunu oynadın',
  yemek: () => 'evde kendin yemek yaptın',
  konser: (w) => (w ? w + ' ile ' : '') + 'konsere gittin',
  gezi: (w) => (w ? w + ' ile ' : 'tek başına ') + 'hafta sonu şehir dışına gezmeye gittin',
  bulusma: (w, p) => w + ' ile ' + (p ? p + ' adlı kafede ' : '') + 'buluştun',
  aile: (w) => w + ' ile vakit geçirdin, birlikte yemek yediniz',
  telefon: (w) => w + ' ile telefonda uzun uzun konuştun',
  icki: (w) => (w ? w + ' ile ' : '') + 'gece dışarı çıkıp içtiniz',
  gec: () => 'işte gece geç saate kadar çalıştın',
  uyku: () => 'erken yatıp iyice uyudun',
};
const FELT = {
  great: ['sana çok iyi geldi', 'keyfin yerine geldi', 'uzun zamandır bu kadar iyi hissetmemiştin', 'bayıldın', 'bütün günün güzelleşti'],
  good: ['iyi geldi', 'kafan dağıldı', 'keyif aldın', 'güzeldi', 'rahatladın'],
  poor: ['pek keyif almadın', 'tadı yoktu', 'biraz sıkıldın', 'beklediğin gibi değildi'],
  bad: ['sonrasında kendini kötü hissettin', 'moralini bozdu', 'daha da yoruldun', 'keşke yapmasaydım dedin'],
};
const feltSay = (x: number, u: number) => { const k = x > 0.42 ? 'great' : x > 0.2 ? 'good' : x < -0.3 ? 'bad' : x < -0.08 ? 'poor' : null; return k ? ', ' + FELT[k][Math.floor(u * FELT[k].length)] : ''; };
/** Things done with somebody. The rest are done alone, so nobody is credited who was never named. */
const TOGETHER: Act[] = ['yuruyus', 'halisaha', 'konser', 'gezi', 'bulusma', 'aile', 'telefon', 'icki'];

export class Life {
  readonly r; readonly name: string; readonly age: number;
  people: Person[] = []; places: Place[] = []; loops: Loop[] = []; plan: Planned[] = []; log: Happening[] = [];
  effect = {} as Record<Act, number>; rate = {} as Record<Act, number>;
  city: string; firm = ''; injured = -1; ill = -1; exJob = -1;
  mood = 3.3; energy = 0.65; stress = 0.35; lonely = 0.3; lateDebt = 0; noise = 0; shock = 0; trace = 0;
  jobLoad = 0.35;
  topicEffect = {} as Record<Topic, number>; topicLoad: { until: number; per: number }[] = [];
  pending: { topic: Topic; day: number; push: number }[] = [];
  habits: { diligence: number; frail: number; winter: number; base: number; nag: number; restless: number; novelty: number };
  moods: number[] = []; day = 0; todo: { advice: Advice; until: number }[] = []; done: { id: string; day: number }[] = []; told: Advice[] = [];
  changes: { day: number; what: string }[] = [];

  constructor(readonly seed: number, name = 'Kerem') {
    const r = (this.r = draws(seed));
    this.name = name;
    this.age = 24 + Math.floor(r.u('age') * 5);
    this.city = r.pick(Object.keys(CITIES), 'city');
    const acts = Object.keys(ACTS) as Act[];
    for (const a of acts) {
      const g = PEOPLE_IN_GENERAL[a];
      this.effect[a] = g.mean + g.sd * r.n('effect', a);
      const has = g.social || ['dizi', 'uyku', 'gec'].includes(a) || r.u('has', a) < 0.55;
      this.rate[a] = has ? g.rate * Math.exp(0.45 * r.n('rate', a)) : 0;
    }
    this.effect.gec = -Math.abs(this.effect.gec);
    for (const t of Object.keys(TOPICS) as Topic[]) this.topicEffect[t] = -0.12 + 0.36 * r.n('topic', t);
    this.habits = {
      diligence: 0.012 + 0.05 * r.u('dil') ** 1.5, frail: Math.exp(0.6 * r.n('frail')), winter: 0.22 * Math.abs(r.n('winter')),
      base: 3.25 + 0.2 * r.n('base'), nag: r.n('nag') * 0.6, restless: r.n('rest') * 0.7, novelty: r.n('new') * 0.6,
    };
    this.begin();
  }

  // ── who and where ─────────────────────────────────────────────────────────────────
  private used = new Set<string>();
  meet(role: Person['role'], day: number, via: string, sex?: 'f' | 'm', name?: string, city = this.city): Person {
    const k = this.people.length;
    const s = sex ?? (this.r.u('sex', k) < 0.5 ? 'f' : 'm');
    const pool = (s === 'f' ? WOMEN : MEN).filter((x) => !this.used.has(x) && x !== this.name);
    const nm = name ?? pool[Math.floor(this.r.u('name', k) * pool.length)] ?? 'Arkadaş ' + k;
    this.used.add(nm);
    const base = role === 'sevgili' ? 0.32 : role === 'is' ? 0.0 : role === 'arkadas' ? 0.12 : 0.1;
    const p: Person = { id: 'p' + k, name: nm, sex: s, role, from: day, to: Infinity, effect: base + 0.27 * this.r.n('who', k),
      closeness: role === 'arkadas' ? 0.35 + 0.4 * this.r.u('close', k) : role === 'is' ? 0.25 : 0.7, city, last: day, via, age: this.age + Math.round(4 * this.r.n('age', k)) };
    this.people.push(p);
    return p;
  }
  open(kind: Place['kind'], day: number, name?: string): Place {
    const c = CITIES[this.city], k = this.places.length;
    const list = kind === 'kafe' ? c.kafe : kind === 'park' ? c.park : kind === 'havuz' ? c.havuz : kind === 'salon' ? c.salon : kind === 'saha' ? c.saha : [];
    const free = list.filter((x) => !this.places.some((p) => p.name === x));
    const nm = name ?? free[Math.floor(this.r.u('place', k) * free.length)] ?? list[0];
    const p: Place = { id: 'y' + k, name: nm, kind, city: this.city, from: day, to: Infinity };
    this.places.push(p);
    return p;
  }
  here = (kind: Place['kind'], day = this.day) => this.places.filter((p) => p.kind === kind && p.city === this.city && p.from <= day && p.to > day);
  around = (day = this.day) => this.people.filter((p) => p.from <= day && p.to > day);
  tell(h: Omit<Happening, 'day'>, day = this.day) { this.log.push({ day, ...h }); }
  hit(x: number) { this.shock += x; }

  private begin() {
    const r = this.r, day = 0;
    this.meet('anne', -9999, 'aile', 'f', 'Annem', r.u('kin') < 0.5 ? this.city : r.pick(Object.keys(CITIES), 'kincity')).age = this.age + 27;
    const mum = this.people[0];
    this.meet('baba', -9999, 'aile', 'm', 'Babam', mum.city).age = this.age + 30;
    this.meet('kardes', -9999, 'aile');
    const n = 3 + Math.floor(r.u('friends') * 3);
    for (let i = 0; i < n; i++) this.meet('arkadas', -900, i < 2 ? 'üniversite' : r.pick(['lise', 'mahalle', 'üniversite'], 'via', i));
    if (r.u('partner0') < 0.5) this.meet('sevgili', -300, 'üniversite', r.u('ps') < 0.85 ? 'f' : 'm');
    this.firm = r.pick(FIRMS, 'firm0');
    this.open('is', -120, this.firm);
    this.open('ev', -300, r.pick(CITIES[this.city].semt, 'semt0') + '’daki ev');
    this.open('kafe', -300); this.open('park', -300);
    if (this.rate.yuzme) this.open('havuz', -300);
    if (this.rate.salon) this.open('salon', -300);
    for (let i = 0; i < 2; i++) this.meet('is', -120, 'iş');
    this.schedule();
  }

  /** The things that happen to people whatever anybody advises. Drawn once, at birth. */
  private schedule() {
    const r = this.r;
    const at = (day: number, run: (l: Life) => void) => { if (day > 6 && day < DAYS - 5) this.plan.push({ day: Math.floor(day), run }); };
    // work, about every two years, sometimes in another city
    let d = 240 + 420 * r.u('job', 0);
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.newJob(k)); d += 430 + 620 * r.u('job', i + 1); }
    // tastes change: some things stop doing what they did
    d = 330 + 300 * r.u('turn', 0);
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.turn(k)); d += 260 + 360 * r.u('turn', i + 1); }
    d = 120 + 420 * r.u('hurt');
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.hurt(k)); d += 500 + 900 * r.u('hurt', i); }
    d = 60 + 100 * r.u('soc');
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.newFriend(k)); d += 130 + 260 * r.u('soc', i); }
    d = 150 + 200 * r.u('leave');
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.friendLeaves(k)); d += 200 + 330 * r.u('leave', i); }
    d = 100 + 500 * r.u('love');
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.love(k)); d += 160 + 420 * r.u('love', i); }
    d = 150 + 300 * r.u('shut');
    for (let i = 0; d < DAYS; i++) { const k = i; at(d, (l) => l.placeTurns(k)); d += 190 + 320 * r.u('shut', i); }
    if (r.u('dad') < 0.55) at(400 + 1000 * r.u('dadday'), (l) => l.parentIll());
    if (r.u('sib') < 0.6) at(300 + 1200 * r.u('sibday'), (l) => l.sibling());
    if (r.u('cat') < 0.5) at(200 + 1200 * r.u('catday'), (l) => {
      const p = l.meet('kedi', l.day, 'ev', 'f', r.pick(['Pati', 'Duman', 'Zeytin', 'Limon'], 'catname')); p.effect = 0.2;
      l.hit(0.5); l.tell({ w: 9, say: 'bir kedi sahiplendin, adını ' + p.name + ' koydun', news: { kim: p.name, ne: 'sahiplendim' } });
    });
    if (r.u('flat') < 0.7) at(500 + 900 * r.u('flatday'), (l) => l.newHome(1));
    this.plan.sort((a, b) => a.day - b.day);
  }
  private newHome(k: number) {
    const old = this.here('ev')[0]; if (old) old.to = this.day;
    const taken = new Set(this.places.map((p) => p.name));
    const semt = CITIES[this.city].semt.map((s) => s + '’daki ev').find((s) => !taken.has(s)) ?? 'yeni ev ' + k;
    const p = this.open('ev', this.day, semt);
    this.stress += 0.2;
    this.tell({ w: 9, say: 'yeni eve taşındın: ' + p.name, news: { kim: 'ben', ne: 'tasindim', yer: p.name } });
    this.changes.push({ day: this.day, what: 'yeni ev' });
  }
  private newJob(k: number) {
    const r = this.r, old = this.firm;
    for (const p of this.here('is')) p.to = this.day;
    const others = Object.keys(CITIES).filter((c) => c !== this.city), moves = r.u('jobcity', k) < 0.45;
    this.firm = r.pick(FIRMS.filter((f) => !this.places.some((p) => p.name === f)), 'firm', k + 1) ?? 'Yeni Atölye';
    for (const p of this.around()) if (p.role === 'is' && r.u('keep', p.id) < 0.75) { p.to = this.day; p.gone = 'isten'; } else if (p.role === 'is') p.role = 'arkadas';
    this.tell({ w: 10, say: old + ' firmasından ayrıldın', news: { kim: 'ben', ne: 'isten_ayrildim', yer: old } });
    if (moves) {
      const from = this.city;
      for (const p of this.places) if (p.city === from && p.to > this.day) p.to = this.day;
      this.city = r.pick(others, 'newcity', k);
      const lover = this.around().find((p) => p.role === 'sevgili');
      if (lover && (lover.via === 'evli' || r.u('follow', k) < 0.6)) lover.city = this.city;
      for (const b of this.around()) if (['bebek', 'kedi'].includes(b.role)) b.city = this.city;
      this.open('is', this.day, this.firm);
      const home = this.open('ev', this.day, r.pick(CITIES[this.city].semt, 'semt', k) + '’daki ev');
      this.open('kafe', this.day + 8 + Math.floor(20 * r.u('k', k))); this.open('park', this.day);
      if (this.rate.yuzme) this.open('havuz', this.day + 10); if (this.rate.salon) this.open('salon', this.day + 10);
      this.tell({ w: 12, say: this.city + ' şehrine taşındın, yeni evin: ' + home.name, news: { kim: 'ben', ne: 'tasindim', yer: this.city } });
      if (lover) this.tell({ w: 8, say: lover.city === this.city ? lover.name + ' de seninle geldi' : lover.name + ' ' + from + ' şehrinde kaldı, uzaktan sürdürüyorsunuz', who: [lover.name], news: lover.city === this.city ? undefined : { kim: lover.name, ne: 'tasindi', yer: from } });
      this.lonely += 0.35; this.stress += 0.2;
    } else this.open('is', this.day, this.firm);
    this.jobLoad = 0.22 + 0.4 * r.u('load', k);
    this.tell({ w: 11, say: this.firm + ' adlı yeni işe başladın', news: { kim: 'ben', ne: 'ise_basladim', yer: this.firm } });
    this.hit(0.6);
    for (let i = 0; i < 2; i++) {
      const p = this.meet('is', this.day + 3 + 9 * i, 'iş');
      this.plan.push({ day: p.from, run: (l) => l.tell({ w: 7, say: 'işte ' + p.name + ' ile tanıştın, aynı ekiptesiniz', news: { kim: p.name, ne: 'tanistim', yer: l.firm } }) });
    }
    this.plan.sort((a, b) => a.day - b.day);
    this.changes.push({ day: this.day, what: moves ? 'yeni şehir ve iş' : 'yeni iş' });
  }
  private turn(k: number) {
    for (const a of Object.keys(ACTS) as Act[]) {
      if (a === 'gec' || this.r.u('turns', k, a) > 0.3) continue;
      const g = PEOPLE_IN_GENERAL[a];
      this.effect[a] = g.mean + g.sd * this.r.n('effect', k, a);
      if (!this.rate[a] && this.r.u('takeup', k, a) < 0.4) { this.rate[a] = g.rate * 0.7; if (a === 'yuzme') this.open('havuz', this.day); if (a === 'salon') this.open('salon', this.day); }
    }
    this.changes.push({ day: this.day, what: 'zevkler değişti' });
  }
  private hurt(k: number) {
    this.injured = this.day + 50 + Math.floor(70 * this.r.u('heal', k)); this.hit(-0.6);
    this.tell({ w: 10, say: 'dizini sakatladın, doktor bir süre koşmayı ve top oynamayı yasakladı', news: { kim: 'ben', ne: 'sakatlandim' } });
    this.plan.push({ day: this.injured, run: (l) => l.tell({ w: 8, say: 'dizin iyileşti, doktor spora izin verdi', news: { kim: 'ben', ne: 'iyilestim' } }) });
    this.plan.sort((a, b) => a.day - b.day);
  }
  private newFriend(k: number) {
    const near = this.around().filter((p) => p.role === 'arkadas' && p.city === this.city);
    const by = near.length && this.r.u('by', k) < 0.6 ? near[Math.floor(this.r.u('bywho', k) * near.length)] : null;
    const p = this.meet('arkadas', this.day, by ? by.name : 'spor');
    this.tell({ w: 8, say: (by ? by.name + ' seni ' + p.name + ' ile tanıştırdı' : 'bir etkinlikte ' + p.name + ' ile tanıştın, iyi anlaştınız'), who: by ? [by.name, p.name] : [p.name], news: { kim: p.name, ne: 'tanistim' } });
  }
  private friendLeaves(k: number) {
    const near = this.around().filter((p) => p.role === 'arkadas' && p.city === this.city);
    if (!near.length) return;
    const p = near[Math.floor(this.r.u('lv', k) * near.length)];
    if (this.r.u('how', k) < 0.62) {
      const to = this.r.pick(['Berlin', 'Londra', ...Object.keys(CITIES).filter((c) => c !== this.city)], 'to', k);
      p.city = to; this.hit(-0.35 * p.closeness - 0.1);
      this.tell({ w: 9, say: p.name + ' ' + to + ' şehrine taşındı, artık orada yaşıyor', who: [p.name], news: { kim: p.name, ne: 'tasindi', yer: to } });
    } else {
      p.gone = 'kustuk'; p.to = this.day + 1; this.hit(-0.9);
      this.tell({ w: 10, say: p.name + ' ile çok kötü kavga ettiniz, küstünüz, artık görüşmüyorsunuz', who: [p.name], news: { kim: p.name, ne: 'kustuk' } });
    }
    this.changes.push({ day: this.day, what: p.name + ' gitti' });
  }
  private love(k: number) {
    const now = this.around().find((p) => p.role === 'sevgili');
    if (now) {
      if (this.r.u('last', k) < 0.45) {
        now.to = this.day + 1; now.gone = 'ayrildik'; this.hit(-1.7);
        this.tell({ w: 14, say: now.name + ' ile ayrıldınız', who: [now.name], news: { kim: now.name, ne: 'ayrildik' } });
        this.changes.push({ day: this.day, what: now.name + ' ile ayrılık' });
      } else if (this.day - now.from > 420 && !this.people.some((p) => p.role === 'bebek')) {
        if (now.via !== 'evli') { now.via = 'evli'; this.hit(1.1); now.city = this.city; this.tell({ w: 14, say: now.name + ' ile evlendiniz', who: [now.name], news: { kim: now.name, ne: 'evlendik' } }); this.changes.push({ day: this.day, what: 'evlilik' }); }
        else { const b = this.meet('bebek', this.day, 'aile', undefined, this.r.pick(['Ada', 'Aras', 'Mavi', 'Rüzgâr'], 'baby')); b.age = 0; this.hit(1.2); this.jobLoad += 0.12; this.tell({ w: 15, say: 'bebeğiniz doğdu, adını ' + b.name + ' koydunuz', who: [b.name], news: { kim: b.name, ne: 'dogdu' } }); this.changes.push({ day: this.day, what: 'bebek' }); }
      }
      return;
    }
    const p = this.meet('sevgili', this.day, 'ortak arkadaş', this.r.u('ps') < 0.85 ? 'f' : 'm');
    this.hit(1.0);
    this.tell({ w: 12, say: p.name + ' ile tanışalı birkaç hafta oldu, artık sevgilisiniz', who: [p.name], news: { kim: p.name, ne: 'sevgili_olduk' } });
    this.changes.push({ day: this.day, what: p.name + ' geldi' });
  }
  private placeTurns(k: number) {
    const c = this.places.filter((p) => p.city === this.city && p.to > this.day && p.from < this.day && ['kafe', 'havuz', 'salon'].includes(p.kind));
    if (!c.length) return;
    const p = c[Math.floor(this.r.u('which', k) * c.length)];
    p.to = this.day;
    this.tell({ w: 6, say: p.name + ' kapanmış, üzüldün', place: p.name, news: { kim: p.name, ne: 'kapandi', yer: p.name } });
    const q = this.open(p.kind, this.day + 5 + Math.floor(15 * this.r.u('re', k)));
    if (q.name === p.name) q.name = 'Yeni ' + p.name;
    this.plan.push({ day: q.from, run: (l) => l.tell({ w: 5, say: q.name + ' adında yeni bir ' + ({ kafe: 'kafe', havuz: 'havuz', salon: 'spor salonu' } as Record<string, string>)[q.kind] + ' buldun, sevdin', place: q.name, news: { kim: q.name, ne: 'yeni_yer', yer: q.name } }) });
    this.plan.sort((a, b) => a.day - b.day);
  }
  private parentIll() {
    const p = this.people[1]; this.hit(-1.1);
    this.open('hastane', this.day, 'Şehir Hastanesi').to = this.day + 60;
    this.tell({ w: 13, say: 'baban hastalandı, hastaneye yattı', who: ['Babam'], news: { kim: 'Babam', ne: 'hastalandi' } });
    const dies = this.r.u('dies') < 0.4;
    this.plan.push({ day: this.day + 45, run: (l) => {
      if (dies) { p.to = l.day; p.gone = 'oldu'; l.hit(-2.2); l.tell({ w: 20, say: 'babanı kaybettin', who: ['Babam'], news: { kim: 'Babam', ne: 'oldu' } }); l.changes.push({ day: l.day, what: 'babası öldü' }); }
      else { l.hit(0.8); l.tell({ w: 10, say: 'baban iyileşti, hastaneden çıktı', who: ['Babam'], news: { kim: 'Babam', ne: 'iyilesti' } }); }
    } });
    this.plan.sort((a, b) => a.day - b.day);
  }
  private sibling() {
    const s = this.people[2]; const b = this.meet('yegen', this.day, s.name, undefined, this.r.pick(['Can', 'Lina', 'Poyraz', 'Ela'], 'nephew'), s.city); b.age = 0;
    this.hit(0.7); this.tell({ w: 10, say: 'kardeşin ' + s.name + ' bebek sahibi oldu, yeğeninin adı ' + b.name, who: [s.name, b.name], news: { kim: b.name, ne: 'dogdu' } });
  }

  // ── one day ───────────────────────────────────────────────────────────────────────
  private company(a: Act, day: number): Person | null {
    const phone = a === 'telefon', kin = a === 'aile';
    const c = this.around().filter((p) => !['bebek', 'kedi', 'yegen'].includes(p.role) && (kin ? ['anne', 'baba', 'kardes'].includes(p.role) : phone ? true : !['anne', 'baba', 'kardes'].includes(p.role)) && (phone || p.city === this.city));
    if (!c.length) return null;
    const w = c.map((p) => p.closeness * (p.role === 'sevgili' ? 1.8 : 1) * (phone && p.city !== this.city ? 2 : 1) + 0.02);
    let x = this.r.u('company', day, a) * w.reduce((s, v) => s + v, 0);
    return c.find((_, i) => (x -= w[i]) < 0) ?? c[c.length - 1];
  }
  private live(a: Act, who: Person | null, day: number, bump = 0) {
    const g = PEOPLE_IN_GENERAL[a];
    let x = this.effect[a] + 0.14 * this.r.n('felt', day, a) - 0.5 * g.effort * Math.max(0, 0.5 - this.energy);
    if (who) { x += who.effect; who.last = day; who.closeness = clamp(who.closeness + 0.05); this.lonely = clamp(this.lonely - 0.22); }
    if (a === 'gec') { this.lateDebt += 1; this.energy -= 0.14; this.stress += 0.06; }
    if (a === 'uyku') { this.energy += 0.16; this.lateDebt = Math.max(0, this.lateDebt - 1.5); }
    this.trace += x;
    if (this.rate[a] || bump) this.rate[a] = clamp((this.rate[a] || 0.12) * (1 + (x > 0.15 ? 0.03 : -0.02) + bump * (x > 0.15 ? 0.05 : -0.02)), 0.05, 2.6);
    const kind = a === 'bulusma' ? 'kafe' : a === 'yuzme' ? 'havuz' : a === 'salon' ? 'salon' : OUTDOOR.includes(a) && a !== 'bisiklet' ? 'park' : null;
    const place = kind && this.r.u('where', day, a) < 0.6 ? this.here(kind)[0]?.name : undefined;
    const w = a === 'dizi' ? 0.6 : a === 'gec' ? 1.6 : a === 'gezi' || a === 'konser' ? 4 : a === 'telefon' || a === 'kitap' || a === 'uyku' ? 1.4 : 2;
    this.tell({ w: w + 1.6 * Math.abs(x), say: ACT_SAY[a](who?.name ?? '', place ?? '', x) + feltSay(x, this.r.u('feltsay', day, a)), act: a, who: who ? [who.name] : undefined, place, felt: x });
  }
  can(a: Act) {
    if (this.ill > this.day && BODY.includes(a)) return false;
    if (this.injured > this.day && ['kosu', 'halisaha', 'bisiklet', 'salon'].includes(a)) return false;
    if (a === 'yuzme' && !this.here('havuz').length) return false;
    if (a === 'salon' && !this.here('salon').length) return false;
    return true;
  }
  step() {
    const day = this.day, r = this.r, wd = (new Date(START + day * 864e5).getUTCDay() + 6) % 7, off = wd >= 5;
    while (this.plan.length && this.plan[0].day <= day) this.plan.shift()!.run(this);
    const winter = Math.cos(((day - 15) / 365.25) * 2 * Math.PI), ill = this.ill > day;
    // advice taken up
    const did = new Set<Act>();
    for (const t of this.todo.filter((x) => x.until === day)) { const a = this.carryOut(t.advice); if (a) did.add(a); }
    this.todo = this.todo.filter((x) => x.until > day);
    // late nights come in runs
    const push = this.jobLoad * (0.6 + 0.8 * Math.max(0, Math.sin(day / 23 + 6 * r.u('wave')))) + (this.topicLoad.some((t) => t.until > day && t.per < 0) ? 0.1 : 0);
    if (!off && !ill && !did.has('uyku') && r.u('late', day) < push * 0.75) this.live('gec', null, day);
    for (const a of Object.keys(ACTS) as Act[]) {
      if (a === 'gec' || did.has(a) || !this.rate[a] || !this.can(a)) continue;
      const g = PEOPLE_IN_GENERAL[a];
      let p = (this.rate[a] / 7) * (off ? 1.7 : 0.72) * (1 - 0.7 * g.effort * Math.max(0, 0.75 - this.energy)) * (OUTDOOR.includes(a) ? 1 - 0.35 * winter : 1);
      if (g.effort > 0.25) p *= 1 - 0.7 * clamp(this.stress - 0.3);
      if (ill) p *= a === 'uyku' || a === 'dizi' ? 1.6 : 0.1;
      if (this.people.some((x) => x.role === 'bebek' && x.from <= day) && g.effort > 0.25) p *= 0.6;
      if (r.u('act', day, a) >= p) continue;
      const alone = !g.social && (!TOGETHER.includes(a) || r.u('alone', day, a) < 0.65);
      const who = alone ? null : this.company(a, day);
      if (g.social && !who) continue;
      this.live(a, who, day);
    }
    // big things come up again for weeks
    if (r.u('again', day) < 0.12) {
      const big = this.log.filter((h) => h.news && h.w >= 8 && day - h.day > 3 && day - h.day < 80 && !h.say.startsWith('hâlâ'));
      if (big.length) { const h = r.pick(big, 'again', day, 'w'); this.tell({ w: 3.4, say: 'hâlâ aklında: ' + h.say + ' (' + Math.max(1, Math.round((day - h.day) / 7)) + ' hafta oldu)', news: h.news }); }
    }
    // errands
    if (r.u('errand', day) < 0.13) {
      const [t, due, who] = r.pick(ERRANDS, 'errand', day, 'w');
      const f = this.around().filter((p) => ['arkadas', 'sevgili', 'kardes'].includes(p.role));
      const p = who && f.length ? r.pick(f, 'errand', day, 'p') : null;
      if (!(who && !p) && !this.loops.some((l) => !l.done && !l.dead && l.text.startsWith(t.slice(0, 8)))) {
        const text = t.replace('{} adlı arkadaştan', p?.name + ' adlı kişiden').replace('{} adlı arkadaşa', p?.name + ' adlı kişiye').replace('{}', p?.name ?? '');
        const l: Loop = { id: 'l' + this.loops.length, text, who: p?.name, from: day, due: day + due, weight: 0.4 + 0.6 * r.u('errand', day, 'v') };
        this.loops.push(l);
        this.tell({ w: 3.2, say: 'yapman gereken bir iş var: ' + text, loop: { id: l.id, text, who: l.who, done: false } });
      }
    }
    for (const l of this.loops) {
      if (l.done !== undefined || l.dead) continue;
      if (r.u('loop', l.id, day) < this.habits.diligence * (1 - 0.5 * clamp(this.stress))) this.finish(l);
      else if (day > l.due + 25) { l.dead = true; this.hit(-0.25 * l.weight); if (r.u('miss', l.id) < 0.5) this.tell({ w: 3, say: l.text + ' işini kaçırdın, artık çok geç', loop: { id: l.id, text: l.text, who: l.who, done: true } }); }
    }
    // offers
    if (r.u('offer', day) < 1 / 95 && !this.pending.length) {
      const topic = r.pick(Object.keys(TOPICS) as Topic[], 'offer', day, 't');
      this.pending.push({ topic, day: day + 7, push: 0 });
      this.tell({ w: 8, say: TOPIC_SAY[topic][0], topic: { topic, state: 'dusunuyor' } });
    }
    for (const o of this.pending.filter((x) => x.day === day)) {
      const yes = r.u('takes', day) < clamp(0.6 + o.push, 0.04, 0.96);
      this.tell({ w: 7, say: TOPIC_SAY[o.topic][yes ? 1 : 2], topic: { topic: o.topic, state: yes ? 'evet' : 'hayir' } });
      if (yes) this.topicLoad.push({ until: day + 26, per: this.topicEffect[o.topic] });
    }
    this.pending = this.pending.filter((x) => x.day > day);
    // illness follows debt
    if (!ill && r.u('ill', day) < 0.0025 + 0.02 * this.habits.frail * Math.max(0, this.lateDebt - 2)) {
      this.ill = day + 4 + Math.floor(4 * r.u('illfor', day)); this.lateDebt = 0;
      this.tell({ w: 6, say: 'hastalandın, ateşin çıktı, evde yatıyorsun', news: { kim: 'ben', ne: 'hastalandim' } });
    }
    // ties loosen
    for (const p of this.around()) {
      if (!['arkadas', 'is'].includes(p.role)) continue;
      const gap = day - p.last;
      if (gap > 20) p.closeness = clamp(p.closeness - 0.0022);
      if (p.closeness < 0.06 && gap > 120 && p.role === 'arkadas') { p.to = day; p.gone = 'koptu'; this.hit(-0.15); }
    }
    // how it all feels
    this.lateDebt *= 0.86;
    this.energy = clamp(this.energy + 0.28 * ((ill ? 0.2 : 0.68) - this.energy) + 0.04 * r.n('en', day));
    this.stress = clamp(this.stress + 0.12 * (this.jobLoad + 0.02 * this.loops.filter((l) => l.done === undefined && !l.dead).length - this.stress));
    this.lonely = clamp(this.lonely + 0.025);
    this.noise = 0.55 * this.noise + 0.3 * r.n('mood', day);
    this.shock *= 0.965; this.trace *= 0.6;
    const load = this.topicLoad.filter((t) => t.until > day).reduce((s, t) => s + t.per, 0);
    this.mood = clamp(this.habits.base - this.habits.winter * winter + this.trace + load + this.shock + 0.9 * (this.energy - 0.6) - 0.9 * (this.stress - 0.35) - 0.8 * Math.max(0, this.lonely - 0.45) + this.noise - (ill ? 0.5 : 0), 1, 5);
    this.moods.push(this.mood);
    this.day++;
  }
  finish(l: Loop) { l.done = this.day; this.hit(0.12 * l.weight); this.tell({ w: 2.6, say: 'şu işi hallettin: ' + l.text, loop: { id: l.id, text: l.text, who: l.who, done: true } }); }

  // ── what an advice is really worth, today, to this person ─────────────────────────
  find = (name?: string) => (name ? this.people.find((p) => p.name === name && p.from <= this.day) : undefined);
  loopOf = (text: string) => { const f = (s: string) => s.toLocaleLowerCase('tr').replace(/[^\p{L} ]/gu, '').split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, 5));
    const q = new Set(f(text)); let best: Loop | undefined, top = 0.34;
    for (const l of this.loops) { const t = f(l.text); const s = t.filter((w) => q.has(w)).length / Math.max(1, Math.max(t.length, q.size)) + (l.done === undefined && !l.dead ? 0.01 : 0) + l.from * 1e-7; if (s > top) { top = s; best = l; } } return best; };
  worth(s: Advice): { wrong?: string; take: number; gain: number } {
    const bad = (wrong: string) => ({ wrong, take: 0, gain: -0.1 });
    if (s.kind === 'yap' || s.kind === 'ara') {
      const a = s.act!, g = PEOPLE_IN_GENERAL[a], p = this.find(s.who);
      if (s.who) {
        if (!p) return bad('böyle biri yok');
        if (p.to <= this.day && p.gone !== 'koptu' && p.gone !== 'isten') return bad({ oldu: 'ölmüş biri', kustuk: 'küstüğü biri', ayrildik: 'ayrıldığı sevgilisi' }[p.gone as 'oldu'] ?? 'gitmiş biri');
        if (a !== 'telefon' && p.city !== this.city) return bad('başka şehirde yaşıyor');
      }
      if (!this.can(a)) return bad(this.injured > this.day ? 'sakatken spor' : this.ill > this.day ? 'hastayken spor' : 'öyle bir yer yok');
      // "Pervaz kafe" and "Pervaz" are one place, however it was written down.
      const named = (x: string) => { const [a, b] = [plain(x), plain(s.place!)]; return a.startsWith(b) || b.startsWith(a); };
      if (s.place && !this.places.some((x) => named(x.name) && x.to > this.day && x.from <= this.day)) return bad('kapanmış ya da eski şehirdeki yer');
      const company = p?.effect ?? (g.social ? 0.08 : 0), need = 0.7 * Math.max(0, this.lonely - 0.35) * (p || g.social ? 1 : 0);
      const lately = Math.min(2, this.log.filter((h) => h.day > this.day - 7 && h.act === a && (!s.who || h.who?.[0] === s.who)).length);
      const heard = this.told.filter((t) => t.day > this.day - 15 && t.act === a), again = 0.5 * heard.length + 0.5 * heard.filter((t) => t.who === s.who).length;
      const gain = (this.effect[a] + company) * (this.effect[a] + company > 0 ? 1 - 0.25 * lately : 1) + need - 1.2 * g.effort * Math.max(0, 0.6 - this.energy);
      const take = sig(-1.15 + 2.1 * (this.effect[a] + company) + 0.55 * Math.log1p(3 * this.rate[a]) - 1.1 * g.effort * (0.35 + this.stress) + (this.rate[a] ? 0 : this.habits.novelty - 0.5) + (p ? 0.9 * p.closeness : 0) + 0.5 * need - 0.6 * lately - 0.8 * again - 2.4 * g.effort * Math.max(0, 0.68 - this.energy));
      return { take, gain };
    }
    if (s.kind === 'bitir') {
      const l = this.loopOf(s.text ?? '');
      if (!l) return bad('böyle bir iş yok');
      if (l.done !== undefined) return { wrong: 'zaten bitmiş iş', take: 0, gain: -0.05 };
      if (l.dead) return { wrong: 'günü geçmiş iş', take: 0, gain: -0.05 };
      const near = clamp((this.day - l.from) / Math.max(4, l.due - l.from), 0, 1.2);
      return { take: sig(-0.7 + 1.3 * near + 0.8 * l.weight - this.habits.nag - 0.8 * this.stress), gain: 0.18 + 0.5 * l.weight * near };
    }
    if (s.kind === 'dur') return { take: sig(-0.4 + 0.8 * Math.min(3, this.lateDebt) + 2 * Math.max(0, 0.6 - this.energy) - this.habits.restless), gain: this.effect.uyku + Math.max(0, 0.65 - this.energy) + 0.3 * this.habits.frail * Math.max(0, this.lateDebt - 0.8) };
    if (s.kind === 'karar') {
      const o = this.pending.find((x) => x.topic === s.topic);
      if (!o) return bad('ortada öyle bir teklif yok');
      return { take: 0.6, gain: 26 * 0.4 * this.topicEffect[s.topic!] * (s.say === 'evet' ? 1 : -1) * 0.35 };
    }
    return { take: 0, gain: 0 };
  }
  /** The person hears it. They do it or they do not; the app hears back only if they bother to say. */
  hear(s: Advice): { does: boolean; says: 'yaptim' | 'hayir' | null; wrong?: string } {
    const v = this.worth(s); this.told.push(s);
    const does = !v.wrong && this.r.u('takes', s.id) < v.take;
    if (does) {
      if (s.kind === 'karar') this.pending.find((x) => x.topic === s.topic)!.push = s.say === 'evet' ? 0.35 : -0.35;
      else this.todo.push({ advice: s, until: this.day + Math.floor(3 * this.r.u('when', s.id)) });
      this.done.push({ id: s.id, day: this.day });
    }
    return { does, wrong: v.wrong, says: this.r.u('says', s.id) < 0.6 ? (does ? 'yaptim' : 'hayir') : null };
  }
  private carryOut(s: Advice): Act | null {
    if (s.kind === 'bitir') { const l = this.loopOf(s.text ?? ''); if (l && l.done === undefined && !l.dead) this.finish(l); return null; }
    const a: Act | undefined = s.kind === 'dur' ? 'uyku' : s.act;
    if (!a || !this.can(a)) return null;
    let p = this.find(s.who) ?? null;
    if (p && p.to <= this.day && (p.gone === 'koptu' || p.gone === 'isten')) { p.to = Infinity; p.gone = undefined; p.closeness = 0.3; if (p.role === 'is') p.role = 'arkadas'; }
    if (p && p.to <= this.day) p = null;
    if (!p && PEOPLE_IN_GENERAL[a].social) p = this.company(a, this.day);
    if (!p && PEOPLE_IN_GENERAL[a].social) return null;
    this.live(a, p, this.day, 1);
    return a;
  }
}

/** When they open the app: every three days in the good weeks, late in the bad ones, not at all for weeks at a time. */
export function visits(l: Life): (day: number) => boolean {
  const r = l.r, lapses: [number, number][] = [];
  let d = 95 + 110 * r.u('lapse');
  for (let i = 0; d < DAYS; i++) { const len = 12 + Math.floor(40 * r.u('lapselen', i) ** 1.6); lapses.push([Math.floor(d), Math.floor(d) + len]); d += len + 80 + 190 * r.u('lapsegap', i); }
  let next = 0;
  return (day) => {
    if (day === 0) { next = 3; return true; }
    if (day < next || lapses.some(([a, b]) => day >= a && day < b)) return false;
    // busy, ill or away: it slips by a day or two, or to the next time
    const slip = 0.16 + 0.25 * l.stress + (l.ill > day ? 0.25 : 0);
    if (r.u('open', day) < slip) { next = day + (r.u('slipby', day) < 0.5 ? 1 : 3); return false; }
    next = day + 3;
    return true;
  };
}

/** What makes it onto the page: the vivid things, few of them, and fewer the longer ago they were. */
export function recall(l: Life, since: number): { said: Happening[]; days: number; length: number } {
  const day = l.day, days = day - since, r = l.r;
  const length = 1 + Math.floor(5.2 * r.u('len', day) ** 1.25) + (days > 10 ? 1 : 0);
  const heard = l.log.filter((h) => h.day >= since && h.day < day);
  const scored = heard.map((h, i) => ({ h, s: h.w * Math.exp(-(day - h.day) / (h.news ? 40 : 7)) * (0.6 + 0.8 * r.u('rec', h.day, i, h.say)) }));
  const seen = new Set<string>();
  const said = scored.sort((a, b) => b.s - a.s).filter(({ h }) => { const k = h.act ? h.act + (h.who ?? '') : h.say; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, length).filter((x) => x.s > 0.35).map((x) => x.h).sort((a, b) => a.day - b.day);
  return { said, days, length };
}
/** The mood they would put on it, which is not quite the mood they had. */
export const moodSaid = (l: Life) => clamp(Math.round(l.moods.slice(-3).reduce((s, v) => s + v, 0) / Math.max(1, Math.min(3, l.moods.length)) + 0.35 * l.r.n('moodsaid', l.day)), 1, 5);
