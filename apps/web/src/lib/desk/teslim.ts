/**
 * WHEN A DELIVERY IS DONE (C163). Whose hours go to what on which working day, counted and not guessed: whole minutes, one step a working
 * day, no model and no chance in it. The same plan always gives the same days. What nobody said stays unknown and is never taken for none.
 */

/** "2027-01-11" */
export type Day = string;
/** Minutes of the day, from and to. */
export type Stretch = [number, number];
/** Time that is not there: whole days, some hours of them, or so many minutes wherever in the day. Why is never kept. */
export interface Shut { day: Day; /** The last day of it. */ to?: Day; from?: number; till?: number; min?: number }
export interface Hand {
  id: string; /** Minutes a working day that they can give; null where nobody said. */ min: number | null;
  /** The hours they work, where they said. */ open?: Stretch; /** Weekdays they do not work, Sunday being 0. */ off?: number[]; shut?: Shut[];
  /** Minutes a day for one delivery only. */ share?: Record<string, number>; /** The team they are counted in: their minutes are the team's, and not on top of them. */ in?: string; /** An hour of them. */ rate?: number;
}
export interface Job {
  id: string; deal: string; /** Nobody where it only waits for an answer; two of them where they sit down together. */ hands: string[]; /** Of each of them. */ min: number;
  /** Working days it waits, and takes nobody's hours. */ wait?: number; after?: string[]; /** Done in one go or not at all. */ whole?: boolean;
  /** The class it is in, the smaller the sooner. */ rank?: number; due?: Day; /** When it was asked for. */ at?: number; /** Not before this day. */ from?: Day; /** On this day and no other. */ on?: Day; off?: boolean;
}
export interface Plan { start: Day; /** Weekdays nobody works. */ weekend?: number[]; holidays?: Day[]; hands: Hand[]; jobs: Job[]; /** Money that leaves the till, apart from anybody's hours. */ spend?: { deal: string; sum: number }[] }

export type Wrong = { kind: 'dongu'; jobs: string[] } | { kind: 'eksik'; job: string; after: string } | { kind: 'takvim'; job: string; day: Day };
export type Used = { n: number; hand: string; job: string; deal: string; min: number };
export interface Run {
  wrong: Wrong[]; /** The working days that were counted, the first being number 1. */ days: Day[]; used: Used[];
  /** The number of the working day each was begun and done on, and what is left of it. */ jobs: Record<string, { from?: number; to?: number; left: number }>;
}
export interface End { /** The working day it is done on, 0 where nothing of it is left; not there where that cannot be said. */ n?: number; day?: Day; /** Whose hours nobody said. */ unknown: string[]; /** Work nobody was named for. */ nobody: string[]; /** Minutes of it that are not done. */ left: number; min: number; /** What the hours cost, where everybody's is known, and what leaves the till. */ hours?: number; spent: number }

const HORIZON = 260;
const at = (d: Day) => { const [y, m, n] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, n)); };
export const plus = (d: Day, n: number): Day => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const weekday = (d: Day): number => at(d).getUTCDay();
export const works = (p: Pick<Plan, 'weekend' | 'holidays'>, d: Day) => !(p.weekend ?? [0, 6]).includes(weekday(d)) && !p.holidays?.includes(d);
/** The nth working day of it. */
export function nth(p: Pick<Plan, 'start' | 'weekend' | 'holidays'>, n: number): Day { let d = p.start; for (let k = 0, i = 0; i < 4000; i++, d = plus(d, 1)) if (works(p, d) && ++k === n) return d; return d; }
/** Working days from one day to another, both counted. */
export function between(p: Pick<Plan, 'weekend' | 'holidays'>, a: Day, b: Day): number { let n = 0; for (let d = a, i = 0; d <= b && i < 4000; d = plus(d, 1), i++) if (works(p, d)) n++; return n; }

/** Times that overlap are one time. */
export function union(all: Stretch[]): Stretch[] { const out: Stretch[] = []; for (const [a, b] of all.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { const last = out[out.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); } return out; }
const MORNING = 540;
/** The stretches of a day somebody can give: what they said, less what is shut. Where their hours were not said, what is shut is taken off what they give. */
export function free(h: Hand, d: Day): Stretch[] {
  if (h.min === null || h.off?.includes(weekday(d))) return [];
  const shut = (h.shut ?? []).filter((s) => d >= s.day && d <= (s.to ?? s.day)); if (shut.some((s) => s.min === undefined && s.from === undefined)) return [];
  const closed = union(shut.flatMap((s): Stretch[] => (s.from === undefined ? [] : [[s.from, s.till ?? 1440]]))), lost = shut.reduce((n, s) => n + (s.min ?? 0), 0);
  const [from, till] = h.open ?? [MORNING, 1440], gone = closed.reduce((n, [a, b]) => n + b - a, 0); let room = Math.max(0, h.open ? h.min - lost : h.min - gone - lost); const out: Stretch[] = [];
  for (let a = from; room > 0 && a < till; ) { const c = closed.find(([x, y]) => y > a && x < till), b = Math.min(till, c ? Math.max(a, c[0]) : till, a + room); if (b > a) { out.push([a, b]); room -= b - a; } if (!c || b < c[0]) break; a = c[1]; }
  return out;
}
const long = (s: Stretch[]) => s.reduce((n, [a, b]) => n + b - a, 0);
/** The first time all of them have so long in one go. */
function together(all: Stretch[][], min: number): number | undefined { for (const a of all.flat().map((s) => s[0]).sort((x, y) => x - y)) if (all.every((s) => s.some(([x, y]) => x <= a && y - a >= min))) return a; return undefined; }
const without = (s: Stretch[], a: number, b: number): Stretch[] => s.flatMap(([x, y]): Stretch[] => (b <= x || a >= y ? [[x, y]] : ([[x, a], [b, y]] as Stretch[]).filter(([p, q]) => q > p)));

/** What is wrong with a plan before a day of it is counted: a ring of work waiting for itself, work that waits for something that is not there, a day that is no working day. */
export function check(p: Plan): Wrong[] {
  const live = new Map(p.jobs.filter((j) => !j.off).map((j) => [j.id, j])), out: Wrong[] = [], state = new Map<string, 1 | 2>(), path: string[] = [];
  const go = (id: string) => { if (state.get(id) === 2) return; if (state.get(id) === 1) { const ring = path.slice(path.indexOf(id)); if (!out.some((w) => w.kind === 'dongu' && ring.every((x) => w.jobs.includes(x)))) out.push({ kind: 'dongu', jobs: [...ring].sort() }); return; } state.set(id, 1); path.push(id); for (const a of live.get(id)?.after ?? []) if (live.has(a)) go(a); path.pop(); state.set(id, 2); };
  for (const id of live.keys()) go(id);
  for (const j of live.values()) {
    for (const a of j.after ?? []) if (!p.jobs.some((x) => x.id === a)) out.push({ kind: 'eksik', job: j.id, after: a });
    if (j.on && (j.on < p.start || !works(p, j.on) || j.hands.some((h) => { const x = p.hands.find((y) => y.id === h); return !!x && x.min !== null && !free(x, j.on!).length; }))) out.push({ kind: 'takvim', job: j.id, day: j.on });
  }
  return out;
}

/** Day by day until everything that can be done is done. */
export function run(p: Plan): Run {
  const wrong = check(p), hands = new Map(p.hands.map((h) => [h.id, h])), jobs = [...new Map(p.jobs.filter((j) => !j.off).map((j) => [j.id, j])).values()], out: Run = { wrong, days: [], used: [], jobs: Object.fromEntries(jobs.map((j) => [j.id, { left: j.wait ? 0 : j.min * Math.max(1, j.hands.length) }])) };
  if (wrong.some((w) => w.kind === 'dongu')) return out;
  const off = new Set(p.jobs.filter((j) => j.off).map((j) => j.id)), bad = new Set(wrong.flatMap((w) => (w.kind === 'dongu' ? w.jobs : [w.job]))), done = new Map<string, number>(), entered = new Map<string, number>(), waited = new Map<string, number>(), rest = new Map(jobs.map((j) => [j.id, j.min]));
  const none = (j: Job) => !j.wait && !j.min, known = (j: Job) => !bad.has(j.id) && (none(j) || !!j.wait || (j.hands.length > 0 && j.hands.every((h) => { const x = hands.get(h); return !!x && (x.min !== null || x.share?.[j.deal] !== undefined); })));
  // What cannot be counted holds up what waits for it, and nothing else.
  const can = new Set<string>(); for (let more = true; more; ) { more = false; for (const j of jobs) if (!can.has(j.id) && known(j) && (j.after ?? []).every((a) => off.has(a) || can.has(a))) { can.add(j.id); more = true; } }
  const before = (j: Job) => (j.after ?? []).filter((a) => !off.has(a)), ready = (j: Job, n: number) => before(j).every((a) => (done.get(a) ?? Infinity) < n);
  for (let n = 1, d = nth(p, 1); n <= HORIZON && [...can].some((id) => !done.has(id)); n++, d = nth({ ...p, start: plus(d, 1) }, 1)) {
    out.days.push(d);
    for (let more = true; more; ) { more = false; for (const j of jobs) if (can.has(j.id) && none(j) && !done.has(j.id) && ready(j, n)) { done.set(j.id, Math.max(0, ...before(j).map((a) => done.get(a)!))); more = true; } }
    // Somebody who only said what they give to each delivery gives that much in all.
    const time = new Map(p.hands.map((h) => [h.id, free(h.min === null && h.share ? { ...h, min: Object.values(h.share).reduce((a, b) => a + b, 0) } : h, d)])), room = new Map([...time].map(([id, s]) => [id, long(s)])), parts = new Map<string, number>();
    const team = (h: string) => { const up: string[] = []; for (let x = hands.get(h)?.in; x && !up.includes(x); x = hands.get(x)?.in) if (hands.get(x) && hands.get(x)!.min !== null) up.push(x); return up; };
    const part = (h: string, deal: string) => { const s = hands.get(h)!.share?.[deal]; return s === undefined ? Infinity : s - (parts.get(h + '\n' + deal) ?? 0); }, most = (h: string, deal: string) => Math.max(0, Math.min(room.get(h)!, part(h, deal), ...team(h).map((t) => room.get(t)!)));
    const spend = (h: string, j: Job, a: number, min: number) => { time.set(h, without(time.get(h)!, a, a + min)); for (const x of [h, ...team(h)]) room.set(x, room.get(x)! - min); parts.set(h + '\n' + j.deal, (parts.get(h + '\n' + j.deal) ?? 0) + min); out.used.push({ n, hand: h, job: j.id, deal: j.deal, min }); };
    const queue = jobs.filter((j) => can.has(j.id) && !done.has(j.id) && ready(j, n) && (!j.from || j.from <= d) && (!j.on || j.on === d)); for (const j of queue) if (!entered.has(j.id)) entered.set(j.id, n);
    queue.sort((a, b) => (a.rank ?? 5) - (b.rank ?? 5) || (a.due ?? '9').localeCompare(b.due ?? '9') || entered.get(a.id)! - entered.get(b.id)! || (a.at ?? 0) - (b.at ?? 0) || (a.id < b.id ? -1 : 1));
    for (const j of queue) {
      const it = out.jobs[j.id];
      if (j.wait) { it.from ??= n; const w = (waited.get(j.id) ?? 0) + 1; waited.set(j.id, w); if (w >= j.wait) { done.set(j.id, n); it.to = n; } continue; }
      if (j.whole || j.hands.length > 1) { const needs = new Map<string, number>(); for (const h of j.hands) for (const x of [h, ...team(h)]) needs.set(x, (needs.get(x) ?? 0) + j.min); const a = j.hands.every((h) => part(h, j.deal) >= j.min) && [...needs].every(([x, m]) => room.get(x)! >= m) ? together(j.hands.map((h) => time.get(h)!), j.min) : undefined; if (a === undefined) continue; for (const h of j.hands) spend(h, j, a, j.min); rest.set(j.id, 0); it.from = n; }
      else { let m = Math.min(rest.get(j.id)!, most(j.hands[0], j.deal)); if (!m) continue; it.from ??= n; rest.set(j.id, rest.get(j.id)! - m); const all = [...time.get(j.hands[0])!]; let whole = 0; for (const [a, b] of all) { const x = Math.min(m, b - a); if (!x) break; time.set(j.hands[0], without(time.get(j.hands[0])!, a, a + x)); m -= x; whole += x; } for (const x of [j.hands[0], ...team(j.hands[0])]) room.set(x, room.get(x)! - whole); parts.set(j.hands[0] + '\n' + j.deal, (parts.get(j.hands[0] + '\n' + j.deal) ?? 0) + whole); out.used.push({ n, hand: j.hands[0], job: j.id, deal: j.deal, min: whole }); }
      it.left = rest.get(j.id)! * Math.max(1, j.hands.length); if (!rest.get(j.id)) { done.set(j.id, n); it.to = n; }
    }
  }
  for (const [id, n] of done) out.jobs[id].to ??= n;
  return out;
}
/** When one delivery is done, and what it takes. A delivery is done when the last of its work is, what has to be accepted included. */
export function end(p: Plan, r: Run, deal: string): End {
  const jobs = p.jobs.filter((j) => j.deal === deal && !j.off), to = jobs.map((j) => r.jobs[j.id]?.to), n = jobs.length && to.every((x) => x !== undefined) ? Math.max(...(to as number[])) : undefined, used = r.used.filter((u) => u.deal === deal), spent = (p.spend ?? []).filter((s) => s.deal === deal).reduce((a, s) => a + s.sum, 0);
  const rate = (h: string) => p.hands.find((x) => x.id === h)?.rate, all = [...new Set(jobs.filter((j) => j.min && !j.wait).flatMap((j) => j.hands))];
  return {
    ...(n !== undefined ? { n, day: r.days[n - 1] ?? p.start } : {}), unknown: all.filter((h) => { const x = p.hands.find((y) => y.id === h); return !x || (x.min === null && x.share?.[deal] === undefined); }), nobody: jobs.filter((j) => j.min && !j.wait && !j.hands.length).map((j) => j.id),
    left: jobs.reduce((s, j) => s + (r.jobs[j.id]?.left ?? 0), 0), min: jobs.reduce((s, j) => s + (j.wait ? 0 : j.min * Math.max(1, j.hands.length)), 0), ...(all.length && all.every((h) => rate(h) !== undefined) ? { hours: used.reduce((s, u) => s + (u.min * rate(u.hand)!) / 60, 0) } : {}), spent,
  };
}
/** What stood in somebody's queue, what came in, what was done and what was called off; what is left is always the rest of it. */
export function load(p: Plan, r: Run, hand: string, n = r.days.length): { start: number; came: number; done: number; off: number; end: number } {
  const own = p.jobs.filter((j) => j.hands.includes(hand) && !j.wait), late = (j: Job) => !!j.from && j.from > p.start, day = r.days[n - 1] ?? p.start, start = own.filter((j) => !late(j)).reduce((s, j) => s + j.min, 0), came = own.filter((j) => late(j) && j.from! <= day).reduce((s, j) => s + j.min, 0), done = r.used.filter((u) => u.hand === hand && u.n <= n).reduce((s, u) => s + u.min, 0), off = own.filter((j) => j.off && (!late(j) || j.from! <= day)).reduce((s, j) => s + j.min, 0);
  return { start, came, done, off, end: start + came - done - off };
}

// ─── One thing changed at a time ─────────────────────────────────────────────────────────────
/** Something that may happen. One that hangs on another is drawn only where that one went the way it says, and does not happen otherwise. */
export interface Cause { id: string; p: number; given?: { of: string; is: boolean } }
export type World = { on: Record<string, boolean>; p: number };
/** Every way it can go, each with its weight. They are all counted, none is drawn. */
export function worlds(causes: Cause[]): World[] { return causes.reduce<World[]>((all, c) => all.flatMap((w) => { const p = c.given && !!w.on[c.given.of] !== c.given.is ? 0 : c.p; return [{ on: { ...w.on, [c.id]: false }, p: w.p * (1 - p) }, { on: { ...w.on, [c.id]: true }, p: w.p * p }]; }).filter((w) => w.p > 0), [{ on: {}, p: 1 }]); }
/** What a branch changes in the plan, and what happens in it whichever branch it is. */
export type Change = { when?: Record<string, boolean>; add?: Job[]; drop?: string[]; job?: Partial<Job> & { id: string }; hand?: Partial<Hand> & { id: string }; /** So many minutes of somebody are gone on the nth working day. */ take?: { hand: string; n: number; min: number }; spend?: { deal: string; sum: number } };
export const changed = (p: Plan, all: Change[], on: Record<string, boolean> = {}): Plan => all.filter((c) => Object.entries(c.when ?? {}).every(([k, v]) => !!on[k] === v)).reduce<Plan>((q, c) => ({
  ...q, spend: c.spend ? [...(q.spend ?? []), c.spend] : q.spend,
  hands: q.hands.map((h) => ({ ...h, ...(c.hand?.id === h.id ? c.hand : {}), ...(c.take?.hand === h.id ? { shut: [...(h.shut ?? []), { day: nth(q, c.take.n), min: c.take.min }] } : {}) })),
  jobs: [...q.jobs.filter((j) => !c.drop?.includes(j.id)).map((j) => (c.job?.id === j.id ? { ...j, ...c.job } : j)), ...(c.add ?? [])],
}), p);
export interface Branch { id: string; changes: Change[] }
export interface Odds { id: string; /** The share of all the ways it can go in which it is done by the day. */ onTime: number; mean: number; /** The first working day by which nine in ten are done. */ most: { n: number; day: Day }; cost: number }
/** Only where the weights are known: every branch goes through the very same worlds. */
export function odds(p: Plan, branches: Branch[], happens: Change[], causes: Cause[], deal: string, due: Day): Odds[] {
  const all = worlds(causes);
  return branches.map((b) => { const ends = all.map((w) => { const q = changed(p, [...b.changes, ...happens], w.on), e = end(q, run(q), deal); return { p: w.p, n: e.n ?? Infinity, day: e.day, cost: (e.hours ?? 0) + e.spent }; }), sum = (f: (e: (typeof ends)[number]) => number) => ends.reduce((s, e) => s + e.p * f(e), 0), by = [...ends].sort((x, y) => x.n - y.n); let k = 0, i = 0; while (i < by.length - 1 && (k += by[i].p) < 0.9 - 1e-9) i++; return { id: b.id, onTime: sum((e) => (e.day && e.day <= due ? 1 : 0)), mean: sum((e) => e.n), most: { n: by[i].n, day: nth(p, by[i].n) }, cost: sum((e) => e.cost) }; });
}

// ─── What the day hangs on ───────────────────────────────────────────────────────────────────
const ends = (p: Plan, deal: string) => end(p, run(p), deal), inTime = (p: Plan, deal: string, due: Day) => { const d = ends(p, deal).day; return !!d && d <= due; };
/** How much longer each piece of the work may take before the day is missed; the tightest first. */
export function spare(p: Plan, deal: string, due: Day, step = 30, most = 1200): { job: string; min: number }[] {
  if (!inTime(p, deal, due)) return [];
  return p.jobs.filter((j) => j.deal === deal && !j.off && j.min && !j.wait).map((j) => { let m = 0; while (m < most && inTime(changed(p, [{ job: { id: j.id, min: j.min + m + step } }]), deal, due)) m += step; return { job: j.id, min: m }; }).sort((a, b) => a.min - b.min);
}
/** The least that would make the day after all: how long a day of somebody, or how much less of the work. */
export function enough(p: Plan, deal: string, due: Day, step = 30): { hand: { id: string; min: number }[]; job: { id: string; min: number }[] } {
  if (inTime(p, deal, due)) return { hand: [], job: [] }; const jobs = p.jobs.filter((j) => j.deal === deal && !j.off && j.min && !j.wait);
  const hand = [...new Set(jobs.flatMap((j) => j.hands))].flatMap((id) => { const h = p.hands.find((x) => x.id === id); if (!h || h.min === null) return []; for (let m = h.min + step; m <= Math.max(480, h.min); m += step) if (inTime(changed(p, [{ hand: { id, min: m, ...(h.share?.[deal] !== undefined ? { share: { ...h.share, [deal]: h.share[deal] + m - h.min } } : {}) } }]), deal, due)) return [{ id, min: m }]; return []; });
  const job = jobs.flatMap((j) => { for (let m = step; m < j.min; m += step) if (inTime(changed(p, [{ job: { id: j.id, min: j.min - m } }]), deal, due)) return [{ id: j.id, min: m }]; return []; });
  return { hand: hand.sort((a, b) => a.min - b.min), job: job.sort((a, b) => a.min - b.min) };
}
/** Working days each piece of it holds the delivery up; the most first. */
export function holds(p: Plan, deal: string): { job: string; days: number }[] {
  const n = ends(p, deal).n; if (!n) return [];
  return p.jobs.filter((j) => j.deal === deal && !j.off && (j.min || j.wait)).map((j) => ({ job: j.id, days: n - (ends(changed(p, [{ job: { id: j.id, min: 0, wait: 0 } }]), deal).n ?? 0) })).filter((x) => x.days > 0).sort((a, b) => b.days - a.days);
}
