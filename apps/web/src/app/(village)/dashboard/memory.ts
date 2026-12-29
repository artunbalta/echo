import type { News, Plan } from './agenda';
import type { Ask } from './asks';
import type { Hour } from './choice';
import type { Held } from './hinges';
import type { Note } from './sealed';
import type { Look } from './straight';
import { openOf, sealedOf } from './ornek';
import { saidDay } from './when';
export const kinds = {
  career: 'Deneyim',
  education: 'Eğitim',
  skills: 'Beceriler',
  people: 'Kişiler',
  places: 'Mekânlar',
  groups: 'Topluluklar',
  projects: 'Projeler',
  goals: 'Hedefler',
  decisions: 'Kararlar',
  ideas: 'Fikirler',
  events: 'Takvim',
  meetings: 'Görüşmeler',
  journal: 'Günlük',
  notes: 'Notlar',
  plays: 'Oyun geçmişi',
};
export type Kind = keyof typeof kinds;
const HERE = /(?<!\p{L})(çalıştığın(?!\p{L})|çalışıyorsun|çalıştığınız|staj yap(?:tığın|ıyorsun)|you (?:work|intern))/iu, FIRM = /(?<!\p{L})(çalıştığı|ofis|şirket|firma|iş yer|işyer|ajans|banka|klinik|hastane|fabrika|mağaza|stajı?(?!\p{L})|office|company|firm|employer|agency|clinic|hospital)/iu, OWN = /(?<!\p{L})(proje|uygulama|girişim|kurdu|kendi|project|startup|founded|your own|app(?!\p{L}))/iu;
/** On which shelf it stands (C175). The reader has one word for a place of work and for something one builds: where they worked is what they have done, somebody else's firm is no project of theirs. */
export const shelfOf = (n: Pick<Item, 'kind' | 'derived' | 'text' | 'filled'>): Kind => (n.kind !== 'projects' || !n.derived || n.filled || OWN.test(n.text) ? n.kind : HERE.test(n.text) ? 'career' : FIRM.test(n.text) ? 'groups' : n.kind);
/** Where it came from, said only when it was brought from somewhere: what they told needs no label. */
export const broughtBy = (n: Pick<Item, 'src'>): string => (['El ile', 'Whisper', 'Ses'].includes(n.src) ? '' : n.src);
/** Of a long sentence, the part that says it: three wishes told in one breath are not each shown with all of it (C175). */
export function piece(text: string, title: string, most = 110): string {
  const t = text.trim().replace(/[.]$/, ''); if (t.length <= most) return t;
  const low = (s: string) => s.toLocaleLowerCase('tr-TR'), roots = low(title).split(/[^\p{L}\d]+/u).filter((w) => w.length > 2).map((w) => w.slice(0, 5)), bits = t.split(/(?<=[,;:])\s+/), score = bits.map((b) => { const ws = low(b).split(/[^\p{L}\d]+/u); return roots.filter((r) => ws.some((w) => w.startsWith(r))).length; }), top = Math.max(...score);
  let a = top ? score.indexOf(top) : 0, z = a; while (bits.slice(a, z + 1).join(' ').length < 45 && (z + 1 < bits.length || a)) z + 1 < bits.length ? z++ : a--;
  const said = bits.slice(a, z + 1).join(' ').replace(/[,;:]$/, ''), cut = said.length > most + 20 ? said.slice(0, most).replace(/\s\S*$/, '') : said; return (a ? '…' : '') + cut + (z + 1 < bits.length || cut !== said ? '…' : '');
}
export const sources = [
  'LinkedIn',
  'Dosyalar',
  'Granola',
  'Whisper',
  'Takvim',
  'ChatGPT',
  'El ile',
  'Oyun',
] as const;
/** `Ses`: spoken in the browser itself, with no program beside it. */
export type Source = (typeof sources)[number] | 'Ses';
/** One choice made by the person, and how likely their echo had held it beforehand; `q` is what had been held of anybody told of so, `bold` and `work` what kind of choice it was (C174). */
export type Choice = { d: string; yes: boolean; p: number; at: number; q?: number; bold?: number; work?: number };
/** `p` is what the desk thought of it when it was said, `base` what somebody who does not know them would have. Neither is touched again. */
export type Seal = {
  id: string;
  text: string;
  at: number;
  due: number;
  p: number;
  base: number;
  verb: string;
  words: string[];
  act?: string;
  /** Said by hand, where the diary never came back to it. */
  told?: boolean;
};
export type Item = {
  id: string;
  title: string;
  kind: Kind;
  text: string;
  at: string;
  src: Source;
  links: string[];
  choice?: number;
  actualChoice?: number;
  episode?: string;
  analysis?: 'pending' | 'failed' | 'done';
  /** Told when no listening was left: kept as it was said, and read the day there is one (C153). */
  waits?: true;
  autoTitle?: boolean;
  autoLinks?: string[];
  derived?: boolean;
  /** `as` is what the one is to the other: "okuyor", "kurucu", "arkadaş". Either end may be the person (`me`). */
  ties?: { a: string; b: string; quote: string; as?: string; /** Nobody said it: it follows from what was said. */ thought?: true }[];
  /** Every way it was written where they said it. */
  aka?: string[];
  /** What the ear has written for it when it heard wrong (C178). */
  ear?: string[];
  /** What is worked on under this name, as the pages said it: it does not stand on the shelf a second time (C178). */
  works?: string[];
  /** They gave it this name themselves: no reading changes it. */
  named?: true;
  axis?: 'katki' | 'risk';
  /** What was chosen inside one of the parallel worlds (C145). */
  picks?: Choice[];
  /** Everything before the first page of the diary, told in one go (C146). There is one of these. */
  story?: true;
  /** What was added to the story later, and under what. The words themselves are in `text`. */
  parts?: { topic?: string; text: string; at: number }[];
  /** Which reading this has had: a better reader reads it again. */
  read?: number;
  /** What of it has not been read yet, where the rest has. */
  todo?: string[];
  /** What they said here they would do, each with a guess closed on the spot (C146). */
  seals?: Seal[];
  /** What this page puts on the calendar and on the shelves, and what it says became of what was there (C149). */
  plans?: Plan[];
  news?: News[];
  /** What this page leaves open and is worth asking about (C150). */
  asks?: Ask[];
  /** What it says of hours: how many are free, what they would go to, who has taken some of it over (C155). */
  hours?: Hour[];
  /** Written by the desk out of the pages in `from`, and made from them anew. */
  filled?: true;
  from?: string[];
  who?: string[];
  state?: 'olacak' | 'oldu' | 'olmadi';
  /** A day was said; an hour was said; or the time as it was said. `over` is when it was told how it went. */
  day?: true;
  clock?: true;
  loose?: string;
  over?: number;
  /** Its day was put right by hand. */
  moved?: true;
  result?: string;
  external?: string;
  /** How the one whose desk it is is called in it, where another program wrote it and nobody says “I” (C183). */
  me?: string;
  /** Brought from another calendar: how many minutes it lasts, all the times it stands on where it comes again, and whether it is a day and no hour (C181). */
  long?: number;
  times?: number[];
  whole?: true;
};
/** When it is, and where it comes again when it is next. */
export const nextOf = (n: Pick<Item, 'at' | 'times'>, now: number): number => n.times?.find((t) => t > now - 36e5) ?? n.times?.at(-1) ?? Date.parse(n.at);
export type Reminder = {
  id: string;
  label: string;
  title: string;
  detail: string;
  at: string;
  target: string;
  type: 'play' | 'task';
};
export type Profile = {
  name: string;
  items: Item[];
  done: string[];
  snooze: Record<string, number>;
  saved: string[];
  updated: number;
  /** When everything was erased: an older copy does not bring it back. */
  wiped?: number;
  /** What was misheard, and when they said so: nothing before that moment counts for it. */
  deaf?: Partial<Record<string, number>>;
  /** Names they corrected, as they were heard and as they are; and what they said is not a thing at all. `soft`: put right by the desk in what was told until then (C178). Another by that name may come yet, so what is told later is not written over. */
  fixes?: { from: string; to: string; soft?: true }[];
  not?: string[];
  /** Who somebody on their map is in their company, where they said so themselves: a member's id, or '-' for nobody there (C152). */
  team?: Record<string, string>;
  /** What is open in their life, read from everything they told, and the months ahead of it (C174). */
  hinges?: Held;
  /** What it held of the coming months, closed before anybody knew (C181). */
  sealed?: Note[];
  /** The map as it was last held against all of what was told (C178). */
  look?: Look;
};
export const me = 'me';
export function empty(name: string): Profile {
  return { name, items: [], done: [], snooze: {}, saved: [], updated: 0 };
}
export const shortDate = (date: string) =>
  new Date(date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
export const lower = (str: string) => str.toLocaleLowerCase('tr-TR').replaceAll('ı', 'i');
export const uid = () => crypto.randomUUID();
export function owner(profile: Profile): Item {
  return {
    id: me,
    title: profile.name,
    src: 'El ile',
    text: 'Kişisel hafıza ve dünyam',
    kind: 'people',
    at: '',
    links: [],
  };
}
export const sourceOf = (kind: Kind): Source =>
  ['career', 'education', 'skills'].includes(kind)
    ? 'LinkedIn'
    : kind === 'events'
      ? 'Takvim'
      : kind === 'meetings'
        ? 'Granola'
        : kind === 'journal'
          ? 'Whisper'
          : kind === 'ideas'
            ? 'ChatGPT'
            : kind === 'plays'
              ? 'Oyun'
              : 'El ile';
/** The example's December never grows old: its 25th is always today. */
const date = (day: number) => {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  return new Date(+d - (25 - day) * 864e5).toISOString();
};

// A self-contained fictional workspace. Relationships are authored by subject,
// never inferred from proximity on the canvas.
export function example(): Profile {
  const profile = empty('Efe Demir');
  function add(
    id: string,
    title: string,
    kind: Kind,
    links: string[],
    text: string,
    day = 12,
    choice?: number,
  ) {
    profile.items.push({ id, title, kind, links, text, src: sourceOf(kind), at: date(day), choice });
  }
  add(
    'study',
    'Bilgisayar Bilimi',
    'education',
    [me, 'uni'],
    'Bilkent Üniversitesi · Kampüs ve laboratuvar projeleri.',
    18,
  );
  add('build', 'Kurucu', 'career', [me, 'lab'], 'Forenod Lab · İnsan davranışı ve etkileşimli dünyalar.', 22);
  add(
    'design',
    'Oyun tasarımı',
    'skills',
    [me, 'world', 'build'],
    'Kişisel deneyimlerden oynanabilir sahneler oluşturmak.',
    20,
  );
  add(
    'research',
    'Davranış bilimi',
    'skills',
    [me, 'study', 'lab'],
    'İnsanların belirsizlik altında karar vermesi.',
    20,
  );
  add('lab', 'Forenod Lab', 'projects', [me], 'Davranışlardan öğrenen, kişisel ve oynanabilir dünyalar.', 24);
  add(
    'uni',
    'Bilkent Üniversitesi',
    'places',
    [me],
    'Merkez Kampüs · Ankara. Proje ekibinin buluşma noktası.',
    23,
  );
  add(
    'demo',
    'Proje sunumu',
    'events',
    ['uni', 'ece', me, 'ea'],
    'Yarınki demoyu Ece mi sunsun? Son denemede bağlantı koptu. Kayıt yedekte dursun.',
    25,
  );
  add(
    'plan',
    'Ürün toplantısı',
    'meetings',
    ['lab', 'deniz', me, 'office'],
    'Sesli prototipi bu hafta da erteleyelim mi? Lansman haftası iki mühendis ayıramıyorum.',
    24,
  );
  add(
    'voice',
    'Sesli günlük',
    'journal',
    ['demo', 'ece', me],
    'Bu kez demoyu kendim sunmak istiyorum. Takılırsak Ece kayda geçebilir.',
    24,
  );
  add(
    'tom',
    'Tasarım provası',
    'events',
    ['lab', 'deniz', 'office'],
    'Prototipi beş kişiyle test edecek bir akış seç.',
    25,
  );
  add(
    'focus',
    'Tek iş haftası',
    'decisions',
    ['lab', me, 'plan'],
    'Lansman ekibini bölmeden sesli prototipi denemek istiyorum.',
    23,
  );
  add(
    'role',
    'Görev paylaşımı',
    'decisions',
    ['demo', 'uni', 'ece'],
    'Projede hangi bölümü ben üstlenmeliyim? Ece ile sunum sırasını konuş.',
    23,
  );
  add(
    'test',
    'İlk beş kullanıcı',
    'goals',
    ['lab', me, 'tom'],
    'İlk görüşmelerde insanların dünyalarına neden geri döndüğünü sor.',
    20,
  );
  add(
    'world',
    'Paralel dünyalar',
    'ideas',
    ['lab', me],
    'Bir anıyı yeniden oynamak hangi yeni karara yol açar?',
    21,
  );
  add(
    'coffee',
    'Kahve molası',
    'journal',
    ['uni', 'ece', 'library'],
    'Kütüphanede sunumdan önceki son yarım saati birlikte geçirmek iyi geldi.',
    22,
  );
  add(
    'archive',
    'Hafıza izinleri',
    'notes',
    ['lab', 'world'],
    'Ses kaydını saklamadan onaylanan metni aktarmak.',
    20,
  );
  add(
    'pitch',
    'Prova · İlk tur',
    'plays',
    ['demo', 'ece'],
    'Sunumu paylaşmayı seçtin. Ece ilk bölümü üstlendi.',
    19,
    1,
  );
  add(
    'pitch2',
    'Prova · İkinci tur',
    'plays',
    ['demo', 'ece'],
    'Ece açılışı yaptı. Sorulara sen yanıt verdin.',
    21,
    1,
  );
  add('delay', 'Lansman provası', 'plays', ['plan', 'lab'], 'Ekibi bölecek işi erteledin.', 20, 1);
  // Each subgraph shares a place or project and has its own contacts and memories.
  const branch = (parent: string, entries: [Kind, string][]) => {
    const root = profile.items.find((x) => x.id === parent)!;
    let last = parent;
    for (const [kind, list] of entries) {
      list.split('|').forEach((value, i) => {
        const [label, tag, id] = value.split('/');
        const key = id || 'e' + profile.items.length;
        const links = [parent];
        if (i % 2 === 1 && last !== parent) links.push(last);
        if (i % 3 === 0 && parent !== me) links.push(me);
        add(
          key,
          label,
          kind,
          links,
          tag || root.title + ' · ' + kinds[kind],
          22 - (profile.items.length % 15),
        );
        last = key;
      });
    }
  };
  branch('uni', [
    [
      'people',
      'Ece Kaya/Proje ortağı/ece|Emre Aras/Laboratuvar ekibi|Selin Uzun/Tasarım kulübü|Doruk Akay/Fizik topluluğu|İpek Yılmaz/Bitirme projesi|Can Güneş/Ders arkadaşı|Lara Tan/Sunum grubu|Bora Şen/Kampüs radyosu',
    ],
    [
      'places',
      'EA Binası/Proje sunumları/ea|Merkez Kütüphane/Çalışma grubu/library|Çim Alan|Doğu Kampüs|Bilkent Cyberpark|Mithat Çoruh|B Blok',
    ],
    ['groups', 'Robotik Kulübü|Bilkent ACM|Tasarım ekibi|Sinematek'],
    ['events', 'Dönem jürisi|Proje teslimi|Sunum provası|Atölye günü'],
    ['meetings', 'Danışman görüşmesi|Araştırma grubu|Kampüs buluşması'],
    ['notes', 'Olasılık notları|Jüri soruları|Ders planı|Son deneme'],
  ]);
  branch('lab', [
    [
      'people',
      'Deniz Yalçın/Ürün tasarımı/deniz|Fatih Aydın/Araştırma|Arda Tan/Mühendislik|Sena Köse/Ürün geliştirme|Mert Ceylan/Veri bilimi|Kaan Ersoy/Geliştirici|Elif Güner/Araştırmacı|Barış Polat/Görüşme grubu|Sinan Uslu/Tasarımcı|Cem İzmir/Yazılım ekibi',
    ],
    ['places', 'Stüdyo/Ürün odası/office|Toplantı odası|Sanat atölyesi|İstanbul'],
    ['projects', 'Davranış modeli|Kişisel dünya|Forenod Köyü|Canlı ağ|Sesli arşiv'],
    ['goals', 'İlk pilot|Demo günü|Model doğrulama|Dünya tasarımı'],
    ['ideas', 'Bağlam hafızası|Karar provası|Kişisel ajan|Niyet modeli|Sosyal öğrenme'],
    ['meetings', 'Haftalık plan|Model incelemesi|İlk görüşmeler|Tasarım kritiği|Yol haritası'],
    ['decisions', 'Dar pilot|İki kişilik ekip|Önce gizlilik|Kapsam sınırı'],
  ]);
  branch('world', [
    ['ideas', 'Alternatif gelecek|Hafıza grafiği|Aktif öğrenme|Rol değişimi|Köyde bir gün'],
    ['notes', 'Sosyal simülasyon|Geri bildirim|Güven aralığı|Karar günlüğü|Oyun içi hedefler'],
    ['projects', 'Kampüs haritası|Zaman çizgisi|Yankı deneyi'],
  ]);
  branch('coffee', [
    ['people', 'Ada Karaca|Ozan Avcı|Ceren Soylu|Alara Koç|Berk Arı|Naz Eren'],
    ['places', 'Ankara|Tunalı|Seğmenler|Kuğulu Park'],
    ['notes', 'Sabah yürüyüşü|Uzun bir gün|Ekip yemeği|Hafta sonu|Dönüm noktası'],
    ['events', 'Akşam kahvesi|Kitap buluşması|Ankara gezisi'],
    ['goals', 'Koşu rutini|Daha çok okumak|Birlikte üretmek'],
  ]);
  // Its diary, in its own words. What it is turning over is only ever said in passing.
  const pages: [number, string, string][] = [
    [-13, 'Plan günü', 'Ders, lab, yine ders. Ece’yle bitirme projesinin planını yaptık, iyi geldi. Bilgisayar mühendisliği son sınıf böyle bir şeymiş.'],
    [-9, 'Tunalı', 'Deniz’le Tunalı’da kahve içtik, çok güldük. Eve yürüyerek döndüm.'],
    [-6, 'Hocayla', 'Danışman hocamla konuştum. Doktora yapmayı hiç düşündün mü dedi. Güldüm geçtim ama aklımda kaldı.'],
    [-2, 'Yetişmedi', 'Gece geç saate kadar çalıştım, sunum yine yetişmedi. Yorgunum, keyfim yok.'],
    [1, 'Kuğulu', 'Ece’yle kütüphanede çalıştık, sonra Kuğulu Park’ta yürüdük. İyi geldi.'],
    [5, 'Doğum günü', 'Artık 23 yaşındayım. Deniz’le Ece sürpriz yapmış, çok mutlu oldum.'],
    [8, 'Bozulan demo', 'Demo bozuldu, gece geç saate kadar çalıştık. Moralim bozuk.'],
    [12, 'Selin', 'Selin Hollanda’da doktoraya başvurmuş. Ben de doktoraya başvursam mı diye düşündüm bütün gün.'],
    [15, 'Koşu', 'Uzun zaman sonra ilk kez koştum. Çok iyi geldi, keyfim yerinde.'],
    [18, 'Uykusuz', 'Yine gece geç saate kadar çalıştım. Uykusuzum, kimseyle konuşmak istemedim.'],
    [20, 'Yeni fikir', 'Deniz’le uzun uzun konuştuk, güzeldi. Belki ocaktaki hackathona gireriz. Onu İstanbul’dan bir şirket aramış, gidip gitmeyeceğini bilmiyor.'],
    [22, 'Sahil lafı', 'Ece’yle yürüdük, keyifliydi. Mezun olunca İzmir’e taşınsam mı diye konuştum onunla.'],
    [24, 'Dört yıl', 'Sabah koştum. Doktora yine aklımda. Araştırma güzel ama dört yıl uzun geliyor.'],
  ];
  pages.forEach(([day, title, text], i) => add('g' + (i + 1), title, 'journal', [me, ...(/Ece/.test(text) ? ['ece'] : []), ...(/Deniz/.test(text) ? ['deniz'] : [])], text, day));
  profile.saved = ['world', 'plan', 'test'];
  profile.items.sort((a, b) => b.at.localeCompare(a.at));
  profile.hinges = openOf(Date.now());
  profile.sealed = sealedOf(Date.now());
  return profile;
}
export const fixtures: Reminder[] = [
  ['Karar', 'Ürün toplantısı', 'Sesli prototipi lansmanı geciktirmeden dene.', 'plan', 'play'],
  ['Yarın', 'Ece ile proje sunumu', 'Canlı demoyu kimin sunacağını kararlaştır.', 'demo', 'play'],
  ['Takip', 'Deniz Yalçın', 'Tasarım ekibinden son prototipi iste.', 'deniz', 'task'],
  ['Günlük', 'EA çıkışında', 'Dünkü konuşmayı Ece’nin gözünden tekrar oyna.', 'voice', 'play'],
  ['Hatırlatma', 'İlk beş kullanıcı', 'Görüşmeler için üç soru hazırla.', 'test', 'task'],
  ['Görüşme', 'Haftalık plan', 'Ürün ekibinin ertelediği işleri gözden geçir.', 'focus', 'task'],
  ['Prova', 'Görev paylaşımı', 'Sunumun ilk kısmını üstlenseydin ne değişirdi?', 'role', 'play'],
  ['Yarın', 'Tasarım provası', 'Beş kişilik deneme için akışı belirle.', 'tom', 'task'],
  ['Not', 'Hafıza izinleri', 'Ses kayıtlarının saklama süresini belirle.', 'archive', 'task'],
  ['Simülasyon', 'Paralel dünyalar', 'Aynı kararı başka bir rolle dene.', 'world', 'play'],
  ['Takip', 'Kütüphanede buluşma', 'Sunum kaydını Ece ile kontrol et.', 'coffee', 'task'],
  ['Oyun', 'İkinci tur', 'Provanı ilk turla karşılaştır.', 'pitch2', 'play'],
].map(([label, title, detail, target, type], i) => ({
  id: 'alert-' + target,
  label,
  title,
  detail,
  at: date(25 - Math.floor(i / 3)),
  target,
  type: type as Reminder['type'],
}));
export function alerts(p: Profile, sample: boolean, now: number) {
  // Nothing is left for them to do here: only what is near on the calendar is said.
  const notices: Reminder[] = p.items
    .filter((n) => (n.kind === 'events' || n.kind === 'meetings') && (n.filled ? n.day && n.state === 'olacak' : n.state !== 'olmadi') && nextOf(n, now) > now - 36e5 * ((n.filled && !n.clock) || n.whole ? 12 : 1) && nextOf(n, now) < now + 36 * 36e5)
    .map((n) => ({ ...n, at: new Date(nextOf(n, now)).toISOString() }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((n) => ({
      id: 'gun.' + n.id + '.' + n.at.slice(0, 16),
      label: broughtBy(n),
      at: n.at,
      target: n.id,
      title: n.title,
      detail: saidDay(Date.parse(n.at), now, n.filled ? !!n.clock : !n.whole),
      type: 'play',
    }));
  return notices
    .concat(sample ? fixtures : [])
    .filter(
      (a) => p.items.some((i) => i.id === a.target) && !p.done.includes(a.id) && !(p.snooze[a.id] > now),
    );
}
/** Names they put right once are written right from then on. */
export const written = (text: string, fixes: Profile['fixes']) => (fixes ?? []).filter((f) => !f.soft).reduce((t, f) => t.replace(new RegExp(`(?<![\\p{L}\\d])${f.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'gu'), f.to), text);
const lastVowel = (s: string) => [...s.toLocaleLowerCase('tr-TR')].reverse().find((c) => 'aıoueiöüâîå'.includes(c)) ?? 'e';
/** The ending one name had, as the other has it: "Selim'e" is "Selma'ya". */
/** "Üniversitesi'nde", and not "Üniversitesi'de". */
const NOUN = /\s(?:üniversitesi|enstitüsü|fakültesi|lisesi|\S*okulu|koleji|merkezi|hastanesi|bankası|vakfı|müzesi|bölümü|programı|akademisi|derneği|şirketi|fabrikası)$/iu;
function hung(end: string, from: string, to: string): string {
  const v = lastVowel(to), back = 'aıouâå'.includes(v), high = 'aıâå'.includes(v) ? 'ı' : 'ei'.includes(v) || v === 'î' ? 'i' : 'ou'.includes(v) ? 'u' : 'ü', open = (s: string) => /[aıoueiöüâîå]$/i.test(s.toLocaleLowerCase('tr-TR'));
  let e = end.toLocaleLowerCase('tr-TR'); if (open(from)) e = e.replace(/^[yns](?=[aeıiuü])/, ''); if (open(to) && /^[aeıiuü]/.test(e)) e = (/^[ıiuü]n$/.test(e) ? 'n' : 'y') + e; if (open(to) && /^l[ae]$/.test(e)) e = 'y' + e; if (!open(to)) e = e.replace(/^yl/, 'l');
  e = e.replace(/[ae]/g, back ? 'a' : 'e').replace(/[ıiuü]/g, high); if (NOUN.test(to)) e = e.replace(/^(?=[dt][ae])|^y(?=[ae]$|[ıiuü]$)/, 'n'); return e.replace(/^[dt](?=[ae])/, /[fstkçşhpx]$/i.test(to) ? 't' : 'd').replace(/^n[t](?=[ae])/, 'nd');
}
/** One name written for another in a text, with whatever ending hangs on it, set apart or run into it. */
export function respelled(text: string, from: string, to: string): string {
  const w = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), END = '(?:y?[ıiuüae]|n?[ıiuü]n|n?[dt][ae]n?|y?l[ae])', /* Run into a short name an ending may be another name: "Selina" is not "Selin’e". */ RUN = from.length > 4 ? '(?:[yn][ıiuüae]|n?[ıiuü]n|n?[dt][ae]n?|y?l[ae])' : '(?!)'; return text.replace(new RegExp(`(?<![\\p{L}\\d])${w}(?:(['’])(${END})(?![\\p{L}\\d])|(${RUN})(?![\\p{L}\\d])|(?![\\p{L}\\d]))`, 'gu'), (_, q?: string, a?: string, b?: string) => to + (a ?? b ? (q ?? '’') + hung((a ?? b)!, from, to) : ''));
}
/** What the one is to the other, by the two ends. */
export const tieKey = (a: string, b: string) => (a < b ? a + ' ' + b : b + ' ' + a);
export function tieWords(profile: Profile) {
  const all = new Map<string, string>();
  for (const n of profile.items) for (const t of n.ties ?? []) if (t.as) all.set(tieKey(t.a, t.b), t.as);
  return all;
}
/** What nobody said and the desk worked out, by the two ends, with why. */
export function thoughts(profile: Profile) {
  const all = new Map<string, string>(), said = new Set<string>(); for (const n of profile.items) for (const t of n.ties ?? []) if (t.thought) all.set(tieKey(t.a, t.b), t.quote); else said.add(tieKey(t.a, t.b)); for (const k of said) all.delete(k); return all;
}
/** Something they said is not a thing in their life; what it was about is. The story, a page of the diary, a talk brought from elsewhere (C166). */
export const isTelling = (n: Item) => !!n.story || n.kind === 'journal' || (n.kind === 'notes' && n.src === 'ChatGPT');
const spoken = (s: string) => ' ' + lower(s).replace(/['’]/g, '').replace(/[^\p{L}\d]+/gu, ' ').trim() + ' ';
/** A name as it stands in a sentence, with whatever ending it was given there; not a longer word that only begins like it. */
const standsIn = (words: string, name: string) => { const x = spoken(name).trimEnd(); return x.length > 3 && words.includes(x) && new RegExp(x + '(?:y?[iuü]|[yn]?[ae]|n?[iuü]n|n?[dt][ae](?:n|ki)?|y?l[ae]|l[ae]r[a-zçğöşü]*)? ').test(words); };
/** What there is of them on the map: people, places, plans and what ties them, never the telling itself. */
export function graphItems(profile: Profile) {
  const byId = new Map(profile.items.map((n) => [n.id, n]));
  const join = (a: string, b: string) => {
    const x = byId.get(a), y = byId.get(b);
    if (a === me || b === me) {
      const n = a === me ? y : x;
      if (n && !n.links.includes(me)) byId.set(n.id, { ...n, links: [...n.links, me] });
    } else if (x && y && !x.links.includes(b) && !y.links.includes(a)) byId.set(a, { ...x, links: [...x.links, b] });
  };
  for (const n of profile.items) for (const t of n.ties ?? []) join(t.a, t.b);
  const tellings = profile.items.filter(isTelling); if (!tellings.length) return [...byId.values()];
  // What a plan was said with hangs on that plan: the place it is at, the project it is for. Being told on the same evening ties nothing.
  const page = new Map(tellings.map((n) => [n.id, n]));
  for (const n of profile.items) {
    if (!n.filled || isTelling(n)) continue; const words = spoken([n.title, n.text, n.result ?? ''].join(' '));
    for (const id of new Set((n.from ?? []).flatMap((g) => page.get(g)?.links ?? []))) { const t = byId.get(id); if (t && t.id !== n.id && !t.filled && !isTelling(t) && [t.title, ...(t.aka ?? [])].some((x) => standsIn(words, x))) join(n.id, t.id); }
  }
  // Each thing hangs on whatever it belongs to, and only what belongs to nothing else on them directly.
  for (const n of tellings) byId.delete(n.id);
  const loose = new Set(tellings.flatMap((n) => n.links)); for (const [id, n] of byId) if (n.links.some((l) => page.has(l))) { loose.add(id); byId.set(id, { ...n, links: n.links.filter((l) => !page.has(l)) }); }
  const near = touching([...byId.values()]), reached = new Set<string>(), spread = (from: string) => { const queue = [from]; reached.add(from); for (let q = queue.pop(); q; q = queue.pop()) for (const o of near.get(q) ?? []) if (!reached.has(o)) { reached.add(o); queue.push(o); } };
  spread(me);
  for (const id of [...loose].sort((a, b) => (near.get(b)?.size ?? 0) - (near.get(a)?.size ?? 0))) if (byId.has(id) && !reached.has(id)) { join(id, me); spread(id); }
  return [...byId.values()];
}
/** What happens on a day and is over: it stands in the calendar and on the card of what it belongs to. "First exam", "second exam" are no points on a map of a life (C179). */
export const passes = (n: Pick<Item, 'kind'>) => n.kind === 'events' || n.kind === 'meetings' || n.kind === 'plays';
/** What of these stands on the map: what stays. Whoever hung on them only by such a day hangs on whoever told it. */
export function onMap(items: Item[]): Item[] {
  const left = items.filter((n) => !passes(n)); if (left.length === items.length) return items; const reach = (xs: Item[]) => { const near = touching(xs), seen = new Set([me]), queue = [me]; for (let q = queue.pop(); q; q = queue.pop()) for (const o of near.get(q) ?? []) if (!seen.has(o)) { seen.add(o); queue.push(o); } return { near, seen }; };
  const before = reach(items).seen, out = new Map(left.map((n) => [n.id, n])); let now = reach(left); for (const n of [...left].sort((a, b) => (now.near.get(b.id)?.size ?? 0) - (now.near.get(a.id)?.size ?? 0))) if (before.has(n.id) && !now.seen.has(n.id)) { out.set(n.id, { ...n, links: [...n.links, me] }); now = { ...now, seen: reach([...out.values()]).seen }; }
  return [...out.values()];
}
/** Who stands beside whom among these, by what ties them. */
export function touching(items: Item[]) {
  const near = new Map<string, Set<string>>([[me, new Set()], ...items.map((n) => [n.id, new Set<string>()] as [string, Set<string>])]);
  for (const n of items) for (const l of n.links) if (l !== n.id && near.has(l)) { near.get(n.id)!.add(l); near.get(l)!.add(n.id); }
  return near;
}
export function neighbors(profile: Profile, item: Item) {
  const nodes = [owner(profile), ...profile.items];
  const related = new Set(
    profile.items
      .flatMap((n) => n.ties ?? [])
      .flatMap((t) => (t.a === item.id ? [t.b] : t.b === item.id ? [t.a] : [])),
  );
  return nodes.filter((x) => related.has(x.id) || item.links.includes(x.id) || x.links.includes(item.id));
}
export const canPlay = (n: Item) =>
  !n.story &&
  [
    'meetings',
    'events',
    'notes',
    'journal',
    'decisions',
    'ideas',
    'projects',
    'goals',
    'career',
    'education',
    'skills',
  ].includes(n.kind);
export function addBatch(profile: Profile, items: Item[]) {
  const all = [...profile.items];
  // Keep an external identity across refreshes. A user's extra links and outcomes survive.
  const incoming = items.map((n) => ({ ...n, links: [...n.links] }));
  for (const n of incoming) {
    const prev = n.external ? all.find((i) => i.src === n.src && i.external === n.external) : undefined;
    if (prev) {
      n.id = prev.id;
      n.links = [...prev.links.filter((id) => !prev.autoLinks?.includes(id)), ...n.links];
      if (n.analysis && prev.text === n.text && prev.analysis === 'done') {
        n.analysis = 'done';
        n.links.push(...(prev.autoLinks ?? []));
        n.autoLinks = prev.autoLinks;
        n.ties = prev.ties;
      }
      n.result = prev.result;
      n.actualChoice = prev.actualChoice;
      n.axis = prev.axis;
    }
    if (!n.links.length) n.links = [me];
    const body = lower(n.title + ' ' + n.text);
    if (!n.analysis)
      for (const x of all) {
        if (x.id === n.id || x.title.length < 4 || x.links.includes(n.id)) continue;
        if (body.includes(lower(x.title))) n.links.push(x.id);
        else if (
          ['people', 'places', 'groups', 'projects', 'education', 'career', 'skills'].includes(n.kind) &&
          n.title.length >= 4 &&
          lower(x.text).includes(lower(n.title))
        )
          n.links.push(x.id);
      }
    n.links = [...new Set(n.links)].filter((id) => id !== n.id);
    const index = all.findIndex((x) => x.id === n.id);
    if (index >= 0) all[index] = n;
    else all.unshift(n);
  }
  return { ...profile, items: all };
}
