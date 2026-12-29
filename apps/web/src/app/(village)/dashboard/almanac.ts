/**
 * WHAT ANOTHER CALENDAR HOLDS, AND NOTHING MORE OF IT (C181). It is read in the page. Of an entry are kept its name, when it begins and ends, whether it comes again and
 * whether it was called off, ninety days back and a hundred and eighty on. Who was asked to it, where it is, what was written into it and its links are let go before
 * anything is shown: those people were not asked. An entry says that something was planned, never that it happened.
 */
import { REMOVED } from './hinges';
import type { Draft } from './imports';
import { lower, type Item, type Profile } from './memory';

export const DAY = 864e5, BACK = 90, ON = 180, /** So many are shown. */ MOST = 250;
/** An entry as it was found: every time it stands on within the window. */
export type Entry = { id: string; title: string; times: number[]; /** How long it lasts. */ long: number; whole: boolean; off: boolean };

// ── what is not ticked for them ───────────────────────────────────────────────────────
/** Health, faith, politics, unions and the law, in the languages people here write in. Beginnings of words; what ends in "." is a whole word. */
const words = () => `doktor|hastane|klinik|muayene|dişçi|diş.|terap|psikolo|psikiyatr|tahlil|ameliyat|ilaç|aşı.|mr.|emar|röntgen|ultrason|hamile|gebelik|jinekolo|diyetisyen|fizyoter|kemoterap|aa toplantı|namaz|cuma.|cami.|camii|kilise|sinagog|cemevi|ayin|oruç|iftar|umre|hac.|kuran|kur'an|miting|seçim|sendika|grev.|eylem.|avukat|dava.|duruşma|mahkeme|noter|icra.|boşanma|karakol|savcı
|doctor|dr.|gp.|dentist|hospital|clinic|therap|psych|surgery|surgeon|mri.|ct scan|x-ray|ultrasound|blood test|vaccin|pregnan|antenatal|prenatal|fertility|ivf.|chemo|rehab|counsel|aa meeting|church|mosque|synagogue|temple.|mass.|bible|quran|prayer|ramadan|worship|sermon|confession|rally|protest|canvass|election|caucus|labour party|union meeting|union.|strike.|lawyer|attorney|solicitor|court.|hearing.|divorce|custody|police|probation|immigration
|arzt|zahnarzt|krankenhaus|klinik|kirche|moschee|gottesdienst|gewerkschaft|streik|anwalt|gericht|wahl.|médecin|dentiste|hôpital|clinique|église|mosquée|messe.|syndicat|grève|avocat|tribunal|élection|médico|doctor|hospital|iglesia|mezquita|misa.|sindicato|huelga|abogad|juzgado|elecciones|medico|ospedale|chiesa|sindacato|sciopero|avvocato`.split('|').map((x) => lower(x.trim())).filter(Boolean);
let hard: RegExp | undefined;
const HARD = () => (hard ??= new RegExp('(?<![\\p{L}\\p{N}])(?:' + words().map((x) => (x.endsWith('.') ? x.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])' : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('|') + ')', 'u'));
/** Whether its name may say something of them that is nobody's business: then it is theirs to tick. */
export const shy = (title: string): boolean => HARD().test(lower(title));

// ── reading one ───────────────────────────────────────────────────────────────────────
/** An address in a name is an address all the same. */
const bare = (s: string) => s.replace(/https?:\/\/\S+|\S+@\S+\.\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
/** A file of the kind every calendar gives, unfolded: what comes again stands on each of its days, and one day of it that was called off is not among them. */
export async function entries(body: string, now: number): Promise<Entry[]> {
  const { default: ICAL } = await import('ical.js'), from = now - BACK * DAY, to = now + ON * DAY, read = ICAL.parse(body) as unknown[], out: Entry[] = [];
  for (const one of (Array.isArray(read[0]) ? read : [read]) as unknown[][]) {
    const root = new ICAL.Component(one as never), all = root.getAllSubcomponents('vevent'), kin = new Map<string, typeof all>(); for (const c of all) { const id = String(c.getFirstPropertyValue('uid') ?? out.length + '.' + kin.size); kin.set(id, [...(kin.get(id) ?? []), c]); }
    for (const [id, list] of kin) {
      const parts = list.filter((c) => c.getFirstPropertyValue('recurrence-id')), whole = list.filter((c) => !parts.includes(c)), off = (c: (typeof all)[number]) => String(c.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED';
      const put = (e: InstanceType<typeof ICAL.Event>, name: string, times: number[], gone: boolean) => { const start = e.startDate, long = Math.max(0, (e.endDate?.toJSDate().getTime() ?? 0) - start.toJSDate().getTime()), title = bare(e.summary ?? ''); if (times.length && title) out.push({ id: name, title, times: times.sort((a, b) => a - b), long, whole: start.isDate, off: gone }); };
      if (!whole.length) { parts.forEach((c, i) => { const e = new ICAL.Event(c), t = +e.startDate.toJSDate(); if (t >= from && t < to) put(e, id + '.' + i, [t], off(c)); }); continue; }
      const main = whole.at(-1)!, e = new ICAL.Event(main); if (!e.startDate) continue;
      if (!e.isRecurring()) { const t = +e.startDate.toJSDate(); if (t >= from && t < to) put(e, id, [t], off(main)); continue; }
      for (const c of parts) e.relateException(c); const times: number[] = [], it = e.iterator();
      for (let n = 0, x = it.next(); x && n < 12_000; n++, x = it.next()) { if (+x.toJSDate() > to + 31 * DAY) break; const at = e.getOccurrenceDetails(x), t = +at.startDate.toJSDate(); if (t >= from && t < to && !off(at.item.component)) times.push(t); }
      put(e, id, times, off(main));
    }
  }
  return out;
}
type Row = { id: string; recurringEventId?: string; summary?: string; status?: string; eventType?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } };
/** The same out of what Google answers: it was asked for nothing else (`FIELDS`). */
export const FIELDS = 'nextPageToken,items(id,recurringEventId,summary,status,eventType,start,end)';
export function rows(list: Row[], now: number): Entry[] {
  const at = (x?: { dateTime?: string; date?: string }) => (x?.dateTime ? Date.parse(x.dateTime) : x?.date ? +new Date(x.date + 'T00:00:00') : NaN), by = new Map<string, Row[]>();
  for (const r of list) if (r.summary && r.eventType !== 'workingLocation' && at(r.start) >= now - BACK * DAY && at(r.start) < now + ON * DAY) by.set(r.recurringEventId ?? r.id, [...(by.get(r.recurringEventId ?? r.id) ?? []), r]);
  return [...by].flatMap(([id, all]) => { const up = all.filter((r) => r.status !== 'cancelled'), use = up.length ? up : all, one = use[0], title = bare(one.summary!); return title ? [{ id, title, times: use.map((r) => at(r.start)).sort((a, b) => a - b), long: Math.max(0, (at(one.end) || 0) - at(one.start)), whole: !one.start?.dateTime, off: !up.length }] : []; });
}
/** How often it comes, in words. */
export function rhythm(times: number[]): string {
  if (times.length < 2) return ''; const gaps = times.slice(1).map((t, i) => (t - times[i]) / DAY).sort((a, b) => a - b), g = gaps[gaps.length >> 1];
  return g <= 1.6 ? 'her gün' : g <= 5 ? 'haftada birkaç gün' : g <= 9 ? 'her hafta' : g <= 17 ? 'iki haftada bir' : g <= 45 ? 'her ay' : 'arada bir';
}
/** As they are shown before anything is kept: what is still to come first, then the latest. */
export function shown(list: Entry[], now: number): Draft[] {
  const next = (e: Entry) => e.times.find((t) => t > now - 36e5) ?? e.times.at(-1)!;
  return list.map((e) => ({ e, t: next(e) })).sort((a, b) => Number(b.t > now) - Number(a.t > now) || (a.t > now ? a.t - b.t : b.t - a.t)).slice(0, MOST).map(({ e, t }): Draft => {
    const every = rhythm(e.times); return { title: e.title, text: e.off ? 'İptal edildi' : every ? every[0].toLocaleUpperCase('tr-TR') + every.slice(1) : 'Takvim kaydı', at: new Date(t).toISOString(), external: e.id, ...(e.long && !e.whole ? { long: Math.round(e.long / 6e4) } : {}), ...(e.times.length > 1 ? { times: e.times } : {}), ...(e.whole ? { whole: true as const } : {}), ...(e.off ? { off: true as const } : {}), ...(shy(e.title) ? { shy: true as const } : {}) };
  });
}

// ── what it is good for ───────────────────────────────────────────────────────────────
const mine = (p: Profile) => p.items.filter((n) => n.src === 'Takvim' && !n.filled && !!n.external);
/** Hours a week above their own usual that are taken already, from this week on. A week that looks empty is only not filled in yet, so nothing is ever given back. */
export function booked(p: Profile, now: number, weeks = 26): number[] | undefined {
  const sum = new Map<number, number>(); for (const n of mine(p)) { if (n.whole || n.state === 'olmadi' || !n.long || n.long > 720) continue; for (const t of n.times ?? [Date.parse(n.at)]) { const w = Math.floor((t - now) / (7 * DAY)); sum.set(w, (sum.get(w) ?? 0) + n.long / 60); } }
  const past = Array.from({ length: 12 }, (_, i) => sum.get(-1 - i) ?? 0); if (past.filter((h) => h > 0).length < 6) return undefined; const usual = past.reduce((a, b) => a + b, 0) / past.length;
  const out = Array.from({ length: weeks }, (_, w) => Math.min(20, Math.max(0, (sum.get(w) ?? 0) - usual))); return out.some((h) => h >= 1) ? out : undefined;
}
/** The calendar as the reader of the months is given it: a line each, what is near first. */
export function calendarLines(p: Profile, now: number, most = 60): { id: string; line: string }[] {
  const t = (n: Item) => n.times?.find((x) => x > now - 36e5) ?? n.times?.at(-1) ?? Date.parse(n.at), day = (x: number) => new Date(x).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  return mine(p).filter((n) => t(n) > now - 45 * DAY && t(n) < now + 200 * DAY).sort((a, b) => Math.abs(t(a) - now) - Math.abs(t(b) - now)).slice(0, most).sort((a, b) => t(a) - t(b)).map((n) => ({ id: n.id, line: `${day(t(n))}: ${n.title}${n.times ? ', ' + rhythm(n.times) : ''}${n.state === 'olmadi' ? ', iptal edildi' : ''}` }));
}
/** All of it taken back with what was worked out from it: an open end that rests on nothing else is gone and its envelope is void, and what was read with it is read again. */
export function withoutCalendar(p: Profile, now: number): Profile {
  const out = new Set(mine(p).map((n) => n.id)); if (!out.size) return p; const h = p.hinges, alone = (h?.list ?? []).filter((x) => x.on.length > 0 && x.on.every((q) => out.has(q.page))).map((x) => x.id), touched = alone.length > 0 || !!h?.list.some((x) => x.on.some((q) => out.has(q.page)));
  return { ...p, items: p.items.filter((n) => !out.has(n.id)).map((n) => (n.links.some((l) => out.has(l)) ? { ...n, links: n.links.filter((l) => !out.has(l)) } : n)), ...(alone.length ? { deaf: { ...p.deaf, ...Object.fromEntries(alone.map((id) => [REMOVED + id, now])) } } : {}), ...(h ? { hinges: { ...h, of: '', list: h.list.filter((x) => !alone.includes(x.id)).map((x) => ({ ...x, on: x.on.filter((q) => !out.has(q.page)) })), ...(touched ? { life: undefined, kit: undefined, lived: undefined } : {}) } } : {}) };
}
