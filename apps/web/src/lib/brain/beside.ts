/**
 * The figure beside them (C119, section 10.2): a body of its own, played by the person's point.
 *
 * NO MANNER IS WORKED OUT FOR IT. Whoever walked beside people here used to be moved by a speed, a distance, a warmth
 * and an attention counted up from their choices: a person in four words, which is what this must never be (7.6). Now it
 * has eyes, and sees from where IT stands: the village round it, and its person as somebody at a distance and an angle.
 * Twice a second the worker is asked what this person would do there (`aside.ts`); the answer is drawn and not the
 * likeliest, and is carried out by the hands an echo has everywhere (`Led`), on the feet everybody has (`stepMover`).
 * It may do what an echo may (`MAY`) and nothing else.
 *
 * "BESIDE" IS ALL THAT IS ADDED. What it heads for is drawn among what lies near where its person will be in a moment. When
 * it is further than that from there itself it is brought back, and that stretch is not played: it runs to a few steps in
 * front of them, where they see it, goes for a moment as they go, and from then on is the point's again. The network is
 * not shown that run, or it would think this person runs.
 *
 * IT IS IN NOBODY'S RECORD. Its ticks are read and thrown away, and the point is asked and not moved. Nor does the
 * person's own sense see it: a point taught by what its own figure does in front of somebody would be learning itself.
 *
 * A TENTH OF A SECOND AT A TIME, three steps of the body to each, as in the village without a screen: so it does the
 * same on a slow machine, and the page only draws it on its way from one tenth to the next (`companion.ts`).
 *
 * NOTHING COMES OF WHAT IT DOES. It sits down, peers at a fern, skips a stone; nobody is told, no mark is left and no
 * other page shows it. It steps out of the way of whoever walks into it, its person first.
 */
import { ACTS, HZ, SOURCE, STATES, TICK, actNo, kindName, kindNo, type At, type Headed } from "@echo/brain";
import { initialMover, parcelMovement, stepMover, type MoveInput, type MoverState } from "@echo/shared";
import { verbsOf, type ThingKind, type Verb } from "@echo/planet";

import { Eyes, type Ground } from "../../game/world/senseLayer";
import { actFor } from "../actSites";
import { NEAR_M, type Question } from "./aside";
import { Led, MAY } from "./play";
import { Ways } from "./way";

/** What may be begun at each kind: the verbs by their place, the same as bits, and how far the longest of them reaches. */
const CAN: readonly ({ bits: number; reachM: number; verbs: readonly (Verb | undefined)[] } | undefined)[] = (() => {
  const out: { bits: number; reachM: number; verbs: (Verb | undefined)[] }[] = [];
  for (const n of MAY) {
    const { kind, verb, id } = ACTS[n - 1]!, v = verbsOf(kindName(kind) as ThingKind).find((w) => w.id === id)!;
    const c = (out[kind] ??= { bits: 0, reachM: 0, verbs: [] });
    (c.bits |= 1 << verb), (c.reachM = Math.max(c.reachM, v.reachM)), (c.verbs[verb] = v);
  }
  return out;
})();

const YOU = "person:you";
const PERSON = kindNo("person");
const VILLAGER = kindNo("villager");
const DT = 1 / HZ;
const STEPS = 3;
const TURN = 11;
/** The thing at hand stays it until another is this much nearer, metres. */
const KEEP_M = 0.17;
/** No nearer to anybody's middle than two pairs of shoulders; nearer than `ASIDE_M`, they walked into it and it moves. */
const APART_M = 0.65;
const ASIDE_M = 0.6;
/** Where its person is about to be: so many seconds on, as they went over the last second or so. */
const ABOUT_S = 2;
const LATELY = 0.12;
/** Where it is brought back to: so far ahead of them, metres, and so far to a side of where they look; how near is there. */
const AHEAD_M = 3;
const SIDES = [0.6, -0.6, 1.2, -1.2, 0];
const THERE_M = 1.2;
/** Then it goes as they go for so many ticks. They are going at all, and running, above so many metres a second. */
const WITH = 6;
const GOES_MPS = 0.5;
const RUNS_MPS = 2.6;
/** Further than this from them it is lost, metres; and so it is when it should be coming and has not come a metre in this many seconds. */
const LOST_M = 30;
const LOST_S = 8;
/** The eye: where it may look up and down, and how far behind the shoulder it is. */
const PITCH = { least: -0.2, most: 1.35, first: 0.2 };
const ZOOM_M = 4.35;
/** Walked up to for so long and no longer, seconds. */
const STEP_UP_S = 1.5;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Its person: where they are, metres, y south, and which way they look. */
export interface You extends At {
  eye: number;
}
/** A place to sit down on, or against: metres, y south, its heading as the mover's; `topM` the top of it over the sea, or null for the ground. */
export interface Sits extends At {
  heading: number;
  topM: number | null;
  up: At;
}
/** An act it is in the middle of. */
export interface Does extends At {
  ref: string;
  kind: number;
  no: number;
  verb: Verb;
  standM: number | null;
  seat: Sits | null;
  /** Come up to it; until then it is on its way. */
  there: boolean;
  waited: number;
  /** Seconds at it. */
  t: number;
  /** It was already going when it began: that is no wish to leave. */
  walkedIn: boolean;
}

export interface BesideOptions {
  ground: Ground;
  tileM: number;
  /** Where sitting down at this puts it, or null for where it stands. */
  seat(thing: { ref: string; kind: string; x: number; y: number }, verb: string, from: At): Sits | null;
  /** To the worker: what it sees, and what it asks, when it does (the answer comes to `led.hear`); `begins` as the client says it. */
  tell(row: Float32Array, begins: number | null, ask: Question | null): void;
}

export class Beside extends Eyes {
  mover: MoverState;
  /** Where it was a tenth of a second ago, for whoever draws it on its way: metres, y south. */
  readonly was = { x: 0, y: 0, heading: 0, cam: 0 };
  camHeading: number;
  does: Does | null = null;
  readonly led: Led;
  readonly row = new Float32Array(TICK);
  private wish: MoveInput = { dx: 0, dy: 0, run: false, jump: false, activity: null };
  private spin = { yaw: 0, pitch: 0 };
  private pitch = PITCH.first;
  private n = 0;
  /** Where its person is, and how they go: metres a second. */
  private them = { x: 0, y: 0, vx: 0, vy: 0 };
  /** While it is brought back: where to, at which of their sides, and for how many ticks it has gone as they go. */
  private back: Headed | null = null;
  private side = 1;
  private along = 0;
  /** Where it was last seen to get on, and for how many ticks it has not. */
  private late = { x: 0, y: 0, ticks: 0 };
  /** The thing at hand, and what may become it, while the things of a tick are gone through. */
  private hand = { ref: "", kind: 0, x: 0, y: 0, sizeM: 0 };
  private next = { ref: "", kind: 0, x: 0, y: 0, sizeM: 0, rank: 0 };
  /** Its person, and whoever else stands near: x and y in turn. */
  private bodies: number[] = [];
  private limbs;

  constructor(private o: BesideOptions, at: At & { heading: number }) {
    super();
    const { senser } = this, { ground, tileM } = o, ways = new Ways(ground);
    this.limbs = parcelMovement(tileM);
    this.mover = initialMover(at.x / tileM, at.y / tileM, at.heading);
    this.camHeading = at.heading;
    Object.assign(this.was, { x: at.x, y: at.y, heading: at.heading, cam: at.heading });
    senser.open = (x, y) => ground.open(x, y);
    const me = this;
    this.led = new Led(
      {
        get x() {
          return me.x;
        },
        get y() {
          return me.y;
        },
        get heading() {
          return me.mover.heading;
        },
        get camHeading() {
          return me.camHeading;
        },
        way: (to) => ways.way({ x: me.x, y: me.y }, to),
        thing: (slot) => senser.at(slot),
        want: (x, y, run, jump) => void Object.assign(me.wish, { dx: x, dy: y, run, jump }),
        turn: (yaw, pitch) => void ((me.spin.yaw = yaw), (me.spin.pitch = pitch)),
        begin: (slot, verb) => me.begin(slot, verb),
      },
      ways,
    );
    this.led.begin();
  }

  get x(): number {
    return this.mover.x * this.o.tileM;
  }
  get y(): number {
    return this.mover.y * this.o.tileM;
  }
  get speed(): number {
    return Math.hypot(this.mover.vx, this.mover.vy) * this.o.tileM;
  }
  get seated(): boolean {
    return !!this.does?.there && this.does.verb.holdS === 0;
  }
  /** Too far from its person to be beside them, or not getting back to them. */
  get lost(): boolean {
    return this.late.ticks >= LOST_S * HZ;
  }

  /** It is being brought back to its person, and not played. */
  get brought(): boolean {
    return this.back !== null;
  }

  /** A tenth of a second. */
  tick(you: You): void {
    const { was, now, led, senser, bodies, late } = this, { ground } = this.o;
    (bodies[0] = you.x), (bodies[1] = you.y);
    (was.x = this.x), (was.y = this.y), (was.heading = this.mover.heading), (was.cam = this.camHeading);
    for (let k = 0; k < STEPS; k++) this.step(DT / STEPS);
    this.ending();
    this.aside();
    (now.x = this.x), (now.y = this.y);

    // ── what it sees ──
    const b = senser.body, { does, wish } = this, l = Math.hypot(wish.dx, wish.dy) || 1;
    b.t = this.n * DT;
    (b.x = now.x), (b.y = now.y), (b.heading = this.mover.heading), (b.speed = this.speed);
    b.run = this.mover.state === "run";
    b.jump = this.mover.jumpT >= 0;
    b.state = Math.max(0, STATES.indexOf(this.mover.state));
    b.act = does ? actNo(does.kind, does.no) : 0;
    b.actK = does && does.verb.holdS ? Math.min(1, does.t / does.verb.holdS) : 0;
    b.seated = this.seated;
    (b.camHeading = this.camHeading), (b.pitch = this.pitch), (b.zoom = ZOOM_M);
    (b.inX = wish.dx / l), (b.inY = wish.dy / l);
    b.touched = this.goes || this.spin.yaw !== 0 || this.spin.pitch !== 0;
    b.source = SOURCE.echo;
    ground.air(this, b.t * 1000);
    this.shores();
    senser.begin();
    bodies.length = 0;
    this.next.ref = "";
    // its person first, so that they are there however much else is
    this.see(YOU, PERSON, you.x, you.y, NaN, 0, APART_M);
    ground.things(this);
    const { hand, next } = this;
    (hand.ref = next.ref), (hand.kind = next.kind), (hand.x = next.x), (hand.y = next.y), (hand.sizeM = next.sizeM);
    senser.end(this.row);

    // ── what it does about it ──
    const { them } = this, first = !this.n++;
    if (!first) (them.vx += ((you.x - them.x) * HZ - them.vx) * LATELY), (them.vy += ((you.y - them.y) * HZ - them.vy) * LATELY);
    (them.x = you.x), (them.y = you.y);
    const dx = you.x + them.vx * ABOUT_S - now.x, dy = you.y + them.vy * ABOUT_S - now.y, far = Math.hypot(dx, dy), bearing = wrap(Math.atan2(dy, dx) - this.mover.heading);
    if (far <= NEAR_M || Math.hypot(now.x - late.x, now.y - late.y) > 1) (late.x = now.x), (late.y = now.y), (late.ticks = 0);
    late.ticks += far > LOST_M ? LOST_S * HZ : far > NEAR_M ? 1 : 0;
    if (far > NEAR_M && !this.back) {
      if (does) this.finish();
      this.side = wrap(Math.atan2(now.y - you.y, now.x - you.x) - you.eye) < 0 ? -1 : 1;
      this.along = 0;
      led.driver.goal = null;
      led.driver.head({ thing: -1, slot: 0, bearing, distM: far });
      this.back = led.driver.goal;
    }
    if (this.back) return this.o.tell(this.row, this.bring(this.back, you), null);
    const goal = led.tick(this.does !== null, () => this.goes);
    this.o.tell(this.row, first ? 0 : null, goal && { goal, may: MAY, you: { bearing, distM: far } });
  }

  /** A tenth of a second of being brought back. The pace it begins at, in the tick it is its own again. */
  private bring(back: Headed, you: You): number | null {
    const { led, mover, spin, wish, them } = this, { vx, vy } = them, v = Math.hypot(vx, vy);
    const eye = (a: number) => void ((spin.yaw = Math.max(-3.2, Math.min(3.2, wrap(a - this.camHeading) * 1.8))), (spin.pitch = PITCH.first - this.pitch));
    if (!this.along) {
      // they go on meanwhile, and so does the place in front of them
      Object.assign(back, this.before(you));
      const g = led.driver.goalNow(), a = mover.heading + g.bearing;
      if (g.distM > THERE_M) {
        Object.assign(wish, { dx: Math.cos(a), dy: Math.sin(a), run: g.distM > 2 * THERE_M || v > GOES_MPS, jump: false });
        eye(Math.atan2(you.y - this.y, you.x - this.x));
        return null;
      }
    }
    const pace = v > RUNS_MPS ? 2 : v > GOES_MPS ? 1 : 0, going = { x: pace && vx / v, y: pace && vy / v, run: pace === 2 };
    if (++this.along <= WITH) {
      Object.assign(wish, { dx: going.x, dy: going.y, run: going.run, jump: false });
      eye(pace ? Math.atan2(vy, vx) : you.eye);
      return this.along === 1 ? pace : null;
    }
    this.back = null;
    led.begin(going);
    return null;
  }

  /** A few steps in front of them, on its own side if there is room. */
  private before(you: You): At {
    for (const a of SIDES) {
      const to = you.eye + a * this.side, x = you.x + Math.cos(to) * AHEAD_M, y = you.y + Math.sin(to) * AHEAD_M;
      if (this.o.ground.open(x, y)) return { x, y };
    }
    return { x: you.x, y: you.y };
  }

  private get goes(): boolean {
    return this.wish.dx !== 0 || this.wish.dy !== 0;
  }

  // ── the things round it ─────────────────────────────────────────────────────────────

  see(ref: string, kind: number, x: number, y: number, heading: number, speed: number, sizeM: number): void {
    const { hand, next, senser } = this, b = senser.body, d = Math.hypot(x - b.x, y - b.y), can = CAN[kind];
    let bits = 0;
    if (can && d - sizeM / 2 <= can.reachM) {
      const mine = hand.ref === ref, rank = d - sizeM / 2 - (mine ? KEEP_M : 0);
      // what was at hand a tenth of a second ago is what it has its hand on now, as the prompt is for its person
      if (mine) bits = can.bits;
      if (!next.ref || rank < next.rank) (next.ref = ref), (next.kind = kind), (next.x = x), (next.y = y), (next.sizeM = sizeM), (next.rank = rank);
    }
    if (ref === YOU || ((kind === VILLAGER || kind === PERSON) && d < 3)) this.bodies.push(x, y);
    senser.see(ref, kind, x, y, heading, speed, sizeM, bits);
  }

  // ── an act, begun and ended ─────────────────────────────────────────────────────────

  private begin(slot: number, no: number): boolean {
    const { hand, senser, o } = this, verb = CAN[hand.kind]?.verbs[no];
    if (this.does || !hand.ref || senser.slot(hand.ref) !== slot || !verb) return false;
    const kind = kindName(hand.kind) as ThingKind, { ref, x, y } = hand;
    const seat = verb.pose === "sit" ? o.seat({ ref, kind, x, y }, verb.id, { x: this.x, y: this.y }) : null;
    const standM = seat || verb.pose === "sit" ? null : actFor(verb, { ref, kind, sizeM: hand.sizeM / 2 }, null).standM;
    this.does = { ref, kind: hand.kind, no, verb, x: seat?.x ?? x, y: seat?.y ?? y, standM, seat, there: !seat && standM === null, waited: 0, t: 0, walkedIn: true };
    senser.begun(ref, hand.kind, no);
    return true;
  }
  private finish(): void {
    const { does } = this;
    this.does = null;
    if (does?.seat && does.there) this.put(does.seat.up.x, does.seat.up.y);
  }
  private put(x: number, y: number, heading = this.mover.heading): void {
    const { tileM } = this.o;
    this.mover = { ...initialMover(x / tileM, y / tileM, heading), jumpHeld: this.mover.jumpHeld };
  }
  /** Done, or walked away from. */
  private ending(): void {
    const { does } = this;
    if (!does) return;
    if (does.verb.holdS && does.t >= does.verb.holdS) this.finish();
    else if (!this.goes) does.walkedIn = false;
    else if (!does.walkedIn) this.finish();
  }

  // ── the body ────────────────────────────────────────────────────────────────────────

  private step(dt: number): void {
    const { does, spin } = this, m = this.mover;
    this.camHeading = wrap(this.camHeading + spin.yaw * dt);
    this.pitch = Math.max(PITCH.least, Math.min(PITCH.most, this.pitch + spin.pitch * dt));
    if (!does) return void (this.mover = stepMover(m, this.wish, dt, this.free, undefined, this.limbs));
    const { seat } = does, dx = does.x - this.x, dy = does.y - this.y, d = Math.hypot(dx, dy);
    if (!does.there) {
      // up to it first, unless there is something in the way
      does.waited += dt;
      const stopped = does.waited > 0.35 && this.speed < 0.08;
      if (d > (seat ? 0.45 : does.standM!) + 0.08 && does.waited < STEP_UP_S && !stopped) return void (this.mover = stepMover(m, { dx, dy, run: false, jump: false, activity: null }, dt, this.free, undefined, this.limbs));
      does.there = true;
      if (seat) this.put(seat.x, seat.y, seat.heading);
    }
    does.t += dt;
    const face = seat ? seat.heading : d > 0.05 ? Math.atan2(dy, dx) : m.heading, turn = wrap(face - this.mover.heading);
    this.mover = stepMover(this.mover, { dx: 0, dy: 0, run: false, jump: false, activity: does.verb.pose }, dt, this.free, undefined, this.limbs);
    this.mover.heading = wrap(this.mover.heading + Math.max(-dt * TURN, Math.min(dt * TURN, turn)));
  }

  /** Can it stand here: no wall, and nobody it would come nearer to than shoulders let it. Tiles, as the mover asks. */
  private free = (tx: number, ty: number): boolean => {
    const { tileM, ground } = this.o, x = tx * tileM, y = ty * tileM, { bodies } = this;
    if (!ground.open(x, y)) return false;
    for (let i = 0; i < bodies.length; i += 2) {
      const d = Math.hypot(bodies[i]! - x, bodies[i + 1]! - y);
      if (d < APART_M && d < Math.hypot(bodies[i]! - this.x, bodies[i + 1]! - this.y) - 1e-6) return false;
    }
    return true;
  };

  /** Out of the way of whoever walked into it: to where there is room, on the side it stands. */
  private aside(): void {
    if (this.seated) return;
    const { bodies, o } = this;
    for (let i = 0; i < bodies.length; i += 2) {
      const bx = bodies[i]!, by = bodies[i + 1]!, dx = this.x - bx, dy = this.y - by, d = Math.hypot(dx, dy);
      if (d >= ASIDE_M) continue;
      const a = d > 1e-3 ? Math.atan2(dy, dx) : this.mover.heading;
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
        const x = bx + Math.cos(a + turn) * ASIDE_M, y = by + Math.sin(a + turn) * ASIDE_M;
        if (!o.ground.open(x, y)) continue;
        this.mover = { ...this.mover, x: x / o.tileM, y: y / o.tileM };
        break;
      }
    }
  }
}
