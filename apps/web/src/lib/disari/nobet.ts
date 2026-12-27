/**
 * THE WATCH (C160). Nobody keeps a clock for it: when somebody opens their desk and a page is due, it is looked at after they have been answered, once for
 * everybody. Where nobody comes for days nothing is looked at, and those days stay visible as a gap; afterwards there is one look and not all the
 * ones that were missed. What was seen is one file for all, with nothing of anybody's in it.
 */
import type { Source } from '@/app/(village)/dashboard/outside';
import { door, type Net, type Spent } from './getir';
import { LIST, stands, under, type Watched } from './izin';
import { due, round } from './kaynak';

export type Kept = { sources: Source[]; spent: Spent };
/** `read` gives nothing where nothing was kept yet and throws where it could not be read: then nobody goes out, or what was seen before would be written over. */
export interface Store { read(): Promise<Kept | null>; write(k: Kept): Promise<void>; /** Whether this round is ours. */ turn(now: number): Promise<boolean> }
export const none = (): Kept => ({ sources: [], spent: { day: '', asked: 0, bytes: 0 } });
/** What may be looked at and is due. */
export const waiting = (all: Source[], now: number): Source[] => all.filter((s) => due(s, now) === 'yes' && stands(s, all, now));

/** One place after another, so that nobody is asked twice running where others can be asked in between; what comes out daily is last, for it can take long. */
const spread = (l: Source[]) => { const n = new Map<string, number>(); return l.map((s) => { const k = n.get(s.policy.origin) ?? 0; n.set(s.policy.origin, k + 1); return { s, k: k + (s.policy.daily ? 1e3 : 0) }; }).sort((a, b) => a.k - b.k).map((x) => x.s); };
export async function look(store: Store, net: Net, clock: () => number, list: Watched[] = LIST, stay = 42_000): Promise<Kept | null> {
  if (!(await store.turn(clock()))) return null;
  const was = (await store.read()) ?? none(), spent = { ...was.spent }, get = door(net, spent, clock), by = new Map(list.map((w) => [w.policy.sourceId, w])); const until = clock() + stay; let all = under(was.sources, list);
  const go = async (some: Source[]) => { const l = await round(spread(some).map((s) => ({ source: s, rows: (({ leaves, read }) => leaves ?? read!)(by.get(s.policy.sourceId)!) })), get, clock, 200, until), seen = new Map(l.map((s) => [s.policy.sourceId, s])); all = all.map((s) => seen.get(s.policy.sourceId) ?? s); };
  // The leave first. What rests on it is looked at only if it still stands after that, and what comes out daily waits for both.
  const later = (s: Source) => !!s.policy.rests?.length || !!s.policy.daily; await go(waiting(all, clock()).filter((s) => !later(s))); await go(waiting(all, clock()).filter(later));
  const k = { sources: all, spent }; await store.write(k); return k;
}
const YEAR = 400 * 864e5;
/** What goes to the desks: the last few versions, the last few looks, and of the list of changes only the last year's. */
export function lean(all: Source[], now: number): Source[] {
  const since = new Date(now - YEAR).toISOString().slice(0, 10), trim = (o: Record<string, string> | undefined, keep: (k: string) => boolean) => o && Object.fromEntries(Object.entries(o).filter(([k]) => keep(k)));
  return all.map(({ marks: _, etag: _e, modified: _m, ...s }) => ({
    ...s, checks: s.checks.slice(-60), ...(s.log ? { log: s.log.filter((l) => Date.parse(l.at) > now - YEAR) } : {}),
    versions: s.versions.slice(-6).map((v) => { const f = v.fields.facts, recent = (k: string) => !k.startsWith('duyuru.') || (f?.[k]?.split('|')[1] ?? '') >= since; return { ...v, fields: { ...v.fields, ...(f ? { facts: trim(f, recent)! } : {}) }, said: trim(v.said, recent)! }; }),
  }));
}
