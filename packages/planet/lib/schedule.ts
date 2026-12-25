/**
 * Where everyone in a village is, at any instant (DECISIONS C41): the day a person lives, as a pure
 * function of the settlement, its plan, the world day and the hour.
 *
 * NO TICK. A schedule is a closed form, like the lineage it reads: `whereabouts(day plan, hour)` is
 * arithmetic on a handful of times and places, so two people standing in the same village see the
 * same baker at the same well without a server having moved her there (SOC-3.E stays unanswered and
 * stops blocking the first village). The plan for a day is computed once per world day; an instant
 * inside it is a piecewise evaluation.
 *
 * THE DAY, on the sky's own clock (0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset). There is no one
 * timetable (C141): everybody gets up at an hour of their own, and from then on each next thing is what
 * they would do next — work that is owed, a meal, water for the house, a rest, a look at the sea, a word
 * with somebody (`living.ts` for what they want, `day.ts` for where it is and how long the way there
 * takes, `company.ts` for who they come across). What "work" is comes from their trade, and where it is
 * from the plan: a fisher rows out from the dock, a farmer goes along a furrow of the field nearest home,
 * a smith works at their own door, a trader keeps a stall on the green, a herder is with the goats. The
 * children are on the green by mid-morning and all over the village after; the old have a bench; the
 * smallest stay indoors. In the evening circles of friends stand together on the green, and then they go
 * in, one house after another.
 *
 * WHAT DIFFERS BETWEEN TWO PEOPLE comes from the substrate, never from a die rolled for flavour: the
 * trade, the age, the house, and the temperament (`life.ts`) — someone high on `energy` walks faster and
 * tires later, someone who thinks ahead is out sooner and works longer at a time, someone warm looks for
 * company more often. What differs between one day and another of theirs is keyed on the person and the
 * day, so it is never different between viewers.
 *
 * ONE LIFE AT A TIME. A day is made from the person and the village as it stands, not from anybody
 * else's day; meeting is laid over the days afterwards, in time both had to spare. So a conversation that
 * moves one evening, or a trader on the road, leaves everybody else's day where it was.
 *
 * Pure: no clock, no I/O. Coordinates are planet-local metres, east and north, like the plan.
 */

import { isAiling, isSeaDay } from "./mortality.js";
import { WORLD_DAY_S } from "./worldclock.js";
import { ageYears, hash01, occupationOn, type Person, type Settlement } from "./society.js";
import type { LifeChange } from "./changes.js";
import { eveningOf, type GoalPlace } from "./goals.js";
import { blocked, navGraph, pathLength, route, type NavGraph } from "./nav.js";
import { weatherOn } from "./weather.js";
import { friendCircles } from "./social.js";
import { gatheringsOn, type Gathering } from "./events.js";
import { present, temperaments } from "./life.js";
import { BENCH, benchSeat, gravesOn, householdOn, residentsOn, type Plot, type Point, type VillagePlan } from "./village.js";
import { isMarketDay, isTravelDay, stallOf } from "./markets.js";
import { socialGraph } from "./social.js";
import { weatherAt } from "./weather.js";
import { animalsOf } from "./animals.js";
import { LEAN, LIVING, natureOf, rosterOf, type Doing, type HouseHand, type Load, type Stage } from "./living.js";
import { Living, PLAY_RATE, Run, along, dist, doingsOf, dueAt, placeOf, toward, worksOnDock, type Body, type Grounds, type Handwork, type Seg } from "./day.js";
import { meet, type Met } from "./company.js";

// ── the dials ───────────────────────────────────────────────────────────────────

export const SCHEDULE = {
  /** Strolling pace, metres per second, before temperament. The player walks 1.65. */
  walkMps: 1.2,
  /** A boat under oars and sail, metres per second. */
  boatMps: 2.5,
  /** The least time a boat spends at its ground, as a fraction of a day: about forty real seconds. */
  minFishing: 0.06,
  wake: 0.235,
  workEnd: 0.6,
  /** When the green fills, and when the last of them go in. */
  gatherEnd: 0.8,
  /** When the last of the young who stay out round the well go in (C84): about ten at night. */
  lateEnd: 0.885,
  /** The night watch (C84): how long they stop at each place on the round, and when the one who watched last night is up again. */
  watchPause: 0.008,
  watchUp: 0.52,
  /** Children are put to bed first, and the old go in early. */
  childBed: 0.76,
  elderBed: 0.77,
  /** The day's jitter, as a fraction of a day. ±0.015 is about eleven real seconds. */
  jitter: 0.015,
  /** Under this age a person is indoors all day: carried, not walking. */
  infantYears: 4,
  childYears: 13,
  elderYears: 68,
  /** How far beyond the outermost house the outbound workers walk before they are out of sight. */
  outboundM: 140,
} as const;

/** What a person is doing, for the pose. */
/** `mourn`: standing at a grave with the head bowed (C52). */
export type Activity = "walk" | "work" | "stoop" | "sit" | "stand" | "play" | "row" | "fish" | "mourn";

export interface Whereabouts {
  x: number;
  y: number;
  /** Radians, planet-local (0 east, π/2 north): the way they face. */
  heading: number;
  activity: Activity;
  /** Walking speed relative to a stroll, for the gait; 0 standing. */
  speed: number;
  /** Indoors, asleep, or out of the village. */
  visible: boolean;
  /** The boat they are in, by mooring index, while they are at sea. */
  boat: number | null;
  /** What the hands do, where it is not their trade's own work (C141), and what is carried. */
  task?: Handwork;
  carry?: Load;
}

export interface Mooring {
  household: number;
  x: number;
  y: number;
  heading: number;
  /** Drawn up on the shore because the dock was full: it stays there. */
  ashore: boolean;
}

/** A leg of somebody's day: from `from` to `to`, leaving at `t0`, arriving at `t1`. */
interface Leg {
  t0: number;
  t1: number;
  from: Point;
  to: Point;
  /** The way round, between `from` and `to` (C46): empty when the straight walk is clear. */
  via: Point[];
  carry?: Load;
}

/** A still part of a day: at `at`, doing `activity`, facing `heading`, from `t0` to `t1`. */
interface Stay {
  t0: number;
  t1: number;
  at: Point;
  heading: number;
  activity: Activity;
  /** How far about `at` a running child gets, metres; 0 for whoever stays put (C141: work moves on in steps, not in slides). */
  wander: number;
  task?: Handwork;
  carry?: Load;
  /** Where in the boat, metres along it from the middle, for two of a family rowing out together. */
  seat?: number;
}

export interface DayPlan {
  person: string;
  /** Times outside every leg and stay are indoors. */
  legs: Leg[];
  stays: Stay[];
  /** Relative walking speed. */
  pace: number;
  /** The boat this person goes out in, by mooring index, if any. */
  boat: number | null;
  /** The whole day from midnight to midnight, in and out of doors, as they would tell it (C141). */
  doings: Doing[];
}

// ── places ──────────────────────────────────────────────────────────────────────

/** One jittered number per person per day per purpose. */
const jitter = (person: string, day: number, what: string): number => hash01(`${person}/day/${day}/${what}`) - 0.5;

/** The step in front of a house's door. */
export function doorOf(plot: Plot): Point {
  return along({ x: plot.x, y: plot.y }, plot.facing, plot.depthM / 2 + 1.1);
}

/**
 * A seat on one of the green's benches: two to a bench, a metre apart, facing the well. `taken` is
 * the seats the old already given one today hold: the one a person's hash picks, or the next free
 * after it, so no two are ever drawn in the same place. Past the last seat, a spot on the green.
 */
function elderSeat(plan: VillagePlan, person: string, taken: Set<number>): { at: Point; heading: number } {
  const seats = plan.benches.length * BENCH.seats.length;
  if (seats === 0 || taken.size >= seats) return { at: greenSpot(plan, person, 0.8), heading: 0 };
  let k = Math.floor(hash01(`${person}/bench`) * seats);
  while (taken.has(k)) k = (k + 1) % seats;
  taken.add(k);
  const seat = benchSeat(plan, plan.benches[Math.floor(k / BENCH.seats.length)], BENCH.seats[k % BENCH.seats.length]);
  return { at: { x: seat.x, y: seat.y }, heading: seat.heading };
}

/** A seat on the green, somewhere round the well, the same one every evening. */
function greenSpot(plan: VillagePlan, person: string, ring: number): Point {
  const a = hash01(`${person}/green`) * Math.PI * 2;
  return along(plan.centre, a, plan.greenRadiusM * ring);
}

/**
 * The boats of a day: one for every household living with a fisher in it, moored along the dock from
 * its end inward, both sides, and drawn up on the shore beside it when the dock is full. Pure, so the
 * drawing and the schedule agree about which boat is whose.
 */
export function mooringsOn(s: Settlement, plan: VillagePlan, day: number): Mooring[] {
  const dock = plan.dock;
  if (!dock) return [];
  const owners: number[] = [];
  for (const plot of plan.plots) {
    const h = householdOn(s, plot, day);
    if (h === null) continue;
    const fishes = s.people.some(
      (p) =>
        occupationOn(p, day) === "fisher" &&
        present(s, p, day) &&
        (p.household === h.index || p.bornInto === h.index),
    );
    if (fishes) owners.push(h.index);
  }
  const c = Math.cos(dock.heading);
  const sn = Math.sin(dock.heading);
  return owners.map((household, i) => {
    const slot = Math.floor(i / 2);
    const side = i % 2 === 0 ? 1 : -1;
    const at = dock.lengthM - 3 - slot * 5;
    if (at > 3) {
      return { household, x: dock.root.x + c * at - sn * side * 2.1, y: dock.root.y + sn * at + c * side * 2.1, heading: dock.heading, ashore: false };
    }
    const k = slot - Math.floor((dock.lengthM - 6) / 5);
    return {
      household,
      x: dock.root.x - c * (3 + k * 0.5) - sn * side * (4 + k * 2.2),
      y: dock.root.y - sn * (3 + k * 0.5) + c * side * (4 + k * 2.2),
      heading: dock.heading + side * 1.2,
      ashore: true,
    };
  });
}

// ── the boats' day ──────────────────────────────────────────────────────────────

export interface BoatDay {
  mooring: Mooring;
  /** Leaves the dock, reaches the fishing ground, leaves it, is moored again. */
  t: [number, number, number, number];
  ground: Point;
}

/** When a household's boat goes out and where it fishes. A boat drawn up ashore stays ashore. */
export function boatDay(plan: VillagePlan, mooring: Mooring, index: number, day: number): BoatDay | null {
  if (mooring.ashore || !plan.dock) return null;
  const key = `${plan.name}/${mooring.household}`;
  // Each boat at an hour of its own (C141), none before a stranger could have kept it in (`fates.ts`).
  const out = SCHEDULE.wake + 0.085 + jitter(key, day, "sail") * 0.05;
  const home = SCHEDULE.workEnd - 0.036 + jitter(key, day, "home") * 0.085;
  // Out along the dock's own heading, fanned so two boats do not sit on each other.
  const fan = (hash01(`${key}/fan`) - 0.5) * 1.1 + (index % 2 === 0 ? 0.12 : -0.12);
  let ground = along(plan.dock.tip, plan.dock.heading + fan, 60 + hash01(`${key}/reach`) * 120);
  let sailDays = dist(mooring, ground) / (SCHEDULE.boatMps * WORLD_DAY_S);
  // A day is twelve real minutes (C24), so a long row out can eat the time there is to fish in.
  // The first version did, and `schedule.test.ts` caught boats turning for home before they had
  // arrived. The ground is pulled in along its own bearing until the fishing fits.
  const most = Math.max(0.01, (home - out - SCHEDULE.minFishing) / 2);
  if (sailDays > most) {
    const k = most / sailDays;
    ground = { x: mooring.x + (ground.x - mooring.x) * k, y: mooring.y + (ground.y - mooring.y) * k };
    sailDays = most;
  }
  return { mooring, t: [out, out + sailDays, home - sailDays, home], ground };
}

/** Where a boat is at an hour: moored, under way, or riding at its ground. */
export function boatAt(b: BoatDay | null, mooring: Mooring, t: number): { x: number; y: number; heading: number; moving: boolean } {
  if (b === null || t <= b.t[0] || t >= b.t[3]) return { x: mooring.x, y: mooring.y, heading: mooring.heading, moving: false };
  const [t0, t1, t2, t3] = b.t;
  const m: Point = mooring;
  if (t < t1) {
    const k = (t - t0) / (t1 - t0);
    return { x: m.x + (b.ground.x - m.x) * k, y: m.y + (b.ground.y - m.y) * k, heading: toward(m, b.ground), moving: true };
  }
  if (t > t2) {
    const k = (t - t2) / (t3 - t2);
    return { x: b.ground.x + (m.x - b.ground.x) * k, y: b.ground.y + (m.y - b.ground.y) * k, heading: toward(b.ground, m), moving: true };
  }
  // At the ground: a slow swing on the anchor line.
  const swing = Math.sin((t - t1) * 900) * 0.5;
  return { x: b.ground.x + Math.cos(swing) * 3, y: b.ground.y + Math.sin(swing) * 3, heading: swing + Math.PI / 2, moving: false };
}

// ── a person's day ──────────────────────────────────────────────────────────────

const OUTBOUND = new Set(["herder", "forester", "miner", "stonecutter", "carter"]);

/**
 * Who keeps the night watch (C84) on the night that begins at the end of `night`: one of the grown,
 * two in a big village, chosen afresh each night. Not a fisher (the boats go out before first light),
 * not someone on the road to the market, not a visitor, not the ill.
 */
export function watchOn(s: Settlement, plan: VillagePlan, night: number): string[] {
  const market = plan.market ?? null;
  const away = market !== null && isTravelDay(market, night) ? new Set(market.goers) : null;
  const eligible = residentsOn(s, plan, night)
    .map((r) => r.person)
    .filter((p) => {
      const age = ageYears(p, night);
      return age >= 20 && age < 60 && !p.visiting && !isAiling(p, night) && occupationOn(p, night) !== "fisher" && !away?.has(p.id);
    })
    .sort((a, b) => hash01(`${a.id}/watch/${night}`) - hash01(`${b.id}/watch/${night}`));
  return eligible.slice(0, eligible.length > 24 ? 2 : 1).map((p) => p.id);
}

/**
 * The night watch's round (C84): out in the lane before a house in every few, the way in, the dock,
 * in order round the green, and only places a body can stand.
 */
function watchStops(plan: VillagePlan, nav: NavGraph): Point[] {
  const c = plan.centre;
  const plots = [...plan.plots].sort((a, b) => toward(c, doorOf(a)) - toward(c, doorOf(b)));
  const every = Math.max(1, Math.round(plots.length / 6));
  const stops = plots.filter((_, i) => i % every === 0).map((plot) => along(doorOf(plot), plot.facing, 2));
  stops.push(plan.arrival);
  if (plan.dock) stops.push(along(plan.dock.root, plan.dock.heading, 1));
  return stops.filter((q) => !blocked(nav, q)).sort((a, b) => toward(c, a) - toward(c, b));
}

/**
 * Everyone's plan for a world day. Computed once per day; `whereabouts` evaluates an instant of it.
 * Infants are left out: they are carried, and nothing in this file draws a carried child.
 */
export function dayPlans(
  s: Settlement,
  plan: VillagePlan,
  day: number,
  /** The cell's changes (C44): a talk goal or a decision to leave moves someone's evening. */
  changes: readonly LifeChange[] = [],
): { plans: DayPlan[]; boats: (BoatDay | null)[]; moorings: Mooring[] } {
  const v = villageOn(s, plan, day);
  // Kept ashore by a stranger that day (C66): the house's boat stays in, and its crew has another day.
  const kept = new Set<number>();
  for (const c of changes) {
    if (c.kind !== "ashore" || c.day !== day) continue;
    const p = s.people.find((x) => x.id === c.person);
    if (p) kept.add(houseOf(p, day));
  }
  const boats = kept.size === 0 ? v.boats : v.boats.map((b, i) => (kept.has(v.moorings[i].household) ? null : b));
  const changed = new Set(changes.map((c) => c.person));
  // The market (C58): the day before it the traders and carters are on the road to the partner and
  // away overnight; on the day they come in from that road and stand at the stall.
  const market = plan.market ?? null;
  const travelling = market !== null && isTravelDay(market, day);
  const selling = market !== null && isMarketDay(market, day);

  const plans = v.people.map((q): DayPlan => {
    const { p } = q.b;
    if (q.visits) return v.ordinary(q);
    if (market !== null && (travelling || selling) && q.grown && market.goers.includes(p.id)) return finish(q, v.toMarket(q, market, selling, evening(p)));
    if (q.boat !== null && kept.has(q.household)) return finish({ ...q, boat: null }, v.evening(v.byDay({ ...q, boat: null }), evening(p)));
    const other = q.grown ? evening(p) : null;
    return other === null ? v.ordinary(q) : finish(q, v.evening(v.met(q), other));
  });
  return { plans, boats, moorings: v.moorings };

  /** The evening, where a conversation has sent it somewhere (C44). */
  function evening(p: Person): Evening | null {
    return changed.has(p.id) ? eveningOf(s, p, day, changes) : null;
  }
}

type Evening = { place: GoalPlace; target: string | null };

/** Somebody with a day out of doors, and what of the village's day is theirs. */
interface Villager {
  b: Body & { p: Person };
  pace: number;
  household: number;
  /** Of an age to work and to have an evening of their own. */
  grown: boolean;
  visits: boolean;
  /** The boat they row out in, and where in it they sit. */
  boat: number | null;
  seat: number;
  bench: { at: Point; heading: number } | null;
  going: { g: Gathering; at: Point; heading: number } | null;
  /** On watch last night: out from midnight, and asleep until midday. */
  watched: boolean;
}

/** A day lived as far as its evening. */
interface ByDay {
  q: Villager;
  segs: Seg[];
  clock: number;
  here: Point;
  /** Nothing comes after it: a burial in the family, the road, the sea, the very young and the old. */
  over: boolean;
  /** They have not eaten since the morning. */
  hungry: boolean;
}

/** Whose house somebody sleeps in: their own once they have paired, the one they were born into until then. */
const houseOf = (p: { partnerDay: number | null; household: number; bornInto: number }, day: number): number => (p.partnerDay !== null && p.partnerDay <= day ? p.household : p.bornInto);

/** The pieces of a day as a plan: what is out of doors, in order, and what the whole of it was. */
function finish(q: Pick<Villager, "b" | "pace" | "boat">, segs: readonly Seg[]): DayPlan {
  const legs: Leg[] = [], stays: Stay[] = [];
  for (const x of segs) {
    if (x.t1 - x.t0 <= 0) continue;
    const carry = x.carry ? { carry: x.carry } : {};
    if (x.kind === "leg") legs.push({ t0: x.t0, t1: x.t1, from: x.from, to: x.to, via: x.via, ...carry });
    else if (x.kind === "stay") stays.push({ t0: x.t0, t1: x.t1, at: x.to, heading: x.heading, activity: x.activity, wander: x.wander, ...(x.seat === undefined ? {} : { seat: x.seat }), ...(x.task ? { task: x.task } : {}), ...carry });
  }
  return { person: q.b.id, legs, stays, pace: q.pace, boat: q.boat, doings: doingsOf(segs) };
}

interface Village {
  people: Villager[];
  boats: (BoatDay | null)[];
  moorings: Mooring[];
  /** The day of somebody nothing has been changed for. */
  ordinary(q: Villager): DayPlan;
  /** Their day as far as the evening: alone (`byDay`), and with whoever they came across in it (`met`). */
  byDay(q: Villager): ByDay;
  met(q: Villager): ByDay;
  evening(d: ByDay, other: Evening | null): Seg[];
  toMarket(q: Villager, market: NonNullable<VillagePlan["market"]>, selling: boolean, other: Evening | null): Seg[];
}

const REAL = 1 / WORLD_DAY_S;
const between = (a: number, b: number, k: number): number => a + (b - a) * Math.min(1, Math.max(0, k));
const memo = new WeakMap<Settlement, { plan: VillagePlan; day: number; v: Village }[]>();

/**
 * A village on a day, with everybody's ordinary day in it. Nothing in here has heard of the changes or of the market:
 * those move one person, and `dayPlans` gives that person another day. The last few are kept, because the page, the
 * talk and the network all ask for the same one.
 */
function villageOn(s: Settlement, plan: VillagePlan, day: number): Village {
  let kept = memo.get(s);
  if (!kept) memo.set(s, (kept = []));
  const known = kept.find((k) => k.plan === plan && k.day === day);
  if (known) return known.v;
  const v = villageOf(s, plan, day);
  kept.unshift({ plan, day, v });
  if (kept.length > 4) kept.pop();
  return v;
}

function villageOf(s: Settlement, plan: VillagePlan, day: number): Village {
  const moorings = mooringsOn(s, plan, day);
  // The day's weather (C48): in a storm no boat goes out, and rain or snow sends everyone in early.
  const weather = weatherOn(s.seed, s.cell, s.geography, day, s);
  const wet = weather.kind === "rain" || weather.kind === "snow" || weather.kind === "storm" ? weather.fall : 0;
  const falls = Array.from({ length: 48 }, (_, i) => wet > 0 && ["rain", "snow", "storm"].includes(weatherAt(s.seed, s.cell, s.geography, day, (i + 0.5) / 48, s).kind));
  // A burial, a wedding, a new child's callers (C52): whoever goes, goes after work; and a household
  // with a fisher among them keeps its boat in for the day.
  const going = new Map<string, { g: Gathering; at: Point; heading: number }>();
  for (const g of gatheringsOn(s, plan, day)) {
    for (const id of [...g.centre, ...g.guests]) {
      const place = g.places.get(id);
      if (place && !going.has(id)) going.set(id, { g, ...place });
    }
  }
  const ashore = new Set<number>();
  if (going.size > 0) for (const p of s.people) if (going.has(p.id) && occupationOn(p, day) === "fisher") ashore.add(houseOf(p, day));
  // A fisher's last day (C66): they go out under a wrong sky, storm or none, and the boat does not
  // turn for home.
  const lost = new Set<number>();
  for (const p of s.people) if (isSeaDay(p, day) && present(s, p, day)) lost.add(houseOf(p, day));
  const boats = moorings.map((m, i) => {
    if (lost.has(m.household) && !ashore.has(m.household)) {
      const b = boatDay(plan, m, i, day);
      return b ? { ...b, t: [b.t[0], b.t[1], 2, 2] as [number, number, number, number] } : null;
    }
    return weather.kind === "storm" || ashore.has(m.household) ? null : boatDay(plan, m, i, day);
  });
  const boatOf = new Map(moorings.map((m, i) => [m.household, i]));

  // Every leg goes round the houses, not through them (C46): one graph for the village, many walks. And onto the dock
  // from the land, not across the water to the middle of it (C141).
  const nav = navGraph(plan);
  const ways = new Map<string, Point[]>();
  const { dock } = plan;
  const over = (p: Point): number | null => {
    if (!dock) return null;
    const dx = p.x - dock.root.x, dy = p.y - dock.root.y, c = Math.cos(dock.heading), n = Math.sin(dock.heading), u = dx * c + dy * n;
    return u > 0.6 && u < dock.lengthM + 1 && Math.abs(-dx * n + dy * c) < 3 ? u : null;
  };
  const way = (a: Point, b: Point): Point[] => {
    const k = `${a.x.toFixed(2)},${a.y.toFixed(2)}>${b.x.toFixed(2)},${b.y.toFixed(2)}`;
    let w = ways.get(k);
    if (w === undefined) {
      const ua = over(a), ub = over(b);
      if (dock && (ua === null) !== (ub === null)) {
        const foot = along(dock.root, dock.heading, 0.3), u = (ua ?? ub)!, on = along(dock.root, dock.heading, u);
        // Beside the dock is a boat: along the planks as far as it, and then the step across.
        const planks = dist(on, ua === null ? b : a) > 0.3 ? [foot, on] : [foot];
        w = ua === null ? [...route(nav, a, foot), ...planks] : [...planks.reverse(), ...route(nav, foot, b)];
      } else w = route(nav, a, b);
      ways.set(k, w);
    }
    return w;
  };
  const doors = plan.plots.map(doorOf);
  const grounds: Grounds = {
    plan, day, wet, way,
    metres: (a, b) => pathLength([a, ...way(a, b), b]),
    clear: (p) => !blocked(nav, p),
    free: (p) => !blocked(nav, p) && !doors.some((q) => dist(p, q) < 0.75),
    wetAt: (hour) => falls[Math.max(0, Math.min(47, Math.floor(hour * 48)))],
  };
  const residents = residentsOn(s, plan, day);
  const temper = temperaments(s);

  // Whose door and whose grave an evening or a visit may go to.
  const doorOfPerson = new Map(residents.map(({ person, plot }) => [person.id, doorOf(plot)]));
  const graves = new Map(gravesOn(s, plan, day).map((g) => [g.person, { x: g.x, y: g.y }]));
  // Friends stand together in the evening (C49): each circle of friends gathers at one spot on the
  // green, named by its least id, and its members stand round it.
  const circle = friendCircles(s, day);
  const members = new Map<string, string[]>();
  for (const { person } of residents) {
    const k = circle.get(person.id) ?? person.id;
    const list = members.get(k);
    if (list) list.push(person.id);
    else members.set(k, [person.id]);
  }
  const hosting = new Set(s.people.filter((q) => q.visiting).map((q) => q.visiting as string));
  // Where on the green a circle stands, inside its edge (C84), and a spot that is clear of the well,
  // the benches and anything else standing there, or the green's old ring if it is not.
  const ringOf = (k: string) => 0.35 + 0.55 * hash01(`${k}/ring`);
  const onGreen = (spot: Point, id: string): Point => (blocked(nav, spot) ? greenSpot(plan, id, 0.9) : spot);
  // The night watch (C84): tonight's, and last night's, who are still out until first light. At
  // midnight each stands by the well at a spot of their own, which both days' plans agree on, so the
  // round goes on across the turn of the day without a jump.
  const watchTonight = new Set(watchOn(s, plan, day));
  const watchedLastNight = new Set(watchOn(s, plan, day - 1));
  const stops = watchTonight.size + watchedLastNight.size > 0 ? watchStops(plan, nav) : [];
  const midnightSpot = (id: string): Point => onGreen(along(plan.centre, hash01(`${id}/watch-well`) * Math.PI * 2, 2.3), id);
  const eveningSpotOf = (id: string): Point => {
    const k = circle.get(id) ?? id;
    const group = members.get(k) ?? [id];
    if (group.length <= 1) return onGreen(greenSpot(plan, id, 0.5 + 0.45 * hash01(`${id}/alone`)), id);
    // Each circle somewhere of its own on the green, not all on one ring: a green of friends, not a crowd.
    const centre = greenSpot(plan, k, ringOf(k));
    const i = group.indexOf(id);
    const a = (i / group.length) * Math.PI * 2 + hash01(`${k}/circle`) * Math.PI;
    const r = 0.7 + 0.11 * group.length;
    return onGreen({ x: centre.x + Math.cos(a) * r, y: centre.y + Math.sin(a) * r }, id);
  };

  // ── who there is ───────────────────────────────────────────────────────────

  const animals = animalsOf(s, plan, day);
  const herds = new Map(animals.filter((a) => a.kind === "goat").map((a) => [a.household, a.range]));
  const yards = new Map(animals.filter((a) => a.kind === "hen").map((a) => [a.household, a.home]));
  // What each house needs doing today, and who of it does it.
  const houses = new Map<number, HouseHand[]>();
  const FAR = new Set(["fisher", "herder", "forester", "miner", "stonecutter", "carter", "trader"]);
  for (const { person: p } of residents) {
    const age = ageYears(p, day);
    if (age < SCHEDULE.infantYears || p.visiting || isAiling(p, day)) continue;
    const h = houseOf(p, day), list = houses.get(h) ?? [];
    list.push({ id: p.id, age, far: FAR.has(occupationOn(p, day)) || watchedLastNight.has(p.id) });
    houses.set(h, list);
  }
  const chores = new Map([...houses].flatMap(([h, hands]) => [...rosterOf(`${s.cell}/${h}`, day, hands, { hens: yards.has(h) })]));
  /** Two who share a house and a field go out to it together. */
  const together = (p: Person): string | null => {
    if (p.partner === null || p.partnerDay === null || p.partnerDay > day) return null;
    const o = s.people[p.partner], land = (q: Person) => ["farmer", "labourer"].includes(occupationOn(q, day));
    return o && present(s, o, day) && land(p) && land(o) ? `${s.cell}/${Math.min(p.index, o.index)}+${Math.max(p.index, o.index)}` : null;
  };

  /** Each of a house has places of their own at it (C141), counted by who belongs there and not by who is in: nobody's coming or going moves anybody else. */
  const ofHouse = new Map<number, number>(), rank = new Map<string, number>(), net: string[] = [];
  for (const p of s.people) {
    if (p.visiting || p.deathDay <= day || ageYears(p, day) < SCHEDULE.infantYears) continue;
    const h = houseOf(p, day), n = ofHouse.get(h) ?? 0;
    rank.set(p.id, n);
    ofHouse.set(h, n + 1);
    if (dock && worksOnDock(p.id, occupationOn(p, day))) net.push(p.id);
  }

  const people: Villager[] = [];
  /** Bench seats given out today, so two of the old are never on one (see `elderSeat`); and places in a boat. */
  const seatsTaken = new Set<number>();
  const aboard = new Map<number, number>();
  for (const { person: p, plot } of residents) {
    const age = ageYears(p, day);
    // Infants are carried, and the ill keep to their beds (C66): neither has a day out of doors.
    if (age < SCHEDULE.infantYears || isAiling(p, day)) continue;
    const t = temper.get(p.id)!;
    const trade = occupationOn(p, day);
    const stage: Stage = age < SCHEDULE.childYears ? "child" : age >= SCHEDULE.elderYears ? "elder" : "grown";
    const pace = (0.86 + 0.14 * (t[LEAN.lively] + 1)) * (stage === "elder" ? 0.72 : stage === "child" ? 1.1 : 1);
    const household = houseOf(p, day), house = `${s.cell}/${household}`;
    const boatIndex = boatOf.get(household);
    const rows = stage === "grown" && trade === "fisher" && boatIndex !== undefined && boats[boatIndex] !== null && !p.visiting;
    const seat = rows ? (aboard.get(boatIndex) ?? 0) : 0;
    if (rows) aboard.set(boatIndex, seat + 1);
    people.push({
      b: { p, id: p.id, age, stage, trade, lean: t, nature: natureOf(p.id, t, stage, day, house, stage === "grown" ? together(p) : null, trade), v: SCHEDULE.walkMps * pace * WORLD_DAY_S, plot, door: doorOf(plot), house, chores: chores.get(p.id) ?? [], hens: yards.get(household) ?? null, place: placeOf(plot, doorOf(plot), rank.get(p.id) ?? 0, grounds.free), berth: [Math.max(0, net.indexOf(p.id)), Math.max(1, net.length)] },
      pace, household,
      grown: stage === "grown",
      visits: !!p.visiting,
      boat: rows ? boatIndex : null,
      seat: seat === 0 ? -0.55 : 0.75,
      bench: stage === "elder" && !p.visiting ? elderSeat(plan, p.id, seatsTaken) : null,
      going: going.get(p.id) ?? null,
      watched: watchedLastNight.has(p.id) && !rows,
    });
  }

  /** Whose grave they go to, today: the one they were married to, or a parent or a child not long dead. */
  const graveFor = (p: Person): { at: Point; who: string } | null => {
    const near: Person[] = [];
    if (p.partner !== null) near.push(s.people[p.partner]);
    for (const i of p.parents ?? []) near.push(s.people[i]);
    for (const q of s.people) if (q.parents?.includes(p.index)) near.push(q);
    for (const q of near) {
      const g = q && q.deathDay < day ? graves.get(q.id) : undefined;
      if (!g) continue;
      const since = day - q.deathDay, often = since < 12 ? 0.6 : since < 60 ? 0.22 : q.index === p.partner ? 0.08 : 0;
      if (hash01(`${p.id}/grave/${q.id}/${day}`) < often) return { at: { x: g.x, y: g.y - 1.1 }, who: q.id };
    }
    return null;
  };

  /** Where the children are after the midday meal, one place after another, the bigger and the smaller apart. */
  const playAt = (q: Villager) => (slot: number): { at: Point; r: number; where: "green" | "lane" | "dock" | "field" | "step" } => {
    const { b } = q, big = b.age >= 8, k = (x: string) => hash01(`${s.cell}/${day}/${big ? "big" : "small"}/${slot}/${x}`), mine = (x: string) => hash01(`${b.id}/${day}/${slot}/${x}`);
    const off = (c: Point, r: number, where: "green" | "lane" | "dock" | "field", run: number) => {
      const p = along(c, mine("a") * Math.PI * 2, r * (0.5 + 0.5 * mine("r")));
      return blocked(nav, p) ? null : { at: p, r: run, where };
    };
    const own = { at: grounds.clear(along(b.door, b.plot.facing, 2.2)) ? along(b.door, b.plot.facing, 2.2) : b.door, r: 1.5, where: "lane" as const };
    if (mine("alone") < (big ? 0.15 : 0.35)) return own;
    const pick = k("where");
    if (big && pick < 0.2 && dock) return { at: along(dock.root, dock.heading, 1.5 + mine("a") * 3), r: 0.5, where: "dock" };
    if (big && pick < 0.42 && plan.fields.length > 0) {
      const f = plan.fields[Math.floor(k("field") * plan.fields.length)], a = toward(f, plan.centre), at = off(along(f, a, Math.min(f.widthM, f.lengthM) / 2 + 2.5), 2.4, "field", 2.6);
      if (at && dist(at.at, b.door) < 60) return at;
    }
    return off(along(plan.centre, k("green") * Math.PI * 2, plan.greenRadiusM * (0.45 + 0.35 * k("ring"))), 2.6, "green", plan.greenRadiusM * 0.24) ?? own;
  };

  // ── a day, as far as its evening ───────────────────────────────────────────

  /** To the gathering and through it (C52), facing what it is about. */
  const attend = (run: Run, q: Villager) => {
    const { g, at, heading } = q.going!;
    run.about("gathering", g.kind === "funeral" ? "graveyard" : g.kind === "wedding" ? "green" : "theirs", g.about);
    run.go(at);
    run.till(g.t1 + jitter(q.b.id, day, "gather") * 0.03, heading, g.kind === "funeral" ? "mourn" : "stand");
  };
  /** In for the night: something to eat if they have not, a while by the fire, and to bed. */
  const bed = (run: Run, q: Villager, supped: boolean) => {
    const { b } = q, k = hash01(`${b.id}/fire/${day}`);
    run.about(supped ? "indoors" : "supper", "home");
    run.go(b.door);
    run.stay(2, b.plot.facing + Math.PI, "stand");
    run.out(run.clock + (supped ? 10 + 26 * k : 24 + 20 * k) * REAL, "eat");
    run.about("bed", "home").out(1, "sleep");
  };
  /**
   * Round the houses on watch (C84) until `end`, from the nearest stop on and the same way round
   * every time, a moment's stop at each looking out; at `end`, at `finish`, facing the well.
   */
  const round = (run: Run, end: number, finish: Point) => {
    run.about("watch", "round");
    if (stops.length > 0) {
      let i = stops.reduce((best, q, k) => (dist(q, run.here) < dist(stops[best], run.here) ? k : best), 0);
      for (let n = 0; n < 4 * stops.length; n++) {
        const next = stops[i % stops.length];
        if (run.clock + (grounds.metres(run.here, next) + grounds.metres(next, finish)) / run.v + SCHEDULE.watchPause > end) break;
        run.go(next);
        run.stay(SCHEDULE.watchPause * WORLD_DAY_S, toward(plan.centre, next), "stand");
        i++;
      }
    }
    run.go(finish);
    run.till(end, toward(finish, plan.centre), "stand");
  };

  const byDay = (q: Villager): ByDay => {
    const { b } = q, { nature: n } = b;
    const herd = b.trade === "herder" ? (herds.get(q.household) ?? null) : null;
    // Up at midday after a night of it; sooner where there is somebody to bury.
    const up = Math.min(SCHEDULE.watchUp + jitter(b.id, day, "up") * 0.02, q.going ? q.going.g.t0 - (grounds.metres(b.door, q.going.at) / b.v) - 14 * REAL : 1);
    const life = new Living(b, grounds, herd, q.bench, b.stage === "child" || q.going ? null : graveFor(b.p), q.watched ? up + 0.14 : 0), { run } = life;
    const due = q.going ? dueAt(q.going) : null, mourns = q.going?.g.kind === "funeral" && q.going.g.family.includes(b.id);
    const done = (over = false): ByDay => ({ q, segs: run.segs, clock: run.clock, here: run.here, over, hungry: life.hungry });
    if (q.watched) {
      // Out from midnight by the well, round the houses until first light, in to sleep the morning, up at midday.
      run.here = midnightSpot(b.id);
      round(run, SCHEDULE.wake - 0.02, b.door);
      run.about("bed", "home");
      run.stay(2.8, b.plot.facing + Math.PI, "stand");
      run.out(up - 0.02, "sleep");
      run.about("waking", "home").out(up, "eat");
      life.leaveHouse();
    } else if (q.boat !== null) {
      // Down to the dock in time for the boat, out in it, back, and up again with what they caught.
      const t = boats[q.boat]!.t, m = moorings[q.boat], at = along(m, m.heading, q.seat);
      const off = t[0] - (grounds.metres(b.door, at) / b.v) - (3 + 11 * hash01(`${b.id}/early/${day}`)) * REAL;
      life.morning(Math.min(n.wake, off - 14 * REAL), off);
      run.about("sea", "dock");
      run.go(at);
      run.till(t[0], m.heading, "stand");
      run.about("sea", "boat");
      run.till(Math.min(1, t[3]), m.heading, "fish", { seat: q.seat });
      if (t[3] >= 1) return done(true);
      run.about("landing", "dock");
      run.stay(4 + 5 * hash01(`${b.id}/landing/${day}`), m.heading + Math.PI / 2, "stand");
      life.goIn(run.clock + (run.far(b.door) + 16 + 12 * hash01(`${b.id}/ate/${day}`)) * REAL, "eat", "basket");
      life.leaveHouse();
      life.through(n.end + 0.012, due);
      return done();
    } else {
      // Not before their animals are let out, or after them: a herder goes with the goats.
      const out = b.trade === "herder" && herd ? 0.292 + 0.012 * hash01(`${b.id}/out/${day}`) : Math.min(n.out, b.stage === "grown" ? 0.425 - life.away(b.door) / b.v : 1);
      life.morning(Math.min(n.wake, out - 10 * REAL), out);
    }

    if (b.stage === "child") {
      const lesson = greenSpot(plan, b.id, 0.55);
      const bedBy = SCHEDULE.childBed + jitter(b.id, day, "play") * 0.05 - 0.08 * wet;
      life.childhood(playAt(q), lesson, bedBy, due);
      if (q.going) {
        attend(run, q);
        if (!mourns) life.play({ at: lesson, r: plan.greenRadiusM * 0.3, where: "green" }, bedBy);
      }
      bed(run, q, !q.going);
      return done(true);
    }
    if (!q.watched) {
      life.leaveHouse();
      if (!(b.trade === "herder" && herd)) life.onStep(due);
    }
    if (b.stage === "elder") {
      const leave = SCHEDULE.elderBed - 0.032 + jitter(b.id, day, "bed") * 0.075 - 0.1 * wet;
      life.through(due ? due.t : leave, due);
      if (q.going) {
        attend(run, q);
        if (!mourns) life.through(leave);
      }
      bed(run, q, false);
      return done(true);
    }
    // A herder is out until the goats come in (`ANIMALS.herdOut`), the rest until their own hour.
    // Whoever works a long way off sets out for home in time for the evening.
    const last = Math.max(LIVING.homeward[0], Math.min(LIVING.homeward[1], 0.692 - life.away(plan.centre) / b.v)) - 0.06 * wet;
    const end = (b.trade === "herder" && herd ? Math.min(0.7, 0.722 - life.away(b.door) / b.v) + 0.012 * hash01(`${b.id}/back/${day}`) : life.away(b.door) / b.v > 12 * REAL ? between(LIVING.homeward[0], last + 0.06 * wet, n.back) : n.end) - 0.06 * wet;
    const gone = OUTBOUND.has(b.trade) && siteless(q, herd);
    if (gone) life.beyond(along(plan.centre, inland + (hash01(`${b.id}/out`) - 0.5) * 1.6, SCHEDULE.outboundM), Math.max(end, 0.635), due);
    else life.through(due ? due.t : end, due, last);
    if (q.going) {
      attend(run, q);
      if (mourns) {
        // After a burial, the dead's family go home to their grief; everyone else to the green.
        bed(run, q, false);
        return done(true);
      }
    }
    return done();
  };
  const inland = plan.dock ? toward(plan.dock.root, plan.centre) : toward(plan.arrival, plan.centre) + Math.PI;
  const siteless = (q: Villager, herd: Point | null) => new Living(q.b, grounds, herd, null, null).placeless;

  // ── the evening ────────────────────────────────────────────────────────────

  const evening = (d: ByDay, other: Evening | null): Seg[] => {
    if (d.over) return d.segs;
    const { q } = d, { b } = q, { plot, door, id } = b, today = (k: string) => hash01(`${id}/${k}/${day}`);
    const run = new Run(b.v, grounds, d.clock, d.here);
    run.segs = [...d.segs];
    run.spell = 1e6;
    const host = hosting.has(id), herder = b.trade === "herder" && herds.has(q.household);
    // From a burial or a wedding everybody comes back to the green, and stays a while once they are there.
    const mine = eveningSpotOf(id);
    const until = Math.max(q.going ? Math.min(0.845, d.clock + grounds.metres(d.here, mine) / b.v + 45 * REAL) : 0, b.nature.leave + (b.age < 30 ? 0.012 : 0), host ? 0.775 : 0, herder ? 0.83 : 0) - 0.06 * wet;
    let supped = false;
    /** The end of the day: in to bed, or, on watch tonight, out on the round until midnight. */
    const night = (): Seg[] => {
      if (!watchTonight.has(id)) bed(run, q, supped);
      else {
        const spot = midnightSpot(id);
        run.about("watch", "round");
        // Home for the lantern first, when there is time for it.
        if (run.clock + (grounds.metres(run.here, door) + grounds.metres(door, spot)) / b.v + 0.01 < 1) {
          run.go(door);
          run.stay(0.006 * WORLD_DAY_S, plot.facing, "stand");
        }
        round(run, 1, spot);
      }
      return run.segs;
    };

    // Where a conversation has sent it (C44): there, and nowhere else first, and until dark whatever the sky does.
    const late = Math.max(until, 0.768);
    if (other !== null) {
      const about = other.target, spot = eveningSpot(plan, id, plot, other.place, about ? (doorOfPerson.get(about) ?? null) : null, about ? (graves.get(about) ?? null) : null);
      if (spot === "here") {
        run.about("goal", "lane", about ? [about] : []);
        run.till(late, plot.facing, "work");
        return night();
      }
      if (spot !== null) {
        run.about("goal", other.place === "dock" ? "dock" : other.place === "graveyard" ? "graveyard" : other.place === "edge" ? "road" : about ? "theirs" : "step", about ? [about] : []);
        run.go(spot.at);
        run.till(late, spot.heading, spot.activity);
        return night();
      }
    }

    const k = circle.get(id) ?? id, friends = (members.get(k) ?? [id]).filter((x) => x !== id);
    // Supper first in some houses, and after in others: the same for all of one house, and first for whoever is hungry.
    const first = !q.watched && !host && !q.going && (d.hungry || hash01(`${b.house}/supper-first/${day}`) < 0.5);
    // Not where that is out of the way: from the far field to the green, and home after it.
    const detour = run.far(door) + (grounds.metres(door, mine) / b.v) * WORLD_DAY_S;
    if (first && (detour < run.far(mine) + 9 || d.hungry) && run.clock + (detour + 30) * REAL < (herder ? 0.8 : hash01(`${b.house}/late-table`) < 0.25 ? 0.752 : 0.695)) {
      run.about("supper", "home");
      run.go(door);
      run.stay(1.3, plot.facing + Math.PI, "stand");
      run.out(run.clock + (17 + 8 * today("supper")) * REAL, "eat");
      run.stay(1.5 + 2.5 * today("step-out"), plot.facing, "stand");
      supped = true;
    }

    const left = () => (until - run.clock) * WORLD_DAY_S;
    const inCircle = () => {
      const stand = () => run.about(friends.length > 0 ? "circle" : "company", "green", friends).go(mine);
      // Facing in, toward the middle of the circle they are in, or the well if they are alone.
      const face = toward(mine, friends.length > 0 ? greenSpot(plan, k, ringOf(k)) : plan.centre);
      stand();
      // A while in, when the circle has been together for some time, some go over for a drink, or across to other
      // people, and come back.
      const over = Math.max(0.74, run.clock + 0.05) + 0.02 * today("when");
      if (!host && over + 0.075 < until && today("over") < 0.5) {
        run.till(over, face, "stand");
        const others = [...members.keys()].filter((x) => x !== k && (members.get(x)?.length ?? 0) > 1);
        const theirs = others.length > 0 && today("drink") < 0.45 ? others[Math.floor(today("whose") * others.length)] : null;
        const c = theirs === null ? plan.centre : greenSpot(plan, theirs, ringOf(theirs));
        const at = along(c, toward(c, mine) + (today("side") - 0.5), theirs === null ? 2.2 : 1.1 + 0.11 * members.get(theirs)!.length);
        if (grounds.clear(at)) {
          run.about(theirs === null ? "rest" : "circle", theirs === null ? "well" : "green", theirs === null ? [] : members.get(theirs)!);
          run.go(at);
          run.stay(theirs === null ? 5 + 5 * today("sip") : 11 + 12 * today("sip"), toward(at, c), "stand");
          stand();
        }
      }
      // On their feet all day: some sit down on the grass for the rest of it.
      const sits = left() > 30 && today("sits") < (b.age > 50 ? 0.4 : 0.16);
      if (sits) run.stay(left() * 0.35, face, "stand");
      run.till(until, face, sits ? "sit" : "stand");
    };
    // An evening of one's own (C84): most go to their friends on the green; some keep at a chore by
    // their door; some walk out to look at the sea or the fields first; some sit on their step. Seeded
    // by person and day, so every viewer sees the same evening. A circle meets on most evenings, and most
    // of its friends come; whoever is hosting a visitor comes to it (C53), so the visitor finds them there.
    const meets = friends.length > 0 && hash01(`${k}/meets/${day}`) < 0.8;
    const style = host || q.going || (meets && hash01(`${id}/skip/${day}`) > 0.15) ? 0 : 0.5 + 0.5 * hash01(`${id}/evening/${day}`);
    // By their own door, where they have their place.
    const front = b.place.step;
    // Too late to go out for: a while on the step instead.
    const short = !host && run.clock + run.far(mine) * REAL > until - 26 * REAL;
    if (style < 0.5 && !short) inCircle();
    else if (style < 0.72 && style >= 0.5) {
      // A net, a strap, a chair leg: something small, and a look down the lane between.
      const task = (["mend", "sweep", "saw", "knead"] as const)[Math.floor(today("job") * 4)];
      run.about("mending", "step").go(front);
      for (let n = 0; n < 9 && left() > 0; n++) {
        const on = n % 2 === 0, secs = on ? 16 + 20 * hash01(`${id}/job/${day}/${n}`) : 4 + 5 * hash01(`${id}/job/${day}/${n}`);
        // The last of it to the end: an evening by the door is one evening.
        if (left() < secs + 34) {
          run.till(until, plot.facing, on ? "work" : "sit", on ? { task } : {});
          break;
        }
        run.stay(secs, plot.facing + (on ? 0 : hash01(`${id}/glance/${day}/${n}`) - 0.5), on ? "work" : "stand", on ? { task } : {});
      }
    } else if (style < 0.88 && !short) {
      // Down the dock to look at the sea, or out past the last houses on the way in.
      const out = toward(plan.centre, plan.arrival);
      const far = plan.dock ? along(along(plan.dock.root, plan.dock.heading, 1.5 + hash01(`${id}/look`) * 3), plan.dock.heading + Math.PI / 2, 1.3 * (hash01(`${id}/look-side`) - 0.5)) : along(plan.arrival, out + (hash01(`${id}/look`) - 0.5) * 0.8, 3);
      const look = blocked(nav, far) ? plan.arrival : far;
      run.about("stroll", plan.dock ? "dock" : "road").go(look);
      run.stay((0.02 + 0.02 * today("linger")) * WORLD_DAY_S, plan.dock ? plan.dock.heading : toward(plan.centre, look), "stand");
      inCircle();
    } else {
      run.about("step", "step").go(front);
      run.till(until, plot.facing, "sit");
    }
    // Late round the well (C84): some of the young stay out after the green empties, sitting by the
    // water and talking, so the village is never dark and empty straight after supper.
    if (b.age >= 16 && b.age < 46 && hash01(`${id}/late/${day}`) < 0.35) {
      const slot = (b.p.index * 5) % 23, seat = along(plan.centre, (slot / 23) * Math.PI * 2, slot % 2 === 0 ? 2.5 : 3.2);
      if (!blocked(nav, seat)) {
        run.about("late", "well").go(seat);
        run.till(SCHEDULE.lateEnd - 0.02 + 0.05 * today("late-end") - 0.05 * wet, toward(seat, plan.centre), "sit");
      }
    }
    return night();
  };

  // ── days that are another ──────────────────────────────────────────────────

  /**
   * Here for the day to meet someone (C53): in along the way in before noon, at their door, beside them on the green in
   * the evening, and away the way they came. Nobody else's day changes.
   */
  const visit = (q: Villager): Seg[] => {
    const { b } = q, { p, plot, door } = b, host = s.people.find((x) => x.id === p.visiting), who = host ? [host.id] : [];
    const run = new Run(b.v, grounds, 0, plan.arrival);
    run.about("road", "away").out(0.42 + jitter(p.id, day, "visit") * 0.03);
    run.about("visit", "theirs", who).go(door);
    run.till(SCHEDULE.workEnd - 0.02, plot.facing, "stand");
    const spot = host ? eveningSpotOf(host.id) : greenSpot(plan, p.id, 0.9), beside = along(spot, toward(spot, plan.centre) + Math.PI / 2, 0.7);
    run.about("visit", "green", who).go(beside);
    run.till(SCHEDULE.gatherEnd + jitter(p.id, day, "bed") * 0.03 - 0.06 * wet, toward(beside, spot), "stand");
    run.about("road", "road").go(plan.arrival);
    run.stay(2.9, toward(plan.centre, plan.arrival), "stand");
    run.about("road", "away").out(1);
    return run.segs;
  };

  const toMarket: Village["toMarket"] = (q, market, selling, other) => {
    const { b } = q, road = along(plan.centre, market.partner.bearing, SCHEDULE.outboundM), life = new Living(b, grounds, null, null, null);
    if (!selling) {
      // Off to the partner after the morning's step, out along its road and gone until tomorrow.
      life.morning(b.nature.wake, b.nature.out);
      life.leaveHouse();
      life.run.about("road", "road").go(road);
      life.run.about("road", "away").out(1);
      return life.run.segs;
    }
    // In from the road at first light with what they fetched, and at the stall until work ends.
    const run = new Run(b.v, grounds, 0, road), stall = stallOf(plan)!;
    run.about("road", "away").out(SCHEDULE.wake + jitter(b.id, day, "market") * 0.03);
    const side = (market.goers.indexOf(b.id) - (market.goers.length - 1) / 2) * 1.1;
    const spot = along(along(stall, stall.heading, -0.9), stall.heading + Math.PI / 2, side);
    run.about("market", "stall").go(spot, "basket");
    run.till(q.going ? q.going.g.t0 - (grounds.metres(spot, q.going.at) / b.v) - 2 * REAL : b.nature.end - 0.06 * wet, stall.heading, "stand");
    if (q.going) {
      attend(run, q);
      if (q.going.g.kind === "funeral" && q.going.g.family.includes(b.id)) {
        bed(run, q, false);
        return run.segs;
      }
    }
    return evening({ q, segs: run.segs, clock: run.clock, here: run.here, over: false, hungry: true }, other);
  };

  // ── everybody, and who they come across ────────────────────────────────────

  const days = new Map(people.filter((q) => !q.visits).map((q) => [q.b.id, byDay(q)]));
  meet(
    grounds,
    people.filter((q) => days.has(q.b.id)).map(({ b, boat }): Met => {
      const d = days.get(b.id)!, goer = b.trade === "trader" || b.trade === "carter";
      const last = d.segs.find((x) => (x.what === "bed" || x.what === "supper" || x.what === "gathering") && x.t0 > 0.55);
      return { id: b.id, v: b.v, segs: d.segs, evening: last ? last.t0 : d.clock, open: b.stage !== "child" && boat === null && !goer, warm: (b.lean[LEAN.warm] + b.lean[LEAN.forward]) / 2, house: b.house };
    }),
    socialGraph(s, day, plan),
  );
  const plain = new Map<string, DayPlan>();
  return {
    people, boats, moorings, byDay, evening, toMarket,
    met: (q) => days.get(q.b.id)!,
    ordinary(q) {
      let d = plain.get(q.b.id);
      if (!d) plain.set(q.b.id, (d = finish(q, q.visits ? visit(q) : evening(days.get(q.b.id)!, null))));
      return d;
    },
  };
}

/**
 * Where an evening a conversation has moved is spent. `here` is "stay at the work you were doing";
 * null is "the green after all" (there is no dock to go to, say).
 */
function eveningSpot(
  plan: VillagePlan,
  person: string,
  plot: Plot,
  place: GoalPlace,
  /** The door of the person the goal is about, if they live here: looking after someone is at THEIR house. */
  theirDoor: Point | null,
  /** The grave of the person the goal is about, if it is still marked. */
  theirGrave: Point | null,
): { at: Point; heading: number; activity: Activity; wander: number } | "here" | null {
  switch (place) {
    case "green":
      return null;
    case "work":
      return "here";
    case "home":
      if (theirDoor) return { at: along(theirDoor, hash01(`${person}/evening-door`) * Math.PI * 2, 1.2), heading: toward(theirDoor, plan.centre), activity: "stand", wander: 0.3 };
      return { at: doorOf(plot), heading: plot.facing, activity: "stand", wander: 0.3 };
    case "dock": {
      if (!plan.dock) return null;
      const at = along(plan.dock.root, plan.dock.heading, 2 + hash01(`${person}/evening-dock`) * (plan.dock.lengthM - 4));
      return { at, heading: plan.dock.heading, activity: "stand", wander: 0.5 };
    }
    case "graveyard": {
      if (!plan.graveyard) return null;
      if (theirGrave) {
        // At the foot of the grave, facing it.
        const at = { x: theirGrave.x, y: theirGrave.y - 1.1 };
        return { at, heading: Math.PI / 2, activity: "stand", wander: 0 };
      }
      const a = hash01(`${person}/evening-grave`) * Math.PI * 2;
      const at = along(plan.graveyard, a, plan.graveyard.radiusM * 0.6);
      return { at, heading: toward(at, plan.graveyard), activity: "stand", wander: 0 };
    }
    case "edge": {
      // Out past the last houses on the way in, looking away from the village.
      const out = toward(plan.centre, plan.arrival);
      const at = along(plan.arrival, out + (hash01(`${person}/evening-edge`) - 0.5) * 0.8, 4);
      return { at, heading: out, activity: "stand", wander: 0 };
    }
  }
}

/**
 * How a body goes from one thing to the next (C141). A walk begins and ends softly, in the time it always took; at a
 * corner the body comes round over a stride or so; and whoever stops turns to what they came for, and to the way they
 * go before they are off.
 */
export const GAIT = {
  /** Getting up to pace, and slowing down out of it, seconds. */
  easeS: 0.55,
  /** How far before and after a corner the turn is made, metres. */
  cornerM: 0.55,
  /** Turning on the spot: the least of it, and what half a turn takes on top, seconds. */
  turnS: [0.25, 0.55],
} as const;

/** How far to one side of the line somebody walks (C46), so two on the same lane are not one body: more on a long way than on two steps. */
export const laneOf = (person: string, metres: number): number => (hash01(`${person}/lane`) - 0.5) * 0.8 * Math.min(1, metres / 8);

/** A day in order, each piece with what it takes to be asked about often: sixty times a second, for everybody. */
type Piece =
  | { t0: number; t1: number; stay: Stay; from: number }
  | { t0: number; t1: number; stay: null; pts: Point[]; s: number[]; h: number[]; long: number; lane: number; soft: [number, number]; from: number; carry: Load | undefined };
const lines = new WeakMap<DayPlan, Piece[]>();

const shortest = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

function lineOf(d: DayPlan): Piece[] {
  const known = lines.get(d);
  if (known) return known;
  const out: Piece[] = [];
  for (const l of d.legs) {
    if (l.t1 <= l.t0) continue;
    const pts = [l.from, ...l.via, l.to].filter((p, i, all) => i === 0 || dist(p, all[i - 1]) > 1e-6), s = [0], h: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      s.push(s[i - 1] + dist(pts[i - 1], pts[i]));
      h.push(toward(pts[i - 1], pts[i]));
    }
    const long = s[s.length - 1];
    out.push({ t0: l.t0, t1: l.t1, stay: null, pts, s, h, long, lane: laneOf(d.person, long), soft: [1, 1], from: NaN, carry: l.carry });
  }
  for (const stay of d.stays) if (stay.t1 > stay.t0) out.push({ t0: stay.t0, t1: stay.t1, stay, from: NaN });
  out.sort((a, b) => a.t0 - b.t0);
  // What each follows on from: the way they faced, and whether they were already walking.
  for (let i = 1; i < out.length; i++) {
    const was = out[i - 1], now = out[i];
    if (now.t0 - was.t1 > 1e-7) continue;
    now.from = was.stay ? was.stay.heading : (was.h[was.h.length - 1] ?? NaN);
    // A run leaves off facing the way it went: whatever that was, the next thing turns from its own.
    if (was.stay && (was.stay.activity === "play" || was.stay.activity === "fish")) now.from = NaN;
    if (!was.stay && !now.stay) (was.soft[1] = 0), (now.soft[0] = 0);
  }
  lines.set(d, out);
  return out;
}

/** Turned from `a` to `b`, so many seconds after beginning to. */
function turned(a: number, b: number, secs: number): number {
  if (a !== a) return b;
  const by = shortest(b - a), long = GAIT.turnS[0] + (GAIT.turnS[1] * Math.abs(by)) / Math.PI;
  return secs >= long ? b : a + by * smooth(secs / long);
}

/** Where a person is at hour `t` of their day plan. */
export function whereabouts(d: DayPlan, t: number, boats: readonly (BoatDay | null)[], moorings: readonly Mooring[]): Whereabouts {
  const line = lineOf(d);
  let lo = 0, hi = line.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (line[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  const q = line[lo];
  if (!q || t < q.t0 || t >= q.t1) return { x: 0, y: 0, heading: 0, activity: "stand", speed: 0, visible: false, boat: null };
  const secs = (t - q.t0) * WORLD_DAY_S;
  if (q.stay === null) {
    // Up to pace, along, and down out of it: the same distance in the same time.
    const T = (q.t1 - q.t0) * WORLD_DAY_S, r = Math.min(GAIT.easeS, T / 3), a = r * q.soft[0], b = r * q.soft[1], full = T - (a + b) / 2, left = T - secs;
    const done = secs < a ? (secs * secs) / (2 * a) : left < b ? full - (left * left) / (2 * b) : secs - a / 2;
    const k = Math.min(1, Math.max(0, done / full)), m = k * q.long, gait = (T / full) * (secs < a ? secs / a : left < b ? left / b : 1);
    let i = 0;
    while (i + 2 < q.s.length && q.s[i + 1] <= m) i++;
    const p = q.pts[i], e = q.pts[i + 1] ?? p, seg = (q.s[i + 1] ?? 1e-9) - q.s[i] || 1e-9, u = Math.min(1, (m - q.s[i]) / seg), h = q.h[i] ?? 0;
    // Round a corner over a stride: half of the turn before it and half after.
    let face = h;
    const toEnd = seg * (1 - u), fromStart = seg * u;
    if (i + 1 < q.h.length) {
      const w = Math.min(GAIT.cornerM, seg / 2, (q.s[i + 2] - q.s[i + 1]) / 2);
      if (toEnd < w) face = h + shortest(q.h[i + 1] - h) * smooth((w - toEnd) / (2 * w));
    }
    if (i > 0) {
      const w = Math.min(GAIT.cornerM, seg / 2, (q.s[i] - q.s[i - 1]) / 2);
      if (fromStart < w) face = h + shortest(q.h[i - 1] - h) * (1 - smooth((w + fromStart) / (2 * w)));
    }
    // To one side of the line (C46), and on it again at either end, where a walk meets a door or a seat.
    const lane = q.lane * Math.sin(Math.PI * k);
    return {
      x: p.x + (e.x - p.x) * u - Math.sin(h) * lane,
      y: p.y + (e.y - p.y) * u + Math.cos(h) * lane,
      heading: turned(q.soft[0] ? q.from : NaN, face, secs),
      activity: "walk",
      speed: d.pace * gait,
      // Past the outbound distance a person is over the hill; the fog hides the rest.
      visible: true,
      boat: null,
      ...(q.carry ? { carry: q.carry } : {}),
    };
  }
  const s = q.stay;
  if (s.activity === "fish" && d.boat !== null) {
    const b = boatAt(boats[d.boat] ?? null, moorings[d.boat], t);
    const seat = s.seat ?? 0;
    return {
      x: b.x + Math.cos(b.heading) * seat,
      y: b.y + Math.sin(b.heading) * seat,
      heading: b.heading,
      activity: b.moving ? "row" : "fish",
      speed: 0,
      visible: true,
      boat: d.boat,
    };
  }
  const { x, y } = s.at;
  if (s.wander > 0) {
    // A run round and back, in a figure of eight that begins and ends at the spot. A runner faces the way the curve is
    // going, which is its derivative; near either end the curve is drawn in, so nobody leaves or comes back at a leap.
    const rate = s.activity === "play" ? PLAY_RATE : 0.06, end = (s.t1 - s.t0) * WORLD_DAY_S, phase = secs * rate, near = smooth(Math.min(secs, end - secs) / 1.6);
    const r = s.wander * near, tilt = hash01(`${d.person}/${s.t0.toFixed(4)}/run`) * Math.PI * 2, c = Math.cos(tilt), n = Math.sin(tilt);
    const px = Math.sin(phase) * r, py = Math.sin(phase * 2) * r * 0.5, runs = s.activity === "play";
    const vx = Math.cos(phase) * rate * r, vy = Math.cos(phase * 2) * rate * r;
    return { x: x + px * c - py * n, y: y + px * n + py * c, heading: runs ? Math.atan2(vx * n + vy * c, vx * c - vy * n) : s.heading, activity: s.activity, speed: runs ? Math.max(0.35, Math.hypot(vx, vy) / SCHEDULE.walkMps) : 0, visible: true, boat: null, ...(s.task ? { task: s.task } : {}) };
  }
  return { x, y, heading: turned(q.from, s.heading, secs), activity: s.activity, speed: 0, visible: true, boat: null, ...(s.task ? { task: s.task } : {}), ...(s.carry ? { carry: s.carry } : {}) };
}

/** What somebody would say they are doing at an hour, and the place of it in their day; -1 before there is a day. */
export function doingAt(d: DayPlan, t: number): number {
  return d.doings.findIndex((q) => t >= q.t0 && t < q.t1);
}

/** The world day and hour of an instant, as the schedule reads them. */
export function dayAndHour(worldDay: number): { day: number; hour: number } {
  const day = Math.floor(worldDay);
  return { day, hour: worldDay - day };
}

/** Who a person is, in the form a nameplate wants. */
export function personLabel(s: Settlement, p: Person, day: number): string {
  return `${p.given} ${p.family} · ${Math.floor(ageYears(p, day))} · ${occupationOn(p, day)}`;
}

/** Where someone is when they are not out of doors (C54): asleep at home, awake at home, or away. */
export type HomeState = "out" | "asleep" | "awake" | "away";

/**
 * Whether someone is home at an hour, and asleep, from their day plan: out while a leg or a stay holds; else what their
 * day has them doing indoors (C141): in bed or lying down for an hour after the meal, up and about the house, or beyond
 * the village. No plan at all is the carried: at home always, asleep at night.
 */
export function homeState(d: DayPlan | undefined, t: number, door: Point, ill = false): HomeState {
  // Lying ill (C66): in bed all day, as at night.
  if (ill) return "asleep";
  if (!d) return t < SCHEDULE.wake || t > SCHEDULE.gatherEnd ? "asleep" : "awake";
  if (d.legs.some((l) => t >= l.t0 && t < l.t1) || d.stays.some((s) => t >= s.t0 && t < s.t1)) return "out";
  const now = d.doings[doingAt(d, t)];
  if (now === undefined) return "asleep";
  if (now.where !== "home") return "away";
  return now.what === "bed" || now.what === "nap" ? "asleep" : "awake";
}
