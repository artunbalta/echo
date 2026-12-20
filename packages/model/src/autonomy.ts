import { actionType, canBeGranted } from '@forenod/taxonomy';
import { betaQuantile } from './math.ts';
import { specific, type Posterior } from './predict.ts';

export type Level = 'ask' | 'act_and_tell' | 'act_quietly';
export interface Bar {
  min: number;
  q: number;
  noRejectionIn: number;
  accuracy: number;
  accuracyOver: number;
  /** how many of the last answers must have had a sealed guess, so that being right means something */ sealed: number;
  days: number;
  shadowDays: number;
  shadowN: number;
  minP: number;
  quietAfter: number;
  afterRollback: number;
  breaker: number;
  breakerDays: number;
}
/** The rules for earning autonomy (spec 9.6). The same for everybody: whatever somebody did in the game, none of these gets smaller. */
export const BAR: Bar = {
  min: 30,
  q: 0.9,
  noRejectionIn: 10,
  accuracy: 0.9,
  accuracyOver: 30,
  sealed: 20,
  days: 3,
  shadowDays: 7,
  shadowN: 50,
  minP: 0.9,
  quietAfter: 100,
  afterRollback: 15,
  breaker: 2,
  breakerDays: 7,
};
export const LONGER: Pick<Bar, 'min' | 'q'> = { min: 60, q: 0.95 };
/** Handed over in one tool already: the record stands as the prior in the next one, so ten decisions there are enough (spec 12.8). */
export const NEXT_TOOL: Pick<Bar, 'min' | 'sealed' | 'accuracyOver' | 'days'> = {
  min: 10,
  sealed: 8,
  accuracyOver: 10,
  days: 1,
};
/** In a rehearsal folder the bar is lowered so the whole loop can be seen in minutes. It never counts anywhere else. */
export const REHEARSAL: Bar = {
  ...BAR,
  min: 4,
  q: 0.6,
  noRejectionIn: 3,
  accuracy: 0.5,
  accuracyOver: 4,
  sealed: 3,
  days: 1,
  shadowDays: 0,
  shadowN: 0,
  minP: 0.8,
  quietAfter: 6,
  afterRollback: 3,
};

/** What has happened with one type of action, oldest first. Real decisions only: never the game. */
export interface TypeRecord {
  type: string;
  ys: (0 | 1)[];
  hits: boolean[];
  days: string[];
  /** what the guesses are made from: the game leans on where it starts */ post: Posterior;
  /** the same answers with nothing out of the game in it */ plain: Posterior;
  level: Level;
  never?: boolean;
  rolledBackAt?: number;
  /** approvals in a row since the last rollback */ streakSince?: number;
  /** decisions since the grant */ since?: number;
  /** handed over already in another tool */ elsewhere?: boolean;
}
export interface Overall {
  firstAt: number | null;
  n: number;
  now: number;
  paused: boolean;
}
export type Need = {
  kind: 'decisions' | 'approvals' | 'days' | 'accuracy' | 'sealed' | 'sure' | 'shadow_days' | 'shadow_n';
  left: number;
};
export interface Standing {
  type: string;
  ready: boolean;
  next: Level | null;
  needs: Need[];
  q05: number;
}

export function standing(r: TypeRecord, o: Overall, bar: Bar = BAR): Standing {
  const a = actionType(r.type);
  const long = a.grantable === 'longer' && bar === BAR;
  const b = { ...bar, ...(long ? LONGER : {}), ...(r.elsewhere && bar === BAR ? NEXT_TOOL : {}) };
  const n = r.ys.length;
  // every rule about being sure is put to both readings: the game may hold an offer back, and never bring one forward
  const both = [r.post, r.plain];
  const q05 = Math.min(...both.map((p) => betaQuantile(0.05, ...p)));
  const needs: Need[] = [];
  const out = (next: Level | null): Standing => ({
    type: r.type,
    ready: !!next && !needs.length && !o.paused,
    next,
    needs,
    q05,
  });
  if (!canBeGranted(r.type) || r.never) return out(null);
  if (r.level === 'act_quietly') return out(null);
  if (r.level === 'act_and_tell') {
    const left = b.quietAfter - (r.since ?? 0);
    if (left > 0) needs.push({ kind: 'decisions', left });
    return out('act_quietly');
  }
  const days = o.firstAt === null ? 0 : Math.floor((o.now - o.firstAt) / 86_400_000);
  if (days < b.shadowDays) needs.push({ kind: 'shadow_days', left: b.shadowDays - days });
  if (o.n < b.shadowN) needs.push({ kind: 'shadow_n', left: b.shadowN - o.n });
  if (n < b.min) needs.push({ kind: 'decisions', left: b.min - n });
  const last = r.ys.slice(-b.noRejectionIn);
  const lastNo = last.lastIndexOf(0);
  if (lastNo >= 0) needs.push({ kind: 'approvals', left: b.noRejectionIn - (last.length - 1 - lastNo) });
  if (r.rolledBackAt !== undefined && (r.streakSince ?? 0) < b.afterRollback)
    needs.push({ kind: 'approvals', left: b.afterRollback - (r.streakSince ?? 0) });
  const seen = new Set(r.days).size;
  if (seen < b.days) needs.push({ kind: 'days', left: b.days - seen });
  const hits = r.hits.slice(-b.accuracyOver);
  if (n >= b.min && hits.length < b.sealed) needs.push({ kind: 'sealed', left: b.sealed - hits.length });
  if (hits.length && hits.filter(Boolean).length / hits.length < b.accuracy)
    needs.push({ kind: 'accuracy', left: 1 });
  // sure enough that the person says yes nearly always, and sure enough that the permission would really be used: one that asks every time is no offer
  const enough = (k: number): boolean =>
    both.every(([yes, no]) => {
      const post: Posterior = [yes + k, no];
      return (
        betaQuantile(0.05, ...post) >= b.q &&
        specific(r.type, post, { novelty: 'routine', reversibility: a.rev }) >= b.minP
      );
    });
  if (n >= b.min && !enough(0)) {
    // more yeses only ever make it surer, so the number still missing can be closed in on from both sides
    let [short, left] = [0, 400];
    while (left - short > 1) {
      const k = (short + left) >> 1;
      if (enough(k)) left = k;
      else short = k;
    }
    needs.push({ kind: 'sure', left });
  }
  return out('act_and_tell');
}
/** Two rollbacks inside a week stop everything until the person says otherwise. */
export const tripsBreaker = (rollbacks: number[], now: number, bar: Bar = BAR): boolean =>
  rollbacks.filter((t) => now - t <= bar.breakerDays * 86_400_000).length >= bar.breaker;
