/**
 * How a line is being written (C129; section 5.4 of the owner's instruction, the first of its four): how long until the
 * first letter, how long the typing took, where they stopped, how much they took back.
 *
 * NEVER WHAT. This is given the length of what stands in the box, and no letter of it. What somebody says is kept by another
 * yes altogether (C108, `lib/echoWords.ts`), and neither yes is the other.
 *
 * ITS OWN YES, asked once, under a line they have typed, and kept in this browser. Until it is given nothing is counted at all.
 * Taken back, in whichever window, what was kept goes: out of the record (`Store.unwrite`), out of every page that is open
 * (`Brain`), and out of the copy that was lent to a room (`lib/lend.ts`). Erasing them erases the answer too (`eraseBrain`).
 *
 * WHAT IT IS FOR. Their echo takes as long over an answer in a room as they would (`writingMs`, `VillageRoom.answer`), and the
 * next shared network can learn from it. The one there is now was trained without it, and asks nothing of it.
 *
 * ONLY WHAT WAS TYPED. A line spoken, or picked from the ready ones, or pasted in, is nobody's typing.
 */
import type { Written } from "@echo/shared";

/** "1" yes, "0" no; not there: not asked. */
export const WRITING_KEY = "echo.brain.writing";

/** So long without a key is a stop and not a rhythm, seconds. */
const STOP_S = 1;
/** More letters than this at once came from somewhere else. */
const AT_ONCE = 24;

const heard = new Set<() => void>();
// Said in another window: it holds in this one too, at once. The worker loads this file as well (`store.ts`). It has no window,
// though the bundler answers `typeof window` there as if it had, so whoever is here is asked by the name that all of them have.
globalThis.addEventListener?.("storage", (e) => (e as StorageEvent).key === WRITING_KEY && heard.forEach((fn) => fn()));
/** What they said to it: yes, no, or nothing yet. */
export function writing(): boolean | null {
  try {
    const v = localStorage.getItem(WRITING_KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
}
export function setWriting(yes: boolean): void {
  try {
    localStorage.setItem(WRITING_KEY, yes ? "1" : "0");
  } catch {
    // a private window: nothing of them is kept, so nothing is asked of them either
  }
  heard.forEach((fn) => fn());
}
export const onWriting = (fn: () => void): (() => void) => {
  heard.add(fn);
  return () => void heard.delete(fn);
};

/** One line, from when it was their turn to when they sent it. Times in seconds, of any one clock. */
export class Line {
  private turnAt: number | null = null;
  private first: number | null = null;
  private last = 0;
  private stopped = 0;
  private back = 0;
  private length = 0;
  private typed = true;

  /** It is their turn from now on: the talk opened, or the other's line stands there. */
  turn(at: number): void {
    // whoever has begun already did not wait for it
    if (this.length) return;
    this.begin();
    this.turnAt = at;
  }
  /** So many letters stand in the box now, and so many stood there before. */
  now(at: number, length: number, before: number): void {
    // what stood there was put back after it could not be sent, or was begun before they said yes: how, nobody saw
    if (before !== this.length) this.typed = false;
    const more = length - before;
    if (!more) return;
    if (more > AT_ONCE) this.typed = false;
    if (this.first === null) this.first = at;
    else if (at - this.last > STOP_S) this.stopped += at - this.last;
    if (more < 0) this.back -= more;
    this.last = at;
    this.length = length;
  }
  /** Sent. How it was written, or null where nobody typed it or nobody was waited for. */
  sent(at: number): Written | null {
    const { turnAt, first, typed, length, back } = this, stopped = this.stopped + (first !== null && at - this.last > STOP_S ? at - this.last : 0);
    this.begin();
    if (turnAt === null || first === null || !typed || length < 1) return null;
    const two = (v: number) => Math.round(v * 100) / 100;
    return [two(Math.max(0, first - turnAt)), two(Math.max(0, at - first - stopped)), two(stopped), length, back];
  }
  private begin(): void {
    this.turnAt = this.first = null;
    this.last = this.stopped = this.back = this.length = 0;
    this.typed = true;
  }
}
