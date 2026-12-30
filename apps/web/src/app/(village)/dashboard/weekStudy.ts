/**
 * The two protocols are separate and opt-in. Neither grants permission to send
 * data outside the desk. Only draw after an ordinary calendar save is valid.
 */
import type { Item, Profile } from './memory';
import {
  duration,
  fits,
  labelTime,
  schedule,
  simulate,
  stamp,
  suggest,
  type Block,
  type Branch,
  type Decision,
  type Draft,
} from './decision';
import { challenge, DAY, type Pair } from './personalWeek';
import { either as t } from './tongue';

export const PROTOCOL = 'weekly-pilot-1' as const;
export type Mode = 'forecast' | 'offer' | 'both';
export type Enrollment = { at: number; protocol: typeof PROTOCOL } & (
  { mode: Mode; token: string; last?: number } | { mode: 'off' }
);
export type Entry = {
  token: string;
  event: string;
  at: number;
  due: number;
  goal: string;
  pick: Branch;
  pair: Pair;
  day: number;
  label?: { at: number; onTime: boolean; changed?: boolean; useful?: boolean; regret?: boolean; displaced?: boolean };
} & (
  | { mode: 'forecast'; self: number }
  | {
      mode: 'offer';
      arm: 0 | 1;
      probability: 0.5;
      extra: Block;
      shown?: number;
      used?: number;
    }
);
export type Request = { token: string; lowRisk: true; mode?: 'forecast' | 'offer'; self?: number };
export type PlanInput = { draft: Draft; pick: Branch; block: Block; id: string; review: number; existing?: Decision };
const randomID = () => crypto.randomUUID();

export function enrollment(p: Profile) {
  const e = p.weekStudy;
  return e && e.mode !== 'off' && e.protocol === PROTOCOL && e.at > (p.wiped ?? 0) ? e : undefined;
}
export function joinStudy(p: Profile, mode: Mode, at: number, token: string = randomID()): Profile {
  if (enrollment(p) || at <= (p.weekStudy?.at ?? 0) || at <= (p.wiped ?? 0)) return p;
  return { ...p, weekStudy: { mode, at, token, protocol: PROTOCOL } };
}
export function stopStudy(p: Profile, at: number): Profile {
  return cleanStudy({ ...p, weekStudy: { at: Math.max(at, (p.weekStudy?.at ?? 0) + 1), mode: 'off', protocol: PROTOCOL } });
}
// A withdrawal survives an old copy syncing later. The calendar and ordinary
// outcomes are theirs; removing the study erases the extra research fields.
export function cleanStudy(p: Profile): Profile {
  const e = enrollment(p);
  const items = p.items.map((n) => {
    const d = n.decision;
    if (!d?.study || (e && e.token === d.study.token && (e.mode === 'both' || e.mode === d.study.mode))) return n;
    const { study: _, ...keep } = d;
    if (keep.outcome) {
      const { displaced, regret, original, ...rest } = keep.outcome;
      keep.outcome = rest;
    }
    return { ...n, decision: keep };
  });
  return items.some((n, i) => n !== p.items[i]) ? { ...p, items } : p;
}
export function mergedEnrollment(a: Profile, b: Profile) {
  const wiped = Math.max(a.wiped ?? 0, b.wiped ?? 0);
  const all = [a.weekStudy, b.weekStudy].filter((x): x is Enrollment => !!x && x.at > wiped);
  const latest = all.sort((x, y) => y.at - x.at || Number(y.mode === 'off') - Number(x.mode === 'off'))[0];
  if (!latest || latest.mode === 'off') return latest;
  const last = Math.max(...all.map((x) => (x.mode !== 'off' && x.token === latest.token ? (x.last ?? 0) : 0)));
  return last ? { ...latest, last } : latest;
}
export function mergeEntry(preferred: Item, other: Item): Item {
  const d = preferred.decision,
    x = d?.study,
    y = other.decision?.study;
  if (!d || !x || !y || x.event !== y.event || x.token !== y.token || x.mode !== y.mode) return preferred;
  // Sync the latest ordinary correction but the *first* study answer.
  const label = !x.label || (y.label && y.label.at < x.label.at) ? y.label : x.label;
  const first = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.min(a, b));
  const study =
    x.mode === 'offer' && y.mode === 'offer'
      ? { ...x, label, shown: first(x.shown, y.shown), used: first(x.used, y.used) }
      : { ...x, label };
  return { ...preferred, decision: { ...d, study } };
}

export function measured(p: Profile) {
  const e = enrollment(p);
  return p.items
    .flatMap((n) => {
      const x = n.decision?.study;
      return x && e && (e.mode === 'both' || x.mode === e.mode) && x.token === e.token ? [{ item: n, entry: x }] : [];
    })
    .sort((a, b) => a.entry.at - b.entry.at);
}

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export type Reason = 'off' | 'revision' | 'window' | 'repeat' | 'today' | 'overlap' | 'noRoom' | 'notReady';
export type Opportunity = { reason: Reason } | { mode: 'forecast' } | { mode: 'offer'; extra: Block };

// Experimental card offers a SECOND short block. Both groups see the same
// day, duration, action, channel, availability and standard reminder.
export function opportunity(p: Profile, i: PlanInput, now: number, requested?: Request['mode']): Opportunity {
  const e = enrollment(p);
  if (!e || e.at > now) return { reason: 'off' };
  if (i.existing || p.items.some((n) => n.id === i.id)) return { reason: 'revision' };
  const { draft: d, block: b, pick } = i;
  if (!d.goal.trim() || !Number.isFinite(d.due) || !Number.isFinite(i.review)) return { reason: 'notReady' };
  const horizon = d.due - now;
  if (horizon < 3600000 || horizon > 7 * DAY || i.review < d.due || i.review > d.due + 7 * DAY) return { reason: 'window' };
  const prior = measured(p);
  if (
    prior.some(
      ({ entry: x, item: n }) =>
        (normalize(x.goal) === normalize(d.goal) && Math.abs(d.due - x.due) < 7 * DAY) ||
        (d.due === x.due && d.sources.some((id) => n.decision!.draft.sources.includes(id))),
    )
  )
    return { reason: 'repeat' };

  const mode = e.mode === 'both' ? requested : e.mode;
  if ((requested && mode !== requested) || (mode !== 'forecast' && mode !== 'offer')) return { reason: 'notReady' };
  if (e.mode === 'both' && prior.some(({ entry: x }) => x.due > now && x.mode !== mode)) return { reason: 'overlap' };
  if (mode === 'forecast') return { mode: 'forecast' };
  if (e.last && (now - e.last < DAY || stamp(now).slice(0, 10) === stamp(e.last).slice(0, 10))) return { reason: 'today' };
  if (prior.some(({ entry: x }) => x.due > now)) return { reason: 'overlap' };
  const r = simulate(p, d, now).results[pick];
  if (!fits(r.slots, b) || !Number.isInteger(b.minutes)) return { reason: 'notReady' };
  const minutes = Math.min(90, d.need - b.minutes, r.available - b.minutes);
  if (minutes < 30) return { reason: 'noRoom' };
  const earliest = b.start + (b.minutes + 15) * 60000;
  const extra = suggest(
    r.slots.map((w) => ({ ...w, start: Math.max(w.start, earliest) })),
    minutes,
  );
  return extra && extra.minutes >= 30 ? { mode: 'offer', extra } : { reason: 'noRoom' };
}

const flip = (): 0 | 1 => (crypto.getRandomValues(new Uint8Array(1))[0] & 1) as 0 | 1;
export function savePlan(current: Profile, i: PlanInput, now: number, request?: Request, coin = flip): Profile | undefined {
  const old = current.items.find((n) => n.id === i.id)?.decision;
  if (i.existing && (!old || old.created !== i.existing.created || old.outcome)) return;
  const p = i.existing ? { ...current, items: current.items.filter((n) => n.id !== i.id) } : current;
  const next = schedule(p, i.draft, i.pick, i.block, now, i.id, i.review);
  if (!next) return;
  const d = next.items[0].decision!;
  if (old?.study && i.existing) {
    if (request || old.study.due <= now || i.review < old.study.due) return;
    // An accepted follow-up block must not outlive a revised deadline.
    if (current.items.some((n) => n.extraFor === i.id && Date.parse(n.at) + (n.long ?? 60) * 60000 > d.draft.due)) return;
    d.study = old.study;
    return next;
  }
  if (!request) return next;
  const e = enrollment(p),
    o = opportunity(current, i, now, request.mode);
  if (
    request.lowRisk !== true ||
    !e ||
    e.token !== request.token ||
    'reason' in o ||
    (e.mode !== 'both' && o.mode !== e.mode)
  )
    return;
  const common = {
    token: e.token,
    event: randomID(),
    at: now,
    day: Math.floor((now - e.at) / DAY),
    due: d.draft.due,
    goal: d.draft.goal.trim(),
    pick: d.pick,
    pair: challenge(p, d.contexts!, now, i.id),
  };
  if (o.mode === 'forecast') {
    const self = request.self;
    if (self === undefined || !Number.isFinite(self) || self < 0 || self > 1) return;
    d.study = { ...common, mode: 'forecast', self };
  } else {
    const arm = coin();
    if (arm !== 1 && arm !== 0) return;
    d.study = { ...common, mode: 'offer', arm, probability: 0.5, extra: o.extra };
    next.weekStudy = { ...e, last: now };
  }
  return next;
}

export function targetChanged(d: Decision) {
  const x = d.study;
  return !!x && (x.goal !== d.draft.goal.trim() || x.due !== d.draft.due);
}
export function originalResult(d: Decision, now: number): boolean | undefined {
  const x = d.study,
    a = x?.label;
  if (!x || !a || !(x.at < x.due && x.due <= a.at && a.at <= now && a.at <= x.due + 14 * DAY)) return;
  return typeof a.onTime === 'boolean' ? a.onTime : undefined;
}
export function extraFits(p: Profile, id: string, now: number) {
  const n = p.items.find((n) => n.id === id),
    d = n?.decision,
    x = d?.study;
  if (
    !d ||
    !x ||
    x.mode !== 'offer' ||
    x.used ||
    x.token !== enrollment(p)?.token ||
    d.created !== x.at ||
    d.outcome ||
    x.extra.start < now ||
    p.items.some((i) => i.extraFor === id)
  )
    return false;
  const r = simulate(p, d.draft, now).results[d.pick];
  return fits(r.slots, x.extra) && x.extra.minutes <= r.available;
}
export function offerText(d: Decision, minutes: number) {
  const x = d.study;
  if (x?.mode !== 'offer') return '';
  if (x.arm === 0)
    return t(
      'Your work block is saved. Review your schedule and decide whether you want another session before the deadline.',
      'Çalışma bloğun kaydedildi. Takvimini gözden geçirip son tarihten önce ikinci bir oturum isteyip istemediğine karar ver.',
    );
  const left = d.draft.need - minutes,
    after = left - x.extra.minutes;
  return t(
    'After your first block, ' +
      duration(left) +
      ' of work remains. A second block would bring that down to ' +
      duration(after) +
      '.',
    'İlk bloktan sonra ' +
      duration(left) +
      ' iş kalıyor. İkinci blokla kalan süreyi ' +
      duration(after) +
      ' seviyesine indirebilirsin.',
  );
}
export function offerEvent(p: Profile, id: string, event: string, at: number, action: 'shown' | 'use'): Profile {
  const n = p.items.find((i) => i.id === id),
    d = n?.decision,
    x = d?.study;
  if (!n || !d || !x || x.mode !== 'offer' || x.event !== event || x.at > at || !extraFits(p, id, at)) return p;
  if (action === 'shown' && x.shown !== undefined) return p;
  const study = { ...x, shown: x.shown ?? at, ...(action === 'use' ? { used: at } : {}) };
  const items = p.items.map((i) => (i === n ? { ...n, decision: { ...d, study } } : i));
  if (action === 'use') {
    items.unshift({
      id: 'extra-' + id,
      kind: 'events',
      src: 'El ile',
      title: n.title,
      at: new Date(x.extra.start).toISOString(),
      long: x.extra.minutes,
      links: ['me'],
      extraFor: id,
      text: t('Second work block', 'İkinci çalışma bloğu') + ' · ' + labelTime(x.extra.start),
    });
  }
  return { ...p, items };
}
