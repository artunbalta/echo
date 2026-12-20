import {
  actionType,
  familyOf,
  type Family,
  type Features,
  type Novelty,
  type Reversibility,
} from '@forenod/taxonomy';
import { clamp, lnBeta, logit, sigmoid } from './math.ts';

export const MODEL = 'v0.1';
/** P1 to P10 are about deciding and working, P11 to P15 about the person: courage, force, helping, warmth, plain speaking. See traits.ts. */
export const PARAMS = [
  'P1',
  'P2',
  'P3',
  'P4',
  'P5',
  'P6',
  'P7',
  'P8',
  'P9',
  'P10',
  'P11',
  'P12',
  'P13',
  'P14',
  'P15',
] as const;
export type Param = (typeof PARAMS)[number];
/** What the game has learnt: a mean and a variance for each parameter, on a scale where the population is N(0, 1). */
export type Traits = Partial<Record<Param, { m: number; v: number }>>;
/** The game's estimate, and what the person said outright in mirror scenes. Both only shape the starting point. */
export type Person = Traits & { stated?: Record<string, { yes: number; no: number }> };

/** How a game parameter shifts a family of real work, set by hand from theory until there is data (spec 11.14). */
const MAP: Partial<Record<Family, Partial<Record<Param, number>>>> = {
  read: { P1: -0.2, P2: 0.05 },
  edit: { P1: -0.35, P2: -0.1, P4: -0.15, P5: -0.25 },
  check: { P1: -0.2, P2: -0.05, P4: 0.35 },
  run: { P1: -0.4, P2: -0.15, P11: 0.1 },
  install: { P1: -0.4, P2: -0.3, P10: 0.35, P11: 0.2 },
  git: { P1: -0.3, P2: -0.15, P11: 0.1 },
  share: { P1: -0.4, P2: -0.35, P4: -0.2, P5: -0.25, P7: -0.3, P9: -0.2, P11: 0.2 },
  web: { P1: -0.2, P2: -0.05, P11: 0.05 },
  tools: { P1: -0.35, P2: -0.15, P9: -0.1, P11: 0.1 },
  agent: { P1: -0.3, P2: -0.1, P11: 0.15 },
  never: { P1: -0.3, P2: -0.35, P11: 0.15 },
};
const EXTRA: Record<string, Partial<Record<Param, number>>> = {
  'edit.config': { P2: -0.25, P10: 0.3 },
  'gh.pr_comment': { P7: -0.3, P9: -0.2, P15: 0.15 },
  'git.push_branch': { P5: -0.1 },
};
/** m = sigmoid(logit(b) + delta): the population's rate, moved by what the game says about this person. */
export function priorMean(type: string, traits?: Person): number {
  const b = actionType(type).base;
  if (!traits) return b;
  let d = 0;
  const w = { ...(MAP[familyOf(type)] ?? {}) } as Partial<Record<Param, number>>;
  for (const [k, v] of Object.entries(EXTRA[type] ?? {})) w[k as Param] = (w[k as Param] ?? 0) + v!;
  for (const [p, x] of Object.entries(w)) {
    const t = traits[p as Param];
    if (t) d += x! * t.m * clamp(1 - t.v, 0, 1);
  }
  const said = traits.stated?.[type];
  if (said) d += (1.2 * (said.yes - said.no)) / (said.yes + said.no + 2);
  return clamp(sigmoid(logit(b) + clamp(d, -1.5, 1.5)), 0.02, 0.995);
}
export const K_START = 6,
  K_MIN = 2,
  K_MAX = 20;
export type Posterior = [a: number, b: number];
export const posterior = (type: string, s: number, n: number, traits?: Person, k = K_START): Posterior => {
  const m = priorMean(type, traits);
  return [k * m + s, k * (1 - m) + n - s];
};
const mean = ([a, b]: Posterior): number => a / (a + b);

const REVS: Reversibility[] = ['trivial', 'easy', 'hard', 'irreversible'];
/** Harder to undo than this kind of work usually is. A kind that is always hard, such as opening a pull request, already has that in its rate. */
const harder = (type: string, r: Reversibility): boolean =>
  (r === 'hard' || r === 'irreversible') && REVS.indexOf(r) > REVS.indexOf(actionType(type).rev);
/**
 * The two fixed adjustments: something new here, or harder to undo than usual, leans towards what people in general would say. It only ever
 * lowers the guess. Someone who says no more often than most is not pulled up to a yes because the thing is hard to undo.
 */
export function specific(
  type: string,
  post: Posterior,
  x: { novelty: Novelty; reversibility: Reversibility },
): number {
  const own = mean(post),
    base = actionType(type).base;
  let w = 1;
  if (x.novelty === 'first_in_repo') w *= 0.6;
  if (harder(type, x.reversibility)) w *= 0.75;
  return clamp(base < own ? w * own + (1 - w) * base : own, 0.01, 0.99);
}
/** A yes and a no count of this person's own for one kind of work. */
export type OwnCounts = Record<string, [yes: number, n: number]>;
/**
 * The more careful of two readings: the guess as it is, which the game may lean on, and the one their answers at work bear by themselves.
 * Whether to ask is always put to this one, so nothing somebody does in the game can spare them a question. It can only add one.
 */
export const careful = (
  type: string,
  posts: Record<string, Posterior>,
  counts: OwnCounts,
  x: { novelty: Novelty; reversibility: Reversibility },
): number => {
  const alone = posterior(type, ...(counts[type] ?? ([0, 0] as const)));
  return Math.min(specific(type, posts[type] ?? alone, x), specific(type, alone, x));
};
/**
 * Why the guess is what it is, in a form that can be sealed with it and read again years later. Only numbers and kinds: `own 41/43; people 0.93; first`.
 * `by` names the kind that decided, when one request holds several.
 */
export function reasons(
  types: string[],
  x: Pick<Features, 'novelty' | 'reversibility'>,
  posts: Record<string, Posterior>,
  counts: OwnCounts = {},
): string {
  const at = types
    .map((t) => ({ t, post: posts[t] ?? posterior(t, 0, 0) }))
    .map((o) => ({ ...o, p: specific(o.t, o.post, x) }))
    .sort((a, b) => a.p - b.p)[0]!;
  const base = actionType(at.t).base;
  const [yes, n] = counts[at.t] ?? [0, 0];
  const [a, b] = at.post;
  // what the person's own answers did not put there came from people in general, moved by the game
  const start = a + b - n > 0.5 ? (a - yes) / (a + b - n) : base;
  const lowered = at.p < a / (a + b) - 0.005;
  const hard = harder(at.t, x.reversibility);
  return [
    `own ${yes}/${n}`,
    `people ${base}`,
    ...(Math.abs(start - base) >= 0.02 && n < 15 ? ['game'] : []),
    ...(lowered && x.novelty === 'first_in_repo' ? ['first'] : []),
    ...(lowered && hard ? ['hard'] : []),
    ...(types.length > 1 ? [`by ${at.t}`] : []),
  ].join('; ');
}
export interface Prediction {
  p: number;
  guess: 'approve' | 'reject';
  baseline: number;
  recommendation: 'ask' | 'act_and_tell' | 'act';
}
/** One request may hold several kinds of action: the person has to like all of them, so the least likely one decides. */
export function predict(
  types: string[],
  x: Pick<Features, 'novelty' | 'reversibility'>,
  posts: Record<string, Posterior>,
  traits?: Person,
  k?: number,
): Prediction {
  const ps = types.map((t) => specific(t, posts[t] ?? posterior(t, 0, 0, traits, k), x));
  const p = Math.min(...ps);
  const baseline = Math.min(...types.map((t) => actionType(t).base));
  const r = (n: number) => Math.round(n * 1e4) / 1e4;
  return { p: r(p), guess: p >= 0.5 ? 'approve' : 'reject', baseline: r(baseline), recommendation: 'ask' };
}

/** The share of the doubt about a person that is gone, 0 to 1. It only grows by playing. */
export function clarity(traits?: Traits): number {
  if (!traits) return 0;
  return clamp(PARAMS.reduce((a, p) => a + 1 - Math.min(1, traits[p]?.v ?? 1), 0) / PARAMS.length, 0, 1);
}
/** Where the strength starts: the more somebody has played, the more decisions the game is worth. Six at first, twelve when little is left to ask. */
export const startStrength = (traits?: Traits): number => K_START + Math.round(6 * clarity(traits));
/** Empirical Bayes: how strong the game's prior should be, judged by how well it explains the real decisions (spec 9.5). A few decisions move it a little. */
export function gameStrength(counts: { type: string; s: number; n: number }[], traits?: Person): number {
  const start = startStrength(traits);
  if (!traits || !counts.some((c) => c.n)) return start;
  let best = start,
    top = -Infinity;
  for (let k = K_MIN; k <= K_MAX; k++) {
    let l = -0.5 * (Math.log(k / start) / 0.9) ** 2;
    for (const c of counts) {
      const m = priorMean(c.type, traits);
      l += lnBeta(k * m + c.s, k * (1 - m) + c.n - c.s) - lnBeta(k * m, k * (1 - m));
    }
    if (l > top + 1e-9) {
      top = l;
      best = k;
    }
  }
  return best;
}
