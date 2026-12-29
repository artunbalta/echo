/**
 * What the clock, the light and the ground are like in a city on a day (C159). The clock is the city's own, by its time zone. When the sun comes up is
 * worked out from where the city lies and is right to a few minutes. The weather is not known, of days to come nor of those gone by: it is made up from
 * what a place like that is usually like, it is the same for every way of living the same day, and wherever it is shown it is said to be made up.
 * Snow is not what December looks like: it lies where it was cold enough for it. Pure: the same city and the same moment are always the same answer.
 */
import { KNOWN, plainly, spot } from './atlas';
import { either } from './tongue';

export type Kind = 'okyanus' | 'marmara' | 'akdeniz' | 'karasal' | 'soguk' | 'kurak' | 'muson' | 'tropik' | 'ilik';
/** What it is like month by month, from the coldest half of the year on: January in the north, July in the south. How warm it is by day and night together, and how many days in ten are wet. Rounded from what is commonly known of such places; nobody's measurements. */
export const KINDS: Record<Kind, { name: string; warm: number[]; wet: number[] }> = {
  okyanus: { name: either('ocean coast', 'okyanus kıyısı'), warm: [5, 5, 8, 10, 14, 17, 19, 19, 16, 12, 8, 6], wet: [5, 4.5, 4.2, 4, 3.8, 3.6, 3.5, 3.6, 3.8, 4.6, 5, 5.2] },
  marmara: { name: either('mild coast', 'ılıman kıyı'), warm: [6, 6, 8, 12, 17, 22, 25, 25, 21, 16, 12, 8], wet: [4.8, 4.5, 4, 3.3, 2.5, 1.8, 1.2, 1.3, 2, 3.2, 4, 5] },
  akdeniz: { name: either('Mediterranean coast', 'Akdeniz kıyısı'), warm: [10, 10, 12, 16, 21, 25, 28, 28, 24, 19, 14, 11], wet: [4, 3.6, 3, 2.4, 1.6, 0.7, 0.3, 0.3, 0.9, 2, 3.2, 4.2] },
  karasal: { name: either('inland', 'iç bölge'), warm: [0, 1, 6, 11, 16, 20, 24, 24, 19, 13, 7, 2], wet: [4, 3.8, 3.8, 4, 4, 3, 1.8, 1.6, 1.8, 2.6, 3.4, 4.2] },
  soguk: { name: either('cold region', 'soğuk bölge'), warm: [-8, -7, -2, 5, 11, 15, 19, 18, 13, 7, 0, -5], wet: [4.2, 4, 3.8, 3.6, 4, 4, 3.6, 3.4, 3.4, 4, 4.6, 4.6] },
  kurak: { name: either('dry region', 'kurak bölge'), warm: [15, 17, 20, 25, 30, 33, 35, 35, 32, 28, 22, 17], wet: [0.8, 0.8, 0.7, 0.4, 0.2, 0, 0, 0, 0, 0.2, 0.4, 0.7] },
  muson: { name: either('monsoon coast', 'muson kıyısı'), warm: [15, 16, 19, 23, 26, 28, 29, 29, 28, 25, 21, 17], wet: [1.8, 3, 3.5, 3.8, 4.7, 6, 5.7, 5.5, 4.7, 2.4, 2, 1.5] },
  tropik: { name: either('tropical coast', 'tropik kıyı'), warm: [27, 27, 28, 28, 28, 28, 28, 28, 28, 28, 27, 27], wet: [4.8, 3.6, 4.6, 5, 5, 4.4, 4.5, 4.6, 4.6, 5, 6, 6] },
  ilik: { name: either('warm coast', 'ılık kıyı'), warm: [13, 14, 16, 18, 20, 22, 24, 24, 22, 20, 17, 14], wet: [3, 3, 3, 3.2, 3.4, 3.6, 3.6, 3.7, 3.8, 3.5, 3.3, 3] },
};
export type Town = { /** Told apart from every other city by this. */ id: string; city: string; land: string; lat: number; lon: number; zone: string; kind: Kind; /** Only the country was said: its largest city stands for it. */ guess?: true };

/** Country = clock ; kind ; cities as north, east [, kind] [, clock]. The first of them stands for the country. */
const MAP = `Türkiye=Europe/Istanbul;karasal;İstanbul 41 29 marmara|Ankara 39.9 32.9|İzmir 38.4 27.1 akdeniz|Bursa 40.2 29.1 marmara|Antalya 36.9 30.7 akdeniz|Adana 37 35.3 akdeniz|Konya 37.9 32.5|Gaziantep 37.1 37.4|Kayseri 38.7 35.5|Eskişehir 39.8 30.5|Mersin 36.8 34.6 akdeniz|Samsun 41.3 36.3 marmara|Denizli 37.8 29.1 akdeniz|Trabzon 41 39.7 marmara|Diyarbakır 37.9 40.2|Erzurum 39.9 41.3 soguk|Malatya 38.4 38.3|Sakarya 40.8 30.4 marmara|Kocaeli 40.8 29.9 marmara|Manisa 38.6 27.4 akdeniz|Balıkesir 39.6 27.9 marmara|Çanakkale 40.2 26.4 marmara|Edirne 41.7 26.6|Hatay 36.2 36.2 akdeniz|Muğla 37.2 28.4 akdeniz|Bodrum 37 27.4 akdeniz|Aydın 37.8 27.8 akdeniz|Van 38.5 43.4 soguk|Sivas 39.7 37|Zonguldak 41.5 31.8 marmara|Rize 41 40.5 marmara|Isparta 37.8 30.6|Bolu 40.7 31.6|Düzce 40.8 31.2 marmara|Tekirdağ 41 27.5 marmara|Kahramanmaraş 37.6 36.9 akdeniz|Şanlıurfa 37.2 38.8|Mardin 37.3 40.7|Elazığ 38.7 39.2|Afyon 38.8 30.5|Kütahya 39.4 30|Uşak 38.7 29.4|Tokat 40.3 36.6|Çorum 40.5 35|Amasya 40.7 35.8|Giresun 40.9 38.4 marmara|Artvin 41.2 41.8|Kars 40.6 43.1 soguk|Nevşehir 38.6 34.7|Niğde 38 34.7|Aksaray 38.4 34|Yalova 40.7 29.3 marmara|Kırklareli 41.7 27.2|Kastamonu 41.4 33.8|Sinop 42 35.2 marmara|Bartın 41.6 32.3 marmara|Karabük 41.2 32.6|Burdur 37.7 30.3|Osmaniye 37.1 36.2 akdeniz|Batman 37.9 41.1|Siirt 37.9 41.9|Bingöl 38.9 40.5|Erzincan 39.7 39.5|Tunceli 39.1 39.5
İngiltere=Europe/London;okyanus;Londra 51.5 -0.1|Oxford 51.8 -1.3|Cambridge 52.2 0.1|Manchester 53.5 -2.2|Birmingham 52.5 -1.9|Bristol 51.5 -2.6|Leeds 53.8 -1.5|Liverpool 53.4 -3|Sheffield 53.4 -1.5|Nottingham 53 -1.2|Southampton 50.9 -1.4|Newcastle 55 -1.6|Durham 54.8 -1.6|York 54 -1.1|Bath 51.4 -2.4|Exeter 50.7 -3.5|Leicester 52.6 -1.1|Brighton 50.8 -0.1|Coventry 52.4 -1.5|Reading 51.5 -1|Norwich 52.6 1.3|Lancaster 54 -2.8|Loughborough 52.8 -1.2|Guildford 51.2 -0.6|Portsmouth 50.8 -1.1|Plymouth 50.4 -4.1|Canterbury 51.3 1.1
İskoçya=Europe/London;okyanus;Edinburgh 56 -3.2|Glasgow 55.9 -4.3|Aberdeen 57.1 -2.1|Dundee 56.5 -3|St Andrews 56.3 -2.8
Galler=Europe/London;okyanus;Cardiff 51.5 -3.2|Swansea 51.6 -3.9
Kuzey İrlanda=Europe/London;okyanus;Belfast 54.6 -5.9
İrlanda=Europe/Dublin;okyanus;Dublin 53.3 -6.3|Cork 51.9 -8.5|Galway 53.3 -9.1|Limerick 52.7 -8.6
Almanya=Europe/Berlin;karasal;Berlin 52.5 13.4|Münih 48.1 11.6|Hamburg 53.6 10 okyanus|Köln 50.9 7 okyanus|Frankfurt 50.1 8.7|Stuttgart 48.8 9.2|Düsseldorf 51.2 6.8 okyanus|Dortmund 51.5 7.5 okyanus|Essen 51.5 7 okyanus|Leipzig 51.3 12.4|Dresden 51.1 13.7|Hannover 52.4 9.7|Nürnberg 49.5 11.1|Bremen 53.1 8.8 okyanus|Bonn 50.7 7.1 okyanus|Aachen 50.8 6.1 okyanus|Heidelberg 49.4 8.7|Mannheim 49.5 8.5|Karlsruhe 49 8.4|Freiburg 48 7.8|Darmstadt 49.9 8.7|Münster 52 7.6 okyanus|Göttingen 51.5 9.9|Tübingen 48.5 9.1|Augsburg 48.4 10.9|Ulm 48.4 10|Kassel 51.3 9.5|Braunschweig 52.3 10.5|Wolfsburg 52.4 10.8|Duisburg 51.4 6.8 okyanus
Hollanda=Europe/Amsterdam;okyanus;Amsterdam 52.4 4.9|Rotterdam 51.9 4.5|Lahey 52.1 4.3|Utrecht 52.1 5.1|Eindhoven 51.4 5.5|Delft 52 4.4|Leiden 52.2 4.5|Groningen 53.2 6.6|Maastricht 50.9 5.7|Tilburg 51.6 5.1|Nijmegen 51.8 5.9|Enschede 52.2 6.9|Wageningen 52 5.7|Breda 51.6 4.8
Belçika=Europe/Brussels;okyanus;Brüksel 50.9 4.4|Anvers 51.2 4.4|Gent 51.1 3.7|Leuven 50.9 4.7|Liège 50.6 5.6|Brugge 51.2 3.2
Fransa=Europe/Paris;okyanus;Paris 48.9 2.4|Lyon 45.8 4.8 marmara|Marsilya 43.3 5.4 akdeniz|Toulouse 43.6 1.4 marmara|Nice 43.7 7.3 akdeniz|Bordeaux 44.8 -0.6|Lille 50.6 3.1|Strazburg 48.6 7.8 karasal|Nantes 47.2 -1.6|Grenoble 45.2 5.7 karasal|Montpellier 43.6 3.9 akdeniz|Rennes 48.1 -1.7
İsviçre=Europe/Zurich;karasal;Zürih 47.4 8.5|Cenevre 46.2 6.1|Basel 47.6 7.6|Bern 46.9 7.4|Lozan 46.5 6.6|Lugano 46 9 marmara|St Gallen 47.4 9.4
Avusturya=Europe/Vienna;karasal;Viyana 48.2 16.4|Graz 47.1 15.4|Salzburg 47.8 13|Linz 48.3 14.3|Innsbruck 47.3 11.4
İtalya=Europe/Rome;akdeniz;Roma 41.9 12.5|Milano 45.5 9.2 marmara|Torino 45.1 7.7 marmara|Bologna 44.5 11.3 marmara|Floransa 43.8 11.3 marmara|Napoli 40.9 14.3|Venedik 45.4 12.3 marmara|Padova 45.4 11.9 marmara|Pisa 43.7 10.4|Verona 45.4 11 marmara|Trento 46.1 11.1 karasal|Pavia 45.2 9.2 marmara|Siena 43.3 11.3 marmara|Perugia 43.1 12.4 marmara
İspanya=Europe/Madrid;akdeniz;Madrid 40.4 -3.7 marmara|Barselona 41.4 2.2|Valencia 39.5 -0.4|Sevilla 37.4 -6|Bilbao 43.3 -2.9 okyanus|Granada 37.2 -3.6|Malaga 36.7 -4.4|Salamanca 41 -5.7 marmara
Portekiz=Europe/Lisbon;akdeniz;Lizbon 38.7 -9.1|Porto 41.2 -8.6|Coimbra 40.2 -8.4|Braga 41.5 -8.4
İsveç=Europe/Stockholm;soguk;Stockholm 59.3 18.1 karasal|Göteborg 57.7 12 karasal|Malmö 55.6 13 okyanus|Lund 55.7 13.2 okyanus|Uppsala 59.9 17.6|Linköping 58.4 15.6 karasal|Umeå 63.8 20.3
Norveç=Europe/Oslo;soguk;Oslo 59.9 10.8|Bergen 60.4 5.3 okyanus|Trondheim 63.4 10.4 karasal|Stavanger 59 5.7 okyanus
Danimarka=Europe/Copenhagen;okyanus;Kopenhag 55.7 12.6|Aarhus 56.2 10.2|Odense 55.4 10.4|Aalborg 57 9.9
Finlandiya=Europe/Helsinki;soguk;Helsinki 60.2 24.9|Espoo 60.2 24.7|Tampere 61.5 23.8|Turku 60.5 22.3|Oulu 65 25.5
İzlanda=Atlantic/Reykjavik;karasal;Reykjavik 64.1 -21.9
Polonya=Europe/Warsaw;karasal;Varşova 52.2 21|Krakow 50.1 19.9|Wroclaw 51.1 17|Gdansk 54.4 18.6|Poznan 52.4 16.9|Lodz 51.8 19.5
Çekya=Europe/Prague;karasal;Prag 50.1 14.4|Brno 49.2 16.6
Macaristan=Europe/Budapest;karasal;Budapeşte 47.5 19|Szeged 46.3 20.1|Debrecen 47.5 21.6|Pecs 46.1 18.2
Romanya=Europe/Bucharest;karasal;Bükreş 44.4 26.1|Cluj 46.8 23.6
Bulgaristan=Europe/Sofia;karasal;Sofya 42.7 23.3|Filibe 42.1 24.7|Varna 43.2 27.9 marmara
Yunanistan=Europe/Athens;akdeniz;Atina 38 23.7|Selanik 40.6 22.9 marmara
Rusya=Europe/Moscow;soguk;Moskova 55.8 37.6|St Petersburg 59.9 30.3|Kazan 55.8 49.1
Ukrayna=Europe/Kyiv;karasal;Kiev 50.5 30.5|Lviv 49.8 24|Odessa 46.5 30.7
Azerbaycan=Asia/Baku;marmara;Bakü 40.4 49.9
Gürcistan=Asia/Tbilisi;marmara;Tiflis 41.7 44.8|Batum 41.6 41.6
Estonya=Europe/Tallinn;soguk;Tallinn 59.4 24.8|Tartu 58.4 26.7
Letonya=Europe/Riga;soguk;Riga 56.9 24.1
Litvanya=Europe/Vilnius;soguk;Vilnius 54.7 25.3|Kaunas 54.9 23.9
Amerika=America/New_York;karasal;New York 40.7 -74|Boston 42.4 -71.1|Los Angeles 34.1 -118.2 akdeniz America/Los_Angeles|San Francisco 37.8 -122.4 ilik America/Los_Angeles|San Diego 32.7 -117.2 akdeniz America/Los_Angeles|San Jose 37.3 -121.9 akdeniz America/Los_Angeles|Seattle 47.6 -122.3 okyanus America/Los_Angeles|Chicago 41.9 -87.6 karasal America/Chicago|Houston 29.8 -95.4 muson America/Chicago|Austin 30.3 -97.7 ilik America/Chicago|Dallas 32.8 -96.8 marmara America/Chicago|Miami 25.8 -80.2 tropik|Atlanta 33.7 -84.4 marmara|Washington 38.9 -77|Philadelphia 40 -75.2|Pittsburgh 40.4 -80|Denver 39.7 -105 karasal America/Denver|Phoenix 33.4 -112.1 kurak America/Phoenix|Detroit 42.3 -83|Minneapolis 45 -93.3 soguk America/Chicago|Baltimore 39.3 -76.6|New Haven 41.3 -72.9|Princeton 40.3 -74.7|Palo Alto 37.4 -122.1 ilik America/Los_Angeles|Berkeley 37.9 -122.3 ilik America/Los_Angeles|Ithaca 42.4 -76.5|Ann Arbor 42.3 -83.7|Raleigh 35.8 -78.6 marmara|Nashville 36.2 -86.8 marmara America/Chicago|Orlando 28.5 -81.4 muson|Las Vegas 36.2 -115.1 kurak America/Los_Angeles|Portland 45.5 -122.7 okyanus America/Los_Angeles
Kanada=America/Toronto;soguk;Toronto 43.7 -79.4 karasal|Montreal 45.5 -73.6|Vancouver 49.3 -123.1 okyanus America/Vancouver|Ottawa 45.4 -75.7|Calgary 51 -114.1 soguk America/Edmonton|Edmonton 53.5 -113.5 soguk America/Edmonton|Waterloo 43.5 -80.5|Quebec 46.8 -71.2|Halifax 44.6 -63.6 karasal America/Halifax|Winnipeg 49.9 -97.1 soguk America/Winnipeg
Meksika=America/Mexico_City;ilik;Meksiko 19.4 -99.1
Brezilya=America/Sao_Paulo;ilik;Sao Paulo -23.6 -46.6|Rio de Janeiro -22.9 -43.2 tropik
Arjantin=America/Argentina/Buenos_Aires;ilik;Buenos Aires -34.6 -58.4
Avustralya=Australia/Sydney;ilik;Sidney -33.9 151.2|Melbourne -37.8 145 ilik Australia/Melbourne|Brisbane -27.5 153 ilik Australia/Brisbane|Perth -32 115.9 akdeniz Australia/Perth|Adelaide -34.9 138.6 akdeniz Australia/Adelaide|Canberra -35.3 149.1 marmara
Yeni Zelanda=Pacific/Auckland;ilik;Auckland -36.8 174.8|Wellington -41.3 174.8 okyanus
Japonya=Asia/Tokyo;marmara;Tokyo 35.7 139.7|Osaka 34.7 135.5|Kyoto 35 135.8|Nagoya 35.2 136.9
Güney Kore=Asia/Seoul;karasal;Seul 37.6 127|Busan 35.2 129 marmara
Çin=Asia/Shanghai;karasal;Pekin 39.9 116.4|Şanghay 31.2 121.5 marmara|Shenzhen 22.5 114.1 muson|Guangzhou 23.1 113.3 muson
Hong Kong=Asia/Hong_Kong;muson;Hong Kong 22.3 114.2
Singapur=Asia/Singapore;tropik;Singapur 1.4 103.8
Tayland=Asia/Bangkok;tropik;Bangkok 13.8 100.5
Malezya=Asia/Kuala_Lumpur;tropik;Kuala Lumpur 3.1 101.7
Endonezya=Asia/Jakarta;tropik;Jakarta -6.2 106.8
Hindistan=Asia/Kolkata;muson;Delhi 28.6 77.2|Mumbai 19.1 72.9 tropik|Bangalore 13 77.6 ilik
Birleşik Arap Emirlikleri=Asia/Dubai;kurak;Dubai 25.2 55.3|Abu Dabi 24.5 54.4
Katar=Asia/Qatar;kurak;Doha 25.3 51.5
Suudi Arabistan=Asia/Riyadh;kurak;Riyad 24.7 46.7|Cidde 21.5 39.2
İsrail=Asia/Jerusalem;akdeniz;Tel Aviv 32.1 34.8|Kudüs 31.8 35.2|Hayfa 32.8 35
Mısır=Africa/Cairo;kurak;Kahire 30 31.2|İskenderiye 31.2 29.9 akdeniz
Kıbrıs=Asia/Nicosia;akdeniz;Lefkoşa 35.2 33.4|Girne 35.3 33.3|Gazimağusa 35.1 33.9
Güney Afrika=Africa/Johannesburg;ilik;Cape Town -33.9 18.4 akdeniz|Johannesburg -26.2 28`;
const TOWNS = new Map<string, Town>(), HEADS = new Map<string, Town>();
for (const l of MAP.split('\n')) {
  const [land, rest] = l.split('='), [zone, kind, list] = rest.split(';');
  for (const c of list.split('|')) { const m = /^(.+?) (-?[\d.]+) (-?[\d.]+)(?: ([a-z]+))?(?: (\S+))?$/.exec(c)!, t: Town = { id: plainly(m[1]) + '/' + plainly(land), city: m[1], land, lat: +m[2], lon: +m[3], kind: (m[4] ?? kind) as Kind, zone: m[5] ?? zone }; TOWNS.set(t.id, t); if (!HEADS.has(land)) HEADS.set(land, t); }
}
/** Every city there is a clock and a sky for. */
export const towns = () => [...TOWNS.values()];
/** A city by its name; for a country alone, its largest. Nothing where it is not known: no clock is made up for it. */
export function townOf(name: string): Town | undefined { const s = spot(name); if (!s) return undefined; const t = s.city ? TOWNS.get(plainly(s.city) + '/' + plainly(s.land)) : undefined; if (t) return t; const h = HEADS.get(s.land); return h && !s.city ? { ...h, guess: true } : undefined; }
/** The city whose clock a browser goes by, for whoever has not said where they live. */
export const townOfZone = (zone: string): Town | undefined => [...HEADS.values()].find((t) => t.zone === zone) ?? towns().find((t) => t.zone === zone);
/** Which of the known cities have no sky here: none, and a test says so. */
export const unknown = () => KNOWN().filter((t) => !TOWNS.has(plainly(t.city) + '/' + plainly(t.land)));
/** As the crow flies, in kilometres. */
export function apart(a: Town, b: Town): number { const r = Math.PI / 180, u = Math.sin(((b.lat - a.lat) * r) / 2), v = Math.sin(((b.lon - a.lon) * r) / 2); return 12742 * Math.asin(Math.sqrt(u * u + Math.cos(a.lat * r) * Math.cos(b.lat * r) * v * v)); }

// ── the clock ─────────────────────────────────────────────────────────────────────────
export type Local = { y: number; m: number; d: number; h: number; min: number; /** 0 is Monday. */ week: number; /** Minutes ahead of the world's own clock. */ off: number };
const MIN = 6e4, HOUR = 36e5, DAY = 864e5, clocks = new Map<string, Intl.DateTimeFormat>();
/** What the calendar and the clock on the wall say there. */
export function local(zone: string, at: number): Local {
  let f = clocks.get(zone); if (!f) clocks.set(zone, (f = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })));
  const p: Record<string, number> = {}; for (const x of f.formatToParts(at)) if (x.type !== 'literal') p[x.type] = +x.value; const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, week: (new Date(wall).getUTCDay() + 6) % 7, off: Math.round((wall - Math.floor(at / MIN) * MIN) / MIN) };
}
/** The moment that clock says this. An hour that was skipped that night is the one after it; one that came twice is the first of the two. */
export function moment(zone: string, y: number, m: number, d: number, h = 0, min = 0): number {
  const wall = Date.UTC(y, m - 1, d, h, min), offs = [local(zone, wall - DAY).off, local(zone, wall + DAY).off], hits = offs.map((o) => wall - o * MIN).filter((t) => { const l = local(zone, t); return Date.UTC(l.y, l.m - 1, l.d, l.h, l.min) === wall; });
  return hits.length ? Math.min(...hits) : wall - Math.min(...offs) * MIN;
}
/** That many days on, at the same hour on the wall. */
export const later = (zone: string, at: number, days: number) => { const l = local(zone, at), n = new Date(Date.UTC(l.y, l.m - 1, l.d + days)); return moment(zone, n.getUTCFullYear(), n.getUTCMonth() + 1, n.getUTCDate(), l.h, l.min); };
/** The hour on the wall, "09.30"; where that hour comes twice, with how far ahead of the world's clock it is. */
export function clockOf(zone: string, at: number): string { const l = local(zone, at), t = String(l.h).padStart(2, '0') + '.' + String(l.min).padStart(2, '0'), twin = [-HOUR, HOUR].some((x) => { const o = local(zone, at + x); return o.h === l.h && o.min === l.min; }); return twin ? `${t} (UTC${l.off < 0 ? '−' : '+'}${Math.abs(l.off) / 60})` : t; }
const dayNo = (l: Local) => Math.round(Date.UTC(l.y, l.m - 1, l.d) / DAY);

// ── the sun ───────────────────────────────────────────────────────────────────────────
/** When the sun comes up and goes down on that day there, and how high it stands at noon, in degrees. `up` and `down` are missing where it does neither. */
export function sun(t: Pick<Town, 'lat' | 'lon' | 'zone'>, at: number): { up?: number; down?: number; noon: number; high: number; /** At this moment. */ now: number } {
  const l = local(t.zone, at), r = Math.PI / 180, day = dayNo(l), n = day + 0.5 - t.lon / 360 - 10957.5, g = (357.529 + 0.98560028 * n) * r, q = 280.459 + 0.98564736 * n, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * r, e = 23.439 * r, dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / r;
  const eq = ((((q - ra) % 360) + 540) % 360) - 180, noon = day * DAY + (12 - t.lon / 15) * HOUR - eq * 4 * MIN, lat = t.lat * r, c = (Math.sin(-0.833 * r) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec)), high = 90 - Math.abs(t.lat - dec / r), turn = ((at - noon) / DAY) * 2 * Math.PI, now = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(turn)) / r;
  if (c <= -1 || c >= 1) return { noon, high, now }; const half = (Math.acos(c) / (2 * Math.PI)) * DAY; return { up: noon - half, down: noon + half, noon, high, now };
}
/** The hour as the village's own sky counts it: 0.25 the sun comes up, 0.5 noon, 0.75 it goes down. */
export function lightAt(t: Pick<Town, 'lat' | 'lon' | 'zone'>, at: number): number {
  const s = sun(t, at); if (s.up === undefined || s.down === undefined) { const k = (((at - s.noon) / DAY + 0.5) % 1 + 1) % 1; return s.high > 0 && s.now > -0.833 ? 0.27 + 0.46 * k : (0.8 + 0.4 * k) % 1; }
  if (at >= s.up && at <= s.down) return 0.25 + (0.5 * (at - s.up)) / (s.down - s.up); const night = DAY - (s.down - s.up), k = at > s.down ? (at - s.down) / night : 1 - (s.up - at) / night; return (0.75 + 0.5 * Math.min(1, Math.max(0, k))) % 1;
}

// ── the weather and the ground ────────────────────────────────────────────────────────
export type Air = {
  town: string; at: number; /** The village's own hour of the sky. */ light: number;
  kind: 'acik' | 'bulutlu' | 'yagmur' | 'kar' | 'sis'; /** Each of these goes from none to all. */ fall: number; cloud: number; wind: number; fog: number; wet: number; snow: number;
  /** How far the leaves have turned, how bare the boughs are, and how dry the grass is. */ turn: number; bare: number; dry: number;
  /** About how warm, for the look of it only. */ warm: number; season: 'ilkbahar' | 'yaz' | 'sonbahar' | 'kış' | 'yağışlı' | 'kuru';
};
const clamp = (x: number) => Math.min(1, Math.max(0, x)), soft = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };
/** A number of its own for every name: what is drawn for the weather is never used up by anything else. */
export function lot(name: string): number { let h = 2166136261; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Between the middles of two months, softly, and round the year's end; a southern year begins in July. */
function through(list: number[], day: number, south: boolean): number {
  const d = new Date(day * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth(), mid = (k: number) => (Date.UTC(y, k, 1) + Date.UTC(y, k + 1, 1)) / 2, a = d.getTime() + DAY / 2 < mid(m) ? m - 1 : m, k = soft((d.getTime() + DAY / 2 - mid(a)) / (mid(a + 1) - mid(a))), at = (i: number) => list[(((i + (south ? 6 : 0)) % 12) + 12) % 12];
  return at(a) + (at(a + 1) - at(a)) * k;
}
type Day = { wet: boolean; much: number; warm: number; blow: number; grey: number; mist: boolean };
const days = new Map<string, Day>(), grounds = new Map<string, { wet: number; snow: number }>(), roomy = <T>(m: Map<string, T>, k: string, v: T) => { if (m.size > 6000) m.clear(); m.set(k, v); return v; };
const LINGER = 0.4;
/** A day's weather in a place of this kind: a wet day is more often followed by another. Counted from the first of the month, so any day can be gone to straight away. */
function dayAt(t: Town, day: number): Day {
  const key = t.id + day, had = days.get(key); if (had) return had; const K = KINDS[t.kind], south = t.lat < 0, first = day - new Date(day * DAY).getUTCDate() + 1, u = (what: string, d: number) => lot(`hava/1/${t.id}/${what}/${d}`), odds = (d: number) => through(K.wet, d, south) / 10;
  let wet = u('yagis', first) < odds(first); for (let d = first + 1; d <= day; d++) { const p = odds(d); wet = u('yagis', d) < (wet ? p + LINGER * (1 - p) : p * (1 - LINGER)); }
  // A few warm days, then a few cold ones: from one fourth day to the next.
  const four = Math.floor(day / 4), k = soft((day - four * 4) / 4), swing = (Math.max(...K.warm) - Math.min(...K.warm)) / 5 + 1, warm = through(K.warm, day, south) + swing * 2 * (u('isi', four) * (1 - k) + u('isi', four + 1) * k - 0.5);
  return roomy(days, key, { wet, much: 0.25 + 0.7 * u('cok', day), warm, blow: u('ruzgar', day), grey: u('bulut', day), mist: u('sis', day) < 0.12 && warm > 0 && warm < 14 });
}
const COLD = 1;
/** The summer a day's ground is counted from, when nothing lies anywhere: it goes by the day alone, so that whoever goes to it straight away finds what whoever walked there finds. */
const summer = (day: number, south: boolean): number => { const y = new Date(day * DAY).getUTCFullYear(), on = (n: number) => Date.UTC(n, south ? 1 : 7, 1) / DAY; return day - on(y) < 60 ? on(y - 1) : on(y); };
/** What the days before it left on the ground, by the morning of that day: what fell as snow and has not melted, and how wet it is. */
function groundAt(t: Town, day: number): { wet: number; snow: number } {
  const key = t.id + day, had = grounds.get(key); if (had) return had; const south = t.lat < 0, begin = summer(day, south), near = summer(day - 1, south) === begin ? grounds.get(t.id + (day - 1)) : undefined; let g = near ?? { wet: 0, snow: 0 };
  for (let d = near ? day - 1 : begin; d < day; d++) g = step(g, dayAt(t, d), 24); return roomy(grounds, key, g);
}
/** So many hours of a day's weather on the ground. */
function step(g: { wet: number; snow: number }, d: Day, hours: number) {
  const icy = d.warm < COLD, k = 0.04 + 0.004 * Math.max(0, d.warm), e = Math.exp(-k * hours), snow = Math.min(1.4, Math.max(0, g.snow + (d.wet && icy ? (0.7 * d.much * hours) / 24 : 0) - (Math.max(0, d.warm - 0.5) * 0.16 * hours) / 24));
  return { wet: clamp(g.wet * e + (d.wet && !icy ? 1.3 * d.much : g.snow > 0.02 && !icy ? 0.5 : 0) * (1 - e)), snow: snow < 0.004 ? 0 : snow };
}
/** What it is like out of doors in a city at a moment. */
export function air(t: Town, at: number): Air {
  const l = local(t.zone, at), day = dayNo(l), hour = l.h + l.min / 60, d = dayAt(t, day), K = KINDS[t.kind], south = t.lat < 0, begin = 24 * (0.05 + 0.5 * lot(`hava/1/${t.id}/bas/${day}`)), long = 24 * (0.3 + 0.4 * lot(`hava/1/${t.id}/uzun/${day}`)), on = d.wet && hour >= begin && hour < begin + long, icy = d.warm < COLD, rained = d.wet ? Math.min(Math.max(0, hour - begin), long) : 0;
  let ground = groundAt(t, day); ground = step(ground, { ...d, wet: false }, d.wet ? Math.min(hour, begin) : hour); if (rained) ground = step(ground, { ...d, much: d.much * (24 / long) * 0.6 }, rained); if (d.wet && hour > begin + long) ground = step(ground, { ...d, wet: false }, hour - begin - long);
  const mist = d.mist && !d.wet ? 0.75 * (1 - soft((hour - 8) / 3)) : 0, fall = on ? d.much : 0, cloud = d.wet ? (on ? 0.92 : 0.62) : d.mist ? 0.5 : d.grey * d.grey * 0.8, mean = through(K.warm, day, south), soon = through(K.warm, day + 15, south), span = Math.max(...K.warm) - Math.min(...K.warm), four = span > 12, drops = soon < mean, wetness = through(K.wet, day, south);
  // The leaves go by how warm the month is and which way it is heading, never by its name.
  const bare = four ? soft((9.5 - mean) / 6) : 0, turn = four && drops ? soft((18.5 - mean) / 6.5) * (1 - 0.6 * bare) * (t.kind === 'akdeniz' ? 0.35 : 1) : 0, dry = soft((mean - 21) / 5) * soft((2 - wetness) / 1.4), low = Math.min(...K.warm), k = (mean - low) / Math.max(1, span);
  return { town: t.id, at, light: lightAt(t, at), kind: on ? (icy ? 'kar' : 'yagmur') : mist > 0.2 ? 'sis' : cloud > 0.45 ? 'bulutlu' : 'acik', fall, cloud, wind: clamp(0.12 + 0.5 * d.blow + (on ? 0.15 : 0)), fog: Math.max(mist, on ? (icy ? 0.2 : 0.1) : 0), wet: ground.wet, snow: clamp(ground.snow), turn, bare, dry, warm: d.warm, season: span < 4 ? (wetness > 3 ? 'yağışlı' : 'kuru') : k > 0.72 ? 'yaz' : k < 0.28 ? 'kış' : drops ? 'sonbahar' : 'ilkbahar' };
}
/** The weather in a word or two. */
export const said = (a: Air): string => (a.kind === 'kar' ? either('Snowing', 'Kar yağıyor') : a.kind === 'yagmur' ? (a.fall > 0.6 ? either('Downpour', 'Sağanak') : either('Rainy', 'Yağmurlu')) : a.kind === 'sis' ? either('Foggy', 'Sisli') : a.snow > 0.3 ? either('Snow on the ground', 'Yerde kar var') : a.kind === 'bulutlu' ? either('Cloudy', 'Bulutlu') : a.light < 0.25 || a.light > 0.75 ? either('Clear night', 'Açık gece') : either('Clear', 'Açık'));
