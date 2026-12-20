/**
 * Ten friends, two days (section 17, T3 and T4): what is counted, in one place, for whoever runs the script
 * (`scripts/friends.ts`) and for the page where the ten sit down (`/ten` on one's own computer). What each number means and
 * why it is asked this way stands in the script; what is decided by it was written down before anybody real had played
 * (docs/paper/ANALYSIS-PLAN.md).
 *
 * No name is in here. Somebody is a place in a list: their first day makes a point, and every second day is asked about under
 * everybody's.
 */
import type { Walk } from "./file.js";
import { rng } from "./kinds.js";
import { Live } from "./live.js";
import type { Net } from "./net.js";
import { ASKED } from "./score.js";
import { HZ, PACKED, SOURCE, T, newTick, unpack } from "./tick.js";
import { Whose, byLuck, together } from "./whose.js";

/** Another day is at least so many hours after the first ended. */
export const HOURS_APART = 12;
/** A day with fewer minutes than this of somebody's own is not counted. */
export const LEAST_MINUTES = 10;
/** And with fewer people than this there is no verdict. */
export const LEAST_PEOPLE = 10;

/** When a sitting began, seconds. */
export const beganAt = (w: Walk, i: number): number => Date.parse(w.about.sessions.at(i)!.began) / 1000;
/**
 * And when it ended: with the last tick in which somebody was there. Its ticks cannot be counted off for that: a tab out of sight
 * makes none, and one left open in sight goes on making them with nobody there.
 */
export function endedAt(w: Walk, i: number): number {
  const p = w.parts.at(i)!, row = newTick(), at = (o: number) => (unpack(p, o, row), Math.round(row[T.t] * HZ));
  const first = at(0);
  let o = p.byteLength - PACKED, last = at(o);
  while (o > 0 && row[T.source] === SOURCE.away) last = at((o -= PACKED));
  return beganAt(w, i) + (last - first + 1) / HZ;
}
/** Hours between the end of one day and the beginning of another. */
export const hoursApart = (one: Walk, two: Walk): number => (beganAt(two, 0) - endedAt(one, -1)) / 3600;

/** The minutes somebody played themselves: not those an echo kept their place, nor those nobody was there. */
export function minutesOf(w: Walk): number {
  const row = newTick();
  let n = 0;
  for (const p of w.parts) for (let o = 0; o + PACKED <= p.byteLength; o += PACKED) unpack(p, o, row), row[T.source] === SOURCE.person && n++;
  return n / HZ / 60;
}

/** What a first day leaves behind. */
export function pointOf(net: Net, one: Walk): ArrayBuffer {
  const live = new Live({ weights: net, rand: rng(1) });
  one.parts.forEach((p, k) => {
    if (k) live.point.leave(Math.max(0, beganAt(one, k) - endedAt(one, k - 1)));
    for (let o = 0; o + PACKED <= p.byteLength; o += PACKED) live.tick(p, o);
  });
  return live.save();
}

/** One second day, under everybody's point. */
export interface SecondDay {
  /** Minutes of their own on the first day and on the second. */
  minutes: [number, number];
  /** Bits of surprise under each point, all five questions together; and at changes, each for which change it was. */
  bits: number[];
  which: number[];
  /** The same under people in general. */
  general: number;
  /** At changes, general less their own: the sum and how many. As the first day left the point, and had it gone on learning. */
  changes: [number, number];
  learning: [number, number];
}

/**
 * The second day of number `i`, whose first was `one`. Every point is as the first day left it: one that goes on learning is soon
 * right about whoever the day belongs to, also where the first was somebody else's.
 */
export function askAbout(net: Net, i: number, one: Walk, two: Walk, points: readonly ArrayBuffer[]): SecondDay {
  const away = Math.max(0, beganAt(two, 0) - endedAt(one, -1)) || 86400, changes: [number, number] = [0, 0], learning: [number, number] = [0, 0];
  const from = (saved: ArrayBuffer, learns: boolean, sum: [number, number]): Live => {
    const live = new Live({ weights: net, rand: rng(1), saved, learns, onScore: (_q, _all, which) => { if (which) (sum[0] += which[1] - which[0]), sum[1]++; } });
    live.point.leave(away);
    return live;
  };
  const left = points.map((saved) => from(saved, false, [0, 0]).point);
  const who = new Whose(net, [() => null, ...left.map((p) => (z: Float32Array) => (p.ask(z), p.lean()))], true), still = from(points[i]!, false, changes), on = from(points[i]!, true, learning), row = newTick();
  for (const p of two.parts) for (let o = 0; o + PACKED <= p.byteLength; o += PACKED) unpack(p, o, row), who.step(row), still.tick(p, o), on.tick(p, o);
  const n = Math.max(1, who.changed.reduce((a, v) => a + v, 0));
  return { minutes: [minutesOf(one), minutesOf(two)], bits: points.map((_, j) => who.total(j + 1)), which: points.map((_, j) => who.total(j + 1, true) / n), general: who.total(0), changes, learning };
}

export interface FriendRow {
  minutes: [number, number];
  bits: number[];
  which: number[];
  general: number;
  /** Whose point was least surprised, and whether that was theirs. */
  least: number;
  right: boolean;
  /** Bits a change: people in general less their own point, and the mean of the others' points less their own. */
  changes: number;
  others: number;
  /** Had the point gone on learning: decides nothing. */
  learning: number;
  n: number;
}
export interface FriendCount {
  people: number;
  /** Enough people, and enough minutes of each, for a verdict. */
  enough: boolean;
  t3: { right: number; luck: number; passes: boolean };
  t4: { up: number; luck: number; others: number; othersLuck: number; passes: boolean };
  /** How often days handed round at random fit as well as their own. */
  together: { whole: number; changes: number };
  asked: readonly string[];
  rows: FriendRow[];
}

/** How often at least `k` of `n` come out right by luck alone, each with the chance `p`. */
export function luckOf(k: number, n: number, p: number): number {
  let s = 0, c = 1;
  for (let i = 0; i <= n; i++) {
    if (i >= k) s += c * p ** i * (1 - p) ** (n - i);
    c = (c * (n - i)) / (i + 1);
  }
  return s;
}

export function countFriends(days: readonly SecondDay[]): FriendCount {
  const n = days.length, mean = ([a, b]: [number, number]) => a / Math.max(1, b);
  const rows = days.map((f, i): FriendRow => {
    const least = f.bits.indexOf(Math.min(...f.bits)), others = f.which.reduce((s, v, j) => s + (j === i ? 0 : v), 0) / Math.max(1, n - 1) - f.which[i]!;
    return { minutes: f.minutes, bits: f.bits, which: f.which, general: f.general, least, right: least === i, changes: mean(f.changes), others, learning: mean(f.learning), n: f.changes[1] };
  });
  const right = rows.filter((r) => r.right).length, up = rows.filter((r) => r.changes > 0).length, theirs = rows.filter((r) => r.others > 0).length;
  return {
    people: n,
    enough: n >= LEAST_PEOPLE && rows.every((r) => Math.min(...r.minutes) >= LEAST_MINUTES),
    t3: { right, luck: byLuck(rows.map((r) => r.least), right), passes: right >= n / 2 },
    t4: { up, luck: luckOf(up, n, 0.5), others: theirs, othersLuck: luckOf(theirs, n, 0.5), passes: up >= 0.9 * n },
    together: { whole: together(rows.map((r) => r.bits)), changes: together(rows.map((r) => r.which)) },
    asked: ASKED,
    rows,
  };
}

/** Whose second day each is given when the days are handed round, so that nobody has their own: what is counted then must look like chance. */
export function handedRound(n: number, seed: number): number[] {
  const r = rng(seed), order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.map((_, i) => order[(order.indexOf(i) + 1) % n]!);
}

/** What is written out: numbers only, and nobody's name. The paper takes what it says about people from this, and from nothing else (docs/paper/fill.mjs). */
export interface FriendsFile {
  /** "people", when whoever ran it says that real people played; a file does not know. */
  who: string;
  made: string;
  net: string;
  people: number;
  shuffled: boolean;
  enough: boolean;
  t3: { right: number; luck: number };
  t4: { up: number; luck: number; others: number; othersLuck: number };
  together: { whole: number; changes: number };
  asked: readonly string[];
  rows: FriendRow[];
}
export function friendsFile(c: FriendCount, about: { who: string; net: string; made?: string; shuffled?: boolean }): FriendsFile {
  const { passes: _3, ...t3 } = c.t3, { passes: _4, ...t4 } = c.t4;
  return { who: about.who, made: about.made ?? new Date().toISOString().slice(0, 10), net: about.net, people: c.people, shuffled: about.shuffled ?? false, enough: c.enough, t3, t4, together: c.together, asked: c.asked, rows: c.rows };
}
