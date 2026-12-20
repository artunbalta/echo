/**
 * How somebody's echo plays, in sixty-four numbers, sent to Forenod for the one question that is asked in the dark: does play
 * say anything about how they decide at work (docs/MODEL.md)? Nobody knows. `packages/brain/src/signature.ts` says what the
 * numbers are.
 *
 * WHAT LEAVES THIS BROWSER: those numbers, the name of the network they were made with, and how many ticks had been learned. The
 * point, the moments it holds and the copy the numbers are read off stay here, and the copy is gone once they are made.
 *
 * WHEN: with a yes of its own on their settings page in Forenod, once ten minutes of them are learned, and once a day at most.
 * Whoever has no account there, or has not said that yes, sends nothing: the page asks once when it opens, is told no, and asks
 * no more.
 *
 * WHERE IT IS MADE: in a worker of its own (`signature.worker.ts`), so that neither the village nor the one that learns waits.
 */
import type { Made } from "@/lib/brain/copy";

/** What Forenod says to the page: whether there is a yes, and when the numbers last came. */
export interface Door {
  on: boolean;
  net: string | null;
  at: string | null;
}
export interface Hands {
  ask(): Promise<Door>;
  /** A copy of the point as it is now (`brain.copy`), or null. */
  copy(): Promise<Made | null>;
  /** The numbers of a copy, or null where they could not be made. */
  make(text: string): Promise<number[] | null>;
  send(x: { net: string; sig: number[]; ticks: number }): Promise<void>;
  now(): number;
}
/** As many ticks as Forenod takes it from (`apps/api/src/shadow.ts`): ten minutes. */
export const TICKS = 6000;
/** Once a day, whatever hour they come at. */
export const AGAIN_MS = 20 * 3_600_000;

export type Came = "off" | "soon" | "few" | "cannot" | "sent";
export async function lendSignature(h: Hands): Promise<Came> {
  const door = await h.ask();
  if (!door.on) return "off";
  if (door.at !== null && h.now() - Date.parse(door.at) < AGAIN_MS) return "soon";
  const made = await h.copy();
  if (!made || made.ticks < TICKS) return "few";
  const sig = await h.make(made.text);
  if (!sig) return "cannot";
  await h.send({ net: made.net, sig, ticks: made.ticks });
  return "sent";
}
