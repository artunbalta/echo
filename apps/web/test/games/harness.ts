/**
 * Somebody playing a game (C138), for the games' tests: `choose` picks among the answers shown (or says how long it took,
 * `[i, ms]`); a clock that runs out gives its own answer. What the village would learn is kept as the page keeps it.
 */
import type { AnyRules, Ask } from '../../src/components/games/core';

export interface Step {
  ask: Ask;
  i: number;
}
export interface Played {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s: any;
  steps: Step[];
  /** Each choice of the village's that ended: the moment asked, and its verb ('' nothing, null nothing to learn). */
  decisions: { moment: number; verb: string | null }[];
  over: boolean;
}

/** The answers a hand can give now: those that are not the clock's alone. */
export const shown = (ask: Ask) => ask.answers.map((_, j) => j).filter((j) => !ask.answers[j]!.hide);

export function play(
  g: AnyRules,
  seed: number,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  choose: (ask: Ask, s: any, k: number) => number | readonly [number, number],
  most = 20_000,
): Played {
  let s = g.start(seed);
  const steps: Step[] = [],
    decisions: Played['decisions'] = [];
  let open: number | null = null;
  for (let k = 0; k < most; k++) {
    const ask = g.ask(s);
    if (!ask) return { s, steps, decisions, over: true };
    let i: number,
      ms = 600;
    if (!ask.answers.length) i = ask.timeout ?? -1;
    else {
      const c = choose(ask, s, k),
        [want, took] = typeof c === 'number' ? [c, 600] : c;
      const can = shown(ask);
      i = can.includes(want) || want === ask.timeout ? want : (ask.timeout ?? can[0]!);
      ms = took;
    }
    if (ask.asks) open = ask.moment ?? 0;
    const next = g.answer(s, i, ms);
    const verb = g.decided ? g.decided(s, next, i) : ask.asks ? (ask.answers[i]?.verb ?? null) : undefined;
    if (verb !== undefined && open !== null) {
      decisions.push({ moment: open, verb });
      open = null;
    }
    steps.push({ ask, i });
    s = next;
  }
  return { s, steps, decisions, over: false };
}

/** A seeded hand: the same seed chooses the same way. */
export function hand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
