import { AXES, PARAMS, type Param, type Two } from '@forenod/model';

/**
 * The book of reasons. Each one is a direction a person can be moved along, next to the fifteen scales. It is a beginning and
 * not a list to choose from: an agent may bring any words it likes, and words nobody has used before open a direction of
 * their own. `near` says which scales a reason leans on, so that a new one does not start from nothing.
 */
export interface Reason {
  /** what it is called when it comes first for somebody */ name: Two;
  /** the same, said about them to somebody else */ theirs?: Two;
  near?: Partial<Record<Param, number>>;
  /** words it can be recognised by, in both languages */ words: string;
}
export const REASONS: Record<string, Reason> = {
  stranger: {
    name: ['a stranger', 'bir yabancı'],
    near: { P13: 0.5, P14: 0.2 },
    words: 'stranger passenger visitor yabancı tanımadı',
  },
  friend: {
    name: ['a friend', 'bir arkadaş'],
    near: { P13: 0.3, P14: 0.3 },
    words: 'friend neighbour arkadaş komşu dost',
  },
  child: {
    name: ['a child', 'bir çocuk'],
    near: { P13: 0.4, P14: 0.3 },
    words: 'child children kid kids family çocuk aile',
  },
  animal: {
    name: ['an animal', 'bir hayvan'],
    near: { P13: 0.5 },
    words: 'animal dog cat bird hayvan köpek kedi',
  },
  team: {
    name: ['the people you work with', 'birlikte çalıştıkların'],
    theirs: ['the people they work with', 'birlikte çalıştıkları'],
    near: { P13: 0.3, P9: 0.2 },
    words: 'team colleague colleagues coworker reviewer ekip takım arkadaşı',
  },
  customer: {
    name: ['the customer', 'müşteri'],
    near: { P14: 0.2, P5: 0.2 },
    words: 'customer client user users buyer müşteri kullanıcı',
  },
  together: {
    name: ['being part of it', 'birlikte olmak'],
    near: { P14: 0.3, P7: 0.2 },
    words: 'together join party group birlikte beraber',
  },
  alone: {
    name: ['being on your own', 'yalnız kalmak'],
    theirs: ['being on their own', 'yalnız kalmak'],
    near: { P14: -0.3 },
    words: 'alone solitude yalnız tek başına',
  },
  promise: {
    name: ['a promise', 'verilen söz'],
    near: { P10: -0.3, P9: 0.2 },
    words: 'promise promised commit commitment deadline söz taahhüt teslim',
  },
  fair: {
    name: ['what is fair', 'adil olan'],
    near: { P9: 0.2, P12: 0.1 },
    words: 'fair fairness equal just adil eşit hak',
  },
  credit: {
    name: ['whose work it is', 'emeğin sahibi'],
    near: { P12: 0.3, P15: 0.2 },
    words: 'credit author attribution emek isim',
  },
  privacy: {
    name: ['what is private', 'özel olan'],
    near: { P9: 0.5, P10: -0.2 },
    words: 'private privacy personal secret data gizli özel mahrem kişisel veri',
  },
  honest: {
    name: ['being honest', 'dürüst olmak'],
    near: { P15: 0.5 },
    words: 'honest honesty truth admit transparent dürüst gerçek itiraf şeffaf',
  },
  thanks: {
    name: ['a thank you', 'teşekkür etmek'],
    near: { P14: 0.5 },
    words: 'thank thanks grateful teşekk minnet',
  },
  amends: {
    name: ['putting it right', 'gönül almak'],
    near: { P14: 0.4, P12: -0.3 },
    words: 'sorry apologise apologize apology refund özür telafi iade',
  },
  trust: {
    name: ['taking people at their word', 'insanlara güvenmek'],
    near: { P4: -0.4, P1: -0.2 },
    words: 'trust believe word güven inan',
  },
  their_choice: {
    name: ['letting them choose', 'karşıdakinin seçmesi'],
    near: { P1: 0.5 },
    words: 'consent permission choose opinion izin onay tercih fikrini',
  },
  share: {
    name: ['sharing', 'paylaşmak'],
    near: { P13: 0.4, P6: -0.2 },
    words: 'share sharing gift give open paylaş hediye ver açık',
  },
  win: {
    name: ['winning', 'kazanmak'],
    near: { P12: 0.3, P11: 0.2 },
    words: 'win compete competitor beat first kazan rakip yarış',
  },
  lead: {
    name: ['going first', 'öne çıkmak'],
    near: { P12: 0.4, P11: 0.4 },
    words: 'lead initiative volunteer charge öncü önayak gönüllü',
  },
  face: {
    name: ['nobody losing face', 'kimsenin mahcup olmaması'],
    near: { P7: 0.5, P14: 0.2, P15: -0.2 },
    words: 'embarrass awkward polite tact mahcup utan kibar nazik',
  },
  on_time: {
    name: ['being on time', 'vaktinde olmak'],
    near: { P8: -0.4 },
    words: 'time late schedule deadline vakit geç yetiş zamanında',
  },
  own_plan: {
    name: ['your own plan', 'kendi planın'],
    theirs: ['their own plan', 'kendi planı'],
    near: { P13: -0.4 },
    words: 'plan focus schedule odak plan',
  },
  rest: {
    name: ['your rest', 'kendi rahatın'],
    theirs: ['their rest', 'kendi rahatı'],
    near: { P13: -0.2 },
    words: 'sleep rest weekend night evening uyku dinlen hafta sonu gece',
  },
  comfort: {
    name: ['comfort', 'rahatlık'],
    near: { P11: -0.3 },
    words: 'comfort easy warm rahat konfor kolay',
  },
  food: {
    name: ['something good to eat', 'güzel bir yemek'],
    words: 'food eat meal lunch dinner yemek öğle akşam',
  },
  play: { name: ['a bit of play', 'biraz oyun'], near: { P11: 0.3 }, words: 'play fun game oyun eğlen' },
  joke: {
    name: ['a joke', 'bir şaka'],
    near: { P14: 0.2, P11: 0.1 },
    words: 'joke funny humour humor şaka komik mizah',
  },
  curious: {
    name: ['finding out', 'merak'],
    near: { P11: 0.4, P4: 0.1 },
    words: 'curious explore discover find merak keşfet',
  },
  learn: {
    name: ['learning it', 'öğrenmek'],
    near: { P4: 0.2, P11: 0.1 },
    words: 'learn understand study teach öğren anla öğret',
  },
  new: {
    name: ['something new', 'yeni olan'],
    near: { P11: 0.5 },
    words: 'new novel original experiment latest yeni özgün deney',
  },
  usual: {
    name: ['the way you know', 'bildiğin yol'],
    theirs: ['the way they know', 'bildiği yol'],
    near: { P11: -0.5 },
    words: 'usual familiar known existing proven standard alışık bilinen mevcut standart',
  },
  beauty: {
    name: ['how beautiful it is', 'güzel olması'],
    near: { P5: 0.4 },
    words: 'beautiful beauty design elegant style look güzel tasarım zarif stil görünüş',
  },
  memory: {
    name: ['keeping a memory', 'bir anıyı saklamak'],
    near: { P2: 0.3 },
    words: 'memory souvenir old history archive anı hatıra eski arşiv geçmiş',
  },
  sea: {
    name: ['the sea and the air', 'deniz ve hava'],
    near: { P8: 0.1 },
    words: 'sea nature outside walk deniz doğa dışarı yürü',
  },
  luck: {
    name: ['luck', 'şans'],
    near: { P6: -0.4, P11: 0.3 },
    words: 'luck chance gamble bet odds şans kumar bahis ihtimal',
  },
  free: {
    name: ['being able to change your mind', 'fikrini değiştirebilmek'],
    theirs: ['being able to change their mind', 'fikrini değiştirebilmek'],
    near: { P2: 0.5 },
    words: 'reversible undo flexible optional later backup geri alın esnek yedek',
  },
  quiet: {
    name: ['quiet', 'sessizlik'],
    near: { P12: -0.3, P14: -0.2 },
    words: 'quiet silent silence sessiz sakin',
  },
  own_name: {
    name: ['your good name', 'kendi adın'],
    theirs: ['their good name', 'kendi adı'],
    near: { P12: 0.2, P5: 0.2 },
    words: 'reputation name brand public isim ad itibar marka',
  },
  by_oneself: {
    name: ['doing it yourself', 'kendin yapmak'],
    theirs: ['doing it themselves', 'kendi yapmak'],
    near: { P1: -0.3 },
    words: 'myself yourself own independent kendim kendin bağımsız',
  },
  safety: {
    name: ['nobody getting hurt', 'kimsenin zarar görmemesi'],
    near: { P9: 0.3, P2: 0.3, P11: -0.3 },
    words: 'safe safety risk security secure harm güvenli güvenlik zarar risk tehlike',
  },
  order: {
    name: ['things being in order', 'düzen'],
    near: { P5: 0.3, P10: -0.2 },
    words: 'order tidy clean structure consistent düzen temiz tertip yapı tutarlı',
  },
  simple: {
    name: ['keeping it simple', 'sade olması'],
    near: { P5: -0.2 },
    words: 'simple minimal small short less maintain sade basit küçük kısa az bakım',
  },
  speed: {
    name: ['speed', 'hız'],
    near: { P8: -0.4, P4: -0.2 },
    words: 'fast speed quick quickly soon now hız hızlı çabuk hemen',
  },
  detail: {
    name: ['the last detail', 'son ayrıntı'],
    near: { P5: 0.6 },
    words: 'detail polish perfect quality finish ayrıntı kusursuz kalite',
  },
  proof: {
    name: ['proof', 'kanıt'],
    near: { P4: 0.6 },
    words:
      'proof evidence test tests tested verify check measure source kanıt test doğrula ölç kaynak denetle',
  },
  hunch: {
    name: ['a hunch', 'sezgi'],
    near: { P4: -0.4 },
    words: 'hunch gut feeling guess intuition sezgi his tahmin',
  },
  ask_who_knows: {
    name: ['asking somebody who knows', 'bilen birine sormak'],
    near: { P1: 0.3, P4: 0.2 },
    words: 'expert advice ask consult supervisor uzman danış sor hoca',
  },
  agreed: {
    name: ['what was agreed', 'kararlaştırılan'],
    near: { P10: -0.6 },
    words:
      'agreed agreement rule policy contract spec guideline convention kural sözleşme anlaşma kararlaştır yönerge',
  },
  owner: {
    name: ['asking whose it is', 'sahibine sormak'],
    near: { P1: 0.4, P9: 0.5 },
    words: 'owner belongs theirs sahip sahibi ait',
  },
  thrift: {
    name: ['not wasting money', 'israf etmemek'],
    near: { P6: 0.5 },
    words: 'cheap cheaper cost save saving budget price free ucuz maliyet tasarruf bütçe fiyat ücretsiz',
  },
  treat: {
    name: ['paying for it gladly', 'gönülden harcamak'],
    near: { P6: -0.5 },
    words: 'pay paid spend buy expensive premium öde harca satın pahalı ücretli',
  },
  long_run: {
    name: ['the long run', 'uzun vade'],
    near: { P8: 0.5 },
    words: 'long future later lasting sustainable scale uzun gelecek ileri kalıcı ölçek',
  },
  today: {
    name: ['having it today', 'bugün olması'],
    near: { P8: -0.5 },
    words: 'today tonight immediately bugün bu akşam şimdi',
  },
  finish: {
    name: ['finishing what was begun', 'başlananı bitirmek'],
    near: { P5: 0.3, P2: -0.1 },
    words: 'complete done close ship release bitir tamamla yayınla kapat',
  },
  note: {
    name: ['leaving word', 'haber bırakmak'],
    near: { P3: 0.5 },
    words: 'tell inform notify message write note report haber bildir mesaj not rapor',
  },
  no_fuss: {
    name: ['no fuss', 'olay çıkarmamak'],
    near: { P12: -0.5, P7: 0.2 },
    words: 'fuss conflict drama confront kavga tartış gerilim çatış',
  },
  reach: {
    name: ['more people seeing it', 'daha çok kişinin görmesi'],
    near: { P7: -0.4, P11: 0.1 },
    words: 'audience reach visible publish announce attention kitle görünür duyur yayın ilgi',
  },
};
/** What each end of a scale is called when it comes first for somebody. */
export const FIRST: Record<Param, { hi: Two; lo: Two; theirs?: { hi?: Two; lo?: Two } }> = {
  P1: {
    hi: ['asking', 'sormak'],
    lo: ['deciding alone', 'kendin karar vermek'],
    theirs: { lo: ['deciding alone', 'kendi karar vermek'] },
  },
  P2: { hi: ['a way back', 'dönüş yolu'], lo: ['getting it done', 'işi bitirmek'] },
  P3: {
    hi: ['telling people before', 'önceden haber vermek'],
    lo: ['doing it quietly', 'sessizce halletmek'],
  },
  P4: { hi: ['being sure', 'emin olmak'], lo: ['trying and seeing', 'deneyip görmek'] },
  P5: { hi: ['doing it well', 'işin iyi olması'], lo: ['getting it out', 'işin çıkması'] },
  P6: { hi: ['the money', 'para'], lo: ['taking the chance', 'şansını denemek'] },
  P7: {
    hi: ['how it looks to others', 'nasıl göründüğü'],
    lo: ['what you think, whoever looks', 'kim bakarsa baksın, kendi bildiğin'],
    theirs: { lo: ['what they think, whoever looks', 'kim bakarsa baksın, kendi bildiği'] },
  },
  P8: { hi: ['waiting for the better one', 'iyisini beklemek'], lo: ['having it now', 'hemen olması'] },
  P9: { hi: ['what belongs to others', 'emanet'], lo: ['getting by', 'işini görmek'] },
  P10: { hi: ['what makes sense', 'mantıklı olan'], lo: ['the rule', 'kural'] },
  P11: { hi: ['daring', 'cesaret'], lo: ['staying safe', 'emniyet'] },
  P12: {
    hi: ['standing your ground', 'geri adım atmamak'],
    lo: ['keeping the peace', 'huzur'],
    theirs: { hi: ['standing their ground', 'geri adım atmamak'] },
  },
  P13: {
    hi: ['the other person', 'karşındaki insan'],
    lo: ['your own way', 'kendi yolun'],
    // to an agent "the other person first" could also mean sparing their feelings, which is another scale
    theirs: { hi: ['helping somebody', 'birine yardım etmek'], lo: ['their own way', 'kendi yolu'] },
  },
  P14: { hi: ['a kind word', 'güzel bir söz'], lo: ['keeping it short', 'kısa kesmek'] },
  P15: { hi: ['saying it straight', 'açık söylemek'], lo: ['not hurting anyone', 'kimseyi kırmamak'] },
};
const isParam = (k: string): k is Param => (PARAMS as readonly string[]).includes(k);
const unit = (m: Map<string, number>): [string, number][] => {
  const l = Math.sqrt([...m.values()].reduce((a, v) => a + v * v, 0)) || 1;
  return [...m].map(([k, v]) => [k, v / l]);
};
const stem = (w: string): string =>
  w
    .toLocaleLowerCase('tr')
    .replace(/['’].*$/, '')
    .slice(0, 6);
/** Every word somebody could mean a reason or a scale by. */
const known = new Map<string, Set<string>>();
for (const [k, r] of Object.entries(REASONS))
  for (const w of r.words.split(' ')) known.set(stem(w), (known.get(stem(w)) ?? new Set()).add(k));
/** The reasons a word reminds of: the word itself if it is known, or else what it begins with, so that “faster” is heard as “fast”. */
function like(w: string): string[] {
  const own = known.get(w);
  if (own) return [...own];
  let best: string[] = [],
    most = 3;
  for (const [k, v] of known) {
    const n = Math.min(k.length, w.length);
    if (n > most && k.slice(0, n) === w.slice(0, n)) {
      most = n;
      best = [...v];
    }
  }
  return best;
}
const cache = new Map<string, [string, number][]>();
/** A reason as a direction. A scale is one of the fifteen, a reason from the book leans on a few of them, and new words start a line of their own close to what they remind us of. */
export function directionOf(key: string): [string, number][] {
  let d = cache.get(key);
  if (d) return d;
  if (isParam(key)) d = [[key, 1]];
  else if (REASONS[key]) {
    const near = Object.entries(REASONS[key]!.near ?? {});
    const own = Math.sqrt(Math.max(0.2, 1 - near.reduce((a, [, v]) => a + v! * v!, 0)));
    d = unit(new Map([[key, own], ...(near as [string, number][])]));
  } else {
    const ws = [
      ...new Set(
        key
          .split(/[^\p{L}’']+/u)
          .map(stem)
          .filter((w) => w.length > 2),
      ),
    ];
    const m = new Map<string, number>([[`~${ws.slice().sort().join(' ') || key}`, 0.65]]);
    for (const w of ws) m.set(`~w:${w}`, 0.4 / Math.sqrt(ws.length));
    const near = new Set(ws.flatMap(like));
    for (const k of near)
      for (const [x, v] of directionOf(k)) m.set(x, (m.get(x) ?? 0) + (0.65 * v) / Math.sqrt(near.size));
    d = unit(m);
  }
  if (cache.size > 5000) cache.clear();
  cache.set(key, d);
  return d;
}
const pick = (t: Two, tr: boolean): string => t[tr ? 1 : 0];
/** What to call a reason when it comes first: for the person, or about them. Words an agent brought are said the way it wrote them. */
export function nameOf(key: string, up: boolean, lang: 'en' | 'tr', theirs = false): string {
  const tr = lang === 'tr';
  if (isParam(key)) {
    const f = FIRST[key],
      e = up ? 'hi' : 'lo';
    return pick((theirs && f.theirs?.[e]) || f[e], tr);
  }
  const r = REASONS[key];
  return r ? pick((theirs && r.theirs) || r.name, tr) : key;
}
/** A key as an agent may write it: a plain name of a scale, a word of the book, or anything else it likes. */
const byKey = new Map<string, string>(PARAMS.map((p) => [AXES[p].key, p]));
export const keyOf = (w: string): string => {
  const k = w
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return byKey.get(k) ?? (REASONS[k] ? k : w.trim());
};
