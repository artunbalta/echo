/**
 * How often things happen to people that nobody tells of beforehand (C180): somebody new, work, the home, health, money, and what the
 * world outside does. Each has a chance a month, and where that number comes from. Three kinds of number, and they are never mixed up:
 * `olcum`, counted in people like them; `odunc`, counted elsewhere and borrowed; `tahmin`, nobody has counted it and it is our guess.
 *
 * Work, going back to school and what one brings on of another are the curves of 8,984 real lives, tested once on the half they were not
 * learnt from (`research/ufuk/SONUC.md`). The rest is from published surveys. Own death, and anybody's by name, is not here at all.
 */
import type { Spot } from './hinges';
import { CELLS, LIRA, QUAKES, SRC } from './landrates';
import { either } from './tongue';

/** The countries whose own numbers are here; `EU` is any other of the Union and its neighbours, '' everywhere else. */
export type Land = 'TR' | 'GB' | 'DE' | 'NL' | 'FR' | 'ES' | 'IT' | 'PL' | 'EU' | 'US' | 'CA' | 'AU' | 'BR' | 'IN' | '';
/** What is known of somebody that changes how often things happen to them. What was not said stays unsaid. */
export type Who = { age: number; /** 1 a woman, 0 a man, ½ not known. */ woman: number; works: boolean; /** Their own business. */ own: boolean; studies: boolean; love: 'var' | 'yok' | ''; pair: boolean; married: boolean; kids: number; /** How many people they see most, whoever they live with left out. */ near: number; land: Land; /** In a country that is not theirs. */ abroad: boolean; /** Most of their work is done at a screen. */ screen: boolean; /** How often the ground shakes hard where they live, a month: only where it was counted. */ quake?: number };
/** How somebody stands in a week of one of their worlds; `job`, `move`, `school`, `couple`: months since that last changed. */
export type State = { who: Who; works: boolean; own: boolean; studies: boolean; love: Who['love']; month: number; job: number; school: number; couple: number; moved: number; left: number; hired: number; switched: number; /** Since they were let go of. */ let: number; slump: boolean; /** Months since a school whose end nobody told of may be behind them: it counts for finding work and is not shown. */ over?: number };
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
  src: keyof typeof SOURCES | ((w: Who) => Said);
};
/** Who counted it and when, and where it can be read. */
export type Said = readonly [string, string];

export const SOURCES = {
  nlsy: [either('Our own measurement, 8,984 people from NLSY97', 'Bizim ölçümümüz, NLSY97’den 8.984 kişi'), 'https://www.nlsinfo.org/content/cohorts/nlsy97'],
  offer: [either('Offer and Fischer 2022', 'Offer ve Fischer 2022'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9116615/'],
  fischer: [either('Fischer and Offer 2020', 'Fischer ve Offer 2020'), 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9302580/'],
  rosenfeld: ['Rosenfeld 2025', 'https://web.stanford.edu/~mrosenfe/Rosenfeld_Pandemic_dating_recession_2025.pdf'],
  rhoades: [either('Rhoades et al. 2011', 'Rhoades ve ark. 2011'), 'https://doi.org/10.1037/a0023627'],
  eurostat: [either('Eurostat, health survey 2019', 'Eurostat, sağlık araştırması 2019'), 'https://ec.europa.eu/eurostat/web/health/database'],
  jolts: [either('US Bureau of Labor Statistics', 'ABD Çalışma İstatistikleri'), 'https://www.bls.gov/news.release/jolts.nr0.htm'],
  adp: ['ADP 2019', 'https://mediacenter.adp.com/2019-04-16-ADP-Research-Institute-Releases-2019-State-of-the-Workforce-Report-Pay-Promotions-and-Retention-Providing-Unprecedented-View-of-the-Organization-of-U-S-Firms'],
  census: [either('US and UK censuses', 'ABD ve İngiltere nüfus sayımları'), 'https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/migrationwithintheuk'],
  hilda: [either('Evers et al. 2026', 'Evers ve ark. 2026'), 'https://doi.org/10.1038/s44271-026-00394-y'],
  hilda2: [either('Frijters et al., HILDA 2002-2017', 'Frijters ve ark., HILDA 2002-2017'), 'https://researchonline.lse.ac.uk/id/eprint/108421/3/dp1680.pdf'],
  nemesis: ['NEMESIS-3, 2026', 'https://www.cambridge.org/core/product/0937F0125323B4A7E63D384458A89C5D/core-reader'],
  cdc: [either('CDC, winter 2018-19', 'CDC, 2018-19 kışı'), 'https://archive.cdc.gov/www_cdc_gov/flu/about/burden/2018-2019.html'],
  shed: [either('US Federal Reserve, SHED 2025', 'ABD Merkez Bankası, SHED 2025'), 'https://www.federalreserve.gov/publications/files/2025-report-economic-well-being-us-households-202605.pdf'],
  csew: [either('Crime Survey for England and Wales', 'İngiltere ve Galler Suç Araştırması'), 'https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/datasets/personalcrimeprevalencecsewopendatatable'],
  students: [either('OfS, NSC and YÖK', 'OfS, NSC ve YÖK'), 'https://www.officeforstudents.org.uk/media/vqofzprl/student-characteristics-data-outcomes-report-2025.pdf'],
  bed: [either('US Bureau of Labor Statistics', 'ABD Çalışma İstatistikleri'), 'https://www.bls.gov/bdm/us_age_naics_00_table7.txt'],
  imf: [either('IMF, recessions 1960-2007', 'IMF, durgunluklar 1960-2007'), 'https://www.imf.org/en/Publications/fandd/issues/series/back-to-basics/recession'],
  baek: [either('Baek et al. 2021', 'Baek ve ark. 2021'), 'https://faculty.wharton.upenn.edu/wp-content/uploads/2016/11/My-Manager-Moved-Final-version_June-21st2021.pdf'],
  lfs: [either('Eurostat labour force survey 2025', 'Eurostat işgücü anketi 2025'), 'https://ec.europa.eu/eurostat/databrowser/view/lfsa_egad'],
  cps: [either('US Census 2023, TÜİK 2025', 'ABD nüfus sayımı 2023, TÜİK 2025'), 'https://www2.census.gov/programs-surveys/demo/tables/geographic-mobility/2023/cps-2023/mig_01_2023_1yr.xlsx'],
  fca: [either('FCA, UK 2024', 'FCA, İngiltere 2024'), 'https://www.fca.org.uk/publication/financial-lives/fls-2024-vulnerability-financial-resilience.pdf'],
  ecb: [either('European Central Bank, 2005-2026', 'Avrupa Merkez Bankası, 2005-2026'), 'https://data.ecb.europa.eu/data/datasets/EXR/EXR.M.TRY.EUR.SP00.A'],
  usgs: [either('USGS earthquake catalogue, since 1900', 'USGS deprem kataloğu, 1900’den beri'), 'https://earthquake.usgs.gov/earthquakes/search/'],
  biz: [either('We found no measured rate', 'Ölçülmüş bir oran bulamadık'), ''],
} as const;

// ── the curves of real months ─────────────────────────────────────────────────────────
/** `research/ufuk/hiz.json`: a constant, then age, age², woman, works, couple, married, studies, how long each of the three has lasted, a child, the months school opens and closes, closing while studying, and what happened in the last half year: left a job, changed it, found one, parted, moved in, moved, a child. */
const CURVES = {
  bul: [-0.238, -0.1695, 0.0046, -0.052, 0, 0.0626, -0.0645, -0.3633, -1.3755, -0.0884, -0.2254, -0.232, 0.21, 0.1178, 0.6243, -0.2005, 0.0794, -0.3502, -0.0791, -0.0295, 0.2989, 0.1923],
  cik: [-1.4847, -0.373, 0.034, 0.1251, -1.4791, -0.2427, -0.0626, 0.1683, -0.625, -0.1922, 0.1112, 0.2612, 0.389, 0.1992, -0.09, -0.3369, -0.3576, 0.4815, -0.1167, 0.0249, 0.2191, 0.2443],
  degis: [-1.1422, -0.302, 0.0724, -0.0165, -1.1403, -0.0898, -0.016, -0.0414, -0.6183, -0.3956, -0.1013, -0.0954, 0.2056, 0.184, 0.3331, 0.1127, 0.1335, -0.2796, -0.3292, -0.2847, 0.402, -0.0312],
  okul: [-2.1386, -0.4412, 0.0193, 0.2981, -0.1295, -0.4973, 0.3118, 0, -0.461, -0.4895, -1.1897, -0.3102, 1.8419, 0.5026, 0, -0.2984, -0.5499, -0.2892, -0.6789, -0.8348, 0.0897, -0.203],
  /* Two people under one roof, and a school that ends (C181). */
  ayril: [-1.4048, -0.3736, 0.0466, -0.0009, -0.3301, -1.3944, -1.3478, -0.0442, -0.2295, -0.3479, -0.0865, 0.0552, 0.1692, 0.0632, 0.2933, 0.0021, 0.0149, 0.0239, 0.4203, -0.3058, -0.0196, -0.5772],
  bitti: [-1.4409, 0.0963, -0.3132, -0.0212, 0.0558, -0.0889, -0.0337, -1.4227, -0.1147, -0.2971, 0.0598, 0.2063, 0.7242, 0.5315, 0.5315, 0.0064, 0.0583, -0.1756, -0.1774, 0.1217, 0.1435, 0.1131],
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
// By country and age (C182): counted there, or borrowed from whoever is nearest, or from the middle one of those who counted.
export type Cell = { v: number; base: Base; src: Said };
const BAND = (age: number) => (age < 25 ? 0 : age < 35 ? 1 : age < 45 ? 2 : age < 55 ? 3 : 4), LETTER = { m: 'olcum', b: 'odunc', g: 'tahmin' } as const, NONE: Said = ['', ''], cells = new Map<string, Cell>();
/** How often `id` of `landrates.ts` comes to somebody of that country and age, a month. */
export function cellOf(id: string, w: { land: Land; age: number }): Cell {
  const i = BAND(w.age), key = id + w.land + i, had = cells.get(key); if (had) return had;
  const row = CELLS[id], all = (row[w.land || 'any'] ?? row.any).split(' '), [, v, b, s] = (all[i] ?? all[0]).match(/^(\d+)([mbg])(\d*)$/)!, c: Cell = { v: +v / 1e5, base: LETTER[b as 'm'], src: s ? SRC[+s] : NONE }; cells.set(key, c); return c;
}
export const EUROPEAN = (l: Land) => ['DE', 'NL', 'FR', 'ES', 'IT', 'PL', 'EU'].includes(l), south = (l: Land) => l === 'AU' || l === 'BR';
export const saidOf = (k: { src: Kind['src'] }, w: Who): Said => (typeof k.src === 'function' ? k.src(w) : SOURCES[k.src]);
/** In the USA by what was counted there before, everywhere else by the table. */
const us = (w: Who) => w.land === 'US', table = (id: string | ((w: Who) => string), src: keyof typeof SOURCES, base: (w: Who) => Base): Pick<Kind, 'base' | 'src'> => { const at = (w: Who) => cellOf(typeof id === 'string' ? id : id(w), w); return { base: (w) => (us(w) ? base(w) : at(w).base), src: (w) => (us(w) ? SOURCES[src] : at(w).src) }; }, plain_ = (id: string): Pick<Kind, 'base' | 'src'> => ({ base: (w) => cellOf(id, w).base, src: (w) => cellOf(id, w).src });
/** The country says how often, the 8,984 lives say how it goes with how long somebody has been there: against whoever has been in their work as long as makes it come as often as it does on the whole. */
const USUAL = { cik: [6, 7, 10], degis: [10, 17, 21] } as const;
const against = (k: 'cik' | 'degis', s: State) => Math.min(3, Math.max(1 / 3, curve(k, s) / curve(k, { ...s, job: USUAL[k][Math.min(2, BAND(s.who.age))], left: LONG, hired: LONG, switched: LONG })));
/** Out of work for a year, and it takes twice as long again to find any. */
export const finds = (w: Who, months: number) => cellOf(months < 12 ? 'buldu' : 'buldu12', w).v;
/** How a year is shared out over its months: school begins in two of them, flu comes with the cold. */
const begins = (l: Land, m: number) => 12 * ((l === 'IN' ? m === 6 || m === 7 : south(l) ? m === 1 || m === 2 : m === 8 || m === 9) ? 0.35 : 0.03), cold = (l: Land, m: number) => { const x = south(l) ? (m + 6) % 12 : m; return 12 * (x <= 2 || x === 11 ? 0.2 : x === 9 || x === 10 ? 0.1 : 0); };
const has = (...l: Land[]) => (w: Who): Base => (l.includes(w.land) ? 'olcum' : 'odunc'), young = (w: Who) => w.age < 35, guess = () => 'tahmin' as const, curved = (w: Who): Base => (w.land === 'US' && young(w) ? 'olcum' : 'odunc'), older = (s: State) => (s.who.age > 35 ? 0.6 : 1);
/** What a recession does to a number that was counted over years of which one in seven was a recession: 26 months of the 180 from 1999 to 2013. */
const slumped = (s: State, by: number) => (s.slump ? by : 1) / (0.855 + 0.145 * by);
/** Somebody they work for lets go of them, or they go: in the USA of ten who leave about three were let go, elsewhere each was counted by itself. */
const leaving = (s: State, let_: boolean) => (!s.works || s.own ? 0 : us(s.who) ? curve('cik', s) * older(s) * (let_ ? LET : 1 - LET) : cellOf(let_ ? 'cikarildi' : 'birakti', s.who).v * against('cik', s)), LET = 0.32;
/** How many new people stay, a month: fewer with age. */
export const stays = (age: number) => (age <= 30 ? 1.83 : age <= 49 ? 1.83 - ((age - 30) / 20) * 0.98 : 0.85) / 12;
export const KINDS: Kind[] = [
  { id: 'yeni', name: either('Somebody new stayed in your life', 'Yeni biri hayatında kaldı'), tag: either('Somebody new', 'Yeni biri'), sort: 'insan', at: 'kafe', src: 'offer', base: has('US'), rate: (s) => stays(s.who.age) * (s.moved < 6 ? 2.25 : 1) * (s.hired < 6 || s.switched < 6 ? 1.5 : 1) },
  { id: 'eski', name: either('An old acquaintance came back', 'Eski bir tanıdık geri döndü'), tag: either('An old friend', 'Eski bir dost'), sort: 'insan', at: 'kafe', src: 'offer', base: has('US'), rate: (s) => (s.who.age < 40 ? 1.56 : 1.98) / 12 },
  { id: 'uzak', name: either('You began to see somebody close less often', 'Yakın biriyle seyrek görüşür oldun'), tag: either('Drifting apart', 'Uzaklaşma'), sort: 'insan', at: 'kafe', src: 'fischer', base: has('US'), rate: (s) => 0.016 * Math.min(4, s.who.near) },
  { id: 'kirgin', name: either('You fell out with a friend', 'Bir arkadaşınla aran açıldı'), tag: either('Falling out', 'Kırgınlık'), sort: 'insan', ill: true, at: 'kafe', src: 'offer', base: has('US'), rate: () => monthly(0.26) },
  { id: 'sevgili', name: either('You got together with somebody', 'Biriyle birlikte oldun'), tag: either('A new relationship', 'Yeni bir ilişki'), sort: 'insan', at: 'kafe', src: 'rosenfeld', base: (w) => (w.age < 30 ? has('US')(w) : 'tahmin'), rate: (s) => (s.love !== 'yok' || s.who.age < 18 ? 0 : s.who.age < 30 ? monthly(0.37 * s.who.woman + 0.24 * (1 - s.who.woman)) : s.who.age < 45 ? 0.015 : 0.006) },
  { id: 'ayrilik', name: either('Your relationship ended', 'İlişkin bitti'), tag: either('A break-up', 'Ayrılık'), sort: 'insan', hard: true, ill: true, at: 'iskele', base: (w) => (!w.pair || us(w) ? has('US')(w) : cellOf(w.married ? 'bosanma' : 'ayrilma', w).base), src: (w) => (!w.pair || us(w) ? SOURCES.rhoades : cellOf(w.married ? 'bosanma' : 'ayrilma', w).src), rate: (s) => (s.love !== 'var' ? 0 : (!s.who.pair ? 0.0225 : us(s.who) ? curve('ayril', s) * older(s) : cellOf(s.who.married ? 'bosanma' : 'ayrilma', s.who).v) * (s.let < 6 ? 1.1 : 1)) },
  { id: 'degisti', name: either('You changed jobs', 'İşyerini değiştirdin'), tag: either('A new job', 'Yeni iş'), sort: 'is', at: 'yeni', ...table('degisti', 'nlsy', (w) => (w.age > 35 ? 'tahmin' : 'olcum')), rate: (s) => (s.works && !s.own ? (us(s.who) ? curve('degis', s) * older(s) : cellOf('degisti', s.who).v * against('degis', s)) * slumped(s, 0.8) : 0) },
  { id: 'birakti', name: either('You quit your job', 'İşi bıraktın'), tag: either('Quitting', 'İşi bırakmak'), sort: 'is', at: 'is', ...table('birakti', 'jolts', (w) => (w.age > 35 ? 'odunc' : 'olcum')), rate: (s) => leaving(s, false) },
  { id: 'cikarildi', name: either('You lost your job', 'İşten çıkarıldın'), tag: either('Losing your job', 'İşten çıkarılmak'), sort: 'is', hard: true, ill: true, at: 'is', ...table('cikarildi', 'jolts', (w) => (w.age > 35 ? 'odunc' : 'olcum')), rate: (s) => leaving(s, true) * slumped(s, 1.5) },
  { id: 'buldu', name: either('You found a job', 'Bir iş buldun'), tag: either('Finding a job', 'İş bulmak'), sort: 'is', at: 'yeni', base: (w) => (us(w) || w.studies ? curved(w) : cellOf('buldu', w).base), src: (w) => (us(w) || w.studies ? SOURCES.nlsy : cellOf('buldu', w).src), rate: (t) => { const s = t.over === undefined ? t : { ...t, studies: false, school: t.over }; return s.works ? 0 : (us(s.who) || s.studies ? curve('bul', s) : finds(s.who, s.job)) * (s.who.age > 62 ? 0.1 : 1) * slumped(s, 0.7) * (s.who.screen && s.who.age >= 22 && s.who.age <= 25 ? 0.86 : 1); } },
  { id: 'terfi', name: either('You moved up at work', 'İşinde yükseldin'), tag: either('A promotion', 'Terfi'), sort: 'is', at: 'is', src: 'adp', base: has('US'), rate: (s) => (s.works && !s.own ? monthly(0.089) : 0) },
  { id: 'mudur', name: either('Your manager at work changed', 'İşyerinde yöneticin değişti'), tag: either('A new manager', 'Yeni yönetici'), sort: 'is', at: 'is', src: 'baek', base: has('US'), rate: (s) => (s.works && !s.own ? 0.031 : 0) },
  { id: 'kapandi', name: either('You closed your own business', 'Kendi işini kapattın'), tag: either('Closing the business', 'İşi kapatmak'), sort: 'is', hard: true, ill: true, at: 'dukkan', ...table('kapandi', 'bed', () => 'olcum'), rate: (s) => (s.works && s.own ? (us(s.who) ? 0.0127 : cellOf('kapandi', s.who).v) * (s.slump ? 1.3 : 1) : 0) },
  { id: 'okul', name: either('You started a school or a course', 'Okula ya da bir kursa başladın'), tag: either('Starting school', 'Okula başlamak'), sort: 'is', at: 'kampus', ...table('okul', 'nlsy', (w) => (young(w) ? 'olcum' : 'odunc')), rate: (s) => (s.studies ? 0 : us(s.who) && young(s.who) ? curve('okul', s) : cellOf('okul', s.who).v * begins(s.who.land, s.month)) },
  { id: 'ara', name: either('You took a break from school', 'Okula ara verdin'), tag: either('A break from school', 'Okula ara'), sort: 'is', hard: true, at: 'kampus', ...table('ara', 'students', () => 'olcum'), /* Counted in the first year, in which most who stop do; in Türkiye over all of them. */ rate: (s) => (s.studies ? (us(s.who) ? 0.0214 : cellOf('ara', s.who).v) * (s.who.land === 'TR' || s.school < 12 ? 1 : 0.5) : 0) },
  { id: 'ev', name: either('You moved to another home in the same city', 'Aynı şehirde başka bir eve taşındın'), tag: either('A new home', 'Yeni ev'), sort: 'ev', at: 'ev', ...table('ev', 'census', (w) => (w.age >= 35 ? 'tahmin' : 'olcum')), rate: (s) => (us(s.who) ? (s.studies ? 0.0243 : s.who.age < 30 ? 0.0168 : s.who.age < 35 ? 0.01 : 0.006) : cellOf('ev', s.who).v * (s.studies ? 1.45 : 1)) },
  { id: 'sehir', name: either('You moved to another city', 'Başka bir şehre taşındın'), tag: either('Another city', 'Başka şehir'), sort: 'ev', at: 'iskele', ...table('sehir', 'census', () => 'olcum'), rate: (s) => (us(s.who) ? (s.who.age < 25 ? 0.0029 : s.who.age < 35 ? 0.0024 : 0.0012) : cellOf('sehir', s.who).v) },
  { id: 'grip', name: either('You were in bed with the flu for a week', 'Bir hafta gripten yattın'), tag: either('Flu', 'Grip'), sort: 'beden', at: 'ev', ...table('grip', 'cdc', () => 'olcum'), rate: (s) => (us(s.who) ? (s.month <= 2 || s.month === 11 ? 1 - (1 - 0.0709) ** 0.25 : 0) : cellOf('grip', s.who).v * cold(s.who.land, s.month)) },
  { id: 'kaza', name: either('You had a small accident', 'Küçük bir kaza geçirdin'), tag: either('A small accident', 'Küçük kaza'), sort: 'beden', ill: true, at: 'ev', ...plain_('kaza'), rate: (s) => cellOf('kaza', s.who).v },
  { id: 'hastane', name: either('You were in hospital', 'Hastanede yattın'), tag: either('Hospital', 'Hastane'), sort: 'beden', hard: true, ill: true, at: 'ev', ...plain_('hastane'), rate: (s) => cellOf('hastane', s.who).v },
  { id: 'tukenme', name: either('You burned out and stopped everything', 'Tükendin, her şeye ara verdin'), tag: either('Burnout', 'Tükenmek'), sort: 'beden', hard: true, ill: true, at: 'iskele', src: 'nemesis', base: has('EU'), rate: (s) => (s.who.age < 25 ? 0.0076 : 0.0036) },
  /* Close family gravely ill, 36 of a thousand British adults a year. The Australian count, four times as many, asks for any illness or injury. */
  { id: 'aile', name: either('Somebody in your family fell seriously ill', 'Ailenden biri ağır hastalandı'), tag: either('Illness in the family', 'Ailede hastalık'), sort: 'beden', hard: true, ill: true, at: 'ev', src: 'fca', base: has('GB'), rate: () => monthly(0.036) },
  { id: 'masraf', name: either('A large unexpected expense came up', 'Beklenmedik büyük bir masraf çıktı'), tag: either('An expense', 'Masraf'), sort: 'para', at: 'ev', src: 'shed', base: has('US'), rate: (s) => monthly(s.who.age < 30 ? 0.49 : s.who.age < 45 ? 0.63 : 0.65) },
  { id: 'kart', name: either('Money was taken from your card without your knowing', 'Kartından haberin olmadan para çekildi'), tag: either('Card fraud', 'Kart dolandırıcılığı'), sort: 'para', ill: true, at: 'ev', ...plain_('kart'), rate: (s) => cellOf('kart', s.who).v },
  { id: 'hirsiz', name: either('Your phone or wallet was stolen', 'Telefonun ya da cüzdanın çalındı'), tag: either('Theft', 'Hırsızlık'), sort: 'para', ill: true, at: 'kafe', ...plain_('hirsiz'), rate: (s) => cellOf('hirsiz', s.who).v },
  { id: 'ferah', name: either('Your finances clearly improved', 'Para işlerin belirgin düzeldi'), tag: either('Money eased', 'Paran rahatladı'), sort: 'para', at: 'kafe', src: 'hilda', base: has('AU'), rate: () => 0.0027 },
  { id: 'darlik', name: either('Your finances got much worse', 'Para işlerin çok kötüleşti'), tag: either('Money trouble', 'Para sıkıntısı'), sort: 'para', hard: true, ill: true, at: 'ev', src: 'hilda', base: has('AU'), rate: (s) => 0.0025 * (s.slump ? 1.5 : 1) },
  { id: 'arac', name: either('AI changed a part of your work', 'Yapay zekâ işinin bir parçasını değiştirdi'), tag: either('AI', 'Yapay zekâ'), sort: 'dis', at: 'is', base: guess, src: (w) => cellOf(w.screen ? 'ekran' : 'eller', w).src, rate: (s) => (!s.works && !s.studies ? 0 : cellOf(s.who.screen ? 'ekran' : 'eller', s.who).v) },
  { id: 'rakip', name: either('One more person came out doing what you do', 'Senin işini yapan biri daha çıktı'), tag: either('A rival', 'Rakip'), sort: 'dis', at: 'dukkan', src: 'biz', base: guess, rate: (s) => (s.works && s.own ? 0.05 : 0) },
  { id: 'kural', name: either('A rule for foreigners changed, and it touched you', 'Yabancılar için bir kural değişti, sana da değdi'), tag: either('A rule changed', 'Kural değişti'), sort: 'dis', at: 'sahne', src: 'biz', base: guess, rate: (s) => (s.who.abroad ? 0.034 : 0) },
  { id: 'durgun', name: either('The economy slowed down in the country you live in', 'Yaşadığın ülkede ekonomi durgunlaştı'), tag: either('Recession', 'Durgunluk'), sort: 'dis', at: 'sahne', ...plain_('durgun'), rate: (s) => (s.slump ? 0 : cellOf('durgun', s.who).v) },
  { id: 'kur', name: either('The lira lost value sharply within a month', 'Lira bir ayda sert değer kaybetti'), tag: either('Exchange rate jump', 'Kur sıçradı'), sort: 'dis', at: 'sahne', src: 'ecb', base: () => 'olcum', rate: (s) => (s.who.land === 'TR' ? LIRA / 1e5 : 0) },
  { id: 'deprem', name: either('There was a strong earthquake where you live', 'Yaşadığın yerde güçlü bir deprem oldu'), tag: either('Earthquake', 'Deprem'), sort: 'dis', hard: true, ill: true, at: 'ev', src: 'usgs', base: () => 'olcum', rate: (s) => s.who.quake ?? 0 },
];
export const AT = Object.fromEntries(KINDS.map((k, i) => [k.id, i])) as Record<string, number>;
/** What a world of theirs may hold at all: nobody without work is let go, and nobody with somebody meets a new love. */
export const may = (w: Who): Kind[] => { const some = (x: Partial<State>) => ({ who: w, works: w.works, own: w.own, studies: w.studies, love: w.love, month: 0, job: 14, school: 18, couple: 30, moved: LONG, left: LONG, hired: LONG, switched: LONG, let: LONG, slump: false, ...x }); return KINDS.filter((k) => [some({}), some({ works: false }), some({ works: true }), some({ month: 6 })].some((s) => k.rate(s) > 0)); };

const EUROPE = 'belcika portekiz avusturya isvicre danimarka isvec norvec finlandiya irlanda cekya macaristan romanya bulgaristan yunanistan hirvatistan slovenya slovakya litvanya letonya estonya luksemburg malta kibris belgium portugal austria switzerland denmark sweden norway finland ireland czechia hungary romania bulgaria greece croatia slovenia slovakia lithuania latvia estonia luxembourg cyprus'.split(' ');
const OWN: [Land, RegExp][] = [['TR', /^(turkiye|turkey)/], ['GB', /(ingiltere|britanya|birlesik krallik|iskocya|galler|england|united kingdom|britain|scotland|wales|^uk$)/], ['US', /(amerika|birlesik devletler|united states|^abd$|^usa?$)/], ['AU', /(avustralya|australia)/], ['DE', /^(almanya|germany|deutschland)$/], ['NL', /^(hollanda|netherlands|the netherlands|holland)$/], ['FR', /^(fransa|france)$/], ['ES', /^(ispanya|spain|espana)$/], ['IT', /^(italya|italy|italia)$/], ['PL', /^(polonya|poland|polska)$/], ['CA', /^(kanada|canada)$/], ['BR', /^(brezilya|brazil|brasil)$/], ['IN', /^(hindistan|india)$/]];
const flat = (said: string) => said.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-z ]/g, '').trim();
/** The country, as it was said, for the numbers that are kept by country. */
export function landOf(said: string): Land { const s = flat(said); return OWN.find(([, is]) => is.test(s))?.[0] ?? (EUROPE.includes(s) ? 'EU' : ''); }
/** How often the ground shakes hard near the middle of that province; nothing for a town that is not one of the 81. */
export function quakeOf(city: string): number | undefined { const s = flat(city); if (!s) return undefined; const x = QUAKES.find(([, all]) => all.split(' ').some((n) => flat(n) === s)); return x && x[0] / 1e5; }
