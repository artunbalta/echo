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
/** One choice made by the person, and how likely their echo had held it beforehand. */
export type Choice = { d: string; yes: boolean; p: number; at: number };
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
  autoTitle?: boolean;
  autoLinks?: string[];
  derived?: boolean;
  ties?: { a: string; b: string; quote: string }[];
  axis?: 'katki' | 'risk';
  /** What was chosen inside one of the parallel worlds (C145). */
  picks?: Choice[];
  result?: string;
  external?: string;
};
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
  /** What was misheard, and when they said so: nothing before that moment counts for it. */
  deaf?: Partial<Record<string, number>>;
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
    [20, 'Yeni fikir', 'Deniz’le uzun uzun konuştuk, güzeldi. Belki ocaktaki hackathona gireriz.'],
    [22, 'Sahil lafı', 'Ece’yle yürüdük, keyifliydi. Mezun olunca İzmir’e taşınsam mı diye konuştum onunla.'],
    [24, 'Dört yıl', 'Sabah koştum. Doktora yine aklımda. Araştırma güzel ama dört yıl uzun geliyor.'],
  ];
  pages.forEach(([day, title, text], i) => add('g' + (i + 1), title, 'journal', [me, ...(/Ece/.test(text) ? ['ece'] : []), ...(/Deniz/.test(text) ? ['deniz'] : [])], text, day));
  profile.saved = ['world', 'plan', 'test'];
  profile.items.sort((a, b) => b.at.localeCompare(a.at));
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
  const notices: Reminder[] = p.items
    .filter((n) => n.id.startsWith('u-') && n.kind !== 'plays' && !n.derived)
    .map((n) => ({
      id: n.id,
      label: n.src,
      at: n.at,
      target: n.id,
      title: n.title,
      detail: n.text || 'Kaydı gözden geçir.',
      type: ['events', 'meetings', 'decisions', 'journal'].includes(n.kind) ? 'play' : 'task',
    }));
  return notices
    .concat(sample ? fixtures : [])
    .filter(
      (a) => p.items.some((i) => i.id === a.target) && !p.done.includes(a.id) && !(p.snooze[a.id] > now),
    );
}
export function graphItems(profile: Profile) {
  const byId = new Map(profile.items.map((n) => [n.id, n]));
  for (const n of profile.items)
    for (const t of n.ties ?? []) {
      const a = byId.get(t.a),
        b = byId.get(t.b);
      if (a && b && !a.links.includes(b.id) && !b.links.includes(a.id))
        byId.set(a.id, { ...a, links: [...a.links, b.id] });
    }
  return [...byId.values()];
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
