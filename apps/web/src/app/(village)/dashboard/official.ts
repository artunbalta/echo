/**
 * What the official pages say, and whom it touches (C160). The same sentence stands on several pages, so it is the sentence that is followed and not the
 * page: a visa made shorter is one piece of news, however many pages say so. What kind of change it was is worked out from what it does: written anew
 * is not changed, an old notice put up again is not a new one. Who it matters to is worked out here, on their own desk, from what they said of
 * themselves. Whether somebody may have a visa is never said: that is not known here.
 */
import type { Profile } from './memory';
import { known, score, type Quote, type Source, type Version } from './outside';
import { FACT, mind, TOPIC, zoneOf, type Kind, type Mind } from './topics';
import { either, locale } from './tongue';

export { mind } from './topics';

const ms = (s: string) => Date.parse(s), DAY = 864e5, MONTH = 30 * DAY;

// ─── What a line does, and from when ─────────────────────────────────────────────────────────
/** Days are the publisher's own: they turn at midnight there, and not here. */
export const dayAt = (t: number, zone = 'Europe/London') => new Date(t).toLocaleDateString('en-CA', { timeZone: zone });
const zoned = (fact: string) => zoneOf(FACT[fact]?.topics[0]);
const apart = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY);
type Span = { v: string; from?: string; to?: string };
/** "24:..2026-12-31|18:2027-01-01.." is two years until one day and eighteen months from the next; sums of money are written the same way. */
export const spans = (v: string): Span[] => v.split('|').map((x) => { const [m, r] = x.split(':'), [from, to] = (r ?? '').split('..'); return { v: m, ...(from ? { from } : {}), ...(to ? { to } : {}) }; });
export const holds = (v: string, day: string): string | undefined => spans(v).findLast((s) => (!s.from || s.from <= day) && (!s.to || day <= s.to))?.v;
/** The day it turns, after `day` or before it. What it was before is missing where nobody has said it. */
type Turn = { day: string; /** The last day of what was. */ last: string; from?: string; to: string };
const before = (d: string) => new Date(ms(d + 'T12:00:00Z') - DAY).toISOString().slice(0, 10);
const turns = (v: string, was?: string): Turn[] => spans(v).filter((s) => s.from).map((s) => { const last = before(s.from!), from = holds(v, last) ?? (was && holds(was, last)); return { day: s.from!, last, ...(from ? { from } : {}), to: s.v }; }).filter((t) => t.from !== t.to).sort((a, b) => a.day.localeCompare(b.day));
/** "2026-11-01..2027-01-15", or "..2027-01-31" where only the last day is said. */
export type Window = { from?: string; to: string };
export const windows = (v: string, day = ''): Window[] => v.split('|').map((x) => { const [from, to] = x.split('..'); return { ...(from ? { from } : {}), to }; }).filter((w) => w.to >= day);
/** Two ways of writing it that come to the same from this day on. */
export function same(kind: Kind, a: string, b: string, day: string): boolean { if (a === b) return true; if (kind === 'gun') return JSON.stringify(windows(a, day)) === JSON.stringify(windows(b, day)); if (kind === 'sart' || kind === 'adet') return false; const next = (v: string) => turns(v).filter((t) => t.day > day).map((t) => t.day + t.to).join(); return holds(a, day) === holds(b, day) && next(a) === next(b); }

// ─── What happened out there ─────────────────────────────────────────────────────────────────
export type Evidence = { sourceId: string; url: string; name: string; quote: string; version: number; at: string };
export type Happening = {
  /** The same for the same news, whichever page it was seen on first. */
  id: string; fact: string; topics: string[]; kind: 'degisti' | 'yaklasiyor' | 'basladi' | 'tarih' | 'celiski' | 'duyuru' | 'geri'; was: string | null; now: string; turn?: Turn; /** Days between which something can be done. */ win?: Window; /** Another last day, given on the same page. */ odd?: string;
  publishedAt: string | null; observedAt: string; seenBefore: string | null; evidence: Evidence[]; /** How many who found it out for themselves. Three pages of one publisher are one. */ voices: number;
};
const good = (s: Source, at: number) => s.checks.filter((c) => ms(c.at) <= at && (c.result === 'same' || c.result === 'new'));
type Step = { v: Version; value: string; said: string; base: boolean; /** When it said something else again. */ end?: number };
/** What one page said of one thing, each time it said something else. */
function steps(s: Source, fact: string, at: number): Step[] { const out: Step[] = []; for (const v of known(s, at)) { const value = v.fields.facts?.[fact]; if (value === undefined || out.at(-1)?.value === value) continue; if (out.length) out.at(-1)!.end = ms(v.observedAt); out.push({ v, value, said: v.said[fact] ?? '', base: !out.length || !!v.base }); } return out; }
/** Seen twice, or what much hangs on seen once: a price that was there for an hour is not told. */
const sure = (s: Source, st: Step, at: number, I: number) => st.base || I >= 0.9 || good(s, at).some((c) => ms(c.at) > ms(st.v.observedAt) && ms(c.at) < (st.end ?? Infinity));
const open = (s: Source) => s.policy.may.show === 'allowed' && !!s.policy.format && !s.policy.format.endsWith('izin');
const proof = (s: Source, st: Step): Evidence => ({ sourceId: s.policy.sourceId, url: s.policy.url, name: s.entity.name, quote: st.said, version: st.v.n, at: st.v.observedAt });
const voices = (l: Source[]) => new Set(l.map((s) => s.policy.origin)).size;
export type Paper = { no: string; day: string; path: string; gone: boolean; /** Whom it is about, where the list holds papers for everybody. */ topic?: string };
export const paper = (v: string): Paper => { const [no, day, path, x, topic] = v.split('|'); return { no, day, path, gone: x === 'geri', ...(topic ? { topic } : {}) }; };
const GOC = ['mezun', 'ogrenci', 'calisan', 'yetenek', 'kurucu'];

function rules(all: Source[], at: number): Happening[] {
  const out: Happening[] = [];
  for (const [fact, { kind, I, topics, of: twin }] of Object.entries(FACT)) {
    if (twin) continue; const zone = zoned(fact), today = dayAt(at, zone);
    const here = all.filter(open).map((s) => ({ s, l: steps(s, fact, at).filter((x) => sure(s, x, at, I)) })).filter((x) => x.l.length); if (!here.length || kind === 'sart') continue;
    // The page that changed last is the one that is right, unless another was looked at two days later and still says otherwise.
    const lead = here.reduce((a, b) => (Number(!b.l.at(-1)!.base) - Number(!a.l.at(-1)!.base) || ms(b.l.at(-1)!.v.observedAt) - ms(a.l.at(-1)!.v.observedAt)) > 0 ? b : a), cur = lead.l.at(-1)!, against = here.filter((x) => !same(kind, x.l.at(-1)!.value, cur.value, today) && ms(good(x.s, at).at(-1)?.at ?? x.l[0].v.observedAt) - ms(cur.v.observedAt) >= 2 * DAY);
    const agree = here.filter((x) => same(kind, x.l.at(-1)!.value, cur.value, today)), of = (x: (typeof here)[0]) => proof(x.s, x.l.at(-1)!), whole = { fact, topics, publishedAt: null };
    if (against.length) { out.push({ ...whole, id: `${fact}.celiski.${cur.value}`, kind: 'celiski', was: against[0].l.at(-1)!.value, now: cur.value, observedAt: cur.v.observedAt, seenBefore: null, evidence: [...agree, ...against].map(of), voices: voices([...agree, ...against].map((x) => x.s)) }); continue; }
    // When it first said so, on whichever page that was, and what it said before.
    const firsts = agree.map((x) => { const l = x.l, i = l.findIndex((_, k) => l.slice(k).every((y) => same(kind, y.value, cur.value, today))); return { st: l[i], prev: l[i - 1] }; }), moved = firsts.filter((f) => f.prev && !f.st.base && !same(kind, f.prev.value, f.st.value, dayAt(ms(f.st.v.knownAt), zone))).sort((a, b) => ms(a.st.v.observedAt) - ms(b.st.v.observedAt))[0];
    const more = { ...whole, now: cur.value, evidence: agree.map(of), voices: voices(agree.map((x) => x.s)) }, first = moved?.st ?? firsts[0].st;
    if (kind === 'gun') {
      // A stretch that is coming, or a last day that is near. Once it is over it is nobody's news until the next one is given out.
      const w = windows(cur.value, today)[0]; if (!w) continue; const soon = !!w.from && today < w.from, two = Object.entries(FACT).find(([, f]) => f.of === fact)?.[0], other = two && steps(lead.s, two, at).at(-1)?.value, odd = other && windows(other)[0].to;
      if (soon ? apart(today, w.from!) <= 60 : apart(today, w.to) <= 45) { out.push({ ...more, id: `${fact}.${w.to}.${soon ? 'once' : 'son'}`, kind: 'tarih', was: null, win: w, ...(odd && odd !== w.to ? { odd } : {}), observedAt: first.v.observedAt, seenBefore: first.v.seenBefore }); continue; }
    }
    if (kind === 'sure' || kind === 'para') {
      // What it used to say is asked as well: once the day has passed the old half is taken off the page.
      const t = [cur, ...lead.l.slice(-2)].flatMap((x) => turns(x.value, x === cur ? lead.l.at(-2)?.value : undefined)).filter((x) => holds(cur.value, x.day) === x.to), next = t.find((x) => x.day > today && apart(today, x.day) <= 120), past = t.find((x) => x.day <= today && apart(x.day, today) < 14), turn = next ?? past;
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
      const f = v.fields.facts ?? {}, was = vs[i - 1]?.fields.facts ?? {}, quiet = (!i && !s.policy.daily) || v.base;
      for (const [k, x] of Object.entries(f)) if (k.startsWith('duyuru.')) {
        const p = paper(x), id = key(p), new_ = was[k] === undefined && !had.has(id), back = !!was[k] && p.gone && !paper(was[k]).gone; had.add(id); if (quiet || !(new_ || back) || at - ms(v.knownAt) > MONTH) continue;
        // Its own day decides: what is years old is not news for having been put up today.
        const old = (ms(v.observedAt) - ms(p.day.length === 7 ? p.day + '-28' : p.day)) / DAY; if (new_ ? old > 60 || p.gone : old > 400) continue;
        const told = s.log?.find((l) => l.day === p.day || (l.no && l.no === p.no && Math.abs(ms(l.at) - ms(v.observedAt)) < 30 * DAY)), e = { sourceId: s.policy.sourceId, url: `https://${s.policy.origin}${p.path}`, name: s.entity.name, quote: v.said[k] ?? '', version: v.n, at: v.observedAt }, at_ = out.get(id);
        if (at_ && !back) { at_.evidence.push(e); at_.voices = new Set(at_.evidence.map((y) => new URL(y.url).hostname)).size; } else out.set(id, { id: `${k}.${back ? 'geri' : 'yeni'}`, fact: k, topics: p.topic ? [p.topic] : GOC, kind: back ? 'geri' : 'duyuru', was: null, now: x, publishedAt: back ? null : told?.at ?? null, observedAt: v.observedAt, seenBefore: v.seenBefore, evidence: [e], voices: 1 });
      }
    });
  }
  return [...out.values()];
}
export const happenings = (all: Source[], at: number): Happening[] => [...rules(all, at), ...papers(all, at)];

// ─── The two held against each other ─────────────────────────────────────────────────────────
export type Notice = { /** Whose page it is, and the language of its words. */ house: string; lang: string; id: string; title: string; quote: Quote; lines: Happening[]; score: number; url: string; seen: number; missed: boolean; /** Those who finish a doctorate are not touched, and whether they are one is not known. */ unsure: boolean; /** The page says the school has to have said it first. */ needs: boolean };
const HALF = 21, /** What still touches somebody who has it already. */ STAYS = ['calisan.maas', 'saglik.yil', 'nl.calisan.maas', 'nl.calisan.genc'];
export function matters(p: Profile, all: Source[], at: number): Notice[] {
  const m = mind(p, at), found = m.topics.length ? happenings(all, at).filter((h) => !((p.deaf?.['resmi.' + h.id] ?? 0) > 0)) : []; if (!found.length) return []; const used = new Set<string>(), out: Notice[] = [];
  const weigh = (h: Happening, by: boolean) => { const today = dayAt(at, zoneOf(h.topics[0])), left = h.turn ? apart(today, h.turn.day) : h.win ? apart(today, h.win.from && today < h.win.from ? h.win.from : h.win.to) : NaN; return score({ E: by ? 0.6 : 1, T: 1, C: by ? 0.5 : 1, Q: 1, age: Math.max(0, at - ms(h.publishedAt ?? h.observedAt)) / DAY, half: HALF, I: FACT[h.fact]?.I ?? 0.5, U: !(left > 0 || (h.win && left === 0)) ? 0 : left <= 3 ? 1 : left <= 14 ? 0.7 : 0.3 }); };
  const put = (id: string, title: string, q: Mind['topics'][0], l: Happening[]) => {
    // A day that is coming, two pages that differ and a paper taken back are told whatever they weigh.
    const lines = l.map((h) => ({ h, n: weigh(h, !!q.by) })).filter((x) => x.n >= 40 || (x.h.kind !== 'degisti' && x.h.kind !== 'duyuru')).sort((a, b) => b.n - a.n); if (!lines.length) return; for (const x of lines) used.add(x.h.id);
    // A line is as fresh as the page it stands on; the card is as fresh as its oldest line, however lately some other page was seen.
    const last = lines.map((x) => all.filter((s) => x.h.evidence.some((e) => e.sourceId === s.policy.sourceId)).map((s) => ({ g: ms(good(s, at).at(-1)?.at ?? s.versions[0].observedAt), c: s.checks.filter((c) => ms(c.at) <= at).at(-1) })).sort((a, b) => b.g - a.g)[0]).sort((a, b) => a.g - b.g)[0];
    const src = all.find((s) => s.policy.sourceId === lines[0].h.evidence[0].sourceId)!.policy; out.push({ house: src.publisher, lang: src.lang ?? 'en', id, title, quote: { quote: q.quote, page: q.page, at: q.at }, lines: lines.map((x) => x.h), score: lines[0].n, url: lines[0].h.evidence.find((e) => all.find((s) => s.policy.sourceId === e.sourceId)?.entity.topics[0] === id && !lines[0].h.fact.startsWith('duyuru.'))?.url ?? lines[0].h.evidence[0].url, seen: last.g, missed: !!last.c && last.c.result !== 'same' && last.c.result !== 'new', unsure: !m.level && lines.some((x) => x.h.fact === 'mezun.sure'), needs: id === 'mezun' && lines.some((x) => x.h.fact.startsWith('mezun.') && x.h.turn) && all.some((s) => known(s, at).at(-1)?.fields.facts?.['mezun.sart']) });
  };
  for (const q of m.topics) put(q.topic, TOPIC[q.topic].name, q, found.filter((h) => !used.has(h.id) && h.topics !== GOC && h.topics.includes(q.topic) && !(q.has && q.topic !== 'ogrenci' && !STAYS.includes(h.fact)) && !(h.fact === 'mezun.sure' && m.level === 'doktora') && !(h.fact === 'mezun.doktora' && m.level === 'once')));
  const goc = m.topics.filter((q) => GOC.includes(q.topic)); if (goc.length) put('duyuru', either('UK immigration rules', 'İngiltere göç kuralları'), goc.find((q) => !q.by) ?? goc[0], found.filter((h) => h.topics === GOC)); return out.sort((a, b) => b.score - a.score);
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
export type Cover = { rows: { id: string; name: string; publisher: string; url: string; stand: Stand; seen?: number; why?: string; gap?: Gap; /** Every day until this one was read. */ upTo?: string }[]; elsewhere: string[]; caught: Caught; /** What the publishers ask to be said. */ credit: { text: string; url: string }[] };
/** Where we look for them, and where we do not. Nothing for whom none of this is on their mind. */
export function cover(p: Profile, all: Source[], at: number): Cover | null {
  const m = mind(p, at); if (!m.topics.length && !m.elsewhere.length) return null; const t = m.topics.map((x) => x.topic as string), mine = all.filter((s) => !s.policy.format?.endsWith('izin') && s.entity.topics.some((x) => t.includes(x))), credit = [...new Map(mine.filter((s) => s.policy.notice && s.versions.length).map((s) => [s.policy.notice!, { text: s.policy.notice!, url: s.policy.licence ?? s.policy.terms }])).values()];
  return { rows: mine.map((s) => ({ id: s.policy.sourceId, name: s.entity.name, publisher: s.policy.publisher, url: s.policy.url, stand: stand(s, all, at), ...((g) => (g ? { seen: ms(g.at) } : {}))(good(s, at).at(-1)), ...(s.policy.why ? { why: s.policy.why } : {}), ...(s.upTo ? { upTo: s.upTo } : {}), ...((g) => (g && (!g.to || at - ms(g.to) < 14 * DAY) ? { gap: g } : {}))(gaps(s, at).at(-1)) })), elsewhere: m.elsewhere, caught: caught(mine, at), credit };
}

// ─── Said ────────────────────────────────────────────────────────────────────────────────────
const MON = [either('January', 'Ocak'), either('February', 'Şubat'), either('March', 'Mart'), either('April', 'Nisan'), either('May', 'Mayıs'), either('June', 'Haziran'), either('July', 'Temmuz'), either('August', 'Ağustos'), either('September', 'Eylül'), either('October', 'Ekim'), either('November', 'Kasım'), either('December', 'Aralık')], SOFT = [3, 5, 6, 8, 9, 10], FRONT = [8, 9];
const m0 = (d: string) => +d.slice(5, 7) - 1, name = (d: string) => (d.length > 7 ? +d.slice(8, 10) + ' ' : '') + MON[m0(d)];
/** "1 Ocak’ta", "31 Aralık’a", "1 Eylül’den": the ending goes by how the month sounds. */
export const on = (d: string) => either((d.length > 7 ? 'on ' : 'in ') + name(d), `${name(d)}’${SOFT.includes(m0(d)) ? 'd' : 't'}${FRONT.includes(m0(d)) ? 'e' : 'a'}`), until = (d: string) => either(name(d), `${name(d)}’${FRONT.includes(m0(d)) ? 'e' : 'a'}`), many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const long = (months: number) => either(months % 12 ? many(months, 'month') : many(months / 12, 'year'), months % 12 ? months + ' ay' : months / 12 + ' yıl');
const SIGN = (fact: string) => FACT[fact]?.unit ?? '£', sum = (v: string, sign: string) => v.split('-').map((x) => sign + Number(x).toLocaleString(locale(), Number.isInteger(+x) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })).join('–');
const told = (fact: string, v: string) => ({ sure: () => long(+v), adet: () => either(many(+v, 'day'), v + ' gün') } as Record<string, () => string>)[FACT[fact]?.kind]?.() ?? sum(v, SIGN(fact));
const stretch = (w: Window) => (w.from ? either(`${name(w.from)} to ${name(w.to)} ${w.to.slice(0, 4)}`, `${name(w.from)} ile ${name(w.to)} ${w.to.slice(0, 4)} arası`) : `${name(w.to)} ${w.to.slice(0, 4)}`);
const value = (fact: string, v: string, day: string) => (FACT[fact]?.kind === 'gun' ? stretch(windows(v, day)[0] ?? windows(v)[0]) : told(fact, holds(v, day) ?? spans(v)[0].v));
/** "2 yıldı", "60 gündü", "£1.035 idi". */
const WAS = (fact: string, v: string) => either(told(fact, v), told(fact, v) + (({ sure: 'dı', adet: 'dü' } as Record<string, string>)[FACT[fact]?.kind] ?? ' idi')), left = (n: number) => (n > 1 ? either(`${n} days left`, `${n} gün kaldı`) : n === 1 ? either('tomorrow', 'yarın') : either('today', 'bugün'));
/** What it comes to, in a line. */
export function headline(h: Happening, at: number): string {
  const day = dayAt(at, zoneOf(h.topics[0])), f = FACT[h.fact];
  if (h.kind === 'duyuru' || h.kind === 'geri') { const p = paper(h.now), words = h.evidence[0].quote; if (p.topic) return either(`Published ${on(p.day)}: `, `${on(p.day)} yayımlandı: `) + (words.length > 130 ? words.slice(0, 128).replace(/\s\S*$/, '') + '…' : words); return either(`The change ${p.no ? p.no + ' ' : ''}of ${name(p.day)} was ${h.kind === 'geri' ? 'withdrawn' : 'published'}.`, `${name(p.day)}${p.day.length > 7 ? ' tarihli' : ''} ${p.no ? p.no + ' ' : ''}değişikliği ${h.kind === 'geri' ? 'geri çekildi' : 'yayımlandı'}.`); }
  if (h.kind === 'celiski') return either(`${f.name}: two official pages say different things, ${value(h.fact, h.now, day)} and ${value(h.fact, h.was!, day)}.`, `${f.name}: iki resmî sayfa farklı söylüyor, ${value(h.fact, h.now, day)} ve ${value(h.fact, h.was!, day)}.`);
  if (h.win) { const { from, to } = h.win; if (from && day < from) return either(`${f.name} opens ${on(from)} and closes ${on(to)}.`, `${f.name} ${on(from)} açılıyor, ${on(to)} kapanıyor.`); const n = apart(day, to); return either(`${f.name}: last day ${n ? name(to) + ', ' : ''}${left(n)}.`, `${f.name} için son gün ${n ? name(to) + ', ' : ''}${left(n)}.`); }
  if (h.turn) { const { from, to } = h.turn, more = +to > +(from ?? NaN), length = f.kind === 'sure', d = on(h.turn.day); if (h.kind === 'yaklasiyor') return from ? either(`${f.name} ${length ? (more ? 'gets longer' : 'gets shorter') : more ? 'goes up' : 'goes down'} ${d}: ${told(h.fact, to)} instead of ${told(h.fact, from)}.`, `${f.name} ${d} ${length ? (more ? 'uzuyor' : 'kısalıyor') : more ? 'artıyor' : 'azalıyor'}: ${told(h.fact, from)} yerine ${told(h.fact, to)}.`) : either(`${f.name} becomes ${told(h.fact, to)} ${d}.`, `${f.name} ${d} ${told(h.fact, to)} oluyor.`); return either(`${f.name} became ${told(h.fact, to)} ${d}.${from ? ` It was ${WAS(h.fact, from)} before.` : ''}`, `${f.name} ${d} ${told(h.fact, to)} oldu.${from ? ` Önce ${WAS(h.fact, from)}.` : ''}`); }
  if (f.kind === 'gun') return either(`${f.name}: new date, ${value(h.fact, h.now, day)}.`, `${f.name} için yeni tarih: ${value(h.fact, h.now, day)}.`);
  const old = dayAt(ms(h.observedAt) - DAY, zoneOf(h.topics[0])); return either(`${f.name} is now ${value(h.fact, h.now, day)}. It was ${WAS(h.fact, holds(h.was!, old) ?? spans(h.was!)[0].v)} before.`, `${f.name} ${value(h.fact, h.now, day)} oldu. Önce ${WAS(h.fact, holds(h.was!, old) ?? spans(h.was!)[0].v)}.`);
}
/** Who has until when. */
export function rows(h: Happening, at: number): [string, string][] {
  const day = dayAt(at, zoneOf(h.topics[0])); if (h.win?.from && day < h.win.from) return [[either('Opens', 'Açılıyor'), `${name(h.win.from)} · ${left(apart(day, h.win.from))}`], [either('Last day', 'Son gün'), name(h.win.to)]];
  if (h.kind !== 'yaklasiyor' || !h.turn?.from || FACT[h.fact].kind !== 'sure') return []; return [[either(`Applied by ${until(h.turn.last)}`, `${until(h.turn.last)} kadar başvurana`), `${told(h.fact, h.turn.from)} · ${left(apart(day, h.turn.last))}`], [either('Applied after that', 'Sonra başvurana'), told(h.fact, h.turn.to)]];
}
/** One line on how it stands with looking. */
export function summary(c: Cover, told: boolean): string {
  const r = c.rows.filter((x) => x.stand !== 'izin'), seen = r.filter((x) => x.stand === 'bakildi').length, n = r.length, un = r.filter((x) => x.stand === 'ulasilamadi').length, odd = r.filter((x) => x.stand === 'okunamadi').length, shut = c.rows.length - r.length, wait = r.filter((x) => x.stand === 'daha').length;
  const out: string[] = []; if (n && wait === n) out.push(either('I have not looked at the official pages yet.', 'Resmî sayfalara daha bakmadım.')); else if (n) { out.push(seen === n ? (told ? either(`I look at ${n} official pages.`, `${n} resmî sayfaya bakıyorum.`) : either(`I looked at ${n} official pages, there is nothing new that touches you.`, `${n} resmî sayfaya baktım, sana dokunan yeni bir şey yok.`)) : either(`I could read ${seen} of ${n} official pages${told || !seen ? '' : either(', nothing new in them', ', onlarda yeni bir şey yok')}.`, `${n} resmî sayfanın ${seen} tanesini okuyabildim${told || !seen ? '' : ', onlarda yeni bir şey yok'}.`)); if (un) out.push(either(`Pages I could not reach: ${un}.`, `${un} sayfaya ulaşamadım.`)); if (odd) out.push(either(`Pages where I could not find a line I look for: ${odd}.`, `${odd} sayfada aradığım bir satırı bulamadım.`)); if (wait) out.push(either(`Pages I have not looked at yet: ${wait}.`, `${wait} sayfaya daha bakmadım.`)); }
  if (shut) out.push(either(`I do not look at ${shut === 1 ? 'the official page for ' + c.rows.find((x) => x.stand === 'izin')!.name : shut + ' of the pages'}, because I am not allowed to.`, `${shut === 1 ? c.rows.find((x) => x.stand === 'izin')!.name + ' için resmî sayfaya' : shut + ' sayfaya'} iznim olmadığı için bakmıyorum.`));
  if (c.elsewhere.length) out.push(either(`There is nowhere I look for ${c.elsewhere.join(', ')}.`, `${c.elsewhere.join(', ')} için baktığım bir yer yok.`)); return out.join(' ');
}
export const caughtLine = (c: Caught): string => { if (!c.published) return ''; const h = c.late.at(-1), slow = h === undefined ? '' : h < 1 ? either(' Seen within an hour at the latest.', ' En geç bir saat içinde gördüm.') : h < 48 ? either(` Seen within ${Math.ceil(h)} hours at the latest.`, ` En geç ${Math.ceil(h)} saatte gördüm.`) : either(` Seen within ${Math.ceil(h / 24)} days at the latest.`, ` En geç ${Math.ceil(h / 24)} günde gördüm.`); return either(`${c.published} notices came out since I began to look, ${c.missed.length ? c.missed.length + either(' of them missed', ' tanesini kaçırdım') : either('all of them seen', 'hepsini gördüm')}.${slow}`, `Baktığımdan beri ${c.published} duyuru yayımlandı, ${c.missed.length ? c.missed.length + ' tanesini kaçırdım' : 'hepsini gördüm'}.${slow}`); };
