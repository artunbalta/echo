/**
 * What the official pages say, and whom it touches (C160). The same sentence stands on several pages, so it is the sentence that is followed and not the
 * page: a visa made shorter is one piece of news, however many pages say so. What kind of change it was is worked out from what it does: written anew
 * is not changed, an old notice put up again is not a new one. Who it matters to is worked out here, on their own desk, from what they said of
 * themselves. Whether somebody may have a visa is never said: that is not known here.
 */
import { bits } from './hear';
import type { Profile } from './memory';
import { known, own, score, type Quote, type Source, type Version } from './outside';

const ms = (s: string) => Date.parse(s), DAY = 864e5, MONTH = 30 * DAY;
export type Topic = 'mezun' | 'ogrenci' | 'calisan' | 'yetenek' | 'kurucu';
export const TOPIC: Record<Topic, string> = { mezun: 'Mezun vizesi', ogrenci: 'Öğrenci vizesi', calisan: 'Çalışma vizesi', yetenek: 'Yetenek vizesi', kurucu: 'Kurucu vizesi' };
type Kind = 'sure' | 'para' | 'sart';
/** `I`: how much hangs on it. */
export const FACT: Record<string, { name: string; topics: Topic[]; kind: Kind; I: number }> = {
  'mezun.sure': { name: 'Süre', topics: ['mezun'], kind: 'sure', I: 0.9 }, 'mezun.doktora': { name: 'Doktora bitirene süre', topics: ['mezun'], kind: 'sure', I: 0.9 }, 'mezun.ucret': { name: 'Başvuru ücreti', topics: ['mezun'], kind: 'para', I: 0.6 }, 'mezun.sart': { name: 'Başvuru koşulu', topics: ['mezun'], kind: 'sart', I: 0.9 },
  'ogrenci.ucret.disari': { name: 'Yurt dışından başvuru ücreti', topics: ['ogrenci'], kind: 'para', I: 0.6 }, 'ogrenci.ucret.iceri': { name: 'Uzatma ücreti', topics: ['ogrenci'], kind: 'para', I: 0.6 },
  'ogrenci.ay.londra': { name: 'Londra için aylık gösterilecek para', topics: ['ogrenci'], kind: 'para', I: 0.8 }, 'ogrenci.ay.disi': { name: 'Londra dışı için aylık gösterilecek para', topics: ['ogrenci'], kind: 'para', I: 0.8 },
  'calisan.maas': { name: 'Yılda en az maaş', topics: ['calisan'], kind: 'para', I: 0.9 }, 'calisan.ucret': { name: 'Başvuru ücreti', topics: ['calisan'], kind: 'para', I: 0.6 },
  'yetenek.ucret': { name: 'Başvuru ücreti', topics: ['yetenek'], kind: 'para', I: 0.6 }, 'kurucu.sure': { name: 'Süre', topics: ['kurucu'], kind: 'sure', I: 0.9 }, 'kurucu.ucret.disari': { name: 'Yurt dışından başvuru ücreti', topics: ['kurucu'], kind: 'para', I: 0.6 }, 'kurucu.ucret.iceri': { name: 'Uzatma ücreti', topics: ['kurucu'], kind: 'para', I: 0.6 },
  'saglik.yil': { name: 'Yılda sağlık ücreti', topics: ['mezun', 'ogrenci', 'calisan', 'yetenek'], kind: 'para', I: 0.6 },
};

// ─── What a line does, and from when ─────────────────────────────────────────────────────────
/** Days are the publisher's own: there it is London. */
export const londonDay = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const apart = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY);
type Span = { months: number; from?: string; to?: string };
/** "24:..2026-12-31|18:2027-01-01.." is two years until one day and eighteen months from the next. */
export const spans = (v: string): Span[] => v.split('|').map((x) => { const [m, r] = x.split(':'), [from, to] = (r ?? '').split('..'); return { months: +m, ...(from ? { from } : {}), ...(to ? { to } : {}) }; });
export const holds = (v: string, day: string): number | undefined => spans(v).find((s) => (!s.from || s.from <= day) && (!s.to || day <= s.to))?.months;
/** The day it turns, after `day` or before it. */
type Turn = { day: string; /** The last day of what was. */ last: string; from: number; to: number };
const before = (d: string) => new Date(ms(d + 'T12:00:00Z') - DAY).toISOString().slice(0, 10);
const turns = (v: string): Turn[] => spans(v).filter((s) => s.from).map((s) => ({ day: s.from!, last: before(s.from!), from: holds(v, before(s.from!)) ?? NaN, to: s.months })).filter((t) => Number.isFinite(t.from) && t.from !== t.to).sort((a, b) => a.day.localeCompare(b.day));
/** Two ways of writing it that come to the same from this day on. */
export function same(kind: Kind, a: string, b: string, day: string): boolean { if (a === b) return true; if (kind !== 'sure') return false; const next = (v: string) => turns(v).filter((t) => t.day > day).map((t) => t.day + t.to).join(); return holds(a, day) === holds(b, day) && next(a) === next(b); }

// ─── What happened out there ─────────────────────────────────────────────────────────────────
export type Evidence = { sourceId: string; url: string; name: string; quote: string; version: number; at: string };
export type Happening = {
  /** The same for the same news, whichever page it was seen on first. */
  id: string; fact: string; kind: 'degisti' | 'yaklasiyor' | 'basladi' | 'celiski' | 'duyuru' | 'geri'; was: string | null; now: string; turn?: Turn;
  publishedAt: string | null; observedAt: string; seenBefore: string | null; evidence: Evidence[]; /** How many who found it out for themselves. Three pages of one publisher are one. */ voices: number;
};
const good = (s: Source, at: number) => s.checks.filter((c) => ms(c.at) <= at && (c.result === 'same' || c.result === 'new'));
type Step = { v: Version; value: string; said: string; base: boolean; /** When it said something else again. */ end?: number };
/** What one page said of one thing, each time it said something else. */
function steps(s: Source, fact: string, at: number): Step[] { const out: Step[] = []; for (const v of known(s, at)) { const value = v.fields.facts?.[fact]; if (value === undefined || out.at(-1)?.value === value) continue; if (out.length) out.at(-1)!.end = ms(v.observedAt); out.push({ v, value, said: v.said[fact] ?? '', base: !out.length || !!v.base }); } return out; }
/** Seen twice, or what much hangs on seen once: a price that was there for an hour is not told. */
const sure = (s: Source, st: Step, at: number, I: number) => st.base || I >= 0.9 || good(s, at).some((c) => ms(c.at) > ms(st.v.observedAt) && ms(c.at) < (st.end ?? Infinity));
const open = (s: Source) => s.policy.may.show === 'allowed' && !!s.policy.format && s.policy.format !== 'govuk.izin';
const proof = (s: Source, st: Step): Evidence => ({ sourceId: s.policy.sourceId, url: s.policy.url, name: s.entity.name, quote: st.said, version: st.v.n, at: st.v.observedAt });
const voices = (l: Source[]) => new Set(l.map((s) => s.policy.origin)).size;
export type Paper = { no: string; day: string; path: string; gone: boolean };
export const paper = (v: string): Paper => { const [no, day, path, x] = v.split('|'); return { no, day, path, gone: x === 'geri' }; };

function rules(all: Source[], at: number): Happening[] {
  const today = londonDay(at), out: Happening[] = [];
  for (const [fact, { kind, I }] of Object.entries(FACT)) {
    const here = all.filter(open).map((s) => ({ s, l: steps(s, fact, at).filter((x) => sure(s, x, at, I)) })).filter((x) => x.l.length); if (!here.length || kind === 'sart') continue;
    // The page that changed last is the one that is right, unless another was looked at two days later and still says otherwise.
    const lead = here.reduce((a, b) => (Number(!b.l.at(-1)!.base) - Number(!a.l.at(-1)!.base) || ms(b.l.at(-1)!.v.observedAt) - ms(a.l.at(-1)!.v.observedAt)) > 0 ? b : a), cur = lead.l.at(-1)!, against = here.filter((x) => !same(kind, x.l.at(-1)!.value, cur.value, today) && ms(good(x.s, at).at(-1)?.at ?? x.l[0].v.observedAt) - ms(cur.v.observedAt) >= 2 * DAY);
    const agree = here.filter((x) => same(kind, x.l.at(-1)!.value, cur.value, today)), of = (x: (typeof here)[0]) => proof(x.s, x.l.at(-1)!), whole = { fact, publishedAt: null };
    if (against.length) { out.push({ ...whole, id: `${fact}.celiski.${cur.value}`, kind: 'celiski', was: against[0].l.at(-1)!.value, now: cur.value, observedAt: cur.v.observedAt, seenBefore: null, evidence: [...agree, ...against].map(of), voices: voices([...agree, ...against].map((x) => x.s)) }); continue; }
    // When it first said so, on whichever page that was, and what it said before.
    const firsts = agree.map((x) => { const l = x.l, i = l.findIndex((_, k) => l.slice(k).every((y) => same(kind, y.value, cur.value, today))); return { st: l[i], prev: l[i - 1] }; }), moved = firsts.filter((f) => f.prev && !f.st.base && !same(kind, f.prev.value, f.st.value, londonDay(ms(f.st.v.knownAt)))).sort((a, b) => ms(a.st.v.observedAt) - ms(b.st.v.observedAt))[0];
    const more = { ...whole, now: cur.value, evidence: agree.map(of), voices: voices(agree.map((x) => x.s)) }, first = moved?.st ?? firsts[0].st;
    if (kind === 'sure') {
      // What it used to say is asked as well: once the day has passed the old half is taken off the page.
      const t = [cur, ...lead.l.slice(-2)].flatMap((x) => turns(x.value)).filter((x) => holds(cur.value, x.day) === x.to), next = t.find((x) => x.day > today && apart(today, x.day) <= 120), past = t.find((x) => x.day <= today && apart(x.day, today) < 14), turn = next ?? past;
      if (turn) { out.push({ ...more, id: `${fact}.${turn.to}.${turn.day}.${next ? 'once' : 'sonra'}`, kind: next ? 'yaklasiyor' : 'basladi', was: moved?.prev!.value ?? null, turn, observedAt: first.v.observedAt, seenBefore: first.v.seenBefore }); continue; }
    }
    if (moved && at - ms(moved.st.v.knownAt) <= MONTH) out.push({ ...more, id: `${fact}.${cur.value}`, kind: 'degisti', was: moved.prev!.value, observedAt: moved.st.v.observedAt, seenBefore: moved.st.v.seenBefore });
  }
  return out;
}
/** Papers put up since we began to look. The same paper put up again under another name is the same paper; two of one day are two. */
function papers(all: Source[], at: number): Happening[] {
  const out = new Map<string, Happening>();
  for (const s of all.filter(open)) {
    const had = new Set<string>(), key = (p: Paper) => (p.no ? p.no + ' ' : '') + p.day + (p.no ? '' : p.path), vs = known(s, at);
    vs.forEach((v, i) => {
      const f = v.fields.facts ?? {}, was = vs[i - 1]?.fields.facts ?? {}, quiet = !i || v.base;
      for (const [k, x] of Object.entries(f)) if (k.startsWith('duyuru.')) {
        const p = paper(x), id = key(p), new_ = was[k] === undefined && !had.has(id), back = !!was[k] && p.gone && !paper(was[k]).gone; had.add(id); if (quiet || !(new_ || back) || at - ms(v.knownAt) > MONTH) continue;
        // Its own day decides: what is years old is not news for having been put up today.
        const old = (ms(v.observedAt) - ms(p.day.length === 7 ? p.day + '-28' : p.day)) / DAY; if (new_ ? old > 60 || p.gone : old > 400) continue;
        const told = s.log?.find((l) => l.day === p.day || (l.no && l.no === p.no && Math.abs(ms(l.at) - ms(v.observedAt)) < 30 * DAY)), e = { sourceId: s.policy.sourceId, url: `https://${s.policy.origin}${p.path}`, name: s.entity.name, quote: v.said[k] ?? '', version: v.n, at: v.observedAt }, at_ = out.get(id);
        if (at_ && !back) { at_.evidence.push(e); at_.voices = new Set(at_.evidence.map((y) => new URL(y.url).hostname)).size; } else out.set(id, { id: `${k}.${back ? 'geri' : 'yeni'}`, fact: k, kind: back ? 'geri' : 'duyuru', was: null, now: x, publishedAt: back ? null : told?.at ?? null, observedAt: v.observedAt, seenBefore: v.seenBefore, evidence: [e], voices: 1 });
      }
    });
  }
  return [...out.values()];
}
export const happenings = (all: Source[], at: number): Happening[] => [...rules(all, at), ...papers(all, at)];

// ─── What they said of themselves ────────────────────────────────────────────────────────────
/** In Turkish the word for a visa is also the word for an examination in the middle of term. */
const EXAM = /\bvize(ler\w*|m|miz)?\b (\w+ )?(haftas|sinav|not|calis|ders|final|kotu|iyi|gecti|ortalama)\w*|\bvizeler\w*|\bvizeye (\w+ )?calis\w*|\bfinal\w* (\w+ )?vize\w*|\bvize(den|m)? (\w+ )?(aldim \d|\d+ (aldim|puan))|\b(bir|iki|uc|dort|bes|\d) vize\w*|\bvizem\w* (var )?(yarin|bugun|haftaya|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)\b|\b(yarin|bugun|haftaya|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar) (\w+ )?vizem\w*/;
const KINDS = 'ogrenci|mezun\\w*|calisma|is|turist\\w*|schengen|oturum|aile|kurucu|girisimci|yetenek|graduate|student|skilled worker|global talent|innovator\\w*|start ?up|ingiltere|almanya|amerika|abd|kanada|fransa|hollanda|italya|ispanya|avustralya|irlanda|isvicre';
const VISA = new RegExp(`\\b(${KINDS}) (icin )?(\\w+ )?(viz\\w*|visa\\w*)|\\bcalisma izn\\w*|\\bvize\\w* (\\w+ )?(basvur|randevu|islem|red|cik|uzat|sure|bit|al|iste|gerek|lazim|kural|evrak|degis)\\w*|\\bvizem\\w* (\\w+ ){0,3}(bit|dol|cik|var|yok|uzat|sure|gel|kal)\\w*|\\bviz(a|esi|esine|esiyle)\\b|\\bstudent visa\\b|\\bpsw\\b|\\bskilled worker\\b|\\bgraduate route\\b|\\bglobal talent\\b`);
/** Somebody else's. */
const THEIRS = /\b(?!mezun|icin|butun|benim|mezunun)\w{2,}(n[iu]n|[iu]n) (\w+ )?vizesi\w*|\b(arkadas|kardes|sevgili|abi|abla|kuzen|es)\w*m(in|un)? (\w+ )?viz\w*/;
const WHICH: [Topic, RegExp][] = [
  ['mezun', /\bmezun\w* (sonrasi )?(calisma )?viz\w*|\bgraduate (visa|route|viz\w*)|\bpsw\b|\bpost ?study\b/], ['ogrenci', /\bogrenci viz\w*|\bstudent (visa|viz\w*)|\btier 4\b/], ['calisan', /\b(calisma|is|nitelikli calisan) (izn\w*|viz\w*)|\bskilled worker\b/], ['yetenek', /\bglobal talent\b|\byetenek viz\w*/], ['kurucu', /\binnovator\b|\b(kurucu|girisimci) viz\w*|\bstart ?up viz\w*/],
];
const UK = /\b(ingiltere|londra|birlesik krallik|britanya|iskocya|galler|uk|manchester|edinburgh|glasgow|oxford|cambridge|bristol|leeds|birmingham|imperial|ucl|lse)\w*/;
const ELSE: [string, RegExp][] = ([['Almanya', 'almanya|berlin|munih|alman'], ['Amerika', 'amerika|abd|new york|amerikan'], ['Kanada', 'kanada|toronto|vancouver'], ['Fransa', 'fransa|paris|fransiz'], ['Hollanda', 'hollanda|amsterdam'], ['İtalya', 'italya|milano|roma'], ['İspanya', 'ispanya|madrid|barselona'], ['Avustralya', 'avustralya|sidney|melbourne'], ['İrlanda', 'irlanda|dublin'], ['İsviçre', 'isvicre|zurih|cenevre'], ['Schengen', 'schengen']] as const).map(([n, r]) => [n, new RegExp(`\\b(${r})\\w*`)]);
const STAY = /\b(mezun ol|mezuniyet|okul\w* bit|bitirince|bitince|master\w* bit|bitirdikten)\w*/, REMAIN = /\b(kal(mak|acagim|abil|ayim|sam|iyorum|ip|irim)|calis(mak|acagim|abil|irim|iyorum)|is (bul|ara)|ise basla)\w*/, DROP = /\bvazgec\w*|\bistemiyorum\b|\bbasvurmayacagim\b|\bgerek kalmadi\b|\bvatandas(lik|ligi)\w* al\w*/;
export type Mind = { topics: ({ topic: Topic; /** Worked out from two of their sentences and not named. */ by?: true; /** They have it already, or have applied: what it takes to get one no longer touches them. */ has?: true } & Quote)[]; /** Countries whose visa they spoke of and where we look at nothing. */ elsewhere: string[]; level?: 'doktora' | 'once' };
const PHD = /\b(doktora\w*|phd\w*)\b/, OTHER = /\b(master\w*|yuksek lisans\w*|lisans\w*|msc|bsc|meng|mres|mba|universite\w*)\b/, DOING = /\b(yapiyorum|okuyorum|ogrencisiyim|bitiriyorum|bitirdim|bitirecegim|bitirince|bitiyor|bitince|\w*(sinif|yil|sene)\w*yim|devam ediyorum|yaptim|okudum)\b/;
const HAS = /\b(viz\w*|visa\w*|izn\w*) (\w+ ){0,2}(var|aldim|cikti|onayland\w*|geldi)\b|\bbasvurdum\b|\bbasvurumu (\w+ )?(yaptim|gonderdim)\b/, STAYS = ['calisan.maas', 'saglik.yil'];
/** Which of these are on their mind, in their own words. */
export function mind(p: Profile, at: number): Mind {
  const by = new Map<Topic, Mind['topics'][0]>(), far = new Set<string>(); let level: Mind['level'], abroad = false, visa: Quote | undefined, stay: Quote | undefined;
  for (const g of own(p, at)) for (const b of bits(g.text)) {
    const q = { quote: b.raw, page: g.id, at: ms(g.at) }; if (UK.test(b.t)) abroad = true;
    if (DOING.test(b.t)) { if (PHD.test(b.t)) level = 'doktora'; else if (OTHER.test(b.t)) level = 'once'; }
    if (STAY.test(b.t) && REMAIN.test(b.t) && !ELSE.some(([, r]) => r.test(b.t))) stay = DROP.test(b.t) ? undefined : q;
    if (!VISA.test(b.t) || EXAM.test(b.t) || THEIRS.test(b.t)) continue; const out = ELSE.find(([, r]) => r.test(b.t)); if (out && !UK.test(b.t)) { if (DROP.test(b.t)) far.delete(out[0]); else far.add(out[0]); continue; }
    const named = WHICH.filter(([, r]) => r.test(b.t)); if (DROP.test(b.t)) { for (const [t] of named.length ? named : WHICH) by.delete(t); if (!named.length) visa = undefined; continue; }
    visa = q; for (const [topic] of named) by.set(topic, { topic, ...(HAS.test(b.t) ? { has: true as const } : {}), ...q });
  }
  // A visa of no country, from somebody who is not known to be there, is not taken to be this one.
  if (!abroad) return { topics: [], elsewhere: [...far], level }; if (visa && stay && !by.has('mezun')) by.set('mezun', { topic: 'mezun', by: true, ...stay });
  return { topics: [...by.values()].sort((a, b) => b.at - a.at), elsewhere: [...far], ...(level ? { level } : {}) };
}

// ─── The two held against each other ─────────────────────────────────────────────────────────
export type Notice = { id: string; title: string; quote: Quote; lines: Happening[]; score: number; url: string; seen: number; missed: boolean; /** Those who finish a doctorate are not touched, and whether they are one is not known. */ unsure: boolean; /** The page says the school has to have said it first. */ needs: boolean };
const HALF = 21;
export function matters(p: Profile, all: Source[], at: number): Notice[] {
  const m = mind(p, at), found = m.topics.length ? happenings(all, at).filter((h) => !((p.deaf?.['resmi.' + h.id] ?? 0) > 0)) : []; if (!found.length) return []; const today = londonDay(at), used = new Set<string>(), out: Notice[] = [];
  const weigh = (h: Happening, by: boolean) => { const left = h.turn ? apart(today, h.turn.day) : NaN; return score({ E: by ? 0.6 : 1, T: 1, C: by ? 0.5 : 1, Q: 1, age: Math.max(0, at - ms(h.publishedAt ?? h.observedAt)) / DAY, half: HALF, I: FACT[h.fact]?.I ?? 0.5, U: !(left > 0) ? 0 : left <= 3 ? 1 : left <= 14 ? 0.7 : 0.3 }); };
  const put = (id: string, title: string, q: Mind['topics'][0], l: Happening[]) => {
    // A day that is coming, two pages that differ and a paper taken back are told whatever they weigh.
    const lines = l.map((h) => ({ h, n: weigh(h, !!q.by) })).filter((x) => x.n >= 40 || (x.h.kind !== 'degisti' && x.h.kind !== 'duyuru')).sort((a, b) => b.n - a.n); if (!lines.length) return; for (const x of lines) used.add(x.h.id);
    // A line is as fresh as the page it stands on; the card is as fresh as its oldest line, however lately some other page was seen.
    const last = lines.map((x) => all.filter((s) => x.h.evidence.some((e) => e.sourceId === s.policy.sourceId)).map((s) => ({ g: ms(good(s, at).at(-1)?.at ?? s.versions[0].observedAt), c: s.checks.filter((c) => ms(c.at) <= at).at(-1) })).sort((a, b) => b.g - a.g)[0]).sort((a, b) => a.g - b.g)[0];
    out.push({ id, title, quote: { quote: q.quote, page: q.page, at: q.at }, lines: lines.map((x) => x.h), score: lines[0].n, url: lines[0].h.evidence.find((e) => all.find((s) => s.policy.sourceId === e.sourceId)?.entity.topics[0] === id)?.url ?? lines[0].h.evidence[0].url, seen: last.g, missed: !!last.c && last.c.result !== 'same' && last.c.result !== 'new', unsure: !m.level && lines.some((x) => x.h.fact === 'mezun.sure'), needs: id === 'mezun' && lines.some((x) => x.h.turn) && all.some((s) => known(s, at).at(-1)?.fields.facts?.['mezun.sart']) });
  };
  for (const q of m.topics) put(q.topic, TOPIC[q.topic], q, found.filter((h) => !used.has(h.id) && FACT[h.fact]?.topics.includes(q.topic) && !(q.has && q.topic !== 'ogrenci' && !STAYS.includes(h.fact)) && !(h.fact === 'mezun.sure' && m.level === 'doktora') && !(h.fact === 'mezun.doktora' && m.level === 'once')));
  put('duyuru', 'İngiltere göç kuralları', m.topics.find((q) => !q.by) ?? m.topics[0], found.filter((h) => h.fact.startsWith('duyuru.'))); return out.sort((a, b) => b.score - a.score);
}

// ─── What is not seen ────────────────────────────────────────────────────────────────────────
export type Gap = { from: string; to: string | null; hours: number };
/** Stretches in which a page was not seen for more than twice as long as it should have been. The one still going on has no end. */
export function gaps(s: Source, at: number): Gap[] { const g = good(s, at).map((c) => ms(c.at)), most = 2.5 * s.policy.every * 36e5; return g.flatMap((t, i) => { const to = g[i + 1] ?? at; return to - t > most ? [{ from: new Date(t).toISOString(), to: g[i + 1] ? new Date(to).toISOString() : null, hours: Math.round((to - t) / 36e5) }] : []; }); }
export type Stand = 'bakildi' | 'ulasilamadi' | 'okunamadi' | 'izin' | 'daha';
/** How it stands with one source: seen, out of reach, no longer understood, not allowed, or not looked at yet. */
export function stand(s: Source, all: Source[], at: number): Stand {
  if (s.policy.may.fetch !== 'allowed' || s.policy.may.extract !== 'allowed' || ms(s.policy.next) < at) return 'izin'; if ((s.policy.rests ?? []).some((id) => all.find((x) => x.policy.sourceId === id)?.checks.findLast((c) => c.result !== 'failed')?.result === 'parser')) return 'izin';
  const c = s.checks.filter((x) => ms(x.at) <= at).at(-1); return !c ? 'daha' : c.result === 'failed' ? 'ulasilamadi' : c.result === 'parser' || c.lost?.length ? 'okunamadi' : 'bakildi';
}
/**
 * What was published against what we saw (4.7 of the guide). The publisher keeps a diary of what it put up, and that is the list we are held to: a paper in it that we
 * never saw is one we missed. Only what came after our first look counts. Pages that keep no diary cannot be counted this way; for those there is only
 * `blind`, how often something on them changed where we do not read.
 */
export type Caught = { published: number; seen: number; /** Hours from being put up to being seen. */ late: number[]; missed: { at: string; no?: string; day?: string }[]; blind: number; looks: number; failed: number };
export function caught(all: Source[], at: number): Caught {
  const out: Caught = { published: 0, seen: 0, late: [], missed: [], blind: 0, looks: 0, failed: 0 };
  for (const s of all.filter(open)) {
    const l = s.checks.filter((c) => ms(c.at) <= at), first = known(s, at)[0]; out.looks += l.length; out.failed += l.filter((c) => c.result === 'failed' || c.result === 'parser').length; out.blind += l.filter((c) => c.touched?.length).length; if (!s.log || !first) continue;
    const vs = known(s, at), when = new Map<string, { p: Paper; at: number }>(); vs.forEach((v) => { for (const [k, x] of Object.entries(v.fields.facts ?? {})) if (k.startsWith('duyuru.') && !when.has(k)) when.set(k, { p: paper(x), at: ms(v.knownAt) }); });
    const used = new Set<string>(); for (const e of [...s.log].filter((e) => ms(e.at) > ms(first.observedAt) && ms(e.at) <= at).sort((a, b) => ms(a.at) - ms(b.at))) {
      out.published++; const fit = [...when].filter(([k, w]) => !used.has(k) && w.at >= ms(e.at) - DAY && ((e.no && w.p.no === e.no) || (e.day && w.p.day === e.day))).sort((a, b) => Number(b[1].p.no === e.no) - Number(a[1].p.no === e.no) || a[1].at - b[1].at)[0];
      if (fit) { used.add(fit[0]); out.seen++; out.late.push(Math.max(0, (fit[1].at - ms(e.at)) / 36e5)); } else out.missed.push(e);
    }
  }
  out.late.sort((a, b) => a - b); return out;
}
export type Cover = { rows: { id: string; name: string; publisher: string; url: string; stand: Stand; seen?: number; why?: string; gap?: Gap }[]; elsewhere: string[]; caught: Caught };
/** Where we look for them, and where we do not. Nothing for whom none of this is on their mind. */
export function cover(p: Profile, all: Source[], at: number): Cover | null {
  const m = mind(p, at); if (!m.topics.length && !m.elsewhere.length) return null; const t = m.topics.map((x) => x.topic as string), mine = all.filter((s) => s.policy.format !== 'govuk.izin' && s.entity.topics.some((x) => t.includes(x)));
  return { rows: mine.map((s) => ({ id: s.policy.sourceId, name: s.entity.name, publisher: s.policy.publisher, url: s.policy.url, stand: stand(s, all, at), ...((g) => (g ? { seen: ms(g.at) } : {}))(good(s, at).at(-1)), ...(s.policy.why ? { why: s.policy.why } : {}), ...((g) => (g && (!g.to || at - ms(g.to) < 14 * DAY) ? { gap: g } : {}))(gaps(s, at).at(-1)) })), elsewhere: m.elsewhere, caught: caught(mine, at) };
}

// ─── Said ────────────────────────────────────────────────────────────────────────────────────
const MON = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'], SOFT = [3, 5, 6, 8, 9, 10], FRONT = [8, 9];
const m0 = (d: string) => +d.slice(5, 7) - 1, name = (d: string) => (d.length > 7 ? +d.slice(8, 10) + ' ' : '') + MON[m0(d)];
/** "1 Ocak’ta", "31 Aralık’a", "1 Eylül’den": the ending goes by how the month sounds. */
export const on = (d: string) => `${name(d)}’${SOFT.includes(m0(d)) ? 'd' : 't'}${FRONT.includes(m0(d)) ? 'e' : 'a'}`, until = (d: string) => `${name(d)}’${FRONT.includes(m0(d)) ? 'e' : 'a'}`;
export const long = (months: number) => (months % 12 ? months + ' ay' : months / 12 + ' yıl');
const pounds = (v: string) => v.split('-').map((x) => '£' + Number(x).toLocaleString('tr-TR')).join('–');
const value = (fact: string, v: string, day: string) => (FACT[fact]?.kind === 'sure' ? long(holds(v, day) ?? spans(v)[0].months) : pounds(v));
/** What it comes to, in a line. */
export function headline(h: Happening, at: number): string {
  const day = londonDay(at), f = FACT[h.fact]; if (h.kind === 'duyuru' || h.kind === 'geri') { const p = paper(h.now); return `${name(p.day)}${p.day.length > 7 ? ' tarihli' : ''} ${p.no ? p.no + ' ' : ''}değişikliği ${h.kind === 'geri' ? 'geri çekildi' : 'yayımlandı'}.`; }
  if (h.kind === 'celiski') return `${f.name}: iki resmî sayfa farklı söylüyor, ${value(h.fact, h.now, day)} ve ${value(h.fact, h.was!, day)}.`;
  if (h.turn && h.kind === 'yaklasiyor') return `${f.name} ${on(h.turn.day)} ${h.turn.to < h.turn.from ? 'kısalıyor' : 'uzuyor'}: ${long(h.turn.from)} yerine ${long(h.turn.to)}.`; if (h.turn) return `${f.name} ${on(h.turn.day)} ${long(h.turn.to)} oldu. Önce ${long(h.turn.from)}dı.`;
  return `${f.name} ${value(h.fact, h.now, day)} oldu. Önce ${value(h.fact, h.was!, londonDay(ms(h.observedAt) - DAY))}${f.kind === 'sure' ? 'dı' : ' idi'}.`;
}
/** Who has until when. */
export function rows(h: Happening, at: number): [string, string][] {
  if (h.kind !== 'yaklasiyor' || !h.turn) return []; const n = apart(londonDay(at), h.turn.last), left = n > 1 ? `${n} gün kaldı` : n === 1 ? 'yarın' : 'bugün';
  return [[`${until(h.turn.last)} kadar başvurana`, `${long(h.turn.from)} · ${left}`], ['Sonra başvurana', long(h.turn.to)]];
}
/** One line on how it stands with looking. */
export function summary(c: Cover, told: boolean): string {
  const r = c.rows, seen = r.filter((x) => x.stand === 'bakildi').length, n = r.length, un = r.filter((x) => x.stand === 'ulasilamadi').length, odd = r.filter((x) => x.stand === 'okunamadi').length, shut = r.filter((x) => x.stand === 'izin').length, wait = r.filter((x) => x.stand === 'daha').length;
  const out: string[] = []; if (n && wait === n) out.push('Resmî sayfalara daha bakmadım.'); else if (n) { out.push(seen === n ? (told ? `${n} resmî sayfaya bakıyorum.` : `${n} resmî sayfaya baktım, sana dokunan yeni bir şey yok.`) : `${n} resmî sayfanın ${seen} tanesini okuyabildim${told || !seen ? '' : ', onlarda yeni bir şey yok'}.`); if (un) out.push(`${un} sayfaya ulaşamadım.`); if (odd) out.push(`${odd} sayfada aradığım bir satırı bulamadım.`); if (shut) out.push(`${shut} sayfaya iznim olmadığı için bakmıyorum.`); if (wait) out.push(`${wait} sayfaya daha bakmadım.`); }
  if (c.elsewhere.length) out.push(`${c.elsewhere.join(', ')} vizesi için baktığım bir yer yok.`); return out.join(' ');
}
export const caughtLine = (c: Caught): string => { if (!c.published) return ''; const h = c.late.at(-1), slow = h === undefined ? '' : h < 1 ? ' En geç bir saat içinde gördüm.' : h < 48 ? ` En geç ${Math.ceil(h)} saatte gördüm.` : ` En geç ${Math.ceil(h / 24)} günde gördüm.`; return `Baktığımdan beri ${c.published} duyuru yayımlandı, ${c.missed.length ? c.missed.length + ' tanesini kaçırdım' : 'hepsini gördüm'}.${slow}`; };
