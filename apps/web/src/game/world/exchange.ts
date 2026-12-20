/**
 * Two villagers talking, as a passer-by sees it (C132): one line at a time over whoever says it, long
 * enough to read and no longer, then the other's answer; and the two turned to face each other while it
 * lasts. Pure: the villagers layer keeps the clock and the bodies.
 */

/** Seconds a line stays over its speaker: a short line long enough to read, a long one no longer than this. */
export const LINE_S = { least: 2.2, most: 4.2, perChar: 0.055 } as const;
/** After an exchange the pair is quiet this long before the next. */
export const REST_S = 6;
/** How fast a standing body turns to whoever it talks with, and back after, radians a second. */
export const TURN_RPS = 3;

export const lineSeconds = (text: string) => Math.min(LINE_S.most, Math.max(LINE_S.least, 1.2 + text.length * LINE_S.perChar));

export interface TimedLine {
  id: string;
  given: string;
  text: string;
  from: number;
  to: number;
}

/** The lines of one exchange, each with when it is said, beginning now: the first is the opening. */
export function timed(turns: readonly { by: { id: string; given: string }; text: string }[], start: number): { lines: TimedLine[]; end: number } {
  let at = start;
  const lines = turns.map((x) => {
    const from = at;
    at += lineSeconds(x.text);
    return { id: x.by.id, given: x.by.given, text: x.text, from, to: at };
  });
  return { lines, end: at };
}

/** The line being said at `seconds`, or null between and after. */
export const lineAt = (lines: readonly TimedLine[], seconds: number): TimedLine | null => lines.find((l) => seconds >= l.from && seconds < l.to) ?? null;

/** A heading eased toward another by at most {@link TURN_RPS} for `dt` seconds, the short way round. */
export function turnToward(from: number, target: number, dt: number): number {
  const diff = Math.atan2(Math.sin(target - from), Math.cos(target - from));
  return from + Math.sign(diff) * Math.min(Math.abs(diff), TURN_RPS * dt);
}
