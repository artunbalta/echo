/**
 * WHOSE LIFE, IN WHICH COUNTRY (C161). A desk belongs to somebody from anywhere: a visa may be for England or for America, and the wage, the tax and the
 * military service are those of the place they live in. Here stands what we know how to follow, by country, and here it is heard which of it is on somebody's
 * mind. A country is taken from their own sentence; where the sentence has none, from where they say they live; and where that is not known either, a visa is
 * left alone, while what every household has is read as Turkey's, for the desk is spoken to in Turkish, and that it was worked out is kept.
 */
import { seat, spot } from './atlas';
import { bits } from './hear';
import type { Profile } from './memory';
import { own, type Quote } from './outside';

export type Code = 'GB' | 'US' | 'TR' | 'DE' | 'NL' | 'EU' | 'CA' | 'FR' | 'IT' | 'ES' | 'AU' | 'IE' | 'CH';
/** What each is called, whose midnight its days turn at, and how it is heard: the country, its people, its large cities and what everybody knows to be there. */
export const LAND: Record<Code, { name: string; zone: string; re: RegExp }> = Object.fromEntries(([
  ['GB', 'İngiltere', 'Europe/London', '(ingiltere|londra|birlesik krallik|britanya|iskocya|galler|manchester|edinburgh|glasgow|oxford|cambridge|bristol|leeds|birmingham|imperial|ucl|lse)\\w*|uk'],
  ['US', 'Amerika', 'America/New_York', 'abd(de|den|ye|nin)?|(amerika|new york|boston|california|kaliforniya|chicago|san francisco|los angeles|seattle|teksas|texas|stanford|harvard|berkeley)\\w*'],
  ['TR', 'Türkiye', 'Europe/Istanbul', '(turkiye|istanbul|ankara|izmir|antalya|adana|konya|eskisehir|gaziantep|kayseri|trabzon|kocaeli|izmit|mersin|samsun|diyarbakir|sakarya|denizli)\\w*|bursa(da|dan|ya)\\w*'],
  ['DE', 'Almanya', 'Europe/Berlin', '(almanya|berlin|munih|hamburg|frankfurt|stuttgart)\\w*|alman'], ['NL', 'Hollanda', 'Europe/Amsterdam', '(hollanda|amsterdam|rotterdam|eindhoven|utrecht)\\w*|delft\\w*'], ['EU', 'Schengen', 'Europe/Brussels', 'schengen\\w*'],
  ['CA', 'Kanada', 'America/Toronto', '(kanada|toronto|vancouver|montreal)\\w*'], ['FR', 'Fransa', 'Europe/Paris', '(fransa|paris|lyon)\\w*|fransiz'], ['IT', 'İtalya', 'Europe/Rome', '(italya|milano|torino)\\w*|roma(da|dan|ya|nin)?'], ['ES', 'İspanya', 'Europe/Madrid', '(ispanya|madrid|barselona)\\w*'],
  ['AU', 'Avustralya', 'Australia/Sydney', '(avustralya|sidney|melbourne)\\w*'], ['IE', 'İrlanda', 'Europe/Dublin', '(irlanda|dublin)\\w*'], ['CH', 'İsviçre', 'Europe/Zurich', '(isvicre|zurih|cenevre)\\w*'],
] as const).map(([c, name, zone, re]) => [c, { name, zone, re: new RegExp(`\\b(?:${re})\\b`) }])) as Record<Code, { name: string; zone: string; re: RegExp }>;
const CODES = Object.keys(LAND) as Code[], CODE: Record<string, Code> = { ...Object.fromEntries(CODES.map((c) => [LAND[c].name, c])), İskoçya: 'GB', Galler: 'GB', 'Kuzey İrlanda': 'GB' };
/** A place that is not in the list above, by the book of places: "Lizbon’da", "Köln’e". */
const elsewhere = (raw: string) => { for (const m of raw.matchAll(/(\p{Lu}[\p{L}]+(?: \p{Lu}\p{L}+)?)['’](?:[dt][ae]|y[ae]|[ae])/gu)) { const s = spot(m[1]) ?? seat(m[1]); if (s) return s.land; } return undefined; };

/** What is followed, whose it is, and what its card is called. */
export const TOPIC: Record<string, { name: string; land: Code; visa?: true }> = {
  mezun: { name: 'İngiltere mezun vizesi', land: 'GB', visa: true }, ogrenci: { name: 'İngiltere öğrenci vizesi', land: 'GB', visa: true }, calisan: { name: 'İngiltere çalışma vizesi', land: 'GB', visa: true }, yetenek: { name: 'İngiltere yetenek vizesi', land: 'GB', visa: true }, kurucu: { name: 'İngiltere kurucu vizesi', land: 'GB', visa: true },
  'us.h1b': { name: 'Amerika çalışma vizesi (H-1B)', land: 'US', visa: true }, 'us.opt': { name: 'Amerika’da okul sonrası çalışma (OPT)', land: 'US', visa: true }, 'nl.calisan': { name: 'Hollanda çalışma izni', land: 'NL', visa: true }, 'de.calisan': { name: 'Almanya çalışma izni', land: 'DE', visa: true }, schengen: { name: 'Schengen vizesi', land: 'EU', visa: true },
  'tr.asgari': { name: 'Türkiye’de asgari ücret', land: 'TR' }, 'gb.asgari': { name: 'İngiltere’de asgari ücret', land: 'GB' }, 'nl.asgari': { name: 'Hollanda’da asgari ücret', land: 'NL' }, 'de.asgari': { name: 'Almanya’da asgari ücret', land: 'DE' },
  'gb.vergi': { name: 'İngiltere vergi beyanı', land: 'GB' }, 'us.vergi': { name: 'Amerika vergi beyanı', land: 'US' }, 'tr.vergi': { name: 'Türkiye’de gelir vergisi', land: 'TR' }, 'us.saglik': { name: 'Amerika sağlık sigortası', land: 'US' },
  'tr.asker': { name: 'Askerlik', land: 'TR' }, 'tr.yurt': { name: 'Yurt, burs ve öğrenim kredisi', land: 'TR' }, 'tr.kart': { name: 'Kredi kartı faizi', land: 'TR' }, 'tr.konut': { name: 'Sosyal konut ve kira', land: 'TR' }, 'tr.dogum': { name: 'Doğum yardımı', land: 'TR' }, 'tr.pasaport': { name: 'Pasaport ve harçlar', land: 'TR' }, 'tr.sinav': { name: 'ÖSYM sınavları', land: 'TR' }, 'tr.kur': { name: 'Döviz kuru', land: 'TR' },
};
/** A length in months, a sum, a number of days, a last day or a stretch between two days, or only a condition. */
export type Kind = 'sure' | 'para' | 'adet' | 'gun' | 'sart';
/** `I`: how much hangs on it. `of`: the same thing said a second time on the same page. */
export const FACT: Record<string, { name: string; topics: string[]; kind: Kind; I: number; unit?: '£' | '$' | '€' | '₺'; of?: string }> = {
  'mezun.sure': { name: 'Süre', topics: ['mezun'], kind: 'sure', I: 0.9 }, 'mezun.doktora': { name: 'Doktora bitirene süre', topics: ['mezun'], kind: 'sure', I: 0.9 }, 'mezun.ucret': { name: 'Başvuru ücreti', topics: ['mezun'], kind: 'para', I: 0.6 }, 'mezun.sart': { name: 'Başvuru koşulu', topics: ['mezun'], kind: 'sart', I: 0.9 },
  'ogrenci.ucret.disari': { name: 'Yurt dışından başvuru ücreti', topics: ['ogrenci'], kind: 'para', I: 0.6 }, 'ogrenci.ucret.iceri': { name: 'Uzatma ücreti', topics: ['ogrenci'], kind: 'para', I: 0.6 },
  'ogrenci.ay.londra': { name: 'Londra için aylık gösterilecek para', topics: ['ogrenci'], kind: 'para', I: 0.8 }, 'ogrenci.ay.disi': { name: 'Londra dışı için aylık gösterilecek para', topics: ['ogrenci'], kind: 'para', I: 0.8 },
  'calisan.maas': { name: 'Yılda en az maaş', topics: ['calisan'], kind: 'para', I: 0.9 }, 'calisan.ucret': { name: 'Başvuru ücreti', topics: ['calisan'], kind: 'para', I: 0.6 },
  'yetenek.ucret': { name: 'Başvuru ücreti', topics: ['yetenek'], kind: 'para', I: 0.6 }, 'kurucu.sure': { name: 'Süre', topics: ['kurucu'], kind: 'sure', I: 0.9 }, 'kurucu.ucret.disari': { name: 'Yurt dışından başvuru ücreti', topics: ['kurucu'], kind: 'para', I: 0.6 }, 'kurucu.ucret.iceri': { name: 'Uzatma ücreti', topics: ['kurucu'], kind: 'para', I: 0.6 },
  'saglik.yil': { name: 'Yılda sağlık ücreti', topics: ['mezun', 'ogrenci', 'calisan', 'yetenek'], kind: 'para', I: 0.6 },
  'us.h1b.kayit': { name: 'İşverenin kaydı', topics: ['us.h1b'], kind: 'gun', I: 0.9 }, 'us.h1b.ucret': { name: 'Kayıt ücreti', topics: ['us.h1b'], kind: 'para', I: 0.6, unit: '$' }, 'us.opt.sonra': { name: 'Bitirdikten sonra başvuru süresi', topics: ['us.opt'], kind: 'adet', I: 0.9 }, 'us.opt.once': { name: 'Bitirmeden önce başvuru süresi', topics: ['us.opt'], kind: 'adet', I: 0.6 },
  'nl.calisan.maas': { name: '30 yaş ve üstüne ayda en az maaş', topics: ['nl.calisan'], kind: 'para', I: 0.9, unit: '€' }, 'nl.calisan.genc': { name: '30 yaş altına ayda en az maaş', topics: ['nl.calisan'], kind: 'para', I: 0.9, unit: '€' }, 'schengen.ucret': { name: 'Başvuru ücreti', topics: ['schengen'], kind: 'para', I: 0.8, unit: '€' },
  'tr.asgari.net': { name: 'Aylık net asgari ücret', topics: ['tr.asgari'], kind: 'para', I: 0.9, unit: '₺' }, 'tr.asgari.brut': { name: 'Aylık brüt asgari ücret', topics: ['tr.asgari'], kind: 'para', I: 0.6, unit: '₺' }, 'gb.asgari.saat': { name: '21 yaş ve üstüne saatlik asgari ücret', topics: ['gb.asgari'], kind: 'para', I: 0.9 }, 'nl.asgari.saat': { name: '21 yaş ve üstüne saatlik asgari ücret', topics: ['nl.asgari'], kind: 'para', I: 0.9, unit: '€' }, 'de.asgari.saat': { name: 'Saatlik asgari ücret', topics: ['de.asgari'], kind: 'para', I: 0.9, unit: '€' },
  'gb.vergi.son': { name: 'İnternetten beyan', topics: ['gb.vergi'], kind: 'gun', I: 0.9 }, 'us.vergi.son': { name: 'Beyan', topics: ['us.vergi'], kind: 'gun', I: 0.9 }, 'us.saglik.kayit': { name: 'Kayıt', topics: ['us.saglik'], kind: 'gun', I: 0.9 }, 'us.saglik.bas': { name: 'Kayıt', topics: ['us.saglik'], kind: 'gun', I: 0.9, of: 'us.saglik.kayit' },
};
export const zoneOf = (topic: string | undefined) => LAND[TOPIC[topic ?? '']?.land ?? 'GB'].zone;

// ─── What they said of themselves ────────────────────────────────────────────────────────────
/** In Turkish the word for a visa is also the word for an examination in the middle of term. */
const EXAM = /\bvize(ler\w*|m|miz)?\b (\w+ )?(haftas|sinav|not|calis|ders|final|kotu|iyi|gecti|ortalama)\w*|\bvizeler\w*|\bvizeye (\w+ )?calis\w*|\bfinal\w* (\w+ )?vize\w*|\bvize(den|m)? (\w+ )?(aldim \d|\d+ (aldim|puan))|\b(bir|iki|uc|dort|bes|\d) vize\w*|\bvizem\w* (var )?(yarin|bugun|haftaya|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)\b|\b(yarin|bugun|haftaya|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar) (\w+ )?vizem\w*/;
const KINDS = 'ogrenci|mezun\\w*|calisma|is|turist\\w*|schengen|oturum|aile|kurucu|girisimci|yetenek|graduate|student|skilled worker|global talent|innovator\\w*|start ?up|ingiltere|almanya|amerika|abd|kanada|fransa|hollanda|italya|ispanya|avustralya|irlanda|isvicre';
const VISA = new RegExp(`\\b(${KINDS}) (icin )?(\\w+ )?(viz\\w*|visa\\w*)|\\bcalisma izn\\w*|\\bvize\\w* (\\w+ )?(basvur|randevu|islem|red|cik|uzat|sure|bit|al|iste|gerek|lazim|kural|evrak|degis)\\w*|\\bvizem\\w* (\\w+ ){0,3}(bit|dol|cik|var|yok|uzat|sure|gel|kal)\\w*|\\bviz(a|esi|esine|esiyle)\\b|\\bstudent visa\\b|\\bpsw\\b|\\bskilled worker\\b|\\bgraduate route\\b|\\bglobal talent\\b|\\bh ?1 ?b\\w*|\\bopt\\b|\\bblue card\\b|\\bab mavi kart\\w*`);
/** Somebody else's. */
const THEIRS = /\b(?!mezun|icin|butun|benim|mezunun)\w{2,}(n[iu]n|[iu]n) (\w+ )?vizesi\w*|\b(arkadas|kardes|sevgili|abi|abla|kuzen|es)\w*m(in|un)? (\w+ )?viz\w*/, KIN = /\b(arkadas|kardes|abi|abla|kuzen|yegen|komsu|dayi|amca)\w*m([iu]n)?\b/;
/** What kind it is, and the country where the name itself carries one. */
const WHICH: [string, RegExp, Code?][] = [
  ['mezun', /\bmezun\w* (sonrasi )?(calisma )?viz\w*|\bgraduate (visa|route|viz\w*)|\bpsw\b|\bpost ?study\b/], ['mezun', /\b(stem )?opt\b/, 'US'], ['ogrenci', /\bogrenci viz\w*|\bstudent (visa|viz\w*)|\btier 4\b/], ['calisan', /\b(calisma|is|nitelikli calisan) (izn\w*|viz\w*)|\bblue card\b|\bab mavi kart\w*/], ['calisan', /\bskilled worker\b/, 'GB'], ['calisan', /\bh ?1 ?b\w*/, 'US'],
  ['yetenek', /\bglobal talent\b|\byetenek viz\w*/, 'GB'], ['kurucu', /\binnovator\b|\b(kurucu|girisimci) viz\w*|\bstart ?up viz\w*/], ['turist', /\bschengen\w*/, 'EU'], ['turist', /\bturist\w* viz\w*/],
];
const SCHENGEN: Code[] = ['EU', 'DE', 'NL', 'FR', 'IT', 'ES', 'CH'], VISAS: Record<string, string> = { 'GB.mezun': 'mezun', 'GB.ogrenci': 'ogrenci', 'GB.calisan': 'calisan', 'GB.yetenek': 'yetenek', 'GB.kurucu': 'kurucu', 'US.mezun': 'us.opt', 'US.calisan': 'us.h1b', 'NL.calisan': 'nl.calisan', 'DE.calisan': 'de.calisan', ...Object.fromEntries(SCHENGEN.map((c) => [c + '.turist', 'schengen'])) };
/** What everybody has where they live, whatever they plan. The last is the country where the word belongs to one alone. */
const LIFE: [string, RegExp, Code?][] = [
  ['asgari', /\basgari ucret\w*|\bminimum wage\b|\bmindestlohn\b/], ['vergi', /\bself assessment\b|\bhmrc\b/, 'GB'], ['vergi', /\birs\b|\bw ?2 form\w*/, 'US'], ['vergi', /\bvergi (beyan|iade)\w*|\bbeyanname\w*|\btax return\w*|\bgelir vergi\w*/], ['saglik', /\bobamacare\b|\bopen enrollment\b|\bhealthcare gov\b/, 'US'], ['saglik', /\bsaglik sigorta\w*/],
  ['asker', /\bbedelli\w*|\baskerli\w*|\baskere (git|gid|cagir|al)\w*|\bcelp (donem|tarih)\w*/, 'TR'], ['yurt', /\bkyk\w*|\bogrenim kredi\w*|\bdevlet yurd?\w*|\byurt (basvuru|cik|ucret)\w*/, 'TR'], ['kart', /\bkredi kart\w* (\w+ ){0,3}(borc|faiz|ekstre|asgari|taksit)\w*/, 'TR'], ['konut', /\btoki\w*|\bsosyal konut\w*/, 'TR'], ['dogum', /\bdogum (yardim|para)\w*/, 'TR'],
  ['pasaport', /\bpasaport\w* (\w+ ){0,2}(harc|cikar|yenile|basvur|al|uzat|bit)\w*|\bharc pul\w*/, 'TR'], ['sinav', /\b(kpss|yks|tyt|ayt|ales|yds|yokdil|dgs|osym)\w*/, 'TR'], ['kur', /\b(dolar|euro|doviz) kur\w*/, 'TR'],
];
const STAY = /\b(mezun ol|mezuniyet|okul\w* bit|bitirince|bitince|master\w* bit|bitirdikten)\w*/, REMAIN = /\b(kal(mak|acagim|abil|ayim|sam|iyorum|ip|irim)|calis(mak|acagim|abil|irim|iyorum)|is (bul|ara)|ise basla)\w*/, DROP = /\bvazgec\w*|\bistemiyorum\b|\bbasvurmayacagim\b|\bgerek kalmadi\b|\bvatandas(lik|ligi)\w* al\w*/;
/** Being there, and not only passing through or wishing. */
const LIVE = /\b(yasiyor(um|uz)|tasindi(m|k)|oturuyor(um|uz)|yerlesti(m|k)|okuyor(um|uz)|calisiyor(um|uz)|yapiyorum)\b|\w{3,}[dt][ae]yi[mz]\b/;
export type Mind = { topics: ({ topic: string; /** Worked out from what they said and not named. */ by?: true; /** They have it already, or have applied: what it takes to get one no longer touches them. */ has?: true } & Quote)[]; /** What they spoke of and where we look at nothing. */ elsewhere: string[]; level?: 'doktora' | 'once'; home?: Code };
const PHD = /\b(doktora\w*|phd\w*)\b/, OTHER = /\b(master\w*|yuksek lisans\w*|lisans\w*|msc|bsc|meng|mres|mba|universite\w*)\b/, DOING = /\b(yapiyorum|okuyorum|ogrencisiyim|bitiriyorum|bitirdim|bitirecegim|bitirince|bitiyor|bitince|\w*(sinif|yil|sene)\w*yim|devam ediyorum|yaptim|okudum)\b/;
const HAS = /\b(viz\w*|visa\w*|izn\w*|h ?1 ?b\w*|opt) (\w+ ){0,2}(var|aldim|cikti|onayland\w*|geldi)\b|\bbasvurdum\b|\bbasvurumu (\w+ )?(yaptim|gonderdim)\b/;
/** What stands around everybody's life is not asked about for ever: said longer ago than this it may be over. */
const RECENT = 400 * 864e5;
type Event = Quote & { land?: Code; kinds: string[]; drop: boolean; has: boolean };
/** Which of these are on their mind, in their own words. */
export function mind(p: Profile, at: number): Mind {
  const visas: Event[] = [], life: (Quote & { kind: string; land?: Code; drop: boolean })[] = [], been = new Set<Code>(); let level: Mind['level'], home: Code | undefined, away: string | undefined, stay: (Quote & { land?: Code }) | undefined;
  for (const g of own(p, at)) for (const b of bits(g.text)) {
    const q: Quote = { quote: b.raw, page: g.id, at: Date.parse(g.at) }, lands = CODES.filter((c) => LAND[c].re.test(b.t)), land = lands.includes('GB') ? 'GB' : lands.find((c) => c !== 'TR') ?? lands[0], drop = DROP.test(b.t); for (const c of lands) been.add(c);
    if (LIVE.test(b.t) && !KIN.test(b.t)) { const known = lands.find((c) => c !== 'EU'), far = known ? undefined : elsewhere(b.raw); if (known) home = known; else if (far) home = CODE[far]; if (known || far) away = home ? undefined : far; }
    if (DOING.test(b.t)) { if (PHD.test(b.t)) level = 'doktora'; else if (OTHER.test(b.t)) level = 'once'; }
    if (STAY.test(b.t) && REMAIN.test(b.t)) stay = drop ? undefined : { ...q, ...(land ? { land } : {}) };
    if (at - q.at < RECENT && !KIN.test(b.t)) for (const [kind, r, where] of LIFE) if (r.test(b.t)) { life.push({ ...q, kind, drop, ...((c) => (c ? { land: c } : {}))(where ?? land) }); break; }
    if (!VISA.test(b.t) || EXAM.test(b.t) || THEIRS.test(b.t)) continue; const named = WHICH.filter(([, r]) => r.test(b.t)), told = named.find(([, , c]) => c)?.[2] ?? land;
    visas.push({ ...q, kinds: [...new Set(named.map(([k]) => k))], drop, has: HAS.test(b.t), ...(told ? { land: told } : {}) });
  }
  // A visa of no country is one of where they are, or of the only other country they have spoken of. Where neither is so it is not taken to be any.
  const other = [...been].filter((c) => c !== 'TR' && c !== 'EU'), there = home && home !== 'TR' ? home : other.length === 1 ? other[0] : undefined, by = new Map<string, Mind['topics'][0]>(), far = new Set<string>(), some = new Map<Code, Quote>();
  for (const { land = there, kinds, drop, has, ...q } of visas) {
    if (!land) continue; const l = kinds.map((k) => VISAS[`${land}.${k}`]).filter(Boolean), name = land === 'EU' ? 'Schengen vizesi' : LAND[land].name + ' vizesi';
    if (drop) { const all = kinds.length ? l : Object.entries(VISAS).filter(([k]) => k.startsWith(land + '.')).map(([, t]) => t); for (const t of all) by.delete(t); far.delete(name); if (!kinds.length) some.delete(land); continue; }
    some.set(land, q); if (!l.length && (kinds.length || land !== 'GB')) far.add(name); for (const topic of l) by.set(topic, { topic, ...(has ? { has: true as const } : {}), ...q });
  }
  const after = stay && (stay.land ?? there), left = after && VISAS[`${after}.mezun`]; if (stay && after && left && some.has(after) && !by.has(left)) { by.set(left, { topic: left, by: true, quote: stay.quote, page: stay.page, at: stay.at }); far.delete(LAND[after].name + ' vizesi'); }
  for (const { kind, land, drop, ...q } of life) {
    if (!land && away) { if (kind === 'asgari' && !drop) far.add(away + ' asgari ücreti'); continue; }
    const c = land ?? home ?? 'TR', topic = `${c.toLowerCase()}.${kind}`; if (!TOPIC[topic]) { if (kind === 'asgari' && !drop) far.add(LAND[c].name + ' asgari ücreti'); continue; } if (drop) by.delete(topic); else by.set(topic, { topic, ...(land || home ? {} : { by: true as const }), ...q });
  }
  return { topics: [...by.values()].sort((a, b) => b.at - a.at), elsewhere: [...far], ...(level ? { level } : {}), ...(home ? { home } : {}) };
}
