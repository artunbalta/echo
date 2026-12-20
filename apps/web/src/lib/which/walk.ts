/**
 * The two walks of "which one is you?" (`link.ts`), made and shown again, in the village without a screen (`@echo/sim`).
 *
 * THE SAME FORTY SECONDS TWICE: one village, one hour, the same people about, one place to start from. In the one an echo
 * decides as this person's point leans, in the other as the point of somebody invented does, the one every network
 * brings along to be compared with. The point is asked and not moved. What they do is drawn, each with dice of its own.
 *
 * A WALK AND NOT A STAND. Somebody's echo may well stand about for forty seconds, and two dots that stand tell a friend
 * nothing. So both must have gone `GOES_M`, or the dice are thrown again, for both: the rule does not know which is which.
 *
 * A SECOND PERSON IN THE INVENTED ONE'S PLACE (`instead`): somebody who has the link and plays too. Their own echo walks in
 * the same village, from the same place, at the same hour; the first one's walk stays as it came, and which side is whose
 * is drawn anew.
 *
 * WHOEVER OPENS THE LINK builds the same village again from the same numbers, and the people in it step round each walker
 * as they did when it was made: nothing of the village is in the link.
 */
import { fnv, rng, type Mind } from "@echo/brain";
import { FREE, Lived, TILE_M, openVillage, type Village } from "@echo/sim";

import { blankWalk, DOES, POSES, POSES_HZ, type Walk, type Which } from "./link";

/** The day of the world's calendar it is, always the same one: then the same people live there. */
const DAY = 12480;
/** Steps of the village to one pose. */
const EACH = 10 / POSES_HZ;
/** As near to the well as this they begin, metres. */
const ABOUT_M = 24;
export const GOES_M = 12;
/** Thrown again no more often than this; then it is what it is. */
const THROWS = 12;

/** The hour of the day, from the seed: while people are out of doors. */
const hourOf = (seed: number): number => Math.round((9 + 7 * rng(fnv(`which/hour/${seed}`))()) * 10) / 10;
const villageOf = (seed: number, hour: number): Village => openVillage({ day: DAY, hour, seed: `which/${seed}`, weather: "clear" });
export const walked = (w: Walk): number => {
  let m = 0;
  for (let i = 1; i < w.x.length; i++) m += Math.hypot(w.x[i]! - w.x[i - 1]!, w.y[i]! - w.y[i - 1]!);
  return m;
};

/** Somebody's way of being, without its dice: those are the test's. */
export type Who = Omit<Mind, "rand">;

/** Forty seconds of somebody's echo, from the well's side of the village of that seed. The same seed is the same walk. `see`: the village at each pose, for the tests. */
export function walkAs(who: Who, seed: number, dice: string, see?: (v: Village) => void): Walk {
  const v = villageOf(seed, hourOf(seed)), { centre } = v.ground, at = v.somewhere(`which/${seed}`, ABOUT_M);
  const b = v.body({ ref: "body:echo", seed: `which/${seed}`, moments: false, ...at }), e = new Lived(b, { ...who, rand: rng(fnv(`which/${seed}/${dice}`)) }, (pair, sight) => FREE.has(sight.pairAct[pair]!));
  const w = blankWalk(), put = (i: number) => {
    (w.x[i] = b.x - centre.x), (w.y[i] = b.y - centre.y), (w.heading[i] = b.heading), (w.eye[i] = b.view);
    w.does[i] = b.seated ? DOES.sits : b.acting ? DOES.acts : DOES.nothing;
    see?.(v);
  };
  put(0);
  for (let i = 1; i <= POSES; i++) {
    for (let k = 0; k < EACH; k++) v.tick(), e.tick();
    put(i);
  }
  return w;
}

/** A whole test. `draw` is the chance that is nobody's to foresee: the seed, and which side theirs is on. */
export function make(mine: Who, other: Who, name: string, draw: () => number): Which {
  for (let k = 1; ; k++) {
    const seed = Math.floor(draw() * 65536), a = walkAs(mine, seed, "a"), b = walkAs(other, seed, "b");
    if (k < THROWS && Math.min(walked(a), walked(b)) < GOES_M) continue;
    return { seed, hour: hourOf(seed), name, real: false, ...sides(a, b, draw) };
  }
}
const sides = (theirs: Walk, other: Walk, draw: () => number): Pick<Which, "walks" | "mine"> => (draw() < 0.5 ? { walks: [theirs, other], mine: 0 } : { walks: [other, theirs], mine: 1 });

/** The test that came, with the echo of whoever has it now where the invented one's was. Null when both would be the same person's. */
export function instead(w: Which, me: Who, name: string, draw: () => number): Which | null {
  const first = w.walks[w.mine];
  // with the dice the first one had, only the same point walks the same way
  if (same(walkAs(me, w.seed, "a"), first)) return null;
  let mine = walkAs(me, w.seed, "b");
  for (let k = 2; walked(mine) < GOES_M && k <= THROWS; k++) mine = walkAs(me, w.seed, `b/${k}`);
  return { seed: w.seed, hour: w.hour, name, real: true, ...sides(first, mine, draw) };
}
/** As near as a link keeps it. */
const same = (a: Walk, b: Walk): boolean => a.x.length === b.x.length && a.x.every((x, i) => Math.hypot(x - b.x[i]!, a.y[i]! - b.y[i]!) < 0.02);

/** Who else was there: for each pose of one walk x, y and heading of everybody out of doors, metres from the well. */
export type About = Float32Array[];

/** The village again, with both walks in it: the village itself, for whoever draws it, and the people about each walker. */
export function again(w: Which): { village: Village; people: [About, About] } {
  const people = w.walks.map((k) => {
    const v = villageOf(w.seed, w.hour), { centre } = v.ground, b = v.body({ ref: "body:echo", seed: "again", moments: false }), out: About = [];
    const put = (f: number) => {
      const i = Math.min(k.x.length - 1, Math.floor(f)), j = Math.min(k.x.length - 1, i + 1), u = f - i;
      (b.x = centre.x + k.x[i]! + (k.x[j]! - k.x[i]!) * u), (b.y = centre.y + k.y[i]! + (k.y[j]! - k.y[i]!) * u);
      b.mover = { ...b.mover, x: b.x / TILE_M, y: b.y / TILE_M };
    };
    const see = () => out.push(Float32Array.from(v.villagers.filter((p) => p.out && !p.atSea).flatMap((p) => [p.x - centre.x, p.y - centre.y, p.heading])));
    put(0);
    see();
    for (let i = 1; i < k.x.length; i++) {
      for (let q = 1; q <= EACH; q++) put(i - 1 + q / EACH), v.tick();
      see();
    }
    return out;
  }) as [About, About];
  return { village: villageOf(w.seed, w.hour), people };
}
