/**
 * One person's day, lived from one thing to the next (DECISIONS C141).
 *
 * `living.ts` says what somebody wants; this file knows where things are and how long it takes to get there. It begins
 * with them getting up, and each time they are done with something it asks what is worth doing next from where they stand
 * (work that is owed, a meal, water for the house, somebody to talk to, a look at the sea, a rest), does it, and goes on
 * until the day is over. What comes out is a run of pieces: walks, things done in one place, and time spent indoors.
 *
 * NOBODY SLIDES. Where the hands move on, the feet do: a furrow is worked in steps, a smith goes over to the pile and
 * back, a child runs and then stands to get their breath. Each of those is a walk or a stay of its own.
 *
 * ONE PERSON AT A TIME. Nothing in here looks at anybody else, so a day can be made alone and stays the same whoever else
 * lives or leaves. Time that is free for company is marked (`free`), and `company.ts` gives it to somebody.
 *
 * Pure: no clock, no I/O.
 */

import { WORLD_DAY_S } from "./worldclock.js";
import { hash01, stream, type Occupation } from "./society.js";
import type { Plot, Point, VillagePlan } from "./village.js";
import type { Activity } from "./schedule.js";
import type { Gathering } from "./events.js";
import { CHORES, LEAN, LIVING, Wants, urge, type Aim, type Chore, type Doing, type Load, type Nature, type Stage, type Where } from "./living.js";

/** What the hands do, where it is not their trade's own work: the page has a gesture for each. */
export type Handwork = "draw" | "saw" | "sweep" | "weed" | "haul" | "mend" | "serve" | "knead" | "lay" | "wash";

const S = 1 / WORLD_DAY_S;
export const along = (p: Point, a: number, d: number): Point => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
export const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export const toward = (a: Point, b: Point): number => Math.atan2(b.y - a.y, b.x - a.x);

/** A piece of a day. `in` is out of sight: indoors, or gone from the village. */
export interface Seg {
  kind: "leg" | "stay" | "in";
  t0: number;
  t1: number;
  from: Point;
  to: Point;
  via: Point[];
  heading: number;
  activity: Activity;
  wander: number;
  seat?: number;
  task?: Handwork;
  carry?: Load;
  what: Aim;
  where: Where;
  who: string[];
  /** One sitting of one thing: a furrow is many stoops and one spell. */
  spell: number;
  /** Somebody may come up and talk to them in the middle of it. */
  open: boolean;
  /** Time they have for whoever is about. */
  free: boolean;
}

/** What a day needs to know about the village. Asked of the plan, never of anybody in it. */
export interface Grounds {
  plan: VillagePlan;
  day: number;
  /** The way round what stands between two places, and how long it is, metres. */
  way(a: Point, b: Point): Point[];
  metres(a: Point, b: Point): number;
  /** Somewhere a body can stand. */
  clear(p: Point): boolean;
  /** Somewhere a body can stay: clear, and in nobody's doorway. */
  free(p: Point): boolean;
  /** Rain, snow or a storm at an hour. */
  wetAt(hour: number): boolean;
  /** How much of it there is today, 0..1. */
  wet: number;
}

/** Somebody, as their day needs them. */
export interface Body {
  id: string;
  age: number;
  stage: Stage;
  trade: Occupation;
  lean: readonly number[];
  nature: Nature;
  /** Metres in a day at their own pace. */
  v: number;
  plot: Plot;
  door: Point;
  /** The key of the house: what a household has in common. */
  house: string;
  chores: Chore[];
  hens: Point | null;
  /** Theirs by the door: nobody else of the house has it. */
  place: Place;
  /** Which of those who work on the dock they are, and how many there are. */
  berth: readonly [i: number, of: number];
}

/** With the nets, where there is a dock: the fishers, and about half of those who take what work there is. */
export const worksOnDock = (id: string, trade: Occupation): boolean => trade === "fisher" || (trade === "labourer" && hash01(`${id}/dock`) < 0.5);

/** Somebody's own places at a house: by the door, their back to the wall; across from there; what they work at in the yard, and the pile by it. */
export interface Place {
  step: Point;
  across: Point;
  bench: Point;
  pile: Point;
}

/** The places of the `n`th of a house: never in the doorway, and never where another of the house has theirs. */
export function placeOf(plot: Plot, door: Point, n: number, clear: (p: Point) => boolean): Place {
  const f = plot.facing, side = hash01(`${plot.index}/${plot.x.toFixed(1)}/side`) < 0.5 ? 1 : -1, at = (m: number, out: number) => along(along(door, f + (side * Math.PI) / 2, m), f, out);
  const steps = [0.85, -0.85, 1.75, -1.75, 2.65, -2.65].flatMap((m) => [at(m, -0.35), at(m, 0)].filter(clear).slice(0, 1));
  const yard = [0, 2, -2, 4, -4].map((m) => at(m, 1.8)).filter(clear);
  /** With more of them than places, the next ones stand in front of the first. */
  const nth = (all: Point[], k: number) => (all.length === 0 ? door : along(all[k % all.length], f, 0.9 * Math.floor(k / all.length)));
  const step = nth(steps, n), bench = nth(yard, n);
  return { step, across: steps[(n % Math.max(1, steps.length)) ^ 1] ?? step, bench, pile: [along(bench, f, 1.1), along(bench, f + Math.PI, 0.9)].find(clear) ?? bench };
}

interface With {
  wander?: number;
  task?: Handwork;
  carry?: Load;
  seat?: number;
  open?: boolean;
  free?: boolean;
}

/** A day being lived: where they are, what time it is, and what they have done so far. */
export class Run {
  segs: Seg[] = [];
  spell = 0;
  private aim: { what: Aim; where: Where; who: string[] } = { what: "bed", where: "home", who: [] };

  constructor(readonly v: number, readonly g: Grounds, public clock: number, public here: Point, readonly wants: Wants | null = null) {}

  /** The next thing they are about. */
  about(what: Aim, where: Where, who: string[] = []): this {
    this.spell++;
    this.aim = { what, where, who };
    return this;
  }
  private push(kind: Seg["kind"], t1: number, to: Point, via: Point[], heading: number, activity: Activity, o: With): void {
    const { what, where, who } = this.aim;
    this.segs.push({ kind, t0: this.clock, t1, from: this.here, to, via, heading, activity, wander: o.wander ?? 0, ...(o.seat === undefined ? {} : { seat: o.seat }), ...(o.task ? { task: o.task } : {}), ...(o.carry ? { carry: o.carry } : {}), what, where, who, spell: this.spell, open: o.open ?? false, free: o.free ?? false });
    this.clock = t1;
    this.here = to;
  }
  /** Seconds it takes to walk there from here. */
  far(to: Point): number {
    return (this.g.metres(this.here, to) / this.v) * WORLD_DAY_S;
  }
  go(to: Point, carry?: Load): void {
    if (dist(this.here, to) < 1e-6) return;
    const via = this.g.way(this.here, to), secs = this.far(to);
    this.push("leg", this.clock + secs * S, to, via, 0, "walk", { carry });
    this.wants?.pass(secs, "walk");
  }
  /** So many seconds in one place. */
  stay(secs: number, heading: number, activity: Activity, o: With = {}): void {
    if (secs <= 0.05) return;
    this.push("stay", this.clock + secs * S, this.here, [], heading, activity, o);
    this.wants?.pass(secs, activity === "sit" ? "sit" : activity === "play" ? "play" : activity === "stand" || activity === "mourn" ? "stand" : "work");
  }
  till(hour: number, heading: number, activity: Activity, o: With = {}): void {
    this.stay((hour - this.clock) * WORLD_DAY_S, heading, activity, o);
  }
  /** Out of sight until an hour. */
  out(hour: number, how: "in" | "sleep" | "eat" = "in"): void {
    if (hour <= this.clock) return;
    const secs = (hour - this.clock) * WORLD_DAY_S;
    this.push("in", hour, this.here, [], 0, "stand", {});
    this.wants?.pass(secs, how);
  }
}

/** One place of somebody's work, and what they do there before the feet move on. Seconds are the least and the most. */
interface Spot {
  at: Point;
  heading: number;
  activity: Activity;
  secs: readonly [number, number];
  task?: Handwork;
  wander?: number;
}

/** Where somebody works: the places of it one after another, for as long as it goes on. */
interface Site {
  what: Aim;
  where: Where;
  /** The next place, given the last; the first call has none. */
  next(last: Spot | null): Spot;
  /** Something they take along the first time. */
  brings?: Load;
}

const mix = (r: readonly [number, number] | readonly number[], k: number): number => r[0] + (r[1] - r[0]) * k;

/** Out past the houses, on the land side: the sea is where the dock points. */
function landward(g: Grounds, p: Point): boolean {
  const { dock } = g.plan;
  return !dock || (p.x - dock.root.x) * Math.cos(dock.heading) + (p.y - dock.root.y) * Math.sin(dock.heading) < -2.5;
}

/** The first of some places a body can stand at. */
const firstClear = (g: Grounds, places: Point[]): Point | null => places.find((p) => g.free(p)) ?? null;
/** A step or two from `p`, one way or another: somewhere to sit down that is in nobody's way. */
const beside = (g: Grounds, p: Point, a: number, m: number): Point => [0, 1.6, -1.6, 3.14].map((d) => along(p, a + d, m)).find((q) => g.free(q)) ?? p;

/** Where the wood is: a little past the last houses, away from the sea, at a side of it that is theirs. */
function woodEdge(g: Grounds, id: string, from: Point): Point | null {
  const { plan } = g, inland = plan.dock ? toward(plan.dock.root, plan.centre) : toward(plan.arrival, plan.centre);
  const own = toward(plan.centre, from);
  const reach = Math.max(plan.greenRadiusM + 14, ...plan.plots.map((q) => dist(q, plan.centre))) + 7;
  const k = hash01(`${id}/wood`) - 0.5;
  return firstClear(g, [along(plan.centre, own + k * 0.5, reach), along(plan.centre, (own + inland) / 2 + k, reach), along(plan.centre, inland + k * 1.4, reach), along(plan.centre, inland - k * 1.4, reach + 4)].filter((p) => landward(g, p)));
}

/**
 * Where a person works on a day and how it is gone about, from their trade. Null for somebody whose work takes them out
 * of the village: they are seen off and seen back.
 */
export function siteOf(b: Body, g: Grounds, herd: Point | null, seat: { at: Point; heading: number } | null, rand: () => number): Site | null {
  const { plan } = g, { id, trade, plot, door } = b;
  const own = (k: string) => hash01(`${id}/${k}`);
  const between = (r: readonly [number, number]) => r;
  if (b.stage === "elder") {
    const at = seat ?? { at: b.place.step, heading: plot.facing };
    return { what: seat ? "bench" : "step", where: seat ? "green" : "step", next: () => ({ at: at.at, heading: at.heading, activity: "sit", secs: between([40, 90]) }) };
  }
  const net = plan.dock && worksOnDock(id, trade) ? plan.dock : null;
  if (net) {
    // Nets on the posts, and hauling: a few places along the dock, with a walk of a step or two between.
    const [i, of] = b.berth, room = (net.lengthM - 3) / Math.ceil(of / 2), base = 1.6 + (Math.floor(i / 2) + 0.35 + 0.3 * own("net")) * room;
    const side = i % 2 === 0 ? 1 : -1, reach = Math.min(1, room / 3.6);
    let k = 0;
    return {
      what: "work", where: "dock",
      next: (last) => {
        const n = last === null ? 0 : k % 3, u = n === 2 ? 1.7 : n === 1 ? -1.3 : 0;
        k++;
        const at = along(along(net.root, net.heading, Math.max(1.2, Math.min(net.lengthM - 1.2, base + u * reach))), net.heading + (side * Math.PI) / 2, 0.45);
        return n === 2 ? { at, heading: net.heading, activity: "stand", secs: between([3, 7]) } : { at, heading: net.heading + (side * Math.PI) / 2, activity: "work", secs: between([18, 44]) };
      },
    };
  }
  // Some days are for the house: there is always something of it that has waited for one, and in the wet there is more.
  const land = ["farmer", "labourer", "forester", "carter"].includes(trade);
  if (land && hash01(`${id}/about-the-house/${g.day}`) < (g.wet > 0 ? 0.5 : 0.24)) return atDoor(b, (["saw", "mend", "lay", "haul"] as const)[Math.floor(hash01(`${id}/job/${g.day}`) * 4)], rand);
  const field = plan.fields.length === 0 ? null : plan.fields.reduce((best, f) => (dist(f, plot) < dist(best, plot) ? f : best), plan.fields[0]);
  if ((trade === "farmer" || trade === "labourer") && field) {
    // Along a furrow a step at a time, and into the next one at the end of it.
    const c = Math.cos(field.heading), n = Math.sin(field.heading), U = field.lengthM * 0.4, W = field.widthM * 0.4;
    let u = (own("row") - 0.5) * 2 * U * 0.8, w = (own("col") - 0.5) * 2 * W * 0.8, dir = own("dir") < 0.5 ? 1 : -1, lane = own("lane") < 0.5 ? 1 : -1;
    return {
      what: "work", where: "field", brings: "basket",
      next: (last) => {
        if (last !== null) {
          u += dir * (0.9 + 0.7 * rand());
          if (Math.abs(u) > U) {
            u = Math.sign(u) * U;
            dir = -dir;
            if (Math.abs(w + lane * 0.9) > W) lane = -lane;
            w += lane * 0.9;
          }
        }
        return { at: { x: field.x + c * u - n * w, y: field.y + n * u + c * w }, heading: field.heading + (dir > 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.5, activity: "stoop", secs: between([8, 19]) };
      },
    };
  }
  if ((trade === "miner" || trade === "stonecutter") && plan.mine) {
    // In front of the mouth, on the village side: at the rock, and over to the cart with what came off it.
    const m = plan.mine, a0 = m.heading + (own("face") - 0.5) * 1.5, r = 3.2 + own("face-r") * 1.6;
    let k = 0;
    return {
      what: "work", where: "mine", brings: "basket",
      next: () => {
        const cart = k++ % 2 === 1, a = a0 + (cart ? 0.35 : 0);
        return { at: along(m, a, r + (cart ? 0.8 : 0)), heading: a + Math.PI + (cart ? 1.1 : 0), activity: cart ? "stand" : "work", secs: cart ? between([3, 6]) : between([20, 46]) };
      },
    };
  }
  if (trade === "herder" && herd) {
    // Round the goats: a while standing, a while sat down, and over to the other side of them.
    let a = own("herd") * Math.PI * 2;
    return {
      what: "goats", where: "pasture", brings: "basket",
      next: (last) => {
        if (last !== null) a += (0.5 + 0.8 * rand()) * (rand() < 0.3 ? -1 : 1);
        const at = along(herd, a, 7.2 + rand() * 1.4), sits = rand() < 0.35;
        return { at, heading: a + Math.PI, activity: sits ? "sit" : "stand", secs: sits ? between([25, 50]) : between([12, 30]) };
      },
    };
  }
  const away = trade === "forester" || trade === "miner" || trade === "stonecutter" || trade === "herder" || trade === "carter";
  if (away && hash01(`${id}/far/${g.day}`) < 0.45) return null;
  if (away && trade !== "carter") {
    const edge = woodEdge(g, id, door);
    if (edge === null) return null;
    const a = toward(plan.centre, edge);
    let k = 0;
    return {
      what: "work", where: "edge", brings: "basket",
      next: () => {
        const n = k++ % 3, at = along(edge, a + (n - 1) * 1.4, n === 1 ? 0 : 2.1);
        return { at: g.clear(at) ? at : edge, heading: a + (n - 1) * 0.5, activity: n === 1 ? "work" : "stand", secs: n === 1 ? between([24, 50]) : between([4, 9]), ...(n === 1 ? { task: "saw" as const } : {}) };
      },
    };
  }
  if (trade === "carter") {
    // Between the way in and the green: what came by the road is carried to where it is wanted.
    const out = toward(plan.arrival, plan.centre), gate = along(plan.arrival, out + 1.2, 1.4), drops = [0, 1, 2].map((k) => along(plan.centre, own("drop") * 6.28 + k * 2.1, plan.greenRadiusM * 0.95));
    let k = 0;
    return {
      what: "work", where: "lane",
      next: () => {
        const n = k++;
        if (n % 2 === 0) return { at: g.clear(gate) ? gate : plan.arrival, heading: out + Math.PI, activity: "work", secs: between([10, 20]), task: "haul" };
        const at = drops[(n >> 1) % 3];
        return { at: g.clear(at) ? at : along(plan.centre, own("drop") * 6.28, plan.greenRadiusM * 1.05), heading: toward(at, plan.centre), activity: "stand", secs: between([5, 10]) };
      },
    };
  }
  if (trade === "trader" || trade === "innkeeper") {
    // The trader at a stall, the innkeeper at the inn's door; both out from behind it now and then to look down the lane.
    const a = own("green") * Math.PI * 2, r = plan.greenRadiusM * 1.05, at = along(plan.centre, a, r), step = along(plan.centre, a + 1.6 / r, r - 0.6);
    let k = 0;
    return {
      what: "work", where: trade === "trader" ? "stall" : "inn",
      next: () => (k++ % 2 === 0 || !g.clear(step) ? { at, heading: a + Math.PI, activity: "work", secs: between([20, 48]) } : { at: step, heading: a + Math.PI + 0.9, activity: "stand", secs: between([5, 12]) }),
    };
  }
  if (trade === "teacher") {
    let k = 0;
    const base = own("green") * Math.PI * 2;
    return {
      what: "lesson", where: "green",
      next: () => {
        const at = along(plan.centre, base + (k++ % 3) * 0.35, plan.greenRadiusM * 0.55);
        return { at, heading: toward(at, plan.centre), activity: "stand", secs: between([10, 22]) };
      },
    };
  }
  return atDoor(b, undefined, rand);
}

/** At their own door: the bench they work at, and the pile beside it. `task` where it is not their trade's. */
function atDoor(b: Body, task: Handwork | undefined, rand: () => number): Site {
  const { plot, place: { bench, pile } } = b;
  let k = 0;
  return {
    what: "work", where: "yard",
    next: () => (k++ % 2 === 0 || pile === bench ? { at: bench, heading: plot.facing + (rand() - 0.5) * 0.2, activity: "work", secs: [20, 48], ...(task ? { task } : {}) } : { at: pile, heading: toward(bench, pile), activity: "stand", secs: [3, 7] }),
  };
}

/** Something somebody might do next: what it is worth to them now, and the doing of it. */
interface Choice {
  score: number;
  run(): void;
}

/** What has to be begun at an hour, at a place. */
export interface Due {
  at: Point;
  t: number;
}

/** A day of somebody, from getting up to the end of it, before anybody else comes into it. */
export class Living {
  readonly run: Run;
  private site: Site | null;
  private spot: Spot | null = null;
  private owed: number;
  private began = false;
  private ate = false;
  private calls = 0;
  private lastCall = -1;
  private walks = 0;
  private sat = 0;
  /** Goes at the ground by their door today. */
  private beds = 0;
  private chores: Chore[];
  private readonly rand: () => number;

  constructor(
    readonly b: Body,
    readonly g: Grounds,
    herd: Point | null,
    seat: { at: Point; heading: number } | null,
    /** Whoever they go to the graveyard for, if there is a grave to go to. */
    readonly grave: { at: Point; who: string } | null,
    /** They may not go in before this hour, once they are up (whoever watched last night is out by the afternoon). */
    readonly outBy = 0,
  ) {
    this.rand = stream(`${b.id}/day/${g.day}/lived`);
    this.run = new Run(b.v, g, 0, b.door, new Wants(b.nature));
    this.site = siteOf(b, g, herd, seat, this.rand);
    this.owed = b.nature.owedS;
    this.chores = [...b.chores];
    this.beds = this.today("beds") < (b.stage === "elder" ? 0.35 : b.stage === "child" ? 0 : 0.5) ? 1 : 0;
  }

  /** Nowhere in the village to work: today it is out beyond it. */
  get placeless(): boolean {
    return this.site === null;
  }
  /** Metres from their work to somewhere, about. */
  away(p: Point): number {
    return this.site === null ? 0 : dist((this.spot ??= this.site.next(null)).at, p) * 1.12;
  }
  private get now(): number {
    return this.run.clock;
  }
  private today(k: string): number {
    return hash01(`${this.b.id}/day/${this.g.day}/${k}`);
  }
  private secs(r: readonly [number, number] | readonly number[]): number {
    return mix(r, this.rand());
  }

  // ── a door ─────────────────────────────────────────────────────────────────

  /** Out of the door, with a look at the day before the first step. */
  leaveHouse(secs = 1.6 + 2.6 * this.rand()): void {
    this.run.stay(secs, this.b.plot.facing, "stand");
  }
  /** Home, in at the door, and inside until an hour. */
  goIn(hour: number, how: "in" | "sleep" | "eat", carry?: Load): void {
    this.run.go(this.b.door, carry);
    this.run.stay(1.3, this.b.plot.facing + Math.PI, "stand", { carry });
    this.run.out(Math.max(this.now, hour), how);
  }
  /** Asleep, up, and at the fire until they go out. */
  morning(up: number, out: number): void {
    this.run.about("bed", "home").out(up, "sleep");
    this.run.about("waking", "home").out(out, "eat");
  }

  /** Some are a while on their own step before they go anywhere: a cup of something, the sky, whoever goes by. */
  onStep(due: Due | null): void {
    const k = this.today("step");
    if (k > (this.b.stage === "elder" ? 0.6 : 0.4) || this.g.wetAt(this.now) || (due && due.t - this.now < 0.15)) return;
    const sits = k < 0.2;
    this.run.about("step", "step").go(this.b.place.step);
    this.run.stay(this.secs([14, 46]), this.b.plot.facing, sits ? "sit" : "stand", { open: true });
    if (sits) this.sat = this.now;
  }

  // ── the day's work ─────────────────────────────────────────────────────────

  private work(secs: number): void {
    const { run } = this, site = this.site!;
    this.spot ??= site.next(null);
    run.about(site.what, site.where);
    let left = secs;
    if (dist(run.here, this.spot.at) > 0.05) {
      run.go(this.spot.at, this.began ? undefined : site.brings);
      this.began = true;
    }
    while (left > 1.5) {
      const p = this.spot, d = Math.min(left, this.secs(p.secs));
      run.stay(d, p.heading, p.activity, { task: p.task, open: true });
      left -= d;
      this.owed -= d;
      if (left <= 4) break;
      const next = (this.spot = site.next(p)), far = run.far(next.at);
      run.go(next.at);
      left -= far;
      this.owed -= far;
    }
  }

  // ── the house ──────────────────────────────────────────────────────────────

  private atWell(m: number): Point {
    const { plan } = this.g, a = toward(plan.centre, this.b.door) + (this.today("well") - 0.5) * 1.6;
    return firstClear(this.g, [a, a + 0.8, a - 0.8].map((q) => along(plan.centre, q, m))) ?? along(plan.centre, a, m + 0.4);
  }
  private chore(c: Chore): void {
    const { run, b, g } = this, { plan } = g, home = b.door;
    switch (c) {
      case "water":
      case "water-again": {
        run.about("water", "well");
        if (dist(run.here, home) > 0.05 && run.far(home) < 14) run.go(home);
        // Up to the ring of it, near enough to take the rope.
        const at = this.atWell(1.65);
        run.go(at, "bucket");
        run.stay(this.secs([7, 13]), toward(at, plan.centre), "work", { task: "draw", open: true });
        run.go(home, "bucket");
        run.stay(this.secs([1.5, 3]), b.plot.facing + Math.PI, "stand");
        return;
      }
      case "hens": {
        run.about("hens", "yard");
        const at = b.hens ? firstClear(g, [along(b.hens, toward(b.hens, home), 1.2), b.hens]) ?? home : home;
        run.go(at, "basket");
        run.stay(this.secs([8, 16]), b.hens ? toward(at, b.hens) || 0 : b.plot.facing, "stand", { open: true, carry: "basket" });
        return;
      }
      case "sweep": {
        run.about("sweep", "step");
        const { step: from, across: at } = b.place;
        run.go(from);
        run.stay(this.secs([7, 12]), b.plot.facing + Math.PI / 2, "work", { task: "sweep", open: true });
        if (dist(at, from) > 0.5) {
          run.go(at);
          run.stay(this.secs([5, 10]), b.plot.facing - 0.6, "work", { task: "sweep", open: true });
        }
        return;
      }
      case "wood": {
        const edge = woodEdge(g, b.id, home);
        if (edge === null) return;
        run.about("wood", "edge");
        run.go(edge);
        run.stay(this.secs([10, 18]), toward(plan.centre, edge), "work", { task: "saw", open: true });
        run.stay(this.secs([2, 4]), toward(plan.centre, edge), "stoop");
        run.go(home, "wood");
        run.stay(this.secs([2, 4]), b.plot.facing + Math.PI / 2, "stoop");
        return;
      }
      case "washing": {
        const { dock } = plan, near = dock && dist(dock.root, home) < 45;
        run.about("washing", near ? "dock" : "well");
        if (dist(run.here, home) > 0.05 && run.far(home) < 14) run.go(home);
        const at = near ? along(dock.root, dock.heading, 2 + 2 * this.today("wash")) : this.atWell(2.7);
        run.go(at, "basket");
        run.stay(this.secs([14, 26]), near ? dock.heading + (this.today("side") < 0.5 ? 1 : -1) * (Math.PI / 2) : toward(at, plan.centre), "stoop", { task: "wash", open: true });
        run.go(this.b.place.step, "basket");
        run.stay(this.secs([5, 9]), b.plot.facing + Math.PI / 2, "stand", { open: true });
        return;
      }
    }
  }

  // ── the body, and what is done for its own sake ────────────────────────────

  private meal(home: boolean): void {
    const { run, b } = this;
    this.ate = true;
    if (home) {
      run.about("meal", "home");
      run.go(b.door);
      run.stay(1.3, b.plot.facing + Math.PI, "stand");
      // The table is laid at the house's hour, not at each one's.
      const from = Math.max(this.now, Math.min(b.nature.table, this.now + 14 * S));
      run.out(from + (20 + 6 * hash01(`${b.house}/table/${this.g.day}/long`) + 5 * this.rand()) * S, "eat");
      if (b.stage === "elder" && this.today("nap") < 0.75) {
        run.about("indoors", "home").out(0.49);
        run.about("nap", "home").out(this.now + this.secs([30, 62]) * S, "sleep");
      }
      this.leaveHouse();
    } else {
      // Bread out of a cloth where they are, sat down at the edge of the work.
      run.about("meal", this.site?.where ?? "yard");
      const { mine } = this.g.plan, a = this.rand() * 6.28;
      const at = beside(this.g, run.here, this.site?.where === "mine" && mine ? mine.heading + 0.4 * Math.sin(a) : a, 1.6);
      run.go(at);
      run.stay(this.secs([20, 34]), toward(at, this.g.plan.centre) + (this.rand() - 0.5), "sit", { open: true });
      this.run.wants!.pass(26, "eat");
    }
  }
  private rest(): void {
    const { run, b } = this;
    const step = run.far(b.door) < 12;
    run.about("rest", step ? "step" : (this.site?.where ?? "lane"));
    const at = step ? this.b.place.step : beside(this.g, run.here, this.rand() * 6.28, 1.4);
    run.go(at);
    run.stay(this.secs([18, 42]), step ? b.plot.facing : toward(at, this.g.plan.centre), "sit", { open: true });
    this.sat = this.now;
  }
  /** Somewhere to look at something that is not work, that is worth the walk from here. */
  private view(): { at: Point; heading: number; where: Where } | null {
    const { g, b, run } = this, { plan } = g, all: { at: Point; heading: number; where: Where }[] = [];
    const k = this.today(`view/${this.walks}`);
    if (plan.dock) all.push({ at: along(plan.dock.root, plan.dock.heading, 1.5 + k * 3), heading: plan.dock.heading, where: "dock" });
    const out = toward(plan.centre, plan.arrival), gate = along(plan.arrival, out + (k - 0.5) * 0.8, 2);
    all.push({ at: gate, heading: out, where: "road" });
    for (const f of plan.fields) {
      const n = f.heading + Math.PI / 2, side = dist(along(f, n, 1), plan.centre) < dist(along(f, n, -1), plan.centre) ? 1 : -1;
      const at = along(along(f, n, side * (f.widthM / 2 + 1)), f.heading, (k - 0.5) * f.lengthM * 0.5);
      all.push({ at, heading: toward(at, f), where: "field" });
    }
    if (plan.graveyard) {
      const y = plan.graveyard, at = along(y, toward(y, plan.centre) + (k - 0.5), y.radiusM + 1.5);
      all.push({ at, heading: toward(at, y), where: "graveyard" });
    }
    const secs = (p: Point) => (dist(run.here, p) * 1.12 * WORLD_DAY_S) / b.v;
    const near = all.filter((q) => g.clear(q.at) && secs(q.at) < 26 && secs(q.at) > 5);
    return near.length === 0 ? null : near[Math.floor(this.today(`where/${this.walks}`) * near.length)];
  }
  /** Out to where people are: `company.ts` sees whether anybody they know is about, and where. */
  private company(): void {
    const { run, g } = this, { plan } = g;
    this.calls++;
    run.about("company", "green");
    const a = toward(plan.centre, run.here) + (this.today(`company/${this.calls}`) - 0.5) * 2.2;
    const at = firstClear(g, [along(plan.centre, a, 3.1), along(plan.centre, a, plan.greenRadiusM * 0.5), along(plan.centre, a + 1, plan.greenRadiusM * 0.6)]) ?? along(plan.centre, a, plan.greenRadiusM * 0.8);
    run.go(at);
    run.stay(this.secs([18, 38]), toward(at, plan.centre), "stand", { open: true, free: true });
    this.lastCall = this.now;
  }
  private garden(): void {
    const { run, b, g } = this;
    run.about("garden", "yard");
    const side = this.today("bed") < 0.5 ? 1 : -1;
    let at = firstClear(g, [along(along(b.door, b.plot.facing, 1.2), b.plot.facing + (side * Math.PI) / 2, 2.2), along(b.door, b.plot.facing, 1.6)]) ?? b.door;
    run.go(at);
    for (let n = 0; n < 2 + Math.floor(this.rand() * 3); n++) {
      run.stay(this.secs([7, 16]), b.plot.facing + (this.rand() - 0.5), "stoop", { task: "weed", open: true });
      const next = along(at, b.plot.facing + (side * Math.PI) / 2, 0.7);
      if (!g.clear(next)) break;
      run.go((at = next));
    }
  }

  // ── and what next ──────────────────────────────────────────────────────────

  /**
   * From one thing to the next until `end`; with something `due`, nothing is begun that would make them late for it.
   * They are out of doors when it begins and when it is over. Whoever has not been to their work yet has a longer day, up
   * to `last`: the house is seen to first and the work after, and it is not the work that is left out.
   */
  through(until: number, due: Due | null = null, last = until): void {
    let end = until;
    const { run, b, g } = this, { nature: n, lean } = b, w = run.wants!, c = LIVING.perSecond;
    // What a walk costs is weighed by eye; where there is something to be in time for, by the way itself.
    const metres = due === null ? (p: Point, q: Point) => dist(p, q) * 1.12 : g.metres;
    const farS = (to: Point, from: Point = run.here) => (metres(from, to) / b.v) * WORLD_DAY_S;
    const doorS = () => farS(b.door);
    const homeToSite = this.site ? farS((this.spot ??= this.site.next(null)).at, b.door) : 0;
    // Work that is a walk away has an hour for setting out; a mine is a day's work and is begun when they are ready.
    const setOff = this.site && !this.began && homeToSite > 12 && due === null ? Math.min(n.setOff, (this.site.where === "mine" ? 0.35 : LIVING.setOff[1] + 0.008) - homeToSite * S * 0.6) : 0;
    const elder = b.stage === "elder", child = b.stage === "child";
    const social = (lean[LEAN.warm] + lean[LEAN.forward] + lean[LEAN.cheerful]) / 3;
    const siteS = () => (this.site ? farS((this.spot ??= this.site.next(null)).at) : 0);
    // No more is owed than the day has room for, with a meal in it, the way there and something of their own; and never
    // so little that they stay at home, while there is time to get there at all: goats are gone with however far they go.
    if (!this.began) {
      const room = (end - this.now) * WORLD_DAY_S - homeToSite;
      this.owed = Math.min(this.owed, Math.max(room - 0.2 * (room + homeToSite), Math.min(LIVING.least, room - 4)));
    }
    const owed = Math.max(1, this.owed);
    for (let guard = 0; guard < 90; guard++) {
      if (due === null && this.site && !this.began) end = Math.min(Math.max(last, until), Math.max(end, this.now + (siteS() + LIVING.least + 12) * S));
      const left = (end - this.now) * WORLD_DAY_S;
      if (left < 7) break;
      const spare = due === null ? left + 10 : (due.t - this.now) * WORLD_DAY_S - 3;
      /** There, so long at it, and still in time for what is due. */
      const fits = (to: Point, secs: number, back: Point | null = null) => {
        return farS(to) + secs + (back ? farS(back, to) : 0) + (due ? farS(due.at, back ?? to) : 0) <= spare;
      };
      if (due !== null && farS(due.at) + 6 > spare) break;
      const wet = g.wetAt(this.now), choices: Choice[] = [];
      const before = run.segs[run.segs.length - 1]?.what;
      /** Nobody gets up from their step to sit down on it, or goes in to go in. */
      const again = (what: Aim) => (before === what ? 0.4 : 0);
      const offer = (score: number, go: () => void) => choices.push({ score: score + LIVING.whim * (this.rand() - 0.5), run: go });
      const atSite = this.site !== null && this.began && siteS() < 4;
      /** Out at work a long way off: whatever they do till it is done, they do there. */
      const held = this.began && homeToSite > 20 && this.owed > 16 && atSite;
      /** One more thing about the house, and there is no work done today: it waits, or somebody else sees to it. */
      const most = due === null && !this.began ? (Math.max(last, until) - this.now) * WORLD_DAY_S : left;
      const pressed = this.site !== null && !this.began && b.stage === "grown" && most - siteS() < LIVING.least + 50;

      if (this.site) {
        const at = this.spot!.at, spell = Math.min(n.spellS * (homeToSite > 36 ? 1.4 : 1), Math.max(18, this.owed));
        if (this.owed > 6 && fits(at, Math.min(spell, 20))) {
          const secs = Math.min(spell, spare - siteS() - (due ? farS(due.at, at) : 0));
          // Too much of it left for the day there is; or a long way to go, and the morning half over.
          const behind = (this.owed + siteS() > most * 0.86 ? 0.4 : 0) + (!this.began && this.site.where === "mine" && this.now + siteS() * S > 0.36 ? 0.8 : 0) + (pressed ? 0.7 : 0);
          offer(0.62 + 0.4 * Math.min(1, this.owed / owed) + behind + (atSite ? LIVING.settled : 0) - 0.9 * urge(w.tired) - Math.min(0.34, c * siteS()) - (wet ? 0.12 : 0) + (elder ? -0.12 : 0) - (this.now < setOff ? 0.75 : 0), () => this.work(secs));
        }
      }
      // The midday meal: near the house's hour, at home where home is near, else out of a cloth.
      if (!this.ate && this.now > 0.4) {
        const near = doorS() < 15 && !held && this.now >= this.outBy, late = this.now - n.table;
        const score = 1.15 * urge(w.hunger) + (late > -0.015 ? 0.6 + Math.min(0.5, late * 8) : -0.7);
        if (near && fits(b.door, 34, b.door)) offer(score - c * doorS() * 0.5, () => this.meal(true));
        else if (!near && fits(run.here, 30)) offer(score, () => this.meal(false));
      }
      if (w.tired > 0.34 && this.now - this.sat > 40 * S && fits(run.here, 24)) offer(1.25 * urge(w.tired) + (elder ? 0.1 : 0) - (wet ? 0.4 : 0), () => this.rest());
      if (!held) {
        // About the house before they leave it, most days: what is by the door is done on the way out of it.
        const first = 0.5 * (0.5 * this.today("chores") + 0.5 * hash01(`${b.id}/chores`) - 0.4) + (this.began || doorS() > 5 ? 0 : 0.16);
        for (const chore of this.chores) {
          const spec = CHORES[chore], byDoor = chore === "hens" || chore === "sweep";
          if (this.now < spec.from || this.now > spec.to + 0.05 || !fits(b.door, 45, b.door)) continue;
          offer(spec.weight * 0.85 + first + (byDoor && !this.began ? 0.2 : 0) + 0.35 * ((this.now - spec.from) / (spec.to - spec.from)) - c * doorS() * 1.8 - (wet ? 0.1 : 0), () => {
            this.chores.splice(this.chores.indexOf(chore), 1);
            this.chore(chore);
          });
        }
        const alone = 1.15 * urge(w.alone) + 0.12 * social - (wet ? 0.5 : 0);
        if (!child && this.calls < 2 && this.now > 0.35 && this.now - this.lastCall > 80 * S && w.alone > 0.5 && farS(g.plan.centre) < 22 && fits(g.plan.centre, 26)) offer(alone - c * farS(g.plan.centre) * 0.6, () => this.company());
        const view = this.walks < 1 && w.restless > 0.5 && this.now > 0.36 && !wet && this.today("view") < 0.6 ? this.view() : null;
        if (view && fits(view.at, 14)) {
          offer(0.95 * urge(w.restless) - c * farS(view.at) * 0.6, () => {
            this.walks++;
            run.about("stroll", view.where);
            run.go(view.at);
            run.stay(this.secs([8, 20]), view.heading, "stand", { open: true });
            w.restless = 0;
          });
        }
        if (this.grave && this.now > 0.34 && !wet && fits(this.grave.at, 16)) {
          const { at, who } = this.grave;
          offer(0.86 - c * farS(at) * 0.4, () => {
            (this as { grave: unknown }).grave = null;
            run.about("grave", "graveyard", [who]);
            run.go(at);
            run.stay(this.secs([12, 24]), Math.PI / 2, "mourn");
          });
        }
        if (fits(b.door, 34, b.door)) {
          if (this.beds > 0) offer((this.began ? 0.3 : 0.62 + first) - c * doorS() + 0.1 * lean[LEAN.formal] - (wet ? 0.4 : 0), () => (this.beds--, this.garden()));
          if (this.now >= this.outBy) {
            offer(0.2 - again("indoors") * 0.6 - c * doorS() + (wet ? 0.62 : 0), () => {
              run.about("indoors", "home");
              this.goIn(this.now + (run.far(b.door) + this.secs([24, 60])) * S, "in");
              this.leaveHouse();
            });
          }
        }
        if (fits(b.door, 60, b.door)) offer(0.2 + 0.3 * urge(w.tired) - again("step") - again("rest") - c * doorS() - (wet ? 0.5 : 0), () => {
          run.about("step", "step");
          run.go(this.b.place.step);
          run.stay(this.secs([24, 52]), b.plot.facing, this.rand() < 0.75 ? "sit" : "stand", { open: true });
          this.sat = this.now;
        });
      }
      if (choices.length === 0) break;
      let best = choices[0];
      for (const q of choices) if (q.score > best.score) best = q;
      const was = this.now;
      best.run();
      if (this.now - was < 0.5 * S) break;
    }
  }

  /** Whether they still have to eat: whoever could not at midday sits down to it first in the evening. */
  get hungry(): boolean {
    return !this.ate;
  }

  // ── those whose day is another ─────────────────────────────────────────────

  /** Out of the village for the day: seen off, gone, and seen back. */
  beyond(over: Point, home: number, due: Due | null): void {
    const { run, b } = this;
    run.about("work", "away");
    if (due !== null) {
      // Somewhere to be this afternoon: only as far as leaves time for it, which is not out of sight.
      const from = run.here, time = due.t - this.now - 14 * S;
      for (let k = 0.9; k > 0.2; k -= 0.1) {
        const p = { x: from.x + (over.x - from.x) * k, y: from.y + (over.y - from.y) * k };
        if (!this.g.clear(p) || (this.g.metres(from, p) + this.g.metres(p, due.at)) / b.v > time) continue;
        run.about("work", "edge").go(p, "basket");
        run.till(due.t - (run.far(due.at) + 2) * S, toward(from, p), "work", { task: "saw", open: true });
        break;
      }
      return;
    }
    run.go(over, "basket");
    const back = b.door, secs = run.far(back) * S;
    run.out(Math.max(this.now + 4 * S, home - secs));
    run.go(back, this.today("bring") < 0.6 ? (b.trade === "forester" ? "wood" : "basket") : undefined);
  }

  /** A child's day: about the house, on the green with the others by mid-morning, home to eat, and out again. */
  childhood(plays: (slot: number) => { at: Point; r: number; where: Where }, lesson: Point, bedBy: number, due: Due | null): void {
    const { run, b, g } = this, own = (k: string) => this.today(k);
    this.leaveHouse();
    for (const c of [...this.chores]) if (CHORES[c].to < 0.5) this.chore(c);
    const lessonAt = 0.4 - 0.1 * own("early");
    // Out before the others are: by their own door, until it is time.
    if ((lessonAt - this.now) * WORLD_DAY_S - run.far(lesson) > 16) this.play({ at: firstClear(g, [along(b.door, b.plot.facing, 2.4)]) ?? b.door, r: 1.6, where: "lane" }, lessonAt - run.far(lesson) * S);
    this.play({ at: lesson, r: g.plan.greenRadiusM * 0.3, where: "green" }, Math.min(0.502 + 0.02 * own("lesson"), due ? due.t - (g.metres(lesson, due.at) / b.v) - 2 * S : 1));
    const end = due ? due.t : bedBy;
    const fits = (secs: number, to: Point) => this.now + (secs + run.far(to) + (due ? (g.metres(to, due.at) / b.v) * WORLD_DAY_S : 0)) * S < end;
    if (fits(40, b.door)) this.meal(true);
    if (due) return;
    const supper = 0.655 + 0.045 * hash01(`${b.house}/supper/${g.day}`);
    let slot = 0, fed = false;
    for (let guard = 0; guard < 16 && (end - this.now) * WORLD_DAY_S > 20 + run.far(b.door); guard++) {
      if (!fed && this.now > supper) {
        fed = true;
        run.about("supper", "home");
        this.goIn(this.now + (run.far(b.door) + this.secs([20, 30])) * S, "eat");
        if ((end - this.now) * WORLD_DAY_S < 34) return;
        this.leaveHouse();
        continue;
      }
      if (this.owed > 0 && this.chores.length > 0 && slot === 1) {
        const c = this.chores.pop()!;
        if (CHORES[c].from < this.now && CHORES[c].to > this.now) this.chore(c);
      }
      const p = plays(slot++), until = Math.min(this.now + (run.far(p.at) + this.secs([34, 66])) * S, end - run.far(b.door) * S);
      this.play(p, fed ? until : Math.max(this.now + 12 * S, Math.min(until, supper + 6 * S)));
    }
  }
  /** Running about somewhere until an hour: a run, a breath, a look at something on the ground, and off again. */
  play(p: { at: Point; r: number; where: Where }, until: number): void {
    const { run } = this;
    run.about("play", p.where);
    run.go(p.at);
    for (let guard = 0; guard < 40 && (until - this.now) * WORLD_DAY_S > 1; guard++) {
      const left = (until - this.now) * WORLD_DAY_S, k = this.rand();
      if (left < 8 || k > 0.82) run.stay(Math.min(left, this.secs([3, 7])), this.rand() * 6.28, "stand", { open: true });
      else if (k > 0.7 && left > 12) run.stay(Math.min(left, this.secs([7, 14])), this.rand() * 6.28, "sit", { open: true });
      // Whole loops of the run, so it ends where it began.
      else run.stay(LOOP_S * Math.max(1, Math.min(Math.floor(left / LOOP_S), 2 + Math.floor(this.rand() * 3))), 0, "play", { wander: p.r * (0.7 + 0.5 * this.rand()) });
    }
  }
}

/** Half a turn of the figure a running child draws (`whereabouts`): after a whole number of them they are back at the spot. */
export const PLAY_RATE = 0.5;
const LOOP_S = Math.PI / PLAY_RATE;

/** What was done, in order, over the whole day: the pieces of one spell are one thing. */
export function doingsOf(segs: readonly Seg[]): Doing[] {
  const out: (Doing & { spell: number })[] = [];
  for (const s of segs) {
    const last = out[out.length - 1];
    if (last && last.what === s.what && last.where === s.where && (last.spell === s.spell || s.t0 - last.t1 < 1e-9) && last.who.join() === s.who.join()) last.t1 = s.t1;
    else out.push({ t0: s.t0, t1: s.t1, what: s.what, where: s.where, who: s.who, spell: s.spell });
  }
  return out.map(({ spell: _, ...d }) => d);
}

/** When the gathering they go to begins, as something due: a moment early, so nobody comes in on the first word. */
export const dueAt = (g: { g: Gathering; at: Point }): Due => ({ at: g.at, t: g.g.t0 });
