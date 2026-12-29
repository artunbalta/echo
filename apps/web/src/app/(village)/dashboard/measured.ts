/**
 * HOW THEY SLEEP AND WHERE THEIR WEEK GOES, OUT OF FILES THEY BRING THEMSELVES (C181). The file is read in the page and let go; what is left of it are the few numbers
 * below. They stay in this browser: not in the account, not before any reader, and gone on signing out. What is about health or about where somebody was is asked for on
 * its own each time, and taken back on its own.
 *
 * What they are for is small, because that is what there is evidence for. Sleep sets the hours a night the worlds start from and how rested the figure looks in the first
 * two weeks; it moves no chance (that would first have to be shown on thirty people, forward in time). Hours at work and the way there are only used where nobody told of
 * them, and only as hours of a week. No mood is read out of either.
 */
import { either } from './tongue';
const DAY = 864e5;

export type Sleep = { at: number; /** The last ninety nights, hours each; null where nothing was measured. The newest is last. */ nights: (number | null)[] };
export type Place = { at: number; weeks: number; /** Days a week at work, hours a week there, minutes there one way, nights away in four weeks. */ days?: number; hours?: number; road?: number; away: number };
export type Measured = { sleep?: Sleep; place?: Place };
export const NIGHTS_KEPT = 90, /** Fewer nights than this say nothing. */ LEAST_NIGHTS = 14;

// ── kept in this browser ──────────────────────────────────────────────────────────────
const AT = 'forenod.desk.1.olcum';
export function measured(): Measured | null { try { const x = JSON.parse(globalThis.localStorage?.getItem(AT) ?? 'null') as Measured | null; return x && (x.sleep || x.place) ? x : null; } catch { return null; } }
export function measure(to: Measured): Measured | null { const { sleep, place } = { ...measured(), ...to }, x = { ...(sleep ? { sleep } : {}), ...(place ? { place } : {}) }; try { if (sleep || place) localStorage.setItem(AT, JSON.stringify(x)); else localStorage.removeItem(AT); } catch { return null; } return x; }

// ── sleep ─────────────────────────────────────────────────────────────────────────────
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length, one = (x: number) => Math.round(x * 10) / 10;
/** Their own usual over the last four measured weeks, and the last seven nights against it. Null where there is too little, or it is long ago. */
export function slept(m: Measured | null | undefined, now: number): { usual: number; lately?: number; nights: number } | null {
  const s = m?.sleep; if (!s || now - s.at > 120 * DAY) return null; const has = (x: (number | null)[]) => x.filter((h): h is number => h !== null), month = has(s.nights.slice(-28)), week = has(s.nights.slice(-7)); if (month.length < LEAST_NIGHTS) return null;
  return { usual: one(mean(month)), nights: month.length, ...(week.length >= 4 && now - s.at < 7 * DAY ? { lately: one(mean(week)) } : {}) };
}
type Span = [number, number];
/** "2026-12-01 23:40:11 +0300": the moment, and which evening it belongs to by the clock on their own wall. A night runs from noon to noon. */
export function moment(s: string): { t: number; night: number } | null {
  const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d) ([+-])(\d\d)(\d\d)$/.exec(s); if (!m) return null; const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), off = (m[7] === '-' ? -1 : 1) * (+m[8] * 60 + +m[9]) * 6e4; return { t: wall - off, night: Math.floor((wall - DAY / 2) / DAY) };
}
/** Reads the export line by line, however long it is: only stretches somebody was asleep in, "in bed" and "awake" are neither. */
export class Nights {
  private rest = ''; private at = new Map<number, Span[]>(); seen = 0;
  constructor(private now: number) {}
  push(text: string) {
    const all = this.rest + text, end = all.lastIndexOf('\n'); if (end < 0) { this.rest = all.length > 1e6 ? '' : all; return; } this.rest = all.slice(end + 1);
    for (let i = all.indexOf('SleepAnalysis"'); i >= 0 && i < end; i = all.indexOf('SleepAnalysis"', i + 14)) {
      const to = all.indexOf('\n', i), line = all.slice(i, to < 0 ? end : to), value = /value="([^"]*)"/.exec(line)?.[1] ?? ''; this.seen++; if (!value.includes('Asleep')) continue;
      const a = moment(/startDate="([^"]*)"/.exec(line)?.[1] ?? ''), b = moment(/endDate="([^"]*)"/.exec(line)?.[1] ?? ''); if (!a || !b || b.t <= a.t || b.t - a.t > DAY || a.t < this.now - (NIGHTS_KEPT + 2) * DAY || b.t > this.now + DAY) continue;
      this.at.set(a.night, [...(this.at.get(a.night) ?? []), [a.t, b.t]]);
    }
  }
  /** Two devices saw the same night: what overlaps is one stretch. Under two hours it was not worn, over sixteen it is no night. */
  done(): Sleep | null {
    this.push('\n'); if (!this.at.size) return null; const last = Math.max(...this.at.keys()), hours = new Map<number, number>();
    for (const [night, spans] of this.at) { let sum = 0, end = -Infinity; for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) { sum += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); } const h = sum / 36e5; if (h >= 2 && h <= 16) hours.set(night, one(h)); }
    return hours.size ? { at: (last + 1.5) * DAY, nights: Array.from({ length: NIGHTS_KEPT }, (_, i) => hours.get(last - NIGHTS_KEPT + 1 + i) ?? null) } : null;
  }
}
/** The archive the phone makes, or the file inside it. It is never held whole. */
export async function sleepFrom(file: File, now: number, tell?: (part: number) => void): Promise<Sleep | null> {
  const nights = new Nights(now), words = new TextDecoder(), stream = file.stream().getReader(); let gone = 0, found = !/\.zip$/i.test(file.name), wrong: Error | undefined;
  const take = (b: Uint8Array, end: boolean) => nights.push(words.decode(b, { stream: !end })); let feed: (b: Uint8Array, end: boolean) => void = take;
  if (!found) {
    const { Unzip, UnzipInflate } = await import('fflate'), box = new Unzip((f) => { /* The file has another name in every language. */ if (!/\.xml$/i.test(f.name)) return; found = true; f.ondata = (e, b, end) => { if (e) wrong = e; else take(b, end); }; f.start(); });
    box.register(UnzipInflate); feed = (b, end) => box.push(b, end);
  }
  for (;;) { const { value, done } = await stream.read(); if (done) { feed(new Uint8Array(0), true); break; } feed(value, false); if (wrong) throw wrong; gone += value.length; tell?.(gone / file.size); }
  if (!found) throw Error(either('There is no health record in the archive. Choose the ZIP file just as the phone gave it.', 'Arşivde sağlık kaydı yok. Telefonun verdiği ZIP dosyasını olduğu gibi seç.')); return nights.done();
}

// ── where the week goes ───────────────────────────────────────────────────────────────
type Stay = { a: number; b: number; at: 'ev' | 'is' | 'baska' };
/** The shapes the same file has on Android, on an iPhone and before 2024. Of a place only this is taken: home, work or neither. */
export function stays(json: unknown): Stay[] {
  const root = json as Record<string, unknown>, list = (Array.isArray(json) ? json : ((root?.semanticSegments ?? root?.timelineObjects) as unknown[])) ?? [], out: Stay[] = [];
  for (const x of list as Record<string, never>[]) {
    const old = x.placeVisit as { location?: { semanticType?: string }; duration?: { startTimestamp?: string; endTimestamp?: string } } | undefined, v = x.visit as { hierarchyLevel?: number | string; topCandidate?: { semanticType?: string } } | undefined; if (!old && !v) continue; if (v && Number(v.hierarchyLevel ?? 0) > 0) continue;
    const a = Date.parse(String(old?.duration?.startTimestamp ?? x.startTime)), b = Date.parse(String(old?.duration?.endTimestamp ?? x.endTime)), kind = String(old?.location?.semanticType ?? v?.topCandidate?.semanticType ?? '').toUpperCase(); if (b > a) out.push({ a, b, at: kind.includes('HOME') ? 'ev' : kind.includes('WORK') ? 'is' : 'baska' });
  }
  return out.sort((x, y) => x.a - y.a);
}
/** The last twelve weeks of it as four numbers. */
export function placeFrom(json: unknown): Place | null {
  const all = stays(json), last = all.at(-1)?.b; if (!last) return null; const from = last - 84 * DAY, near = all.filter((s) => s.b > from), home = near.filter((s) => s.at === 'ev'), work = near.filter((s) => s.at === 'is'); if (!home.length) return null;
  const weeks = Math.max(1, Math.round((last - Math.max(from, near[0].a)) / (7 * DAY))), days = new Set(work.map((s) => new Date(s.a).toDateString())).size, hours = work.reduce((n, s) => n + (s.b - Math.max(s.a, from)) / 36e5, 0), roads: number[] = [];
  near.forEach((s, i) => { const n = near[i + 1]; if (n && s.at === 'ev' && n.at === 'is' && n.a - s.b > 0 && n.a - s.b < 3 * 36e5) roads.push((n.a - s.b) / 6e4); });
  // A night away is one they are seen somewhere else in at three in the morning; a night nobody saw is not one.
  let away = 0; for (let d = 1; d <= 28; d++) { const t = new Date(last - d * DAY).setHours(3, 0, 0, 0), s = near.find((x) => x.a <= t && x.b >= t); if (s && s.at !== 'ev') away++; }
  return { at: last, weeks, away, ...(weeks >= 2 && days / weeks >= 0.5 ? { days: one(days / weeks), hours: Math.round(hours / weeks) } : {}), ...(roads.length >= 4 ? { road: Math.round(roads.sort((a, b) => a - b)[roads.length >> 1]) } : {}) };
}
/** What was measured of a week, where nobody told of it and it is not long ago. */
export function weekOf(m: Measured | null | undefined, now: number): { hours?: number; road?: number } { const x = m?.place; return !x || now - x.at > 120 * DAY ? {} : { ...(x.hours && x.hours >= 8 ? { hours: Math.min(80, x.hours) } : {}), ...(x.road ? { road: Math.min(150, x.road) } : {}) }; }
