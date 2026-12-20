/**
 * How somebody writes (DECISIONS C129; section 5.4 of the owner's instruction): how long until their first letter, how long a
 * key takes them, how long they stop in the middle, how much they take back. Never a letter of what they wrote.
 *
 * THE SAME IDEA AS THE POINT. There is one way people in general write, the one every answer in a room is given at (C110), and
 * each person bends it by as much as they have shown of themselves: {@link KNOWN} lines of their own weigh as much as the
 * general one does. Times are positive and have a long tail, so it is their logarithms that have a middle and a spread.
 *
 * WHAT IS KEPT is eight sums over their lines. No line can be read back out of them once there are a few, and the order they
 * came in is not there at all.
 */

/** One line somebody typed: seconds until the first letter, seconds of typing without the stops, seconds stopped, letters sent, letters taken back. */
export type Written = readonly [begins: number, typing: number, stopped: number, letters: number, back: number];
/** How many lines, and the sums over them: log of the beginning and its square, log of the seconds a key and its square, seconds stopped, letters, letters taken back. */
export type PenSums = readonly [n: number, b: number, bb: number, k: number, kk: number, stopped: number, letters: number, back: number];
/** The middle and the spread of the log of the beginning, the same of the seconds a key, seconds stopped a letter, letters taken back a letter. */
export type Pen = readonly [begins: number, beginsBy: number, key: number, keyBy: number, stops: number, back: number];

/** People in general: two seconds, and 55 thousandths a key. What `typingMs` says in the middle. */
const BEGINS = Math.log(2), KEY = Math.log(0.055), BEGINS_BY = 0.2, KEY_BY = 0.15;
/** So many lines of somebody's own weigh as much as people in general. */
const KNOWN = 4;
/** Nobody begins sooner or is taken to think longer than this, seconds; nor is a key quicker or slower. */
const FROM_S = 0.2, TO_S = 60, KEY_FROM_S = 0.02, KEY_TO_S = 1;
/** The longest an answer is waited for: whoever waits gives up at twenty-five seconds. One that would take longer comes somewhere in the last quarter of it, because nobody answers at the same thousandth of a second every time. */
const MOST_MS = 20_000;

const within = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A line as it came, or null when it is not one that was typed. */
export function readWritten(raw: unknown): Written | null {
  if (!Array.isArray(raw) || raw.length !== 5 || !raw.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)) return null;
  const [begins, typing, stopped, letters, back] = raw as number[];
  return letters! >= 1 ? [begins!, typing!, stopped!, letters!, back!] : null;
}

export function addWritten(p: PenSums | null, [begins, typing, stopped, letters, back]: Written): PenSums {
  const b = Math.log(within(begins, FROM_S, TO_S)), k = Math.log(within(typing / (letters + 2 * back), KEY_FROM_S, KEY_TO_S)), q = p ?? [0, 0, 0, 0, 0, 0, 0, 0];
  return [q[0] + 1, q[1] + b, q[2] + b * b, q[3] + k, q[4] + k * k, q[5] + within(stopped, 0, TO_S), q[6] + letters, q[7] + back];
}

const bent = (n: number, s: number, ss: number, middle: number, by: number): [number, number] => {
  const m = (KNOWN * middle + s) / (KNOWN + n);
  // their own spread about their own middle, and how far that is from everybody's
  const v = (KNOWN * (by * by + (middle - m) ** 2) + Math.max(0, ss - 2 * m * s + n * m * m)) / (KNOWN + n);
  return [m, Math.sqrt(v)];
};

/** This person's way of writing; with no line of theirs, everybody's. */
export function penOf(p: PenSums | null): Pen {
  const [n, b, bb, k, kk, stopped, letters, back] = p ?? [0, 0, 0, 0, 0, 0, 0, 0];
  // stops and what is taken back are counted by the letter, against so many lines of forty letters that had none
  const of = letters + KNOWN * 40;
  return [...bent(n, b, bb, BEGINS, BEGINS_BY), ...bent(n, k, kk, KEY, KEY_BY), stopped / of, back / of] as unknown as Pen;
}

/** A way of writing as it came from somewhere else, or null when nobody could write so. */
export function readPen(raw: unknown): Pen | null {
  if (!Array.isArray(raw) || raw.length !== 6 || !raw.every((v) => typeof v === "number" && Number.isFinite(v))) return null;
  const [b, bb, k, kk, stops, back] = raw as number[];
  const ok = b! >= Math.log(FROM_S) && b! <= Math.log(TO_S) && k! >= Math.log(KEY_FROM_S) && k! <= Math.log(KEY_TO_S) && bb! >= 0 && bb! <= 3 && kk! >= 0 && kk! <= 3 && stops! >= 0 && stops! <= 10 && back! >= 0 && back! <= 10;
  return ok ? (raw as unknown as Pen) : null;
}

/** How long writing this takes them, ms: another time of it each time it is asked. */
export function writingMs(text: string, pen: Pen, dice: () => number = Math.random): number {
  const normal = () => Math.sqrt(-2 * Math.log(1 - dice() * 0.999999)) * Math.cos(2 * Math.PI * dice());
  const [b, bb, k, kk, stops, back] = pen, letters = text.length;
  const s = Math.exp(b + bb * normal()) + Math.exp(k + kk * normal()) * letters * (1 + 2 * back) - stops * letters * Math.log(1 - dice() * 0.999999);
  return 1000 * s <= MOST_MS ? 1000 * s : MOST_MS * (1 - dice() / 4);
}
