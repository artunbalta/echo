/**
 * What the desk makes of a life told in pieces (C142): who is in it now, where it is lived, what is left
 * undone, what does this one person good, and from that ONE suggestion a visit, with the reason in their
 * own record. Pure and local: no text leaves, nothing is written by a model here. A model only turns a
 * diary entry into a `Reading` (`reading.ts`); everything after that can be recounted by hand.
 *
 * Memory fades toward what is true of people in general, so somebody who changes is followed, not
 * remembered. A person who has left, a place that has shut and a job done are never suggested again.
 */
import { either, locale, tongue } from './tongue';
export const ACTS = {
  kosu: either('running', 'koşu'), yuruyus: either('walking', 'yürüyüş'), yuzme: either('swimming', 'yüzme'), salon: either('the gym', 'spor salonu'), halisaha: either('football', 'halı saha'), bisiklet: either('cycling', 'bisiklet'), gitar: either('guitar', 'gitar'), kitap: either('books', 'kitap'),
  dizi: either('series or films', 'dizi veya film'), oyun: either('computer games', 'bilgisayar oyunu'), yemek: either('cooking', 'yemek yapma'), konser: either('concerts', 'konser'), gezi: either('trips out of town', 'şehir dışı gezi'), bulusma: either('meeting up', 'buluşma'), aile: either('time with family', 'aileyle vakit'),
  telefon: either('phone calls', 'telefon'), icki: either('nights out', 'gece dışarı çıkma'), gec: either('working late', 'geç saate kadar çalışma'), uyku: either('early nights', 'erken yatma'),
} as const;
export type Act = keyof typeof ACTS;
export const TOPICS = { ekis: either('extra work', 'ek iş'), borc: either('lending money', 'borç verme'), mesai: either('working weekends', 'hafta sonu mesaisi'), sunum: either('giving a talk', 'sunum yapma') } as const;
export type Topic = keyof typeof TOPICS;
export const NEWS = [
  'tanistim', 'sevgili_olduk', 'evlendik', 'dogdu', 'sahiplendim', 'tasindi', 'kustuk', 'baristik', 'ayrildik', 'oldu', 'hastalandi', 'iyilesti',
  'tasindim', 'ise_basladim', 'isten_ayrildim', 'sakatlandim', 'iyilestim', 'hastalandim', 'kapandi', 'yeni_yer',
] as const;
export type News = { kim: string; ne: (typeof NEWS)[number]; yer?: string };
export type Reading = {
  mood: number;
  acts: { a: Act; who: string[]; place?: string; felt?: number }[];
  todo: { text: string; who?: string }[];
  done: string[];
  news: News[];
  topics: { topic: Topic; state: 'dusunuyor' | 'evet' | 'hayir' }[];
};
export type Intro = {
  city: string;
  people: { name: string; role: string; city?: string }[];
  places: { name: string; kind: string }[];
  acts: Act[];
};
export type Advice = {
  id: string; day: number; kind: 'yap' | 'ara' | 'bitir' | 'dur' | 'karar' | 'sor';
  act?: Act; who?: string; place?: string; text?: string; topic?: Topic; say?: 'evet' | 'hayir'; about?: About;
  line: string; why: string; worth: number;
};
/** What a question is about: something they told and left open, or somebody gone quiet who never used to be. */
export type About = 'kustuk' | 'ayrildik' | 'oldu' | 'hastalandi' | 'sakatlandim' | 'ise_basladim' | 'tasindim' | 'tasindi' | 'dogdu' | 'teklif' | 'sessiz' | 'keyif';
/** What came back: a fact, "all is well", or "not now". Silence is an answer too, but it is not sent. */
export type Reply = { news?: News[]; topics?: Reading['topics']; well?: boolean; refused?: boolean; /** They have been seeing each other, doing it, all along. */ idle?: boolean };
type Thread = { about: About; who?: string; yer?: string; topic?: Topic; day: number; last: number; asked: number };
/** How often something turns up in what they write, counted on their own pages and slowly forgotten. `pace` is how it stood the last time it did. */
type Beat = { n: number; t: number; last: number; pace: number; all: number };
export type Known = { name: string; role: string; city: string; state: 'var' | 'uzakta' | 'gitti'; why?: string; since: number; last: number; times: number; well?: number };
export type Spot = { name: string; kind: string; city: string; since: number; last: number; shut?: number };
type Todo = { text: string; who?: string; day: number; nudged: number; last: number; done?: boolean };

/** Common sense, in round numbers, before the first word. */
const GENERAL: Record<Act, number> = {
  kosu: 0.3, yuruyus: 0.3, yuzme: 0.3, salon: 0.2, halisaha: 0.3, bisiklet: 0.3, gitar: 0.2, kitap: 0.2, dizi: 0, oyun: 0, yemek: 0.2,
  konser: 0.3, gezi: 0.4, bulusma: 0.3, aile: 0.2, telefon: 0.1, icki: 0, gec: -0.3, uyku: 0.2,
};
const EFFORT: Partial<Record<Act, number>> = { kosu: 0.8, salon: 0.8, halisaha: 0.9, bisiklet: 0.7, yuzme: 0.7, gezi: 0.6, konser: 0.4 };
/** Nobody goes away every third day, whoever with. Days left between two of a kind. */
const REST_BETWEEN: Partial<Record<Act, number>> = { gezi: 24, konser: 14, icki: 10, halisaha: 7 };
const SPORT: Act[] = ['kosu', 'halisaha', 'bisiklet', 'salon', 'yuzme'];
const KNEE: Act[] = ['kosu', 'halisaha', 'bisiklet', 'salon'];
const WITH: Act[] = ['bulusma', 'telefon', 'aile', 'halisaha', 'konser', 'icki', 'yuruyus', 'gezi'];
const KIN = ['anne', 'baba', 'kardes'];
export const CITIES = 'adana ankara antalya aydin balikesir bursa canakkale denizli diyarbakir edirne erzurum eskisehir gaziantep hatay istanbul izmir kayseri kocaeli konya malatya manisa mersin mugla ordu sakarya samsun sivas trabzon urfa van zonguldak berlin londra paris amsterdam'.split(' ');
export const plain = (s: string) =>
  s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i').replace(/['’].*$/, '').replace(/[^\p{L}\d ]+/gu, ' ').replace(/\s+/g, ' ').trim();
export const isCity = (s?: string) => !!s && CITIES.includes(plain(s).split(' ')[0]);
const stems = (s: string) => plain(s.replace(/['’]/g, ' ')).split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, 5));
/** Two ways of saying the same errand. */
export function same(a: string, b: string) {
  const x = stems(a), y = stems(b), n = x.filter((w) => y.includes(w)).length;
  return n / Math.max(1, Math.min(x.length, y.length)) >= 0.5 && n >= Math.min(2, x.length, y.length);
}

// ── Turkish endings, so a name is not left bare ───────────────────────────────────────
const back = (w: string) => 'aıou'.includes([...w.toLocaleLowerCase('tr-TR').replace(/â/g, 'a')].reverse().find((c) => 'aeıioöuü'.includes(c)) ?? 'e');
const lastVowel = (w: string) => [...w.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aeıioöuü'.includes(c)) ?? 'e';
const open = (w: string) => 'aeıioöuü'.includes(w.toLocaleLowerCase('tr-TR').at(-1)!);
const own = (w: string) => /^(Annem|Babam|Kardeşim|Ablam|Abim|Teyzem|Dayım|Amcam|Halam)$/.test(w);
const you = (w: string) => (own(w) ? w.slice(0, -1) + 'n' : w); // "Annem" in their mouth is "annen" in ours
const tick = (w: string) => (own(w) ? '' : '’');
const nm = (w: string) => (own(w) ? you(w).toLocaleLowerCase('tr-TR') : w);
export const acc = (w: string) => nm(w) + tick(w) + (open(w) ? 'y' : '') + ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' } as Record<string, string>)[lastVowel(w)];
export const wit = (w: string) => nm(w) + tick(w) + (open(w) ? 'y' : '') + (back(w) ? 'la' : 'le');
export const gen = (w: string) => nm(w) + tick(w) + (open(w) ? 'n' : '') + ({ a: 'ın', ı: 'ın', o: 'un', u: 'un', e: 'in', i: 'in', ö: 'ün', ü: 'ün' } as Record<string, string>)[lastVowel(w)];
const cap = (s: string) => s[0].toLocaleUpperCase(locale()) + s.slice(1), some = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
const span = (days: number) => either('for ' + ago(days), days < 14 ? days + ' gündür' : days < 60 ? Math.round(days / 7) + ' haftadır' : Math.round(days / 30.4) + ' aydır');
const ago = (days: number) => either(days < 14 ? some(days, 'day') : days < 60 ? some(Math.round(days / 7), 'week') : some(Math.round(days / 30.4), 'month'), days < 14 ? days + ' gün' : days < 60 ? Math.round(days / 7) + ' hafta' : Math.round(days / 30.4) + ' ay');

const along = (w?: string) => (w ? ' with ' + nm(w) : ''), DO: Record<Act, (who?: string, place?: string) => string> = tongue() === 'en' ? {
  kosu: (_w, p) => (p ? 'Go for a run around ' + p : 'Go for a run'), yuruyus: (w, p) => 'Take a walk' + along(w) + (p ? ' around ' + p : ''), yuzme: (_w, p) => 'Go for a swim' + (p ? ': ' + p : ''), salon: (_w, p) => 'Go to the gym' + (p ? ': ' + p : ''), halisaha: (w) => 'Set up a game of football' + along(w),
  bisiklet: () => 'Go for a ride', gitar: () => 'Pick up the guitar', kitap: () => 'Open your book tonight', dizi: () => 'Put on a series', oyun: () => 'Play something for a while', yemek: () => 'Cook for yourself tonight', konser: (w) => 'Go to a concert' + along(w), gezi: (w) => 'Get out of town at the weekend' + along(w),
  bulusma: (w, p) => 'Meet up with ' + (w ? nm(w) : 'a friend') + (p ? ': ' + p : ''), aile: (w) => 'Have a meal with ' + (w ? nm(w) : 'your family'), telefon: (w) => 'Call ' + (w ? nm(w) : 'somebody'), icki: (w) => 'Go out one evening' + along(w), gec: () => '', uyku: () => 'Go to bed early tonight',
} : {
  kosu: (_w, p) => (p ? p + ' tarafında koş' : 'Koşuya çık'), yuruyus: (w, p) => (w ? cap(wit(w)) + ' ' : p ? p + ' tarafında ' : 'Kısa bir ') + (w && p ? p + ' tarafında ' : '') + (w ? 'yürüyün' : p ? 'yürü' : 'yürüyüş yap'),
  yuzme: (_w, p) => (p ? 'Yüzmeye git: ' + p : 'Yüzmeye git'), salon: (_w, p) => (p ? 'Spora git: ' + p : 'Spora git'), halisaha: (w) => (w ? cap(wit(w)) + ' halı saha ayarla' : 'Halı saha ayarla'),
  bisiklet: () => 'Bisiklete bin', gitar: () => 'Gitarı eline al', kitap: () => 'Bu akşam kitabını aç', dizi: () => 'Bir dizi aç', oyun: () => 'Biraz oyun oyna', yemek: () => 'Bu akşam kendin pişir',
  konser: (w) => (w ? cap(wit(w)) + ' bir konsere gidin' : 'Bir konsere git'), gezi: (w) => (w ? cap(wit(w)) + ' hafta sonu şehirden çıkın' : 'Hafta sonu şehirden çık'),
  bulusma: (w, p) => (w ? cap(wit(w)) + ' buluş' : 'Bir arkadaşınla buluş') + (p ? ': ' + p : ''), aile: (w) => (w ? cap(wit(w)) + ' bir yemek ye' : 'Ailenle bir yemek ye'),
  telefon: (w) => (w ? cap(acc(w)) + ' ara' : 'Birini ara'), icki: (w) => (w ? cap(wit(w)) + ' bir akşam dışarı çık' : 'Bir akşam dışarı çık'), gec: () => '', uyku: () => 'Bu gece erken yat',
};
const DID: Record<Act, string> = tongue() === 'en' ? { kosu: 'you ran', yuruyus: 'you walked', yuzme: 'you swam', salon: 'you went to the gym', halisaha: 'you played football', bisiklet: 'you cycled', gitar: 'you played the guitar', kitap: 'you read', dizi: 'you watched a series', oyun: 'you played a game', yemek: 'you cooked', konser: 'you went to a concert', gezi: 'you went on a trip', bulusma: 'you met people', aile: 'you were with family', telefon: 'you talked on the phone', icki: 'you went out at night', gec: 'you worked late', uyku: 'you went to bed early' } : {
  kosu: 'Koştuğunu', yuruyus: 'Yürüdüğünü', yuzme: 'Yüzdüğünü', salon: 'Spora gittiğini', halisaha: 'Maç yaptığını', bisiklet: 'Bisiklete bindiğini', gitar: 'Gitar çaldığını', kitap: 'Kitap okuduğunu', dizi: 'Dizi izlediğini',
  oyun: 'Oyun oynadığını', yemek: 'Yemek yaptığını', konser: 'Konsere gittiğini', gezi: 'Gezdiğini', bulusma: 'Birileriyle buluştuğunu', aile: 'Ailenle olduğunu', telefon: 'Telefonda konuştuğunu', icki: 'Gece çıktığını', gec: 'Geç çalıştığını', uyku: 'Erken yattığını',
};

/** Days left alone before the first question, for want of knowing them. Every answer and every silence moves it (`patience`). */
const WAIT: Partial<Record<About, number>> = { kustuk: 9, ayrildik: 9, oldu: 10, hastalandi: 5, sakatlandim: 20, ise_basladim: 16, tasindim: 16, tasindi: 24, dogdu: 14, teklif: 8 };
const MATTERS: Record<About, number> = { hastalandi: 1, oldu: 0.95, ayrildik: 0.9, kustuk: 0.9, keyif: 0.8, sessiz: 0.75, dogdu: 0.55, sakatlandim: 0.6, ise_basladim: 0.6, teklif: 0.55, tasindim: 0.5, tasindi: 0.45 };
export const from = (w: string) => nm(w) + tick(w) + ('çfhkpsşt'.includes(nm(w).at(-1)!) ? 't' : 'd') + (back(w) ? 'an' : 'en');
export const toward = (w: string) => nm(w) + tick(w) + (open(w) ? 'y' : '') + (back(w) ? 'a' : 'e');

type Row = { day: number; mood: number; acts: Act[]; who: string[]; ill: boolean; felt: Partial<Record<Act, number>> };
/** Months of memory, and how much the unknown is worth trying. Chosen on practice lives; anything near these does as well. */
const tune = { half: 300, explore: 0 };
export const TUNE = tune;

export class Memory {
  city = ''; people = new Map<string, Known>(); places = new Map<string, Spot>(); todos: Todo[] = []; rows: Row[] = [];
  private names: string[] = [];
  private A: number[][] = []; private b: number[] = []; private A0: number[] = []; private m0: number[] = [];
  private asked = new Map<string, { yes: number; no: number }>(); private given: (Advice & { verdict?: 'yaptim' | 'hayir'; settled?: boolean })[] = [];
  private often = new Map<Act, number>(); private clock = 0; private hurtAt = -999; private hurt = false; private illAt = -999; private late: number[] = [];
  private jolt = 0; private told = new Map<string, number>(); private movedAt = -999; private apart = new Map<string, number>(); private offers = new Map<Topic, number>(); private took: { topic: Topic; day: number }[] = [];

  /** Off only to see what asking is worth (`research/five-years`). */
  asks = true;
  /** Their own habits, learned from what they do and nothing else: who and what turns up, and how often. */
  private beats = new Map<string, Beat>(); private ear = 0; private threads: Thread[] = []; private patience = new Map<string, number>(); private askedAt = -99;

  constructor(intro?: Intro) {
    this.slot('taban', 3.3, 4); this.slot('kis', 0, 12); this.slot('olay', 0.6, 8);
    for (const a of Object.keys(ACTS) as Act[]) this.slot('is/' + a, GENERAL[a], 7);
    for (const t of Object.keys(TOPICS) as Topic[]) this.slot('teklif/' + t, 0, 9);
    if (!intro) return;
    this.city = intro.city;
    for (const p of intro.people) this.person(p.name, p.role, 0, p.city || this.city);
    for (const p of intro.places) this.place(p.name, p.kind, 0);
    for (const a of intro.acts) this.often.set(a, 0.6);
  }

  // ── a small regression that forgets ─────────────────────────────────────────────────
  private slot(name: string, mean: number, weight: number) {
    let i = this.names.indexOf(name);
    if (i >= 0) return i;
    i = this.names.push(name) - 1;
    for (const row of this.A) row.push(0);
    this.A.push(Array(i + 1).fill(0)); this.A[i][i] = weight; this.b.push(weight * mean); this.A0.push(weight); this.m0.push(mean);
    return i;
  }
  private fade(day: number) {
    const gone = Math.max(0, day - this.clock), k = 0.5 ** (gone / tune.half);
    this.clock = day; this.jolt *= 0.97 ** gone;
    for (let i = 0; i < this.b.length; i++) {
      for (let j = 0; j < this.b.length; j++) this.A[i][j] *= k;
      this.A[i][i] += (1 - k) * this.A0[i]; this.b[i] = k * this.b[i] + (1 - k) * this.A0[i] * this.m0[i];
    }
    for (const v of this.asked.values()) { v.yes *= k; v.no *= k; }
    for (const [a, v] of this.often) this.often.set(a, v * 0.988 ** gone);
  }
  private learn(x: [number, number][], y: number, w = 1) {
    for (const [i, a] of x) { this.b[i] += w * a * y; for (const [j, c] of x) this.A[i][j] += w * a * c; }
  }
  private solved?: { mean: number[]; sd: number[] };
  private solve() {
    if (this.solved) return this.solved;
    const n = this.b.length, L = this.A.map((r) => r.slice());
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < j; k++) for (let i = j; i < n; i++) L[i][j] -= L[i][k] * L[j][k];
      const d = Math.sqrt(Math.max(1e-9, L[j][j])); for (let i = j; i < n; i++) L[i][j] /= d;
    }
    const inv = (e: number[]) => { const y = e.slice(); for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) y[i] -= L[i][k] * y[k]; y[i] /= L[i][i]; } return y; };
    const y = inv(this.b); for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) y[i] -= L[k][i] * y[k]; y[i] /= L[i][i]; }
    const sd = this.b.map((_, i) => { const e = Array(n).fill(0); e[i] = 1; return 0.55 * Math.sqrt(inv(e).reduce((s, v) => s + v * v, 0)); });
    return (this.solved = { mean: y, sd });
  }
  /** What something is thought to do for this person, and how sure that is. */
  sense(name: string) { const i = this.names.indexOf(name), s = this.solve(); return i < 0 ? { mean: 0, sd: 0.4 } : { mean: s.mean[i], sd: s.sd[i] }; }

  // ── who and where ───────────────────────────────────────────────────────────────────
  who(name: string): Known | undefined {
    const k = plain(name); if (!k) return;
    return this.people.get(k) ?? [...this.people.entries()].find(([x]) => x.startsWith(k + ' ') || k.startsWith(x + ' '))?.[1];
  }
  private person(name: string, role: string, day: number, city = this.city) {
    const had = this.who(name); if (had) return had;
    const p: Known = { name: name.replace(/['’].*$/, '').trim(), role, city, state: city && this.city && plain(city) !== plain(this.city) ? 'uzakta' : 'var', since: day, last: day, times: 0 };
    this.people.set(plain(name), p); this.slot('kisi/' + plain(p.name), role === 'sevgili' ? 0.2 : role === 'is' ? 0 : 0.08, 9);
    return p;
  }
  private place(name: string, kind: string, day: number) {
    const k = plain(name); if (k.length < 3 || isCity(name)) return;
    // "Moda Spor" and "Moda Spor salonu" are one place.
    const had = this.places.get(k) ?? [...this.places.entries()].find(([x, s]) => !s.shut && s.kind === kind && (x.startsWith(k + ' ') || k.startsWith(x + ' ')))?.[1]; if (had) { had.last = day; return had; }
    const s: Spot = { name: name.trim(), kind, city: this.city, since: day, last: day }; this.places.set(k, s); return s;
  }
  private leave(p: Known | undefined, why: string, day: number) { if (p) { p.state = 'gitti'; p.why = why; p.last = day; } }
  private hear(n: News, day: number) {
    const p = n.kim && plain(n.kim) !== 'ben' ? this.who(n.kim) : undefined;
    // A big thing is told again for weeks. It is news once.
    const key = n.ne + '/' + plain(n.kim) + '/' + plain(n.yer ?? ''), fresh = day - (this.told.get(key) ?? -999) > 120;
    this.told.set(key, day);
    const bump = (x: number) => { if (fresh) this.jolt = Math.max(-1.5, Math.min(1.5, this.jolt + x)); };
    if (p) for (const t of this.threads) if (t.who === p.name) t.last = day;
    if (!fresh && n.ne !== 'kapandi') return;
    if (p && ['kustuk', 'ayrildik', 'oldu', 'hastalandi', 'tasindi'].includes(n.ne)) { if (n.ne === 'oldu') this.close((t) => t.who === p.name); this.open(n.ne as About, day, { who: p.name }); }
    if (['sakatlandim', 'ise_basladim', 'tasindim'].includes(n.ne)) this.open(n.ne as About, day, { yer: n.yer });
    if (n.ne === 'dogdu' && n.kim && plain(n.kim) !== 'ben') this.open('dogdu', day, { who: n.kim });
    if (p && ['baristik', 'iyilesti'].includes(n.ne)) this.close((t) => t.who === p.name); if (n.ne === 'iyilestim') this.close((t) => t.about === 'sakatlandim');
    // Somebody new has to have a name: "I got a cat" once brought in a cat called "me".
    if (['tanistim', 'sevgili_olduk', 'evlendik', 'dogdu', 'sahiplendim'].includes(n.ne) && (!plain(n.kim) || plain(n.kim) === 'ben')) return bump(n.ne === 'dogdu' || n.ne === 'evlendik' ? 0.7 : n.ne === 'sevgili_olduk' ? 0.6 : n.ne === 'sahiplendim' ? 0.3 : 0);
    switch (n.ne) {
      case 'tanistim': this.person(n.kim, n.yer && this.places.get(plain(n.yer))?.kind === 'is' ? 'is' : 'arkadas', day); break;
      case 'sevgili_olduk': { const q = this.person(n.kim, 'sevgili', day); q.role = 'sevgili'; q.state = 'var'; bump(0.6); break; }
      case 'evlendik': { const q = this.person(n.kim, 'es', day); q.role = 'es'; q.state = 'var'; q.city = this.city; this.close((t) => t.who === q.name && t.about === 'tasindi'); bump(0.7); break; }
      case 'dogdu': if (n.kim) this.person(n.kim, 'bebek', day); bump(0.7); break;
      case 'sahiplendim': if (n.kim) this.person(n.kim, 'kedi', day); bump(0.3); break;
      case 'tasindi': if (p && n.yer) { p.city = n.yer; p.state = plain(n.yer) === plain(this.city) ? 'var' : 'uzakta'; } else if (p) p.state = 'uzakta'; bump(-0.2); break;
      case 'kustuk': this.leave(p, 'küstünüz', day); bump(-0.5); break;
      case 'ayrildik': this.leave(p, 'ayrıldınız', day); bump(-1); break;
      case 'oldu': this.leave(p, 'öldü', day); bump(-1.3); break;
      case 'baristik': if (p && p.why !== 'öldü') { p.state = 'var'; p.why = undefined; } break;
      case 'hastalandi': bump(-0.6); break;
      case 'iyilesti': bump(0.4); break;
      case 'tasindim':
        if (isCity(n.yer) && plain(n.yer!) !== plain(this.city)) {
          for (const s of this.places.values()) if (!s.shut) s.shut = day;
          const love = [...this.people.values()].find((x) => x.role === 'sevgili' || x.role === 'es');
          this.city = n.yer!.replace(/['’].*$/, ''); this.movedAt = day; this.apart.clear();
          for (const q of this.people.values()) if (q.state !== 'gitti') q.state = q.role === 'es' || q.role === 'bebek' || q.role === 'kedi' || plain(q.city) === plain(this.city) ? 'var' : 'uzakta';
          if (love && love.role === 'es') love.city = this.city;
        } else if (n.yer) { for (const s of this.places.values()) if (s.kind === 'ev' && !s.shut) s.shut = day; this.place(n.yer, 'ev', day); }
        break;
      case 'isten_ayrildim':
        for (const s of this.places.values()) if (s.kind === 'is' && !s.shut) s.shut = day;
        for (const q of this.people.values()) if (q.role === 'is' && q.state !== 'gitti') this.leave(q, 'eski iş', day);
        break;
      case 'ise_basladim':
        for (const s of this.places.values()) if (s.kind === 'is' && !s.shut && plain(s.name) !== plain(n.yer ?? '')) s.shut = day;
        if (n.yer) this.place(n.yer, 'is', day); bump(0.4); break;
      case 'sakatlandim': this.hurt = true; this.hurtAt = day; bump(-0.4); break;
      case 'iyilestim': this.hurt = false; break;
      case 'hastalandim': this.illAt = day; break;
      case 'kapandi': { const s = this.places.get(plain(n.yer || n.kim)); if (s) s.shut = day; break; }
      case 'yeni_yer': if (n.yer || n.kim) this.place(n.yer || n.kim, /havuz/i.test(n.yer || n.kim) ? 'havuz' : /spor/i.test(n.yer || n.kim) ? 'salon' : 'kafe', day); break;
    }
  }

  // ── their rhythm ────────────────────────────────────────────────────────────────────
  private beat(k: string) { let b = this.beats.get(k); if (!b) this.beats.set(k, (b = { n: 0, t: 0, last: this.ear, pace: 0, all: 0 })); return b; }
  /** An entry covers a few days however long they were away, so weeks without writing are not read as somebody's absence. */
  private count(gap: number, seen: Set<string>) {
    const heard = Math.min(gap, 6), k = 0.5 ** (heard / 150); this.ear += heard;
    for (const s of seen) this.beat(s);
    for (const [name, b] of this.beats) { b.n *= k; b.t = b.t * k + heard; if (seen.has(name)) { b.n++; b.all++; b.last = this.ear; b.pace = b.n / (b.t + 12); } }
  }
  /** How many times they would have turned up by now, had nothing changed. Above four it is hardly an accident; how far above is learned from what they answer. */
  private missed(k: string) { const b = this.beats.get(k); return b && b.all > 3 ? b.pace * (this.ear - b.last) : 0; }
  private odd(p: Known) { return this.missed('kisi/' + plain(p.name)) > 4 * (this.patience.get('sessiz') ?? 1) && !(p.well !== undefined && p.well >= p.last); }
  /** What the next entry will hold, from their rhythm alone: the chance of every act and every person. */
  expect(gap = 3): { key: string; name: string; p: number }[] {
    const heard = Math.min(gap, 6), out: { key: string; name: string; p: number }[] = [];
    const chance = (k: string, prior: number) => { const b = this.beats.get(k) ?? { n: 0, t: 0 }; return 1 - Math.exp(-((b.n + 20 * prior) / (b.t + 20)) * heard); };
    for (const a of Object.keys(ACTS) as Act[]) out.push({ key: 'is/' + a, name: ACTS[a], p: chance('is/' + a, (this.often.get(a) ?? 0) > 0.3 ? 0.06 : 0.025) });
    for (const p of this.people.values()) if (p.state !== 'gitti' && p.role !== 'kedi') out.push({ key: 'kisi/' + plain(p.name), name: p.name, p: chance('kisi/' + plain(p.name), p.role === 'sevgili' || p.role === 'es' ? 0.07 : 0.02) });
    return out.sort((a, b) => b.p - a.p);
  }

  // ── asking ──────────────────────────────────────────────────────────────────────────
  private open(about: About, day: number, o: { who?: string; yer?: string; topic?: Topic } = {}) {
    const had = this.threads.find((t) => t.about === about && t.who === o.who && t.topic === o.topic); if (had) { had.last = day; return; }
    this.threads.push({ about, day, last: day, asked: 0, ...o });
  }
  private close(match: (t: Thread) => boolean) { this.threads = this.threads.filter((t) => !match(t)); }
  /** One thing worth asking after, or nothing. What they told and left hanging, and what has gone quiet against their own habit. */
  ask(day: number): Advice | null {
    if (day - this.askedAt < 8) return null;
    const out: { q: Omit<Advice, 'id' | 'day' | 'worth' | 'kind'>; w: number; t?: Thread }[] = [], since = (d: number) => either('you wrote it ' + ago(day - d) + ' ago', ago(day - d) + ' önce yazmıştın');
    const per = (b: Beat) => { const m = b.pace * 30; return either(m >= 6 ? some(Math.round(m / 4.3), 'time') + ' a week' : m >= 1.5 ? some(Math.round(m), 'time') + ' a month' : 'now and then', m >= 6 ? 'Haftada ' + Math.round(m / 4.3) + ' kez' : m >= 1.5 ? 'Ayda ' + Math.round(m) + ' kez' : 'Ara sıra'); };
    const add = (about: About, line: string, why: string, k: number, o: Partial<Advice> = {}, t?: Thread) => !this.given.some((g) => g.about === about && g.who === o.who && day - g.day < (about === 'keyif' ? 60 : 30)) && out.push({ q: { about, line, why, ...o }, w: MATTERS[about] * k * this.chance('sor/' + about, 0.6, 2) * this.stale((g) => g.kind === 'sor' && g.about === about && g.who === o.who, day), t });
    for (const t of this.threads) {
      const wait = WAIT[t.about]! * (this.patience.get(t.about) ?? 1) * (t.asked ? 4 : 1);
      if (t.asked > 1 || day - t.last < wait || day - t.day > 170) continue;
      const w = t.who, quiet = since(t.day) + (day - t.last > 20 || t.last === t.day ? either(', and nothing about it since.', ', sonra hiç söz etmedin.') : '.'), k = Math.min(1, 0.7 + (day - t.last) / 90);
      const long = ago(day - t.day), line = { kustuk: () => either('You and ' + nm(w!) + ' had fallen out. How are things now?', cap(wit(w!)) + ' küsmüştünüz. Aranız nasıl?'), ayrildik: () => either('It has been ' + long + ' since you and ' + nm(w!) + ' broke up. How are you?', cap(from(w!)) + ' ayrılalı ' + long + ' oldu. Nasılsın?'), oldu: () => either('It has been ' + long + ' since you lost ' + nm(w!) + '. How are you?', cap(acc(w!)) + ' kaybedeli ' + long + ' oldu. Nasılsın?'), hastalandi: () => either('How is ' + nm(w!) + ' now?', cap(nm(w!)) + ' nasıl oldu?'), sakatlandim: () => either('How is your injury?', 'Sakatlığın nasıl oldu?'), ise_basladim: () => (t.yer ? either('How is it going at ' + t.yer + '?', t.yer + ' nasıl gidiyor?') : either('How is the new job going?', 'Yeni iş nasıl gidiyor?')), tasindim: () => (isCity(t.yer) ? either('Have you settled into ' + nm(t.yer!) + '?', cap(toward(t.yer!)) + ' alışabildin mi?') : either('Have you settled into the new home?', 'Yeni eve alışabildin mi?')), tasindi: () => either('It has been ' + long + ' since ' + nm(w!) + ' left. Do you talk?', cap(nm(w!)) + ' gideli ' + long + ' oldu. Konuşuyor musunuz?'), dogdu: () => either('How is ' + nm(w!) + '?', cap(nm(w!)) + ' nasıl?'), teklif: () => either('What became of ' + TOPICS[t.topic!] + '?', cap(TOPICS[t.topic!]) + ' konusu ne oldu?') }[t.about as 'kustuk']();
      add(t.about, line, cap(quiet), k, { who: w, topic: t.topic }, t);
    }
    for (const p of this.people.values()) {
      if (p.state === 'gitti' || ['bebek', 'kedi', 'yegen'].includes(p.role) || !this.odd(p)) continue;
      const b = this.beats.get('kisi/' + plain(p.name))!, near = { sevgili: 1.3, es: 1.3, anne: 1.1, baba: 1.1, kardes: 1 }[p.role] ?? (p.role === 'is' ? 0.6 : 0.95);
      add('sessiz', either(p.role === 'sevgili' || p.role === 'es' ? 'How are things with ' + nm(p.name) + '?' : 'You have not seen ' + nm(p.name) + ' for quite a while. Are you two all right?', p.role === 'sevgili' || p.role === 'es' ? cap(wit(p.name)) + ' aranız nasıl?' : cap(wit(p.name)) + ' bayağıdır görüşmedin. İyi misiniz?'), either('The name used to come up ' + per(b) + ', and has not ' + span(day - p.last) + '.', per(b) + ' adı geçerdi, ' + span(day - p.last) + ' yok.'), near * Math.min(1, this.missed('kisi/' + plain(p.name)) / 5), { who: p.name });
    }
    const late = this.rows.slice(-4), before = this.rows.slice(-34, -4), avg = (x: Row[]) => x.reduce((s, v) => s + v.mood, 0) / Math.max(1, x.length);
    if (before.length > 11) { const m = avg(before), sd = Math.sqrt(before.reduce((s, v) => s + (v.mood - m) ** 2, 0) / before.length) + 0.3, drop = (m - avg(late)) / (sd / 2); if (drop > 2.2) add('keyif', either('You have seemed low for a while. What happened?', 'Bir süredir keyfin yok gibi. Ne oldu?'), either('The last four things you wrote are clearly lower than usual.', 'Son dört yazın her zamankinden belirgin düşük.'), Math.min(1, drop / 4)); }
    const best = out.sort((a, b) => b.w - a.w)[0]; if (!best || best.w < 0.2) return null;
    if (best.t) { best.t.asked++; best.t.last = day; } this.askedAt = day;
    const g: Advice = { id: 's' + day, day, kind: 'sor', ...best.q, worth: best.w }; this.given.push(g); return g;
  }
  /** What they said back. It is told news like any other, and it teaches when they like to be asked. */
  answered(id: string, day: number, r: Reply | null) {
    const g = this.given.find((x) => x.id === id); if (!g?.about || g.settled) return; g.settled = true;
    this.score(g, !!r && !r.refused); 
    // Nothing behind it: next time it takes a longer silence. Something behind it: a shorter one.
    this.patience.set(g.about, Math.max(0.6, Math.min(3, (this.patience.get(g.about) ?? 1) * (!r ? 1.15 : r.refused ? 1.5 : g.about === 'sessiz' ? (r.news?.length || !r.idle ? 0.94 : 1.2) : 0.9))));
    if (!r) return; this.solved = undefined;
    // "Since I moved to İzmir" is often the answer about a friend. Where it is known already, it is not news.
    for (const n of r.news ?? []) { if (n.ne === 'tasindim' && plain(n.yer ?? '') === plain(this.city)) continue; this.told.delete(n.ne + '/' + plain(n.kim) + '/' + plain(n.yer ?? '')); this.hear(n, day); }
    for (const t of r.topics ?? []) { this.offers.delete(t.topic); if (t.state === 'evet') this.took.push({ topic: t.topic, day }); }
    const p = g.who ? this.who(g.who) : undefined;
    if (p) p.well = day;
    if (r.news?.length || r.well || r.refused || r.topics?.length) this.close((t) => t.about === g.about && t.who === g.who && t.topic === g.topic && (r.refused === true || !!r.well || t.about !== 'kustuk'));
  }

  /** One diary entry, already turned into facts. */
  read(day: number, r: Reading) {
    this.fade(day); this.solved = undefined;
    // A move and a new job first: the rest of the entry happens in the new place.
    for (const n of [...r.news].sort((a, b) => Number(b.ne === 'isten_ayrildim') - Number(a.ne === 'isten_ayrildim') || Number(b.ne === 'tasindim') - Number(a.ne === 'tasindim'))) this.hear(n, day);
    const gap = day - (this.rows.at(-1)?.day ?? day - 3), acts = [...new Set(r.acts.map((x) => x.a))], met = new Set<string>();
    const x: [number, number][] = [[0, 1], [1, Math.cos(((day - 15) / 365.25) * 2 * Math.PI)], [2, this.jolt]];
    for (const e of r.acts) {
      const row: [number, number][] = [[this.names.indexOf('is/' + e.a), 1]];
      for (const name of e.who) {
        if (plain(name) === 'ben' || plain(name).length < 2) continue;
        const p = this.person(name, 'arkadas', day); met.add(plain(p.name));
        if (p.state === 'gitti' && p.why !== 'öldü') { p.state = plain(p.city) === plain(this.city) ? 'var' : 'uzakta'; p.role = p.role === 'is' ? 'arkadas' : p.role; p.why = undefined; }
        if (e.a !== 'telefon' && p.state === 'uzakta' && day - this.movedAt > 12) {
          const k = plain(p.name), n = (this.apart.get(k) ?? 0) + 1; this.apart.set(k, n);
          if (n > 1) { p.city = this.city; p.state = 'var'; this.apart.delete(k); }
        }
        p.last = day; p.times++; row.push([this.names.indexOf('kisi/' + plain(p.name)), 1]);
      }
      if (e.place) { const s = this.place(e.place, ({ bulusma: 'kafe', yuzme: 'havuz', salon: 'salon', kosu: 'park', yuruyus: 'park' } as Record<string, string>)[e.a] ?? 'yer', day); if (s?.shut && day - s.shut > 7) s.shut = undefined; }
      if (e.felt !== undefined && e.felt !== 0) this.learn(row, e.felt > 0 ? 0.45 : -0.25, 1.6);
      this.often.set(e.a, (this.often.get(e.a) ?? 0) + 0.24);
    }
    for (const a of acts) x.push([this.names.indexOf('is/' + a), 1]);
    for (const k of met) x.push([this.names.indexOf('kisi/' + k), 1]);
    for (const t of r.topics) {
      if (t.state === 'dusunuyor') { this.offers.set(t.topic, day); this.open('teklif', day, { topic: t.topic }); }
      else { this.close((x) => x.topic === t.topic); this.offers.delete(t.topic); if (t.state === 'evet') this.took.push({ topic: t.topic, day }); }
    }
    for (const t of this.took) if (day - t.day > 1 && day - t.day < 27) x.push([this.names.indexOf('teklif/' + t.topic), 1]);
    this.learn(x, r.mood, gap > 12 ? 0.5 : 1);
    this.count(gap, new Set([...acts.map((a) => 'is/' + a), ...[...met].map((k) => 'kisi/' + k)]));
    if (acts.includes('gec')) this.late.push(day);
    const ill = r.news.some((n) => n.ne === 'hastalandim');
    this.rows.push({ day, mood: r.mood, acts, who: [...met], ill, felt: Object.fromEntries(r.acts.filter((e) => e.felt).map((e) => [e.a, e.felt!])) });
    for (const t of r.done) for (const o of this.todos) if (!o.done && same(o.text, t)) o.done = true;
    for (const t of r.todo) { const o = this.todos.find((v) => !v.done && same(v.text, t.text)); if (o) o.last = day; else if (!r.done.some((d) => same(d, t.text))) this.todos.push({ ...t, day, last: day, nudged: 0 }); }
    // What became of the last suggestion, when they did not say: it is in the diary or it is not.
    for (const g of this.given) {
      if (g.settled || g.kind === 'sor' || g.day >= day) continue;
      g.settled = true;
      if (g.verdict) continue;
      const seen = g.act ? r.acts.some((e) => e.a === g.act && (!g.who || e.who.some((w) => plain(w) === plain(g.who!)))) : g.kind === 'bitir' ? r.done.some((d) => same(d, g.text!)) : g.kind === 'dur' && acts.includes('uyku');
      this.score(g, seen, seen ? 1 : 0.4);
    }
  }
  private key = (g: Advice) => (g.act ? 'is/' + g.act : g.kind);
  private score(g: Advice, yes: boolean, w = 1) {
    for (const k of [this.key(g), ...(g.who ? ['kisi/' + plain(g.who)] : [])]) { const v = this.asked.get(k) ?? { yes: 0, no: 0 }; if (yes) v.yes += w; else v.no += w; this.asked.set(k, v); }
    if (yes && g.kind === 'bitir') { const o = this.todos.find((t) => !t.done && t.text === g.text); if (o) o.done = true; }
  }
  /** They pressed "did it" or "not for me". */
  heard(id: string, verdict: 'yaptim' | 'hayir') { const g = this.given.find((x) => x.id === id); if (g && !g.verdict) { g.verdict = verdict; this.score(g, verdict === 'yaptim'); } }

  private chance(k: string, prior: number, n = 3) { const v = this.asked.get(k) ?? { yes: 0, no: 0 }; return (v.yes + n * prior) / (v.yes + v.no + n); }
  private stale(match: (g: Advice & { verdict?: string }) => boolean, day: number) {
    let k = 1; for (const g of this.given.slice(-40)) if (match(g)) k *= 1 - (g.verdict === 'hayir' ? 0.8 : 0.65) * Math.exp(-(day - g.day) / (g.verdict === 'hayir' ? 30 : 9)); return k;
  }

  /** Something they said they would do and never came back to. At most three times, then it is let go. */
  remind(day: number): Advice | null {
    const best = this.todos.filter((t) => !t.done && t.nudged < 3 && day - t.day > 6 && day - t.day < 75)
      .map((t) => ({ t, w: this.chance('bitir', 0.45) * Math.min(1, (day - t.day) / 24) * 0.7 ** t.nudged * this.stale((g) => g.kind === 'bitir' && g.text === t.text, day) })).sort((a, b) => b.w - a.w)[0];
    if (!best || best.w < 0.1) return null;
    best.t.nudged++;
    const g: Advice = { id: 'h' + day, day, kind: 'bitir', text: best.t.text, line: cap(best.t.text) + either(': is it done?', ': hallettin mi?'), why: either('You wrote it ' + ago(day - best.t.day) + ' ago.', ago(day - best.t.day) + ' önce yazmıştın.'), worth: best.w };
    this.given.push(g);
    return g;
  }

  /** The one thing worth saying today, or nothing. */
  advise(day: number): Advice | null {
    if (day > this.clock) { this.fade(day); this.solved = undefined; }
    const out: Advice[] = [], id = 'o' + day, sick = day - this.illAt < 6, knee = this.hurt && day - this.hurtAt < 150;
    const tired = this.late.filter((d) => day - d < 7).length, alone = Math.max(0, Math.min(1, (day - (this.rows.findLast((r) => r.who.length)?.day ?? 0) - 6) / 14));
    const add = (a: Omit<Advice, 'id' | 'day'>) => { if (a.worth > 0.02) out.push({ id, day, ...a }); };
    for (const a of Object.keys(ACTS) as Act[]) {
      if (a === 'gec' || a === 'dizi' || (sick && SPORT.includes(a)) || (knee && KNEE.includes(a))) continue;
      const spots = [...this.places.values()].filter((s) => !s.shut), kind = ({ yuzme: 'havuz', salon: 'salon', bulusma: 'kafe', kosu: 'park', yuruyus: 'park' } as Partial<Record<Act, string>>)[a];
      const spot = kind ? spots.filter((s) => s.kind === kind).sort((x, y) => y.last - x.last)[0] : undefined;
      if ((a === 'yuzme' || a === 'salon') && !spot) continue;
      const e = this.sense('is/' + a), habit = this.often.get(a) ?? 0, effort = EFFORT[a] ?? 0.15;
      const rows = this.rows.filter((r) => r.acts.includes(a) && day - r.day < 420), good = rows.filter((r) => r.mood >= 4 || (r.felt[a] ?? 0) > 0).length;
      const lastDid = this.rows.findLast((r) => r.acts.includes(a))?.day;
      const pause = REST_BETWEEN[a] ?? 0;
      if (pause && (day - (lastDid ?? -99) < pause || this.given.some((g) => g.act === a && day - g.day < pause))) continue;
      const one = (p?: Known) => {
        const w = p ? this.sense('kisi/' + plain(p.name)) : { mean: 0, sd: 0 }, gain = e.mean + w.mean;
        const before = p ? p.last : lastDid ?? -30, usual = p ? Math.max(12, (day - p.since) / Math.max(1, p.times)) : 10;
        const due = Math.min(1, Math.max(0, (day - before) / usual - 0.5));
        const prior = 1 / (1 + Math.exp(0.9 - 2 * gain - 0.8 * Math.log1p(3 * habit) + 1.1 * effort));
        const take = this.chance('is/' + a, p ? this.chance('kisi/' + plain(p.name), prior, 4) : prior);
        const worth = take * (gain + tune.explore * Math.hypot(e.sd, w.sd) + 0.25 * due * (p ? 1 : 0.3) + 0.3 * alone * (p ? 1 : 0) - 0.3 * effort * Math.min(2, tired)) * this.stale((g) => g.act === a && (!p || g.who === p.name), day) * (p ? this.stale((g) => g.who === p.name, day) * Math.sqrt(this.stale((g) => g.act === a, day)) : 1);
        if (!DO[a](p?.name)) return;
        const place = ['bulusma', 'yuzme', 'salon', 'kosu', 'yuruyus'].includes(a) ? spot?.name : undefined;
        const why = p && day - p.last > 24 ? either(nm(p.name) + ' has not come up ' + span(day - p.last) + '.' + (w.mean > 0.12 && p.times > 2 ? ' Days with them do you good.' : ''), cap(gen(p.name)) + ' adı ' + span(day - p.last) + ' geçmiyor.' + (w.mean > 0.12 && p.times > 2 ? ' Onunla geçen günler sana iyi geliyor.' : ''))
          : p && w.mean > 0.1 && p.times > 2 ? either('The days you spend with ' + nm(p.name) + ' are better than your average.', cap(wit(p.name)) + ' geçirdiğin günler ortalamandan iyi.')
          : alone > 0.4 && p ? 'Bir süredir kimseyle görüştüğünü yazmadın.'
          : rows.length > 2 && good / rows.length > 0.5 ? either('Of the ' + rows.length + ' times you wrote that ' + DID[a] + ', ' + good + ' went well.' + (lastDid !== undefined && day - lastDid > 14 ? ' The last was ' + ago(day - lastDid) + ' ago.' : ''), DID[a] + ' yazdığın ' + rows.length + ' seferin ' + good + ' tanesi iyi geçmiş.' + (lastDid !== undefined && day - lastDid > 14 ? ' Son sefer ' + ago(day - lastDid) + ' önceydi.' : ''))
          : habit > 0.2 && !rows.length ? either('On the first day you wrote that you like this.', 'İlk gün bunu sevdiğini yazmıştın.') : either('Most people feel better for it. How it is with you I do not know yet.', 'Çoğu insana iyi gelir. Sende nasıl olduğunu henüz bilmiyorum.');
        add({ kind: a === 'telefon' ? 'ara' : 'yap', act: a, who: p?.name, place, line: DO[a](p?.name, place) + '.', why, worth });
      };
      if (WITH.includes(a)) for (const p of this.people.values()) {
        if (p.state === 'gitti' || ['bebek', 'kedi', 'yegen'].includes(p.role) || (a === 'aile') !== KIN.includes(p.role) && a !== 'telefon') continue;
        if (a !== 'telefon' && p.state === 'uzakta') continue;
        // Gone quiet against their own habit: that is asked about, not papered over with a walk.
        if (this.asks && this.odd(p)) continue;
        // Turned down twice and never named since: something happened that was not told. Not brought up until they do.
        if (day - p.last > 40 && this.given.filter((g) => g.who === p.name && g.day > p.last && g.verdict !== 'yaptim').length > 1) continue;
        one(p);
      }
      if (!['bulusma', 'telefon', 'aile', 'halisaha', 'konser', 'icki'].includes(a)) one();
    }
    if (tired || sick) {
      const runs = this.late.filter((d) => this.rows.some((r) => r.ill && r.day >= d && r.day - d < 16)).length / Math.max(3, this.late.length), rest = this.sense('is/uyku');
      const n = this.rows.filter((r) => r.ill && this.late.some((d) => r.day >= d && r.day - d < 16)).length;
      add({ kind: 'dur', line: either('Go to bed early tonight and leave the work for tomorrow.', 'Bu gece erken yat, işi yarına bırak.'), why: n > 1 ? either('After spells of working late you fell ill ' + n + ' times.', 'Geç saatlere kadar çalıştığın dönemlerin ardından ' + n + ' kez hastalandın.') : either('You wrote that you worked late this week.', 'Bu hafta geç saate kadar çalıştığını yazdın.'), worth: this.chance('dur', 0.45) * (rest.mean + 0.25 * Math.min(3, tired) + 0.9 * runs) * this.stale((g) => g.kind === 'dur', day) });
    }
    for (const [topic, d] of this.offers) {
      if (day - d > 8) { this.offers.delete(topic); continue; }
      const e = this.sense('teklif/' + topic), past = this.took.filter((t) => t.topic === topic);
      if (!past.length || Math.abs(e.mean) < 0.05) continue;
      const yes = e.mean > 0, last = past.at(-1)!;
      add({ kind: 'karar', topic, say: yes ? 'evet' : 'hayir', line: cap(TOPICS[topic]) + ': ' + (yes ? either('say yes this time too.', 'bu kez de kabul et.') : either('turn it down this time.', 'bu kez geri çevir.')), why: either('When you said yes ' + ago(day - last.day) + ' ago, ' + (yes ? 'the weeks after went well.' : 'your mood fell in the weeks after.'), ago(day - last.day) + ' önce kabul ettiğinde sonraki haftalar ' + (yes ? 'iyi geçmişti.' : 'keyfin düşmüştü.')), worth: 0.6 * 3.6 * Math.abs(e.mean) * this.stale((g) => g.kind === 'karar', day) });
    }
    const best = out.sort((a, b) => b.worth - a.worth)[0];
    if (!best) return null;
    this.given.push(best);
    return best;
  }
}
