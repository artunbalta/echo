/**
 * What a game is (C138). Each is a task from a published study, played as a game: one goal said in a line, choices that
 * cost something either way, partners and odds that answer, many short rounds that are never quite the same, and at the
 * end what was done, in two or three plain facts. Never a trait, a type or a bar of somebody.
 *
 * The rules are pure: everything left to chance is rolled when a game starts, from its seed, so the same seed and the
 * same answers give the same game. A clock is the page's (`ms`); the rules only say how long it runs and what its running
 * out means.
 *
 * THE VILLAGE'S QUESTIONS. Where a game's choice is one the village asks too (the fisher's bet, the raft lent or not, the
 * boats that all point one way), it asks that moment with that moment's verbs (`@echo/brain` game.ts): the network's
 * guess is sealed before, and the answer learned after, where the village would learn it. No new kind and no new verb:
 * the shared network stays as it is until the ten are counted. A game with no such question (the towers, the lanterns,
 * the sorting) asks nothing of the network yet; it is still played, and still says what was done.
 */

export type Two = readonly [en: string, tr: string];

/** Where a game is put on the page: chance and time, other people, and the mind's own work. */
export type Family = 'chance' | 'others' | 'mind';

/** One of the village's moments that a game asks. */
export interface Moment {
  /** A kind of the planet's (`@echo/brain` kinds), and the verbs its answers use, in the moment's order. */
  kind: string;
  verbs: readonly string[];
  /** Where doing nothing is an answer: how long there is to begin something, seconds. */
  within?: number;
  /** How each verb is said in the line after an answer ('' for nothing). */
  said: Readonly<Record<string, Two>>;
}

export interface Answer {
  say: Two;
  /**
   * At an asking step, the verb this answer is ('' for nothing begun, only in a moment with `within`). Undefined or null:
   * this answer decides nothing of the village's.
   */
  verb?: string | null;
  /** A key besides its number. */
  key?: string;
  /** Not a button and no key: only the clock gives it. */
  hide?: boolean;
}

export interface Ask {
  /** None: nothing to do but wait for the clock. */
  answers: readonly Answer[];
  /** One of the village's questions begins here: the network's guess is sealed now, before anything can be answered. */
  asks?: boolean;
  /** Which of the game's `moments` it asks: 0 unless said. */
  moment?: number;
  /** The picture takes the answers (a tap on a card, a peg, a lantern, a slider): no buttons are drawn. Keys still work. */
  board?: boolean;
  /** A clock, milliseconds; when it runs out, answer `timeout` is given (or, with no answers, the game goes on). */
  ms?: number;
  timeout?: number;
}

export type GameId =
  | 'balloon'
  | 'lakes'
  | 'boxes'
  | 'orchard'
  | 'trust'
  | 'field'
  | 'split'
  | 'boats'
  | 'race'
  | 'towers'
  | 'lanterns'
  | 'sorting'
  | 'stop';

export interface Rules<S> {
  id: GameId;
  family: Family;
  name: Two;
  /** The one line of words a game has: its goal. */
  line: Two;
  /** The study it is taken from, in one short line: the task's name and who made it. */
  from: Two;
  /** What the study's task is known to show, in one plain line, for the end. Never a claim about this person. */
  looks: Two;
  /** How it is played where the picture takes the answers: one short line, by thumb and by keys. */
  keys?: Two;
  /** The picture draws the score itself, so the corner does not. */
  scoreDrawn?: boolean;
  /** The village's moments it asks, if any. */
  moments: readonly Moment[];
  /** Say only whether it was called, never what was done or guessed. */
  quiet?: boolean;
  start(seed: number): S;
  ask(s: S): Ask | null;
  /** `ms`: how long since the question was put, for a game whose clock is part of it. */
  answer(s: S, i: number, ms?: number): S;
  /**
   * A choice of the village's that began at an asking step and ends in this move (`before` → `after`, by answer `i`):
   * its verb ('' for nothing begun), null where it ended with nothing to learn (a balloon burst before it was clear how
   * far they would go), undefined where nothing ended. Without it, the asking step's own answer is the choice.
   */
  decided?(before: S, after: S, i: number): string | null | undefined;
  /** Null: the game keeps no score. */
  points(s: S): number | null;
  /** How far it has come: done, of. */
  progress(s: S): readonly [number, number];
  /** What was done, two or three plain facts read off the end. Numbers only as counted here. */
  saw(s: S): readonly Two[];
  /** What the sheet of all games shows of it: a moment that says what the game is. Its start, unless said. */
  poster?(): S;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyRules = Rules<any>;

/** Mulberry32: the same as `@echo/brain`'s dice. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
export const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
export const shuffle = <T>(r: () => number, list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};
/** A normal draw (Box–Muller). */
export const normal = (r: () => number, mean = 0, sd = 1) =>
  mean + sd * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
/** Rounded for a sentence: one decimal under ten, whole above. */
export const say1 = (x: number) =>
  Math.abs(x) < 10 ? String(Math.round(x * 10) / 10) : String(Math.round(x));
/** The same, as Turkish writes a decimal: with a comma. */
export const tr1 = (x: number) => say1(x).replace('.', ',');

export const wait = (ms: number): Ask => ({ answers: [], ms });
export const a = (en: string, tr: string, verb?: string | null, key?: string): Answer => ({
  say: [en, tr],
  verb,
  key,
});

/**
 * The answer a key gives, or -1. A key an answer names for itself comes first. Otherwise the digits are places in the
 * row of buttons, 1 the first, unless an answer names a digit for itself: where the buttons say 0, 2, 4, 6, 8 and 10,
 * "4" is the one that says 4, and a digit no button says gives nothing.
 */
export function answerOf(ask: Ask, key: string): number {
  const shown = ask.answers.map((x, i) => [x, i] as const).filter(([x]) => !x.hide);
  const by = shown.find(([x]) => x.key === key);
  if (by) return by[1];
  const named = shown.some(([x]) => x.key !== undefined && /^\d$/.test(x.key)),
    n = Number(key);
  if (!ask.board && !named && /^\d$/.test(key) && n >= 1 && n <= shown.length) return shown[n - 1]![1];
  if (!ask.board && shown.length === 2 && key === 'ArrowLeft') return shown[0]![1];
  if (!ask.board && shown.length === 2 && key === 'ArrowRight') return shown[1]![1];
  return -1;
}
