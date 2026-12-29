/**
 * What somebody is turning over in their mind, heard in passing (C144). Nobody is asked anything: a diary says "I keep thinking
 * about a doctorate" between the rain and the football, and that is enough. Rules, not a model, so it runs in the browser on every
 * entry; it was written on one half of a pile of practice diaries and counted once on the other (`research/unasked`).
 */
import type { Field } from './crossroads';
import { CITIES, plain, type Act, type News, type Reading } from './life';
import type { Land } from './weigh';
import { STOP } from './stops';
import { either, locale } from './tongue';
export const WISHES = { doktora: either('A doctorate', 'Doktora'), yukseklisans: either('A master’s', 'Yüksek lisans'), is: either('Another job', 'Başka bir iş'), kendi: either('Your own business', 'Kendi işin'), yarisma: either('A competition', 'Yarışma'), tasinma: either('Moving', 'Taşınmak'), birlikte: either('Living together', 'Birlikte yaşamak') } as const;
export type Wish = keyof typeof WISHES;
/** Weighing it, settled on it, let it go, already done. What other people are planning is not here at all. */
export type Stand = 'dusunuyor' | 'karar' | 'vazgecti' | 'oldu';
export type Said = { wish: Wish; stand: Stand; quote: string };

const CITY = `(${CITIES.join('|')})`;
// "Doktora gitmem lazım" is about a doctor. A doctorate is begun, applied to, finished, or has a professor in it.
const DOC = /\b(phd|ph d)\w*|\bdoktora(yi|nin|li|lik|mi|m|da|dan|larin?|ya)\b|\bdoktora(?= ((ve|ya da|veya|icin|konusunda|falan|filan|gibi|hala|bile|de|da|o|bu|su|bir|yine|hep|bazen|belki|surekli|cidden|mi) ){0,2}(dusun|yoksa|yap|basvur|basla|bitir|pozisyon|kabul|program|derece|tez|hoca|olay|isi|mevzu|fikr|fikir|dusunce|konu|mesele|hayal|plan|secenek|sinav|burs|ogrenci|surec|kadro|ilan|teklif|mulakat|yolu|egitim|aklim|kafam|yurt|okul|\d+ yer|\w+ yer))|\bdoktora(?= mi$)|(?<=\b(kafamda|aklimda|is mi|ya) (\w+ )?)doktora$/;
const TOPIC: [Wish, RegExp][] = [
  ['doktora', DOC],
  ['yukseklisans', /\byuksek ?lisan\w*|\bmaster(?! ?(chef|sef|card))\w*|\bmsc\b|\bmba\b/],
  ['yarisma', /\b(yarisma|hackathon|hackaton|ideathon|datathon)\w*|\bteknofest\w*|\bkaggle\w*|\bolimpiyat\w*/],
  ['kendi', /\bstart ?up\w*|\bgirisim(?!\w* yarisma)\w*|\bkendi (kucuk |ufak |minik )?(is|sirket|dukkan|atolye|kafe|cafe|mekan|marka|restoran|studyo|ofis|yer)(im|imi|in|i|ini|ime|imiz|imizi|ine|imde|em|emi|lerimi|m|mi|ye|yi)?\b(?! (git|gel|bak|yogun|don))|\b(is|sirket|dukkan|atolye|kafe|cafe|marka|mekan|studyo)(i|yi|mi|imi|imizi|umu)? (kur|ac)(m|s|a|u|i|ar|ma|mak|sam|sak|uyor|acag|up|ip|du|ti|tik|duk)\w*|\bkurucu ol\w*|\besnaf\w*/],
  ['birlikte', new RegExp(String.raw`\bayni ev(e|de|i)\b|\bbirlikte (yasa|oturma|ev(e| ))\w*|\bbirlikte ev\w* (cik|tut|tasin)\w*|\bevlen\w*|\bevlilik\w*|\bnikah\w*|\bnisanlan\w*|\b(sevgilim|onun|kiz arkadasim|erkek arkadasim|partnerim)\w* (\w+ ){0,3}(yasa|eve cik|eve tasin|tasin)\w*`)],
  ['tasinma', new RegExp(String.raw`\btasin\w*|\byurt ?disi\w* (\w+ ){0,2}(git|yasa|cik|yerles|don)\w*|\b(baska|farkli|yeni|sakin|kucuk|buyuk) (bir )?(sehir|sehr|ulke)\w*|\bsehir degis\w*|\b(memleket|koy|baba ocagi)\w* (geri )?(don|yerles)\w*|\b${CITY}(e|a|ye|ya)? (\w+ ){0,2}(yerles|yasa)\w*|\b${CITY} gibi (\w+ ){0,3}(yer|sehir|sehr)\w*|\byurt ?disi (basvuru|isi|olay|hayal|plan|mevzu|fikr|konu)\w*`)],
  ['is', /\bis(i|imi|ini)? ?degis\w*|\b(baska|yeni|farkli) (bir )?(is|isler|ise|isin|isi|sirket|sirkete|firma|firmaya|pozisyon|pozisyona)\b(?! (kur|ac|cik|ver|gel|yap|fik))|\bis (teklif|basvuru|gorusme|ilan|ara|bak(i|m)|bul)\w*|\bteklif\w* (geldi|aldim|yapti|ettiler|var|gelmis)|\bisten (ayril(?!ma)|cik(sam|mak|ay|ip)|istifa)\w*|\bistifa\w*|\b(sirket|firma|kurumsal|holding|banka)\w* (\w+ ){0,2}(gir|basvur|basla|gec)\w*|\b(ise|bir ise) (gir|basvur)\w*|\bozel sektor\w*|\bmulakat\w*/],
];
const LEFT = /\bvazgec\w*|\bcay(dim|mis)\w*|\b(kafamdan|aklimdan|gundemimden|hayatimdan|listemden|defterimden) (\w+ ){0,2}(sil|at|cik|kald)\w*|\braf\w* kald\w*|\bcop(e|une) at\w*|\bbana gore degil\w*|\b(artik|hic|pek) (\w+ ){0,2}(dusunmuyor|istemiyor|gerek yok|girmeyecegim|ugrasmayacagim|yapmayacagim|gitmeyecegim|kurmayacagim|tasinmayacagim|katilmayacagim)\w*|\b(is|fikr|konu|defter|mesele)\w* (artik )?(\w+ )?(tamamen )?kapattim\b|\bakl\w* (\w+ )?cikar(dim|dik)\b|\b(fikr|hayal|plan|is|konu|mesele|defter|mevzu)\w* (\w+ )?(birak(tim|iyorum|ayim)|kapat(tim|iyorum)|kapandi|bitti|iptal|sildim|gectim)|\bpes et\w*|\bsogudum\b|\bhevesim (kac|kal)\w*|\bolmayacak (bu|o) is\b|\b(yapmaya|gitmeye|kalmaya|girmeye|kurmaya|tasinmaya)? ?gerek (yokmus|kalmadi)\b|\bbirak(tim|iyorum) (artik|bu|o)\b|\bistemedigime\b|\byapmamaya\b|\b\w+memeye karar\b/;
const DONE = /\bnetles(ti|tirdim|tirdik)\b|\bkararini (verdik|verdim|aldik)\b|\b(vakti|zamani)m? geldi\b|\bkafama koydum\b|\bbasvuru\w* (\w+ ){0,3}(yapacagim|hallettim)\b|\bbasvurma isini (\w+ )?hallettim\b|\byuzugu al\w*|\bkarar(imi|imizi)? (\w+ )?(verdim|verdik|aldim|aldik)\b|\bkarar(imi|i)? (net|kesin)\w*|\b(basvur|yolla|gonder|kaydol|imzala|yatir|baslat)(dum|dim|duk|dik|tim|tik)\b|\bbasvuru\w* (\w+ ){0,4}(yap|gonder|tamamla|yolla|yukle|ilet|hallet|at|bitir|doldur|ver)(dim|tim|dik|tik|dum|tum|mis oldum)\b|\bbasvuru\w* (\w+ )?(tamam|bitti|hazir|gitti)\b|\b(kayit|kayd)\w* (\w+ )?(oldum|olduk|yaptirdim|yaptim|yaptirdik|ettirdim)\b|\bform\w* (\w+ )?(doldurdum|gonderdim|yolladim)\b|\bkabul (ettim|ettik|aldim|geldi)\b|\b(tasin|evlen|kur|basl|basliyor|acil|ac|ayril|gec|gid|katil|don|gir|cik)(iyor|uyor)(um|uz)\b(?! (belki|gibi|galiba|mi))|\bistifa(mi)? (ettim|verdim|bastim)\b|\bkesin\w* (\w+ ){0,3}\w+(acagim|ecegim|acagiz|ecegiz|yorum|yoruz)\b|\bsonunda (\w+ ){0,6}\w+(acagim|ecegim|acagiz|ecegiz|iyorum|iyoruz|uyorum|uyoruz)\b|\bartik (\w+ ){0,3}\w+(acagim|ecegim|acagiz|ecegiz)\b|\bteklif et(tim|ecegim|meye karar)\b|\bimza\w* at(tim|tik)\b|\bilk adim\w* (\w+ )?at(tim|tik)\b/;
/** Done is not a plan any more: the move is made, the wedding was last month. It closes the thought instead of opening one. */
const OVER: Partial<Record<Wish, RegExp>> = {
  tasinma: /^tasin(dim|dik|ali|digim\w*|mamin|mamizin)\b|\byerles(tim|tik)\b/, birlikte: /^(\w+ ){0,3}(evlen(dim|dik|eli|digim\w*|memiz\w*)|tasindik|yasiyoruz|oturuyoruz|nisanlandik)\b/, is: /^(\w+ ){0,3}(basladim|basladigim\w*|baslayali|giris yaptim|girdim)\b/,
  doktora: /^(\w+ ){0,2}(basladim|bitirdim|yapiyorum|okuyorum)\b/, yukseklisans: /^(\w+ ){0,2}(basladim|bitirdim|yapiyorum|okuyorum|mezunuyum)\b/, kendi: /^(\w+ ){0,3}(kurdum|kurduk|actim|actik)\b/, yarisma: /^(\w+ ){0,2}(kazandik|kazandim|kaybettik|bitti|elendik)\b/,
};
const DOUBT = /\bdusun\w*|\bbelki\w*|\bacaba\b|\bkafam\w*|\baklim\w*|\bicim(den|de)\b|\bkararsiz\w*|\bemin degil\w*|\b\w+(sam|sem|sak|sek|mali|meli)(m|k)? mi(yim|yiz)?\b|\bmi (\w+ )?\w+(sam|sem)\b|\bkarar veremed\w*|\bkarar (ver|al)mem\w*|\bhayal\w*|\bcazip\w*|\bbilmiyorum\b|\bbilemedim\b|\bbakariz\b|\bbakacag\w*|\bileride\b|\bhenuz\b|\bbir ara\b|\bnasil olur\w*|\bfena (degil|olmaz)\b|\barastir\w*|\bkurcal\w*|\btart\w*|\bniyet\w*|\bistiyor(um|dum)\b|\bister(im|dim)\b/;
/** Endings a sentence about oneself carries, and those of somebody else's. */
const MINE = /\w(yorum|yordum|yoruz|yorduk|acagim|ecegim|acagiz|ecegiz|irim|urum|arim|erim|iriz|sam|sem|sak|sek|mam|mem|dim|dum|tim|tum|dik|duk|tik|tuk|liyim|misim|musum|bilirim|abilir miyim|miyim|miyiz)$/, OWN = /\b(ben|bana|beni|benim|bende|benden|bence|kendim\w*|kafam\w*|aklim\w*|icim\w*|icimden|hayatim\w*|sevgilim\w*|bizim|bize|gozum\w*|canim|hocam\w*|kariyerim\w*|gelecegim\w*|zihnim\w*|midem\w*|karnim\w*|planlarim\w*|hedefim\w*|niyetim\w*|hayalim\w*)\b/;
const THEIRS = /\w(yorlar|yormus|yormuslar|acakmis|ecekmis|acaklarmis|eceklermis|irmis|mis|mus|misler|muslar|acak|ecek|acaklar|ecekler)$|^(dusunuyor|istiyor|planliyor|bahsed\w*|bahset\w*|konusuyor\w*|anlatiyor|anlatti|soyluyor|soyledi|tasiniyor|evleniyor|kuruyor|basvuruyor|basvurdu|basladi|basliyor|katiliyor|gidiyor|ayriliyor|kurdu|verdi|hazirlaniyor|ugrasiyor|kararsiz|diyor|dedi|yapiyor|degistiriyor|donuyor|aciyor|acti|cikiyor|giriyor|girdi|tasindi|evlendi|ayrildi|dondu|yerlesti|degistirdi|arastiriyor|tutturdu|heyecanli)$/;
const THING = /^(geldi|geliyor|gelmis|var|yok|duruyor|donuyor|dolasiyor|karistiriyor|kaldi|onerdi|onerdiler|teklif|acildi|cikti|olacak|degecek|degisecek|bitecek|gerekiyor|gerekecek|gececek|bekliyor|yoruyor|kurcaliyor|olurmus|karistirdi)$/;
const KIN = /\b(arkadas(im|imiz|lardan|larimdan|in|imin|i)?|kuzen\w*|abim\w*|ablam\w*|kardesim\w*|yegen\w*|dayim\w*|amcam\w*|halam\w*|teyzem\w*|annem\w*|babam\w*|komsu\w*|patron\w*|muduru?\w*|birisi|biri)\b/;
/** Not about themselves even when the words are near: helping a friend move, a wedding they go to, a show on television. */
const NOT: Partial<Record<Wish, RegExp>> = {
  tasinma: /\btasin\w* (\w+ ){0,2}yardim\w*|\byardim\w* (\w+ ){0,3}tasin\w*|\bkutu\w*|\bkoltu\w*|\bmasa\w*|\bdolab\w*|\besya\w* (\w+ )?yer\w*/, yarisma: /\byarisma\w* (\w+ ){0,3}(izle|seyret|vardi|basla)\w*|\b(televizyon|tv|ekran|kanal)\w* (\w+ ){0,5}yarisma\w*|\byarisma program\w*/,
  birlikte: /\bdugun\w*|\bnikahi?na (git|katil)\w*/, doktora: /\bilac\w*|\bmuayene\w*|\brandevu\w*|\brecete\w*|\bhastane\w*|\btahlil\w*|\bates(im|i)\b/, is: /\bis yerinde\b|\bek(stra)? (bir )?is\b|\bborc\w*/,
};
/** Said of oneself against it: "me, I am not thinking of any such thing". */
const DENY = /\b(benim|bende|ben|bana|kendi adima)\b (\w+ ){0,7}(yok|dusunmuyorum|dusunmem|uzak|istemem|istemiyorum|gelmiyor|degil)\b|\bboyle bir (dusuncem|planim|niyetim|hayalim) yok\b/;

export const clean = (s: string) => plain(s.replace(/['’]/g, ''));
export type Bit = { raw: string; t: string };
export const bits = (text: string): Bit[] => text.split(STOP).map((raw) => ({ raw: raw.trim(), t: clean(raw) })).filter((b) => b.t);
/** A verb that closes a thought. */
export const ENDS = /(d[iu]m|t[iu]m|d[iu]k|t[iu]k|yorum|yoruz|acagim|ecegim|ist[iı]rd[iı]|gerek|lazim)$/;
/** Written in one breath, without a full stop: cut after every verb that closes a thought. */
export function breathe(b: Bit): Bit[] {
  const w = b.raw.split(/\s+/); if (w.length < 14 || /[,;]/.test(b.raw)) return [b];
  const out: Bit[] = []; let from = 0; w.forEach((x, i) => { if (i === w.length - 1 || (i - from > 1 && ENDS.test(clean(x)))) { const raw = w.slice(from, i + 1).join(' '); out.push({ raw, t: clean(raw) }); from = i + 1; } }); return out.filter((x) => x.t);
}
/** Where there are no full stops, a sentence is the dozen and a half words around. */
function round(t: string, at: number, len: number) {
  const before = t.slice(0, at).split(' ').filter(Boolean), after = t.slice(at + len).split(' ').filter(Boolean);
  return before.length + after.length < 30 ? { t, from: at } : { t: [...before.slice(-12), t.slice(at, at + len), ...after.slice(0, 16)].join(' '), from: before.slice(-12).join(' ').length + 1 };
}
/** Somebody else brought it up, and it stayed with them. */
const STUCK = /\b(akl|kafa|ic)\w* (kald|takil|yer et|kurt dus)\w*/;
/** "She keeps saying she will": the promise is hers, even in the first person. */
const TALK = /\b(diyor|diye anlat\w*|bahsed\w*|deyip duruyor)\b/;
function whose(near: string, from: number, len: number, before: string, someone: boolean): 'mine' | 'theirs' {
  const words = near.slice(from + len).split(' ').filter(Boolean), hit = near.slice(from, from + len).split(' ').at(-1)!;
  // The verb that carries it comes after it in Turkish; whose it is, is in that verb's ending.
  const verbs = [hit, ...words].map((w, i, l) => (/^miyi[mz]$/.test(l[i + 1] ?? '') ? 'miyim' : w)).filter((w) => MINE.test(w) || THEIRS.test(w)), first = verbs[0], head = near.slice(0, from), kin = KIN.test(head) || KIN.test(before) || someone;
  if (!first) return kin && !OWN.test(near) ? 'theirs' : 'mine';
  if (MINE.test(first)) return kin && /^(bahsed|diyor|anlat|konusuyor)/.test(words.find((w) => /^(bahsed|diyor|anlat|konusuyor)/.test(w)) ?? '') && TALK.test(near.slice(from)) && !/\b(ben|bence|kafam\w*|aklim\w*|icimden)\b/.test(near.slice(from)) ? 'theirs' : 'mine';
  if (first === hit && /^(tasindi|evlendi|ayrildi)$/.test(hit)) return 'theirs';
  if (THING.test(first)) return 'mine';
  if (kin || /\bsurekli\b/.test(near)) return 'theirs';
  return OWN.test(near.slice(from + len)) && !DENY.test(near) && !/(mis|mus|misler)$/.test(first) ? 'mine' : 'theirs';
}
/** A name that is not the first word, or is the first and does not look like an ordinary one. */
const other = (raw: string) => { const w = raw.split(/\s+/); return w.some((x, i) => { const m = /^([A-ZÇĞİÖŞÜ][a-zçğıöşüâ]+)[.,;:!?…]*$/.exec(x); if (!m) return false; const k = plain(m[1]); return !COMMON.has(k) && !CITIES.includes(k) && (i > 0 && !/[.!?…]$/.test(w[i - 1]) ? true : FIRST.has(k)); }); };
export function wishes(text: string): Said[] {
  const all = bits(text), out = new Map<Wish, Said>(), rank: Record<Stand, number> = { oldu: 0, dusunuyor: 1, karar: 2, vazgecti: 3 };
  all.forEach((b, i) => {
    const taken: [number, number][] = [];
    for (const [wish, r] of TOPIC) {
      const g = new RegExp(r.source, 'g'); let m: RegExpExecArray | null;
      while ((m = g.exec(b.t))) {
        const at = m.index, len = m[0].length; if (taken.some(([a, z]) => at < z && at + len > a)) continue;
        const { t, from } = round(b.t, at, len), prev = all[i - 1]?.t ?? '', next = all[i + 1]?.t ?? '';
        if (NOT[wish]?.test(t)) continue;
        if ((whose(t, from, len, '', other(b.raw)) === 'theirs' && !STUCK.test(t) && !STUCK.test(next) && !STUCK.test(all[i + 2]?.t ?? '')) || (DENY.test(t) && !LEFT.test(t))) { taken.push([at, at + len]); continue; }
        // The stance is in the same breath; failing that, in the next one.
        const stand: Stand | undefined = OVER[wish]?.test(t.slice(from)) ? 'oldu' : LEFT.test(t) ? 'vazgecti' : DONE.test(t) && !/\b(belki|acaba|henuz|karar veremed\w*)\b/.test(t) ? 'karar' : DOUBT.test(t) || MINE.test(t.slice(from).split(' ').find((w) => MINE.test(w)) ?? '') ? 'dusunuyor' : LEFT.test(next) ? 'vazgecti' : DONE.test(next) ? 'karar' : DOUBT.test(next) || DOUBT.test(prev) || OWN.test(t) ? 'dusunuyor' : undefined;
        if (!stand) continue;
        taken.push([at, at + len]); const had = out.get(wish); if (!had || rank[stand] > rank[had.stand]) out.set(wish, { wish, stand, quote: b.raw });
      }
    }
  });
  // Leaving a job to open one's own is one thought too.
  if (out.has('kendi') && out.has('is') && !/\bis(i|imi|ini)? ?degis\w*|\b(baska|yeni|farkli) (bir )?(is|ise|sirket|sirkete)\b(?! (kur|ac|fik))|\bis (teklif|basvuru|ilan|ara)\w*/.test(clean(text))) out.delete('is');
  // Going abroad for a master's is one thought, not two.
  if ((out.has('yukseklisans') || out.has('doktora')) && out.has('tasinma') && !/\btasin\w*/.test(clean(text))) out.delete('tasinma');
  return [...out.values()];
}

// ── the day itself ────────────────────────────────────────────────────────────────────
export const DOES: [Act, RegExp][] = [
  ['halisaha', /\bhali ?saha\w*|\bmac (yap|oyna)\w*|\bfutbol oyna\w*/], ['kosu', /\bkos(tum|tuk|uya|up|mak|arken|u yap\w*|usu\w*)\b/], ['yuruyus', /\byuru(dum|duk|yus\w*|yup|yerek|rken|mek)\b/], ['yuzme', /\byuz(dum|duk|me|meye|mek|erken|up)\b/],
  ['salon', /\bspor salonu\w*|\bagirlik\w*|\bantrenman\w*|\bfitness\w*|\bspor (yap|git)\w*|\bspora\b|\bpilates\w*|\byoga\w*/], ['bisiklet', /\bbisiklet\w*/], ['gitar', /\bgitar\w*/], ['kitap', /\bkita(p|b)\w* (\w+ ){0,3}oku\w*|\broman\w* (\w+ )?oku\w*|\bkitabim\w*|\bkita(p|b)\w*/],
  ['dizi', /\bdizi\w*|\bfilm\w*|\bsinema\w*/], ['oyun', /\b(bilgisayar|video) oyun\w*|\boyun oyna\w*|\bplaystation\w*/], ['konser', /\bkonser\w*/], ['gezi', /\bsehir disi\w*|\bgezi(ye|den|de|si)?\b|\bgezmeye\b|\bkamp(a|ta)\b|\btatil\w*/],
  ['yemek', /\byemek (yap|pisir)(tim|tik|ip|mak|arken|erken|mek)\w*|\bkendim pisir\w*|\bmutfak\w*/], ['icki', /\bic(tik|tim|ip|kiler|ki)\b(?! (cay|kahve|su))|\bbira(lar|yi|ya)?\b|\bgece (\w+ ){0,3}disari\w*|\bbar(a|da)\b|\brak(i|iya)\b/], ['telefon', /\btelefon\w*|\b(ara|goruntulu konus)(dim|dik|di)\b/],
  ['gec', /\bgec(e)? (saat\w* |vakt\w* |saatler\w* )?(\w+ )?kadar (\w+ ){0,3}(calis|mesai|is)\w*|\bgec(e)? (saat\w* |vakte )(\w+ ){0,2}calis\w*|\bmesai\w*|\bsabahla\w*|\bgece yarisi\w* (\w+ ){0,3}calis\w*|\bgec cik\w*|\bis\w* (\w+ ){0,3}gec saat\w*/], ['uyku', /\berken(den)? (\w+ )?(yat|uyu)\w*|\biyice uyu\w*|\bdeliksiz\w*|\berkenden yatag\w*/],
  ['bulusma', /\bbulus\w*|\b(ile|\w+l[ae]) (\w+ ){0,3}(vakit gecir\w*|bir araya|disari cik\w*|beraber yemek|birlikte yemek)|\bgorus(tuk|tum|up)\b|\bkahve ic\w*|\bkafede\b|\boturduk\b|\bsohbet\w*/], ['aile', /\b(annem|babam|kardesim|ailem|ablam|abim)\w* (\w+ ){0,6}(vakit|yemek|ziyaret|gorus|birlikte|gittim|gittik|yedik)\w*/],
];
const NOPE = /\w(madim|medim|madik|medik|amadim|emedim|acagim|ecegim|acagiz|ecegiz|sam|sem|mayi|meyi|malyim|meliyim|maliyim)$|^(lazim|gerek|gerekiyor|belki|isterdim|istiyorum|planliyorum|dusunuyorum)$/;
const UP = /\b(iyi gel(di|iyor|irdi)|iyi gecti|harika\w*|efsane\w*|muhtesem\w*|sahane\w*|super\w*|mukemmel\w*|guzel\w*|keyif\w*|keyfim\w*|mutlu\w*|mutluluk\w*|bayildim|huzur\w*|rahatla\w*|sevin\w*|eglen\w*|kafam dagildi|enerjik\w*|enerjim (\w+ )?(yerinde|yuksek|tavan)\w*|modum (\w+ )?(yerinde|yuksek|tavan)\w*|iyi hiss\w*|heyecanli\w*|heyecan ver\w*|umut\w*|gulduk|gulmek\w*|guluyor\w*|gulums\w*|tebessum\w*|kahkaha\w*|ferah\w*|icim(i|in)? ac\w*|icini ac\w*|cok iyi\w*|basar(d|i|il)\w*|gurur\w*|sansli\w*|tatmin\w*|verimli\w*|motive\w*|yolunda|tadini cikar\w*|kutla\w*|ucuyorum|minnet\w*|sukur\w*|degdi|guvenim\w*|kolay(di|ca)?|hosuma\w*|sevgi\w*)/g;
const DOWN = /\b(kotu\w*|berbat\w*|yorgun\w*|yorul\w*|yor(du|ucu|uyor)\w*|bitkin\w*|tuken\w*|bitmis (bir )?(hal|durum|hiss)\w*|bitiyorum|beni (\w+ )?bitir\w*|mecal\w*|hal(im|i) (\w+ )?(yok|kalmad\w*)|enerjim (\w+ )?(yok|kalmad\w*|bitti|tuken\w*)|hic enerji\w*|keyifsiz\w*|tad(i|im) (\w+ )?(yok\w*|cikm\w*|gelm\w*)|sikil(di|iyor)\w*|sikinti\w*|sikici\w*|sikis\w*|uzgun\w*|uzul\w*|agla\w*|canim (\w+ )?(sik\w*|istem\w*|yan\w*)|moralim\w* (\w+ )?(boz|dus)\w*|stres\w*|kavga\w*|kustuk|ayrildik|kaybett\w*|yalniz(im|lik|ligim|lasi\w*)|yalniz (ve |hiss)\w*|bunal\w*|daral\w*|bogul\w*|bogucu\w*|mutsuz\w*|umutsuz\w*|umudum\w* (\w+ )?(yok|azal|kalmad)\w*|anlamsiz\w*|caresiz\w*|yetersiz\w*|biktim|nefret\w*|kaygi\w*|endise\w*|kork\w*|panik\w*|huzursuz\w*|uyuyamad\w*|uykusuz\w*|hasta(yim|landim|lik\w*)|halsiz\w*|coktu\w*|cokmus\w*|coku\w*|zorla(ndim|niyorum|sti)\w*|cok zor\w*|zor (bir )?(donem|gun|gel)\w*|agirlik\w*|agir gel\w*|yuk gibi|buyuk bir yuk|omuzlarim\w*|ust uste gel\w*|ters gid\w*|dagin\w*|gergin\w*|bosluk\w*|bos (hiss|bos)\w*|duvara bak\w*|dusuk\w*|yipran\w*|kiril(di|iyor)\w*|belirsizlik\w*|birakip (\w+ )?(git|kac)\w*|kacasim\w*|kacmak\w*|yok olmak|kalakal\w*|karanli\w*|\bgri\b|grilest\w*|monoton\w*|reddedil\w*|cekilmiyor|sahte\w*)/g;
/** "I want some peace" is not peace, and "the tiredness is gone" is not tiredness. */
const LACK = /^(\w+ ){0,2}(yok|degil\w*|istiyorum|isterdim|istesem|kalmad\w*|bulam\w*|gelmiyor|gelmedi|alam\w*|zor)\b/, GONE = /^(\w+ ){0,4}(degil\w*|kalkti|gecti|gitti|dagil\w*|dagit\w*|aldi|goturdu|unuttur\w*|bitti|azaldi)\b/;
/** What is glad and what is heavy in a sentence. */
function tone(t: string): [number, number] {
  let up = 0, down = 0; for (const m of t.matchAll(UP)) { if (LACK.test(t.slice(m.index + m[0].length).trim())) down++; else up += /^guzel|^kolay|^verimli/.test(m[0]) ? 0.6 : 1; }
  for (const m of t.matchAll(DOWN)) { if (GONE.test(t.slice(m.index + m[0].length).trim())) up++; else down++; } return [up, down];
}
const HAPPENED: [News['ne'], RegExp][] = [
  ['kustuk', /\bkus(tuk|tum|uz|up|tugum\w*|tmemiz|memiz|unce)\b|\bkavga (ettik|edip|etmistik)\b|\bettigimiz (\w+ ){0,3}kavga\w*|\b(artik )?konusmuyoruz\b|\baramiz bozul\w*/], ['baristik', /\bbaris(tik|tim)\b/], ['evlendik', /\bevlen(dik|dim|digim\w*|eli)\b|\bnikahimiz\w*/], ['ayrildik', /\bayrildik\b|\bterk et\w*/], ['sevgili_olduk', /\bsevgili olduk\b|\bcikmaya basladik\b/],
  ['tanistim', /\btanist(im|ik|ir\w*)\b/], ['oldu', /\b(vefat|kaybettik|kaybettim|cenaze\w*)\b/], ['hastalandi', /\b(annem|babam|kardesim|\w+) (\w+ )?hastalan(di|mis)\b|\bhastaneye (kaldir|yat)\w*/], ['tasindim', /\btasindim\b|\btasindik\b/], ['tasindi', /\btasin(di|mis|iyor)\b/],
  ['ise_basladim', /\b(yeni )?ise? (\w+ )?basladim\b/], ['isten_ayrildim', /\bisten (ayrildim|ciktim|cikarildim)\b|\b(firma|sirket|ofis|is yeri)\w* (ayril|cik)(dim|tim|ali)\b|\bistifa ettim\b/], ['sakatlandim', /\bsakatlandim\b|\bbilegimi\b.*\b(burk|incit)\w*/], ['hastalandim', /\bhastalandim\b|\bgrip (oldum|gibi\w*)\b|\bhastayim\b|\batesim (cik|yuksel|var)\w*|\bhalsiz kaldim\b/], ['kapandi', /\bkapan(di|mis|digi\w*|inca)\b/], ['yeni_yer', /\byeni (bir )?(kafe|mekan|havuz|salon|yer|park)\w* (\w+ )?(kesfet|bul)(tim|dum|tuk|duk)\b/],
];
const RELATIVE: Record<string, string> = { annem: 'Annem', babam: 'Babam', kardesim: 'Kardeşim', ablam: 'Ablam', abim: 'Abim', esim: 'Eşim', sevgilim: 'Sevgilim', teyzem: 'Teyzem', dayim: 'Dayım', halam: 'Halam', amcam: 'Amcam', kizim: 'Kızım', oglum: 'Oğlum' };
/** How they say they are, in so many words: it outweighs everything that happened. */
const AM: [number, RegExp][] = [
  [5, /\b(harikayim|mukemmelim|havalara uc\w*|mutluluktan uc\w*|cok (mutlu|iyi|keyifli)yim|cok mutlu (ve \w+ )?hissed\w*|(kendimi )?(cok iyi|harika|muhtesem|super) hissed\w*|keyfim (cok|gayet|iyice) (yerinde|iyi)|iyi ki)\b/], [4.4, /\b(keyfim (hala |yine )?(yerinde|yerine geldi|iyi)|iyiyim|mutluyum|keyifliyim|huzurluyum|moralim (yuksek|yerinde|iyi)|yolunda)\b/], [3, /\b(soyle boyle\w*|idare eder\w*|fena degil\w*|eh iste|ne iyi ne kotu)\b/],
  [2, /\b(keyfim (yok|kac\w*|yerinde degil)|keyifsiz\w*|canim (sikkin|sikiliyor)|moralim (bozuk|dusuk)|iyi degilim|modum (dusuk|yok)|tadim yok)\b/], [1.2, /\b(berbat (hissed\w*|durumda\w*|haldeyim)|cok kotu(yum| hissed\w*)|dibe vur\w*|dayanamiyorum|mahvold\w*|cok mutsuzum|(cok )?zor bir donem\w*|(cok )?bitmis (bir )?(hal|durum)\w*)\b/],
];
const COMMON = new Set('bugun yarin dun ama fakat sonra aksam sabah ogle gece hafta pazar pazartesi sali carsamba persembe cuma cumartesi ocak subat mart nisan mayis haziran temmuz agustos eylul ekim kasim aralik bu su o bir iki uc ben sen biz siz cok daha her hic belki artik bence bana beni benim neyse hem ne nasil neden niye onunla onlar kendi evde okulda iste yine gene ilk son yeni eski gun turkiye turkce ingilizce ay of ah valla yani ise is ev okul proje film dizi kitap hava kahve doktora doktor yuksek universite kampus teknofest hackathon startup linkedin instagram whatsapp youtube netflix'.split(' '));
/** Turkish first names one meets most, for when a name opens the sentence and its capital says nothing. */
const FIRST = new Set('ahmet ali ayse fatma mehmet mustafa zeynep elif emre can cem deniz ece ege efe eda selin selim merve burak burcu buse berk beren baris bora caner cansu ceren damla defne derya dilara doruk ebru emir esra eren fatih furkan gamze gizem gokhan hakan hande hasan huseyin ipek irem kaan kemal kerem koray lara levent leyla melis mert mete murat naz nil nur oguz okan onur ozan ozge ozlem pelin pinar seda sena serkan sevgi sibel sinan sude tolga tuna tugba ufuk umut volkan yagmur yasemin yigit yusuf ada alp arda asli ata aylin'.split(' '));
/** Names with a small letter in the middle of nowhere are left alone; a name shows itself by its capital and by what hangs on it. */
export function names(text: string, known: string[] = []): { people: string[]; places: string[] } {
  const people = new Set<string>(), places = new Set<string>(), t = ' ' + clean(text) + ' ';
  for (const k of known) { const p = plain(k), one = p.split(' ')[0]; if (one.length > 2 && new RegExp(` ${one}(y?[aeiu]|[dt][ae]n?|n[iu]n|[iu]n|y?l[ae]|yi|yu)? `).test(t)) people.add(k); }
  for (const [k, v] of Object.entries(RELATIVE)) if (new RegExp(` ${k}(l[ae]|in|i|[ae]|den|dan|de|da|ler|lar|lerle|larla|lerin|larin)? `).test(t)) people.add(v);
  const words = text.split(/\s+/);
  words.forEach((raw, i) => {
    const m = /^[("“]*([A-ZÇĞİÖŞÜ][a-zçğıöşüâ]+)(?:['’]([a-zçğıöşü]+))?[.,;:!?…)"”]*$/.exec(raw); if (!m) return;
    const w = m[1], end = plain(m[2] ?? ''), next = plain(words[i + 1] ?? ''), first = i === 0 || /[.!?…]$/.test(words[i - 1]), k = plain(w); if (COMMON.has(k) || RELATIVE[k] || known.some((x) => plain(x).split(' ').includes(k))) return;
    if (/^(spor|havuzu|kafe|kafesi|parki|kahve|kahvesi)$/.test(k)) return;
    if (/^(adli|isimli)$/.test(next) || (next && /^(kafe\w*|park\w*|havuz\w*|sahil\w*|spor)$/.test(next))) { places.add(w + (/^(kafe|kafesi|parki|havuzu|spor|sahili|kahve|kahvesi)$/.test(next) && !/^(kafede|havuzda|parkta)$/.test(next) ? ' ' + (words[i + 1] ?? '').replace(/['’.,;:!?…].*$/, '') : '')); return; }
    const before = /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+$/.test(words[i - 1] ?? '') && !/[.!?…,]$/.test(words[i - 1] ?? '') && !(i === 1 || /[.!?…]$/.test(words[i - 2] ?? '')) ? words[i - 1] + ' ' : '';
    if (/^(d[ae]n?|t[ae]n?|nd[ae]n?)$/.test(end) || CITIES.includes(k) || /^(parki|kafe|kafesi|kahvesi|sahili|havuzu|spor|caddesi|universitesi|kampusu)$/.test(next)) places.add((before + w + (/^(parki|kafe|kafesi|kahvesi|sahili|havuzu|spor|caddesi|universitesi|kampusu)$/.test(next) ? ' ' + words[i + 1].replace(/['’.,;:!?…].*$/, '') : '')).trim());
    else if (/^(y?l[ae]|n?[iu]n|y?[iu]|y?[ae])$/.test(end) || next === 'ile' || (next === 've' && !first) || (!first && !before)) people.add(w);
  });
  // Speech comes without capitals: "umutla yürüdük" is with Umut, "umutla bekliyorum" is with hope. What two people did tells them apart.
  for (const b of bits(text)) if (/\w(dik|duk|tik|tuk)\b/.test(b.t)) for (const raw of b.raw.split(/\s+/)) { const w = raw.replace(/[.,;:!?…]+$/, ''), m = /^([a-zçğıöşü]{2,}?)['’]?(y?l[ae])$/.exec(w); if (m && FIRST.has(plain(m[1])) && ![...people].some((x) => plain(x).split(' ')[0] === plain(m[1]))) people.add(m[1][0].toLocaleUpperCase('tr-TR') + m[1].slice(1)); }
  for (const p of places) people.delete(p);
  return { people: [...people], places: [...places] };
}
/** One entry, turned into what `Memory` counts. What is not said is not there. */
export function readDay(text: string, known: string[] = []): Reading {
  const parts = bits(text).flatMap(breathe), acts: Reading['acts'] = [], news: News[] = [], todo: Reading['todo'] = [], done: string[] = [], had = new Set<string>(); let up = 0, down = 0, carried: string[] = [];
  parts.forEach(({ raw, t }, i) => {
    const words = t.split(' '), n = names(raw, known), [plus, minus] = tone(t); up += plus; down += minus;
    for (const [a, r] of DOES) {
      const m = r.exec(t); if (!m || had.has(a + n.people)) continue;
      const after = t.slice(m.index).split(' ').slice(0, 7), verb = after.find((w) => MINE.test(w) || NOPE.test(w)); if (verb && NOPE.test(verb)) continue;
      if (a === 'aile' && acts.some((x) => x.who.some((w) => RELATIVE[plain(w)]) && x.a !== 'aile') || a === 'bulusma' && had.has('s' + i) || a === 'telefon' && /\btelefon\w* (al|kir|sarj|boz)\w*/.test(t)) continue;
      const say = t + ' . ' + (/^(cok |gercekten |bana |bu |o |sonra )?(iyi geldi|keyif|kafam|tadi|pek|harika|bayildim|uzun zamandir)/.test(parts[i + 1]?.t ?? '') ? parts[i + 1].t : ''), [glad, heavy] = tone(say), g = glad - heavy;
      had.add(a + n.people); had.add('s' + i); acts.push({ a, who: n.people, place: n.places[0], felt: g > 0 ? 1 : g < 0 ? -1 : 0 });
    }
    for (const [ne, r] of HAPPENED) {
      if (!r.test(t) || (!['kustuk', 'baristik', 'evlendik', 'ayrildik', 'kapandi'].includes(ne) && NOPE.test(words.at(-1) ?? ''))) continue;
      const self = ['tasindim', 'ise_basladim', 'isten_ayrildim', 'sakatlandim', 'hastalandim', 'kapandi', 'yeni_yer'].includes(ne), by = ne === 'tanistim' ? /(\S+)(?: ile)? tan[ıi]şt/i.exec(raw)?.[1] : undefined, new_ = by && n.people.find((p) => plain(p) === plain(by)), kim = self ? 'ben' : new_ || n.people[0] || carried[0];
      if (['kapandi', 'yeni_yer'].includes(ne) && !n.places.length) continue;
      if (kim) news.push({ ne, kim, yer: ['tasindim', 'tasindi', 'ise_basladim', 'kapandi', 'yeni_yer'].includes(ne) ? n.places[0] : undefined });
    }
    const need = /\b((\w+ ){1,5}\w+(mam|mem) (lazim|gerek|gerekiyor|sart))\b/.exec(t); if (need) { const from = Math.max(0, need[1].split(' ').length - 6), cut = need[1].split(' ').slice(from); const w = raw.replace(/[.!?…,]/g, '').split(/\s+/), at = w.findIndex((x) => clean(x) === cut.at(-2)); if (at > 0) todo.push({ text: w.slice(Math.max(0, at - 3), at + 1).join(' ').replace(/m[ae]m$/i, (x) => (x[1] === 'a' ? 'mak' : 'mek')) }); }
    if (/\b(sonunda|nihayet) (\w+ ){0,6}(hallettim|yaptim|gittim|aldim|verdim|tamamladim|bitirdim|yazdim|odedim)\b/.test(t)) done.push(raw.replace(/[.!?…]+$/, '').slice(0, 80));
    if (n.people.length) carried = n.people;
  });
  const all = parts.map((x) => x.t).join(' . '), said = AM.flatMap(([v, r]) => { const m = [...all.matchAll(new RegExp(r.source, 'g'))].at(-1); return m ? [{ v, at: m.index }] : []; }).sort((a, b) => b.at - a.at)[0];
  const lean = 3.2 + 1.7 * Math.tanh((up - down) * 0.6), x = said ? 0.7 * said.v + 0.3 * lean : lean;
  return { mood: Math.min(5, Math.max(1, Math.round(x))), acts, todo, done, news, topics: [] };
}

// ── who is writing ────────────────────────────────────────────────────────────────────
/** What they have let slip about themselves, each with the words it came from. Nothing is filled in: what is missing stays missing. */
export type Self = {
  born?: number; field?: Field; land?: Land; city?: string; works?: boolean; studies?: boolean; home?: boolean; love?: boolean; kids?: number; gpa?: number; pay?: number; grant?: number; places?: number; master?: boolean; hours?: number; weeks?: number;
};
export const SELF: Partial<Record<keyof Self, string>> = { born: either('your age', 'yaşını'), field: either('your field', 'alanını'), land: either('where you live', 'yaşadığın yeri'), works: either('whether you work', 'çalıştığını'), home: either('whether you live with somebody', 'biriyle yaşadığını'), kids: either('whether you have children', 'çocuğunu'), gpa: either('your average mark', 'ortalamanı'), grant: either('the scholarship', 'bursu'), places: either('how many places you applied to', 'kaç yere başvurduğunu') };
export const FIELD: [Field, RegExp][] = [
  ['bilgisayar', /\bbilgisayar (muh|bil|prog)\w*|\byazilim\w*|\bveri bilim\w*|\byapay zeka\w*|\bcomputer science\b|\bprogramci\w*/], ['muhendislik', /\b(makine|elektrik|elektronik|insaat|endustri|kimya|cevre|ucak|metalurji|gida|havacilik|mekatronik)\w* (elektronik )?muh\w*|\bmuhendis\w*|\bmimar\w*/],
  ['fizik', /\bfizik\w*|\bkimya (bol|oku|mez)\w*|\bmatematik\w*|\bistatistik\w*/], ['yasam', /\bbiyoloji\w*|\bgenetik\w*|\bbiyokimya\w*|\bmolekuler\w*|\bziraat\w*|\bveteriner\w*/], ['saglik', /\bhemsire\w*|\beczaci\w*|\btip fakulte\w*|\bfizyoterap\w*|\bdis hekimli\w*|\bdiyetisyen\w*/],
  ['toplum', /\bpsikolo\w*|\bsosyoloji\w*|\bsiyaset bil\w*|\buluslararasi ilis\w*|\bhukuk\w*|\btarih (bol|oku|mez)\w*|\bfelsefe\w*|\bedebiyat\w*|\bgazeteci\w*|\bavukat\w*/], ['isletme', /\bisletme\w*|\bekonomi\w*|\biktisat\w*|\bfinans\w*|\bmuhasebe\w*|\bpazarlama\w*/], ['egitim', /\bogretmen\w*|\begitim fakulte\w*/],
];
export const ABROAD: [Land, RegExp][] = [['GB', /\b(londra|ingiltere|manchester|edinburgh|cambridge|oxford|birlesik krallik)\w*/], ['US', /\b(amerika|abd|new york|boston|san francisco|california|chicago)\w*/], ['DE', /\b(almanya|berlin|munih|hamburg|frankfurt)\w*/], ['NL', /\b(hollanda|amsterdam|delft|rotterdam)\w*/], ['FR', /\b(fransa|paris|lyon)\w*/], ['IT', /\b(italya|milano|roma|torino)\w*/], ['ES', /\b(ispanya|barselona|madrid)\w*/], ['CA', /\b(kanada|toronto|vancouver|montreal)\w*/]];
const COUNT: Record<string, number> = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 }, count = (s: string) => COUNT[s] ?? (Number(s) || undefined);
const LIVES = /\b(yasiyor(um|uz)|tasindi(m|k)|oturuyor(um|uz)|yerlesti(m|k))\b/, ABOUT_ME = /\b(mezun\w*|okuyorum|okudum|bolum\w*|ogrenci\w*|calisiyorum|\w+(yim|yum|iyim|uyum|isiyim|eyim)|muhendisi olarak|olarak calis\w*|mezunuyum|bitirdim|lisans\w*|diplomam\w*)\b/;
/** `sure`: the record is about them by its kind (a job, a degree they entered), so no "I am" is needed. */
export function facts(text: string, year: number, sure = false): Self {
  const o: Self = {}, whole = text.replace(/(\d)[.](\d{3})\b/g, '$1$2').replace(/(\d)[.,](\d)/g, '$1nokta$2');
  for (const { t } of bits(whole)) {
    const kin = /^(\w+ )?(arkadasim|abim|ablam|kardesim|kuzenim|annem|babam|dayim|teyzem|amcam|halam|sevgilim|esim)\b(?!la|le)/.test(t) && !/\b(ben|benim)\b/.test(t);
    let m = /\b(\d{2}) yasin(dayim|a girdim|a bastim|i doldurdum)\b/.exec(t) ?? /\bben (\d{2}) yasinda\w*/.exec(t); if (m && +m[1] > 15 && +m[1] < 80) o.born = year - +m[1]; if ((m = /\b(19[5-9]\d|20[01]\d) dogumluyum\b/.exec(t))) o.born = +m[1];
    if (!kin && (sure || ABOUT_ME.test(t))) for (const [f, r] of FIELD) if (r.test(t)) { o.field = f; break; }
    if (!kin && LIVES.test(t)) { const land = ABROAD.find(([, r]) => r.test(t)), city = CITIES.find((c) => new RegExp(`\\b${c}`).test(t)); if (land) o.land = land[0]; else if (city) { o.land = 'TR'; o.city = city; } }
    if (/\b(mesai\w*|ofis(te|e|ten)|is yerin\w*|isten (cik|gel|don)\w*|mudurum\w*|patronum\w*|maasim\w*|ise (git|gec kal)\w*|olarak calisiyorum|isteydim|is cikisi)\b/.test(t) && !kin) o.works = true;
    if (/\b(vize\w*|final (sinav|haft|donem)\w*|finaller\w*|dersim\w*|derse|dersten|son siniftayim|son sinif ogrencisi\w*|kampus(te|e)|bitirme proje\w*|hocam\w*|ogrenciyim|universitede okuyorum)\b/.test(t) && !kin) o.studies = true;
    if (/\bissizim\b|\bis ariyorum\b|\bisten (ayrildim|ciktim|cikarildim)\b|\bistifa (ettim|verdim|bastim)\b/.test(t)) o.works = false;
    if (/\b(sevgilim|kiz arkadasim|erkek arkadasim|nisanlim)\w*/.test(t)) o.love = true; if (/\b(esim(le|in|e|i)?|karim(la|in)?|kocam(la|in)?|evliyim|evliyiz)\b/.test(t) || (/\b(sevgilim|kiz arkadasim|erkek arkadasim)\w*/.test(t) && /\b(birlikte|beraber|ayni evde) (yasiyoruz|oturuyoruz)\b/.test(t))) o.home = o.love = true;
    if (/\bayrildik\b/.test(t)) o.home = o.love = false; if ((m = /\b(iki|uc|\d) (cocugum|cocugumuz)\w*/.exec(t))) o.kids = count(m[1]); else if (/\b(oglum|kizim|cocugum|bebegim|cocugumuz|bebegimiz)\w*/.test(t)) o.kids = Math.max(1, o.kids ?? 0);
    if ((m = /\b(ortalamam|gpam|gpa|not ortalamam)\w* (\w+ ){0,3}?(\d)nokta(\d{1,2})\b/.exec(t)) && +m[3] < 5) o.gpa = Number(m[3] + '.' + m[4]);
    const sum = (r: RegExp) => { const x = r.exec(t); return x ? Number(x[2].replace('nokta', '.')) * (x[3] ? 1000 : 1) : undefined; }; const pay = sum(/\bmaasim\w* (?:\w+ ){0,3}?()(\d+(?:nokta\d+)?) ?(bin|k)?\b/), grant = sum(/\b(?:burs)\w* (?:\w+ ){0,3}?()(\d+(?:nokta\d+)?) ?(bin|k)?\b/) ?? sum(/\b(?:maasi|odeme)\w* (?:\w+ ){0,3}?()(\d+(?:nokta\d+)?) ?(bin|k)?\b/);
    if (pay && pay > 300) o.pay = pay; if (grant && grant > 300 && /\bburs\w*/.test(t)) o.grant = grant;
    if ((m = /\b(\d{1,2}|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (yere|okula|universiteye|programa|yerden|okul|program) (\w+ ){0,2}(basvur)\w*/.exec(t))) o.places = Math.min(20, count(m[1]) ?? 0) || undefined;
    if (/\b(yuksek lisans\w*|master\w*) (\w+ ){0,2}(bitirdim|mezunuyum|tamamladim|yaptim)\b/.test(t)) o.master = true;
    // Hours are the contest's only where the contest is in the sentence: most people say this about their job.
    const contest = /\b(yarisma|hackathon|hackaton|teknofest|kaggle|olimpiyat)\w*/.test(t); if (contest && (m = /\bhaftada (\d{1,2}) saat/.exec(t))) o.hours = +m[1]; if (!contest) continue; if ((m = /\b(\d{1,2}) hafta (sur|boyunca)\w*/.exec(t))) o.weeks = +m[1]; else if ((m = /\b(\d{1,2}) ay (sur|boyunca)\w*/.exec(t))) o.weeks = Math.round(+m[1] * 4.3);
  }
  return o;
}
/** "Yaşın", "Yaşın ve okuduğun alan". */
export const nameOf = (l: string[]) => { const s = l.join(either(' and ', ' ve ')); return s ? s[0].toLocaleUpperCase(locale()) + s.slice(1) : ''; };
