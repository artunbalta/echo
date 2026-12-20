/**
 * How a villager goes about the day they have (C121).
 *
 * WHERE THEY ARE, AND WHEN, IS NOT DECIDED HERE. Who lives, what they work at and the plan of a day are `dayPlans` and
 * `whereabouts`, functions of the seed and the hour, and stay so. What is added is how: the pace, the side of the lane,
 * a pause to look at something, room given to whoever comes, the head that turns. It comes from the same network an
 * echo lives by, leant the way of somebody invented for good (`Invented`), whose seed is the villager's own name in
 * this world. Nothing anybody ever did goes into them, and there is no word in here for what any of them is like.
 *
 * THE SAME FOR WHOEVER LOOKS, WHENEVER THEY CAME. A pose is a function of the world's seed, the person, the hour and
 * the version of the network. So the day is cut into stretches of half a minute or so. Each begins on the plan and ends
 * on the plan; between the two it is lived from its own beginning with dice of its own. Whoever opens the village in the
 * middle of one lives it from its beginning and is where everybody else is; nobody has to know the one before it.
 * In a stretch a villager sees what the seed and the hour say is there: the others where their plans have them, the
 * animals, the things, the weather. Never who is watching: what they do about a player is the page's, and comes on top.
 *
 * NEVER FAR FROM THE PLAN. The way there narrows towards the end of a stretch, and a pause is allowed as long as it can
 * be made up by walking briskly. What the network would do is weighed against that before anything is drawn, so nobody is
 * pulled along on a string; and what comes out is looked at once more, and where it is not good enough the plan itself is
 * walked. At most `MOST.asideM` aside and `MOST.lateS` late or early, in no wall and not in the sea, unless the plan is.
 *
 * Pure: no clock, no `Math.random`, no page. The browser's worker, the village without a screen and (one day) the room
 * server run this file. Ground frame throughout: metres, x east, y south.
 */
import {
  WORLD_DAY_S, animalAt, animalsOf, dayPlans, hash01, isMarketDay, villageThings, weatherAt, whereabouts,
  type Activity, type Animal, type BoatDay, type DayPlan, type LifeChange, type Mooring, type Whereabouts,
} from "@echo/planet";
import {
  A, ACTS, CHI, E_APART, E_AT, G, History, Invented, Player, SOURCE, Senser, Skill, T, THINGS, TICK, WAYS, WEATHERS, apartIn, blankSkill, describe, fnv, groupOf, kindNo, newEnc, newSight, noGoal, paceOf, rng, verbIndex, wayOf,
  type Command, type GoalNow, type Net,
} from "@echo/brain";
import { flip, wrap, type Point } from "./planet.js";
import { BODY_M, inBox, type Built, type Ground } from "./ground.js";
import { SEE, wideM } from "./rules.js";
import { DOING, MOST, POSE, poseAt, type Stance, type Stretch } from "./stance.js";

/** Ticks of a world day, ten a second. */
export const DAY_TICKS = WORLD_DAY_S * 10;
const DT = 0.1;
/** Stretches: how long one may be, how long into a stay the first one ends and how long before its end the last begins, seconds. */
const LONG_S = 48;
const PART_S = 40;
const COME_S = 6;
const GO_S = 5;

/** A village on one day, as far as its people are concerned. Everything in it follows from the seed and the hour. */
export interface Scene {
  /** The world's seed and the cell: with a name they are somebody. */
  seed: string;
  cell: string;
  day: number;
  plans: readonly DayPlan[];
  boats: readonly (BoatDay | null)[];
  moorings: readonly Mooring[];
  animals: readonly Animal[];
  /** Houses, benches, the well, boats, graves: what stands here today. */
  things: readonly { ref: string; kind: number; x: number; y: number; sizeM: number }[];
  /** WEATHERS, at an hour of the day (0..1). */
  weather(hour01: number): number;
  ground: {
    open(x: number, y: number): boolean;
    /** Nothing in the way from a to b: 1 lets a body brush past a corner. */
    clear(a: Point, b: Point, room?: number): boolean;
    edgeM(x: number, y: number): number;
    waterM(x: number, y: number, at?: Point): number;
    around(x: number, y: number, rM: number, f: (i: number, d: number) => void): void;
    propRef(i: number): string;
    props: { x: ArrayLike<number>; y: ArrayLike<number>; kind: ArrayLike<number> };
  };
}

/**
 * The village of a ground on a day, as its people see it: everybody's plan, the animals, what stands there, the weather.
 * `changes` is what conversations have changed in it (C44), and `people` the village with those in it, where that is not
 * the one the ground was made with: the houses stay where they are.
 */
export function sceneOf(ground: Ground, seed: string, day: number, changes: readonly LifeChange[] = [], people: Pick<Built, "settlement" | "plan"> = ground): Scene {
  const { cell } = ground, { settlement, plan } = people, stall = !!plan.market && isMarketDay(plan.market, day) ? ground.stall : null;
  return {
    seed, cell, day,
    ...dayPlans(settlement, plan, day, changes),
    animals: animalsOf(settlement, plan, day),
    things: villageThings(settlement, plan, day).map((t) => ({ ref: t.ref, kind: kindNo(t.kind), x: t.x, y: flip(t.y), sizeM: t.sizeM })),
    weather: (hour01) => (WEATHERS as readonly string[]).indexOf(weatherAt(seed, cell, settlement.geography, day, hour01, settlement).kind),
    ground: {
      open: (x, y) => ground.open(x, y) && !(stall && inBox(stall, x, y, BODY_M)),
      clear: (a, b, room) => ground.clear(a, b, room),
      edgeM: (x, y) => ground.edgeM(x, y),
      waterM: (x, y, at) => ground.waterM(x, y, at),
      around: (x, y, r, f) => ground.around(x, y, r, f),
      propRef: (i) => ground.propRef(i),
      props: ground.props,
    },
  };
}

/** One thing after another in somebody's day, in ticks. */
interface Item {
  t0: number;
  t1: number;
  what: Activity;
  wander: number;
  /** A walk: its corners, how far each is along it, the whole of it, metres a second, and how far aside the plan keeps. */
  way: { x: number[]; y: number[]; s: number[]; long: number; mps: number; lane: number; shut: Uint8Array } | null;
}
interface Day {
  items: Item[];
  /** Where each stretch begins, and the end of the last; `lived` says which are more than the plan. */
  cuts: number[];
  lived: boolean[];
}
interface Pose {
  x: number;
  y: number;
  heading: number;
  mps: number;
}

const KIND = { villager: kindNo("villager"), house: kindNo("house"), hen: kindNo("hen"), bird: kindNo("bird"), water: kindNo("water") };
const TALK = verbIndex(KIND.villager, "talk");
/** The nearest so many of what grows: of eighty a page would show, the two dozen that count are always among these. */
const GROWN = 28;
const GROWN_M = 24;
/** What somebody at work is doing, for the network: something a person does with the hands, half way through it. */
const AT_WORK = { work: ACTS.findIndex((a) => a.id === "work") + 1, stoop: ACTS.findIndex((a) => a.id === "tend") + 1 };
/** Why a stretch would not do: too far from where it had to end, a leap, off the plan, in something shut. */
export const WHY = ["far", "leap", "off", "shut"] as const;
/** Ticks between two looks: at a walk, and where only the head moves. */
const LOOK = 5;
const GLANCE = 10;
/** How much brisker than the plan they walk to make up for a pause, and with how many seconds to spare they begin to mind. */
const BRISK = 1.22;
const SPARE_S = 4;
/** A run of somebody who is on their way somewhere, next to their walk. */
const TROT = 1.4;
/** What a second lost costs them when there is none to spare, next to what anybody would rather do (both are log chances). */
const PRESS = 7;
/** Ticks a greeting lasts. */
const HAIL = 15;
/** A shoulder's room for somebody who walks past, and the least and most anybody keeps. */
const ROOM = { least: 0.75, most: 1.35 } as const;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const ease = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/** The skill, if there is one, and what the day asks of them: both are said to the same chances before anything is drawn. */
class Held extends Skill {
  ask: ((scores: Float32Array) => void) | null = null;
  constructor(readonly known: Skill | null, net: string) {
    super(known?.weights ?? blankSkill(net));
  }
  override correct(z: Float32Array, goal: GoalNow, scores: Float32Array, row: Float32Array): void {
    if (this.known) super.correct(z, goal, scores, row);
    this.ask?.(scores);
  }
}

export class Lives {
  readonly version: string;
  /** How many stretches were lived, how many came out as the plain plan and why (`WHY`), and how often they looked. */
  readonly tally = { lived: 0, plain: 0, looks: 0, why: [0, 0, 0, 0] };
  private days: (Day | null)[];
  private who = new Map<string, Invented>();
  private index = new Map<string, number>();
  private held: Held;
  private player: Player;
  private rand: () => number = () => 0.5;
  private senser = new Senser();
  private hist = new History();
  private row = new Float32Array(TICK);
  private enc = newEnc();
  private sight = newSight();
  private chi = new Float32Array(THINGS * CHI);
  private goal: GoalNow = noGoal();
  private sea: Point = { x: NaN, y: NaN };

  /** `was`: the day before, whose people these are too: who somebody is takes five milliseconds to draw and never changes. */
  constructor(readonly scene: Scene, readonly net: Net, skill: Skill | null = null, was: Lives | null = null) {
    this.version = `${net.version}/${skill?.version ?? "none"}`;
    if (was && was.net === net && was.scene.seed === scene.seed && was.scene.cell === scene.cell) this.who = was.who;
    this.held = new Held(skill, net.version);
    this.player = new Player(net, () => this.rand(), this.held);
    this.held.ask = (scores) => this.weigh(scores);
    this.days = scene.plans.map(() => null);
    scene.plans.forEach((d, i) => this.index.set(d.person, i));
    this.senser.open = (x, y) => scene.ground.open(x, y);
  }

  // ── a day, and the stretches of it ─────────────────────────────────────────

  private plan(i: number, tick: number): Whereabouts {
    const { plans, boats, moorings } = this.scene;
    return whereabouts(plans[i], tick / DAY_TICKS, boats, moorings);
  }
  private day(i: number): Day {
    return (this.days[i] ??= this.cut(i));
  }
  private cut(i: number): Day {
    const d = this.scene.plans[i], items: Item[] = [], k = DAY_TICKS;
    for (const l of d.legs) {
      const pts = [l.from, ...l.via, l.to], x = pts.map((p) => p.x), y = pts.map((p) => flip(p.y)), s = [0];
      for (let q = 1; q < x.length; q++) s.push(s[q - 1] + Math.hypot(x[q] - x[q - 1], y[q] - y[q - 1]));
      const long = s[s.length - 1], secs = (l.t1 - l.t0) * WORLD_DAY_S;
      // the side of the lane `whereabouts` gives them, turned with the rest of the frame
      items.push({ t0: l.t0 * k, t1: l.t1 * k, what: "walk", wander: 0, way: { x, y, s, long, mps: secs > 0 ? long / secs : 0, lane: -(hash01(`${d.person}/lane`) - 0.5) * 0.8, shut: new Uint8Array(0) } });
    }
    for (const s of d.stays) items.push({ t0: s.t0 * k, t1: s.t1 * k, what: s.activity, wander: s.wander, way: null });
    items.sort((a, b) => a.t0 - b.t0 || a.t1 - b.t1);
    const day: Day = { items: items.filter((q) => q.t1 - q.t0 > 1e-6), cuts: [], lived: [] };
    const still = (w: Activity) => w === "row" || w === "fish" || w === "mourn";
    // runs of things that follow on one another, without a night or a boat between them
    for (let a = 0; a < day.items.length; ) {
      let b = a;
      const quiet = still(day.items[a].what);
      while (b + 1 < day.items.length && day.items[b + 1].t0 - day.items[b].t1 < 0.5 && still(day.items[b + 1].what) === quiet) b++;
      const from = Math.ceil(day.items[a].t0 - 1e-6), to = Math.floor(day.items[b].t1 - 1e-6);
      if (to > from) {
        const at = [from];
        if (!quiet)
          for (let q = a; q <= b; q++) {
            const it = day.items[q], long = it.t1 - it.t0;
            if (it.way) continue;
            // one ends when they have come and settled, and one begins before they go: what is between is cut evenly
            if (long >= 300) at.push(Math.round(it.t0 + COME_S * 10), Math.round(it.t1 - GO_S * 10));
            else if (long >= 60) at.push(Math.round(it.t0 + long * 0.55));
          }
        at.push(to);
        const cuts = [from];
        for (let q = 1; q < at.length; q++) {
          const last = cuts[cuts.length - 1], gap = at[q] - last;
          if (gap <= 0) continue;
          const n = gap > LONG_S * 10 ? Math.ceil(gap / (PART_S * 10)) : 1;
          for (let p = 1; p <= n; p++) cuts.push(Math.round(last + (gap * p) / n));
        }
        for (let q = 0; q + 1 < cuts.length; q++) day.cuts.push(cuts[q]), day.lived.push(!quiet);
        day.cuts.push(to), day.lived.push(false);
      }
      a = b + 1;
    }
    return day;
  }

  /** The stretch of somebody's day that has this tick in it. Null: no such person, or out of sight then. */
  stretch(person: string, tick: number): Stretch | null {
    const i = this.index.get(person);
    if (i === undefined) return null;
    const { cuts, lived } = this.day(i);
    let q = -1;
    for (let k = 0; k + 1 < cuts.length; k++) if (cuts[k] <= tick && tick < cuts[k + 1]) q = k;
    if (q < 0) {
      // between two things, or before the first: nothing until the next begins
      const next = cuts.find((c) => c > tick) ?? DAY_TICKS;
      return { person, day: this.scene.day, from: Math.floor(tick), n: Math.max(1, next - Math.floor(tick)), at: null, plain: false };
    }
    const from = cuts[q], n = cuts[q + 1] - from;
    // the space between one run of things and the next is a cut like the others, with nothing in it
    if (!lived[q]) return { person, day: this.scene.day, from, n, at: null, plain: false };
    return this.live(i, from, n);
  }

  /** Where somebody is at a tick of the day, for a host that can wait while a stretch is lived. False: as the plan says. */
  at(person: string, tick: number, p: Stance): boolean {
    let s = this.lived.get(person);
    if (!s || tick < s.from || tick >= s.from + s.n) {
      s = this.stretch(person, tick) ?? undefined;
      if (!s) return false;
      this.lived.set(person, s);
    }
    return poseAt(s, tick, p);
  }
  private lived = new Map<string, Stretch>();

  // ── somebody ───────────────────────────────────────────────────────────────

  private whoIs(person: string): Invented {
    let w = this.who.get(person);
    if (w) this.who.delete(person);
    else w = new Invented(`${this.scene.seed}/${this.scene.cell}/${person}`, this.net);
    this.who.set(person, w);
    // a quarter of a megabyte each, and five milliseconds to make again
    if (this.who.size > 64) this.who.delete(this.who.keys().next().value!);
    return w;
  }

  /** Where the plan has them at a tick, as a body: what every stretch begins and ends with. */
  private joint(i: number, tick: number): Pose {
    const w = this.plan(i, tick), it = this.itemAt(i, tick);
    let mps = 0;
    if (it?.way) mps = it.way.mps;
    else if (w.activity === "play") {
      const v = this.plan(i, tick + 1);
      mps = Math.hypot(v.x - w.x, v.y - w.y) / DT;
    }
    return { x: w.x, y: flip(w.y), heading: flip(wrap(w.heading)), mps };
  }
  private itemAt(i: number, tick: number): Item | null {
    const { items } = this.day(i);
    for (const q of items) if (tick >= q.t0 && tick < q.t1) return q;
    return null;
  }

  // ── the stretch being lived ────────────────────────────────────────────────

  private i = 0;
  private me: Invented | null = null;
  private it!: Item;
  /** The tick it is, and the first and the last of the stretch. */
  private now = 0;
  private from = 0;
  private end = 0;
  private to!: Pose;
  private x = 0;
  private y = 0;
  private h = 0;
  private v = 0;
  private cam = 0;
  private pitch = 0.15;
  /** How far along the walk, and how far aside of its line. */
  private s = 0;
  private q = 0;
  private was = { x: 0, y: 0, h: 0, cam: 0, pitch: 0 };
  private stillS = 0;
  private goingS = 0;
  private idleS = 0;
  private cmd = { x: 0, y: 0, pace: 0 };
  private eye = { slot: 0, yaw: 0, pitch: 0 };
  private hail = { left: 0, slot: 0 };
  private room: number = 1;
  private leaning: Float32Array | null = null;
  /** Looks so far in this stretch. */
  private n = 0;
  private talking = false;
  /** Going on means following the way round its bends, when that is what they were doing. */
  private follows = false;
  private others = { n: 0, x: new Float32Array(64), y: new Float32Array(64), nx: new Float32Array(64), ny: new Float32Array(64) };
  /** Metres a second on a walk, so as to be there when the plan is. */
  private brisk = 0;

  private live(i: number, from: number, n: number): Stretch {
    const { scene } = this, person = scene.plans[i].person, out = new Float32Array((n + 1) * POSE);
    const a = this.joint(i, from), b = (this.to = this.joint(i, from + n));
    this.rand = rng(fnv(`${scene.seed}/${scene.cell}/${scene.day}/${person}/${from}/${this.version}`));
    this.i = i;
    this.me = this.whoIs(person);
    this.leaning = null;
    this.n = 0;
    this.now = this.from = from;
    this.end = from + n;
    this.x = a.x;
    this.y = a.y;
    this.h = a.heading;
    this.v = a.mps;
    this.cam = this.h;
    this.pitch = 0.15;
    this.cmd = { x: a.mps ? Math.cos(this.h) : 0, y: a.mps ? Math.sin(this.h) : 0, pace: a.mps ? 1 : 0 };
    this.eye = { slot: 0, yaw: 0, pitch: 0 };
    this.hail = { left: 0, slot: 0 };
    this.hailed.clear();
    this.near = -1;
    this.talking = false;
    this.follows = a.mps > 0;
    this.others.n = 0;
    this.room = 1;
    this.senser.forget();
    this.player.begin();
    this.begin(this.itemAt(i, from)!);
    this.before(a.mps);
    let looks = 0, setOff = -1;
    for (let k = 0; ; k++) {
      this.put(out, k);
      if (k === n) break;
      this.now = from + k;
      // what they are at is told by what they have done, not by the clock alone: a walk is over when they are there
      for (let q = 0; q < 4; q++) {
        const { it } = this, next = this.after(it);
        if (!next) break;
        if (it.way ? this.s < it.way.long - 0.12 : this.now < it.t1) break;
        if (!it.way) {
          // nobody is off in the very tenth of a second the plan says
          if (setOff < 0) setOff = this.now + Math.floor(this.rand() * 9);
          if (this.now < setOff) break;
          setOff = -1;
        }
        this.begin(next);
      }
      const every = this.it.way || this.it.what === "play" || this.it.what === "stand" ? LOOK : GLANCE, look = k >= looks;
      this.remember(look);
      if (look) this.decide(), (looks = k + every);
      this.step();
    }
    const why = this.settle(i, from, n, out, b), plain = why >= 0;
    if (plain) this.walkPlan(i, from, n, out), this.tally.plain++, this.tally.why[why]++;
    this.tally.lived++;
    return { person, day: scene.day, from, n, at: out, plain };
  }

  private after(it: Item): Item | null {
    const { items } = this.day(this.i), next = items[items.indexOf(it) + 1];
    return next && next.t0 - it.t1 < 0.5 && next.t0 < this.end ? next : null;
  }
  private begin(it: Item): void {
    this.it = it;
    this.green.length = 0;
    const { way } = it;
    if (!way) return;
    this.s = this.q = 0;
    this.along(true);
    if (!way.shut.length) {
      // where the plan itself goes through something: a tree, the last step into a boat
      const n = Math.ceil(way.long * 2) + 1, at = { x: 0, y: 0, c: 0, s: 0 };
      way.shut = new Uint8Array(n);
      for (let k = 0; k < n; k++) this.on(way, k / 2, at), (way.shut[k] = this.scene.ground.open(at.x, at.y) ? 0 : 1);
    }
  }

  /** The place this far along a walk, with the plan's own side of the lane, and the way it goes there. */
  private on(way: NonNullable<Item["way"]>, s: number, at: { x: number; y: number; c: number; s: number }): void {
    const { x, y, s: S, long } = way;
    let k = 0;
    while (k + 2 < S.length && S[k + 1] <= s) k++;
    const l = S[k + 1] - S[k] || 1e-9, c = (x[k + 1] - x[k]) / l, d = (y[k + 1] - y[k]) / l, u = clamp(s, 0, long) - S[k], side = long > 0 ? way.lane * Math.sin(Math.PI * clamp(s / long, 0, 1)) : 0;
    at.c = c;
    at.s = d;
    at.x = x[k] + c * u - d * side;
    at.y = y[k] + d * u + c * side;
  }
  /** Where on the walk they are now: the nearest place of it, looked for round the last one (`whole`: all along it). */
  private along(whole = false): void {
    const { way } = this.it;
    if (!way) return;
    const { x, y, s: S, long } = way;
    let best = Infinity;
    const was = this.s;
    for (let k = 0; k + 1 < S.length; k++) {
      if (!whole && (S[k + 1] < was - 2 || S[k] > was + 3)) continue;
      const dx = x[k + 1] - x[k], dy = y[k + 1] - y[k], l = S[k + 1] - S[k] || 1e-9, u = clamp(((this.x - x[k]) * dx + (this.y - y[k]) * dy) / l, 0, l);
      const ex = this.x - x[k] - (dx / l) * u, ey = this.y - y[k] - (dy / l) * u, d = Math.hypot(ex, ey);
      if (d < best - 1e-9) {
        best = d;
        this.s = S[k] + u;
        this.q = (dx * ey - dy * ex) / l - (long > 0 ? way.lane * Math.sin((Math.PI * this.s) / long) : 0);
      }
    }
  }

  // ── a tenth of a second ────────────────────────────────────────────────────

  /** Until when the walk has to be done, in ticks, and how far it is till then. */
  private due(it: Item): { ticks: number; m: number } {
    const way = it.way!, { now, end } = this;
    // the stretch ends on the way: on the plan's place there. Else a moment's grace: what follows begins with it
    if (end < it.t1) return { ticks: end - now, m: way.mps * DT * (end - it.t0) - this.s };
    return { ticks: Math.min(end - now - 6, it.t1 - now + 18), m: way.long - this.s };
  }

  private step(): void {
    const { it, cmd } = this, left = this.end - this.now;
    let dx = cmd.x, dy = cmd.y, want = 0, face = NaN;
    if (it.way) {
      const { ticks, m } = this.due(it), v = it.way.mps;
      const need = m / Math.max(0.4, ticks * DT);
      this.brisk += (clamp(need, v * 0.75, Math.max(v * 1.4, Math.min(2, need))) - this.brisk) * 0.25;
      want = cmd.pace ? this.brisk * (cmd.pace === 2 ? TROT : 1) : 0;
      if (this.shut(it.way, -0.5, 2.5)) {
        // a stall, a tree, the last step into a boat: where the plan itself goes through it, they go as the plan goes
        this.on(it.way, Math.min(it.way.long, this.s + 0.9), this.p1);
        (dx = this.p1.x - this.x), (dy = this.p1.y - this.y), (want = this.brisk);
      }
      if (this.end < it.t1 ? left <= 25 : ticks <= 25 || m < 1) {
        // the last of it, straight there
        const p = this.end < it.t1 ? this.to : this.last(it.way), ex = p.x - this.x, ey = p.y - this.y, d = Math.hypot(ex, ey);
        (dx = ex), (dy = ey);
        want = d < 0.05 ? 0 : clamp(d / Math.max(0.2, (this.end < it.t1 ? left : Math.max(4, ticks)) * DT), 0.35, 2.2);
      }
    } else if (it.what === "play") {
      want = cmd.pace === 2 ? 2.5 : cmd.pace ? 1.35 : 0;
      const ex = this.to.x - this.x, ey = this.to.y - this.y, d = Math.hypot(ex, ey);
      if (left <= 20 || left * DT < d / 2 + 1.2) (dx = ex), (dy = ey), (want = clamp(d / Math.max(0.1, left * DT - 0.2), 0, 3.4));
    } else {
      const p = this.plan(this.i, this.now), px = p.x, py = flip(p.y), ex = px - this.x, ey = py - this.y, d = Math.hypot(ex, ey), home = flip(wrap(p.heading));
      if (it.what === "stand") {
        want = cmd.pace ? 0.75 : 0;
        // back where they stand in time for the end; at once, when that is in the middle of something
        if (d > 0.06 && (left * DT < d / 0.7 + 1.2 || !this.scene.ground.open(px, py))) (dx = ex), (dy = ey), (want = clamp(d / Math.max(0.3, left * DT - 0.6), 0.3, 1.2));
        else if (!want) {
          // the body goes after the eye once the neck will not, and comes back with it
          const look = wrap(this.cam - this.h);
          face = left < 12 ? home : Math.abs(look) > 0.95 ? this.cam : Math.abs(wrap(this.cam - home)) < 0.55 ? home : NaN;
        }
      } else if (d > 0.07) (dx = ex), (dy = ey), (want = clamp(d * 2, 0.3, 1.1));
      else {
        // at the seat, the bench, the furrow: exactly where the plan has them
        this.x = px;
        this.y = py;
        face = home;
      }
    }
    const l = Math.hypot(dx, dy);
    if (want > 0 && l > 1e-6) {
      const a = Math.atan2(dy, dx), off = wrap(a - this.h);
      // turning on the spot first when it is behind them
      const go = want * clamp(1.25 - Math.abs(off) * 0.75, 0.15, 1);
      this.h = wrap(this.h + clamp(off * 0.45, -0.5, 0.5));
      this.v += clamp(go - this.v, -0.35, 0.22);
    } else {
      this.v = Math.max(0, this.v - 0.35);
      if (face === face) this.h = wrap(this.h + clamp(wrap(face - this.h) * 0.3, -0.28, 0.28));
    }
    if (this.v > 1e-3) this.go(this.v * DT, want > 0 && l > 1e-6 ? Math.atan2(dy, dx) : this.h, l);
    if (it.way) this.along();
    this.look();
  }
  private last(way: NonNullable<Item["way"]>): Point {
    return { x: way.x[way.x.length - 1], y: way.y[way.y.length - 1] };
  }
  /** Forward, or as near to it as there is room. */
  private go(m: number, aim: number, l: number): void {
    const { ground } = this.scene, side = wrap(aim - this.h) < 0 ? -1 : 1, d = l > 1e-6 ? Math.min(m, l) : m;
    for (const turn of [0, 0.45, -0.45, 0.95, -0.95]) {
      const a = this.h + turn * side, x = this.x + Math.cos(a) * d, y = this.y + Math.sin(a) * d;
      if (!ground.open(x, y)) continue;
      if (turn) this.h = wrap(this.h + turn * side * 0.4);
      this.x = x;
      this.y = y;
      return;
    }
    // the plan goes through it, so they may: a step into a boat, a tree on a lane nobody cleared
    const c = Math.cos(aim) * d, s = Math.sin(aim) * d;
    if (this.through()) (this.x += c), (this.y += s);
    else {
      // along the wall, as the player's own body goes (mover.ts): what is left of the step in x, or in y
      const first = Math.abs(c) > Math.abs(s);
      for (const along of [first, !first]) {
        const x = along ? this.x + Math.sign(c) * Math.max(Math.abs(c), d * 0.5) : this.x, y = along ? this.y : this.y + Math.sign(s) * Math.max(Math.abs(s), d * 0.5);
        if (!ground.open(x, y)) continue;
        this.h = wrap(this.h + wrap((along ? (c < 0 ? Math.PI : 0) : s < 0 ? -Math.PI / 2 : Math.PI / 2) - this.h) * 0.35);
        this.x = x;
        this.y = y;
        this.v = Math.max(this.v, 0.5);
        return;
      }
      this.v *= 0.5;
    }
  }
  private through(): boolean {
    const { way } = this.it;
    const { open } = this.scene.ground;
    return !open(this.x, this.y) || (way ? this.shut(way, -1, 1.5) : !open(this.to.x, this.to.y));
  }
  /** Whether the plan's own line goes through something between these two, in metres from where they are on it. */
  private shut(way: NonNullable<Item["way"]>, a: number, b: number): boolean {
    for (let q = Math.max(0, Math.round((this.s + a) * 2)); q <= Math.min(way.shut.length - 1, Math.round((this.s + b) * 2)); q++) if (way.shut[q]) return true;
    return false;
  }

  private look(): void {
    const { eye } = this, it = this.it;
    let yaw = eye.yaw;
    if (eye.slot) {
      const at = this.senser.at(eye.slot);
      if (at) yaw = wrap(Math.atan2(at.y - this.y, at.x - this.x) - this.cam) * 1.8;
    }
    // the eye comes back to the way they go, or the way they sit: nobody holds their head to one side for a minute
    const home = it.way || it.what === "play" ? this.h : this.home(), back = wrap(home - this.cam);
    yaw = clamp(yaw, -2.6, 2.6) + back * (it.way ? 0.8 : 0.22) + Math.sign(back) * Math.max(0, Math.abs(back) - 1.2) * 3;
    this.cam = wrap(this.cam + yaw * DT);
    this.pitch = clamp(this.pitch + (eye.pitch + (0.15 - this.pitch) * 0.5) * DT, -0.2, 0.7);
    if (this.hail.left > 0) this.hail.left--;
  }
  private home(): number {
    return flip(wrap(this.plan(this.i, this.now).heading));
  }

  private put(out: Float32Array, k: number): void {
    const o = k * POSE, { it } = this, there = !it.way && it.what !== "stand" && it.what !== "play" && this.v < 0.05;
    out[o] = this.x;
    out[o + 1] = this.y;
    out[o + 2] = this.h;
    out[o + 3] = there ? 0 : this.v;
    out[o + 4] = clamp(wrap(this.cam - this.h), -1.3, 1.3);
    out[o + 5] = there ? (DOING as readonly string[]).indexOf(it.what) : it.what === "play" && this.v > 0.15 ? 5 : this.v > 0.15 ? 0 : 1;
    out[o + 6] = this.hail.left > 0 ? Math.sin((Math.PI * this.hail.left) / HAIL) ** 2 : 0;
  }

  // ── what they see, and what they would do ──────────────────────────────────

  /** A past for a body that begins: they have been walking like this, or standing here. */
  private before(mps: number): void {
    this.hist.reset();
    this.stillS = mps ? 0 : 12;
    this.goingS = mps ? 12 : 0;
    this.idleS = mps ? 0 : 3;
    this.brisk = mps || (this.it.way?.mps ?? 1.1);
    Object.assign(this.was, { x: this.x - Math.cos(this.h) * mps * DT, y: this.y - Math.sin(this.h) * mps * DT, h: this.h, cam: this.cam, pitch: this.pitch });
    for (let k = -33; k < 0; k++) this.body(k), this.hist.push(this.row);
  }
  /** The body's own part of a tick. `k` from the beginning of the stretch. */
  private body(k: number): void {
    const { row: r, was, it, cmd } = this, c = Math.cos(was.h), s = Math.sin(was.h), dx = this.x - was.x, dy = this.y - was.y, going = this.v > 0.15;
    const run = this.v > 2, asks = it.way !== null || it.what === "play" || it.what === "stand" ? cmd.pace : 0, hour = ((this.now % DAY_TICKS) / DAY_TICKS) * 2 * Math.PI;
    r[T.t] = 100 + k * DT;
    r[T.speed] = this.v;
    r[T.turn] = wrap(this.h - was.h);
    r[T.run] = run ? 1 : 0;
    r[T.jump] = r[T.holding] = r[T.aboard] = r[T.indoors] = r[T.awaited] = r[T.ended] = r[T.begunSlot] = r[T.begunKind] = r[T.begunVerb] = 0;
    r[T.stillS] = this.stillS;
    r[T.goingS] = this.goingS;
    const work = !going && (it.what === "work" || it.what === "stoop");
    r[T.state] = work || (!going && it.what === "sit") ? 5 : going ? (run ? 2 : 1) : 0;
    r[T.act] = work ? AT_WORK[it.what as "work" | "stoop"] : 0;
    r[T.actK] = work ? 0.5 : 0;
    r[T.seated] = !going && it.what === "sit" ? 1 : 0;
    r[T.talking] = !going && it.what === "stand" && this.talking ? 1 : 0;
    r[T.stepF] = dx * c + dy * s;
    r[T.stepR] = -dx * s + dy * c;
    r[T.yawRel] = wrap(this.cam - this.h);
    r[T.pitch] = this.pitch;
    r[T.zoom] = 5;
    r[T.dYaw] = wrap(this.cam - was.cam);
    r[T.dPitch] = this.pitch - was.pitch;
    const ch = Math.cos(this.h), sh = Math.sin(this.h);
    r[T.inF] = asks ? cmd.x * ch + cmd.y * sh : 0;
    r[T.inR] = asks ? -cmd.x * sh + cmd.y * ch : 0;
    r[T.idleS] = this.idleS;
    r[T.hourSin] = Math.sin(hour);
    r[T.hourCos] = Math.cos(hour);
    // they have lived here all their life
    r[T.novelty] = 0.12;
    r[T.source] = SOURCE.echo;
  }

  private remember(look: boolean): void {
    if (look) this.see();
    this.body(this.now - this.from);
    this.hist.push(this.row);
    const { was } = this;
    (was.x = this.x), (was.y = this.y), (was.h = this.h), (was.cam = this.cam), (was.pitch = this.pitch);
    const going = this.v > 0.15;
    this.stillS = going ? 0 : this.stillS + DT;
    this.goingS = going ? this.goingS + DT : 0;
    this.idleS = going || Math.abs(this.eye.yaw) > 0.1 ? 0 : this.idleS + DT;
  }

  /** What there is to see from here, where the seed and the hour say it is. */
  private see(): void {
    const { scene, senser: s, others: o, x, y, now } = this, b = s.body, { ground: g } = scene, hour = now / DAY_TICKS, F = SEE.farM;
    b.t = 100 + (now - this.from) * DT;
    b.x = x;
    b.y = y;
    b.heading = this.h;
    b.speed = this.v;
    b.camHeading = this.cam;
    b.pitch = this.pitch;
    b.zoom = 5;
    b.hour = hour * 24;
    b.weather = scene.weather(hour);
    b.edgeM = g.edgeM(x, y);
    b.waterM = g.waterM(x, y, this.sea);
    b.watchers = 0;
    b.source = SOURCE.echo;
    s.begin();
    o.n = 0;
    let company = Infinity, near = -1, nearD = 7;
    const { plans } = scene, seen = this.seen;
    seen.length = 0;
    for (let j = 0; j < plans.length; j++) {
      if (j === this.i) continue;
      const w = this.plan(j, now), wx = w.x, wy = flip(w.y), d = Math.hypot(wx - x, wy - y);
      if (!w.visible || w.boat !== null || d > F) continue;
      if (d < 30) b.watchers++;
      if (d < company) company = d;
      // whoever is in front of them and near enough is somebody to greet
      if (d < nearD && Math.abs(wrap(Math.atan2(wy - y, wx - x) - this.h)) < 1.2) (nearD = d), (near = j);
      seen.push(j, wx, wy, flip(wrap(w.heading)), w.activity === "walk" || w.activity === "play" ? 1.2 * w.speed : 0);
      if (d < 6 && o.n < 64) {
        const n = this.plan(j, now + 10);
        (o.x[o.n] = wx), (o.y[o.n] = wy), (o.nx[o.n] = n.visible ? n.x : 1e6), (o.ny[o.n] = n.visible ? flip(n.y) : 1e6);
        o.n++;
      }
    }
    const greets = this.hail.left <= 0 && !this.hailed.has(near) && this.it.what !== "play";
    for (let k = 0; k < seen.length; k += 5) s.see(plans[seen[k]].person, KIND.villager, seen[k + 1], seen[k + 2], seen[k + 3], seen[k + 4], SEE.personM, seen[k] === near && greets ? 1 << TALK : 0);
    this.near = near;
    this.talking = company < 2.6;
    for (const a of scene.animals) {
      const k = kindNo(a.kind);
      if (!k || a.kind === "fish") continue;
      const p = animalAt(a, hour, this.owner), py = flip(p.y);
      if (p.activity === "hidden" || Math.abs(p.x - x) > F || Math.abs(py - y) > F) continue;
      s.see(a.id, k, p.x, py, NaN, 0, k === KIND.hen || k === KIND.bird ? SEE.smallM : SEE.animalM, 0);
    }
    for (const t of scene.things) if (Math.abs(t.x - x) < F && Math.abs(t.y - y) < F) s.see(t.ref, t.kind, t.x, t.y, NaN, 0, t.kind === KIND.house ? SEE.houseM : wideM(t.sizeM), 0);
    if (this.sea.x === this.sea.x && b.waterM < 999) s.see("water", KIND.water, this.sea.x, this.sea.y, NaN, 0, SEE.waterM, 0);
    this.growing();
    s.end(this.row);
  }
  private near = -1;
  private hailed = new Set<number>();
  private seen: number[] = [];
  private grown: number[] = [];
  private grownD: number[] = [];
  private growing(): void {
    const { grown, grownD, x, y } = this, { ground: g } = this.scene;
    grown.length = grownD.length = 0;
    g.around(x, y, GROWN_M, (i, d) => {
      if (grown.length === GROWN && d >= grownD[GROWN - 1]) return;
      let j = grown.length < GROWN ? grown.length : GROWN - 1;
      while (j > 0 && grownD[j - 1] > d) (grownD[j] = grownD[j - 1]), (grown[j] = grown[j - 1]), j--;
      grownD[j] = d;
      grown[j] = i;
    });
    for (const i of grown) {
      const k = g.props.kind[i], group = groupOf(k);
      this.senser.see(g.propRef(i), k, g.props.x[i], g.props.y[i], NaN, 0, group === G.tree ? SEE.treeM : group === G.plant ? SEE.plantM : SEE.rockM, 0);
    }
  }
  private owner = (id: string) => {
    const i = this.index.get(id);
    if (i === undefined) return null;
    const w = this.plan(i, this.now);
    return w.visible ? { x: w.x, y: w.y, heading: w.heading, visible: true, boat: w.boat } : null;
  };

  private decide(): void {
    const { it, enc, sight, row, goal } = this, left = this.end - this.now;
    this.tally.looks++;
    this.n++;
    this.hist.encode(row, enc);
    this.net.see(enc, row, sight, false);
    describe(enc, this.chi);
    // how somebody leans hardly changes in half a second
    const first = this.leaning === null;
    if (first || this.n & 1) this.leaning = this.me!.lean(sight.zn);
    Object.assign(goal, noGoal());
    if (it.way) {
      const p = this.ahead(it.way);
      goal.has = true;
      goal.bearing = wrap(Math.atan2(p.y - this.y, p.x - this.x) - this.h);
      goal.distM = it.way.long - this.s;
      goal.age = (this.now - it.t0) * DT;
    } else if (it.what === "play" || it.what === "stand") {
      const p = this.plan(this.i, Math.min(this.end, this.now + (it.what === "play" ? 15 : 0))), px = p.x, py = flip(p.y), d = Math.hypot(px - this.x, py - this.y);
      if (it.what === "play" || (d > 0.3 && this.stillS > 2)) {
        goal.has = true;
        goal.bearing = wrap(Math.atan2(py - this.y, px - this.x) - this.h);
        goal.distM = d;
      }
    }
    const c: Command = this.player.decide(row, sight, this.chi, this.leaning, goal);
    if (first) {
      // how near they go to people, by the same answer that says it of a person: the room they give one
      const { e } = this.player.guess;
      let m = 0;
      for (let k = 0; k < E_APART; k++) m += e[E_AT[0] + k] * apartIn(k, 0.5);
      this.room = clamp(0.5 + 0.26 * m, ROOM.least, ROOM.most);
    }
    const way = () => ({ x: Math.cos(this.h + goal.bearing), y: Math.sin(this.h + goal.bearing), pace: Math.max(1, this.cmd.pace) });
    // nothing left to lose: on, whatever the dice say
    if (it.way && this.press >= PRESS * 1.2) this.cmd = way();
    else if (!c.pace) this.cmd = { x: 0, y: 0, pace: 0 };
    else if (this.player.drew || !this.cmd.pace) {
      // a way is told from how they face now; not drawn anew, they go on the way they went, not round by as much again
      const inside = goal.has && Math.abs(wrap(goal.bearing - c.bearing)) <= Math.PI / WAYS + 1e-6, was = wrap(Math.atan2(this.cmd.y, this.cmd.x) - this.h);
      const b = inside ? goal.bearing : this.cmd.pace && Math.abs(wrap(was - c.bearing)) <= Math.PI / WAYS ? was : c.bearing;
      this.cmd = { x: Math.cos(this.h + b), y: Math.sin(this.h + b), pace: c.pace };
    } else if (goal.has && (this.follows || this.strays())) this.cmd = way();
    this.follows = goal.has && Math.abs(wrap(goal.bearing + this.h - Math.atan2(this.cmd.y, this.cmd.x))) < 0.2;
    this.eye = { slot: c.lookSlot, yaw: c.yaw, pitch: c.pitch };
    if (c.act && c.act.kind === KIND.villager && left > HAIL + 2) {
      this.hail = { left: HAIL, slot: c.act.slot };
      this.hailed.add(this.near);
      this.eye = { slot: c.act.slot, yaw: 0, pitch: 0 };
    } else if (this.hail.left > 0) this.eye = { slot: this.hail.slot, yaw: 0, pitch: 0 };
  }
  /** Where the plan's own game goes in the next and the last so many seconds: they run about there, not along it. */
  private green: number[] = [];
  private fromGreen(x: number, y: number): number {
    const { green: g } = this;
    if (!g.length) {
      const { it } = this;
      for (let t = Math.max(Math.ceil(it.t0), this.from - 150); t < Math.min(it.t1, this.end + 150); t += 8) {
        const p = this.plan(this.i, t);
        g.push(p.x, flip(p.y));
      }
    }
    let m = Infinity;
    for (let k = 0; k < g.length; k += 2) m = Math.min(m, (g[k] - x) ** 2 + (g[k + 1] - y) ** 2);
    return Math.sqrt(m);
  }
  /** Further aside than the day leaves room for, and going further: no die has to say that it is time to turn back. */
  private strays(): boolean {
    const { it, cmd } = this;
    if (it.way) {
      const { c, s } = this.p2, d = this.q * (cmd.y * c - cmd.x * s);
      return Math.abs(this.q) > this.free && d > 0;
    }
    return it.what === "play" && this.fromGreen(this.x + cmd.x, this.y + cmd.y) > Math.max(2.4, this.fromGreen(this.x, this.y));
  }
  private free = 0;
  private press = 0;
  /** The way ahead: six metres on, or as much of it as can be walked straight to; with something in between, back to the line. */
  private ahead(way: NonNullable<Item["way"]>): Point {
    const at = this.p1, { ground } = this.scene, me = { x: this.x, y: this.y };
    for (const m of [6, 4, 2.5, 1.2, 0, -1.2, -2.5]) {
      this.on(way, clamp(this.s + m, 0, way.long), at);
      if (ground.clear(me, at, 1)) return at;
    }
    this.on(way, Math.min(way.long, this.s + 1.2), at);
    return at;
  }
  private p1 = { x: 0, y: 0, c: 0, s: 0 };
  private p2 = { x: 0, y: 0, c: 0, s: 0 };

  /**
   * What the day asks, said to the chances of the thirty-three ways to go on, in the same currency as the rest: going on
   * standing costs what it would take to make up for it, and a way off the lane what it would take to come back.
   */
  private weigh(scores: Float32Array): void {
    const { it, others: o } = this, { way } = it, left = this.end - this.now;
    let mps = 0.75, fast = 0.75, hx = 0, hy = 0, free = 0;
    if (way) (mps = this.brisk), (fast = mps * TROT);
    else if (it.what === "play") (mps = 1.35), (fast = 2.5);
    else if (it.what !== "stand") return;
    let press = (this.press = 0);
    if (way) {
      const d = this.due(it), due = Math.max(1, d.ticks * DT);
      // the seconds they can still lose: what a walk a fifth as brisk again as the plan's would leave over
      this.press = press = PRESS * clamp(1 - (due - d.m / (way.mps * BRISK) - 0.5) / SPARE_S, 0, 1.6);
      this.on(way, this.s, this.p2);
      this.free = free = this.shut(way, 0, 5) ? 0.3 : Math.min(2, 0.25 + 0.28 * due);
    } else if (it.what === "stand") {
      const p = this.plan(this.i, Math.min(this.end, this.now + 10));
      (hx = p.x), (hy = flip(p.y));
      free = this.scene.ground.open(hx, hy) ? Math.min(1.1, 0.06 * left) : 0;
    }
    for (let i = 0; i < A; i++) {
      const pace = paceOf(i), a = this.h + wayOf(i), v = pace === 2 ? fast : pace ? mps : 0, ux = Math.cos(a) * v, uy = Math.sin(a) * v;
      let cost = 0;
      if (way) {
        const { c, s } = this.p2, on = ux * c + uy * s, off = Math.abs(this.q - ux * s + uy * c);
        cost += press * clamp(1 - on / mps, 0, 2) + 2.5 * Math.max(0, off - free) ** 2 + (on < -0.2 ? 2.5 : 0);
        // nobody stands about on the way to their own supper as a visitor does
        if (!pace) cost += 0.3;
      } else if (it.what === "stand") cost += 3 * Math.max(0, Math.hypot(this.x + ux - hx, this.y + uy - hy) - free) ** 2 + (pace ? 1.2 : 0);
      else cost += 4 * Math.max(0, this.fromGreen(this.x + ux, this.y + uy) - 2.2) ** 2;
      for (let k = 0; k < o.n; k++) {
        // where both would be in a second, and half way there
        const d1 = Math.hypot(this.x + ux - o.nx[k], this.y + uy - o.ny[k]), d2 = Math.hypot(this.x + ux / 2 - (o.x[k] + o.nx[k]) / 2, this.y + uy / 2 - (o.y[k] + o.ny[k]) / 2);
        const near = this.room - Math.min(d1, d2);
        if (near > 0) cost += 7 * near * near + near;
      }
      scores[i] -= cost;
    }
  }

  // ── and whether it will do ─────────────────────────────────────────────────

  /** The last of a stretch runs into the plan; then every pose is looked at. -1: it will do; else why not, a place in `WHY`. */
  private settle(i: number, from: number, n: number, out: Float32Array, b: Pose): number {
    const e = n * POSE, dx = b.x - out[e], dy = b.y - out[e + 1], dh = wrap(b.heading - out[e + 2]), look = out[e + 4];
    if (Math.hypot(dx, dy) > 0.6) return 0;
    const F = Math.min(n, 18), H = Math.min(n, 8);
    for (let k = n - F; k <= n; k++) {
      const o = k * POSE, w = ease((k - n + F) / F), u = ease((k - n + H) / H);
      out[o] += dx * w;
      out[o + 1] += dy * w;
      out[o + 2] = wrap(out[o + 2] + dh * u);
      out[o + 4] -= look * w;
    }
    const { open } = this.scene.ground;
    let near = 0;
    for (let k = 0; k <= n; k++) {
      const o = k * POSE, x = out[o], y = out[o + 1];
      if (k && Math.hypot(x - out[o - POSE], y - out[o - POSE + 1]) > 0.42) return 1;
      near = this.offPlan(i, from + k, x, y, near);
      if (near !== near) return 2;
      if (!open(x, y) && !this.planned(i, from + k, x, y)) return 3;
    }
    return -1;
  }
  /** How many ticks off the plan they are, looked for from the last answer outwards; NaN when it is more than it may be. */
  private offPlan(i: number, tick: number, x: number, y: number, last: number): number {
    const most = MOST.lateS * 10 - 10, r = MOST.asideM - 0.3;
    for (let d = 0; d <= most; d += 5)
      for (const s of d ? [last + d, last - d] : [last]) {
        if (Math.abs(s) > most) continue;
        const w = this.plan(i, tick - s);
        if (w.visible && Math.hypot(w.x - x, flip(w.y) - y) <= r) return s;
      }
    return NaN;
  }
  /** Shut ground is theirs where the plan goes over it too. */
  private planned(i: number, tick: number, x: number, y: number): boolean {
    for (let s = -200; s <= 200; s += 2) {
      const w = this.plan(i, tick - s);
      if (w.visible && Math.hypot(w.x - x, flip(w.y) - y) < 0.45 && !this.scene.ground.open(w.x, flip(w.y))) return true;
    }
    return false;
  }
  /** The plan itself, with nothing added but that nobody turns in no time. */
  private walkPlan(i: number, from: number, n: number, out: Float32Array): void {
    let h = this.joint(i, from).heading;
    for (let k = 0; k <= n; k++) {
      const o = k * POSE, w = this.plan(i, from + k), it = this.itemAt(i, from + k);
      const to = flip(wrap(w.heading)), left = n - k;
      h = k === n ? to : wrap(h + clamp(wrap(to - h) * Math.max(0.3, 1 / Math.max(1, left)), -0.9, 0.9));
      out[o] = w.x;
      out[o + 1] = flip(w.y);
      out[o + 2] = h;
      out[o + 3] = w.activity === "walk" ? (it?.way?.mps ?? 0) : w.activity === "play" ? 1.9 : 0;
      out[o + 4] = out[o + 6] = 0;
      out[o + 5] = Math.max(0, (DOING as readonly string[]).indexOf(w.activity));
    }
  }
}
