/**
 * How often things happen to people that nobody tells of beforehand (C180): somebody new, work, the home, health, money, and what the
 * world outside does. Each has a chance a month, and where that number comes from. Three kinds of number, and they are never mixed up:
 * `olcum`, counted in people like them; `odunc`, counted elsewhere and borrowed; `tahmin`, nobody has counted it and it is our guess.
 *
 * Work, going back to school and what one brings on of another are the curves of 8,984 real lives, tested once on the half they were not
 * learnt from (`research/ufuk/SONUC.md`). The rest is from published surveys. Own death, and anybody's by name, is not here at all.
 */
import type { Spot } from './hinges';

export type Land = 'TR' | 'GB' | 'EU' | 'US' | 'AU' | '';
/** What is known of somebody that changes how often things happen to them. What was not said stays unsaid. */
export type Who = { age: number; /** 1 a woman, 0 a man, ½ not known. */ woman: number; works: boolean; /** Their own business. */ own: boolean; studies: boolean; love: 'var' | 'yok' | ''; pair: boolean; married: boolean; kids: number; /** How many people they see most, whoever they live with left out. */ near: number; land: Land; /** In a country that is not theirs. */ abroad: boolean; /** Most of their work is done at a screen. */ screen: boolean };
/** How somebody stands in a week of one of their worlds; `job`, `move`, `school`, `couple`: months since that last changed. */
export type State = { who: Who; works: boolean; own: boolean; studies: boolean; love: Who['love']; month: number; job: number; school: number; couple: number; moved: number; left: number; hired: number; switched: number; /** Since they were let go of. */ let: number; slump: boolean };
export const LONG = 60;
export type Base = 'olcum' | 'odunc' | 'tahmin';
export type Kind = {
  id: string;
  /** What is counted: "yeni biri hayatında kaldı". */
  name: string;
  /** In one word or two, on a small window. */
  tag: string;
  sort: 'insan' | 'is' | 'ev' | 'beden' | 'para' | 'dis';
  /** Not shown unless it is asked for, and never without what came after it. */
  hard?: true;
  /** Bad for them: these come in clusters. */
  ill?: true;
  at: Spot;
  rate: (s: State) => number;
  base: (w: Who) => Base;
  src: keyof typeof SOURCES;
};

export const SOURCES = {
  nlsy: ['Bizim ölçümümüz, NLSY97’den 8.984 kişi', 'https://www.nlsinfo.org/content/cohorts/nlsy97'],
  offer: ['Offer ve Fischer 2022', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9116615/'],
  fischer: ['Fischer ve Offer 2020', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9302580/'],
  rosenfeld: ['Rosenfeld 2025', 'https://web.stanford.edu/~mrosenfe/Rosenfeld_Pandemic_dating_recession_2025.pdf'],
  rhoades: ['Rhoades ve ark. 2011', 'https://doi.org/10.1037/a0023627'],
  eurostat: ['Eurostat, sağlık araştırması 2019', 'https://ec.europa.eu/eurostat/web/health/database'],
  jolts: ['ABD Çalışma İstatistikleri', 'https://www.bls.gov/news.release/jolts.nr0.htm'],
  adp: ['ADP 2019', 'https://mediacenter.adp.com/2019-04-16-ADP-Research-Institute-Releases-2019-State-of-the-Workforce-Report-Pay-Promotions-and-Retention-Providing-Unprecedented-View-of-the-Organization-of-U-S-Firms'],
  census: ['ABD ve İngiltere nüfus sayımları', 'https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/migrationwithintheuk'],
  hilda: ['Evers ve ark. 2026', 'https://doi.org/10.1038/s44271-026-00394-y'],
  nemesis: ['NEMESIS-3, 2026', 'https://www.cambridge.org/core/product/0937F0125323B4A7E63D384458A89C5D/core-reader'],
  cdc: ['CDC, 2018-19 kışı', 'https://archive.cdc.gov/www_cdc_gov/flu/about/burden/2018-2019.html'],
  shed: ['ABD Merkez Bankası, SHED 2025', 'https://www.federalreserve.gov/publications/files/2025-report-economic-well-being-us-households-202605.pdf'],
  csew: ['İngiltere ve Galler Suç Araştırması', 'https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/datasets/personalcrimeprevalencecsewopendatatable'],
  students: ['OfS, NSC ve YÖK', 'https://www.officeforstudents.org.uk/media/vqofzprl/student-characteristics-data-outcomes-report-2025.pdf'],
  bed: ['ABD Çalışma İstatistikleri', 'https://www.bls.gov/bdm/us_age_naics_00_table7.txt'],
  imf: ['IMF, durgunluklar 1960-2007', 'https://www.imf.org/en/Publications/fandd/issues/series/back-to-basics/recession'],
  biz: ['Ölçülmüş bir oran bulamadık', ''],
} as const;

// ── the curves of real months ─────────────────────────────────────────────────────────
/** `research/ufuk/hiz.json`: a constant, then age, age², woman, works, couple, married, studies, how long each of the three has lasted, a child, the months school opens and closes, closing while studying, and what happened in the last half year: left a job, changed it, found one, parted, moved in, moved, a child. */
const CURVES = {
  bul: [-0.238, -0.1695, 0.0046, -0.052, 0, 0.0626, -0.0645, -0.3633, -1.3755, -0.0884, -0.2254, -0.232, 0.21, 0.1178, 0.6243, -0.2005, 0.0794, -0.3502, -0.0791, -0.0295, 0.2989, 0.1923],
  cik: [-1.4847, -0.373, 0.034, 0.1251, -1.4791, -0.2427, -0.0626, 0.1683, -0.625, -0.1922, 0.1112, 0.2612, 0.389, 0.1992, -0.09, -0.3369, -0.3576, 0.4815, -0.1167, 0.0249, 0.2191, 0.2443],
  degis: [-1.1422, -0.302, 0.0724, -0.0165, -1.1403, -0.0898, -0.016, -0.0414, -0.6183, -0.3956, -0.1013, -0.0954, 0.2056, 0.184, 0.3331, 0.1127, 0.1335, -0.2796, -0.3292, -0.2847, 0.402, -0.0312],
  okul: [-2.1386, -0.4412, 0.0193, 0.2981, -0.1295, -0.4973, 0.3118, 0, -0.461, -0.4895, -1.1897, -0.3102, 1.8419, 0.5026, 0, -0.2984, -0.5499, -0.2892, -0.6789, -0.8348, 0.0897, -0.203],
} as const;
export type Curve = keyof typeof CURVES;
/** The chance in one month, by the curve. They were learnt between nineteen and thirty-five, and say nothing past that: nobody is taken for older or younger there. */
export function curve(k: Curve, s: State): number {
  const c = CURVES[k], w = s.who, a = (Math.min(35, Math.max(19, w.age)) - 26) / 5, n = (x: boolean) => (x ? 1 : 0), m = s.month, opens = n(m === 0 || m === 7 || m === 8), shuts = n(m === 4 || m === 5 || m === 11), long = (x: number) => Math.log1p(Math.min(LONG, x)) / 2, new_ = (x: number) => n(x < 6);
  const pair = w.pair && s.love !== 'yok', x = [a, a * a, w.woman, n(s.works), n(pair), n(pair && w.married), n(s.studies), long(s.job), long(s.couple), long(s.school), n(w.kids > 0), opens, shuts, n(s.studies) * shuts, new_(s.left), new_(s.switched), new_(s.hired), 0, 0, new_(s.moved), 0];
  let z: number = c[0]; for (let i = 0; i < x.length; i++) z += c[i + 1] * x[i]; return 1 / (1 + Math.exp(-z));
}

// ── what may happen ───────────────────────────────────────────────────────────────────
/** Out of a year, a month. */
export const monthly = (year: number) => 1 - (1 - year) ** (1 / 12);
const of = (w: Who, x: Partial<Record<Land, number>>, else_: number) => x[w.land] ?? else_, has = (...l: Land[]) => (w: Who): Base => (l.includes(w.land) ? 'olcum' : 'odunc'), young = (w: Who) => w.age < 35, guess = () => 'tahmin' as const, curved = (w: Who): Base => (w.land === 'US' && young(w) ? 'olcum' : 'odunc'), older = (s: State) => (s.who.age > 35 ? 0.6 : 1);
/** Somebody they work for lets go of them, or they go: of ten who leave, about three were let go. */
const leaving = (s: State) => (s.works && !s.own ? of(s.who, { TR: 0.0087, EU: 0.004, GB: 0.004 }, curve('cik', s) * older(s)) : 0), LET = 0.32;
/** How many new people stay, a month: fewer with age. */
export const stays = (age: number) => (age <= 30 ? 1.83 : age <= 49 ? 1.83 - ((age - 30) / 20) * 0.98 : 0.85) / 12;
export const KINDS: Kind[] = [
  { id: 'yeni', name: 'Yeni biri hayatında kaldı', tag: 'Yeni biri', sort: 'insan', at: 'kafe', src: 'offer', base: has('US'), rate: (s) => stays(s.who.age) * (s.moved < 6 ? 2.25 : 1) * (s.hired < 6 || s.switched < 6 ? 1.5 : 1) },
  { id: 'eski', name: 'Eski bir tanıdık geri döndü', tag: 'Eski bir dost', sort: 'insan', at: 'kafe', src: 'offer', base: has('US'), rate: (s) => (s.who.age < 40 ? 1.56 : 1.98) / 12 },
  { id: 'uzak', name: 'Yakın biriyle seyrek görüşür oldun', tag: 'Uzaklaşma', sort: 'insan', at: 'kafe', src: 'fischer', base: has('US'), rate: (s) => 0.016 * Math.min(4, s.who.near) },
  { id: 'kirgin', name: 'Bir arkadaşınla aran açıldı', tag: 'Kırgınlık', sort: 'insan', ill: true, at: 'kafe', src: 'offer', base: has('US'), rate: () => monthly(0.26) },
  { id: 'sevgili', name: 'Biriyle birlikte oldun', tag: 'Yeni bir ilişki', sort: 'insan', at: 'kafe', src: 'rosenfeld', base: (w) => (w.age < 30 ? has('US')(w) : 'tahmin'), rate: (s) => (s.love !== 'yok' || s.who.age < 18 ? 0 : s.who.age < 30 ? monthly(0.37 * s.who.woman + 0.24 * (1 - s.who.woman)) : s.who.age < 45 ? 0.015 : 0.006) },
  { id: 'ayrilik', name: 'İlişkin bitti', tag: 'Ayrılık', sort: 'insan', hard: true, ill: true, at: 'iskele', src: 'rhoades', base: has('US'), rate: (s) => (s.love !== 'var' ? 0 : (s.who.pair && s.who.married ? monthly(0.015) : s.who.pair ? 0.015 : 0.0225) * (s.let < 6 ? 1.3 : 1)) },
  { id: 'degisti', name: 'İşyerini değiştirdin', tag: 'Yeni iş', sort: 'is', at: 'yeni', src: 'nlsy', base: (w) => (w.age > 35 ? 'tahmin' : curved(w)), rate: (s) => (s.works && !s.own ? (s.who.land === 'GB' && young(s.who) ? (s.who.age < 25 ? 0.039 : 0.0231) : curve('degis', s) * older(s)) * (s.slump ? 0.8 : 1) : 0) },
  { id: 'birakti', name: 'İşi bıraktın', tag: 'İşi bırakmak', sort: 'is', at: 'is', src: 'jolts', base: (w) => (w.age > 35 && !w.land ? 'tahmin' : curved(w)), rate: (s) => leaving(s) * (1 - LET) },
  { id: 'cikarildi', name: 'İşten çıkarıldın', tag: 'İşten çıkarılmak', sort: 'is', hard: true, ill: true, at: 'is', src: 'jolts', base: (w) => (w.age > 35 && !w.land ? 'tahmin' : curved(w)), rate: (s) => leaving(s) * LET * (s.slump ? 1.5 : 1) },
  { id: 'buldu', name: 'Bir iş buldun', tag: 'İş bulmak', sort: 'is', at: 'yeni', src: 'nlsy', base: (w) => (!w.studies && (w.land === 'TR' || w.land === 'EU') ? 'olcum' : curved(w)), rate: (s) => (s.works ? 0 : (!s.studies ? of(s.who, { TR: 0.115, EU: 0.083 }, curve('bul', s)) : curve('bul', s)) * (s.who.age > 62 ? 0.1 : 1) * (s.slump ? 0.7 : 1) * (s.who.screen && s.who.age >= 22 && s.who.age <= 25 ? 0.86 : 1)) },
  { id: 'terfi', name: 'İşinde yükseldin', tag: 'Terfi', sort: 'is', at: 'is', src: 'adp', base: has('US'), rate: (s) => (s.works && !s.own ? monthly(0.089) : 0) },
  { id: 'kapandi', name: 'Kendi işini kapattın', tag: 'İşi kapatmak', sort: 'is', hard: true, ill: true, at: 'dukkan', src: 'bed', base: has('US'), rate: (s) => (s.works && s.own ? 0.0127 * (s.slump ? 1.3 : 1) : 0) },
  { id: 'okul', name: 'Okula ya da bir kursa başladın', tag: 'Okula başlamak', sort: 'is', at: 'kampus', src: 'nlsy', base: curved, rate: (s) => (s.studies || s.who.age >= 35 ? 0 : curve('okul', s)) },
  { id: 'ara', name: 'Okula ara verdin', tag: 'Okula ara', sort: 'is', hard: true, at: 'kampus', src: 'students', base: has('TR', 'GB', 'US'), rate: (s) => (s.studies ? of(s.who, { TR: 0.0025, GB: 0.0101, US: 0.0214 }, 0.005) : 0) },
  { id: 'ev', name: 'Aynı şehirde başka bir eve taşındın', tag: 'Yeni ev', sort: 'ev', at: 'ev', src: 'census', base: (w) => (w.age >= 35 ? 'tahmin' : has('US', 'GB')(w)), rate: (s) => (s.studies ? 0.0243 : s.who.age < 30 ? 0.0168 : s.who.age < 35 ? 0.01 : 0.006) },
  { id: 'sehir', name: 'Başka bir şehre taşındın', tag: 'Başka şehir', sort: 'ev', at: 'iskele', src: 'census', base: has('US', 'TR'), rate: (s) => (s.who.age < 25 ? of(s.who, { TR: 0.0062 }, 0.0029) : s.who.age < 35 ? 0.0024 : 0.0012) },
  { id: 'grip', name: 'Bir hafta gripten yattın', tag: 'Grip', sort: 'beden', at: 'ev', src: 'cdc', base: has('US'), rate: (s) => (s.month <= 2 || s.month === 11 ? 1 - (1 - 0.0709) ** 0.25 : 0) },
  { id: 'kaza', name: 'Küçük bir kaza geçirdin', tag: 'Küçük kaza', sort: 'beden', ill: true, at: 'ev', src: 'eurostat', base: has('TR', 'EU'), rate: (s) => (s.who.age < 25 ? of(s.who, { TR: 0.0045 }, 0.0101) : of(s.who, { TR: 0.0034 }, 0.0067)) },
  { id: 'hastane', name: 'Hastanede yattın', tag: 'Hastane', sort: 'beden', hard: true, ill: true, at: 'ev', src: 'eurostat', base: has('TR', 'EU', 'US'), rate: (s) => (s.who.age < 25 ? of(s.who, { TR: 0.0055 }, 0.005) : of(s.who, { TR: 0.0085, US: 0.005 }, 0.0063)) },
  { id: 'tukenme', name: 'Tükendin, her şeye ara verdin', tag: 'Tükenmek', sort: 'beden', hard: true, ill: true, at: 'iskele', src: 'nemesis', base: has('EU'), rate: (s) => (s.who.age < 25 ? 0.0076 : 0.0036) },
  { id: 'aile', name: 'Ailenden biri ağır hastalandı', tag: 'Ailede hastalık', sort: 'beden', hard: true, ill: true, at: 'ev', src: 'hilda', base: has('AU'), rate: () => monthly(0.15) },
  { id: 'masraf', name: 'Beklenmedik büyük bir masraf çıktı', tag: 'Masraf', sort: 'para', at: 'ev', src: 'shed', base: has('US'), rate: () => monthly(0.59) },
  { id: 'kart', name: 'Kartından haberin olmadan para çekildi', tag: 'Kart dolandırıcılığı', sort: 'para', ill: true, at: 'ev', src: 'csew', base: has('GB'), rate: (s) => (s.who.age < 25 ? 0.0031 : 0.0035) },
  { id: 'hirsiz', name: 'Telefonun ya da cüzdanın çalındı', tag: 'Hırsızlık', sort: 'para', ill: true, at: 'kafe', src: 'csew', base: has('GB'), rate: (s) => (s.studies ? 0.0024 : s.who.age < 25 ? 0.0022 : 0.0017) },
  { id: 'ferah', name: 'Para işlerin belirgin düzeldi', tag: 'Paran rahatladı', sort: 'para', at: 'kafe', src: 'hilda', base: has('AU'), rate: () => 0.0027 },
  { id: 'darlik', name: 'Para işlerin çok kötüleşti', tag: 'Para sıkıntısı', sort: 'para', hard: true, ill: true, at: 'ev', src: 'hilda', base: has('AU'), rate: (s) => 0.0025 * (s.slump ? 1.5 : 1) },
  { id: 'arac', name: 'Yapay zekâ işinin bir parçasını değiştirdi', tag: 'Yapay zekâ', sort: 'dis', at: 'is', src: 'biz', base: guess, rate: (s) => (!s.works && !s.studies ? 0 : s.who.screen ? 0.1 : 0.03) },
  { id: 'rakip', name: 'Senin işini yapan biri daha çıktı', tag: 'Rakip', sort: 'dis', at: 'dukkan', src: 'biz', base: guess, rate: (s) => (s.works && s.own ? 0.05 : 0) },
  { id: 'kural', name: 'Yabancılar için bir kural değişti, sana da değdi', tag: 'Kural değişti', sort: 'dis', at: 'sahne', src: 'biz', base: guess, rate: (s) => (s.who.abroad ? 0.034 : 0) },
  { id: 'durgun', name: 'Yaşadığın ülkede ekonomi durgunlaştı', tag: 'Durgunluk', sort: 'dis', at: 'sahne', src: 'imf', base: () => 'olcum', rate: (s) => (s.slump ? 0 : monthly(0.114)) },
];
export const AT = Object.fromEntries(KINDS.map((k, i) => [k.id, i])) as Record<string, number>;
/** What a world of theirs may hold at all: nobody without work is let go, and nobody with somebody meets a new love. */
export const may = (w: Who): Kind[] => { const some = (x: Partial<State>) => ({ who: w, works: w.works, own: w.own, studies: w.studies, love: w.love, month: 0, job: 14, school: 18, couple: 30, moved: LONG, left: LONG, hired: LONG, switched: LONG, let: LONG, slump: false, ...x }); return KINDS.filter((k) => [some({}), some({ works: false }), some({ works: true })].some((s) => k.rate(s) > 0)); };

const EUROPE = 'almanya fransa hollanda belcika italya ispanya portekiz avusturya isvicre danimarka isvec norvec finlandiya irlanda polonya cekya macaristan romanya bulgaristan yunanistan hirvatistan slovenya slovakya litvanya letonya estonya luksemburg malta kibris germany france netherlands belgium italy spain portugal austria switzerland denmark sweden norway finland ireland poland czechia hungary romania bulgaria greece croatia slovenia slovakia lithuania latvia estonia luxembourg cyprus'.split(' ');
/** The country, as it was said, for the numbers that are kept by country. */
export function landOf(said: string): Land {
  const s = said.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-z ]/g, '').trim();
  return /^(turkiye|turkey)/.test(s) ? 'TR' : /(ingiltere|britanya|birlesik krallik|iskocya|galler|england|united kingdom|britain|scotland|wales|^uk$)/.test(s) ? 'GB' : /(amerika|birlesik devletler|united states|^abd$|^usa?$)/.test(s) ? 'US' : /(avustralya|australia)/.test(s) ? 'AU' : EUROPE.some((e) => s === e) ? 'EU' : '';
}
