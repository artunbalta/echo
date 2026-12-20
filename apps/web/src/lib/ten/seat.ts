/**
 * Who sits at the table now (C127): one of the ten friends of docs/paper/ANALYSIS-PLAN.md, on their first day or their
 * second. The page `/ten` writes it and takes it away; the village only reads it, once when it opens, to say how long they have
 * played, and to leave their echo out of these two days: an echo walks as the point says, and a point asked about its own walking
 * would know itself again.
 */
import { OPEN_VILLAGE } from "../openVillage";

export const SEAT_KEY = "forenod.ten.seat";
/** What is asked of each of the two days, minutes. */
export const ASKED_MINUTES = 20;
/** The same two villages for everybody: if each came back to a village of their own, the test could pass by knowing the place. */
export const VILLAGES: Record<1 | 2, string> = { 1: OPEN_VILLAGE, 2: "843f6a1ffffffff" };

export interface Seat {
  /** Their place at the table, and the name they are called by there. */
  who: string;
  name: string;
  day: 1 | 2;
}

let read: Seat | null | undefined;

export function seat(): Seat | null {
  if (typeof window === "undefined") return null;
  if (read !== undefined) return read;
  try {
    const v = JSON.parse(localStorage.getItem(SEAT_KEY) ?? "null") as Partial<Seat> | null;
    read = v && typeof v.who === "string" && typeof v.name === "string" && (v.day === 1 || v.day === 2) ? { who: v.who, name: v.name, day: v.day } : null;
  } catch {
    read = null;
  }
  return read;
}

/**
 * How it stands with the twenty minutes, for whoever is playing them. Minutes that nobody writes down, or that are played in
 * another village, are lost, and whoever plays them has to be told while they can still do something about it:
 *
 *   asked      the village's own question has not been answered, and nothing is written before that
 *   unkept     they said no, or stopped it, or it cannot run here, or the browser has no room for the record
 *   elsewhere  another village than the one of this day: the start page leads to the first day's, whatever day it is
 *   over       that was twenty minutes
 */
export type Minutes = "playing" | "over" | "asked" | "unkept" | "elsewhere";
export function minutesNow(day: 1 | 2, now: { state: string; keeps: boolean; ticks: number; path: string }): Minutes {
  if (!now.path.startsWith(`/parcel/${VILLAGES[day]}`)) return "elsewhere";
  if (now.state === "asking") return "asked";
  if (now.ticks >= ASKED_MINUTES * 600) return "over";
  return now.state === "learning" && now.keeps ? "playing" : "unkept";
}
