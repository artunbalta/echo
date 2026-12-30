import type { Profile } from './memory';
import { DAY, MIN_HISTORY, VERSION } from './personalWeek';
import { PROTOCOL, enrollment, measured, originalResult, type Mode } from './weekStudy';

export type Labels = {
  y: 0 | 1 | null;
  state: 'waiting' | 'reported' | 'missing';
  mature: boolean;
  changed: boolean | null;
  regret: boolean | null;
  displaced: boolean | null;
};
export type Facts = Labels & { id: string; day: number; hours: number; revised: boolean; useful?: boolean | null };
export type Guess = Facts & {
  mode: 'forecast';
  self: number;
  model: number;
  adaptive: number;
  calendar: number;
  base: number;
  rate: number;
  historyDays: number;
};
export type Offer = Facts & { mode: 'offer'; arm: 0 | 1; probability: 0.5; shown: boolean; used: boolean };
export type File = {
  protocol: typeof PROTOCOL;
  version: typeof VERSION;
  participant: string;
  mode: Mode;
  rows: (Guess | Offer)[];
};

/** Allow-list only. The filename and IDs never use the account ID or plan ID. */
export function extract(p: Profile, now: number): File | undefined {
  const e = enrollment(p);
  if (!e) return;
  const rows = measured(p).flatMap<Guess | Offer>(({ item, entry: x }) => {
    if (x.at > now || x.pair.version !== VERSION) return [];
    const outcome = originalResult(item.decision!, now);
    const a = outcome === undefined ? undefined : x.label;
    const mature = now >= x.due + 14 * DAY;
    const common: Facts = {
      id: x.event,
      day: x.day,
      hours: Math.ceil((x.due - x.at) / 3600000),
      mature,
      revised: item.decision!.created !== x.at,
      y: outcome === undefined ? null : outcome ? 1 : 0,
      state: outcome !== undefined ? 'reported' : mature ? 'missing' : 'waiting',
      changed: a?.changed ?? null,
      ...(e.mode === 'both' ? { useful: a?.useful ?? null } : {}),
      regret: a?.regret ?? null,
      displaced: a?.displaced ?? null,
    };
    if (x.mode === 'offer')
      return [
        {
          ...common,
          mode: 'offer',
          arm: x.arm,
          probability: x.probability,
          shown: x.shown !== undefined && x.shown <= now,
          used: x.used !== undefined && x.used <= now,
        },
      ];
    const r = x.pair.paths[x.pick];
    return [
      {
        ...common,
        mode: 'forecast',
        self: x.self,
        model: r.p,
        adaptive: r.adaptive,
        base: r.base,
        calendar: r.calendar,
        rate: r.rate,
        historyDays: x.pair.days,
      },
    ];
  });
  return { protocol: PROTOCOL, version: VERSION, participant: e.token, mode: e.mode, rows };
}
export const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
export const brier = (p: number, y: number) => (p - y) ** 2;
export const methods = ['self', 'model', 'adaptive', 'base', 'calendar', 'rate'] as const;
export type Method = (typeof methods)[number];
export function scoreboard(rows: Guess[]) {
  const paired = rows.filter((r) => r.y !== null);
  const scores = Object.fromEntries(methods.map((m) => [m, mean(paired.map((r) => brier(r[m], r.y!)))])) as Record<
    Method,
    number | null
  >;
  const bands = Array.from({ length: 5 }, (_, i) => {
    const sub = paired.filter((r) => Math.min(4, Math.floor(5 * r.model)) === i);
    return {
      lo: i / 5,
      hi: (i + 1) / 5,
      n: sub.length,
      said: mean(sub.map((r) => r.model)),
      observed: mean(sub.map((r) => r.y!)),
    };
  });
  // A user's own calibration, on exactly the same completed plans as the model.
  const calibration = paired.length
    ? {
        self: mean(paired.map((r) => r.self))!,
        model: mean(paired.map((r) => r.model))!,
        actual: mean(paired.map((r) => r.y!))!,
      }
    : undefined;
  return {
    calibration,
    paired: paired.length,
    waiting: rows.filter((r) => r.state === 'waiting').length,
    missing: rows.filter((r) => r.state === 'missing').length,
    experienced: paired.filter((r) => r.historyDays >= MIN_HISTORY).length,
    scores,
    bands,
  };
}
export function armStats(rows: Offer[], arm: 0 | 1) {
  const all = rows.filter((r) => r.arm === arm);
  const answered = all.filter((r) => r.y !== null);
  const yes = answered.filter((r) => r.y === 1).length;
  return {
    assigned: all.length,
    shown: all.filter((r) => r.shown).length,
    used: all.filter((r) => r.used).length,
    yes,
    answered: answered.length,
    waiting: all.filter((r) => r.state === 'waiting').length,
    missing: all.filter((r) => r.state === 'missing').length,
    observed: answered.length ? yes / answered.length : null,
  };
}
/** Extreme completions of the missing binary labels. This is a range for
 * observed group proportions, not a confidence interval. */
export function bounds(rows: Offer[]) {
  const a = armStats(rows, 0),
    b = armStats(rows, 1);
  if (!a.assigned || !b.assigned) return;
  const lo = (x: typeof a) => x.yes / x.assigned,
    hi = (x: typeof a) => 1 - (x.answered - x.yes) / x.assigned;
  return { low: lo(b) - hi(a), high: hi(b) - lo(a) };
}

// Four weeks per window. Keep both periods within one participant.
// Unanswered or immature plans never count as "no".
export function progress(rows: Guess[]) {
  const window = (start: number) => {
    const plans = rows.filter((r) => r.day >= start && r.day < start + 28 && r.mature);
    const scored = plans.filter((r) => r.y !== null);
    const rated = scored.filter((r) => typeof r.useful === 'boolean');
    const gain = (k: 'calendar' | 'self') => mean(scored.map((r) => brier(r[k], r.y!) - brier(r.model, r.y!)));
    return {
      plans: plans.length,
      paired: scored.length,
      history: mean(scored.map((r) => r.historyDays)),
      rated: rated.length,
      helpful: mean(rated.map((r) => Number(r.useful))),
      vsTime: gain('calendar'),
      vsSelf: gain('self'),
    };
  };
  const early = window(0),
    late = window(28);
  const ready = early.paired >= 3 && late.paired >= 3 && late.history! > early.history!;
  return {
    early,
    late,
    vsTime: ready ? late.vsTime! - early.vsTime! : null,
    vsSelf: ready ? late.vsSelf! - early.vsSelf! : null,
    helpful: ready && early.rated >= 3 && late.rated >= 3 ? late.helpful! - early.helpful! : null,
  };
}
