/**
 * Looking at one page out there, again and again (C156). Only the lines that were agreed on are read, so a new menu, an advertisement or another
 * layout is not news; a line that cannot be found any more is a page we no longer understand, and not a price of nothing. A look that failed changes
 * nothing. Looking twice at the same page makes one version and one event.
 */
import { changes, type Fields, type Source, type Version } from '@/app/(village)/dashboard/outside';

/** What came back. `gone` is the page saying itself that it is no longer there. */
export type Answer = { ok: true; body: string; etag?: string; modified?: string } | { ok: 'same' } | /** Asked to wait longer than we can stay: nothing has happened. */ { ok: 'later' } | { ok: false; why: string; wait?: number };
export type Rows = { onsiteDays?: string; deadlineAt?: string; status?: string; publishedAt?: string };
/** Another page may have been the first to say it: five that copy one announcement are one voice. */
const flat = (s: string) => s.replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, ' ').trim();
const lines = (html: string) => html.replace(/<!--[\s\S]*?-->|<(script|style|nav|aside|footer)\b[\s\S]*?<\/\1>/gi, '\n').replace(/<[^>]+>/g, '\n').split('\n').map(flat).filter(Boolean);
const low = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/[:：]$/, '').trim();
const NUM: Record<string, number> = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7 }, MONTHS = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const two = (n: number) => String(n).padStart(2, '0');
/** A day, with its hour only where one is given. The offset is the source's own. */
export function dayIn(s: string, offset = 'Z'): string | undefined { const m = /(\d{1,2}) (\p{L}+) (20\d\d)(?:\D+(\d{1,2})[.:](\d\d))?/u.exec(low(s)), i = m ? MONTHS.indexOf(m[2]) : -1; return !m || i < 0 ? undefined : `${m[3]}-${two(i + 1)}-${two(+m[1])}` + (m[4] ? `T${two(+m[4])}:${m[5]}:00${offset}` : ''); }
export type Read = { fields: Fields; said: Version['said']; publishedAt: string | null; lost?: string[]; marks?: Record<string, string>; /** Which part each line was read from. */ where?: Record<string, string>; log?: Source['log'] };
/** Pages that are not a list of labelled lines bring their own way of being read. */
export type Reader = (body: string) => Read | string;
/** The agreed lines, or what is missing of them. */
export function read(html: string, rows: Rows, offset = 'Z'): Read | string {
  const l = lines(html), of = (label?: string) => { if (!label) return undefined; const i = l.findIndex((x) => low(x) === low(label)); if (i >= 0) return l[i + 1]; const one = l.find((x) => low(x).startsWith(low(label) + ':') || low(x).startsWith(low(label) + ' ')); return one?.slice(label.length).replace(/^[:\s]+/, ''); };
  const state = of(rows.status), status = state && /geri çekil|iptal|kapandı|kapatıldı/.test(low(state)) ? 'withdrawn' : 'open', days = of(rows.onsiteDays), end = of(rows.deadlineAt), out: Fields = { status }, said: Version['said'] = { ...(state ? { status: state } : {}) };
  if (rows.status && !state) return 'durum satırı yok';
  if (rows.onsiteDays && status === 'open') { const m = days && /(\d+|bir|iki|üç|dört|beş|altı|yedi)\s*gün/.exec(low(days)); if (!m) return 'gün satırı okunamadı'; out.onsiteDays = NUM[m[1]] ?? +m[1]; said.onsiteDays = days; if (!(out.onsiteDays >= 0 && out.onsiteDays <= 7)) return 'gün sayısı olamaz'; }
  if (rows.deadlineAt && end) { const d = dayIn(end, offset); if (!d) return 'tarih okunamadı'; out.deadlineAt = d; said.deadlineAt = end; } else if (rows.deadlineAt && status === 'open') return 'tarih satırı yok';
  return { fields: out, said, publishedAt: (rows.publishedAt && dayIn(of(rows.publishedAt) ?? '', offset)) || null };
}
/** Whether it may be looked at now. What is not known to be allowed is not done. */
/** Turned away at the door three times running is an answer too: somebody has to look at it first. */
const barred = (s: Source) => { const l = s.checks.slice(-3); return l.length === 3 && l.every((c) => c.result === 'failed' && /^(401|403|451)\b/.test(c.why ?? '')); };
export function due(s: Source, now: number): 'yes' | 'later' | 'denied' { if (s.policy.may.fetch !== 'allowed' || s.policy.may.extract !== 'allowed' || Date.parse(s.policy.next) < now || barred(s)) return 'denied'; const last = s.checks.at(-1); return (s.wait ? Date.parse(s.wait) : last ? Date.parse(last.at) + s.policy.every * 36e5 : 0) > now ? 'later' : 'yes'; }
const KEEP = 400;
/** What a look makes of what was there. Nothing is written over: a version stays as it was seen. */
export function take(s: Source, a: Answer, rows: Rows | Reader, seen: number, now = seen, offset = 'Z'): Source {
  const at = new Date(seen).toISOString(), put = (result: Source['checks'][0]['result'], more: Partial<Source> = {}, why?: string, also: Partial<Source['checks'][0]> = {}): Source => ({ ...s, wait: undefined, ...more, checks: [...s.checks, { at, result, ...(why ? { why } : {}), ...also }].slice(-KEEP) });
  if (s.checks.at(-1)?.at === at || a.ok === 'later') return s;
  // Unchanged is unchanged in what could not be found as well.
  if (a.ok === 'same') { const lost = s.checks.findLast((c) => c.result === 'same' || c.result === 'new')?.lost; return put('same', {}, undefined, lost ? { lost } : {}); }
  if (!a.ok) { const row = [...s.checks].reverse().findIndex((c) => c.result !== 'failed'), tries = row < 0 ? s.checks.length : row; return put('failed', { wait: new Date(seen + (a.wait ?? Math.min(48, Math.min(1, s.policy.every) * 2 ** tries) * 3600) * 1000).toISOString() }, a.why); }
  const r = typeof rows === 'function' ? rows(a.body) : read(a.body, rows, offset); if (typeof r === 'string') return put('parser', {}, r);
  const last = s.versions.at(-1), lost = r.lost ?? [], old = last?.fields.facts;
  // A line that is not there this time is not a line that says nothing: what it said stands, and that it was not found is written down.
  if (r.fields.facts && old) for (const f of lost) if (old[f] !== undefined) { r.fields.facts[f] = old[f]; r.said[f] = last!.said[f]; }
  const moved = last ? changes(last.fields, r.fields) : [], read_ = new Set(moved.map((c) => r.where?.[c.field])), touched = s.marks && r.marks ? [...new Set([...Object.keys(s.marks), ...Object.keys(r.marks)])].filter((k) => s.marks![k] !== r.marks![k] && !read_.has(k)) : [];
  const base = !!last && s.readBy !== undefined && s.readBy !== s.policy.version, tags = { etag: a.etag, modified: a.modified, ...(typeof rows === 'function' ? { readBy: s.policy.version } : {}), ...(r.marks ? { marks: r.marks } : {}), ...(r.log ? { log: r.log } : {}) }, also = { ...(lost.length ? { lost } : {}), ...(touched.length ? { touched } : {}) }; if (last && !moved.length) return put('same', tags, undefined, also);
  const before = [...s.checks].reverse().find((c) => c.result === 'same' || c.result === 'new')?.at ?? null;
  return put('new', { ...tags, versions: [...s.versions, { n: (last?.n ?? 0) + 1, publishedAt: r.publishedAt, observedAt: at, knownAt: new Date(now).toISOString(), seenBefore: before, fields: r.fields, said: r.said, originId: s.policy.origin, ...(base ? { base } : {}) }] }, undefined, also);
}
const step = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export type Leaves = { zone: string; find: (html: string, day: string) => { key: string; topic: string; day: string; path: string; title: string }[] | string };
/** How far back it goes at the first look, and at most after a long silence. */
export const FIRST = 14, MOST_BACK = 60;
/**
 * What comes out every day under its own date (C161). The days since the last one read are read one by one, with their extra issues, so nothing is missed
 * because nobody came for a week. Today is read again until it is over. Where the way is cut, it goes on from there the next time.
 */
export async function leaf(s: Source, get: (s: Source, leaf?: string) => Promise<Answer>, l: Leaves, clock: () => number, until = Infinity): Promise<Source> {
  const seen = clock(), today = new Date(seen).toLocaleDateString('en-CA', { timeZone: l.zone }), first = step(today, s.upTo ? -MOST_BACK : -FIRST), facts: Record<string, string> = {}, said: Record<string, string> = {}; let upTo = s.upTo, bad: Answer | string | undefined, read_ = 0;
  days: for (let day = s.upTo && step(s.upTo, 1) > first ? step(s.upTo, 1) : first; day <= today; day = step(day, 1)) {
    for (const more of ['', ...(day < today ? ['M1', 'M2', 'M3', 'M4', 'M5'] : [])]) {
      if (clock() > until) break days; const a = await get(s, day.replaceAll('-', '') + more).catch((e): Answer => ({ ok: false, why: String((e as Error)?.message ?? e).slice(0, 120) }));
      // A day without an issue may still have an extra one.
      if (a.ok === false && a.why === '404') { if (more) break; continue; } if (a.ok !== true) { bad = a; break days; } const r = l.find(a.body, day); if (typeof r === 'string') { bad = r; break days; } read_++; for (const h of r) { facts[h.key] = ['', h.day, h.path, '', h.topic].join('|'); said[h.key] = h.title; }
    }
    if (day < today) upTo = day;
  }
  if (bad && upTo === s.upTo && !Object.keys(facts).length) return typeof bad === 'string' ? take(s, { ok: true, body: '' }, () => bad as string, seen, clock()) : take(s, bad, () => '', seen, clock());
  const old = s.versions.at(-1), keep = Object.fromEntries(Object.entries(old?.fields.facts ?? {}).filter(([, v]) => v.split('|')[1] > step(today, -400))), fresh = Object.keys(facts).some((k) => keep[k] !== facts[k]), out = take(s, { ok: true, body: '' }, () => ({ fields: { status: 'open', facts: { ...keep, ...facts } }, said: { ...old?.said, ...said }, publishedAt: null, where: {} }), seen, clock());
  return { ...(fresh || !old ? out : { ...out, versions: s.versions }), upTo, ...(bad || upTo !== step(today, -1) ? { wait: new Date(seen + 36e5 / 4).toISOString() } : {}) };
}
/** One round over what is due, one at a time. `get` is the only thing here that touches the world outside. `until` is when we have to be home. */
export async function round(all: { source: Source; rows: Rows | Reader | Leaves; offset?: string }[], get: (s: Source, leaf?: string) => Promise<Answer>, clock: () => number, most = 200, until = Infinity): Promise<Source[]> {
  const out: Source[] = []; let asked = 0; for (const { source, rows, offset } of all) {
    const d = due(source, clock()); if (d !== 'yes' || asked >= most || clock() > until) { out.push(source); continue; } asked++; if (typeof rows === 'object' && 'find' in rows) { out.push(await leaf(source, get, rows, clock, until)); continue; }
    const seen = clock(), a = await get(source).catch((e): Answer => ({ ok: false, why: String((e as Error)?.message ?? e).slice(0, 120) })); out.push(take(source, a, rows, seen, clock(), offset));
  } return out;
}
