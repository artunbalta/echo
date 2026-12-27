/**
 * Who there is in a telling and what ties them, by rule (C147). This is what fills the map while they are still talking, and all there
 * is where no language model stands beside the page. It says only what it can be sure of: a capital letter is not a person.
 */
import { ABROAD, breathe, clean, bits, names } from './hear';
import { CITIES, plain } from './life';
import { pairs, isFirst, past } from './past';
import type { Understood } from './journal';

type Thing = Understood['things'][number];
const SCHOOL = 'University|College|Üniversitesi|Üniversite|Lisesi|Koleji|Kolej|Institute|School|Fakültesi|Enstitüsü|Akademisi', FIRM = 'Holding|Bank|Bankası|Studio|Stüdyo|Ajans|Labs|Lab|Klinik|Hastanesi|Vakfı', CLUB = 'Kulübü|Derneği|Takımı|Topluluğu|Oyuncuları';
const HOUSE = new RegExp(`(?<![\\p{L}])((?:\\p{Lu}[\\p{L}&]*(?:['’]s)? ){0,4}(?:${SCHOOL}|${FIRM}|${CLUB})(?: (?:of )?(?:\\p{Lu}[\\p{L}]+)){0,2})(?![\\p{L}])`, 'gu');
/** Schools people call by one word. */
const KNOWN: [string, RegExp][] = [['ODTÜ', /\b(odtu\w*|orta dogu teknik\w*)\b/], ['İTÜ', /\bitu\b/], ['Boğaziçi Üniversitesi', /\bbogazici?(n?d[ae]n?|n?[iu]n?|n|ne|nde|li\w*)?\b(?! oyuncu)/], ['Hacettepe Üniversitesi', /\bhacettepe\w*/], ['Bilkent Üniversitesi', /\bbilkent\w*/], ['Koç Üniversitesi', /\bkoc (universite\w*|da\b)/], ['Sabancı Üniversitesi', /\bsabanci (universite\w*|da\b)/], ['University College London', /\b(ucl|university college london)\w*/], ['Imperial College London', /\bimperial\w*/], ["King's College London", /\bking ?s college\w*/], ['Columbia University', /\bcolumbia\w*/], ['Harvard University', /\bharvard\w*/], ['Stanford University', /\bstanford\w*/], ['MIT', /\bmit\b(?= |$)/], ['Oxford University', /\boxford\w*/], ['Cambridge University', /\bcambridge\w*/], ['Galatasaray Lisesi', /\bgalatasaray lise\w*/], ['Robert Kolej', /\brobert (kolej\w*|te\b|koleji\w*)/], ['Kabataş Erkek Lisesi', /\bkabatas (erkek|lise)\w*/]];
const ABROAD_CITY: [string, RegExp][] = [['New York', /\bnew york\w*/], ['Hong Kong', /\bhong\W* kong\w*/], ['Los Angeles', /\blos\W* angeles\w*/], ['San Francisco', /\bsan francisco\w*/], ['Boston', /\bboston(?! univers)\w*/], ['Tokyo', /\btokyo\w*/], ['Singapur', /\bsingapur\w*/], ['Dubai', /\bdubai\w*/], ['Barselona', /\bbarselona\w*/], ['Roma', /\broma(da|dan|ya)\b/], ['Milano', /\bmilano\w*/], ['Zürih', /\bzurih\w*/], ['Kopenhag', /\bkopenhag\w*/], ['Viyana', /\bviyana\w*/], ['Prag', /\bprag(da|a|dan)\b/]];
const VERB: [string, RegExp][] = [['okuyor', /\b(okuyor\w*|gidiyor(?= *$)|ogrenci\w*)\b/], ['okudu', /\b(okudu\w*|mezun\w*|bitirdi\w*)\b/], ['çalışıyor', /\b(calisiyor\w*|calisti\w*|asistan\w*|girdi(?= |$))\b/], ['kurucu', /\b(kurdu\w*|kuruyor\w*|kurucu\w*)\b/], ['yaşıyor', /\b(yasiyor\w*|oturuyor\w*|tasindi\w*|kaliyor\w*)\b/]];
const FRIENDS = /\b(birbiri\w*|kendi (icinde|icimizde|aralarinda)|kendi icinde|ikisi|ucu(?= de| arkadas)|hepsi) (\w+ ){0,5}(arkadas\w*|tani\w*|dost\w*|yakin\w*)|\b(\w+la|\w+le|ile) (\w+ ){0,3}(arkadas\w*|sevgili\w*|evli\w*|kardes\w*|evlen\w*|tanisiyor\w*|ortak\w*)\b/;
const stem = (w: string) => w.replace(/['’].*$/, '');

/** "abim Koray", "hocam Yunus": whoever is said to be somebody is a person, whatever else the word may mean. */
const ROLE = /(?<![\p{L}])(annem|babam|ablam|abim|kardeşim|kuzenim|eşim|kocam|karım|sevgilim|nişanlım|arkadaşım|dostum|ortağım|patronum|hocam|kocası|karısı|sevgilisi|kardeşi|abisi|ablası|kurucusu|oda arkadaşım|en yakınım)(?: da| de)?,? (\p{Lu}[\p{Ll}â]+)/giu;
/** A place of work or a thing being made, by what is done there. */
const AT: [RegExp, Thing['sort']][] = [
  [/(?<![\p{L}])(\p{Lu}[\p{Ll}]+(?: \p{Lu}[\p{Ll}]+)?)['’]?[dt][ae] (?:\p{Ll}+ ){0,3}(?:çalış(?:ıyor|tı|maya)|staj|işe başla|müdür|asistan|öğretmenlik|mühendis)/gu, 'is'], [/(?<![\p{L}])(\p{Lu}[\p{Ll}]+)['’][ae] (?:işe )?gir(?:di|dim|ecek)/gu, 'is'],
  [/(?:^|[,.] |\p{Ll} )adı (\p{Lu}[\p{Ll}]+(?: \p{Lu}[\p{Ll}]+)?)(?=[,. ]|$)/gu, 'is'], [/(?<![\p{L}])(\p{Lu}[\p{Ll}]+)(?:['’]?y?[ıiuü]) (?:[\p{L}'’]+ ){0,4}(?:kurduk|kuruyoruz|kurdum|kuruyorum|yapıyoruz)/gu, 'is'], [/müşterisi (\p{Lu}[\p{Ll}]+)/gu, 'is'],
];
export function gist(said: string, year = new Date().getFullYear()): Understood {
  // Somebody and a city, or three first names in a row, are not one name.
  const city = (w: string) => { const k = plain(w); return CITIES.includes(k) || ABROAD.some(([, r]) => r.test(k)); };
  const text = said.replace(/(?<![\p{L}])(\p{Lu}[\p{Ll}â]+) (?=(\p{Lu}[\p{Ll}â]+)(['’]\p{Ll}+)?)/gu, (m, a, b) => (isFirst(a) && !isFirst(b) && city(b) ? a + ', ' : m)).replace(/(?<![\p{L}])(\p{Lu}[\p{Ll}â]+) (\p{Lu}[\p{Ll}â]+) (\p{Lu}[\p{Ll}â]+)(?=[ ,.])/gu, (m, a, b, c) => (isFirst(a) && isFirst(b) && isFirst(c) ? `${a}, ${b}, ${c}` : m)).replace(/(?<![\p{L}])(\p{Lu}[\p{Ll}â]+) (\p{Lu}[\p{Ll}]+)(l[ıiuü])(?![\p{L}])/gu, (m, a, b, c) => (isFirst(a) && city(b) ? `${a} ${b.toLocaleLowerCase('tr-TR')}${c}` : m)).replace(/(?<=\p{Lu}[\p{Ll}â]+) (?:Hanım|Bey)(?![\p{L}])/gu, '');
  const things: Thing[] = [], ties: Understood['ties'] = [], all = bits(text).flatMap(breathe), p = past(text, year), put = (name: string, sort: Thing['sort'], as: string[] = [name], who?: string) => { const had = things.find((t) => plain(t.name) === plain(name)); if (had) { had.as = [...new Set([...had.as, ...as])]; return had; } const t = { name, sort, as, who }; things.push(t); return t; };
  const where = (r: RegExp) => { const words = text.split(/\s+/), t = words.map((w) => clean(w)); for (const n of [1, 2, 3, 4]) for (let i = 0; i < words.length; i++) if (r.test(t.slice(i, i + n).join(' '))) return [stem(words.slice(i, i + n).join(' '))]; return []; };
  const whole = clean(text), taken: string[] = [];
  for (const [n, r] of KNOWN) if (r.test(whole)) { const as = where(r); put(n, 'okul', as.length ? as : [n]); taken.push(...as.map(plain), plain(n)); }
  for (const m of text.matchAll(HOUSE)) { const name = m[1].trim(), k = plain(name); if (!name.includes(' ') || taken.some((x) => k.includes(x) || x.includes(k))) continue; put(name, new RegExp(CLUB).test(name) ? 'topluluk' : new RegExp(SCHOOL).test(name) ? 'okul' : 'is'); taken.push(k); }
  for (const [n, r] of ABROAD_CITY) if (r.test(whole)) { put(n, 'yer', [n, ...n.split(' ').filter((w) => new RegExp(`${w}[.,]`).test(text))]); taken.push(plain(n), ...n.split(' ').map(plain)); }
  for (const n of p.places) if (CITIES.includes(plain(n)) || ABROAD.some(([, r]) => r.test(plain(n)))) put(n, 'yer');
  for (const n of p.projects) put(n, 'is');
  // "Bir şirketimiz var, adı Volta": what is named by what it is.
  for (const m of text.matchAll(/(?:şirket|girişim|uygulama|proje|oyun|marka|dükkan|dükkân|kahveci|kafe|dergi|podcast)[\p{Ll}]*(?: (?:var|kurduk|kurdum|kuruyoruz|kuruyorum|yapıyoruz|yapıyorum|açtık|açtım|açtılar|ismi|adı|da|de))*[, ]+(?:ad[ıi] |ismi )?(\p{Lu}[\p{Ll}]+(?: \p{Lu}[\p{Ll}]+)?)(?= diye|[.,]| )/gu)) if (!isFirst(m[1].split(' ')[0]) || / diye/.test(text.slice(m.index! + m[0].length, m.index! + m[0].length + 6)) || /ad[ıi] /.test(m[0])) { put(m[1], 'is'); taken.push(plain(m[1])); }
  for (const [r, sort] of AT) for (const m of text.matchAll(r)) { const both = m[1].split(' '), w = both.length > 1 && isFirst(both[0]) && !/ad[ıi] /.test(m[0]) ? both[1] : m[1], k = plain(w); if (city(w) || taken.some((x) => k === x || x.split(' ').includes(k)) || (sort === 'is' && isFirst(w.split(' ')[0]) && !/ad[ıi] /.test(m[0])) || /^(universite|lise|okul|ofis|teknik)/.test(k)) continue; put(w, sort); taken.push(k); }
  const roles = new Map([...text.matchAll(ROLE)].filter((m) => !city(m[2]) && !taken.includes(plain(m[2]))).map((m) => [loose(m[2]), m[1].toLocaleLowerCase('tr-TR')]));
  // "Namık Kemal'de okudum": a place one studied at that is no city.
  for (const m of text.matchAll(/(?<![\p{L}])(\p{Lu}[\p{Ll}]+(?: \p{Lu}[\p{Ll}]+){0,2})['’]?[dt][ae](?: [\p{Ll}]+){0,2} oku(?:dum|dun|du|duk|yorum|yor|yoruz)(?![\p{L}])/gu)) { const k = plain(m[1]); if (CITIES.includes(k) || ABROAD.some(([, r]) => r.test(k)) || taken.some((x) => k.includes(x) || x.includes(k)) || (isFirst(m[1]) && !m[1].includes(' ')) || /^(lise|universite|ilk|orta)/.test(k)) continue; put(m[1], 'okul'); taken.push(k); } if (p.school) put(p.school, 'alan', [p.school.split(' ')[0]]);
  // People: a name everybody knows as one, on its own or with what follows it; two of them side by side are two.
  const two = new Set(pairs(text)), used = (w: string) => taken.some((x) => x.split(' ').includes(plain(w)));
  // "Ada ve Bora": a word that is also a name is one beside another.
  const beside = (w: string) => [...text.matchAll(new RegExp(`(?<![\\p{L}])(\\p{Lu}[\\p{Ll}â]+)(?:,| ve| ile) ${w}(?![\\p{L}])|(?<![\\p{L}])${w}(?:,| ve| ile) (\\p{Lu}[\\p{Ll}â]+)`, 'gu'))].some((m) => isFirst(m[1] ?? m[2]));
  for (const m of text.matchAll(/(?<![\p{L}])(\p{Lu}[\p{Ll}â]+)((?: \p{Lu}[\p{Ll}â]+){0,2})/gu)) {
    const parts = [m[1], ...m[2].trim().split(' ').filter(Boolean)]; let i = 0; while (i < parts.length && !isFirst(parts[i]) && !isFirst(loose(parts[i])) && !roles.has(loose(parts[i]))) i++; if (i >= parts.length || used(parts[i])) continue; const end = parts.findIndex((w, k) => k > i && (used(w) || city(w))), rest = parts.slice(i, end < 0 ? undefined : end);
    if (rest.length > 1 && two.has(rest[0] + ' ' + rest[1])) { for (const n of rest.slice(0, 2)) if (!used(n) && n !== p.name) put(loose(n), 'kisi'); continue; }
    const opens = m.index === 0 || /[.!?…]\s*$/.test(text.slice(0, m.index)), alone = rest.length === 1; if (rest.some(used) || rest[0] === p.name || (alone && !beside(rest[0]) && !roles.has(loose(rest[0])) && !things.some((t) => t.sort === 'kisi' && t.name === rest[0]) && MAYBE.test(plain(rest[0])) && !new RegExp(`${rest[0]}['’]`).test(text) && !(text.split(rest[0]).length > 2 && !opens))) continue;
    const name = rest.map((w, k) => (k === rest.length - 1 ? loose(w) : w)).join(' '), first = things.filter((t) => t.sort === 'kisi' && (t.name.startsWith(rest[0] + ' ') || t.name === rest[0])); if (alone && first.length) continue; const short = first.find((t) => t.name === rest[0]); if (!alone && short && first.length === 1) { short.name = name; short.as.push(name); continue; } put(name, 'kisi', [...new Set([name, rest[0]])], p.roles[name]);
  }
  for (const [n, role] of Object.entries(p.roles)) { const t = things.find((x) => x.sort === 'kisi' && x.name.split(' ')[0] === n); if (t) t.who ??= role; }
  const tie = (a: string, b: string, how: string, quote: string) => { if (a !== b && !ties.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))) ties.push({ a, b, how, quote }); };
  // "Abim Koray", "sevgilim Bora": theirs by the word itself.
  for (const [n, role] of roles) { const t = things.find((x) => x.sort === 'kisi' && x.name.split(' ')[0] === n); if (!t) continue; t.who ??= role.replace(/ım$/, 'ın').replace(/im$/, 'in').replace(/um$/, 'un').replace(/üm$/, 'ün').replace(/([aeıioöuü])m$/, '$1n'); if (/m$/.test(role)) tie('ben', t.name, WHAT.find(([, r]) => r.test(role))?.[0] ?? 'arkadaş', all.find((b) => b.raw.includes(n))?.raw ?? ''); }
  let before: Thing[] = [];
  for (const b of all) {
    const t = ' ' + b.t + ' ', here = things.filter((x) => [x.name, ...x.as].some((n) => new RegExp(`(?<=\\s)${clean(n)}(?=\\s|y?l[ae]\\s|[dt][ae]n?\\s|n?[iu]n?\\s|y?[aeiu]\\s)`).test(t))), who = here.filter((x) => x.sort === 'kisi'), what = here.filter((x) => x.sort !== 'kisi'), mine = /\w(yorum|yoruz|dim|dum|tim|tum|dik|duk|tik|tuk|yim|yiz)\b/.test(b.t.split(' ').at(-1) ?? ''), how = VERB.find(([, r]) => r.test(b.t))?.[0];
    if (FRIENDS.test(b.t)) { const g = who.length > 1 ? who : before; for (const x of g) for (const y of g) if (x !== y) tie(x.name, y.name, /evl/.test(b.t) ? 'evli' : /kardes/.test(b.t) ? 'kardeş' : 'arkadaş', b.raw); }
    // "Liseden arkadaşlarım Ada ve Bora": named in one breath as one circle.
    else if (who.length > 1 && who.length < 6 && /\barkadas(lar)?im\w*\b/.test(b.t)) for (const x of who) for (const y of who) if (x !== y) tie(x.name, y.name, 'aynı çevre', b.raw);
    for (const w of what) { if (who.length && (!mine || w.sort === 'is')) for (const x of who) tie(x.name, w.name, how ?? '', b.raw); if ((mine || !who.length) && how) tie('ben', w.name, how, b.raw); }
    // "Şimdi Siemens'te çalışıyor": whoever was spoken of last.
    if (!who.length && !mine && how && before.length === 1) for (const w of what) if (w.sort !== 'alan' || how.startsWith('oku')) { const i = ties.findIndex((t) => t.quote === b.raw && t.a === 'ben' && t.b === w.name); if (i >= 0) ties.splice(i, 1); tie(before[0].name, w.name, how, b.raw); }
    if (who.length) before = who;
  }
  return { things, ties };
}
const WHAT: [string, RegExp][] = [['kardeş', /abi|abla|kardeş/], ['anne', /anne/], ['baba', /baba/], ['eş', /eşim|koca|karı/], ['sevgili', /sevgili|nişanlı/], ['ortak', /ortağ/], ['patron', /patron/], ['hoca', /hoca/], ['kuzen', /kuzen/]];
/** Names that are words as well. */
const MAYBE = /^(umut|can|deniz|ada|su|derin|irmak|toprak|ruzgar|dogu|nehir|yaman|savas|baris|mutlu|bahar|gunes|yagmur|damla|sevgi|melodi|beste|duru|hazal|gokce|eylul|ela|nur|nil|naz|ata|ege|demir|meltem|poyraz|yaprak|pera|bade|ilke|ozgur|onur|sahra|ruya)$/;
/** Speech runs the ending into the name: "Tolgayla" is Tolga. */
const loose = (w: string) => { const m = /^(.+?)(y?l[ae]|[dt][ae]n?|n?[ıiuü]n)$/i.exec(w); return !isFirst(w) && m && isFirst(m[1]) ? m[1] : w; };
/** Two readings of the same life made one. */
export function merge(a: Understood, b: Understood): Understood {
  const things = a.things.map((t) => ({ ...t, as: [...t.as] })), as = new Map<string, string>();
  for (const t of b.things) { const k = plain(t.name), had = things.find((x) => plain(x.name) === k && (x.sort === t.sort || t.sort !== 'kisi')) ?? things.find((x) => x.sort === t.sort && x.as.some((y) => plain(y) === k)); if (had) { had.as = [...new Set([...had.as, ...t.as])]; had.who ||= t.who; as.set(t.name, had.name); } else { things.push(t); as.set(t.name, t.name); } }
  const ties = [...a.ties]; for (const t of b.ties) { const x = { ...t, a: as.get(t.a) ?? t.a, b: as.get(t.b) ?? t.b }; if (x.a !== x.b && !ties.some((y) => (y.a === x.a && y.b === x.b) || (y.a === x.b && y.b === x.a))) ties.push(x); } return { things, ties };
}
