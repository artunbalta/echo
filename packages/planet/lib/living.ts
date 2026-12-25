/**
 * What somebody wants of their day (DECISIONS C141).
 *
 * Until C141 a day was one timetable that everybody kept: up at one hour, at work until another, on the green after it.
 * The village went through its doors within half a minute and stood still from then until evening. This file is what
 * there is instead of the timetable: hours of their own, a body that gets hungry and tired, a wish for company, a wish
 * to be somewhere else for a while, work that is owed, and a house that needs water. `schedule.ts` asks it, each time
 * somebody has finished a thing, what they would do next, and knows where that is and how long the walk takes.
 *
 * WHERE IT COMES FROM. Who they are is what the substrate already says: the temperament (`life.ts`), the age, the trade,
 * the house. Nothing is added about anybody. What differs from one day to the next is drawn from the person and the day,
 * so it is the same for every viewer and nobody has to have been there the day before (L2).
 *
 * NOBODY'S DAY DEPENDS ON ANYBODY ELSE'S. What is asked here is asked of one person alone. Meeting is laid over the days
 * afterwards (`company.ts`), inside the time both had to spare, so when one life changes the rest of the village does not
 * go another way.
 *
 * THE SIZE OF THINGS. A world day is twelve real minutes, and a walk of fifty metres is forty seconds of it. Times in
 * here are real seconds unless they say hour, which is a fraction of the day.
 *
 * Pure: no clock, no I/O.
 */

import { WORLD_DAY_S } from "./worldclock.js";
import { hash01, type Occupation } from "./society.js";

/** What somebody is about. The reason for a walk is the thing at the end of it. */
export type Aim =
  // work
  | "work" | "lesson" | "sea" | "landing" | "market" | "road" | "watch"
  // the house
  | "water" | "wood" | "washing" | "hens" | "goats" | "sweep" | "garden" | "mending"
  // the body
  | "waking" | "meal" | "supper" | "indoors" | "nap" | "rest" | "bed"
  // for its own sake
  | "bench" | "step" | "stroll" | "play" | "grave"
  // people
  | "company" | "call" | "met" | "circle" | "late" | "goal" | "gathering" | "visit";

/** Where, in the village's terms. `theirs` is at the side of whoever the thing is about. */
export type Where =
  | "home" | "step" | "yard" | "well" | "green" | "field" | "dock" | "boat" | "mine" | "pasture" | "away" | "road"
  | "graveyard" | "edge" | "stall" | "inn" | "lane" | "theirs" | "round";

/** What is in the hands on the way. */
export type Load = "bucket" | "basket" | "wood";

/** One thing somebody does in a day, from setting off for it to being done with it. */
export interface Doing {
  t0: number;
  t1: number;
  what: Aim;
  where: Where;
  /** Whom it is about or with, by `Person.id`. */
  who: string[];
}

/** The axes of a temperament, by what they read as in a person (`PERSONA_AXIS_KEYS`' order). */
export const LEAN = { warm: 0, forward: 1, curious: 2, lively: 3, formal: 4, thoughtful: 5, ahead: 6, cheerful: 7 } as const;

export const LIVING = {
  /** Up: the middle of it, how far a lark is from an owl, and how much a day moves it. Hours. */
  wake: 0.236,
  lark: 0.078,
  wakeDay: 0.014,
  /** From waking to the door: breakfast, the fire, the children. Seconds. */
  atHome: [12, 96],
  /** The end of the day's work, and when the evening is over. Hours. */
  end: [0.565, 0.672],
  leave: [0.757, 0.862],
  /** When whoever works away from home sets out for it, and when they set out for home. Hours. */
  setOff: [0.262, 0.462],
  homeward: [0.5, 0.68],
  /** Work somebody owes a day, and one spell of it before they look up. Seconds. */
  owed: [150, 262],
  spell: [46, 112],
  /** Less than this is no day's work: whatever else there is to do, there is this much of it. Seconds. */
  least: 60,
  /** From fed to very hungry, from fresh to worn out at work, and to wanting company or a change. Seconds. */
  hungryS: 185,
  wearyS: 175,
  lonelyS: 300,
  restlessS: 400,
  /** What a second's walk costs, next to what anybody wants. */
  perSecond: 0.011,
  /** How much of a choice is nobody's business but theirs. */
  whim: 0.16,
  /** What staying where the hands already are is worth. */
  settled: 0.2,
} as const;

/** How somebody is on a day: their hours, what they owe, and how fast each want grows (a second). */
export interface Nature {
  wake: number;
  out: number;
  /** Not before this do they go off to work that is a walk away, and how far into the time for coming home they come. */
  setOff: number;
  back: number;
  end: number;
  leave: number;
  /** Their house's hour for the midday meal. */
  table: number;
  owedS: number;
  spellS: number;
  hungry: number;
  weary: number;
  lonely: number;
  restless: number;
}

export type Stage = "child" | "grown" | "elder";

/** Whose work is out on the land. */
const FIRST_LIGHT: ReadonlySet<Occupation> = new Set(["farmer", "labourer", "forester", "miner", "stonecutter", "herder"]);

const mix = (r: readonly [number, number] | readonly number[], k: number): number => r[0] + (r[1] - r[0]) * (k < 0 ? 0 : k > 1 ? 1 : k);

/**
 * How somebody is on a day. `couple` is the same key for two who share a house and a field: they go out at one hour and
 * come in at one hour, on most days.
 */
export function natureOf(person: string, t: readonly number[], stage: Stage, day: number, house: string, couple: string | null, trade: Occupation | null = null): Nature {
  const own = (what: string) => hash01(`${person}/${what}`);
  const today = (what: string) => hash01(`${person}/day/${day}/${what}`);
  const lark = own("lark") - 0.5;
  // Land and beasts are begun early and left early; a bench of one's own, a stall or an inn is not.
  const keeps = stage !== "grown" ? 0 : trade === null ? 0 : FIRST_LIGHT.has(trade) ? -1 : 1;
  const late = (stage === "child" ? 0.034 : stage === "elder" ? 0.012 : 0) + 0.014 * keeps;
  const wake = LIVING.wake + late + LIVING.lark * lark - 0.008 * t[LEAN.ahead] - 0.006 * t[LEAN.lively] + LIVING.wakeDay * (today("wake") - 0.5);
  // Who thinks ahead is out sooner; who takes their time takes it here first.
  const slow = 0.62 * today("out") + 0.38 * own("out") - 0.14 * t[LEAN.ahead] - 0.1 * t[LEAN.lively];
  let out = wake + mix(LIVING.atHome, stage === "child" ? slow * 0.7 : slow) / WORLD_DAY_S;
  let leave = mix(LIVING.leave, 0.55 * today("leave") + 0.45 * own("leave") + 0.12 * t[LEAN.cheerful]);
  if (couple !== null && hash01(`${couple}/day/${day}/together`) < 0.75) {
    out = Math.max(LIVING.wake + 0.02, LIVING.wake - 0.014 + mix(LIVING.atHome, hash01(`${couple}/day/${day}/out`)) / WORLD_DAY_S);
    leave = mix(LIVING.leave, hash01(`${couple}/day/${day}/leave`));
  }
  const pair = couple !== null && hash01(`${couple}/day/${day}/together`) < 0.75 ? couple : null;
  const off = pair ? hash01(`${pair}/day/${day}/off`) : 0.7 * today("off") + 0.3 * own("off") - 0.1 * t[LEAN.ahead];
  const steady = 0.5 + 0.5 * t[LEAN.ahead] + 0.25 * t[LEAN.lively];
  const social = (t[LEAN.warm] + t[LEAN.forward] + t[LEAN.cheerful]) / 3;
  return {
    setOff: mix(LIVING.setOff, off),
    // Who was there first is done first, mostly.
    back: Math.min(1, Math.max(0, 0.45 * off + 0.55 * (pair ? hash01(`${pair}/day/${day}/back`) : today("back")) + 0.08 * t[LEAN.ahead])),
    wake: Math.min(wake, out - 8 / WORLD_DAY_S),
    out,
    end: mix(LIVING.end, 0.62 * today("end") + 0.38 * (0.5 + 0.5 * t[LEAN.ahead])) + 0.012 * keeps,
    leave,
    table: 0.468 + 0.075 * hash01(`${house}/table`) + 0.02 * (hash01(`${house}/table/${day}`) - 0.5),
    owedS: mix(LIVING.owed, 0.55 * steady + 0.45 * today("owed")),
    spellS: mix(LIVING.spell, 0.6 * steady + 0.4 * own("spell")),
    hungry: (0.86 + 0.28 * own("appetite")) / LIVING.hungryS,
    weary: (1 - 0.3 * t[LEAN.lively] + 0.2 * (own("strength") - 0.5)) * (stage === "elder" ? 1.7 : 1) / LIVING.wearyS,
    lonely: (1 + 0.8 * social) / LIVING.lonelyS,
    restless: (1 + 0.6 * t[LEAN.curious]) / LIVING.restlessS,
  };
}

/** A body through a day: four wants, each 0 when met and about 1 when it is hard to think of anything else. */
export class Wants {
  hunger = 0.1;
  tired = 0.05;
  alone = 0.12;
  restless = 0.05;

  constructor(private readonly n: Nature) {}

  /** So many seconds of something: what grows meanwhile, and what it was good for. */
  pass(secs: number, how: "work" | "walk" | "sit" | "stand" | "in" | "talk" | "eat" | "sleep" | "play"): void {
    const { n } = this;
    this.hunger += n.hungry * secs;
    this.restless += n.restless * secs * (how === "work" ? 1.15 : how === "walk" || how === "play" ? 0.3 : 0.7);
    this.alone += n.lonely * secs * (how === "talk" || how === "play" ? 0 : how === "in" ? 0.5 : 1);
    this.tired += how === "work" ? n.weary * secs : how === "walk" ? n.weary * secs * 0.6 : how === "play" ? n.weary * secs * 0.5 : 0;
    if (how === "sit" || how === "in") this.tired -= secs / 42;
    if (how === "sleep") this.tired -= secs / 25;
    if (how === "eat") (this.tired -= secs / 55), (this.hunger = Math.max(0, this.hunger - secs / 22));
    if (how === "talk") this.alone -= secs / 24;
    this.hunger = Math.min(1.3, this.hunger);
    this.tired = Math.max(0, Math.min(1.3, this.tired));
    this.alone = Math.max(0, Math.min(1.3, this.alone));
    this.restless = Math.min(1.2, this.restless);
  }
}

/** A want as a reason to act: nothing while it is slight, and more than its share once it is not. */
export const urge = (w: number): number => (w <= 0 ? 0 : w * w);

/** What a house needs doing on a day, besides anybody's trade. (A herder's goats are the herder's own work.) */
export type Chore = "water" | "water-again" | "wood" | "washing" | "hens" | "sweep";

/** Each chore's day: how often a house has it, when it may be done, how much it presses, and who is too young or too old for it. */
export const CHORES: Readonly<Record<Chore, { often: number; from: number; to: number; weight: number; minAge: number; maxAge: number }>> = {
  hens: { often: 1, from: 0.26, to: 0.42, weight: 1.12, minAge: 6, maxAge: 90 },
  water: { often: 0.55, from: 0.24, to: 0.5, weight: 1.08, minAge: 10, maxAge: 72 },
  "water-again": { often: 0.25, from: 0.52, to: 0.66, weight: 0.98, minAge: 10, maxAge: 72 },
  sweep: { often: 0.5, from: 0.24, to: 0.6, weight: 0.8, minAge: 8, maxAge: 90 },
  wood: { often: 0.35, from: 0.36, to: 0.64, weight: 0.86, minAge: 15, maxAge: 66 },
  washing: { often: 0.25, from: 0.34, to: 0.58, weight: 0.86, minAge: 14, maxAge: 70 },
};

export interface HouseHand {
  id: string;
  age: number;
  /** Out of the village for most of the day: at sea, in the woods, on the road. */
  far: boolean;
}

/**
 * Who does what about a house on a day. Whoever is about does it, turn and turn about, drawn from the day; those who are
 * away all day do it only where there is nobody else. Returns each person's chores, by id.
 */
export function rosterOf(house: string, day: number, hands: readonly HouseHand[], has: { hens: boolean }): Map<string, Chore[]> {
  const out = new Map<string, Chore[]>();
  const load = new Map<string, number>();
  for (const chore of Object.keys(CHORES) as Chore[]) {
    if (chore === "hens" && !has.hens) continue;
    const spec = CHORES[chore];
    if (spec.often < 1 && hash01(`${house}/${chore}/${day}`) >= spec.often) continue;
    let best: string | null = null;
    let least = Infinity;
    for (const h of hands) {
      if (h.age < spec.minAge || h.age > spec.maxAge) continue;
      const k = hash01(`${h.id}/${chore}/${day}`) + (h.far ? 2 : 0) + 0.7 * (load.get(h.id) ?? 0);
      if (k < least) (least = k), (best = h.id);
    }
    if (best === null) continue;
    load.set(best, (load.get(best) ?? 0) + 1);
    out.set(best, [...(out.get(best) ?? []), chore]);
  }
  return out;
}
