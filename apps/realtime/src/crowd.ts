/**
 * Everybody in a game of "Who's human?" (DECISIONS C140) who is not one of the players: bodies the computer moves as a
 * hand on keys, a mouse or a glass moves one (`invent`, @echo/sim). They look about, go to what draws them, sit, stand
 * doing nothing, and now and then run an errand, as the players are asked to: straight there, a moment, and on.
 *
 * NO ONE'S ECHO. Each is invented from a number and gone with the round. Nothing of any player, here or anywhere, is in
 * them, and nothing a player does goes into them.
 *
 * SEEN AS A PLAYER IS. They walk by the page's own rules on the page's own ground, round whoever stands in the way; their
 * poses are of the last tenths of a second and come at the gaps a page's do (`GAPS`), never at the room's beat.
 *
 * Frames: the room's y is north, the village's here is its flip (`played.ts`).
 */
import { WORLD_DAY_S, WORLD_EPOCH, timeOfDay, worldClock, worldDayIndex } from "@echo/planet";
import { TICK } from "@echo/brain";
import { TICK_S, Village, flip, invent, wrap, type Body, type Point } from "@echo/sim";
import { HUMAN, readPose, type ErrandKind, type PoseMsg } from "@echo/shared";

import { GAPS } from "./echoBody.js";
import { Stood, groundDay, seen, type At } from "./played.js";

const TICK_MS = TICK_S * 1000;
/** A process held up makes good this many ticks at once; what is past that is let go. */
const BEHIND = 5;
/** Further from the green than this with nobody near to see, one is gone and another is somewhere nearer, metres. */
const STRAY_M = 85;
const UNSEEN_M = 32;
/** Everybody begins within the first of these of the well, turned to it more or less; an errand is no further from it than the second, metres. */
const BEGIN_M = 40;
const WITHIN_M = 55;
/** An errand is a walk, not a step and not a journey, metres. */
const WALK_M = [14, 60] as const;
/** How near the well those who go to it at the bell mean to come, metres. */
const RING_M = [2.5, 7] as const;
const ERRANDS: ReadonlySet<string> = new Set<ErrandKind>(["well", "bench", "ruin", "house", "dock", "field", "boat"]);

export interface Errand {
  kind: ErrandKind;
  /** Room frame. */
  x: number;
  y: number;
}

export interface Sent {
  id: string;
  pose: PoseMsg;
}

class One {
  readonly row = new Float32Array(TICK);
  readonly walker: ReturnType<ReturnType<typeof invent>["in"]>;
  was: At;
  is: At;
  /** When the next pose is due, ms; when the next errand is, ticks. */
  dueAt = 0;
  errandAt: number;
  constructor(readonly id: string, readonly body: Body, seed: number, first: number) {
    this.walker = invent(seed).in(body, "game");
    this.was = this.is = seen(body);
    this.errandAt = first;
  }
}

export class Crowd {
  readonly village: Village;
  private ones = new Map<string, One>();
  private players = new Map<string, Stood>();
  private at: number;
  private n = 0;
  private bell = false;
  private errandsAt: Errand[];
  readonly well: Point;

  constructor(cell: string, now: number, private epochMs: number, private rand: () => number = Math.random) {
    this.village = new Village({ cell, day: groundDay(cell, now), hour: this.hour01(now) * 24 });
    this.at = now;
    const { ground, things } = this.village, c = ground.centre;
    this.well = { x: c.x, y: flip(c.y) };
    this.errandsAt = things.flatMap((t) => {
      if (!ERRANDS.has(t.id) || Math.hypot(t.x - c.x, t.y - c.y) > WITHIN_M + 5) return [];
      const p = ground.standBy(t.x, t.y, 1.2 + t.sizeM);
      return p && ground.way(p, ground.arrival).length ? [{ kind: t.id as ErrandKind, x: p.x, y: flip(p.y) }] : [];
    });
    this.settle(now);
  }

  get size(): number {
    return this.ones.size;
  }
  ids(): IterableIterator<string> {
    return this.ones.keys();
  }

  private hour01(now: number): number {
    return timeOfDay({ epochMs: this.epochMs }, now);
  }
  /** The village's own people where they are on every page: the same day, the same minute of it. */
  private settle(now: number): void {
    const v = this.village, day = worldDayIndex({ epochMs: this.epochMs }, now);
    if (v.day !== day) (v.day = day - 1), (v.hour01 = 1), v.tick();
    v.hour01 = this.hour01(now);
  }

  /** A new morning: everybody the computer moved is gone, and the clock is the round's. */
  dawn(now: number, epochMs: number): void {
    this.epochMs = epochMs;
    this.bell = false;
    for (const o of this.ones.values()) this.village.leave(o.body);
    this.ones.clear();
    this.at = now;
    this.settle(now);
  }

  /** Somewhere to stand, room frame: with nobody within `clearM` where there is such a place, else the emptiest of those tried. */
  somewhere(clearM = 6): { x: number; y: number; yaw: number } {
    const c = this.village.ground.centre;
    let best: Point | null = null, top = -1;
    for (let k = 0; k < 24; k++) {
      const p = this.village.somewhere(`${this.rand()}`, BEGIN_M);
      let d = Infinity;
      for (const b of this.village.bodies) d = Math.min(d, Math.hypot(b.x - p.x, b.y - p.y));
      if (d > top) (best = p), (top = d);
      if (d >= clearM) break;
    }
    return { x: best!.x, y: flip(best!.y), yaw: wrap(Math.PI / 2 - Math.atan2(c.y - best!.y, c.x - best!.x) + (this.rand() - 0.5) * 2) };
  }

  /** One more of them, at `at` or anywhere. Its first errand is as far off as a player's. */
  add(id: string, at = this.somewhere()): PoseMsg {
    const body = this.village.body({ ref: `person:${id}`, x: at.x, y: flip(at.y), heading: wrap(Math.PI / 2 - at.yaw), seed: id, moments: false });
    const one = new One(id, body, Math.floor(this.rand() * 2 ** 31), this.n + this.soon());
    this.ones.set(id, one);
    return this.poseOf(one, 1);
  }
  remove(id: string): void {
    const o = this.ones.get(id);
    if (!o) return;
    this.ones.delete(id);
    this.village.leave(o.body);
  }

  private soon(): number {
    return Math.round(((0.35 + this.rand() * 1.3) * HUMAN.errandEveryS) / TICK_S);
  }

  /** Where somebody at `from` could be sent (room frame): one of the village's places, a walk away. */
  errandFrom(from: Point, last: Errand | null = null): Errand | null {
    const far = (e: Errand) => Math.hypot(e.x - from.x, e.y - from.y);
    const fit = this.errandsAt.filter((e) => far(e) >= WALK_M[0] && far(e) <= WALK_M[1] && !(last && e.x === last.x && e.y === last.y));
    // a kind first, then which: there are as many houses as there are people to visit, and one well
    const kinds = [...new Set(fit.map((e) => e.kind))], kind = kinds[Math.floor(this.rand() * kinds.length)], of = fit.filter((e) => e.kind === kind);
    return of[Math.floor(this.rand() * of.length)] ?? null;
  }

  /** The bell: four in ten of them go to the well, not all at once, and stand about there as whoever is playing does. */
  ring(): void {
    this.bell = true;
    for (const o of this.ones.values()) o.errandAt = this.rand() < 0.4 ? this.n + Math.round((this.rand() * HUMAN.bellS * 0.45) / TICK_S) : Infinity;
  }

  /** Where the players stand, whom nobody here walks through. */
  private meet(present: Iterable<{ id: string; x: number; y: number; here: boolean; activity: string }>): void {
    const gone = new Set(this.players.keys());
    for (const w of present) {
      if (this.ones.has(w.id) || !w.here) continue;
      gone.delete(w.id);
      let s = this.players.get(w.id);
      if (!s) {
        s = new Stood(this.village, `person:${w.id}`, { x: w.x, y: flip(w.y), moments: false });
        this.village.bodies.push(s);
        this.players.set(w.id, s);
      }
      s.stand(w.x, flip(w.y), w.activity === "sit");
    }
    for (const id of gone) {
      this.village.leave(this.players.get(id)!);
      this.players.delete(id);
    }
  }

  /** The village on to `now`. Returns the poses that are due, and whoever has strayed where nobody sees them go. */
  advance(present: Iterable<{ id: string; x: number; y: number; here: boolean; activity: string }>, now: number): { poses: Sent[]; strayed: string[] } {
    this.meet(present);
    for (let k = 0; k < BEHIND && now - this.at >= TICK_MS; k++) {
      this.at += TICK_MS;
      this.tick();
    }
    if (now - this.at >= TICK_MS) (this.at = now), this.settle(now);
    const poses: Sent[] = [], strayed: string[] = [], k = Math.max(0, Math.min(1, (now - this.at) / TICK_MS));
    for (const o of this.ones.values()) {
      if (now < o.dueAt) continue;
      const gap = GAPS[Math.floor(this.rand() * GAPS.length)]!;
      o.dueAt = (o.dueAt && o.dueAt + gap > now ? o.dueAt : now) + gap;
      poses.push({ id: o.id, pose: this.poseOf(o, k) });
      if (this.lost(o)) strayed.push(o.id);
    }
    return { poses, strayed };
  }

  private tick(): void {
    this.n++;
    this.village.tick();
    for (const o of this.ones.values()) {
      const b = o.body;
      b.sense(o.row);
      if (this.n >= o.errandAt) this.sendOne(o);
      o.walker.tick(o.row);
      b.drain();
      o.was = o.is;
      o.is = seen(b);
    }
  }

  private sendOne(o: One): void {
    let to: Point | null;
    if (this.bell) {
      const a = this.rand() * 2 * Math.PI, d = RING_M[0] + this.rand() * (RING_M[1] - RING_M[0]), c = this.village.ground.centre;
      to = this.village.ground.standBy(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 2);
    } else {
      const e = this.errandFrom({ x: o.body.x, y: flip(o.body.y) });
      to = e && { x: e.x, y: flip(e.y) };
    }
    // busy, or no way there: asked again in a moment
    const went = to !== null && o.walker.send(o.row, to, this.bell ? 1.2 : 0.6 + this.rand() * 1.8);
    o.errandAt = this.n + (went ? this.soon() + Math.round(12 / TICK_S) : Math.round(2 / TICK_S));
    // at the bell they stay about, or go again
    if (went && this.bell && this.rand() < 0.7) o.errandAt = Infinity;
  }

  private lost(o: One): boolean {
    const b = o.body, c = this.village.ground.centre;
    if (!b.aboard && Math.hypot(b.x - c.x, b.y - c.y) < STRAY_M) return false;
    for (const p of this.players.values()) if (Math.hypot(p.x - b.x, p.y - b.y) < UNSEEN_M) return false;
    return true;
  }

  private poseOf(o: One, k: number): PoseMsg {
    const { was: a, is: b } = o, far = Math.hypot(a.x - b.x, a.y - b.y) > 0.6 || (a.activity === "sit") !== (b.activity === "sit"), q = far ? 1 : k;
    const mix = (p: number, r: number) => p + (r - p) * q, turn = wrap(b.heading - a.heading);
    return readPose({ x: mix(a.x, b.x), y: flip(mix(a.y, b.y)), yaw: Math.PI / 2 - (a.heading + turn * q), speed: mix(a.speed, b.speed), activity: q < 0.5 ? a.activity : b.activity })!;
  }
}

/** The world's own epoch and the length of its day, ms, for `epochFor`. */
export const WORLD = { epochMs: worldClock(WORLD_EPOCH).epochMs, dayMs: WORLD_DAY_S * 1000 } as const;
