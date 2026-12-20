/**
 * A village with nobody looking at it: its people on their day plans, its animals, its things, its weather and its
 * clock, in one process with as many others as there is room for (C119).
 *
 * THE SAME DAY. Everybody is where `dayPlans` and `whereabouts` say they are at that minute, as on the screen; what the
 * browser does on top of that for whoever is watching is done here for whoever is there: nobody walks through a body
 * (they go round it, `roundYou.ts`), somebody spoken to stands and turns, and walks a little quicker after
 * (`villagersLayer.update`).
 *
 * TEN TIMES A SECOND, three steps of a body to each, like a page at thirty frames. Time is counted in ticks, never in
 * the computer's clock, so a village opened twice with the same seed lives the same day twice.
 */
import {
  BENCH, SCHEDULE, WORLD_DAY_S, ageYears, alongBench, animalAt, animalsOf, benchPlace, benchSeat, dayPlans, isMarketDay, villageThings, weatherAt, whereabouts,
  type Activity, type Animal, type Person, type WeatherKind,
} from "@echo/planet";
import { WEATHERS, fnv, kindNo, rng, type Net, type Skill } from "@echo/brain";
import { flip, planetOf, wrap, type Point } from "./planet.js";
import { BODY_M, groundOf, inBox, type Ground } from "./ground.js";
import { Body, type BodyOptions } from "./body.js";
import { CLEAR_M, RoundYou } from "./roundYou.js";
import { OTHER_M, TICK_S } from "./rules.js";
import { newStance } from "./stance.js";
import { DAY_TICKS, Lives, sceneOf } from "./villagers.js";

/** Of somebody on a bench: a body stands where they sit, and the room they make for it along the plank (`villagersLayer`). */
const INSIDE_M = 0.6;
const PLANK_M = 0.7;
const SHY_M = 2.6;
const WATCH_M = 30;

export interface Villager {
  id: string;
  ref: string;
  person: Person;
  /** Old enough to be asked what they saw. */
  grown: boolean;
  bench: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  activity: Activity;
  out: boolean;
  atSea: boolean;
  /** How far behind their day a talk has left them, in days. */
  late: number;
  held: Body | null;
  /** Their way leads through a body in this tick: whose, and where it has them from there. They themselves are beside it. */
  roundOf: Body | null;
  roundAt: number;
}

export interface Beast {
  animal: Animal;
  ref: string;
  kind: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  out: boolean;
  /** How far somebody walking at it has moved it off its day, and the tick it was last asked after. */
  ox: number;
  oy: number;
  n: number;
}

/** A house, a bench, the well, a boat at its mooring, a grave: what `villageThings` says stands here today. */
export interface VillageThingNow {
  ref: string;
  id: string;
  kind: number;
  x: number;
  y: number;
  sizeM: number;
}

export interface OpenOptions {
  /** An H3 cell with a village on it: `CELLS` has some. Drurnscree when left out. */
  cell?: string;
  /** World day, and hour of it (0..24): the village as it is then. */
  day?: number;
  hour?: number;
  /** For everything that is not the world's own: how soon a villager answers, what comes to whom. */
  seed?: string | number;
  /** Hold the weather still; left out, it is what the sky of that day and hour says. */
  weather?: WeatherKind;
  planet?: string;
  /** The network its people live by (C121). Left out, they walk their plans, as every record kept so far has them. */
  brain?: { net: Net; skill?: Skill | null };
}

export class Village {
  readonly ground: Ground;
  readonly seed: string;
  readonly cell: string;
  day: number;
  hour01: number;
  /** Ticks since it was opened. */
  n = 0;
  weather: WeatherKind;
  villagers: Villager[] = [];
  beasts: Beast[] = [];
  things: VillageThingNow[] = [];
  readonly bodies: Body[] = [];
  /** Props picked up here, by name. */
  readonly taken = new Set<string>();
  private plans!: ReturnType<typeof dayPlans>;
  private stallUp = false;
  private lives: Lives | null = null;
  private pose = newStance();
  private kept = new Set<number>();
  private round = new RoundYou();
  private at = { x: 0, y: 0, heading: 0 };
  private byId = new Map<string, Villager>();
  private seated: { v: Villager; bench: number; along: number }[] = [];
  private bodyNo = 0;

  constructor(private o: OpenOptions = {}) {
    this.cell = o.cell ?? "84dcee5ffffffff";
    this.day = o.day ?? 12480;
    this.hour01 = ((o.hour ?? 10) / 24) % 1;
    this.seed = String(o.seed ?? 0);
    this.ground = groundOf(this.cell, this.day, o.planet);
    this.weather = "clear";
    this.newDay();
    this.sky();
    this.move(0);
  }

  // ── the clock ──────────────────────────────────────────────────────────────

  /** Seconds since it was opened. */
  get t(): number {
    return this.n * TICK_S;
  }
  get hour(): number {
    return this.hour01 * 24;
  }
  get weatherNo(): number {
    return (WEATHERS as readonly string[]).indexOf(this.weather);
  }

  private newDay(): void {
    const { settlement, plan } = this.ground, day = this.day;
    this.plans = dayPlans(settlement, plan, day);
    if (this.o.brain) this.lives = new Lives(sceneOf(this.ground, planetOf(this.o.planet).seed, day), this.o.brain.net, this.o.brain.skill ?? null, this.lives);
    const people = new Map(settlement.people.map((p) => [p.id, p]));
    this.kept.clear();
    const was = this.byId;
    this.byId = new Map();
    this.villagers = this.plans.plans.map((d) => {
      let bench = -1;
      for (const s of d.stays) {
        if (s.activity !== "sit") continue;
        const i = plan.benches.findIndex((b) => {
          const a = alongBench(b, s.at);
          return a.off < 0.05 && Math.abs(a.along) <= BENCH.lengthM / 2;
        });
        if (i >= 0) (bench = i), this.kept.add(i);
      }
      const person = people.get(d.person)!, old = was.get(d.person);
      const v: Villager = { id: d.person, ref: `villager:${d.person}`, person, grown: ageYears(person, day) >= 8, bench, x: old?.x ?? 0, y: old?.y ?? 0, heading: old?.heading ?? 0, speed: 0, activity: "stand", out: old?.out ?? false, atSea: false, late: 0, held: old?.held ?? null, roundOf: null, roundAt: 0 };
      this.byId.set(d.person, v);
      return v;
    });
    for (const b of this.bodies) b.lost((v) => this.byId.get(v.id) ?? null);
    // fish are under water
    this.beasts = animalsOf(settlement, plan, day).flatMap((animal) => {
      const kind = animal.kind === "fish" ? 0 : kindNo(animal.kind);
      if (!kind) return [];
      return [{ animal, ref: `animal:${animal.id}`, kind, x: NaN, y: NaN, heading: 0, speed: 0, out: false, ox: 0, oy: 0, n: this.n }];
    });
    this.things = villageThings(settlement, plan, day).map((t) => ({ ref: t.ref, id: t.kind, kind: kindNo(t.kind), x: t.x, y: flip(t.y), sizeM: t.sizeM }));
    this.stallUp = !!plan.market && isMarketDay(plan.market, day);
  }

  private sky(): void {
    const { planet, cell } = { planet: planetOf(this.o.planet), cell: this.cell };
    this.weather = this.o.weather ?? weatherAt(planet.seed, cell, this.ground.settlement.geography, this.day, this.hour01, this.ground.settlement).kind;
  }

  /** A tenth of a second for everybody, in the page's order: the bodies move, the village moves round them, and then each looks about. */
  tick(): void {
    this.n++;
    this.hour01 += TICK_S / WORLD_DAY_S;
    if (this.hour01 >= 1) {
      this.hour01 -= 1;
      this.day++;
      this.newDay();
    }
    if (this.n % 50 === 0) this.sky();
    for (const b of this.bodies) b.tick();
    this.move(TICK_S);
    for (const b of this.bodies) b.after();
  }
  run(seconds: number): void {
    for (let i = Math.round(seconds / TICK_S); i > 0; i--) this.tick();
  }

  // ── everybody's day ────────────────────────────────────────────────────────

  private move(dt: number): void {
    const { plans: { plans, boats, moorings }, hour01, bodies, ground: { plan } } = this, advance = dt / WORLD_DAY_S;
    this.seated.length = 0;
    for (let i = 0; i < plans.length; i++) {
      const v = this.villagers[i], held = v.held;
      v.roundOf = null;
      if (held) v.late = Math.min(hour01, v.late + advance);
      else if (v.late) v.late = Math.max(0, v.late - advance * 0.18);
      if (held) {
        // where they stood when it began, turned to whoever speaks to them, sitting if they sat
        this.round.forget(v.id);
        v.speed = 0;
        if (v.activity !== "sit") (v.activity = "stand"), (v.heading = Math.atan2(held.y - v.y, held.x - v.x));
        else if (v.bench >= 0) this.seated.push({ v, bench: v.bench, along: alongBench(plan.benches[v.bench], { x: v.x, y: flip(v.y) }).along });
        continue;
      }
      const w = whereabouts(plans[i], hour01 - v.late, boats, moorings);
      v.out = w.visible;
      v.activity = w.activity;
      v.atSea = w.boat !== null;
      v.heading = flip(wrap(w.heading));
      v.speed = w.activity === "walk" || w.activity === "play" ? SCHEDULE.walkMps * w.speed * (v.late && w.activity === "walk" ? 1.18 : 1) : 0;
      v.x = w.x;
      v.y = flip(w.y);
      if (!v.out) {
        this.round.forget(v.id);
        continue;
      }
      const p = this.pose;
      if (this.lives && !v.atSea && this.lives.at(v.id, (hour01 - v.late) * DAY_TICKS, p)) (v.x = p.x), (v.y = p.y), (v.heading = p.heading), (v.activity = p.doing), (v.speed = p.mps * (v.late && p.doing === "walk" ? 1.18 : 1));
      const on = v.activity === "sit" && v.bench >= 0 && alongBench(plan.benches[v.bench], w).off < 0.3 ? v.bench : -1;
      if (bodies.length && !v.atSea) this.aside(v, on, dt);
      else this.round.forget(v.id);
      if (on >= 0 && v.activity === "sit") this.seated.push({ v, bench: on, along: alongBench(plan.benches[on], { x: v.x, y: flip(v.y) }).along });
    }
    this.animals(dt);
  }

  /** Nobody walks through a body: they go round the nearest, or move along the bench (`villagersLayer`, C46, C104). */
  private aside(v: Villager, bench: number, dt: number): void {
    const { round, at, ground: { plan } } = this;
    let me = this.bodies[0]!, gap = Infinity;
    for (const b of this.bodies) {
      const d = Math.hypot(v.x - b.x, v.y - b.y);
      if (d < gap) (gap = d), (me = b);
    }
    if (bench >= 0) {
      const b = plan.benches[bench], beside = me.seatedOn(), local = { x: me.x, y: flip(me.y) };
      if (gap < (beside ? BENCH.apartM : INSIDE_M)) {
        const others = [alongBench(b, local).along, ...this.seated.filter((s) => s.bench === bench).map((s) => s.along)];
        const to = benchPlace(others, alongBench(b, { x: v.x, y: flip(v.y) }).along, beside ? BENCH.apartM : PLANK_M);
        if (to !== null) {
          const s = benchSeat(plan, b, to);
          (v.x = s.x), (v.y = flip(s.y));
          return round.forget(v.id);
        }
        v.activity = "stand";
      } else return round.forget(v.id);
    }
    if (gap < CLEAR_M && gap > 1e-6) (v.roundOf = me), (v.roundAt = Math.atan2(v.y - me.y, v.x - me.x));
    (at.x = v.x), (at.y = flip(v.y)), (at.heading = flip(v.heading));
    round.give(v.id, at, v.activity === "walk" || v.activity === "play" ? v.speed : 0, me.x, flip(me.y), dt);
    (v.x = at.x), (v.y = flip(at.y)), (v.heading = flip(at.heading));
  }

  /** The animals near anybody every tick, the rest once a second: nobody sees a hen's step at fifty metres. */
  private animals(dt: number): void {
    const { beasts, bodies, n, hour01 } = this;
    for (let i = 0; i < beasts.length; i++) {
      const b = beasts[i], far = dt > 0 && b.out && !bodies.some((p) => Math.abs(p.x - b.x) < 30 && Math.abs(p.y - b.y) < 30);
      if ((far || (dt > 0 && !b.out)) && (n + i) % 10) continue;
      const at = animalAt(b.animal, hour01, this.ownerAt), since = Math.max(dt, (n - b.n) * TICK_S) || TICK_S;
      b.n = n;
      if (at.activity === "hidden") {
        b.out = false;
        continue;
      }
      const ax = at.x, ay = flip(at.y);
      if (b.animal.kind === "hen" || b.animal.kind === "goat") {
        // out of the way of somebody walking at them, and back again after
        let me: Body | null = null, d = SHY_M;
        for (const p of bodies) {
          const q = Math.hypot(ax + b.ox - p.x, ay + b.oy - p.y);
          if (q < d && q > 1e-6) (d = q), (me = p);
        }
        if (me) {
          const k = ((SHY_M - d) / d) * Math.min(1, since * 6);
          b.ox += (ax + b.ox - me.x) * k;
          b.oy += (ay + b.oy - me.y) * k;
        } else (b.ox *= 1 - Math.min(1, since * 0.5)), (b.oy *= 1 - Math.min(1, since * 0.5));
      }
      const x = ax + b.ox, y = ay + b.oy, d = Math.hypot(x - b.x, y - b.y);
      // a flock is seen turning; what lies or grazes does not move
      b.speed = !b.out || !(d < 20 * since) || (at.activity !== "walk" && at.activity !== "fly" && d < 0.02) ? 0 : Math.min(12, d / since);
      b.heading = b.speed > 0.3 && (b.ox || b.oy) ? Math.atan2(y - b.y, x - b.x) : flip(wrap(at.heading));
      b.x = x;
      b.y = y;
      b.out = true;
    }
  }
  private ownerAt = (id: string) => {
    const v = this.byId.get(id);
    return v && v.out ? { x: v.x, y: flip(v.y), heading: flip(v.heading), visible: true, boat: v.atSea ? 0 : null } : null;
  };

  // ── what a body asks of it ─────────────────────────────────────────────────

  /** Can a body stand here, for the feelers: the ground's answer, less the stall on its day. */
  open(x: number, y: number): boolean {
    return this.ground.open(x, y) && !(this.stallUp && inBox(this.ground.stall, x, y, BODY_M));
  }
  /** Is something in the way of this body at (x, y)? The walls, the trees, the stall, and everybody else. */
  blocked(x: number, y: number, me: Body): boolean {
    if (this.ground.solid(x, y, BODY_M) || (this.stallUp && inBox(this.ground.stall, x, y, BODY_M))) return true;
    return this.somebody(x, y, me) !== null;
  }
  /** Who stands there. Nobody is held fast by somebody already on top of them: only coming nearer is refused. */
  somebody(x: number, y: number, me: Body): Villager | Body | null {
    const r = BODY_M + OTHER_M;
    for (const v of this.villagers) {
      if (!v.out || v.atSea || Math.abs(v.x - x) > r || Math.abs(v.y - y) > r) continue;
      const d = Math.hypot(v.x - x, v.y - y);
      if (d < r && d < Math.hypot(v.x - me.x, v.y - me.y) - 1e-6) return v;
    }
    for (const b of this.bodies) {
      if (b === me || b.aboard || Math.abs(b.x - x) > r || Math.abs(b.y - y) > r) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < r && d < Math.hypot(b.x - me.x, b.y - me.y) - 1e-6) return b;
    }
    return null;
  }
  villager(id: string): Villager | null {
    return this.byId.get(id) ?? null;
  }
  thing(ref: string): VillageThingNow | null {
    return this.things.find((t) => t.ref === ref) ?? null;
  }
  /** Villagers out of doors within thirty metres, children under eight left out (`villagersLayer.watchers`). */
  watchers(x: number, y: number): number {
    let n = 0;
    for (const v of this.villagers) if (v.out && v.grown && Math.abs(v.x - x) < WATCH_M && Math.hypot(v.x - x, v.y - y) <= WATCH_M) n++;
    return n;
  }
  /** For the moments: the benches with a keeper, and who sits where along one. */
  keptBenches = (): ReadonlySet<number> => this.kept;
  takenOn = (bench: number): number[] => [
    ...this.seated.filter((s) => s.bench === bench).map((s) => s.along),
    ...this.bodies.flatMap((b) => (b.seatedOn()?.bench === bench ? [b.seatedOn()!.along] : [])),
  ];

  // ── who is in it ───────────────────────────────────────────────────────────

  /** A body in this village: at the arrival, looking in, unless told where. */
  body(o: BodyOptions = {}): Body {
    const no = this.bodyNo++, b = new Body(this, o.ref ?? `person:${no}`, { ...o, seed: o.seed ?? `${this.seed}/${no}` });
    this.bodies.push(b);
    return b;
  }
  leave(b: Body): void {
    b.stop();
    const i = this.bodies.indexOf(b);
    if (i >= 0) this.bodies.splice(i, 1);
  }
  /** A place in the village a body can stand, drawn from the seed: within `farM` of the well. */
  somewhere(seed: string, farM = 60): Point & { heading: number } {
    const r = rng(fnv(seed)), { centre } = this.ground;
    for (let i = 0; i < 200; i++) {
      const a = r() * 2 * Math.PI, d = farM * Math.sqrt(r()), x = centre.x + Math.cos(a) * d, y = centre.y + Math.sin(a) * d;
      if (this.ground.clear({ x, y }, { x: x + 0.01, y }) && this.ground.way({ x, y }, centre).length) return { x, y, heading: r() * 2 * Math.PI - Math.PI };
    }
    return this.ground.arrival;
  }
}

/** Open a village: its ground, its people at their hour, its animals and its weather. */
export const openVillage = (o: OpenOptions = {}): Village => new Village(o);
