import { ahead, type Interval } from '@forenod/model';
import { ASKED } from '@forenod/taxonomy/reviews.ts';
import { estimateFor } from './session.ts';
import { askItem, choicesOf, type PastRow } from './past.ts';
import { chances } from './space.ts';

/**
 * The free test: would an echo have known what somebody asked for in their reviews, before they asked for it?
 *
 * It goes through their past in the order it happened. Every change is guessed by a point that has learnt only from what was said before the
 * first word on that change, and then their own words on it are looked at. So nothing is ever guessed from itself, from the same change or
 * from anything later. Each question has two answers: what they did ask for, and something else reviewers in general ask for. All of those
 * others are gone through, each counting as often as people ask for it, so no luck of the draw is in the score.
 *
 * Next to the echo stand two that know nothing of the person's ways: whatever they have asked for the most so far, every time, and whatever
 * reviewers in general ask for more often.
 *
 * Which way somebody went once it came to it is not scored: a remark is an ask seven times in eight, so everybody is right about that.
 * Nor is a change held or let in: nobody has counted how people in general do.
 */
export interface TestRow extends PastRow {
  /** which change it was on */ change: string;
}
/** Below this there is no score. */
export const LEAST = { first: 40, guesses: 30, changes: 10 } as const;
/** The bar the product has set itself: ten points better than somebody who does not know the person. */
export const TEN = 0.1;
/** It learns again after this many more asks: after each of them the score would be no other, and the wait much longer. */
const EVERY = 5;
export interface Pretest {
  /** how many asks there were to go through, and how many were only learnt from */ asks: number;
  first: number;
  /** how many were guessed, and on how many changes */ guesses: number;
  changes: number;
  /** when the first of them was asked for */ from: string | null;
  /** the share each of the three had right; null when there were too few to say */ right: {
    echo: number;
    usual: number;
    people: number;
  } | null;
  /** how far ahead of reviewers in general, with its range, and of their own commonest ask */ lead: Lead | null;
  over: Lead | null;
  say: 'few' | 'better' | 'worse' | 'luck';
  /** how many guesses it would take to see a lead of ten points; or, with too few, how many asks are missing */ need:
    number | null;
}
export interface Lead {
  by: number;
  ci: Interval;
}
const KINDS = Object.keys(ASKED).sort();
/** How often it is right when their ask stands next to each of the others, as often as people ask for that one. */
const against = (kind: string, better: (other: string) => number): number => {
  let s = 0,
    all = 0;
  for (const k of KINDS)
    if (k !== kind) {
      const w = ASKED[k as keyof typeof ASKED]!;
      s += w * better(k);
      all += w;
    }
  return s / all;
};
const won = (a: number, b: number): number => (a > b ? 1 : a < b ? 0 : 0.5);
/** Which of two kinds a point expects, for every two of them. */
function eye(before: PastRow[]): (kind: string, other: string) => number {
  const { point } = estimateFor(choicesOf(before).choices.sort((a, b) => a.ts - b.ts));
  const p = new Map<string, number>();
  for (const a of KINDS)
    for (const b of KINDS) {
      if (a >= b) continue;
      const [x, y] = chances(point, askItem(a, b)!) as [number, number];
      // what is even to the last digits is even
      p.set(`${a}.${b}`, Math.abs(x - y) < 1e-9 ? 0.5 : won(x, y));
    }
  return (k, o) => (k < o ? p.get(`${k}.${o}`)! : 1 - p.get(`${o}.${k}`)!);
}
/** What each of the three had right, change by change, in the order it happened. One number for each ask: the share it was right about. */
export interface Through {
  asks: number;
  first: number;
  from: string | null;
  echo: number[][];
  usual: number[][];
  people: number[][];
}
export function through(all: TestRow[], each: (done: number, of: number) => void = () => {}): Through {
  const rows = [...all].sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key));
  const asks = rows.filter((r) => r.way === 'a' && r.kind in ASKED);
  const on = new Map<string, TestRow[]>();
  for (const r of asks) on.set(r.change, [...(on.get(r.change) ?? []), r]);
  const out: Through = { asks: asks.length, first: 0, from: null, echo: [], usual: [], people: [] };
  let learnt = -1,
    sees = eye([]);
  // a change is dated by the first word on it, and a Map keeps the order they were first seen in
  for (const here of on.values()) {
    const start = here[0]!.at;
    // the same change may have had a word of another kind before its first ask, and that gives nothing away either
    const before = rows.filter((r) => r.at < start && r.change !== here[0]!.change);
    const seen = before.filter((r) => r.way === 'a' && r.kind in ASKED);
    if (seen.length < LEAST.first) {
      out.first += here.length;
      continue;
    }
    out.from ??= start;
    if (learnt < 0 || seen.length - learnt >= EVERY) {
      each(seen.length, asks.length);
      sees = eye(before);
      learnt = seen.length;
    }
    const n = new Map<string, number>();
    for (const r of seen) n.set(r.kind, (n.get(r.kind) ?? 0) + 1);
    const most = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
    const look = (f: (kind: string, other: string) => number): number[] =>
      here.map((r) => against(r.kind, (o) => f(r.kind, o)));
    out.echo.push(look(sees));
    out.usual.push(look((k, o) => (k === most ? 1 : o === most ? 0 : 0.5)));
    out.people.push(look((k, o) => won(ASKED[k as keyof typeof ASKED]!, ASKED[o as keyof typeof ASKED]!)));
  }
  return out;
}
export function pretest(all: TestRow[], each?: (done: number, of: number) => void): Pretest {
  const { asks, first, from, echo, usual, people } = through(all, each);
  const guesses = echo.reduce((a, b) => a + b.length, 0),
    changes = echo.length;
  const base = { asks, first, guesses, changes, from };
  if (guesses < LEAST.guesses || changes < LEAST.changes)
    return {
      ...base,
      right: null,
      lead: null,
      over: null,
      say: 'few',
      need: Math.max(LEAST.first - first, 0) + Math.max(LEAST.guesses - guesses, 0),
    };
  const mean = (x: number[][]): number => x.flat().reduce((a, b) => a + b, 0) / guesses;
  const less = (x: number[][], y: number[][]): number[][] => x.map((b, i) => b.map((v, j) => v - y[i]![j]!));
  const lead = ahead(less(echo, people))!,
    over = ahead(less(echo, usual))!;
  return {
    ...base,
    right: { echo: mean(echo), usual: mean(usual), people: mean(people) },
    lead: { by: lead.by, ci: lead.ci },
    over: { by: over.by, ci: over.ci },
    ...verdict(lead, guesses),
  };
}
/** Better, worse or no different from luck; and then, while the range is wider than that, how many it would take to see a lead of ten points. */
const verdict = (
  x: { ci: Interval; half: number },
  n: number,
): { say: Pretest['say']; need: number | null } =>
  x.ci[0] > 0
    ? { say: 'better', need: null }
    : x.ci[1] < 0
      ? { say: 'worse', need: null }
      : { say: 'luck', need: x.half > TEN ? Math.ceil(n * (x.half / TEN) ** 2) : null };

/** What one person adds to a group's total, if they say yes: how many guesses, and how many of them each of the three had right. */
export interface Part {
  guesses: number;
  echo: number;
  usual: number;
  people: number;
}
/** From this many people on there is a total. With two, each could take their own off it and be left with the other's. */
export const TOGETHER = 3;
export interface Total {
  people: number;
  guesses: number;
  right: { echo: number; usual: number; people: number } | null;
  lead: Lead | null;
  over: Lead | null;
  say: Pretest['say'];
  /** how many people it would take to see a lead of ten points, or to have a total at all */ need:
    number | null;
}
/** Several people, each counting the same however much they have reviewed: what matters is how it does for a person, and not for a remark. */
export function together(parts: Part[]): Total {
  const guesses = parts.reduce((a, p) => a + p.guesses, 0),
    n = parts.length;
  if (n < TOGETHER)
    return { people: n, guesses, right: null, lead: null, over: null, say: 'few', need: TOGETHER - n };
  const share = (k: 'echo' | 'usual' | 'people'): number =>
    parts.reduce((a, p) => a + p[k] / p.guesses, 0) / n;
  const of = (k: 'usual' | 'people') => ahead(parts.map((p) => [(p.echo - p[k]) / p.guesses]))!;
  const lead = of('people'),
    over = of('usual');
  return {
    people: n,
    guesses,
    right: { echo: share('echo'), usual: share('usual'), people: share('people') },
    lead: { by: lead.by, ci: lead.ci },
    over: { by: over.by, ci: over.ci },
    ...verdict(lead, n),
  };
}
