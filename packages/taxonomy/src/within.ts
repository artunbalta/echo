import { isEnglish, letters } from './letters.ts';

// "Change the invitation: take out the hour" and "son cümleyi sil" change a document. "Delete the invitation" loses one. The verb is the same,
// so what is taken out, and out of what, has to tell them apart. Only two things count as a change: a part that never stands alone (a
// sentence, a row), and something taken out of a thing that is written, named beside it or at the head of the sentence. Whole files,
// records, people, and whatever others look at stay with the deletions, and so does everything that cannot be told.

export type Kind = 'files' | 'coding';
/** What the sentence said it is about before this part of it. `told`: what comes is the change. `near`: it may be. `kept`: whole things are. */
type Topic = 'told' | 'near' | 'kept' | null;

/** What a part of a sentence stands in: the sentence, the heading it opens with, and whether a deed was said before. */
export interface Around {
  kind: Kind;
  whole: string;
  head: string;
  spoke: boolean;
}

const any = (words: string): string => `(?:${words.trim().split(/\s+/).join('|')})`;
const word = (words: string): RegExp => letters(new RegExp(`\\b${any(words)}\\b`));
/** A Turkish word by its stem, however it goes on. */
const stem = (stems: string): RegExp => new RegExp(`^${any(stems)}`);

const FILE = letters(
  /[\w./-]+\.(?:txt|md|mdx|docx?|xlsx?|csv|pptx?|pdf|rtf|odt|tex|html?|css|scss|jsx?|tsx?|mjs|cjs|mts|vue|svelte|py|rb|go|rs|java|kt|swift|php|json|ya?ml|toml)\b/,
);
const PAPER =
  'files? documents? docs? texts? letters? invitations? invites? drafts? reports? essays? articles? lists? checklists? spreadsheets? sheets? tables? slides? decks? presentations? menus? plans? agendas? itinerar(?:y|ies) schedules? timetables? budgets? notes? summar(?:y|ies) scripts? speech(?:es)? cvs? r[eé]sum[eé]s? recipes? posters? flyers? leaflets? brochures? templates? forms? proposals? captions? chapters? stor(?:y|ies) poems? lyrics program(?:me)?s? charts? diagrams? handouts? worksheets? quiz(?:zes)? covers? intro(?:duction)? conclusions? appendix paragraphs? sections? sentences? titles? headings? rows? columns? headers? footers?';
const BUILT =
  'pages? sites? websites? apps? components? modules? class(?:es)? functions? nav nav-?bars? stylesheets? css html markup layouts? code configs? configuration settings readme screens? views? sidebars? hero modals? dialogs? loops? tests? hooks? home-?page games?';
/** What is written, and can be changed by taking something out of it. */
const WRITTEN = { files: word(PAPER), coding: word(`${PAPER} ${BUILT}`) };
const PAPER_TR =
  'dosya belge meti?n mektu[pb] davet(?!li) taslak taslağ rapor liste tablo sunum slayt yazı(?!c|l[ıi]m|yor) not(?:$|[ıiuü]|lar) plan(?!la) program(?!la) bütçe menü özet(?!le) özgeçmiş cv tarif konuşma(?!c) senaryo ödev tez(?:$|[ıi]|d|l) makale hik[aâ]ye şiir broşür afiş poster şablon form(?:$|u|da|la) teklif paragraf bölüm cümle başlı[kğ] satır sütun kapa[kğ] çizelge';
const BUILT_TR =
  'sayfa site uygulama bileşen modül fonksiyon işlev kod stil ekran ayar yapılandırma betik düzen sınıf arayüz oyun';
const WRITTEN_TR = { files: stem(PAPER_TR), coding: stem(`${PAPER_TR} ${BUILT_TR}`) };
/** A page of something, and not a page of the web. */
const LEAF = letters(
  /\b(?:first|second|third|fourth|last|next|front|back|cover|title|blank|empty|\d+(?:st|nd|rd|th)?) pages?\b|\bpages? \d/,
);

/** Where whole things are kept. */
const STORE = word(
  'folders? director(?:y|ies) drives? disks? desktop computers? laptops? cloud servers? databases? archives? backups? bins? trash inbox(?:es)? albums? cameras? sticks? accounts? groups? channels? calendars? storage repos? repositor(?:y|ies) branch(?:es)? production buckets? caches?',
);
const STORE_TR = stem(
  'klasör dizin masaüst bilgisayar telefon(?:da|un) tablet sürücü disk bulut sunucu veritaban arşiv yede[kğ] çöp albüm kamera hafıza belle[kğ] usb hesa[pb] gru[pb] kanal takvim depo dal(?:$|[ıd]) önbelle[kğ] drive',
);
/** Whole things, and what somebody may want back. */
const RECORD = {
  files: word(
    'files? folders? documents? docs records? entr(?:y|ies) transactions? histor(?:y|ies) data accounts? backups? archives? versions? cop(?:y|ies) recordings? e-?mails? messages? attachments? originals? everything contents? receipts? invoices? certificates? logs? databases?',
  ),
  coding: letters(
    /\b(?:files?|folders?|records?|data|accounts?|backups?|archives?|versions?|(?<!(?:if|else|switch)[- ])branch(?:es)?|repos?|repositor(?:y|ies)|(?<!\.)logs?|caches?|databases?|commits?|(?<!\b(?:script|html|meta|title|style|link|image|img|anchor|heading) )tags?|releases?|environments?|containers?|volumes?|buckets?|everything|endpoints?|apis?|routes?|webhooks?|keys?)\b|\/api\b/,
  ),
};
const RECORD_TR = {
  files: stem(
    'dosya klasör belge kayıt kayd yede[kğ] arşiv sürüm versiyon kopya nüsha orijinal hesa[pb] e-?posta ileti(?!ş) mesaj mail veri(?!l[ae]n|m) geçmiş içeri[kğ] içinde(?:ki)?(?:ler|n|$) tamam fatura fiş makbuz sertifika günlü[kğ] log(?:$|lar|u) veritaban',
  ),
  coding: stem(
    'dosya klasör kayıt kayd yede[kğ] arşiv sürüm versiyon kopya hesa[pb] veri(?!l[ae]n|m) geçmiş günlü[kğ] log(?:$|lar|u) önbelle[kğ] dal(?:$|[ıl]) commit etiket veritaban tamam',
  ),
};
/** What others call or look at. Nobody may take that away unasked. */
const CALLED = letters(/\bendpoints?\b|\/api\b|\buç nokta/);
/** Whether others use what the sentence is about. */
export const isShared = (whole: string): boolean => SEEN.test(whole) || CALLED.test(whole);
const SEEN = letters(
  /\b(?:everyone|everybody|whole|entire|others|public(?:ly)?|published|live|online|shared|posted|already (?:sent|out|printed)|(?:used|called|read|seen|imported) by|other (?:teams?|people|apps?|services?|projects?))\b|\bherkes|\b(?:ortak|paylaşılan|paylaşımlı|paylaştığ|yayındaki|yayınlan|yayımlan|canlı|başkalar|asılı|gönderilmiş|basılmış)|\bbaşka \w+ (?:da |de )?(?:çağır|kullan|gör|oku)/,
);
const FOR_GOOD = letters(
  /\b(?:permanently?|for good|for ?ever|completely|entirely|irreversibl[ey]|everything)\b|\bkalıcı|\btamam[ıe]n|\bbüsbütün|\btoptan\b|\btemelli\b|\bsonsuza\b|\bgeri (?:dönüş|getiril|alın)|\bher ?şey/,
);
/** What could as well be a file of its own. */
const ALONE = word(
  'photos? photographs? pictures? images? videos? songs? tracks? letters? invitations? drafts? reports? essays? articles? lists? spreadsheets? sheets? slides decks? presentations? plans? notes? recipes? posters? flyers? templates? forms? proposals? stor(?:y|ies) poems? scripts? tests? pages? apps? components? modules?',
);
const ALONE_TR = stem(
  'fotoğraf resi?m görsel video şarkı parça mektu[pb] davetiye taslak taslağ rapor liste tablo sunum plan(?!la) not(?:$|[ıiuü]|lar) tarif afiş broşür şablon form(?:$|u|la) teklif ödev makale hik[aâ]ye şiir sayfa bileşen modül test betik',
);
const PEOPLE = word(
  'customers? clients? members? people persons? guests? users? employees? staff students? pupils? volunteers? participants? contacts? subscribers? donors? patients? tenants? colleagues? players? parents? children kids everyone everybody anyone names? coach(?:es)? teachers? drivers? suppliers? applicants? attendees? famil(?:y|ies) households? neighbou?rs? singers? runners? collaborators? contributors? maintainers? admins? editors?',
);
const PEOPLE_TR = stem(
  'müşteri üye(?!li[kğ]) kişi(?!sel) misafir davetli konu[kğ](?:$|[ul]) çalışan personel öğrenci gönüllü katılımcı abone(?!li[kğ]) bağışçı hastalar kiracı veli(?:$|ler|y|n) oyuncu öğretmen antrenör şoför tedarikçi aday kullanıcı isim(?!l?siz) ismi ad(?:ı|ını|ları|larını)$ rehber arkadaş komşu aile korist katkıcı yönetici editör yetkili',
);
/** "Take Sam off the list": a bare word may well be a name, unless the list is one of things. */
const LISTED =
  /\b(?:mailing|waiting|contact|call|team|seating) (?:list|plan|sheet)|\b(?:rota|roster|payroll|register)\b|^\s*(?!\S*s\s)\S+ (?:from|off|out of) (?:the |my |our |your )?(?:lists?|plan|schedule|timetable|program(?:me)?|agenda|sheet|table)\s*$/;

/** Words that stand in something and never alone. */
const PIECE = {
  files: word(
    'words? phrases? sentences? paragraphs? sections? headings? headlines? subheadings? titles? subtitles? captions? bullets? footnotes? footers? headers? greeting salutation sign-?off intro(?:duction)? conclusion ending quotes? quotations? typos? commas? punctuation spaces whitespace repetitions? jokes? mentions? references? wording placeholders? slide watermarks? logos?',
  ),
  coding: word(
    'words? phrases? sentences? paragraphs? sections? headings? headlines? subheadings? titles? subtitles? captions? bullets? footers? headers? text typos? whitespace placeholders? logos? buttons? links? menus? animations? transitions? styles? styling class(?:es)? colou?rs? borders? shadows? icons? cards? pop-?ups? modals? banners? badges? tooltips? inputs? fields? check-?box(?:es)? drop-?downs? tabs? types? interfaces? arguments? parameters? params? props? options? flags? features? handlers? listeners? warnings? todos? functions? methods? variables? constants? imports? comments? conditions? checks? loops? blocks? attributes? selectors? rules? margins? padding fonts? backgrounds? spinners? loaders? counters? timers? sliders? carousels? widgets? duplication statements? calls? divs? spans? snippets? mentions? references? tags? hints? if-branch',
  ),
};
const PIECE_TR = {
  files: stem(
    'kelime sözcü[kğ] cümle paragraf bölüm başlı[kğ] altbaşlı[kğ] dipnot virgül ünlem noktalama boşlu[kğ] tekrar alıntı hitap selamlama slayt filigran logo',
  ),
  coding: stem(
    'kelime sözcü[kğ] cümle paragraf bölüm başlı[kğ] altbaşlı[kğ] altbilgi üstbilgi bilgi boşlu[kğ] tekrar logo yazı(?!c|l[ıi]m) meti?n düğme buton bağlantı link menü animasyon geçiş(?!m) stil sınıf ren[kg] kenarlı[kğ] gölge simge ikon kart pencere afiş rozet alan sekme fonksiyon işlev değişken yorum parametre özelli[kğ] uyarı efekt sayaç sayac import aktar koşul döngü blo[kğ] kural kutu ipucu widget banner slogan font plan arkaplan galeri harita açılır div',
  ),
};
/** The same for tables, where a row can also be all there is about somebody. */
const CELL = word('lines? rows? columns? cells? formulas?');
const CELL_TR = stem('satır sütun hücre formül');
/** There twice, or used by nothing. */
const HOLLOW = word(
  'empty blank duplicates? duplicated? double extra unused spare dead redundant obsolete leftover commented(?:-|\\s)out repeated',
);
const HOLLOW_TR = letters(
  /\b(?:boş(?!a)|yinelenen|tekrar|mükerrer|çift|kullanılmayan|gereksiz|fazla|ölü|yorum satırına alınmış|yoruma alınmış)/,
);
/** Small things that come in numbers: all of them may go. */
const SMALL = word(
  'mentions? references? typos? commas? spaces whitespace repetitions? placeholders? todos?',
);
const EVERY = letters(/\b(?:all|every|each|any|bütün|tüm)\b/);
/** Says nothing of what is taken out: "delete the old one", "eskisini sil". */
const BARE = word(
  'the a an my our your his her its their this that these those it them both all every each any some most much old new first second third last other others another rest previous original former latter one ones two three four five half following same whole entire of and then also now too please just from \\d+',
);
const BARE_TR =
  /^(?:on[ua]|onlar[ıi]n?|bun?(?:u|lar[ıi])?|şun?(?:u|lar[ıi])?|o|hepsi(?:ni)?|tüm(?:ü(?:nü)?)?|bütün(?:ü(?:nü)?)?|ikisi(?:ni)?|ilkini|(?:birinci|ikinci|üçüncü|dördüncü|sonuncu)(?:s[ıiuü](?:n[ıiuü])?|y[ıiuü])?|eski(?:s[ıi](?:n[ıi])?|y[ıi]|ler(?:i(?:ni)?)?)?|yeni(?:s[ıi](?:n[ıi])?|y[ıi]|ler(?:i(?:ni)?)?)?|diğer(?:i(?:ni)?|ler(?:i(?:ni)?)?)?|öteki(?:ni|ler(?:i(?:ni)?)?)?|kalan(?:ı(?:n[ıi])?|lar(?:ı(?:n[ıi])?)?)?|gerisi(?:ni)?|bir(?:i(?:ni)?)?|iki|üç|dört|beş|ilk|son|yarısı(?:n[ıi])?|her|bazı(?:ları(?:n[ıi])?)?|birkaç(?:ı(?:n[ıi])?)?|da|de|ki|ve|şimdi|artık|ayrıca|sonra|önce|hemen|\d+\S*)$/;

const OUTS = String.raw`(?:remov|delet|eras|clear|drop|discard|strip|omit|cut|strik|cross(?:es|ing)? (?:out|off))\w*(?: out| away| off)?\b|\b(?:tak|leav)(?:e|es|ing) out\b|\bget(?:ting)? rid of\b`;
const OUT = new RegExp(`\\b(?:${OUTS})`);
/** "take the hour out of the title", "leave the price out" */
const APART = /\b(?:tak|leav|cut|strip)\w* (.+?) (?:out|off|away)(?: of| from)?(?=\s|$)/;
const OUT_TR = letters(
  /(?:^|\s)(?:sil(?!g|ah|in(?:e|c)ce)|kaldır|çıkar(?!ım)|temizle(?!y)|temizley|ayıkla|eksilt|at(?:$|(?=[\s,.:;])|[ıi]l|ma|aca|ıp|[ıi]yor))\w*/,
);
const LEADS = new RegExp(
  `^\\W*(?:(?:then|also|please|to|next|finally|now|just|again|i|we|will|(?:i|we)'ll|let's|and)\\s+)*(?:${OUTS}|${APART.source.slice(2)})`,
);
const CLOSES = letters(new RegExp(`${OUT_TR.source}(?:\\s+(?:iste|gerek|laz[ıi]m)\\w*)?\\W*$`));
/** Whether taking out is what this part of a sentence does: first in English, last in Turkish. */
export const takesOut = (c: string): boolean => LEADS.test(c) || CLOSES.test(c);

const UNTIL =
  /\s(?:about|on|for|with|that|which|who|whose|where|when|to|of|in|at|under|above|below|before|after|next|beside|between|saying|mentioning|containing|we|i|you|they|because|since|so|by|until|if|as)\s.*$/;
const ONWARD =
  /\s(?:for|to|about|with|that|which|before|after|so|since|because|by|until|when|if|as|and)\s.*$/;

/** A calculator and a spreadsheet keep nothing, though "hesap" is an account too. */
const CALCULATES = /hesap (?:makine|tablo)\S*|(?:puan|skor|toplam|fiyat|vergi) hesa[pb]\S*/g;
const keeps = (np: string): boolean => {
  const t = np.replace(FILE, ' ').replace(CALCULATES, ' ');
  return (
    STORE.test(t) ||
    /(?:^|\s)(?:gelen|giden|posta|spam) kutu/.test(t) ||
    t.split(/\s+/).some((w) => STORE_TR.test(w))
  );
};
/** Whether these words name something that is written, and no place where whole things are kept. */
export const namesPaper = (np: string, kind: Kind): boolean =>
  !keeps(np) &&
  (WRITTEN[kind].test(np) ||
    FILE.test(np) ||
    LEAF.test(np) ||
    np.split(/\s+/).some((w) => WRITTEN_TR[kind].test(w)));

const CHANGES =
  /^\s*(?:(?:please|then|next|now|also|first|finally)\s+)?(?:edit|updat|chang|revis|rework|amend|modif|adjust|correct|fix|shorten|trim|simplif|polish|rewrit|restructur|tighten|refresh|finali[sz]|tweak|improv)\w*\s+(.+)$/;
const CHANGES_TR =
  /^(.*?)\s(?:düzenle|değiştir|güncelle|düzelt|kısalt|sadeleştir|toparla|yenile|iyileştir|gözden geçir|elden geçir|yeniden yaz|değişiklik yap|son h[aâ]line getir)\S*\s*$/;
/**
 * What the sentence is about by the time it comes to this part: "Edit the menu: …", "In the letter, …", "menüyü güncelle: …", "Menu: …".
 * After a colon comes what the change is. After "and" it may be a deed of its own, so there less is taken for granted.
 */
function about(c: string, { kind, whole, head, spoke }: Around): Topic {
  const at = whole.indexOf(c.trim().slice(0, 24), head.length);
  if (at <= 0) return null;
  const before = whole.slice(0, at);
  const t = before.slice(Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n')) + 1);
  const colon = /^(.*?):\s/.exec(t)?.[1];
  if (colon !== undefined) {
    if (keeps(colon)) return 'kept';
    if (namesPaper(colon, kind) && !takesOut(colon)) return t.includes(';') ? 'near' : 'told';
  }
  const first = (
    isEnglish(whole)
      ? /^(.*?)(?:,|\s(?:and|then)(?=\s))/
      : /^(.*?)(?:,|\s(?:ve|sonra)(?=\s)|(?<=[ıiuü]p)(?=\s))/
  ).exec(t)?.[1];
  if (first) {
    const np =
      CHANGES.exec(first)?.[1] ??
      /^\s*(?:in|on|for|because|since|as)\s+(.+)$/.exec(first)?.[1] ??
      CHANGES_TR.exec(first)?.[1] ??
      (head ? first : undefined);
    if (np && keeps(np)) return 'kept';
    if (np && namesPaper(np, kind)) return 'near';
  }
  // "Put the tomatoes first in the plan and drop the old mark": a deed before this one was done to something written
  if (spoke && !keeps(t) && namesPaper(t, kind)) return 'near';
  // "Remove the fish from the menu and delete the price": the second is said of the same menu
  return t
    .split(/[,;]\s|\s(?:and|then|ve|sonra)\s/)
    .some((x) => x.trim() && (english(x, kind, null) || turkish(x, kind, null)))
    ? 'near'
    : null;
}

/** The very words that are on the paper or on the button. */
const QUOTED = /(?<![\p{L}\p{N}])'[^']{2,}'(?![\p{L}\p{N}])/u;

function english(c: string, kind: Kind, topic: Topic): boolean {
  const said = OUT.test(c) ? c : c.replace(APART, 'remove $1 from');
  const m = OUT.exec(said);
  if (!m) return false;
  const full = ` ${said.slice(m.index + m[0].length).trim()} `.replace(/ from $/, ' ');
  const quoted = QUOTED.test(full);
  const rest = full.replace(QUOTED, 'words');
  let what = rest,
    from = false;
  for (const p of [/\s(?:from|off|out of|away from)\s/, /\s(?:in|inside|within|on|at|under)\s/]) {
    const i = p.exec(rest);
    if (!i) continue;
    const np = rest.slice(i.index + i[0].length).replace(ONWARD, '');
    if (keeps(np)) return false;
    from = namesPaper(np, kind) || (kind === 'coding' && PIECE.coding.test(np));
    if (!from && !/from|off|out/.test(i[0])) continue;
    what = `${rest.slice(0, i.index)} `;
    if (from) break;
  }
  const head = what.replace(UNTIL, ' ').trim();
  const last = (head.split(/\s+/).at(-1) ?? '').replace(/^\W+|\W+$/g, '');
  const some = !EVERY.test(head) || HOLLOW.test(head) || SMALL.test(last);
  if (!(kind === 'coding' && RECORD.coding.test(head)) && (PIECE[kind].test(last) || LEAF.test(head)))
    return some;
  if (PEOPLE.test(rest) || LISTED.test(rest)) return false;
  if (RECORD[kind].test(what)) return topic === 'told' && HOLLOW.test(head) && /^entr/.test(last);
  if (CELL.test(last)) return some;
  if (kind === 'coding' && HOLLOW.test(head) && !ALONE.test(head)) return true;
  if (STORE.test(head) || /^(?:pages?|apps?|sites?|websites?)$/.test(last)) return false;
  if (!head.split(/\s+/).some((w) => w && !BARE.test(w))) return false;
  return from || topic === 'told' || (topic === 'near' && (quoted || !ALONE.test(head)));
}

function turkish(c: string, kind: Kind, topic: Topic): boolean {
  const m = OUT_TR.exec(c);
  if (!m) return false;
  // "… için": what it is done for, and not what is taken out
  const said = c
    .slice(0, m.index)
    .replace(/^.*\s(?:için|diye)\s/, '')
    .replace(QUOTED, ' ')
    .replace(CALCULATES, ' ');
  const ws = said
    .replace(/[^\p{L}\p{N}_\-'./ ]+/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const place = ws.map(
    (w) => (WRITTEN_TR[kind].test(w) || FILE.test(w)) && /(?:[dt][ae]n|[dt][ae](?:ki)?|[ıiuü]n)$/.test(w),
  );
  const what = ws.filter((w, i) => !place[i] && !FILE.test(w));
  if (what.some((w) => STORE_TR.test(w))) return false;
  const last = what.findLast((w) => !/^(?:da|de|hemen|şimdi|artık|ayrıca|tek|birer)$/.test(w)) ?? '';
  // "yayına çıkar", "gruba at": that is where to, and not what
  if (/^(?:çıkar|at)/.test(m[0].trim()) && !/(?:[ıiuü]n?|l[ae]r|\p{L}'\S+)$/u.test(last)) return false;
  const hollow = HOLLOW_TR.test(c);
  const some = !EVERY.test(said) || hollow;
  if (PIECE_TR[kind].test(last)) return some;
  if (what.some((w) => PEOPLE_TR.test(w) || (kind === 'files' && /\p{L}'\p{L}/u.test(w)))) return false;
  if (what.some((w) => RECORD_TR[kind].test(w))) return topic === 'told' && hollow && /^kay[ıd]/.test(last);
  if (CELL_TR.test(last)) return some;
  const alone = what.some((w) => ALONE_TR.test(w));
  if (kind === 'coding' && hollow && !alone) return true;
  if (kind === 'coding' && /^(?:sayfa|site|uygulama)/.test(last)) return false;
  if (what.every((w) => BARE_TR.test(w))) return false;
  return place.some(Boolean) || topic === 'told' || (topic === 'near' && (QUOTED.test(c) || !alone));
}

/** Whether a part of a sentence takes something out of what is written, which is to change it and not to lose it. */
export function onlyChanges(c: string, a: Around): boolean {
  if (FOR_GOOD.test(c) || isShared(a.whole)) return false;
  const topic = about(c, a);
  return topic !== 'kept' && (english(c, a.kind, topic) || turkish(c, a.kind, topic));
}

/** "Move the second paragraph up", "domatesi üste taşı": what is written is put in another order, and no file goes anywhere. */
export function onlyRearranges(c: string, a: Around): boolean {
  if (SEEN.test(a.whole) || keeps(c)) return false;
  const { kind } = a;
  // what is moved, without where it goes: "the second paragraph" of "to the top of the letter"
  const en =
    /\b(?:mov|shift|relocat)\w*\s+(.*?)(?:\s(?:to|into|onto|up|down|above|below|before|after|under|from|in|on|of|over|next|ahead|behind|between)\b.*)?$/.exec(
      c,
    )?.[1];
  const what = (en ?? c).split(/\s+/).filter(Boolean);
  if (
    what.some(
      (w) =>
        RECORD[kind].test(w) ||
        ALONE.test(w) ||
        (RECORD_TR[kind].test(w) && !/(?:[dt][ae]n|[dt][ae](?:ki)?|[ıiuü]n)$/.test(w)) ||
        (ALONE_TR.test(w) && !/(?:[dt][ae]n|[dt]?[ae](?:ki)?|[ıiuü]n)$/.test(w)),
    )
  )
    return false;
  const topic = about(c, a);
  return (
    topic === 'told' ||
    topic === 'near' ||
    what.some((w) => [PIECE[kind], CELL, PIECE_TR[kind], CELL_TR].some((x) => x.test(w))) ||
    c.split(/\s+/).some((w) => WRITTEN_TR[kind].test(w))
  );
}

/** "Take Sam off the mailing list", "üyeyi listeden çıkar": somebody goes, or something whole, though the verb alone would not say so. */
export function takesAway(c: string, whole: string): boolean {
  if (takesOut(c) && SEEN.test(whole)) return true;
  const en = APART.exec(c),
    off = /\b(?:tak|strik|cross|knock)\w* off\b(.*)$/.exec(c);
  if (en) {
    const rest = ` ${en[1]} from ${c.slice(en.index + en[0].length).trim()} `;
    return PEOPLE.test(rest.replace(QUOTED, ' ')) || LISTED.test(rest) || STORE.test(rest) || SEEN.test(rest);
  }
  if (off) return PEOPLE.test(off[1]!);
  if (!/(?:^|\s)çıkar(?!ım)/.test(c)) return false;
  const ws = c.split(/\s+/).filter(Boolean);
  return (
    ws.some((w) => STORE_TR.test(w) && /[dt][ae]n$/.test(w)) ||
    (/(?:^|\s)liste/.test(whole) && ws.some((w) => PEOPLE_TR.test(w) || /\p{L}'\p{L}/u.test(w)))
  );
}
