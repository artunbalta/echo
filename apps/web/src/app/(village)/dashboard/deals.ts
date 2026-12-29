/**
 * THE DELIVERIES OF A COMPANY (C163), made anew each time from what was told to it and from nothing else: whoever takes a word back takes
 * with it all that stood on it. The company that comes in here is already the one its viewer may see (`seen`), so what they may not hear is
 * not hidden from the answer but was never in it. What nobody said stays unknown and is said to be.
 */
import { above, meant, seen, type Company, type Line, type Told } from '@/lib/desk/people';
import { between, changed, end, enough, nth, plus, run, spare, works, type Change, type Day, type End, type Hand, type Job, type Plan, type Run, type Shut } from '@/lib/desk/teslim';
import { clean } from './hear';
import { alike, ANSWER, BARE, MORE, SOME, called, day, dayOf, minutes, noon, overheard, same, shut, waits } from './said';
import { flat } from './choice';
import { settle, type Doubt, type Kind } from './doubt';
import { locale } from './tongue';

/** Whose word it is, and which. */
export type By = { who: string; told: string; at: number; quote: string };
export interface Piece {
  id: string; what: string; /** A person, a unit, or somebody from outside; nobody where it was not said. */ who: string | null; /** Minutes in all, as whoever does it last said; what is done is taken off. Nothing where nobody said. */ min: number | null; done: number;
  /** Days it waits for somebody outside. */ wait?: number; /** It is somebody outside that is waited for, and nobody said for how long. */ out?: boolean; after: string[]; finished?: Day; off?: boolean; by: By; /** The hours are somebody else's word and not that of whoever does it. */ lent?: boolean;
  /** What others think it takes, where they think otherwise. */ others: { who: string; min: number; by: By }[]; /** Asked for on top: not decided, taken in, or for later. */ extra?: 'acik' | 'icinde' | 'ayri'; /** How long it takes if they sit down together first. */ quick?: { min: number; by: By };
  /** When each thing about it was last said, and when it was last spoken of at all. */ said?: Partial<Record<Kind, number>>; last?: number;
}
export interface Deal { id: string; name: string; due?: { day: Day; by: By }; pieces: Piece[]; delivered?: { day: Day; by: By }; off?: boolean; spend: { sum: number; money: string; by: By }[]; words: By[] }
export interface Ledger { deals: Deal[]; /** So many minutes a day, in all or for one delivery. */ give: { who: string; min: number; deal?: string; by: By }[]; away: { who: string; shut: Shut; by: By }[]; rates: { who: string; sum: number; money: string; by: By }[]; /** People who are not in the company. */ outside: Record<string, string>; /** What was heard once and denied by whoever listened again (C165). */ doubts: Doubt[] }

const GENERIC = /(?<![\p{L}])(?:teslim\p{L}*|proje\p{L}*|sipariş\p{L}*|iş|işi|işin|işinin|müşteri\p{L}*)(?![\p{L}])/giu, bare = (s: string) => s.replace(GENERIC, ' ').replace(/['’]\p{L}+/gu, '').replace(/\s+/g, ' ').trim();
/** What comes before what, where nobody said: it is first settled, then made, then looked over, then brought. */
const STAGE: [number, RegExp][] = [[0, /(kapsam|analiz|olcu|kesif|tasari|cizim|plan(?!t)|sartname|metraj|brif|brief|eskiz|taslak|arastirma|scope|analysis|survey|discovery|measur|drawing|sketch|draft|research|requirement)/], [3, /(kurulum|kurma|montaj|nakliye|sevk|teslimat|egitim|sunum|servis|dagitim|yukleme|kargo|yayin|tasima|paket|install|assembl|transport|shipping|shipment|training|presentation|upload|publish|launch|packing|handover)/], [2, /(test|kontrol|kabul|onay|prova|redaksiyon|duzelti|deneme|son oku|denetim|muayene|check|acceptance|approval|rehearsal|proof|review|inspection)/]];
export const stage = (what: string): number => STAGE.find(([, r]) => r.test(clean(what)))?.[0] ?? 1;
const COIN: [RegExp, string][] = [[/dolar|\$|usd/i, '$'], [/euro|avro|€/i, '€'], [/sterlin|£|pound/i, '£'], [/lira|₺|\btl\b/i, '₺']];
/** "60 dolar", "bin beş yüz lira" only in figures: a sum that is guessed is worse than none. */
export function sum(said: string): { sum: number; money: string } | undefined { const m = /(\d{1,3}(?:[. ]\d{3})+|\d+)(?:,(\d{1,2}))?\s*(bin)?/.exec(said), c = COIN.find(([r]) => r.test(said)); return m && c ? { sum: (Number(m[1].replace(/[. ]/g, '')) + (m[2] ? Number('0.' + m[2]) : 0)) * (m[3] ? 1000 : 1), money: c[1] } : undefined; }

/** Everything told, in the order it was told, up to a moment of it, with what the second listener said of it by then. */
export const ledger = (c: Company, until = Infinity): Ledger => settle(first(c, until), c, until, live);
/** The same as it was heard the first time. */
export function first(c: Company, until = Infinity): Ledger {
  const L: Ledger = { deals: [], give: [], away: [], rates: [], outside: {}, doubts: [] }, all = c.people.flatMap((m) => m.told.map((t) => ({ m, t }))).filter((x) => x.t.at <= until).sort((a, b) => a.t.at - b.t.at || (a.t.id < b.t.id ? -1 : 1));
  for (const { m, t } of all) {
    const lines = t.work ?? overheard(t.text, { people: c.people.map((x) => x.name), units: c.units.map((u) => u.name), teller: m.name, deals: L.deals.filter((d) => !d.delivered && !d.off).map((d) => d.name), pieces: L.deals.filter((d) => !d.delivered && !d.off).flatMap((d) => d.pieces.map((p) => ({ deal: d.name, what: p.what }))) });
    let last: Deal | undefined; for (const [i, l] of lines.entries()) last = put(L, c, m.id, t, l, t.id + '.' + i, last) ?? last;
  }
  return L;
}
/** Who a word is: the teller, somebody in the company, a unit of it, or somebody from outside. */
function person(L: Ledger, c: Company, teller: string, who: string, quote: string): string | null {
  const w = clean(who); if (!w) return null; const me = c.people.find((m) => m.id === teller)!; if (w === 'ben' || w === clean(me.name) || (w === clean(me.name).split(' ')[0] && !c.people.some((m) => m.id !== teller && clean(m.name).split(' ')[0] === w))) return teller;
  const unit = c.units.find((u) => clean(u.name) === w) ?? c.units.find((u) => w.startsWith(clean(u.name).slice(0, Math.max(4, clean(u.name).length - 1))) || (w.length > 4 && clean(u.name).startsWith(w))); if (unit) return 'b.' + unit.id;
  const one = meant(c, teller, who.replace(/['’].*$/, ''), quote); if (one) return 'one' in one ? one.one.id : null;
  const mine = me.unit && c.units.find((u) => u.id === me.unit); if (mine && /^(?:biz|ekip|ekibimiz|ekipce)/.test(w) && (/(?<![a-z])eki[pb]/.test(flat(quote)) || flat(quote).includes(' ' + flat(mine.name).trim()))) return 'b.' + mine.id;
  if (/^(ekip|biz|hepimiz|herkes|musteri|onlar|birisi|biri)$/.test(w)) return null; const id = 'x.' + w; L.outside[id] = who.trim(); return id;
}
/** What the words themselves settle, whatever was made of them: who says "gelemem" speaks of themself, hours for "both of them" are for all there is, and where no word says what comes first nothing does. */
const SELF = /(?<![a-z])(?:yokum|izinliyim|[a-z]+(?:[ae]mam|[ae]mem|m[ae]y[ae]ca[g]im|m[ae]y[ae]ce[g]im|[iu]yorum|degilim|[dt][ae]yim|luyum|liyim)|i am|im|i will|ill|i cant|i cannot|i wont|i have to)(?![a-z])/, BOTH = /(?<![a-z])(?:ikisine|ikisi icin|ucune|hepsine|hepsi icin|toplam|toplamda|birden|her ise|both|all of them|in total|altogether)(?![a-z])/, FIRST = /(?<![a-z])(?:once\w*|sonra\w*|ardindan|pesinden|bitmis|bitsin|gelsin|bekl\w+|[a-z]+(?:ince|unca|m[ae]d[ae]n|[dt][iu]kt[ae]n)|before|after|until|first|then|when|wait\w*|needs?)(?![a-z])/;
/** Whoever says they can do what was asked for has not said yes to the customer. */
const DECIDED = /(?<![a-z])(?:kabul|anlas|ayni|birlikte|beraber|dahil|ekli?y|ekled|aliyoruz|alalim|aldik|karar|tamam|olur|gitsin|girsin|verelim|veriyoruz|soyledi[mk]|dedi[mk]|onay|accept|agree|includ|same|together|adding|added|decided|taking|take it|do it|yes|fine)/;
const HANDED = /(?<![a-z])(?:astik|taktik|kurduk|goturduk|biraktik|verdik|gonderdik|yolladik|teslim|imza|yayinda|yayina|musteri\w* (?:aldi|begendi)|begendiler|aldilar)(?![a-z])/;
/** Putting it up is how such a thing is handed over, and no piece of making it. */
const HANDING = /^(?:asma|asmak|asilma|asilmasi|takma|takmak|takilma|takilmasi|kurma|kurmak|kurulum|montaj|teslim|teslimat|teslim etmek?)$/;
const settled = (l: Line, t: Told): Line => { const q = flat(l.quote); return { ...l, ...(l.sort === 'ekal' && !DECIDED.test(flat(t.text)) ? { sort: 'ek' as const } : {}), ...(l.sort === 'yok' && SELF.test(q) ? { who: 'ben' } : {}), ...(l.sort === 'gun' && BOTH.test(q) ? { deal: '' } : {}), ...(l.after && !FIRST.test(flat(t.text)) ? { after: '' } : {}) }; };
function put(L: Ledger, c: Company, teller: string, t: Told, line: Line, id: string, last?: Deal): Deal | undefined {
  let l = settled(line, t);
  const by: By = { who: teller, told: t.id, at: t.at, quote: l.quote }, open = L.deals.filter((d) => !d.delivered && !d.off), who = person(L, c, teller, l.who, l.quote), min = l.long ? minutes(l.long) : undefined, name = bare(l.deal) || (l.sort === 'teslim' ? bare(l.what) : '');
  if (l.sort === 'is' && !who && min === undefined && waits(l.long)) l = { ...l, sort: 'bekle' }; // nobody works on it, it is waited for
  if (l.sort === 'yok') { const w = who ?? teller; for (const s of shut(l, t.at)) L.away.push({ who: w, shut: s, by }); return; }
  if (l.sort === 'ucret') { const s = sum(l.long || l.quote); if (s) { const w = who ?? teller; L.rates = [...L.rates.filter((r) => r.who !== w), { who: w, ...s, by }]; } return; }
  // Which delivery: the one that is named; or the one that has such a piece of work; or the one just spoken of; or the only one there is.
  const near = (list: Deal[]) => list.map((d) => ({ d, n: same(d.name, name) })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0]?.d, has = l.what ? open.filter((d) => d.pieces.some((p) => alike(p.what, l.what))) : [];
  let d = name ? (near(open) ?? (l.sort === 'verildi' || l.sort === 'iptal' ? near(L.deals) : undefined)) : (has.length === 1 ? has[0] : has.find((x) => x === last)) ?? last ?? (open.length === 1 ? open[0] : undefined);
  // A name the teller did not say themself was learned from somebody else: it can point at what is there, and makes nothing. So whoever takes a word back takes it out of the others' sentences too.
  if (!d && name && (!alike(name, t.text) || L.deals.some((x) => (x.off || x.delivered) && same(x.name, name) && x.words.at(-1)?.told === t.id))) return;
  if (l.sort === 'gun') { if (min) { const w = who ?? teller, key = name || /(?<![a-z])(?:bu ise|bu is icin|buna)(?![a-z])/.test(flat(l.quote)) ? d?.id : undefined; if (name && !d) { d = made(L, name, id, by); } const deal = name ? d!.id : key; L.give = [...L.give.filter((g) => g.who !== w || g.deal !== deal), { who: w, min, ...(deal ? { deal } : {}), by }]; } return d; }
  if (!d) { if (!name || l.sort === 'verildi' || l.sort === 'iptal') return; d = made(L, name, id, by); }
  if (!d.words.some((w) => w.told === by.told && w.quote === by.quote)) d.words.push(by);
  const own = d.pieces.filter((p) => !p.off), hit = l.what ? own.map((p) => ({ p, n: alike(p.what, l.what) + (p.who && p.who === who ? 0.5 : 0) })).filter((x) => x.n >= 1).sort((a, b) => b.n - a.n)[0]?.p : undefined, asked = own.filter((p) => p.extra), extra = asked.find((p) => l.what && alike(p.what, l.what)) ?? asked.at(-1);
  if (l.what && !hit && !alike(l.what, t.text)) l = { ...l, what: '' };
  const loose = own.find((p) => p.what === SOME && p.min === null && p.who && (p.who === who || !who)); // "onu Kaan yapacak", and only later what it is
  const spoken: Piece[] = []; // what this line speaks of
  const fresh = (more: Partial<Piece> = {}): Piece => { if (loose && l.what && !more.wait && !more.extra && min !== undefined && who) { Object.assign(loose, { what: called(l.what), min, by, ...more }); spoken.push(loose); return loose; } const p: Piece = { id, what: called(l.what) || SOME, who, min: min ?? null, done: 0, after: [], by, others: [], ...more }; d!.pieces.push(p); spoken.push(p); return p; };
  const before = (p: Piece) => { for (const a of l.after.split(/,| ve /).map((x) => x.trim()).filter(Boolean)) { const x = own.map((q) => ({ q, n: q === p ? 0 : alike(q.what, a) })).filter((y) => y.n).sort((u, v) => v.n - u.n)[0]?.q; if (x && !p.after.includes(x.id) && !leads(x, p)) p.after.push(x.id); } }, leads = (from: Piece, to: Piece, seen_ = new Set<string>()): boolean => from.after.some((a) => a === to.id || (!seen_.has(a) && !!seen_.add(a) && !!own.find((q) => q.id === a) && leads(own.find((q) => q.id === a)!, to, seen_))); // what was said first about the order stands: two things cannot each come before the other
  switch (l.sort) {
    case 'teslim': { const x = due(l.when, t.at, last?.due?.by.told === t.id ? last.due.day : undefined); if (x) d.due = { day: x, by }; break; }
    case 'is': case 'kalan': {
      if (!hit && !who && min === undefined && l.what && same(l.what, d.name)) break; // the delivery itself, and no part of it
      let p = hit ?? (l.sort === 'kalan' && !l.what && own.length === 1 ? own[0] : undefined); if (!p) { p = fresh({ lent: !!who && who !== teller && min !== undefined }); before(p); break; }
      spoken.push(p);
      if (who && who !== p.who) { p.who = who; } if (p.finished && min) p.finished = undefined;
      if (min !== undefined) { // Whoever does it has the last word on how long it takes; what somebody else thinks is kept beside it.
        if (p.who === teller || !p.who || p.min === null || p.by.who === teller || l.sort === 'kalan') { if (p.who === teller && p.lent && p.min !== null && p.by.who !== teller && p.min !== min) p.others = [...p.others.filter((o) => o.who !== p!.by.who), { who: p.by.who, min: p.min, by: p.by }]; p.min = min; p.by = by; p.lent = !!p.who && p.who !== teller; if (l.sort === 'kalan') p.done = 0; p.others = p.others.filter((o) => o.who !== teller && o.min !== min); }
        else if (p.min !== min) p.others = [...p.others.filter((o) => o.who !== teller), { who: teller, min, by }];
      }
      before(p); break;
    }
    case 'bitti': {
      // "Tabelaları astık" is the whole of it, and no piece: handed over where the words say so, else everything in it is done.
      if (!hit && min === undefined && ((l.what && alike(l.what, d.name)) || (HANDING.test(flat(line.what).trim()) && HANDED.test(flat(l.quote)) && alike(d.name, l.quote)))) { if (HANDED.test(flat(l.quote))) d.delivered = { day: (l.when && day(l.when, t.at, true)) || dayOf(t.at), by }; else for (const p of own) if (!p.wait && p.extra !== 'ayri' && p.extra !== 'acik') { p.finished ??= dayOf(t.at); spoken.push(p); } break; }
      const p = hit ?? (own.filter((x) => x.who === (who ?? teller) && !x.finished).length === 1 ? own.find((x) => x.who === (who ?? teller) && !x.finished) : undefined); if (!p) { if (l.what) fresh({ finished: dayOf(t.at) }); break; } spoken.push(p); if (min !== undefined && p.min !== null && p.done + min < p.min) p.done += min; else if (min === undefined || p.min !== null) p.finished = dayOf(t.at); break; }
    case 'bekle': { const on = l.when ? day(l.when, t.at) : undefined, n = waits(l.long) ?? waits(l.when) ?? (on && on > dayOf(t.at) ? between({}, plus(dayOf(t.at), 1), on) : undefined) ?? waits(l.quote), p = hit && (hit.wait || hit.out) ? hit : fresh({ who: null, min: 0, what: called(l.what) || ANSWER }); spoken.push(p); if (n) { p.wait = n; p.out = undefined; } else if (!p.wait) p.out = true;
      // "Onlar gelmeden başlayamam" names what waits, "o bitince çağıracağız" what it comes after.
      const said = flat(l.quote), rest = l.after ? own.find((q) => q !== p && alike(q.what, l.after)) : undefined; if (rest && /(?:m[ae]d[ae]n|once)(?![a-z])/.test(said) && !/(?:ince|unca|kten sonra|ktan sonra)(?![a-z])/.test(said)) { if (!rest.after.includes(p.id) && !leads(p, rest)) rest.after.push(p.id); } else before(p);
      break; }
    case 'ek': { const p = extra && (!l.what || l.what === MORE || alike(extra.what, l.what) || extra.what === MORE) ? extra : fresh({ extra: 'acik', what: called(l.what) || MORE }); spoken.push(p); if (p === extra) { if (min !== undefined) { p.min = min; p.by = by; } if (who) p.who = who; if (l.what && p.what === MORE) p.what = called(l.what); } break; }
    case 'ekal': case 'ekayri': case 'ekyok': { const p = extra && (extra.extra === 'acik' || !hit) ? extra : (hit ?? (l.what ? fresh({ extra: 'acik' }) : undefined)); if (!p || (p === hit && !p.extra && l.sort === 'ekal')) break; spoken.push(p); if (l.sort === 'ekyok') p.off = true; else p.extra = l.sort === 'ekal' ? 'icinde' : 'ayri'; if (min !== undefined) p.min = min; if (who && !p.who) p.who = who; break; }
    case 'birlikte': { const p = hit ?? own.find((x) => stage(x.what) === 0); if (p && min !== undefined) p.quick = { min, by }; break; }
    case 'verildi': { d.delivered = { day: (l.when && day(l.when, t.at, true)) || dayOf(t.at), by }; break; }
    case 'iptal': { if (hit) hit.off = true; else if (!l.what || alike(l.what, d.name)) d.off = true; break; }
    case 'gider': { const s = sum(l.long || l.quote); if (s) d.spend.push({ ...s, by }); break; }
  }
  for (const p of spoken) p.last = t.at;
  for (const p of spoken) p.said = { ...p.said, ...(who ? { kim: t.at } : {}), ...(min !== undefined ? { sure: t.at } : {}), ...(l.after ? { sira: t.at } : {}), ...(l.sort === 'bitti' || l.sort === 'bekle' ? { [l.sort]: t.at } : /^ek/.test(l.sort) ? { ek: t.at } : {}) };
  return d;
}
/** "Ondan iki gün önce", "bir hafta sonra", "13'ünde": counted from the day that was said just before it in the same breath. */
function due(said: string, at: number, prev?: Day): Day | undefined { const w = flat(said).trim(); return prev && (BARE.test(w) || /(?:gun|hafta) (?:once|sonra)\w*$/.test(w)) ? day(said.replace(/^\s*(?:ondan|bundan)\s+/iu, ''), noon(prev)) : day(said, at); }
function made(L: Ledger, name: string, id: string, by: By): Deal { const d: Deal = { id: 't.' + id, name: name[0].toLocaleUpperCase(locale()) + name.slice(1), pieces: [], spend: [], words: [by] }; L.deals.push(d); return d; }

// ─── The plan they make ──────────────────────────────────────────────────────────────────────
/** Whether today still counts as a day of work. */
export const begins = (now: number): Day => (new Date(now).getHours() < 12 ? dayOf(now) : plus(dayOf(now), 1));
/** Shut wherever they are; the holidays of each country are not known here, and that is said. */
export const HOLIDAYS = (d: Day): Day[] => [0, 1].map((n) => `${Number(d.slice(0, 4)) + n}-01-01`);
/** What of a piece is still to be done. */
export const left = (p: Piece): number | null => (p.finished ? 0 : p.min === null ? null : Math.max(0, p.min - p.done));
export const live = (d: Deal) => !d.off && !d.delivered && d.pieces.some((p) => !p.off);
/** The day's order of a delivery: what was said, and where nothing was, stage after stage. */
function order(d: Deal, list: Piece[]): Record<string, string[]> { return Object.fromEntries(list.map((p) => [p.id, p.after.length ? p.after.filter((a) => list.some((x) => x.id === a)) : list.filter((x) => x.id !== p.id && stage(x.what) < stage(p.what) && !x.after.includes(p.id)).map((x) => x.id)])); }
export const SEP = '~';
/** One plan for all of them: whoever works on two deliveries has one day for both. */
export function planned(L: Ledger, c: Pick<Company, 'units' | 'people'>, now: number): Plan {
  const deals = L.deals.filter(live), jobs: Job[] = [], ids = new Set<string>();
  for (const d of deals) {
    const own = d.pieces.filter((p) => !p.off && p.extra !== 'acik' && p.extra !== 'ayri'), later = d.pieces.filter((p) => !p.off && p.extra === 'ayri'), as = (p: Piece, deal: string, after: string[]) => { const m = left(p); if (p.who) ids.add(p.who); jobs.push({ id: p.id, deal, hands: p.wait || !p.who ? [] : [p.who], min: p.wait ? 0 : (m ?? 1), ...(p.wait && !p.finished ? { wait: waiting(p, after) } : {}), after, ...(d.due ? { due: d.due.day } : {}), at: p.by.at }); };
    // What is waited for has been on its way since it was said, if nothing had to come before it; that it is there is for somebody to say.
    const waiting = (p: Piece, after: string[]) => (d.pieces.some((x) => after.includes(x.id) && !x.finished) ? p.wait! : Math.max(1, p.wait! - Math.max(0, between({ holidays: HOLIDAYS(begins(now)) }, begins(p.by.at), begins(now)) - 1)));
    const seq = order(d, own); for (const p of own) as(p, d.id, seq[p.id]);
    for (const p of later) as(p, d.id + SEP + 'ek', own.map((x) => x.id));
  }
  for (const p of deals.flatMap((d) => d.pieces)) if (p.who && !p.off) ids.add(p.who);
  const people = [...ids], gives = (w: string) => L.give.filter((g) => g.who === w), hands: Hand[] = people.map((id) => {
    const all = gives(id).find((g) => !g.deal), some = gives(id).filter((g) => g.deal), away = L.away.filter((a) => a.who === id).map((a) => a.shut), rate = L.rates.find((r) => r.who === id), unit = c.people.find((m) => m.id === id)?.unit;
    const up = unit && above(c.units, unit).map((u) => 'b.' + u).find((u) => people.includes(u) && gives(u).some((g) => !g.deal));
    return { id, min: all?.min ?? null, ...(some.length ? { share: Object.fromEntries(some.map((g) => [g.deal!, g.min])) } : {}), ...(away.length ? { shut: away } : {}), ...(rate ? { rate: rate.sum } : {}), ...(up ? { in: up } : {}) };
  });
  return { start: begins(now), holidays: HOLIDAYS(begins(now)), hands, jobs, spend: deals.flatMap((d) => d.spend.map((s) => ({ deal: d.id, sum: s.sum }))) };
}

/** What stands in the way of a day being counted, each asked of whoever can say it. */
export type Gap = { kind: 'saat'; who: string } | { kind: 'sure'; piece: string; who: string | null } | { kind: 'kim'; piece: string } | { kind: 'dis'; piece: string } | { kind: 'ek'; piece: string } | { kind: 'tarih' };
export interface Way { id: 'simdi' | 'ek' | 'konus' | 'ayri' | 'saat' | 'kis' | 'paylas' | 'yok' | 'dusunce'; /** What is taken for granted in it and nobody said. */ who?: string; piece?: string; min?: number; plan: Plan; run: Run; end: End; /** When what was asked for on top is there, where it goes apart. */ later?: Day }
export interface View { deal: Deal; plan: Plan; ways: Way[]; gaps: Gap[]; /** Nobody said what comes first: the order is ours. */ guessed: boolean; /** Which piece breaks the day first, and by how much more. */ tight?: { piece: string; min: number }; /** Working days from the start to the promised day. */ room?: number; late?: number }
const way = (id: Way['id'], p: Plan, deal: string, more: Partial<Way> = {}): Way => { const r = run(p); return { id, plan: p, run: r, end: end(p, r, deal), ...more }; };
/** One delivery, looked at from every side that can be counted. */
export function view(L: Ledger, c: Pick<Company, 'units' | 'people'>, deal: string, now: number): View | undefined {
  const d = L.deals.find((x) => x.id === deal); if (!d || !live(d)) return; const plan = planned(L, c, now), own = d.pieces.filter((p) => !p.off), counted = own.filter((p) => p.extra !== 'acik'), open = own.find((p) => p.extra === 'acik'), gaps: Gap[] = [], hand = (id: string) => plan.hands.find((h) => h.id === id), can = (id: string) => { const h = hand(id); return !!h && (h.min !== null || h.share?.[d.id] !== undefined) && !L.doubts.some((x) => x.kind === 'gunluk' && x.who === id && (!x.deal || x.deal === d.id)); }, odd = (p: Piece) => L.doubts.some((x) => x.kind === 'ek' && x.piece === p.id);
  for (const p of own) { if (p.finished || p.wait) continue; if (p.out) { gaps.push({ kind: 'dis', piece: p.id }); continue; } if (p.min === null) gaps.push({ kind: 'sure', piece: p.id, who: p.who }); if (!p.who) gaps.push({ kind: 'kim', piece: p.id }); else if (!can(p.who) && !gaps.some((g) => g.kind === 'saat' && g.who === p.who)) gaps.push({ kind: 'saat', who: p.who }); }
  for (const p of own) if (odd(p)) gaps.push({ kind: 'ek', piece: p.id });
  if (!d.due) gaps.push({ kind: 'tarih' });
  const whole = counted.length > 0 && !own.some(odd) && counted.every((p) => p.finished || p.wait || (p.min !== null && p.who && can(p.who))), ways: Way[] = [], guessed = own.filter((p) => !p.finished).length > 1 && own.some((p) => !p.after.length && !p.finished && own.some((x) => x !== p && !x.finished && stage(x.what) !== stage(p.what) && !x.after.includes(p.id)));
  if (!whole) return { deal: d, plan, ways, gaps, guessed };
  const base = way('simdi', plan, d.id); ways.push(d.pieces.some((p) => p.extra === 'ayri' && !p.off) ? { ...base, later: end(plan, base.run, d.id + SEP + 'ek').day } : base); const due = d.due?.day, late = (w: Way) => !!due && !!w.end.day && w.end.day > due;
  if (open && open.min !== null && open.who && can(open.who)) {
    const list = [...counted, open], seq = order(d, list), job = (deal: string, after: string[]): Job => ({ id: open.id, deal, hands: [open.who!], min: left(open)!, after, ...(due ? { due } : {}), at: open.by.at }), then: Change[] = list.filter((p) => p !== open && seq[p.id].includes(open.id)).map((p) => ({ job: { id: p.id, after: seq[p.id] } }));
    // Taken in by asking in writing: the answer is there the working day after, which is ours to suppose and is said to be.
    const ask: Job = { id: 'soru', deal: d.id, hands: [], min: 0, wait: 1 }; ways.push(way('ek', changed(plan, [{ add: [ask, job(d.id, [...seq[open.id], 'soru'])] }, ...then]), d.id, { piece: open.id }));
    const with_ = open.by.who !== open.who ? open.by.who : counted.map((p) => p.who).find((w) => w && w !== open.who && can(w)); const quick = counted.filter((p) => p.quick && !p.finished);
    if (with_ && [with_, open.who].every((h) => { const x = hand(h); return x ? can(h) : false; })) { const talk: Job = { id: 'konus', deal: d.id, hands: [with_, open.who], min: 60, rank: 0 }; ways.push(way('konus', changed(plan, [{ add: [talk, job(d.id, [...seq[open.id], 'konus'])] }, ...then, ...quick.map((p): Change => ({ job: { id: p.id, min: Math.max(0, p.quick!.min - (p.who === with_ || p.who === open.who ? 60 : 0)) } }))]), d.id, { who: with_, piece: open.id })); }
    const apart = d.id + SEP + 'ek', p = changed(plan, [{ add: [job(apart, counted.map((x) => x.id))] }]), w = way('ayri', p, d.id, { piece: open.id }); ways.push({ ...w, later: end(p, w.run, apart).day });
  } else if (due && base.end.day) {
    if (late(base)) {
      const e = enough(plan, d.id, due), h = e.hand[0], j = e.job[0]; if (h) ways.push(way('saat', changed(plan, [{ hand: { id: h.id, min: h.min, ...(hand(h.id)!.share?.[d.id] !== undefined ? { share: { ...hand(h.id)!.share, [d.id]: h.min } } : {}) } }]), d.id, { who: h.id, min: h.min })); if (j) ways.push(way('kis', changed(plan, [{ job: { id: j.id, min: plan.jobs.find((x) => x.id === j.id)!.min - j.min } }]), d.id, { piece: j.id, min: j.min }));
      // Half of it to somebody of the same unit who said they have time; whether they can do it is theirs to say.
      const big = counted.filter((p) => p.who && !p.finished && !p.wait).sort((a, b) => left(b)! / Math.max(1, hand(b.who!)?.min ?? 1) - left(a)! / Math.max(1, hand(a.who!)?.min ?? 1))[0], unit = c.people.find((m) => m.id === big?.who)?.unit, mate = unit ? c.people.find((m) => m.id !== big.who && m.unit === unit && L.give.some((g) => g.who === m.id && !g.deal)) : undefined;
      if (big && mate) { const m = left(big)!, half = Math.ceil(m / 60) * 30, more: Job = { ...plan.jobs.find((x) => x.id === big.id)!, id: big.id + SEP + '2', hands: [mate.id], min: m - half }, mine = L.give.find((g) => g.who === mate.id && !g.deal)!, p2: Plan = { ...plan, hands: hand(mate.id) ? plan.hands : [...plan.hands, { id: mate.id, min: mine.min, shut: L.away.filter((a) => a.who === mate.id).map((a) => a.shut) }] }; const w = way('paylas', changed(p2, [{ job: { id: big.id, min: half } }, { add: [more] }, ...plan.jobs.filter((x) => x.after?.includes(big.id)).map((x): Change => ({ job: { id: x.id, after: [...x.after!, more.id] } }))]), d.id, { who: mate.id, piece: big.id }); if (w.end.day && w.end.day < base.end.day) ways.push(w); }
    } else { const big = counted.filter((p) => p.who && !p.finished && !p.wait).sort((a, b) => left(b)! - left(a)!)[0]; if (big) { const n = base.run.jobs[big.id]?.from ?? 1; ways.push(way('yok', changed(plan, [{ take: { hand: big.who!, n, min: 1440 } }]), d.id, { who: big.who!, piece: big.id })); } }
  }
  const other = counted.find((p) => p.others.length && !p.finished); if (other && ways.length < 4) { const o = other.others[0]; ways.push(way('dusunce', changed(plan, [{ job: { id: other.id, min: Math.max(0, o.min - other.done) } }]), d.id, { who: o.who, piece: other.id, min: o.min })); }
  const tight = due ? spare(plan, d.id, due)[0] : undefined;
  return { deal: d, plan, ways, gaps, guessed, ...(tight ? { tight: { piece: tight.job, min: tight.min } } : {}), ...(due ? { room: between(plan, plan.start, due) } : {}), ...(due && base.end.day && base.end.day > due ? { late: between(plan, due, base.end.day) - (works(plan, due) ? 1 : 0) } : {}) };
}
/** When it was going to be done, at the end of each day on which a word moved it: what was known by then, and nothing of what came later. */
export function story(c: Company, viewer: string, deal: string, now: number): { at: number; told: string; day?: Day; due?: Day }[] {
  const own = seen(c, viewer), out: { at: number; told: string; day?: Day; due?: Day }[] = []; let was = '';
  for (const t of own.people.flatMap((m) => m.told).filter((t) => t.at <= now).sort((a, b) => a.at - b.at)) { const L = ledger(own, t.at), d = L.deals.find((x) => x.id === deal); if (!d) continue; const v = view(L, own, deal, t.at), day = d.delivered?.day ?? v?.ways[0]?.end.day, key = (day ?? '') + ' ' + (d.due?.day ?? '') + (d.delivered ? ' x' : ''); if (key !== was && (day || d.due)) { if (out.length && dayOf(out.at(-1)!.at) === dayOf(t.at)) out.pop(); out.push({ at: t.at, told: t.id, day, due: d.due?.day }); } was = key; }
  return out.filter((x, i) => !i || x.day !== out[i - 1].day || x.due !== out[i - 1].due);
}
export { nth, noon };
