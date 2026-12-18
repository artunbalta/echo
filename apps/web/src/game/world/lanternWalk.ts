import type { VillagePlan } from "@echo/planet";

export type Point = { x: number; y: number };
export type Destination = "gate" | "water";
export type Chapter = "quiet" | "follow" | "answer" | "carry" | Destination;
export interface LanternWalk {
  chapter: Chapter;
  notes: number;
  started: number;
  missed: boolean;
}
export type Landmarks = Record<Destination | "well", Point> & { coastal: boolean };
export const REACH = 3.8;
export const BEAT = 2.35;
export const WINDOW = 0.42;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const firstLetter = (): LanternWalk => ({ chapter: "quiet", notes: 0, started: 0, missed: false });

export function landmarks(plan: VillagePlan): Landmarks {
  const { arrival, arrivalFacing, centre, dock, benches } = plan;
  // The road just beyond the arriving player, clear of the well in tiny settlements.
  const ahead = Math.max(0, Math.min(7, distance(centre, arrival) - REACH * 2.5));
  return {
    gate: { x: arrival.x + arrivalFacing.x * ahead, y: arrival.y + arrivalFacing.y * ahead },
    well: centre,
    water: dock?.root ?? benches[0] ?? centre,
    coastal: !!dock,
  };
}

export function destination(me: Point, places: Landmarks): Destination {
  return distance(me, places.gate) < distance(me, places.water) ? "gate" : "water";
}
export function phaseOf(walk: LanternWalk, now: number) {
  return (Math.max(0, now - walk.started) % BEAT) / BEAT;
}
export function inTime(walk: LanternWalk, now: number) {
  return Math.abs(phaseOf(walk, now) - 0.62) * BEAT <= WINDOW;
}

/** A missed note costs nothing. A still ringing note cannot be spent twice.
 * Completing the song releases a light, putting it down takes a separate press. */
export function playNote(walk: LanternWalk, me: Point, places: Landmarks, now: number): LanternWalk {
  const enter = (chapter: Chapter, notes = 0): LanternWalk => ({ chapter, notes, started: now, missed: false });
  if (walk.chapter === "quiet") return enter("follow");
  if (walk.chapter === "follow" && distance(me, places.well) <= REACH) return enter("answer");
  if (walk.chapter === "answer" && distance(me, places.well) <= REACH) {
    if (!inTime(walk, now)) return { ...walk, missed: true };
    return walk.notes === 2 ? enter("carry") : enter("answer", walk.notes + 1);
  }
  if (walk.chapter === "carry") {
    const next = destination(me, places);
    if (distance(me, places[next]) <= REACH) return enter(next);
  }
  return walk;
}

/** A small bounded A* search in local metres, only on asking for a light.
 * A route ends within reach of the target (the well itself is solid). */
export function traceLights(from: Point, to: Point, free: (x: number, y: number) => boolean): Point[] {
  if (distance(from, to) > 175) return [];
  type Step = Point & { cost: number; estimate: number; prev?: Step };
  const start = { ...from, cost: 0, estimate: distance(from, to) };
  const fringe: Step[] = [start],
    best = new Map<number, number>([[0, 0]]);
  const key = (p: Point) => Math.round(p.x - from.x) * 1024 + Math.round(p.y - from.y);
  for (let i = 0; i < 1200 && fringe.length; i++) {
    let index = 0;
    for (let n = 1; n < fringe.length; n++) if (fringe[n].estimate < fringe[index].estimate) index = n;
    const p = fringe[index],
      tail = fringe.pop()!;
    if (index < fringe.length) fringe[index] = tail;
    if (p.cost > best.get(key(p))!) continue;
    if (distance(p, to) < 2.35) {
      const path: Point[] = [];
      for (let q: Step | undefined = p; q; q = q.prev) path.push({ x: q.x, y: q.y });
      return path.reverse();
    }
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        if (!u && !v) continue;
        const x = p.x + u,
          y = p.y + v,
          id = key({ x, y }),
          cost = p.cost + (u && v ? Math.SQRT2 : 1);
        if ((best.get(id) ?? Infinity) <= cost) continue;
        if (!free(x, y)) {
          best.set(id, -1);
          continue;
        }
        if (u && v && (!free(x, p.y) || !free(p.x, y))) continue;
        best.set(id, cost);
        fringe.push({ x, y, cost, estimate: cost + 1.18 * distance({ x, y }, to), prev: p });
      }
  }
  return [];
}
