/**
 * WHAT WAS SAID, FOUND AGAIN (C162). Every fact has two times: since when it was so, and since when it was known here. "Where did Ece work in March?" asks for the
 * one, "where did I think she worked?" for the other. Nothing is written over: a fact that was replaced keeps the days on which it stood, and what is learnt later
 * of an earlier month goes between. Everything is on one's own computer and made anew from the pages, so a page taken away is gone from here as well.
 */
export type Fact = { id: string; /** The day it was said. */ at: string; text: string; who?: string; rel?: string; what?: string; from?: string; /** Not included. Only where it was so for a while. */ to?: string };
/** A fact as it stood here from one day to another. */
export type Row = { of: string; at: string; text: string; who?: string; rel?: string; what?: string; from: string; to?: string; seen: string; gone?: string };
export type Asked = { who: string[]; rel?: string; what?: string; /** The day it is asked about. */ on: string; /** What was known by then. */ by: string; month?: string };

/** One thing at a time: whoever starts somewhere has left where they were. */
export function rows(all: Fact[]): Row[] {
  const out: Row[] = [], open = new Map<string, Row[]>();
  for (const g of [...all].sort((a, b) => a.at.localeCompare(b.at))) {
    // Where the reading kept no days, a month that is named in what was learnt later is taken from the words.
    const t = flat(g.text), m = g.from ? null : month(t, g.at), f = m && LEARNT.test(t) && first(m.y, m.m + 1) <= g.at ? { ...g, from: first(m.y, m.m), to: first(m.y, m.m + 1) } : g;
    const row: Row = { of: f.id, at: f.at, text: f.text, who: f.who, rel: f.rel, what: f.what, from: f.from ?? f.at, ...(f.to ? { to: f.to } : {}), seen: f.at }; out.push(row); if (!f.who || !f.rel) continue;
    const k = f.who + '\n' + f.rel, now = open.get(k) ?? [], next: Row[] = [];
    for (const r of now) {
      if ((row.to && r.from >= row.to) || (r.to && r.to <= row.from)) { next.push(r); continue; }
      // What it covers is taken out of the older one: a piece before it, and a piece after it where the new one has an end.
      r.gone = f.at; for (const [from, to] of [[r.from, row.from], [row.to, r.to]]) if (from && (!to || from < to) && !(from === r.from && to === r.to)) { const p: Row = { ...r, from, seen: f.at }; delete p.gone; if (to) p.to = to; else delete p.to; if (from === row.to && !row.to) continue; next.push(p); out.push(p); }
    }
    open.set(k, [...next, row]);
  }
  return out;
}
export const holds = (r: Row, on: string, by: string) => r.from <= on && (!r.to || r.to > on) && r.seen <= by && (!r.gone || r.gone > by);

const flat = (s: string) => s.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i').replace(/['’]/g, ' ').replace(/[^\p{L}\d]+/gu, ' ').trim();
const MONTH = ['ocak|ocag', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik|aralig'].map((m) => new RegExp(`\\b(${m})(ta|da|te|de|tan|dan|ten|den|i|in|a|e|taki|daki|teki|deki|tayken|dayken|ayi\\w*)?\\b`));
/** Asked is what they themselves held to be so, and not how it was. */
const THOUGHT = /\b(san(iyor|dig|mis|di|ard|ir)\w*|zanne\w*|zanned\w*|bil(iyor|dig|mis|gim|ird)\w*|dusun(uyor|dug|urd)\w*|haberim\w*|akl(im|imda)\w*|inan\w*|farz\w*|varsay\w*|tahmin\w*|kafam\w*|gozumde|bana (gore|sor)\w*|bence|sor(sa|ul)\w*|des(e|eler|eydi)|der(dim|dik|sem)|cevap ver\w*|yanit\w*)\b/;
/** How people speak of each kind of thing: the beginnings of words, for Turkish puts the rest behind. The first half says it by itself, the second only beside others. */
export const WORDS: Record<string, [string[], string[]]> = {
  is: [['sirket', 'maas', 'ekmeg', 'ekmek', 'firma', 'isyer', 'isver', 'mesai', 'kariyer', 'meslek', 'patron', 'gecim', 'gecin', 'bunye', 'ofis', 'istihdam', 'bordro', 'kartvizit', 'eleman', 'personel', 'sgk', 'plaza', 'transfer'], ['calis', 'is', 'ise', 'isi', 'iste', 'isinde', 'isten', 'gorevli', 'gorev', 'yonetici', 'mudur', 'kadro', 'kimin icin', 'kimin yaninda']],
  ev: [['yasi', 'yasa', 'otur', 'sehir', 'sehr', 'tasin', 'ikamet', 'adres', 'yerles', 'memleket', 'semt', 'mahalle', 'kira', 'barin', 'hemseri', 'posta', 'kargo', 'anahtar', 'koli', 'komsu', 'daire', 'bulur'], ['ev', 'evi', 'evinde', 'evine', 'eve', 'kali', 'kapi', 'ziyaret', 'nereli', 'uyan']],
  okul: [['okul', 'universite', 'fakulte', 'ogrenci', 'bolum', 'kampus', 'egitim', 'ogrenim', 'mezun', 'lise', 'diploma', 'tahsil', 'sinif', 'amfi', 'yurt', 'burs', 'yatay', 'donem', 'akademi', 'hoca', 'sinav', 'kep'], ['oku', 'ders', 'derslere', 'kayit', 'kaydol', 'kazan', 'kabul']],
  takim: [['takim', 'ekip', 'ekib', 'proje', 'grup', 'grub', 'birim', 'toplanti', 'sprint', 'gorevlendir', 'kod adi'], ['iste', 'ise', 'gorev', 'bak', 'mudur', 'calis', 'gec', 'dahil', 'kadro', 'eksik']],
  sevgili: [['sevgili', 'flort', 'iliski', 'gonul', 'gonl', 'partner', 'asik', 'ask', 'kalb', 'kalp', 'romantik', 'manita', 'yavuklu', 'nisanl', 'cift', 'sevda', 'el ele', 'sevdigi'], ['cik', 'birlikte', 'beraber', 'kiminle', 'kimle', 'hayatinda', 'kime', 'tanistir']],
  spor: [['spor', 'hobi', 'antrenman', 'ugras', 'idman', 'egzersiz', 'brans', 'bos zaman', 'bos vakt', 'merak', 'antrenor', 'turnuva', 'ter ', 'lisans', 'saha', 'salon', 'mac'], ['kurs', 'yap', 'form', 'ders', 'dersi', 'ilgilen', 'hafta', 'hoca', 'sardi', 'basla', 'oyn', 'yazil']],
  gezi: [['gezi', 'gez', 'tatil', 'seyahat', 'yolculuk', 'ucak', 'ucus', 'uctu', 'ucmus', 'valiz', 'bavul', 'kacamak', 'rota', 'bilet', 'pasaport', 'gezgin', 'turist', 'otel', 'tur', 'yola cik', 'yoluna', 'kartpostal'], ['git', 'gid', 'ziyaret', 'nereye', 'gor', 'don', 'fotograf', 'cik', 'kac', 'dinlen']],
  borc: [['odunc', 'borc', 'emanet', 'iade', 'esya', 'neyim', 'benden', 'geri ver', 'geri al', 'geri iste', 'geri getir'], ['geri', 'neyi', 'kimde', 'aldi', 'almis', 'verdi', 'vermis', 'verdig', 'bana', 'benim', 'bizim', 'bende', 'getir', 'iste', 'lazim', 'kullan', 'dur']],
};
/** Said, and not so: thought of, refused, or only talk. */
const NOT = /\b(vazgec|keske|degil|yalan|asilsiz|asli (yok|astari)|belki|hayal|dedikodu|soylenti|laf\b|reddet|geri cevir|niyet|olsa|acaba|sozde|olmadi|uydurma|ihtimal|gerek kal|teklif|san(mis|di)|hayir|sadece arkadas|cesaret|aklindan|dusun(du|uyor|mus))\w*|\b\w{2,}m[ai]y(or|acak|ecek)\w*|\b\w{2,}m[ae](di|mis|yi|kten|dim|dik|yinca|z|zmis)\b/;
/** Learnt only later: it was so in the month that is named, and nothing is said of the others. */
const LEARNT = /\b(meger\w*|asl(i|inda|en)\w*|ogren\w*|itiraf\w*|yanlis\w*|\w+m[iu]s(im|sin|iz|lar|ler)?|imis|ortaya cik\w*)\b/;
const wordsOf = (s: string) => flat(s).split(' ').filter(Boolean), begins = (w: string, stem: string) => w.startsWith(stem);
const starts = (w: string[], t: string, stem: string) => (stem.includes(' ') ? t.includes(' ' + stem) : w.some((x) => (stem.length < 3 ? x === stem : begins(x, stem))));
/** Which kind of thing the words speak of, the clearest first. */
export function about(text: string, but: string[] = []): [string, number][] { const w = wordsOf(text).filter((x) => !but.some((b) => b && begins(x, b))), t = ' ' + w.join(' ') + ' '; return Object.entries(WORDS).map(([r, [own, beside]]) => [r, own.filter((x) => starts(w, t, x)).length * 2 + beside.filter((x) => starts(w, t, x)).length * 0.75] as [string, number]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]); }
const month = (t: string, now: string) => { const m = MONTH.findIndex((r) => r.test(t)); return m < 0 ? null : { m, y: +now.slice(0, 4) - (m + 1 > +now.slice(5, 7) ? 1 : 0) }; }, two = (n: number) => String(n).padStart(2, '0'), first = (y: number, m: number) => `${m > 11 ? y + 1 : y}-${two((m % 12) + 1)}-01`;

/** What is asked for: of whom, which kind of thing, for when, and as known when. */
export function asked(q: string, people: string[], things: string[], now: string, chosen?: { rel?: string; thought?: boolean }): Asked {
  const t = flat(q), w = t.split(' '), who = people.filter((p) => { const n = flat(p).split(' ')[0]; return w.some((x) => x === n || (begins(x, n) && x.length - n.length <= 4)); }), what = things.filter((x) => t.includes(flat(x))).sort((a, b) => b.length - a.length)[0], at = month(t, now), names = [...who, ...(what ? [what] : [])].flatMap((x) => flat(x).split(' '));
  const rel = chosen ? chosen.rel : about(t, names)[0]?.[0]; if (!at) return { who, rel, what, on: now, by: now };
  const end = new Date(Date.UTC(at.y, at.m + 1, 0)).toISOString().slice(0, 10), on = end < now ? end : now; return { who, rel, what, on, by: (chosen?.thought ?? THOUGHT.test(t)) ? on : now, month: `${at.y}-${two(at.m + 1)}` };
}
export type Hit = Row & { score: number; /** It says the very thing asked for, and it was so then. */ sure: boolean };
/** The pages that answer it, the likeliest first; `none` where it was never said. */
export function recall(all: Row[], q: Asked, text: string, most = 5): { hits: Hit[]; none: boolean } {
  const then = all.filter((r) => holds(r, q.on, q.by)), names = [...q.who, ...(q.what ? [q.what] : [])].flatMap((x) => flat(x).split(' ')), w = [...new Set(wordsOf(text).filter((x) => x.length > 2 && !names.some((n) => begins(x, n))).map((x) => x.slice(0, 5)))];
  const df = new Map(w.map((x) => [x, then.filter((r) => wordsOf(r.text).some((y) => begins(y, x))).length])), who = new Set(q.who);
  const hits = then.flatMap((r) => {
    if (who.size && !(r.who && who.has(r.who))) return []; const rw = wordsOf(r.text), says = q.what ? flat(r.text).includes(flat(q.what)) || (!!r.what && flat(r.what) === flat(q.what)) : false; if (q.what && !who.size && !says) return [];
    const same = !!q.rel && r.rel === q.rel && (!q.what || r.what === q.what), a = !r.rel && q.rel && !NOT.test(flat(r.text)) ? about(r.text, r.who ? [flat(r.who)] : [])[0] : undefined, guess = !!a && a[0] === q.rel && a[1] >= 1.5;
    const share = w.reduce((s, x) => s + (rw.some((y) => begins(y, x)) ? Math.log(1 + then.length / (1 + df.get(x)!)) : 0), 0), age = (Date.parse(q.on) - Date.parse(r.from)) / 864e5;
    return [{ ...r, sure: same, score: (same ? 10 : guess ? 9.5 : r.rel ? 0 : 2) + share / 4 + (says ? 3 : 0) + (same || guess ? 4 / (1 + age / 30) : 0.5 / (1 + age / 30)) - (!r.rel && NOT.test(flat(r.text)) ? 1 : 0) } as Hit];
  }).sort((a, b) => b.score - a.score);
  const one = hits.filter((h, i) => hits.findIndex((x) => x.of === h.of) === i); return { hits: one.slice(0, most), none: !!q.rel && !one.some((h) => h.score >= 9.4) };
}
