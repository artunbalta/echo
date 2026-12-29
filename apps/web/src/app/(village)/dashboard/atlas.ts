/**
 * Where things are (C150). "I am at Imperial" says England without saying it, and whoever is met there is in England too. What anybody
 * who listens knows is written down here once: cities by country, and the schools that do not carry their city in their name. The
 * reader on the person's own computer is asked about the rest. From that, and from who studies or works where now, comes who is where.
 */
import type { Understood } from './journal';
import { either } from './tongue';
import { worded } from './words';
export type Spot = { city?: string; land: string };
const HOME = 'Türkiye';
/** Country = cities. The first way a city is written is how it is shown; others stand after a slash. */
const CITIES = `Türkiye=İstanbul|Ankara|İzmir|Bursa|Antalya|Adana|Konya|Gaziantep/Antep|Kayseri|Eskişehir|Mersin|Samsun|Denizli|Trabzon|Diyarbakır|Erzurum|Malatya|Sakarya/Adapazarı|Kocaeli/İzmit|Manisa|Balıkesir|Çanakkale|Edirne|Hatay/Antakya|Muğla|Bodrum|Aydın|Van|Sivas|Zonguldak|Rize|Isparta|Bolu|Düzce|Tekirdağ|Kahramanmaraş/Maraş|Şanlıurfa/Urfa|Mardin|Elazığ|Afyon|Kütahya|Uşak|Tokat|Çorum|Amasya|Giresun|Artvin|Kars|Nevşehir|Niğde|Aksaray|Yalova|Kırklareli|Kastamonu|Sinop|Bartın|Karabük|Burdur|Osmaniye|Batman|Siirt|Bingöl|Erzincan|Tunceli
İngiltere=Londra/London|Oxford|Cambridge|Manchester|Birmingham|Bristol|Leeds|Liverpool|Sheffield|Nottingham|Southampton|Newcastle|Durham|York|Bath|Exeter|Leicester|Brighton|Coventry|Reading|Norwich|Lancaster|Loughborough|Guildford|Portsmouth|Plymouth|Canterbury
İskoçya=Edinburgh/Edinburg|Glasgow|Aberdeen|Dundee|St Andrews
Galler=Cardiff|Swansea
Kuzey İrlanda=Belfast
İrlanda=Dublin|Cork|Galway|Limerick
Almanya=Berlin|Münih/Munich/München|Hamburg|Köln/Cologne|Frankfurt|Stuttgart|Düsseldorf|Dortmund|Essen|Leipzig|Dresden|Hannover|Nürnberg|Bremen|Bonn|Aachen|Heidelberg|Mannheim|Karlsruhe|Freiburg|Darmstadt|Münster|Göttingen|Tübingen|Augsburg|Ulm|Kassel|Braunschweig|Wolfsburg|Duisburg
Hollanda=Amsterdam|Rotterdam|Lahey/Den Haag|Utrecht|Eindhoven|Delft|Leiden|Groningen|Maastricht|Tilburg|Nijmegen|Enschede|Wageningen|Breda
Belçika=Brüksel|Anvers|Gent|Leuven|Liège|Brugge
Fransa=Paris|Lyon|Marsilya/Marseille|Toulouse|Nice|Bordeaux|Lille|Strazburg/Strasbourg|Nantes|Grenoble|Montpellier|Rennes
İsviçre=Zürih/Zürich|Cenevre/Geneva|Basel|Bern|Lozan/Lausanne|Lugano|St Gallen
Avusturya=Viyana/Wien|Graz|Salzburg|Linz|Innsbruck
İtalya=Roma/Rome|Milano|Torino|Bologna|Floransa|Napoli|Venedik|Padova|Pisa|Verona|Trento|Pavia|Siena|Perugia
İspanya=Madrid|Barselona/Barcelona|Valencia|Sevilla|Bilbao|Granada|Malaga|Salamanca
Portekiz=Lizbon|Porto|Coimbra|Braga
İsveç=Stockholm|Göteborg|Malmö|Lund|Uppsala|Linköping|Umeå
Norveç=Oslo|Bergen|Trondheim|Stavanger
Danimarka=Kopenhag|Aarhus|Odense|Aalborg
Finlandiya=Helsinki|Espoo|Tampere|Turku|Oulu
İzlanda=Reykjavik
Polonya=Varşova|Krakow/Krakov|Wroclaw|Gdansk|Poznan|Lodz
Çekya=Prag|Brno
Macaristan=Budapeşte|Szeged|Debrecen|Pecs
Romanya=Bükreş|Cluj
Bulgaristan=Sofya|Filibe|Varna
Yunanistan=Atina|Selanik
Rusya=Moskova|St Petersburg|Kazan
Ukrayna=Kiev|Lviv|Odessa
Azerbaycan=Bakü
Gürcistan=Tiflis|Batum
Estonya=Tallinn|Tartu
Letonya=Riga
Litvanya=Vilnius|Kaunas
Amerika=New York|Boston|Cambridge Massachusetts|Los Angeles|San Francisco|San Diego|San Jose|Seattle|Chicago|Houston|Austin|Dallas|Miami|Atlanta|Washington|Philadelphia|Pittsburgh|Denver|Phoenix|Detroit|Minneapolis|Baltimore|New Haven|Princeton|Palo Alto|Berkeley|Ithaca|Ann Arbor|Raleigh|Nashville|Orlando|Las Vegas|Portland
Kanada=Toronto|Montreal|Vancouver|Ottawa|Calgary|Edmonton|Waterloo|Quebec|Halifax|Winnipeg
Meksika=Meksiko
Brezilya=Sao Paulo|Rio de Janeiro
Arjantin=Buenos Aires
Avustralya=Sidney/Sydney|Melbourne|Brisbane|Perth|Adelaide|Canberra
Yeni Zelanda=Auckland|Wellington
Japonya=Tokyo|Osaka|Kyoto|Nagoya
Güney Kore=Seul|Busan
Çin=Pekin|Şanghay|Shenzhen|Guangzhou
Hong Kong=Hong Kong
Singapur=Singapur/Singapore
Tayland=Bangkok
Malezya=Kuala Lumpur
Endonezya=Jakarta
Hindistan=Delhi|Mumbai|Bangalore
Birleşik Arap Emirlikleri=Dubai|Abu Dabi
Katar=Doha
Suudi Arabistan=Riyad|Cidde
İsrail=Tel Aviv|Kudüs|Hayfa
Mısır=Kahire|İskenderiye
Kıbrıs=Lefkoşa|Girne|Gazimağusa/Mağusa
Güney Afrika=Cape Town|Johannesburg`;
/** Schools and labs whose name does not say where they are: city = names. */
const HOUSES = `Londra=imperial|ucl|university college london|kings college|lse|london school of economics|queen mary|brunel|goldsmiths|central saint martins|royal college of art|soas|birkbeck
Coventry=warwick|Colchester, İngiltere=essex|Brighton=sussex|Guildford=surrey|Canterbury=kent universite|Loughborough=loughborough|Birmingham=aston|Cambridge=anglia ruskin
Edinburgh=heriot watt|Glasgow=strathclyde|Dublin=trinity college|Belfast=queens universit
Cambridge Massachusetts=mit|massachusetts institute|harvard|New York=columbia|nyu|new york universit|cornell tech|parsons|juilliard|fordham|Boston=northeastern|tufts|berklee|Palo Alto=stanford|Los Angeles=ucla|usc|southern california|caltech|Berkeley=berkeley|San Diego=ucsd|New Haven=yale|Princeton=princeton|Philadelphia=upenn|pennsylvania|drexel|wharton|Pittsburgh=carnegie mellon|cmu|Ithaca=cornell|Chicago=northwestern|Atlanta=georgia tech|emory|Baltimore=johns hopkins|Ann Arbor=michigan|Durham, Amerika=duke|Houston=rice universit|Seattle=university of washington|Washington=georgetown|Providence, Amerika=brown universit|Lafayette, Amerika=purdue
Vancouver=ubc|british columbia|simon fraser|Montreal=mcgill|concordia|Toronto=york universitesi toronto|ryerson
Delft=tu delft|Eindhoven=tu eindhoven|Rotterdam=erasmus universit|Enschede=twente|Amsterdam=vrije universiteit|Brüksel=vub|ulb|Leuven=ku leuven
Zürih=eth|Lozan=epfl|Münih=tum|ludwig maximilian|lmu|Aachen=rwth|Berlin=humboldt|charite|Karlsruhe=kit karlsruhe|Bremen=jacobs universit
Paris=sorbonne|sciences po|hec paris|ecole polytechnique|insead|Milano=politecnico di milano|bocconi|Torino=politecnico di torino|Roma=sapienza|Barselona=pompeu fabra|Madrid=complutense|ie university
Stockholm=kth|karolinska|Göteborg=chalmers|Espoo=aalto|Trondheim=ntnu|Kopenhag=dtu|Budapeşte=ceu|bme|semmelweis|Prag=karlova|charles universit
Sidney=unsw|new south wales|Melbourne=monash|rmit|Canberra=anu|Singapur=nus|nanyang|Hong Kong=hku|hkust|cuhk|Seul=kaist|yonsei|Pekin=tsinghua|peking|Tokyo=waseda|keio
İstanbul=boğaziçi|itü|istanbul teknik|yıldız teknik|marmara|mimar sinan|koç üniversite|sabancı|bahçeşehir|özyeğin|kadir has|galatasaray|medipol|acıbadem|yeditepe|maltepe|kültür üniversite|beykent|haliç|ışık üniversite|robert kolej|kabataş|notre dame de sion|saint benoit|saint joseph|üsküdar amerikan|cerrahpaşa|çapa
Ankara=bilkent|odtü|orta doğu teknik|hacettepe|gazi üniversite|tobb|başkent üniversite|çankaya|atılım|ted üniversite|yıldırım beyazıt|İzmir=ege üniversite|dokuz eylül|yaşar üniversite|katip çelebi|ekonomi üniversite|bornova anadolu|Bursa=uludağ|Antalya=akdeniz üniversite|Eskişehir=anadolu üniversite|osmangazi|Adana=çukurova|Konya=selçuk üniversite|necmettin erbakan|Trabzon=karadeniz teknik|ktü|Kayseri=erciyes|Erzurum=atatürk üniversite|Samsun=ondokuz mayıs|on dokuz mayıs|Isparta=süleyman demirel|Denizli=pamukkale|Edirne=trakya|Çanakkale=onsekiz mart|Malatya=inönü üniversite|Elazığ=fırat|Diyarbakır=dicle|Manisa=celal bayar|Bolu=izzet baysal|Sivas=cumhuriyet üniversite|Hatay=mustafa kemal üniversite|Kocaeli=gebze teknik`;
export const plainly = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i').replaceAll('ł', 'l').replace(/['’`]s\b/g, 's').replace(/['’`].*$/, '').replace(/[^\p{L}\d]+/gu, ' ').trim();
/** Every city known here, as it is shown, with its country. */
export const KNOWN = () => [...new Map([...TOWNS.values()].map((t) => [t.city + '/' + t.land, t])).values()] as Required<Spot>[];
const LANDS = new Map<string, string>(), TOWNS = new Map<string, Spot>(), SEATS: [string, Spot][] = [];
for (const l of CITIES.split('\n')) { const [land, list] = l.split('='); LANDS.set(plainly(land), land); for (const c of list.split('|')) { const [city, ...also] = c.split('/'); for (const n of [city, ...also]) TOWNS.set(plainly(n), { city: city === 'Cambridge Massachusetts' ? 'Boston' : city, land }); } }
for (const [as, land] of [['abd', 'Amerika'], ['amerika birlesik devletleri', 'Amerika'], ['usa', 'Amerika'], ['birlesik krallik', 'İngiltere'], ['cek cumhuriyeti', 'Çekya'], ['kore', 'Güney Kore'], ['bae', 'Birleşik Arap Emirlikleri'], ['felemenk', 'Hollanda'], ['kktc', 'Kıbrıs'], ['turkey', HOME]]) LANDS.set(as, land);
for (const l of HOUSES.split('\n')) { let at: Spot | undefined; for (const c of l.split('|')) { const [seat, name = seat] = c.includes('=') ? c.split('=') : [undefined, c]; if (seat) { const [city, land] = seat.split(', '); at = land ? { city, land } : TOWNS.get(plainly(city)); } if (at && name) SEATS.push([plainly(name), at]); } }
SEATS.sort((a, b) => b[0].length - a[0].length);
const holds = (k: string, n: string) => (' ' + k).includes(' ' + n) && (n.length > 4 || (' ' + k + ' ').includes(' ' + n + ' '));
/** A city or a country by its name, however it is written. */
export function spot(name: string): Spot | undefined { const k = plainly(name); return LANDS.has(k) ? { land: LANDS.get(k)! } : TOWNS.get(k) ?? (k.includes(' ') ? undefined : [...TOWNS].find(([n]) => n.length > 4 && k.startsWith(n) && /^(li|lu)?$/.test(k.slice(n.length)))?.[1]); }
/** Where a school or a firm is, as anybody knows, or nothing. */
export function seat(name: string): Spot | undefined {
  const k = plainly(name), own = SEATS.find(([n]) => holds(k, n)); if (own) return own[1];
  const town = [...TOWNS].filter(([n]) => (' ' + k + ' ').includes(' ' + n + ' ')).sort((a, b) => b[0].length - a[0].length)[0]; if (town && /(univers|teknik|teknoloji|lise|kolej|college|school|institut|enstitu|akademi|politec|hastane|hochschule|^tu |^uni )/.test(k)) return town[1];
  const land = [...LANDS].find(([n]) => (' ' + k + ' ').includes(' ' + n + ' ')); return land && /(univers|lise|kolej|college|school)/.test(k) ? { land: land[1] } : undefined;
}
/** "İngiltere’de", "Paris’te". */
export const inside = (place: string) => { if (/angeles$/i.test(place)) return place + '’ta'; const k = place.toLocaleLowerCase('tr-TR'), v = [...k].reverse().find((c) => 'aıoueiöüå'.includes(c)) ?? 'e'; return `${place}’${/[fstkçşhp]$/.test(k) ? 't' : 'd'}${'aıouå'.includes(v) ? 'a' : 'e'}`; };

const spelt = (s: string) => ' ' + plainly(s.replace(/['’]/g, ' ')) + ' ', PAST = /( okudu| eski| ayril| birak| mezun| calisti| bitir| gitti| dondu| staj yapti| idi | liseden| lisesi)/, STAY = /( yasiyor| yasadigi| oturuyor| tasindi| yerlesti| kaliyor| orada )/, HERE = /( okuyor| ogrenci| calisiyor| yapiyor| doktora| asistan| okulu | isi | hoca| yuksek lisans| burada)/;
/** `place` is empty where nobody can know it; `from` is the school, the work or the club they are known from. */
export type Home = { who: string; place: string; /** Their town, where only its country is on this list (C186). */ town?: string; why: string; from?: string; how?: string };
/** What was only to be thought of, added to what was said: which school is where, and who is where now. `homes` is what the reader made of the whole text; without one, whoever studies or works somewhere is there, and so is whoever is known from where the teller is now. */
export function dwell(u: Understood, homes?: Home[], seats: Record<string, Spot> = {}): Understood {
  const moved = (n: string, to: string) => { const h = homes?.find((x) => x.who === n), a = h && spot(h.place), b = spot(to); return !!a && !!b && a.land !== b.land; };
  // Known from a school that the sentence itself does not name was only the last school spoken of; read as a whole, the text says another.
  const kind = new Map(u.things.map((t) => [t.name, t.sort])), named = (x: string, q: string) => !!u.things.find((y) => y.name === x)?.as.some((n) => spelt(q).includes(' ' + plainly(n))), guessed = (who: string, x: string, t: Understood['ties'][number]) => {
    const h = homes?.find((y) => y.who === who), f = h?.from; if (!f || f === x || kind.get(who) !== 'kisi' || kind.get(x) !== 'okul' || kind.get(f) !== 'okul' || named(x, t.quote)) return false; if (/(oradan tanıdık|tanıyorsun|tanıştı)/.test(t.how)) return true;
    // "They study there too": where the reading has them living at the one and not at the other, "there" is the one.
    const now = spot(h.place), near = (n: string) => { const s = seats[n] ?? seat(n); return !!now && !!s && s.land === now.land && (!s.city || !now.city || s.city === now.city); }; return /(oku|öğrenci|mezun)/.test(t.how) && /lise/i.test(x) === /lise/i.test(f) && near(f) && !near(x);
  };
  const things = [...u.things], ties = u.ties.filter((t) => !(t.thought && (moved(t.a, t.b) || moved(t.b, t.a))) && !guessed(t.a, t.b, t) && !guessed(t.b, t.a, t)), sort = new Map(things.map((t) => [t.name, t.sort])), at = (n: string) => seats[n] ?? seat(n), of = (n: string) => ties.flatMap((t) => (t.a === n ? [{ to: t.b, how: t.how, quote: t.quote }] : t.b === n ? [{ to: t.a, how: t.how, quote: t.quote }] : [])), places = () => things.filter((t) => t.sort === 'yer');
  const show = (s: Spot) => (s.land === HOME || !s.land ? s.city ?? s.land : s.land), same = (a?: Spot, b?: Spot) => !!a && !!b && a.land === b.land && (!a.city || !b.city || a.city === b.city);
  /** The place as it already stands on the map: the city, or else the country; or it is put there. */
  const stand = (s: Spot, make: boolean) => { const all = places().map((t) => ({ t, s: spot(t.name) })), hit = all.find((x) => x.s?.city && x.s.city === s.city && x.s.land === s.land) ?? all.find((x) => x.s && !x.s.city && x.s.land === s.land); if (hit || !make) return hit?.t.name; const name = show(s); things.push({ name, sort: 'yer', as: [name], who: '' }); return name; };
  const tie = (a: string, b: string, how: string, why: string) => { if (a !== b && !ties.some((t) => (t.a === a && t.b === b) || (t.a === b && t.b === a))) ties.push({ a, b, how, quote: why, thought: true }); };
  const now = (n: string): { s: Spot; why: string } | undefined => { const t = of(n), said = t.filter((x) => sort.get(x.to) === 'yer' && STAY.test(spelt(x.how))).map((x) => ({ s: spot(x.to), why: x.quote })).reverse().find((x) => x.s); if (said) return { s: said.s!, why: said.why }; const here = t.filter((x) => (sort.get(x.to) === 'okul' || sort.get(x.to) === 'is') && at(x.to) && HERE.test(spelt(x.how)) && !PAST.test(spelt(x.how + ' ' + (sort.get(x.to) === 'okul' && /lise/i.test(x.to) ? 'lisesi' : '')))), last = here[here.length - 1]; return last && { s: at(last.to)!, why: `${last.to} ${inside(show(at(last.to)!))}.` }; };
  const mine = homes?.find((h) => h.who === 'ben'), self = (mine && spot(mine.place) && { s: spot(mine.place)!, why: mine.why }) || now('ben'), folk = things.filter((t) => t.sort === 'kisi');
  const live = (who: string, s: Spot, why: string, name = '') => {
    // Their town may be one this list does not know; where it stands on the map they are there, and its country is not put there in its place (C186).
    const town = plainly(name), there = town ? places().find((t) => !spot(t.name) && [t.name, ...t.as].some((x) => plainly(x) === town)) : undefined; if (there) { if (!of(who).some((x) => x.to === there.name)) tie(who, there.name, who === 'ben' ? 'yaşıyorsun' : 'orada', why); return; }
    const had = of(who).filter((x) => sort.get(x.to) === 'yer' && STAY.test(spelt(x.how)) && spot(x.to)); if (had.length && !had.some((x) => same(spot(x.to), s))) return; if (had.some((x) => same(spot(x.to), s))) return; tie(who, stand(s, true)!, who === 'ben' ? 'yaşıyorsun' : 'orada', why); };
  // Known from their story and not from this page: nothing new to tie.
  if (self?.why) live('ben', self.s, self.why, mine?.town);
  for (const h of homes ?? []) if (h.from && h.who !== 'ben' && sort.get(h.who) === 'kisi' && sort.has(h.from)) tie(h.who, h.from, 'oradan tanıyorsun', h.how ?? '');
  for (const t of folk) {
    const said = homes?.find((h) => h.who === t.name); if (homes) { const s = said && spot(said.place); if (s) live(t.name, s, said!.why, said!.town); continue; }
    const own = now(t.name); if (own) { live(t.name, own.s, own.why); continue; }
    const via = self && of(t.name).find((x) => (sort.get(x.to) === 'okul' || sort.get(x.to) === 'is') && same(at(x.to), self.s) && !PAST.test(spelt(x.how)) && of('ben').some((m) => m.to === x.to && !PAST.test(spelt(m.how)))); if (via) live(t.name, self!.s, either(`You know ${t.name} through ${via.to}, and that is in ${worded(show(self!.s))}.`, `Onu ${via.to} üzerinden tanıyorsun, orası ${inside(show(self!.s))}.`));
  }
  for (const t of things.filter((t) => t.sort === 'okul' || t.sort === 'is')) { const s = at(t.name), p = s && stand(s, false); if (p) tie(t.name, p, inside(p), `${t.name} ${inside(p)}.`); }
  // A city stands in its country where both are there.
  for (const c of places()) { const s = spot(c.name), land = s?.city && places().find((x) => x !== c && spot(x.name)?.land === s.land && !spot(x.name)?.city); if (land) tie(c.name, land.name, inside(land.name), `${c.name} ${inside(land.name)}.`); }
  return { ...u, things, ties };
}
