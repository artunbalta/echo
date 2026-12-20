/**
 * A stretch of a villager's life as it is handed over and looked at (C121). Apart from `villagers.ts`, which makes them,
 * because the page's own thread only looks: it must not carry the network along for the sake of forty lines.
 *
 * Ground frame: metres, x east, y south.
 */
import type { Activity } from "@echo/planet";

/** What is promised about the plan: never farther than this from where it has them so many seconds earlier or later (`tests/villagers.test.ts`). */
export const MOST = { asideM: 4, lateS: 20 } as const;
/** Numbers for each tick of a stretch: x, y, the way they face, metres a second, the head from that, what they do, a greeting 0..1. */
export const POSE = 7;
/** What they do, as the sixth of those numbers says it: places in this list. */
export const DOING = ["walk", "stand", "sit", "work", "stoop", "play"] as const satisfies readonly Activity[];

/** Half a minute or so of somebody: `n + 1` poses, the first at tick `from` of the day. */
export interface Stretch {
  person: string;
  day: number;
  from: number;
  n: number;
  /** POSE numbers a tick; null where there is nothing to add to the plan (at sea, at a graveside, out of sight). */
  at: Float32Array | null;
  /** The plan was walked after all. */
  plain: boolean;
}

export interface Stance {
  x: number;
  y: number;
  heading: number;
  mps: number;
  look: number;
  doing: Activity;
  hail: number;
}
export const newStance = (): Stance => ({ x: 0, y: 0, heading: 0, mps: 0, look: 0, doing: "stand", hail: 0 });

const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** The pose at a moment of the day (ticks, with their fractions) into `p`. False when this stretch does not have it. */
export function poseAt(s: Stretch, tick: number, p: Stance): boolean {
  const { at } = s, u = tick - s.from;
  if (!at || !(u >= 0) || u > s.n) return false;
  const k = Math.min(s.n - 1, Math.floor(u)), f = u - k, o = k * POSE, q = o + POSE;
  p.x = at[o] + (at[q] - at[o]) * f;
  p.y = at[o + 1] + (at[q + 1] - at[o + 1]) * f;
  p.heading = turn(at[o + 2] + turn(at[q + 2] - at[o + 2]) * f);
  p.mps = at[o + 3] + (at[q + 3] - at[o + 3]) * f;
  p.look = at[o + 4] + (at[q + 4] - at[o + 4]) * f;
  p.doing = DOING[at[(f < 0.5 ? o : q) + 5]] ?? "stand";
  p.hail = at[o + 6] + (at[q + 6] - at[o + 6]) * f;
  return true;
}
