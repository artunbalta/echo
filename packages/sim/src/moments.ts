/**
 * What comes to one person on their way (C86, C87): the moments, in the browser's kinds and rhythm (C119).
 *
 * THE SAME STREAMS. Three lanes (people, passers, things by the way), each with its rotation, its first delay, its gaps,
 * its repeats and its arms: all of that is `@echo/planet`'s, and the timing round it is `momentsLayer`'s, number for
 * number. Every body in a village has streams of its own, as every page has; nobody sees another's.
 *
 * WHERE IT DIFFERS from what is drawn. A moment is ONE thing here: it is where its first person is while they walk in
 * and off, and where it is acted on while it goes on. The rest of its cast, its lines and its props are not here, and
 * they stop nobody. Its people walk in from `entryPoint` without the browser's search for a way in from outside the
 * picture; passers do come from outside it (`crossing`, the browser's own). The director's staged things are not here.
 *
 * Everything in this file is planet-local (y north) until it is put in `seen`.
 */
import {
  BENCH, MOMENT, MOMENTS, armOf, benchPlace, benchSpot, doorSpot, eggsOf, entryPoint, errandHouse, fieldSpot, householdOn, houseSpot, momentPass, momentSpot, nextMoment, openGround, passerPath,
  seaSpot, shoreSpot, waysideSpot, type Egg, type MomentArm, type MomentGround, type MomentKind, type MomentLane, type Plot, type VillagePlan,
} from "@echo/planet";
import { fnv, kindNo } from "@echo/brain";
import { flip, type Point } from "./planet.js";
import type { Ground } from "./ground.js";

const WALK = 1.4, RUN = 2.6;
/** `momentsLayer.PASS`: how far aside a passer goes by, how near they stop, how long they wait, how fast they go. */
const PASS: Partial<Record<MomentKind, { sideM: number; stopM: number; waitS: number; mps: number }>> = {
  greeting: { sideM: 1.4, stopM: 3.2, waitS: 5, mps: WALK },
  "rude-bump": { sideM: 0, stopM: 1.2, waitS: 5, mps: 1.7 },
  "narrow-way": { sideM: 0.4, stopM: 2.6, waitS: 6, mps: 1.1 },
  "ask-way": { sideM: 1.3, stopM: 3, waitS: 8, mps: WALK },
  "heavy-jugs": { sideM: 1.4, stopM: 3, waitS: 7, mps: 0.8 },
  "dark-lantern": { sideM: 1.3, stopM: 3, waitS: 7, mps: 0.9 },
};
const SIZES: Partial<Record<MomentKind, number>> = {
  "village-dance": 2.6, "loose-hen": 2, "well-custom": 1.6, "stuck-cart": 1.4, "spilled-basket": 1.8, "falling-stars": 0, "banging-door": 0.8, dolphins: 0, "asch-boats": 2.2, "imece-wall": 2.2, campfire: 2.2,
  "net-haul": 1.6, "tangled-net": 1.6, "looking-up": 1.6, "bench-sit": 1.6, "unfinished-tale": 1.6, "honey-stall": 1.2, woodpile: 1.2, teasing: 1.2,
};
const EGG_SIZES: Record<string, number> = { "lookout-rock": 1.6, "still-pool": 1.1 };
/** What is offered is offered this near, and a hidden thing this near (`momentsLayer.things`). */
const OFFER_M = 16;
const EGG_M = 12;

/** `crowd.hashUnit`. */
const unit = (s: string): number => fnv(s) / 4294967296;
const toward = (a: Point, b: Point): number => Math.atan2(b.y - a.y, b.x - a.x);
const along = (p: Point, a: number, d: number): Point => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

interface Live {
  id: string;
  kind: MomentKind;
  lane: MomentLane;
  arm: MomentArm | null;
  spot: Point;
  facing: number;
  entry: Point;
  exit: Point;
  t0: number;
  arrive: number;
  walkIn: boolean;
  near: boolean;
  outcome: { verb: string; at: number } | null;
  path: { from: Point; to: Point; meet: Point } | null;
  at: Point;
  heading: number;
  speed: number;
  stoppedAt: number | null;
  goOnAt: number | null;
  met: boolean;
  spokeAt: number;
  step: number;
  longAt: number;
  aim: Point | null;
  bench: number | null;
  seatAlong: number;
  errandTo: (Point & { facing: number }) | null;
}
interface Errand {
  id: string;
  kind: "carry" | "escort";
  from: MomentKind;
  to: Point;
  deadline: number;
  at: Point;
  heading: number;
  speed: number;
  leads: boolean;
  away: number;
  done: { at: number; how: "kept" | "broken" | "arrived" | "gone" } | null;
}

/** One thing of a person's own, in the ground frame: where it is seen, and, when it can be answered, where from. */
export interface Offer {
  ref: string;
  id: string;
  kind: number;
  x: number;
  y: number;
  /** NaN for what has no front. */
  heading: number;
  speed: number;
  sizeM: number;
  /** Where it is acted on now, or NaN when it cannot be. */
  ax: number;
  ay: number;
}

/** What the moments ask of the village and the person they come to. */
export interface MomentHost {
  ground: Ground;
  day: number;
  /** 0..1 */
  hour01: number;
  /** Benches somebody keeps a seat on, and where the seated are along one (planet-local bench frame). */
  keptBenches(): ReadonlySet<number>;
  takenOn(bench: number): number[];
}

/** Half of what the screen shows, for "from outside the picture". */
const HALF_VIEW = 0.82;
const clearLeg = (a: Point, b: Point, open: (x: number, y: number) => boolean): boolean => {
  const n = Math.ceil(dist(a, b) / 0.8);
  for (let k = 0; k < n; k++) if (!open(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return false;
  return true;
};
/** `arrival.crossingRoute`: the whole crossing turned about the traveller until both its ends are off the screen. */
function crossing(path: { from: Point; to: Point; meet: Point }, outside: (p: Point) => boolean, open: (x: number, y: number) => boolean, me: Point): { from: Point; to: Point; meet: Point } | null {
  const turn = (p: Point, a: number) => ({ x: me.x + (p.x - me.x) * Math.cos(a) - (p.y - me.y) * Math.sin(a), y: me.y + (p.y - me.y) * Math.cos(a) + (p.x - me.x) * Math.sin(a) });
  for (const length of [1, 0.75, 0.5, 0.35])
    for (let k = 0; k < 48; k++) {
      const a = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 24, meet = turn(path.meet, a);
      const trim = (p: Point) => ({ x: meet.x + length * (p.x - meet.x), y: meet.y + length * (p.y - meet.y) });
      const from = trim(turn(path.from, a)), to = trim(turn(path.to, a));
      if (!outside(from) || !outside(to) || !open(meet.x, meet.y)) continue;
      const dx = to.x - from.x, dy = to.y - from.y;
      const gap = Math.abs((me.x - from.x) * dy - (me.y - from.y) * dx) / Math.hypot(dx, dy);
      if (gap < 0.72 || !clearLeg(from, meet, open) || !clearLeg(to, meet, open)) continue;
      return { from, meet, to };
    }
  const m = path.meet, bearing = toward(me, m), reach = dist(path.from, m);
  for (const amount of [1, 0.78, 0.55, 0.4])
    for (let k = 0; k < 24; k++) {
      const p = along(m, bearing + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 24, reach * amount);
      if (outside(p) && clearLeg(p, m, open)) return { from: p, meet: m, to: p };
    }
  return null;
}

export class Moments {
  /** Everything of this person's that is there now, rewritten every tick. */
  readonly seen: Offer[] = [];
  /** The same for the eye, as the page's sense is shown it (`momentsLayer.each`): what has come to its place, and what is still hidden, however far. */
  readonly shown: { ref: string; kind: number; x: number; y: number; sizeM: number }[] = [];
  /** A loaf or a jug in the arms for somebody. */
  load = false;
  private people: { live: Live | null; count: number; nextAt: number } = { live: null, count: 0, nextAt: MOMENT.lanes.people.firstS };
  private passer: { live: Live | null; count: number; nextAt: number } = { live: null, count: 0, nextAt: MOMENT.lanes.passer.firstS };
  private waysides: Live[] = [];
  private waysideCount = 0;
  private waysideAt: number = MOMENT.lanes.wayside.firstS;
  private errand: Errand | null = null;
  private lastMet = new Map<MomentKind, number>();
  private counts = new Map<MomentKind, number>();
  private eggs: Egg[];
  private found = new Set<string>();
  private me: Point = { x: 0, y: 0 };
  private now = 0;
  private plan: VillagePlan;
  private g: MomentGround;

  /** `comes` says which kinds may come to them; left out, every kind does. */
  constructor(private host: MomentHost, private seed: string, private comes: (k: MomentKind) => boolean = () => true) {
    const { ground } = host;
    this.plan = ground.plan;
    this.g = { plan: ground.plan, height: (x, y) => ground.height(x, flip(y)) };
    this.eggs = eggsOf(`${ground.settlement.seed}|${ground.cell}`, this.g);
  }

  private lived = (plot: Plot): boolean => householdOn(this.host.ground.settlement, plot, this.host.day) !== null;
  private lives(): Live[] {
    const out = this.waysides.slice();
    if (this.passer.live) out.unshift(this.passer.live);
    if (this.people.live) out.unshift(this.people.live);
    return out;
  }

  /**
   * `dt` seconds later. `x, y` and `view` are the person's place and the way their camera looks, ground frame; `eye` is
   * where the camera stands; `quiet` is at sea, where nothing begins.
   */
  tick(dt: number, x: number, y: number, view: number, eye: Point, quiet: boolean): void {
    const now = (this.now += dt), me = (this.me = { x, y: flip(y) }), heading = flip(view), from = { x: eye.x, y: flip(eye.y) };
    for (const lane of ["people", "passer"] as const) {
      const L = this[lane];
      if (!L.live && now >= L.nextAt) {
        if (quiet) L.nextAt = now + 6;
        else this.begin(lane, heading, from);
      }
    }
    for (const w of this.waysides.slice()) if (dist(me, w.spot) > MOMENT.wayside.goneM || now - w.t0 > MOMENTS[w.kind].lifeS || (w.outcome && now - w.outcome.at > 4)) this.close(w);
    if (now >= this.waysideAt && this.waysides.length < MOMENT.wayside.max && !this.waysides.some((w) => w.outcome || dist(w.spot, me) < MOMENT.wayside.wantM)) {
      if (quiet) this.waysideAt = now + 5;
      else this.begin("wayside", heading, from);
    }
    for (const l of this.lives()) this.run(l, dt);
    if (this.errand) this.walkErrand(this.errand, dt);
    this.show();
  }

  // ── a moment begins (`momentsLayer.begin`) ─────────────────────────────────

  private begin(lane: MomentLane, heading: number, eye: Point): void {
    const { plan, g, me, now, seed, host } = this;
    const L = lane === "wayside" ? null : this[lane];
    const later = (s: number) => void (L ? (L.nextAt = now + s) : (this.waysideAt = now + s));
    const skip = (k: MomentKind): boolean => {
      const def = MOMENTS[k], last = this.lastMet.get(k);
      if (!this.comes(k) || (def.awe && now < MOMENT.aweAfterS)) return true;
      if (last !== undefined && now - last < (k === "greeting" ? MOMENT.greetingRepeatS : MOMENT.repeatS)) return true;
      if (def.errand && this.errand && !this.errand.done) return true;
      if (def.errand?.kind === "carry" && !errandHouse(me, me, plan, `${seed}|probe`, this.lived)) return true;
      return this.waysides.some((w) => w.kind === k);
    };
    const next = nextMoment(seed, L ? L.count : this.waysideCount, host.hour01, me, plan, lane, g, skip);
    if (!next) return later(lane === "wayside" ? 5 : 8);
    const def = MOMENTS[next.kind], id = `${seed}|${lane}|${next.n}`;
    const avoid: Point[] = [...this.waysides.map((w) => w.spot), ...(this.people.live ? [this.people.live.spot] : [])];
    const apart = (p: Point) => !avoid.some((q) => dist(p, q) < MOMENT.wayside.apartM);
    let spot: Point | null = null, facing = 0, bench: number | null = null, seatAlong = 0, path: Live["path"] = null;
    const take = (s: (Point & { facing: number }) | null) => void (s && ((spot = { x: s.x, y: s.y }), (facing = s.facing)));
    if (lane === "passer") {
      path = passerPath(me, heading, id, g, Math.max(0.78, PASS[next.kind]?.sideM ?? MOMENT.passer.sideM));
      const outside = (p: Point) => {
        const dx = p.x - eye.x, dy = p.y - eye.y, depth = dx * Math.cos(heading) + dy * Math.sin(heading), across = Math.abs(dy * Math.cos(heading) - dx * Math.sin(heading));
        return depth < -1.4 || across * Math.cos(HALF_VIEW) - depth * Math.sin(HALF_VIEW) > 1.4;
      };
      if (path) path = crossing(path, outside, (x, y) => openGround(g, x, y), me);
      if (path) take({ ...path.meet, facing: toward(path.from, path.meet) });
    } else if (def.where === "sky") take({ ...me, facing: heading });
    else if (def.where === "sea") take(seaSpot(me, heading, id, g));
    else if (def.where === "door") {
      const d = doorSpot(me, heading, plan, this.lived);
      if (d) {
        const p = next.kind === "banging-door" ? d : along(d, d.facing, 0.9);
        take({ x: p.x, y: p.y, facing: next.kind === "banging-door" ? d.facing : toward(p, me) });
      }
    } else if (def.where === "well") take({ ...plan.centre, facing: toward(plan.centre, me) });
    else if (def.where === "shore") take(shoreSpot(me, heading, id, g));
    else if (def.where === "house" || def.where === "field") {
      const s = def.where === "house" ? houseSpot(me, heading, plan, g, this.lived) : fieldSpot(me, heading, plan, g);
      if (s && apart(s)) take(s);
    } else if (def.where === "bench") {
      const kept = host.keptBenches(), end = (unit(`${id}|end`) < 0.5 ? -1 : 1) * BENCH.endM;
      const room = (i: number) => benchPlace(host.takenOn(i), end);
      const s = benchSpot(me, heading, plan, (i) => !kept.has(i) && room(i) !== null) ?? benchSpot(me, heading, plan, (i) => room(i) !== null);
      if (s) take(s), (bench = s.bench), (seatAlong = room(s.bench) ?? end);
    } else if (lane === "wayside") take(waysideSpot(me, heading, id, g, avoid));
    else {
      const s = momentSpot(me, heading, id, g);
      if (s && def.where === "green" && dist(s, plan.centre) > plan.greenRadiusM) {
        const on = along(plan.centre, toward(plan.centre, me), plan.greenRadiusM * 0.45);
        if (openGround(g, on.x, on.y)) take({ ...on, facing: toward(on, me) });
      } else take(s);
    }
    if (!spot) {
      if (def.where === "bench" && L) L.count = next.n;
      return later(lane === "passer" ? 2 : lane === "wayside" ? 4 : 6);
    }
    let errandTo: Live["errandTo"] = null;
    if (def.errand?.kind === "carry") {
      const h = errandHouse(me, spot, plan, `${id}|to`, this.lived);
      if (!h) {
        if (L) L.count = next.n;
        return later(2);
      }
      errandTo = { ...h, ...along(h, h.facing, 0.9) };
    }
    const variant = this.counts.get(next.kind) ?? 0, arm = armOf(seed, next.kind, variant);
    if (next.kind === "crying-alone" && arm?.id === "aside") {
      const off = along(spot, heading + Math.PI / 2, 7);
      if (openGround(g, off.x, off.y)) spot = off;
    }
    if (L) L.count = next.n;
    else this.waysideCount = next.n;
    this.counts.set(next.kind, variant + 1);
    this.lastMet.set(next.kind, now);
    const doorway = def.where === "door" && next.kind !== "banging-door" ? along(spot, toward(spot, me) + Math.PI, 0.9) : null;
    const walkIn = lane === "people" && def.where !== "sky" && def.where !== "sea" && next.kind !== "banging-door";
    const entry = path ? path.from : walkIn ? doorway ?? entryPoint(spot, me, id, g) : spot;
    const l: Live = {
      id, kind: next.kind, lane, arm, spot, facing, entry, exit: path ? path.to : doorway ?? along(spot, toward(entry, spot), MOMENT.entryM), t0: now,
      arrive: walkIn ? dist(entry, spot) / (def.children ? RUN : WALK) : lane === "people" ? 0.5 : 0, walkIn, near: false, outcome: null,
      path, at: { ...entry }, heading: facing, speed: 0, stoppedAt: null, goOnAt: null, met: false, spokeAt: -1, step: 0, longAt: Infinity, aim: null, bench, seatAlong, errandTo,
    };
    if (L) L.live = l;
    else {
      this.waysides.push(l);
      const [g0, g1] = MOMENT.lanes.wayside.gapS;
      this.waysideAt = now + g0 + unit(`${seed}|gap|wayside|${this.waysideCount}`) * (g1 - g0);
    }
  }

  private close(l: Live): void {
    const { now, me, seed } = this;
    if (l.lane === "wayside") {
      this.waysides = this.waysides.filter((w) => w !== l);
      this.waysideAt = Math.max(this.waysideAt, now + MOMENT.lanes.wayside.gapS[0]);
      return;
    }
    const L = this[l.lane];
    if (L.live !== l) return;
    L.live = null;
    const [g0, g1] = MOMENT.lanes[l.lane].gapS;
    L.nextAt = now + g0 + unit(`${seed}|gap|${l.lane}|${L.count}`) * (g1 - g0);
    if (l.lane === "passer" && dist(l.at, me) > 15 && !this.lives().some((x) => !x.outcome && dist(x.spot, me) < 15)) L.nextAt = now + g0 * 0.5;
  }

  // ── and goes on ────────────────────────────────────────────────────────────

  /** Where it can be answered from now, or null (`momentsLayer.thingAt`). */
  private thingAt(l: Live): Point | null {
    const t = this.now - l.t0, { me, plan } = this;
    if (l.outcome) return null;
    if (l.lane === "wayside") return l.spot;
    if (l.lane === "passer") return l.met && l.stoppedAt !== null ? l.at : dist(l.at, me) < 4.5 ? l.at : null;
    switch (l.kind) {
      case "ball-game": case "stray-ball": return t >= l.longAt ? l.aim : null;
      case "falling-stars": case "dolphins": return t >= 1 ? me : null;
      case "banging-door": return l.spot;
    }
    if (t < l.arrive) return null;
    switch (l.kind) {
      case "well-custom": return along(plan.centre, toward(plan.centre, me), 0.2);
      case "well-queue": return along(plan.centre, l.facing, 1.7 + 1.25 * 3);
      case "imece-wall": case "net-haul": case "tangled-net": return along(l.spot, l.facing, 0.3);
      case "knucklebones": return l.step < 1 ? null : l.spot;
    }
    return l.spot;
  }

  private run(l: Live, dt: number): void {
    const { now, me } = this, t = now - l.t0, def = MOMENTS[l.kind];
    if (l.lane === "passer") this.pass(l, dt);
    else if (l.walkIn) {
      // they come, they stay, and 3.5 s after it is over they go
      const mps = def.children ? RUN : WALK, goes = l.outcome ? l.outcome.at - l.t0 + 3.5 : def.lifeS;
      const to = t < l.arrive ? l.spot : t > goes ? l.exit : null, d = to ? dist(l.at, to) : 0;
      l.speed = to && d > 0.05 ? (t < l.arrive ? mps : mps * 0.85) : 0;
      if (to && d > 1e-6) (l.heading = toward(l.at, to)), (l.at = along(l.at, l.heading, Math.min(d, l.speed * dt)));
      else if (!to) (l.at = l.spot), (l.heading = toward(l.spot, me));
    }
    if (l.kind === "ball-game" && l.longAt === Infinity && t >= l.arrive + 7 && !l.outcome) (l.aim = along(me, toward(me, l.spot), 0.9)), (l.longAt = t + 1.1);
    if (l.kind === "stray-ball" && l.longAt === Infinity && t >= l.arrive + 2.4 && !l.outcome) (l.aim = along(me, toward(l.spot, me), 1.1)), (l.longAt = t + 0.9);
    const ready = l.kind === "stray-ball" ? t >= l.longAt + 0.3 : t >= l.arrive;
    if (l.spokeAt < 0 && !l.outcome && ready && dist(me, l.lane === "passer" ? l.at : l.spot) < (l.lane === "passer" ? 4.5 : 7)) l.spokeAt = now;
    if (l.spokeAt >= 0 && !l.outcome) {
      const since = now - l.spokeAt;
      if (l.kind === "unfinished-tale") {
        const pause = Number(l.arm?.raw?.pause_s ?? 20);
        if (l.step === 0 && since > 9) l.step = 1;
        else if (l.step === 1 && since > 9 + pause) (l.step = 2), (l.outcome = { verb: dist(me, l.spot) < 12 ? "told" : "left", at: now });
      } else if (l.kind === "knucklebones" && l.step === 0 && since > 3) l.step = 1;
    }
    if (def.passed && !l.outcome) {
      const p = l.lane === "passer" ? null : this.thingAt(l);
      if (l.lane === "passer") {
        if (l.met && l.goOnAt !== null && now >= l.goOnAt) l.outcome = { verb: "passed", at: now };
      } else if (p) {
        const step = momentPass(l.near, dist(me, p));
        l.near = step.near;
        if (step.passed) l.outcome = { verb: "passed", at: now };
      }
    }
    if (!l.outcome && l.lane === "people" && def.where !== "sky" && def.where !== "sea") {
      const d = dist(me, l.spot);
      if (d > MOMENT.goneM + (t >= l.arrive ? 5 : 12)) l.outcome = { verb: "left", at: now };
    }
    if (!l.outcome && l.lane === "people" && t > def.lifeS) l.outcome = { verb: "expired", at: now };
    if (l.lane === "people" && l.outcome && now - l.outcome.at > 3.5 + MOMENT.entryM / WALK) this.close(l);
    if (l.lane === "passer" && ((l.stoppedAt === null && this.goal(l) === l.path!.to && dist(l.at, l.path!.to) < 0.3) || now - l.t0 > 60)) this.close(l);
  }

  private goal(l: Live): Point {
    const p = l.path!;
    return p.from === p.to && !l.met ? p.meet : p.to;
  }
  private pass(l: Live, dt: number): void {
    const ps = PASS[l.kind]!, { now, me } = this;
    l.speed = 0;
    if (l.stoppedAt === null) {
      if (!l.met && l.path!.from === l.path!.to && dist(l.at, l.path!.meet) < 0.02) l.path = { ...l.path!, from: l.path!.meet };
      const to = this.goal(l), d = dist(l.at, to);
      if (d > 1e-6) (l.heading = toward(l.at, to)), (l.at = along(l.at, l.heading, Math.min(d, ps.mps * dt))), (l.speed = ps.mps);
      if (!l.met && !l.outcome && dist(l.at, me) < ps.stopM) (l.met = true), (l.stoppedAt = now), (l.goOnAt = now + ps.waitS), (l.speed = 0);
    } else if (l.goOnAt !== null && now >= l.goOnAt) l.stoppedAt = null;
    if (l.stoppedAt !== null) l.heading = toward(l.at, me);
  }

  // ── an errand: a loaf to a door, someone seen home, someone shown the way ──

  private startErrand(l: Live): void {
    const def = MOMENTS[l.kind], { plan, me, now } = this;
    let to: Point | null = null;
    if (l.kind === "ask-way") to = plan.dock ? plan.dock.root : plan.centre;
    else if (l.errandTo) to = l.errandTo;
    else {
      const h = errandHouse(me, l.spot, plan, `${l.id}|to`, this.lived);
      if (h) to = along(h, h.facing, 0.9);
    }
    if (!to || !def.errand) return;
    const escort = def.errand.kind === "escort";
    this.errand = { id: `${l.id}|errand`, kind: def.errand.kind, from: l.kind, to: { x: to.x, y: to.y }, deadline: now + MOMENT.errandWaitS, at: escort ? { ...l.at } : { x: to.x, y: to.y }, heading: toward(escort ? l.at : to, me), speed: 0, leads: l.kind !== "ask-way", away: 0, done: null };
    this.load = l.kind === "bread-errand" || l.kind === "heavy-jugs";
    if (escort) this.close(l);
  }
  private walkErrand(e: Errand, dt: number): void {
    const { me, now } = this;
    e.speed = 0;
    if (e.done) {
      if (now - e.done.at > 3) this.errand = null;
      return;
    }
    const end = (how: "broken" | "arrived" | "gone") => ((e.done = { at: now, how }), (this.load = false));
    e.heading = toward(e.at, me);
    if (e.kind === "carry") return void (now > e.deadline && end("broken"));
    const toMe = dist(e.at, me);
    e.away = toMe > 20 ? e.away + dt : 0;
    const go = (to: Point, mps: number) => {
      const d = dist(e.at, to);
      if (d < 0.05) return;
      e.heading = toward(e.at, to);
      e.at = along(e.at, e.heading, Math.min(d, mps * dt));
      e.speed = mps;
    };
    if (e.leads) {
      if (toMe < 6) go(e.to, e.from === "heavy-jugs" ? 0.85 : 1);
    } else if (toMe > 2.2) {
      const goal = along(me, toward(me, e.at), 1.6);
      go(goal, Math.min(1.9, 0.9 + dist(e.at, goal) * 0.4));
    }
    if (dist(e.at, e.to) < (e.leads ? 1.2 : 7)) end("arrived");
    else if (e.away > 10) end("gone");
  }
  /** How the errand under way has just ended, if it has: handed over, seen home, late, or left behind on the way. */
  get over(): "kept" | "broken" | "arrived" | "gone" | null {
    return this.errand?.done?.how ?? null;
  }
  /** Where the person was asked to go, and by when, ground frame: a promise, for whoever scores one. */
  promise(): { x: number; y: number; leftS: number; kind: "carry" | "escort" } | null {
    const e = this.errand;
    return e && !e.done ? { x: e.to.x, y: flip(e.to.y), leftS: e.deadline - this.now, kind: e.kind } : null;
  }

  // ── what the person does about it ──────────────────────────────────────────

  /** A verb done at a moment or a hidden thing (`momentsLayer.acted`). */
  acted(ref: string, verb: string): void {
    const { now } = this;
    if (ref.startsWith("egg:")) {
      const e = this.eggs.find((x) => `egg:${x.id}` === ref);
      if (e && !(e.kind === "lookout-rock" && verb === "sit")) this.found.add(e.id);
      return;
    }
    const e = this.errand;
    if (e && !e.done && ref === `moment:${e.id}`) {
      e.done = { at: now, how: "kept" };
      this.load = false;
      return;
    }
    const l = this.lives().find((x) => ref === `moment:${x.id}`);
    if (!l || l.outcome) return;
    l.outcome = { verb, at: now };
    if (l.lane === "passer" && l.goOnAt !== null) l.goOnAt = Math.min(l.goOnAt, now + 1.8);
    if (MOMENTS[l.kind].errand?.on === verb) this.startErrand(l);
  }
  /** Where a moment of sitting down together has its place, ground frame, or null: one sits where one stands. */
  seat(ref: string, verb: string): { x: number; y: number; heading: number } | null {
    const l = this.lives().find((x) => ref === `moment:${x.id}`), { plan, me } = this;
    if (!l) return null;
    const out = (p: Point, h: number) => ({ x: p.x, y: flip(p.y), heading: flip(h) });
    if (l.kind === "bench-sit" && l.bench !== null) {
      const b = plan.benches[l.bench], side = l.seatAlong > 0 ? -1 : 1;
      const at = benchPlace([l.seatAlong, ...this.host.takenOn(l.bench)], verb === "sit-far" ? side * BENCH.endM : l.seatAlong + side * BENCH.apartM);
      return at === null ? null : out(along(b, b.heading, at), toward(b, plan.centre));
    }
    if (l.kind === "campfire" && verb === "sit-fire") {
      const step = Math.PI / 2, first = l.facing + 0.4 + step / 2, at = along(l.spot, first + Math.round((toward(l.spot, me) - first) / step) * step, 1.3);
      return out(at, toward(at, l.spot));
    }
    if (l.kind === "tea-invite" && verb === "sit-tea") {
      const at = along(l.spot, l.facing + 0.9, 1.5);
      return out(at, toward(at, l.spot));
    }
    return null;
  }

  /** Put everything there is into `seen`, in the order the prompt asks for it, and into `shown`. */
  private show(): void {
    const { seen, shown, me, now } = this;
    seen.length = shown.length = 0;
    const eye = (ref: string, id: string, p: Point, sizeM: number) => {
      const kind = kindNo(id);
      if (kind) shown.push({ ref, kind, x: p.x, y: flip(p.y), sizeM });
    };
    for (const l of this.lives()) {
      if (l.outcome || l.kind === "falling-stars" || l.kind === "dolphins") continue;
      if (l.lane === "passer") eye(`moment:${l.id}`, l.kind, l.at, SIZES[l.kind] ?? 0.7);
      else if (now - l.t0 >= l.arrive) eye(`moment:${l.id}`, l.kind, l.spot, SIZES[l.kind] ?? 0.7);
    }
    const put = (ref: string, id: string, p: Point, heading: number, speed: number, sizeM: number, act: Point | null) => {
      const kind = kindNo(id);
      if (kind) seen.push({ ref, id, kind, x: p.x, y: flip(p.y), heading: flip(heading), speed, sizeM, ax: act ? act.x : NaN, ay: act ? flip(act.y) : NaN });
    };
    for (const l of this.lives()) {
      const a = this.thingAt(l), act = a && dist(a, me) < OFFER_M ? a : null;
      if (l.kind === "falling-stars") {
        if (act) put(`moment:${l.id}`, l.kind, me, NaN, 0, 0, act);
        continue;
      }
      const at = l.lane === "passer" || l.speed > 0 || l.kind === "dolphins" ? (l.kind === "dolphins" ? l.spot : l.at) : a ?? (l.walkIn ? l.at : l.spot);
      put(`moment:${l.id}`, l.kind, at, l.lane === "wayside" || l.kind === "dolphins" ? NaN : l.heading, l.speed, SIZES[l.kind] ?? 0.7, act);
    }
    const e = this.errand;
    if (e?.kind === "carry" && !e.done) eye(`moment:${e.id}`, MOMENTS[e.from].errand?.deliver ?? "bread-mother", e.at, 0.7);
    for (const g of this.eggs) if (!this.found.has(g.id)) eye(`egg:${g.id}`, g.kind, g, EGG_SIZES[g.kind] ?? 0.5);
    if (e) {
      const mother = e.kind === "carry";
      const deliver = mother ? (MOMENTS[e.from].errand?.deliver ?? "bread-mother") : e.from;
      put(`moment:${e.id}`, deliver, e.at, e.heading, e.speed, 0.7, mother && !e.done && dist(e.at, me) < OFFER_M ? e.at : null);
    }
    for (const g of this.eggs) if (!this.found.has(g.id) && dist(g, me) <= EGG_M) put(`egg:${g.id}`, g.kind, g, NaN, 0, EGG_SIZES[g.kind] ?? 0.5, g);
  }
}
