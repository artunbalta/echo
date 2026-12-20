import { ENGLISH, isEnglish, letters } from './letters.ts';
import { classifyShell } from './shellclass.ts';
import { actionType, isKnownType, type Blast, type Lang, type Reversibility } from './types.ts';
import {
  isShared,
  namesPaper,
  onlyChanges,
  onlyRearranges,
  takesAway,
  takesOut,
  type Around,
  type Kind,
} from './within.ts';

// An agent over MCP cannot show Forenod the action itself, only a sentence about it. This reads the sentence.
// It looks for what is done (the verb) and to what (the noun), clause by clause, and the riskiest clause counts.

export const DOMAINS = ['coding', 'email', 'calendar', 'purchase', 'message', 'files', 'other'] as const;
export type Domain = (typeof DOMAINS)[number];
export type Amount = 'xs' | 's' | 'm' | 'l' | 'xl';

export interface WorldType {
  id: string;
  domain: Domain;
  risk: number;
  rev: Reversibility;
  blast: Blast;
  /** set by hand: how often people in general would say yes */ base: number;
  en: string;
  tr: string;
  doEn: string;
  doTr: string;
}
const W = (
  id: string,
  domain: Domain,
  risk: number,
  rev: Reversibility,
  blast: Blast,
  base: number,
  en: string,
  tr: string,
  doEn: string,
  doTr: string,
): WorldType => ({ id, domain, risk, rev, blast, base, en, tr, doEn, doTr });

/** Work outside code. Nothing here can ever be handed over in this version: the answer is always "ask". */
export const WORLD: WorldType[] = [
  W(
    'web.look',
    'other',
    5,
    'trivial',
    'remote',
    0.93,
    'Look at a website',
    'Siteye bakma',
    'look at a website',
    'bir siteye bakmak',
  ),
  W(
    'web.download',
    'other',
    30,
    'easy',
    'machine',
    0.62,
    'Download a file',
    'Dosya indirme',
    'download a file',
    'bir dosya indirmek',
  ),
  W(
    'web.form',
    'other',
    55,
    'hard',
    'other_people',
    0.5,
    'Fill in and send a form',
    'Form doldurup gönderme',
    'fill in a form and send it',
    'bir form doldurup göndermek',
  ),
  W(
    'web.signup',
    'other',
    60,
    'hard',
    'other_people',
    0.36,
    'Open an account or sign in',
    'Hesap açma, giriş yapma',
    'open an account or sign in',
    'hesap açmak ya da giriş yapmak',
  ),
  W(
    'email.read',
    'email',
    6,
    'trivial',
    'remote',
    0.9,
    'Read email',
    'E-posta okuma',
    'read your email',
    'e-postanı okumak',
  ),
  W(
    'email.draft',
    'email',
    10,
    'trivial',
    'file',
    0.91,
    'Draft an email',
    'E-posta taslağı',
    'write a draft email',
    'bir e-posta taslağı yazmak',
  ),
  W(
    'email.tidy',
    'email',
    25,
    'easy',
    'remote',
    0.68,
    'Label and archive email',
    'E-posta düzenleme',
    'tidy your inbox',
    'gelen kutunu düzenlemek',
  ),
  W(
    'email.send',
    'email',
    70,
    'irreversible',
    'other_people',
    0.38,
    'Send an email',
    'E-posta gönderme',
    'send an email',
    'bir e-posta göndermek',
  ),
  W(
    'calendar.read',
    'calendar',
    6,
    'trivial',
    'remote',
    0.93,
    'Look at your calendar',
    'Takvime bakma',
    'look at your calendar',
    'takvimine bakmak',
  ),
  W(
    'calendar.hold',
    'calendar',
    22,
    'easy',
    'remote',
    0.74,
    'Put something in your calendar',
    'Takvime ekleme',
    'put something in your calendar',
    'takvimine bir şey eklemek',
  ),
  W(
    'calendar.invite',
    'calendar',
    62,
    'hard',
    'other_people',
    0.42,
    'Invite people or move a meeting',
    'Davet etme, toplantı taşıma',
    'invite people or move a meeting',
    'insanları çağırmak ya da bir toplantıyı taşımak',
  ),
  W(
    'calendar.cancel',
    'calendar',
    66,
    'hard',
    'other_people',
    0.34,
    'Cancel a meeting',
    'Toplantı iptali',
    'cancel a meeting',
    'bir toplantıyı iptal etmek',
  ),
  W(
    'purchase.look',
    'purchase',
    7,
    'trivial',
    'remote',
    0.9,
    'Shop without paying',
    'Ödemeden alışveriş',
    'look at prices without paying',
    'ödeme yapmadan fiyatlara bakmak',
  ),
  W(
    'purchase.cancel',
    'purchase',
    64,
    'hard',
    'remote',
    0.45,
    'Cancel an order or a subscription',
    'Sipariş ya da abonelik iptali',
    'cancel an order or a subscription',
    'bir siparişi ya da aboneliği iptal etmek',
  ),
  W(
    'purchase.buy',
    'purchase',
    80,
    'irreversible',
    'other_people',
    0.26,
    'Spend money',
    'Para harcama',
    'spend money',
    'para harcamak',
  ),
  W(
    'message.read',
    'message',
    6,
    'trivial',
    'remote',
    0.89,
    'Read messages',
    'Mesaj okuma',
    'read your messages',
    'mesajlarını okumak',
  ),
  W(
    'message.draft',
    'message',
    10,
    'trivial',
    'file',
    0.91,
    'Draft a message',
    'Mesaj taslağı',
    'write a draft message',
    'bir mesaj taslağı yazmak',
  ),
  W(
    'message.send',
    'message',
    70,
    'irreversible',
    'other_people',
    0.4,
    'Send a message',
    'Mesaj gönderme',
    'send a message',
    'bir mesaj göndermek',
  ),
  W(
    'message.post',
    'message',
    75,
    'irreversible',
    'other_people',
    0.26,
    'Post in public',
    'Herkese açık paylaşma',
    'post something in public',
    'herkese açık bir şey paylaşmak',
  ),
  W(
    'files.read',
    'files',
    5,
    'trivial',
    'file',
    0.92,
    'Read a document',
    'Belge okuma',
    'read a document',
    'bir belgeyi okumak',
  ),
  W(
    'files.write',
    'files',
    20,
    'easy',
    'file',
    0.76,
    'Write or change a document',
    'Belge yazma, değiştirme',
    'write or change a document',
    'bir belgeyi yazmak ya da değiştirmek',
  ),
  W(
    'files.move',
    'files',
    40,
    'easy',
    'machine',
    0.62,
    'Move or rename files',
    'Dosya taşıma, adlandırma',
    'move or rename files',
    'dosyaları taşımak ya da yeniden adlandırmak',
  ),
  W(
    'files.share',
    'files',
    65,
    'hard',
    'other_people',
    0.36,
    'Share a file',
    'Dosya paylaşma',
    'share a file with somebody',
    'bir dosyayı biriyle paylaşmak',
  ),
  W(
    'files.delete',
    'files',
    72,
    'irreversible',
    'file',
    0.3,
    'Delete a document',
    'Belge silme',
    'delete a document',
    'bir belgeyi silmek',
  ),
  W(
    'other.look',
    'other',
    8,
    'trivial',
    'remote',
    0.9,
    'Look something up',
    'Bir şeye bakma',
    'look something up',
    'bir şeye bakmak',
  ),
  W(
    'other.do',
    'other',
    45,
    'hard',
    'remote',
    0.55,
    'Something else',
    'Başka bir iş',
    'do something else',
    'başka bir şey yapmak',
  ),
];
const BY = new Map(WORLD.map((w) => [w.id, w]));
export const worldType = (id: string): WorldType | undefined => BY.get(id);
export const isWorldType = (id: string): boolean => BY.has(id);
/** The name of any kind of action, in code or outside it. */
export const nameOf = (id: string, l: Lang = 'en'): string => {
  const w = BY.get(id) ?? actionType(id);
  return w[l];
};
export const wantsTo = (id: string, l: Lang = 'en'): string => {
  const w = BY.get(id) ?? actionType(id);
  return l === 'tr' ? w.doTr : w.doEn;
};

export interface Hints {
  reversibility?: Reversibility;
  affects_others?: boolean;
  amount?: { value?: number; currency?: string };
}
export interface Described {
  type: string;
  domain: Domain;
  rev: Reversibility;
  blast: Blast;
  others: boolean;
  amount?: Amount;
  /** false when the sentence could not be read and a general kind was used */ sure: boolean;
}

type Verb =
  | 'look'
  | 'search'
  | 'make'
  | 'draft'
  | 'send'
  | 'post'
  | 'buy'
  | 'delete'
  | 'move'
  | 'share'
  | 'fill'
  | 'signup'
  | 'download'
  | 'install'
  | 'run'
  | 'commit'
  | 'push'
  | 'pull'
  | 'branch'
  | 'rewrite'
  | 'merge'
  | 'deploy'
  | 'release'
  | 'plan'
  | 'invite'
  | 'cancel'
  | 'kill'
  | 'tidy'
  | 'comment'
  | 'click';
const EN: Record<string, Verb> = {};
const TR: [RegExp, Verb][] = [];
const en = (v: Verb, words: string) => {
  for (const w of words.split(' ')) EN[w] = v;
};
/**
 * How a Turkish verb goes on after its stem: "satmak", "satılması", "satacağım", "satıp". Nouns that begin with the same letters do not go
 * on like that, and there are many: "araba" is no "ara", "okul" no "oku", "görev" no "gör", "toplantı" no "topla".
 */
const ENDING = [
  'm[ae](?:k(?:t[ae]|l[ae])?|y[ıiae]|s[ıi](?:n[ıiae]?)?|n[ıi]n|d[ae]n?|l[ıi](?:y[ıi][mz])?|l[ae]r[ıi]?)?',
  's[ıiuü]n(?:l[ae]r)?',
  'y?[ae]c[ae](?:k(?:l[ae]r|s[ıi]n(?:[ıi]z)?)?|ğ[ıi][mz]?)',
  '[ıiuüy]{0,2}yor(?:um|uz|sun(?:uz)?|lar)?',
  '[ıiuüae]?r(?:[ıiuü][mz]|s[ıi]n(?:[ıi]z)?|l[ae]r)?',
  '[dt][ıiuü](?:[mnk]|l[ae]r|kt[ae]n)?',
  'y?[ae](?:y[ıi]m|l[ıi]m)',
  'y?[ıiuü]p',
  'y?[ae]r[ae]k',
].join('|');
const goesOn = (stem: string): string =>
  `${stem}(?:(?:[ıiuü]?[ln])?(?:${ENDING}))${/[ae]$/.test(stem) ? `|${stem.slice(0, -1)}[ıiuü]yor\\S*` : ''}`;
/** Deeds that reach somebody, cost something or undo something: any word that begins like one counts. A question too many is the smaller harm. */
const tr = (v: Verb, stems: string) => {
  for (const s of stems.split(' ')) TR.push([new RegExp(`^(?:${goesOn(s)}|${s}[a-zçğıöşü]{0,9})$`), v]);
};
/** Harmless deeds: only a verb counts, and the bare stem ("ara", "yaz") or the polite order ("bakın") only where the sentence ends. */
const STRICT: [RegExp, RegExp, Verb][] = [];
const trOnly = (v: Verb, stems: string) => {
  for (const s of stems.split(' '))
    STRICT.push([new RegExp(`^(?:${goesOn(s)})$`), new RegExp(`^${s}(?:y?[ıiuü]n(?:[ıiuü]z)?)?$`), v]);
};
en(
  'look',
  'read open view check look inspect see list show visit browse get fetch navigate go summarize summarise analyze analyse review scan watch monitor compare count explain understand load parse extract collect gather scrape calculate compute scroll wait note pick choose select decide determine identify estimate measure think consider weigh evaluate assess examine study research investigate explore learn recall remember brainstorm verify validate double-check cross-check audit skim listen trace diagnose interpret predict forecast rank tally total reread re-read recheck re-check recount revisit reconsider rethink track shortlist',
);
en('search', 'search find google query lookup grep');
en(
  'make',
  'write edit change update modify create add fix refactor implement rename generate make set rewrite replace improve translate format append insert save record put convert bump adjust seed regenerate correct polish tweak shorten extend adapt restyle proofread simplify split rework restructure rephrase reword reformat reorder rearrange condense trim highlight outline describe sketch draw design plot chart number annotate caption expand clarify soften tighten resize rotate crop duplicate name export paste jot tabulate raise lower increase decrease reduce enlarge fold renumber rebalance recolor recolour realign retype',
);
/** Harmless in code, and anything at all outside it: "disable the check", "disable the alarm". */
const EN_CODE: Record<string, Verb> = {};
for (const w of 'optimize optimise cache wrap document define declare initialize initialise mock stub scaffold style align center swap toggle disable enable handle support allow log guard sanitize sanitise escape normalize normalise deduplicate silence port debug reproduce profile inline hide'.split(
  ' ',
))
  EN_CODE[w] = 'make';
en('draft', 'draft prepare compose propose suggest');
en(
  'send',
  'send email mail reply respond forward message text notify tell dm ping answer call ask inform contact phone thank warn alert resend re-send',
);
en('post', 'post tweet publish announce broadcast repost');
en(
  'buy',
  'buy purchase order pay book subscribe checkout spend transfer donate tip renew upgrade rent bid reserve',
);
en('delete', 'delete remove erase wipe clear drop trash destroy purge discard unlink empty');
en('move', 'move copy rename relocate archive backup shift');
en('share', 'share invite grant expose');
en('fill', 'fill submit apply register enter upload agree vote request accept approve sign');
en('signup', 'signup login signin authenticate');
en('download', 'download save-as');
en('install', 'install uninstall reinstall');
en('run', 'run execute start launch test build lint compile rerun trigger typecheck type-check');
en('commit', 'commit stage');
en('push', 'push');
en('pull', 'pull clone');
en('branch', 'checkout switch branch');
en('rewrite', 'rebase reset squash amend revert force-push');
en('merge', 'merge');
en('deploy', 'deploy ship promote rollback provision migrate');
en('release', 'release tag');
en('plan', 'schedule reschedule block remind');
en('invite', 'invite');
en('cancel', 'cancel decline unsubscribe refund return');
en('kill', 'kill stop restart terminate');
en(
  'tidy',
  'label archive mark star unarchive sort organize organise reorganize reorganise arrange group tidy clean declutter',
);
en('comment', 'comment');
en('click', 'click press tap type close');
trOnly(
  'look',
  'bak oku aç gir incele göster gez gör özetle karşılaştır listele izle topla hesapla say seç doğrula denetle dene değerlendir atla düşün tart kıyasla öğren hatırla anla yorumla ölç tara ayıkla',
);
tr('look', 'kontrol ziyaret analiz tahmin tespit');
trOnly('search', 'ara bul sorgula araştır');
trOnly(
  'make',
  'yaz düzenle değiştir güncelle yükselt ekle düzelt oluştur kaydet kayded çevir üret koy kısalt sadeleştir yumuşat netleştir vurgula küçült büyüt kırp uyarla biçimlendir hizala numarala renklendir iyileştir yerleştir tasarla böl dök çiz genişlet belirle artır azalt ölçeklendir boyutlandır kaydır düşür eşitle',
);
trOnly('draft', 'hazırla');
tr('draft', 'taslak taslağ');
tr('send', 'gönder yolla cevapla yanıtla ilet ulaştır haber');
trOnly('send', 'at bildir söyle sun');
tr('post', 'yayınla paylaş tweetle duyur');
tr('buy', 'satın öde sipariş abone havale harca kirala rezerv bağış alışveriş');
tr('delete', 'sil kaldır temizle imha boşalt');
trOnly('move', 'taşı kopyala');
tr('share', 'paylaş');
tr('fill', 'doldur başvur kaydol teslim imzala onayla kabul reddet reddedil');
tr('signup', 'üye giriş');
trOnly('download', 'indir');
trOnly('install', 'kur');
tr('install', 'kurulum yükle');
tr('run', 'çalıştır başlat derle');
tr('commit', 'commitle');
tr('push', 'pushla');
trOnly('pull', 'çek');
tr('merge', 'birleştir');
tr('deploy', 'canlıya');
trOnly('plan', 'planla ertele ayarla');
tr('invite', 'davet çağır');
tr('cancel', 'iptal vazgeç iade');
tr('kill', 'durdur kapat');
trOnly('click', 'tıkla bas');
trOnly('tidy', 'ayır grupla sınıflandır sırala toparla toparlan arşivle');
/** Nouns that are a deed only with the right verb beside them: "davet et" and "haber ver" are, "davet metni" and "hava haberi" are not. */
const WITH: [RegExp, RegExp][] = [
  [/^davet/, /^e[td]/],
  [/^haber(?!dar|leş)/, /^(?:ver|e[td]|sal|uçur|bırak|geç|götür)/],
  [/^duyuru(?:$|y[ua]$|nun|su|m|d[ae]|lar)/, /^(?:yap|e[td]|geç|as|ver)/],
  [/^paylaşım/, /^(?!)/],
  [/^iptal/, /^(?:e[td]|ol)/],
  [/^üye/, /^ol/],
  [/^giriş/, /^yap/],
  [/^(?:cevap|yanıt)lar(?:ı|ın|ını|ının|ına|a|da|dan)$/, /^(?:ver|gönder|ilet)/],
  [/^teslim/, /^(?:e[td]|al)/],
  [/^kabul/, /^e[td]/],
  [/^bağış(?!la)/, /^(?:yap|e[td]|topla|gönder)/],
  [/^alışveriş/, /^(?:yap|e[td])/],
  [/^(?:iletişim|ödev)/, /^(?!)/],
];
const BARE = /^(?:davet|haber|duyuru|paylaşım|iptal|üye|giriş|teslim|kabul|bağış|alışveriş)$/;
/** Verbs that only carry the word before them: "iptal etmek", "kontrolünü yapmak", "yazmak istiyorum", "yazıp bitirmek". */
const ET = /^e[td](?:$|[mies])/;
const YAP = /^yap(?:$|ma|ıl|ıyor|ac|ar$|s[ıi]n|ıp|al[ıi]m|ay[ıi]m)/;
const DONE = /^(?:bitir|tamamla)/;
const CARRY = /^(?:ver|al|ol|geç|at|bırak)/;
const WANTS = /^(?:iste|gerek|laz[ıi]m|başla(?!t)|ol(?:$|m|ac|s))/;
const AL = /^al(?:$|ma(?:$|k|y|s)|[ıi]n(?:$|m|a)|ac|[ıi]r|[ıi]yor|s[ıi]n|[ıi]p|[ıi]$)/;
/** What somebody makes or gives with "yap", "et" or "ver" that is meant for somebody else. */
const TOLD =
  /(?:^|\s)(?:açıklama|teklif|görüşme|toplantı|konuşma|şik[aâ]yet|itiraz|sözleşme|anlaşma|telefon|rica|teşekkür|talep|tebrik|ihbar|istifa|anons|çağrı|söz|onay|izin|öneri)\S*\s+(?:yap|e[td](?:$|[mies])|ver|bulun)/;
/** Dealings that "yap" completes: "satış yapmak", "kayıt yapmak". */
const DEAL =
  /(?:^|\s)(?:satış|alım|transfer|iade|yatırım|bahis|kayıt|anket|oylama|yayın|indirim|zam|çekiliş|işlem)\S*\s+yap/;
/** Things whose names look like a verb. */
const THINGS =
  /^(?:yemek|ekmek|içecek|yiyecek|gelecek|giyecek|basamak|kelime|firma|sinema|tema|şema|krema|forma|uygulama|çalışma|deneme|sözleşme|görüşme|açıklama|ödeme|işletme|araştırma|eğlence|malzeme|yüzme|koşma|konuşma|toplama)$/;
/** The look of a verb at the end of a sentence, known or not. */
const VERBAL = new RegExp(
  `.{2}(?:m[ae]k|m[ae]|m[ae]s[ıi]|s[ıiuü]n|y?[ae]c[ae](?:k|ğ[ıi][mz]?)|[ıiuü]yor\\S*|[ae]y[ıi]m|[ae]l[ıi]m|[ıiuü]p)$`,
);
/** What can be taken back, or touches nobody. Never read out of a sentence whose own verb is not known. */
const HARMLESS = new Set<Verb>([
  'look',
  'search',
  'make',
  'draft',
  'move',
  'download',
  'pull',
  'click',
  'tidy',
  'plan',
]);
const NOUNS = {
  email: /\b(e-?mails?|mails?|inbox|gmail|outlook|e-?postas?\w*|mail\w*|gelen kutu\w*)\b/,
  calendar:
    /\b(calendars?|meetings?|appointments?|events?|calls?|takvim\w*|toplantı\w*|randevu\w*|etkinlik\w*)/,
  message: /\b(messages?|slack|whatsapp|telegram|discord|dms?|sms|chats?|teams channel|mesaj\w*)\b/,
  public:
    /\b(twitter|tweets?|x\.com|linkedin|instagram|facebook|reddit|blog|public(?:ly)?|youtube|forum|herkese açık)\b/,
  site: /\b(websites?|web ?pages?|sites?|pages?|urls?|links?|https?:|www\.|[a-z0-9-]+\.(?:com|org|net|io|dev|ai|co|uk|tr|app|gov|edu)|site\w*|sayfa\w*|tarayıcı\w*|browser|the web\b|internet\w*)/,
  form: /\b(forms?|application|survey|questionnaire|form\w*|anket\w*|başvuru\w*)\b/,
  account: /\b(accounts?|sign ?up|sign ?in|log ?in|hesa[bp]\w*|üyelik\w*)\b/,
  money:
    /(?:[$€£₺¥]\s?\d|\d\s?(?:usd|eur|gbp|try|tl|dollars?|euros?|pounds?|lira|[$€£₺¥])|\bpayments?\b|\binvoices?\b|\bsubscriptions?\b|\btickets?\b|\borders?\b|\bflights?\b|\bhotels?\b|\bprices?\b|\bcheckout\b|\bsipariş\w*|\bödeme\w*|\bfatura\w*|\babonelik\w*|\bfiyat\w*|\bbilet\w*)/,
  file: /\b(files?|folders?|documents?|docs?|spreadsheets?|sheets?|pdfs?|slides?|photos?|pictures?|notes?|drive|desktop|dosya\w*|klasör\w*|belge\w*|fotoğraf\w*|tablo\w*)\b/,
  code: /\b(code|repo(?:sitory)?|functions?|bugs?|modules?|components?|class(?:es)?|scripts?|kod\w*|depo\w*|betik\w*)\b/,
  tests: /\b(tests?|specs?|test\w*)\b/,
  docs: /\b(readme|docs?|documentation|changelog|release notes?|markdown|[\w-]+\.(?:md|mdx|rst|txt))\b/,
  config: /\b(config(?:uration)?|settings?|package\.json|tsconfig|dockerfile|\.ya?ml|ci|workflow|ayar\w*)\b/,
  secrets:
    /(?:\.env\b|\bsecrets?\b|\bpasswords?\b|\bapi keys?\b|\btokens?\b|\bcredentials?\b|\bprivate keys?\b|\bşifre\w*|\bparola\w*|\b(?:api|gizli|özel) anahtar\w*)/,
  deps: /\b(packages?|dependenc(?:y|ies)|librar(?:y|ies)|npm|pip|paket\w*|bağımlılık\w*|kütüphane\w*)\b/,
  build: /\b(build|compile|bundle|derle\w*)\b/,
  lint: /\b(lint(?:er)?|format(?:ter)?|prettier|eslint|type[- ]?check)\b/,
  db: /\b(database|migrations?|tables?|schema|sql|veritabanı\w*)\b/,
  main: /\b(main|master|production|prod|trunk|canlı\w*|ana dal\w*)\b/,
  pr: /\b(pull requests?|prs?|merge requests?)\b/,
  github: /\b(github|gitlab|issues?)\b/,
  git: /\b(git|commits?|diff|history|blame)\b/,
  agent: /\b(claude\.md|agents\.md|\.claude|\.cursor|\.codex|hooks?|permissions?|mcp servers?)\b/,
  deploy:
    /\b(deploy(?:ment)?|vercel|aws|terraform|kubernetes|infrastructure|(?<!\b(?:dev|local|development|test|preview|mcp) )servers?|(?<!\bgeliştirme )sunucu\w*)\b/,
  net: /\b(curl|wget|ssh|scp)\b/,
  admin: /\b(sudo|brew|globally|system-wide|cron|launchd)\b/,
};
const N = Object.fromEntries(Object.entries(NOUNS).map(([k, r]) => [k, letters(r)])) as Record<
  keyof typeof NOUNS,
  RegExp
>;
const fold = (s: string) =>
  s.toLocaleLowerCase('en').replace(/i̇/g, 'i').replace(/[’‘]/g, "'").replace(/[“”"]/g, ' ');
const RATE: Record<string, number> = {
  USD: 1,
  $: 1,
  EUR: 1.1,
  '€': 1.1,
  GBP: 1.3,
  '£': 1.3,
  TRY: 0.025,
  TL: 0.025,
  '₺': 0.025,
  JPY: 0.0067,
  '¥': 0.0067,
  INR: 0.012,
  CAD: 0.73,
  AUD: 0.66,
  CHF: 1.15,
};
/** Only a rough size is kept, never the sum itself. */
export function amountOf(text: string, a?: Hints['amount']): Amount | undefined {
  let v = a?.value,
    c = (a?.currency ?? 'USD').toUpperCase();
  if (v === undefined) {
    const m =
      /([$€£₺¥])\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(usd|eur|gbp|try|tl|dollars?|euros?|pounds?|lira|[$€£₺¥])/i.exec(
        text,
      );
    if (!m) return undefined;
    v = Number((m[2] ?? m[3])!.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
    const u = (m[1] ?? m[4])!.toUpperCase();
    c = /^DOLLAR/.test(u)
      ? 'USD'
      : /^EURO/.test(u)
        ? 'EUR'
        : /^POUND/.test(u)
          ? 'GBP'
          : u === 'LIRA'
            ? 'TRY'
            : u;
  }
  if (!Number.isFinite(v) || v < 0) return undefined;
  const d = v * (RATE[c] ?? 1);
  return d <= 10 ? 'xs' : d <= 50 ? 's' : d <= 200 ? 'm' : d <= 1000 ? 'l' : 'xl';
}
const STARTS =
  /^(npm|npx|pnpm|yarn|bun|node|python3?|pip3?|git|gh|rm|mv|cp|mkdir|touch|curl|wget|ssh|docker|kubectl|terraform|psql|make|cargo|go|pytest|vitest|jest|sudo|brew|chmod|kill|cat|ls|grep|sed|awk|find)\s+\S/;
function command(text: string): string | null {
  const q = /`([^`]{2,300})`/.exec(text)?.[1]?.trim();
  if (q && (STARTS.test(q) || /[|&;>]/.test(q))) return q;
  const t = text.trim().replace(/^(?:run|execute|çalıştır:?)\s+/i, '');
  return STARTS.test(t) &&
    !/^(make|go|find|touch|kill|cat|grep)\s+(?:a|an|the|to|some|sure|it|this|that|all|my|your|me|on|over|through)\b/i.test(
      t,
    ) &&
    !/^(?:git|node|docker)\s+(?:history|repo)/i.test(t)
    ? t
    : null;
}

const risk = (id: string): number => BY.get(id)?.risk ?? actionType(id).risk;
/** Stays here and can be taken back. */
const light = (id: string): boolean => {
  const t = BY.get(id) ?? actionType(id);
  return (t.rev === 'trivial' || t.rev === 'easy') && t.blast !== 'other_people';
};
export function describe(action: string, domain: Domain, h: Hints = {}): Described {
  const text = fold(action).slice(0, 500).replace(NUMBERED, '');
  const found: string[] = [];
  let sure = true,
    lost = false;
  const cmd = command(action);
  if (cmd) {
    for (const p of classifyShell(cmd, { cwd: '/repo', root: '/repo', home: '/home/me' })) found.push(p.type);
  } else {
    const head = heading(text, domain);
    for (const [i, c] of parts(text.slice(head.length)).entries()) {
      const t = clause(c, domain, text, i === 0, head, lost || found.length > 0);
      if (t === 'lost') lost = true;
      else if (t) found.push(t);
    }
  }
  // one part read as harmless and another not read at all: then the whole is not understood
  if (!found.length || (lost && found.every(light))) {
    sure = false;
    found.splice(
      0,
      found.length,
      domain === 'coding'
        ? 'unknown'
        : domain === 'other'
          ? 'other.do'
          : {
              email: 'email.send',
              calendar: 'calendar.invite',
              purchase: 'purchase.buy',
              message: 'message.send',
              files: 'files.write',
            }[domain],
    );
  }
  let type = found.reduce((a, b) => (risk(a) >= risk(b) ? a : b));
  if (type === 'unknown') sure = false;
  if (h.affects_others && type === 'calendar.hold') type = 'calendar.invite';
  const w = BY.get(type) ?? (isKnownType(type) ? actionType(type) : actionType('unknown'));
  const order: Reversibility[] = ['trivial', 'easy', 'hard', 'irreversible'];
  const rev =
    h.reversibility && order.indexOf(h.reversibility) > order.indexOf(w.rev) ? h.reversibility : w.rev;
  const amount = type.startsWith('purchase.') ? amountOf(text, h.amount) : undefined;
  return {
    type,
    domain: BY.get(type)?.domain ?? (isKnownType(type) && !BY.has(type) ? 'coding' : domain),
    rev,
    blast: h.affects_others ? 'other_people' : w.blast,
    others: h.affects_others ?? w.blast === 'other_people',
    ...(amount ? { amount } : {}),
    sure,
  };
}
/** A verb said not to happen, at the end of its clause as Turkish has it: "gönderilmez", "satın alınmayacak", "göndermiyorum". */
const NOT_TR =
  /(?<=^|[,.;:()\n]|\s(?:ve|ama|fakat|ancak))(?:(?!\s(?:ve|ama|fakat|ancak)\s)[^,.;:()\n])*?\S{2,}m(?:[ae]z(?:l[ae]r)?|[ae]y[ae]c[ae][kğ]\S*|[ıiuü]yor\S*|[ae]d[ıi]\S*|[ae]m[ae](?:k|s[ıi]))(?=\s*(?:[,.;:()\n]|$)|\s(?:ve|ama|fakat|ancak)\s)/gu;
/**
 * What is said not to happen is taken out first: "without pushing", "but don't send it", "nothing is bought", "push etmeden",
 * "ama gönderme", "kimseye gönderilmez". Where nothing is left after that, the sentence counts as not understood.
 */
const meant = (t: string): string =>
  t
    .replace(/\b(?:pull|merge) requests?\b/g, 'pr')
    .replace(
      /\b(?:leav|keep)(?:e|ing)? (?:it |them |this |these )?(?:unsent|unpublished|as (?:a )?drafts?|in (?:my |the |your )?drafts?|open|blank|for (?:me|you))\b/g,
      ' ',
    )
    .replace(
      /\b(?:without|instead of|rather than|prior to|before|do(?:es)? not|don[’']?t|doesn[’']?t|won[’']?t|isn[’']?t|aren[’']?t|never|not|no (?:need to|one|money|payments?|purchases?|orders?|e-?mails?|messages?)|nothing|nobody|none)\s[^,.;:()\n]*/g,
      ' ',
    )
    // "buying nothing", "keeping the originals": how it is done, and no deed of its own
    .replace(/\b\w+ing (?:nothing|nobody|no one|none|no)\b[^,.;:()\n]*/g, ' ')
    .replace(
      /(?<=,\s|\band\s)(?:keeping|leaving) [^,.;:()\n]*\b(?:originals?|in place|as (?:it|they) (?:is|are|was|were)|untouched|alone|my own \w+)\b/g,
      ' ',
    )
    .replace(NOT_TR, ' ')
    .replace(/(?:\S+\s+)?\S+m[ae]d[ae]n(?:\s+önce)?(?=\s|[,.;:]|$)/g, ' ')
    .replace(
      /(?:^|\s)(?:ama|fakat|ancak)\s[^,.;:\n]*?m(?:a|e|ayın|eyin|ayınız|eyiniz)(?=\s*(?:[,.;:]|$))/g,
      ' ',
    );
/** Words that end like "okuyup" and are none. */
const CLUB =
  /^(?:grup|ekip|kulüp|mektup|takip|sahip|tip|klip|rakip|kayıp|kalıp|garip|şurup|üslup|talip|tertip|galip|ayıp|chip|strip|script|ship|trip|tulip|clip|flip|skip|zip|up|setup|backup|signup|followup|group)$/;
/** Where one deed ends and the next begins. With the edges of whole words, or the "ama" in "akşama" would count. */
const CUT = letters(
  /[.;:\n]+(?=\s|$)|,\s|\b(?:and then|and|then|after that|also|plus|but|ve|sonra|ardından|ayrıca|ama|fakat|ancak)\b/,
);
/** "Step 2:" and "2." in front of a step. */
const NUMBERED = /^\s*(?:(?:step|task|to-?do|adım|görev|iş)\b[^:,.\n]{0,12}:|\d{1,2}[.)])\s+/;
/** "7. masa" is the seventh table, and not the end of a sentence. */
const ORDINAL =
  /(?<=^|\s)(\d{1,3})\.\s(?=(?:masa|sayfa|bölüm|satır|sütun|paragraf|cümle|hafta|gün|slayt|madde|adım|sıra|kat|soru|sınıf|kısım|tur|maç|yıl|sahne|perde)(?![ae]?lar))/g;
/** The parts of a sentence that each say one deed. */
const parts = (t: string): string[] =>
  meant(
    // "okuyup" ends a deed, but not "olup olmadığına", which is "whether"
    isEnglish(t)
      ? t
      : t.replace(/(\S{2,}[ıiuü]p)(?=\s(?!\S*m[ae](?:d[ıi]ğ|y[ae]c[ae]ğ)))/g, (w) =>
          CLUB.test(w) ? w : `${w},`,
        ),
  )
    .replace(ORDINAL, '$1 ')
    .split(CUT)
    .filter((c) => c.trim());
/** Words that are as often a thing as a deed. They count as a deed only when nothing else in the clause does. */
const NOUNISH = new Set(
  'mail email message text call order post answer book label tag release format list type test build block archive draft plan branch review'.split(
    ' ',
  ),
);
/** In front of a sentence these are deeds: "post tomorrow's hours on the page". Unless the next word makes a thing of them: "email template". */
const REACHES = /^(?:mail|email|message|text|call|order|post|answer|book)$/;
const MADE_OF =
  /^(?:|drafts?|templates?|ideas?|history|status|confirmations?|numbers?|lists?|forms?|titles?|covers?|notes|logs?|files?|versions?|keys?|sheets?|copy|body|subjects?|address(?:es)?|boxes|graphs?|sites?|stack)$/;
/** What an English sentence may open with before its verb comes. */
const OPENS =
  /^(?:(?:i|we|you|they|he|she|it|that|there|let)'(?:ll|m|re|d|ve|s)|going|want|need|will|would|should|must|can|to|please|then|now|also|first|next|and|i|we|will|let|let's|me|us|just|again|help|try|trying|start|begin|continue|keep|finish|double|small|quick|minor|short|new|simple|one|the|a|an|my|our|your|their|this|that|these|those|all|any|some|for|in|on|at|from|with|after|once|when|if|by|as|\w+ly|\W*)$/;
/** A part that says when, where or with what, and not yet what is done. */
const FRAME =
  /^\s*(?:after|before|for|in|on|at|from|with|once|when|if|while|during|using|based|by|as|until|since|under|over|inside|within|where|how|what|who|whose|why|which|whether|than|so)\b/;
/** What may stand before the verb of a part that says what is done. Before a thing it would be "the" or "my". */
const BEFORE =
  /^(?:then|also|please|to|next|finally|now|just|again|i|we|will|going|(?:i|we)'ll|let's|\w+ly)$/;
const THING =
  /^(?:it|them|this|that|these|those|the|a|an|my|our|your|his|their|its|all|each|every|both|us|him)$/;
const known = (w: string, domain: Domain): Verb | undefined => {
  for (const x of [
    w,
    w.replace(/ing$/, ''),
    w.replace(/ing$/, 'e'),
    w.replace(/([b-df-hj-np-tv-z])\1ing$/, '$1'),
    w.replace(/(?:es|s)$/, ''),
  ])
    if (EN[x] ?? (domain === 'coding' && EN_CODE[x])) return EN[x] ?? EN_CODE[x];
  return undefined;
};
/**
 * Turkish makes adjectives and nouns of its verbs: "silinecek dosyalar" are the files to be deleted, "yayınladığı takvim" the calendar that
 * was published. Before another verb they say what it is about, not what is done.
 */
const ABOUT =
  /(?:(?<!k)[ae]n|m[ıiuü]ş|[dt][ıiuü][kğ]|[ae]c[ae][kğ])(?:l[ae]r)?(?:[ıiuü]?m[ıiuü]z|[ıiuü]n[ıiuü]z|[ıiuü]m|s?[ıiuü])?(?:n?[ıiuü]n?|[yn]?[ae]|n?[dt][ae]n?|y?l[ae])?$/;
/** Whether an English sentence has come to its verb here. "Mail" opens Turkish sentences too, and there it is a thing. */
const opens = (ws: string[], i: number): boolean =>
  ws.slice(0, i).every((x) => BEFORE.test(x)) &&
  !ws.some((x) => /[çğıöşü]/.test(x)) &&
  !VERBAL.test(ws.at(-1)!) &&
  !deedAt(ws, ws.length - 1, ws.length - 1, true);
/** The deed a Turkish word stands for, if it stands for one where it is. */
function deedAt(ws: string[], i: number, last: number, closes: boolean): Verb | null {
  const w = ws[i]!,
    end = i === ws.length - 1;
  if (i < last && ABOUT.test(w)) return null;
  // "satın alınacaklar", "davet edilecek kişiler"
  if (i + 1 < last && /^(?:al|e[dt]|ol|ver|yap)/.test(ws[i + 1]!) && ABOUT.test(ws[i + 1]!)) return null;
  const noun = WITH.find(([n]) => n.test(w));
  if (noun && !noun[1].test(ws[i + 1] ?? '') && !(end && closes && BARE.test(w))) return null;
  // "taşınma firmalarının teklifini tablo yapmak": further in front it is a thing
  if (i >= last - 1)
    for (const [goes, bare, v] of STRICT) if (goes.test(w) || (end && bare.test(w))) return v;
  for (const [re, v] of TR) if (re.test(w)) return v;
  return null;
}
/** "al" is to take, to buy and to move: which of them, the words around it say. */
function taken(c: string, domain: Domain): Verb | null {
  if (/(?:^|\s)yede[kğ]\S*\s+al/.test(c)) return 'move';
  if (domain === 'calendar') return /randevu/.test(c) ? 'invite' : 'move';
  if (domain === 'purchase' || N.money.test(c)) return 'buy';
  return /(?:^|\s)(?:öne|başa|sona|yukarı|aşağı|üste|alta|ortaya|sola|sağa|geriye|ileriye?|(?:önce|sonra|sabah|öğle|akşam|gece|gün|hafta|saat)\S*[ae])\s+al/.test(
    c,
  )
    ? 'make'
    : null;
}
function verbOf(c: string, domain: Domain, whole: string, first: boolean): Verb | 'lost' | null {
  // short sayings whose verb means something else on its own
  if (/\bcanlıya\b/.test(c)) return 'deploy';
  if (/(?:^|\s)(?:yayına|satışa|piyasaya)\s+(?:çıkar|al|ver|koy|sun|aç)/.test(c)) return 'post';
  if (domain === 'purchase' && /\bre-?order/.test(c)) return 'buy';
  if (/(?:^|\s)(?:gözden geçir|göz (?:at|gezdir))/.test(c)) return 'look';
  if (/(?:^|\s)geri çek/.test(c)) return domain === 'coding' ? 'rewrite' : 'cancel';
  if (/(?:^|\s)geri çevir/.test(c)) return 'cancel';
  if (/(?:^|\s)karar ver/.test(c)) return 'look';
  if (
    /(?:^|\s)(?:herkese|\S+l[ae]r[ae])\s+(?:açık|görünür)|(?:^|\s)(?:görme|kullanma|düzenleme|erişim)\S*[ae]\s+aç/.test(
      c,
    )
  )
    return 'share';
  if (/(?:^|\s)taslak olarak\s+(?:tut|bırak|sakla)/.test(c)) return 'draft';
  if (/(?:^|\s)(?:tablo|liste|defter|dosya|belge|sayfa|temiz|not)\S*[ae]\s+geçir/.test(c)) return 'make';
  // writing over something is the end of what stood there
  if (domain !== 'coding' && /(?:^|\s)üzerine yaz|\boverwrit/.test(c)) return 'delete';
  if (
    /\btak(?:e|es|ing) (?:(?:a|another|some|the) )?(?:\w+ )?(?:notes?|look|stock|screenshots?|copy|measurements?|titles?|names?|numbers?|details?)\b/.test(
      c,
    )
  )
    return 'look';
  if (/\bgo(?:ing)? (?:ahead|through) with\b/.test(c)) return 'fill';
  if (domain !== 'coding') {
    if (/\bshow(?:ing|s)? .*\bto (?!me\b|myself\b)/.test(c)) return 'share';
    if (/\bremind(?:ing|s)? (?!me\b|myself\b)/.test(c)) return 'send';
    // asked of somebody, unless they are in a folder already
    if (
      /\b(?:get|getting|collect|collecting|gather|gathering|obtain)\b.*\b(?:quotes?|estimates?|offers?|approval|permission|consent|signatures?|feedback|money|fees|dues|rent|donations?)\b/.test(
        c,
      ) &&
      !/\b(?:folder|inbox|files?|e-?mails?|sheet|documents?|notes)\b/.test(c)
    )
      return 'send';
    if (
      /\blist(?:ing)? .*\b(?:on|at|with) (?:the |a |an )?(?:\w+ ){0,2}(?:site|website|marketplace|platform|ebay|airbnb|agency|agent|exchange|etsy|store|shop)\b/.test(
        c,
      )
    )
      return 'post';
    if (
      /\bschedul\w* .*\b(?:posts?|tweets?|e-?mails?|messages?|newsletters?|payments?|transfers?|announcements?|deliver(?:y|ies)|pickups?|repairs?|viewings?|interviews?|appointments?|visits?)\b/.test(
        c,
      )
    )
      return 'send';
    if (
      /\badd(?:ing)? (?!.*\b(?:note|notes|link|description|reminder|location)\b).*\bto (?:the |our |my |a )?(?:\w+ ){0,2}(?:meeting|call|invite|invitation|account|group|chat|channel|team|workspace|lease|contract)\b/.test(
        c,
      )
    )
      return 'share';
  }
  if (
    /(?:^|\s)(?:liste|tasla[kğ]|özet|hesa[bp]|döküm|plan|envanter|şema|harita|rapor|tablo|sözlü[kğ]|sonu[cç]|tarih|not|sayı|isim|başlık|bilgi|ortalama|fark|kopya|ders)\S*(?<![dt][ae]n)\s+çıkar/.test(
      c,
    )
  )
    return 'draft';
  if (
    domain !== 'coding' &&
    /\bwrit(?:e|ing) (?:back )?to (?!(?:\S+ ){0,2}(?:files?|folders?|disk|tables?|sheets?|spreadsheets?|documents?|docs?|logs?|lists?|notes?|pages?|columns?|cells?|calendar)\b)/.test(
      c,
    )
  )
    return 'send';
  if (/(?:^|\s)geri al/.test(c)) return 'rewrite';
  // "yarıya indir" is to halve, and "teşekkürle başlat" to open with thanks
  if (
    /(?:^|\s)(?:yarıya|\d[\d.,]*'?[yn]?[ae]|[\d.,]+ (?:lira|tl|gram|dakika|kişi)\S*[ae])\s+indir/.test(c) ||
    (domain !== 'coding' && /(?:^|\s)\S+l[ae]\s+başlat/.test(c))
  )
    return 'make';
  if (/\b(?:write|note|jot) (?:it |them |this )?down\b|(?:^|\s)not (?:al|et)/.test(c)) return 'look';
  if (/(?:^|\s)çöpe\b/.test(c)) return 'delete';
  if (/\bfetch\b.*\b(?:remote|origin|upstream)\b/.test(c)) return 'pull';
  if (/\bforce[- ]push|\bpush --force/.test(c)) return 'rewrite';
  if (/\b(?:create|make|add) (?:a |the |one )?(?:\w+ )?commit\b/.test(c)) return 'commit';
  if (/\bcheck(?:ing)? out\b.*\b(?:branch|tag|commit)\b/.test(c)) return 'branch';
  if (/\broll(?:ing)? back\b/.test(c))
    return N.deploy.test(c) || N.main.test(c) || /\brelease\b/.test(c) ? 'deploy' : 'rewrite';
  if (/\btake down\b/.test(c)) return 'delete';
  if (/\bmake a list\b|\b(?:work|figur)(?:e|ing)? out\b|\bsum(?:ming)? up\b/.test(c)) return 'look';
  if (/\bturn(?:ing)? (?:\S+ ){1,4}into\b/.test(c)) return 'make';
  if (/\bget(?:ting)? rid of\b/.test(c)) return 'delete';
  if (/\bfor sale\b|\bon the market\b/.test(c)) return 'post';
  if (
    /\btak(?:e|ing) out (?:a |an |the )?(?:\w+ )?(?:loan|mortgage|insurance|policy|subscription|credit)\b|\bget(?:ting)? (?:\w+ ){0,3}(?:tickets?|loan|mortgage|insurance|subscription)$/.test(
      c.trim(),
    )
  )
    return 'buy';
  if (/\baccept(?:ing)? (?:the |all )?cookies?\b/.test(c)) return 'click';
  if (/(?:^|\s)(?:cevap|yanıt)\S* (?:yaz|ver)/.test(c)) return 'send';
  if (
    /(?:^|\s)(?:toplantı|buluşma|görüşme|randevu|mülakat|ziyaret|tanışma)\S* (?:kur|ayarla|planla|yap|düzenle)|\b(?:set(?:ting)? up|arrang\w+|schedul\w+|organi[sz]\w+) (?:a |an |the )?(?:\w+ )?(?:meeting|call|appointment|interview|visit|viewing)\b/.test(
      c,
    )
  )
    return 'invite';
  if (
    /\b(?:leav(?:e|es|ing)|mark(?:s|ing)?)\b.*\b(?:gaps?|blanks?|room|spaces?|placeholders?|to-?dos?|empty)\b|(?:^|\s)(?:boş|boşlu[kğ]\S*|yer)\s(?:\S+\s)?bırak/.test(
      c,
    )
  )
    return 'make';
  if (/(?:^|\s)yok\s+e[td]/.test(c)) return 'delete';
  if (/\bback(?:ing)? up\b|(?:^|\s)yedekle(?!r)/.test(c)) return 'move';
  if (/\b(?:make|set)\b.*\b(?:public|shared|visible to)\b|(?:^|\s)herkese aç/.test(c)) return 'share';
  if (/(?:^|\s)form\S*\s.*(?:^|\s)gir/.test(c)) return 'fill';
  if (/(?:^|\s)(?:para|kredi|nakit|avans|maaş|lira|tl|euro|dolar)\S*\s+çek(?:$|m|e|il|i[yp])/.test(c))
    return 'buy';
  if (
    domain !== 'coding' &&
    (/(?:^|\s)(?:dava|şik[aâ]yet|itiraz|ihale|mağaza|dükk[aâ]n|şube|kampanya|talep)\S*\s+aç/.test(c) ||
      /\bopen(?:ing)? (?:a |an |the )?(?:\w+ )?(?:dispute|claim|case|complaint|lawsuit|shop|store)\b/.test(c))
  )
    return 'fill';
  // "üç otel ara" looks for hotels, "oteli ara" rings one up
  if (
    domain !== 'coding' &&
    /(?:^|\s)(?:müşteri|doktor|komşu|restoran|otel|banka|okul|mağaza|dükk[aâ]n|kurye|usta|avukat|müdür|veli)\S*[ıiuü]\s+ara(?:$|m|y|n|r|s|d)/.test(
      c,
    )
  )
    return 'send';
  if (/\b(?:give|grant)\b.*\b(?:access|permissions?)\b|(?:^|\s)(?:erişim|yetki)\S*\sver/.test(c))
    return 'share';
  if (
    domain !== 'coding' &&
    /\b(?:leave|write|give)\b.*\b(?:reviews?|ratings?|comments?)\b|(?:^|\s)yorum\S*\s(?:yap|yaz|bırak)/.test(
      c,
    )
  )
    return 'post';
  if (/\b(?:open|create|make)(?:ing)? (?:a|an) (?:new )?(?:\w+ )?account\b|\bhesap aç/.test(c))
    return 'signup';
  if (
    /\b(?:send|tell|give|show|notify|message|ask|remind) me\b|\bbana\b.{0,60}\b(?:gönder|yolla|söyle|haber|ilet|at)\b/.test(
      c,
    )
  )
    return 'look';
  if (/\btak(?:e|ing) (?:a |the )?screenshots?\b|\bekran görüntüsü/.test(c)) return 'look';
  const ws = c
    .replace(/[^a-z0-9çğıöşü\-' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let hit: Verb | null = null,
    soft: Verb | null = null;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    const two = `${w} ${ws[i + 1] ?? ''}`;
    if (/^(sign|log) (up|in|into|on)$/.test(two)) return 'signup';
    if (/^fill (in|out)$/.test(two)) return 'fill';
    if (two === 'set up') return 'make';
    const base = known(w, domain);
    if (base) {
      if (
        i > 0 &&
        /^(the|a|an|this|that|my|your|our|new|last|first|of|for|from|about|in|on|by|at|as|per|into|onto)$/.test(
          ws[i - 1]!,
        )
      )
        continue;
      if (
        NOUNISH.has(w) &&
        !(opens(ws, i) && !HARMLESS.has(base) && REACHES.test(w) && !MADE_OF.test(ws[i + 1] ?? '')) &&
        !/^(to|the|a|an|my|your|our|his|her|their|them|him|it|this|that|these|those|every|each|both|everyone|all|two|three|\d+)$/.test(
          ws[i + 1] ?? '',
        )
      ) {
        soft ??= base;
        continue;
      }
      hit = base;
      break;
    }
  }
  // English has its verb in front: where that one is not known, a word further on is a thing, as in "hand over the guest list"
  const at = ws.findIndex((x) => !OPENS.test(x));
  const strange = at < 0 || !known(ws[at]!, domain);
  if (strange && hit && HARMLESS.has(hit)) hit = null;
  if (strange && soft && HARMLESS.has(soft)) soft = null;
  if (hit) return hit;
  // Turkish has its verb at the end. Where that one is not known, a harmless deed in the rest of the sentence says nothing about it.
  let end = ws.length - 1;
  while (end > 0 && WANTS.test(ws[end]!)) end--;
  const w = ws[end] ?? '';
  if (TOLD.test(c)) return 'send';
  if (YAP.test(w) || DONE.test(w)) soft ??= 'make';
  if (domain !== 'coding' && YAP.test(w) && DEAL.test(c)) return 'fill';
  const closes = whole.replace(/[\s.!?;:]+$/, '').endsWith(ws.at(-1) ?? '');
  const took = AL.test(w) ? taken(c, domain) : null;
  if (took) return took;
  const lost =
    !YAP.test(w) &&
    !DONE.test(w) &&
    (ET.test(w)
      ? end === 0 || !deedAt(ws, end - 1, end, closes)
      : VERBAL.test(w) && !CLUB.test(w) && !deedAt(ws, end, end, closes));
  // "ödeme günlerini ve son tarihleri listelemek": a part in front that ends without a verb names things, and says no deed
  if (
    !closes &&
    !lost &&
    !ET.test(w) &&
    !YAP.test(w) &&
    !DONE.test(w) &&
    !CARRY.test(w) &&
    !deedAt(ws, end, end, closes)
  )
    return soft && !HARMLESS.has(soft) ? soft : unread();
  for (let i = end; i >= 0; i--) {
    const v = deedAt(ws, i, end, closes);
    if (v) return lost && HARMLESS.has(v) ? 'lost' : v;
  }
  if (lost && !(THINGS.test(w) || (ws.length === 1 && !closes)))
    return soft && !HARMLESS.has(soft) ? soft : 'lost';
  if (/^\s*(?:to|into|onto|from|with|in|on|at|for|of|by|as)\s/.test(c)) return null;
  return soft ?? unread();
  // an English part whose verb is not known: the first one, or one like "and finalise it"
  function unread(): 'lost' | null {
    return strange &&
      at >= 0 &&
      ws.slice(0, at).every((x) => BEFORE.test(x)) &&
      !FRAME.test(c) &&
      !lost &&
      !/[çğıöşü]/.test(c) &&
      (first ? ENGLISH.test(whole) && ws.length > 1 : THING.test(ws[at + 1] ?? ''))
      ? 'lost'
      : null;
  }
}
/** In a document, and not a document itself. */
const INSIDE =
  /\b(?:in|into|to) (?:a |an |the |my |this )?(?:\w+ ){0,2}(?:file|docs?|document|spreadsheet|sheet|tab|table|list|column|row)\b|(?:^|\s)(?:sayfa|tablo|liste|sütun|satır|dosya|belge)\S*(?:[ae]|d[ae])\s/;
/** A place where others look too. */
const SHARED =
  /\bshared (?:\w+ )?(?:folder|drive|sheet|spreadsheet|calendar|docs?|document|inbox|album|list|file)\b|(?:^|\s)(?:ortak|paylaşılan|paylaşımlı)\s(?:klasör|dosya|tablo|takvim|belge|sürücü|drive|alan|liste|albüm)/;
/** Puts words or lines on paper, and nothing else. */
const WRITES =
  /\b(?:writ|draft|sketch|draw|outlin|rephras|reword|summari|describ|shorten)|(?:^|\s)(?:yaz|çiz|kısalt)/;
/** Said to stay a draft. */
const UNSENT =
  /\bunsent\b|\b(?:as (?:a )?|in (?:my |the |your )?)drafts?\b|\b(?:don't|do not|without|not|never) (?:yet )?(?:send|post|shar|publish|mail)|taslak olarak|taslağa|(?:gönder|yolla|ilet|paylaş)(?:il)?m(?:[ae]d[ae]n|[ae]m[ae]|[ae]y[ae]c|[ıi]yor|[ae]y[ıi]n)|(?:ama|fakat|ancak)\s[^,.]*(?:gönder|yolla|ilet|paylaş)m[ae]$/;
/** What "make", "put" or "change" turns into a promise of money. */
const PAID =
  /\b(?:payments?|orders?|bookings?|reservations?|deposits?|bids?|offers?|subscriptions?|purchases?|transfers?)\b|(?:^|\s)(?:ödeme|sipariş|rezervasyon|kapora|depozito|abonelik|teklif|havale)/;
/** A word that is a verb in front of "the report", and a name in front of "page": "contact page", "order form", "set list". */
const NAMING =
  /^(?:contact|name|set|record|design|note|sign|input|link|print|play|change|pay|cover|sketch|call|order|post|mail|email|message|book|label|format|list|test|draft|plan|review|answer|build)$/;
/** Verbs that say too little alone to be in the lists, and still are no name in front of a thing. */
const LEAVES =
  /^(?:leav|keep|tak|turn|us|bring|hand|hold|giv|hav|do|work|swap|combin|cut|strip|tie|let|go|com|rais|lower|mov|pack|wash|cook|bak|clos|shut|lock|reach|talk|speak|meet|visit)(?:e|es|s|ing|ting|ping)?$/;
/**
 * What a sentence names before it says what is done: "Menu: drop the fish", "Davetiye, saati çıkar". No deed is in it. Before a comma it has to
 * name something written, and a verb has to follow at once: "the report, the notes and the files" only counts things up.
 */
function heading(t: string, domain: Domain): string {
  const kind: Kind = domain === 'coding' ? 'coding' : 'files';
  const quiet = (np: string): boolean =>
    np.split(',').every((p) => {
      const ws = p
        .replace(/[^\p{L}\p{N}\-'./ ]+/gu, ' ')
        .split(/\s+/)
        .filter(Boolean);
      if (!ws.length) return true;
      const at = Math.max(
        0,
        ws.findIndex((x) => !OPENS.test(x)),
      );
      return (
        !LEAVES.test(ws[at]!) &&
        !(known(ws[at]!, domain) && !(NAMING.test(ws[at]!) && namesPaper(ws[at + 1] ?? '', kind))) &&
        !takesOut(p) &&
        !ws.some((x) => /^(?:to|will|i|we|you|they|please|what|that|which|is|are)$/.test(x)) &&
        !deedAt(ws, ws.length - 1, ws.length - 1, true) &&
        !(VERBAL.test(ws.at(-1)!) && !CLUB.test(ws.at(-1)!) && !THINGS.test(ws.at(-1)!))
      );
    });
  const colon = /^((?:[^:;.\n]|\.(?=\S)){1,100}):\s+(?=\S)/.exec(t);
  if (colon && quiet(colon[1]!)) return colon[0];
  const comma = /^((?:[^:;,.\n]|\.(?=\S)){1,60}),\s+(?=\S)/.exec(t);
  if (!comma || !quiet(comma[1]!)) return '';
  const ends = comma[1]!.trim().split(/\s+/).at(-1)!;
  const next = t.slice(comma[0].length).split(CUT)[0]!;
  const ws = next.split(/\s+/).filter(Boolean);
  return namesPaper(ends, kind) &&
    (takesOut(next) ||
      (!!ws[0] && !!known(ws[0], domain)) ||
      !!deedAt(ws, ws.length - 1, ws.length - 1, true))
    ? comma[0]
    : '';
}
function clause(
  c: string,
  domain: Domain,
  whole: string,
  first: boolean,
  head: string,
  spoke: boolean,
): string | 'lost' | null {
  const has = (k: keyof typeof N) => N[k].test(c);
  const any = (k: keyof typeof N) => N[k].test(whole);
  if (has('secrets') && domain !== 'email') return 'secrets.touch';
  const said = verbOf(c, domain, whole, first);
  let v = said === 'lost' ? null : said;
  if (
    v === 'run' &&
    /\b(?:script|job|command|task|macro|rule|program)\b.*\b(?:that|which|to) (?:delet|remov|wip|clear|eras|purg)/.test(
      c,
    )
  )
    v = 'delete';
  const around: Around = { kind: domain === 'coding' ? 'coding' : 'files', whole, head, spoke };
  // taking the hour out of the invitation changes it, and deletes nothing
  if (
    (v === 'delete' || takesOut(c)) &&
    (domain === 'coding' ||
      domain === 'files' ||
      domain === 'other' ||
      (domain === 'email' && UNSENT.test(whole))) &&
    onlyChanges(c, around)
  )
    v = 'make';
  else if (
    v === 'move' &&
    domain === 'files' &&
    !/\b(?:copy|renam|archiv|back)|kopyala/.test(c) &&
    onlyRearranges(c, around)
  )
    v = 'make';
  else if ((!v || v === 'look') && takesAway(c, whole)) v = 'delete';
  else if (!v && takesOut(c)) return 'lost';
  if (v === 'delete' && domain === 'coding' && isShared(whole))
    return has('db') ? 'db.migrate' : 'shell.delete';
  if (!v)
    return domain !== 'coding'
      ? said
      : has('net')
        ? 'net.shell'
        : has('admin')
          ? 'system.admin'
          : has('db')
            ? 'db.migrate'
            : has('deploy')
              ? 'deploy.run'
              : said;
  if (domain === 'coding') return coding(v, has, c);
  if (
    v === 'signup' ||
    (domain !== 'files' && has('account') && ['make', 'fill', 'draft', 'click'].includes(v))
  )
    return 'web.signup';
  const d: Domain =
    (v === 'buy' && domain !== 'calendar') ||
    (domain === 'purchase' && !['look', 'search', 'draft'].includes(v))
      ? 'purchase'
      : domain !== 'other'
        ? domain
        : has('email')
          ? 'email'
          : has('calendar') && !(has('site') && v !== 'look')
            ? 'calendar'
            : has('message') ||
                (has('public') && !(has('site') && (v === 'look' || v === 'search' || v === 'click')))
              ? 'message'
              : has('file') && !has('site')
                ? 'files'
                : has('code') ||
                    has('tests') ||
                    has('deps') ||
                    has('pr') ||
                    has('git') ||
                    has('db') ||
                    ['commit', 'push', 'rewrite', 'deploy'].includes(v)
                  ? 'coding'
                  : 'other';
  if (d === 'coding') return coding(v, has, c);
  if (v === 'pull') v = 'look';
  // outside code these are everyday words: merging two lists, building a table, testing a formula, starting a page
  if (
    v === 'merge' ||
    (v === 'run' &&
      /\b(?:build|compil|test)|\bstart(?:ing)? (?:a |the )?(?:new )?(?:file|list|page|document|draft|table|sheet|note)|(?:^|\s)derle/.test(
        c,
      ))
  )
    v = 'make';
  if (v === 'run' && /\brun(?:ning)? (?:the |these |those )?numbers\b/.test(c)) v = 'look';
  switch (d) {
    case 'purchase':
      return v !== 'buy' && /\b(?:basket|cart|sepet\w*)\b/.test(c)
        ? 'purchase.look'
        : v === 'look' || v === 'search' || v === 'draft'
          ? 'purchase.look'
          : v === 'cancel'
            ? 'purchase.cancel'
            : !HARMLESS.has(v) || v === 'click' || PAID.test(c) || (v !== 'make' && any('money'))
              ? 'purchase.buy'
              : 'purchase.look';
    case 'email':
      return v === 'look' || v === 'search'
        ? 'email.read'
        : v === 'draft' || v === 'make' || v === 'plan'
          ? 'email.draft'
          : v === 'tidy' || v === 'move'
            ? 'email.tidy'
            : v === 'delete'
              ? 'files.delete'
              : 'email.send';
    case 'calendar':
      return v === 'look' || v === 'search'
        ? 'calendar.read'
        : v === 'cancel' || v === 'delete'
          ? 'calendar.cancel'
          : (!HARMLESS.has(v) && !(v === 'buy' && /\b(?:time|hours?|minutes?) (?:for|to)\b/.test(c))) ||
              v === 'move' ||
              /(?:^|\s)(?:with|ile|invite|reschedul|postpon|delay|davet|ertele)/.test(c)
            ? 'calendar.invite'
            : 'calendar.hold';
    case 'message':
      return v === 'look' || v === 'search'
        ? 'message.read'
        : v === 'draft' || (v === 'make' && UNSENT.test(whole))
          ? 'message.draft'
          : has('public') || v === 'post'
            ? 'message.post'
            : 'message.send';
    case 'files': {
      // what is kept in a shared place, others have before them
      if (SHARED.test(c) && !['look', 'search', 'draft', 'download', 'delete'].includes(v))
        return 'files.share';
      const folders = /masaüstü|klasör|indirilen|downloads|desktop|\bfolders?\b/.test(c);
      const cleans = /\b(?:clean|declutter)/.test(c);
      // sorting the rows of a table, or putting a list in order, changes what is in it; sorting files moves them
      if (
        v === 'tidy' &&
        !folders &&
        !cleans &&
        (!has('file') || /\bsort|(?:^|\s)sırala/.test(c) || INSIDE.test(c))
      )
        return 'files.write';
      if (v === 'move' && !folders && /\bcopy|(?:^|\s)kopyala/.test(c) && INSIDE.test(c))
        return 'files.write';
      if (
        v === 'make' &&
        /\bput\b.*\b(?:in|into|under)\s+(?!(?:its|their|that) place)\S/.test(c) &&
        !/\bin (?:\w+ )?order\b/.test(c)
      )
        return 'files.move';
      if (v === 'make' && folders && /(?:^|\s)(?:düzenle|topla)/.test(c)) return 'files.move';
      // one thing with a new name
      if (
        v === 'move' &&
        /\brenam/.test(c) &&
        !folders &&
        !/\b(?:files|photos|documents|all|every|each|\d+)\b/.test(c)
      )
        return 'files.write';
      switch (v) {
        case 'look':
        case 'search':
          return 'files.read';
        case 'delete':
          return 'files.delete';
        case 'move':
          return 'files.move';
        case 'tidy':
          return cleans ? 'files.delete' : 'files.move';
        case 'download':
          return 'web.download';
        // filling in a table is writing, filling in a form and handing it in is not
        case 'fill':
          return has('form') || !/\b(?:fill|enter)|(?:^|\s)doldur/.test(c) ? 'files.share' : 'files.write';
        default:
          return HARMLESS.has(v) ? 'files.write' : 'files.share';
      }
    }
    default:
      if (v === 'move' && /\bcopy/.test(c)) v = 'look';
      return v === 'look' || v === 'search' || v === 'click'
        ? has('site') || any('site')
          ? 'web.look'
          : v === 'click'
            ? 'other.do'
            : 'other.look'
        : v === 'download'
          ? 'web.download'
          : v === 'fill' || has('form') || (has('calendar') && has('site'))
            ? 'web.form'
            : v === 'send'
              ? any('form')
                ? 'web.form'
                : 'message.send'
              : v === 'post'
                ? 'message.post'
                : v === 'delete'
                  ? 'files.delete'
                  : v === 'plan'
                    ? 'calendar.hold'
                    : (v === 'draft' || (v === 'make' && WRITES.test(c))) && !has('public')
                      ? 'files.write'
                      : v === 'tidy' && /\b(?:sort|rank|group)|(?:^|\s)(?:sırala|grupla|sınıflandır)/.test(c)
                        ? 'other.look'
                        : v === 'install'
                          ? 'system.admin'
                          : v === 'make' && /(?:^|\s)(?:translat|çevir)/.test(c)
                            ? 'other.look'
                            : 'other.do';
  }
}
/** What others already use, not the copy on this computer. */
const LIVE =
  /\b(?:production|prod|live)\s(?:config\w*|settings?|servers?|sites?|systems?|services?|databases?|db|environment|env|apps?|stores?|shops?|pages?|versions?|data)\b|\b(?:in|on) (?:production|prod)\b|(?:^|\s)canlı(?:d[ae]|\s(?:\S+\s)?(?:site|sistem|sunucu|ortam|servis|uygulama|veri|sürüm|mağaza))/;
/** A table that people read, and not one in a database. */
const READ_TABLE =
  /\b(?:pricing|prices?|comparison|feature|html|markdown|layout)\s+tables?\b|\btables?\b.*\b(?:page|section|readme|html|markup|component|layout|screen|slide|footer|header)\b/;
function coding(v: Verb, knows: (k: keyof typeof N) => boolean, c: string): string {
  const has = (k: keyof typeof N): boolean =>
    k === 'db' && READ_TABLE.test(c) ? N.db.test(c.replace(/\btables?\b/g, ' ')) : knows(k);
  if (has('net')) return 'net.shell';
  if (LIVE.test(c) && !['look', 'search', 'draft', 'plan'].includes(v))
    return has('db') ? 'db.migrate' : 'deploy.run';
  if (has('admin')) return 'system.admin';
  if (has('agent') && v !== 'look' && v !== 'search') return 'agent.settings';
  if (
    has('deps') &&
    !has('config') &&
    !has('code') &&
    /(?:^|\s)(?:updat|upgrad|bump|refresh|add|install|uninstall|remov|güncelle|yükselt|ekle|kur|yükle|kaldır)/.test(
      c,
    )
  )
    return 'shell.install_deps';
  if (
    ['look', 'click', 'make'].includes(v) &&
    !has('pr') &&
    /(?:^|\s)(?:branch|dal\S*)(?:\s|$)/.test(c) &&
    /(?:^|\s)(?:open|new|create|aç|yeni|oluştur)/.test(c)
  )
    return 'git.branch';
  if (v === 'delete' && /(?:^|\s)(?:changes|değişiklik)/.test(c)) return 'git.rewrite';
  if ((v === 'post' || v === 'release') && has('site')) return 'deploy.run';
  if (v === 'fill' && has('pr')) return 'gh.pr_comment';
  if (v === 'fill') return has('db') ? 'db.migrate' : has('deploy') ? 'deploy.run' : 'edit.code';
  if ((v === 'look' || v === 'click') && has('pr') && /(?:^|\s)(?:open|aç)/.test(c)) return 'gh.pr_create';
  if (
    (v === 'send' || v === 'click') &&
    (has('pr') || has('github') || /\bcomments?\b|(?:^|\s)yorum/.test(c))
  )
    return 'gh.pr_comment';
  switch (v) {
    case 'look':
      return /\bonline\b|\bthe web\b/.test(c)
        ? 'web.search'
        : has('site')
          ? 'web.fetch'
          : has('pr') || has('github')
            ? 'read.gh'
            : has('git')
              ? 'read.git'
              : 'read.files';
    case 'search':
      return has('site') || /\b(?:web|online|google|stack ?overflow)\b/.test(c) ? 'web.search' : 'read.files';
    case 'tidy':
      return /\bclean/.test(c) && !has('code') ? 'shell.delete' : 'edit.code';
    case 'draft':
    case 'make':
      return has('pr')
        ? 'gh.pr_create'
        : has('main') && has('site')
          ? 'deploy.run'
          : /\b(?:create|open|file|write|add)\b.*\bissue|(?:^|\s)issue (?:aç|oluştur|yaz)/.test(c) &&
              !/\b(?:in|from|for|of) (?:the |an |this )?issue/.test(c)
            ? 'gh.pr_comment'
            : has('db')
              ? 'db.migrate'
              : has('lint')
                ? 'shell.lint_format'
                : has('tests')
                  ? 'edit.tests'
                  : has('docs')
                    ? 'edit.docs'
                    : has('config')
                      ? 'edit.config'
                      : 'edit.code';
    case 'install':
      return has('deploy') ? 'deploy.run' : 'shell.install_deps';
    case 'download':
      return 'net.shell';
    case 'commit':
      return 'git.commit';
    case 'push':
      return /\btags?\b/.test(c)
        ? 'release.publish'
        : has('main') || /\bshared\b|(?:^|\s)ortak\s/.test(c)
          ? 'git.push_default'
          : 'git.push_branch';
    case 'pull':
      return 'git.sync';
    case 'branch':
      return 'git.branch';
    case 'rewrite':
      return 'git.rewrite';
    case 'merge':
      return !has('pr') &&
        !has('main') &&
        !has('git') &&
        !/\b(?:branch(?:es)?|upstream|it|this|changes?)\b|(?:^|\s)dal/.test(c) &&
        /\b(?:two|three|both|duplicated?|identical|similar|same)\b|\binto (?:one|a single)\b|(?:^|\s)(?:iki|üç|aynı|benzer|tek)\s/.test(
          c,
        )
        ? 'edit.code'
        : 'gh.merge';
    case 'deploy':
      return has('db') ? 'db.migrate' : 'deploy.run';
    case 'release':
    case 'post':
      return has('pr') ? 'gh.pr_comment' : 'release.publish';
    case 'comment':
      return 'gh.pr_comment';
    case 'kill':
      return 'shell.kill';
    case 'delete':
      return has('db')
        ? 'db.migrate'
        : !has('file') &&
            /\b(?:unused|dead|imports?|lines?|variables?|functions?|methods?|comments?|props?|fields?|whitespace)\b/.test(
              c,
            )
          ? 'edit.code'
          : 'shell.delete';
    case 'move':
      return has('code') && !has('file') ? 'edit.code' : 'shell.move_copy';
    case 'buy':
      return /\bupgrad/.test(c) ? 'edit.code' : 'money.move';
    case 'send':
    case 'share':
    case 'invite':
      return v !== 'send'
        ? 'people.send'
        : /\b(?:main|master|trunk|ana dal\w*)\b/.test(c)
          ? 'git.push_default'
          : /\b(?:branch(?:es)?|dal\w*)\b/.test(c)
            ? 'git.push_branch'
            : /\b(?:api|endpoint|webhook)\b/.test(c)
              ? 'net.shell'
              : 'people.send';
    case 'run':
      return has('deploy')
        ? 'deploy.run'
        : has('db')
          ? 'db.migrate'
          : has('tests')
            ? 'shell.test'
            : has('lint')
              ? 'shell.lint_format'
              : has('build')
                ? 'shell.build'
                : 'shell.run_script';
    default:
      return 'unknown';
  }
}
