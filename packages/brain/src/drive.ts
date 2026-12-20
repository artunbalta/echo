/**
 * From what the echo means to do to what a pair of hands would do about it: the same in the browser, in a room and in
 * the village without a screen, so an echo does not walk one way while it is learned about and another while it is seen.
 *
 * `Player` (act.ts) says, twice a second, "that way, walking; the eye to the well; begin this". Here that becomes keys
 * held and a camera turned, ten times a second, through the few things a host can do (`Hands`). The host's own rules
 * go on applying: it is the body that steps round people, stops at walls and steps up to a thing.
 *
 * THE WAY IS THE WORLD'S. Where to go is the person's; how to get there round a house is `Hands.way`, the same roads
 * everybody uses. The echo is shown the next corner of it, which is what it can walk straight at: the network was
 * taught a goal as the point of the walked way AHEAD_M on, and between two corners those are one direction.
 *
 * INSIDE ONE OF SIXTEEN WAYS. A way is a slice of 22.5 degrees. Within the slice it goes where it was going, or where
 * the goal is: a person does not zigzag between the middles of slices.
 */
import { DECIDE_S, type Command, type GoalNow, noGoal } from "./act.js";
import { WAYS } from "./heads.js";
import { G, groupOf } from "./kinds.js";
import { DT } from "./tick.js";

export interface At {
  x: number;
  y: number;
}
/** What a body's host can say and do. Metres, x east, y south; headings as `Senser` has them. */
export interface Hands {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly camHeading: number;
  /** Corners of the way there, the last of them the place itself; none when there is no way. */
  way(to: At): readonly At[];
  /** Where the thing with this slot is now, and how large; null when it is gone. */
  thing(slot: number): (At & { sizeM: number; kind: number }) | null;
  /** Ask to go this way from now on (0,0: stand), as keys would. */
  want(x: number, y: number, run: boolean, jump: boolean): void;
  /** Turn the eye at this rate from now on, radians a second. */
  turn(yaw: number, pitch: number): void;
  /** Begin this at that thing. False when the world says no. */
  begin(slot: number, verb: number): boolean;
}

export interface Headed extends At {
  slot: number;
  kind: number;
  /** Near enough to have come there. */
  r: number;
  since: number;
}
/** This near a corner of the way, it has been rounded. */
const ROUND_M = 0.6;
/** Two bodies stand no nearer than this: their shoulders, and a step's slack. */
const NEAREST_M = 0.85;
const TURN = 2 * Math.PI, HALF = TURN / WAYS / 2;
const wrap = (a: number): number => a - TURN * Math.round(a / TURN);
/** A glance is a glance: the eye turns no faster than a quick hand. */
const YAW_MOST = 4;
const PITCH_MOST = 1.2;

export class Driver {
  goal: Headed | null = null;
  private corners: readonly At[] = [];
  private asked = { x: NaN, y: NaN, at: -1e9 };
  private now = noGoal();
  private t = 0;
  private due = 0;
  private dir = { x: 0, y: 0, run: false };
  private eye = { slot: 0, yaw: 0, pitch: 0, left: 0 };
  private moving = NaN;
  private last: At | null = null;
  /** Goals reached, let go unreached, acts begun and refused: for the recap, and for learning to play better. */
  readonly tally = { reached: 0, letGo: 0, began: 0, refused: 0 };

  constructor(readonly hands: Hands) {}

  /** The body was just handed over: nowhere to go, and nothing under way but, when it is said, this way it goes already. */
  begin(going?: { x: number; y: number; run: boolean }): void {
    this.goal = null;
    this.corners = [];
    this.asked.at = -1e9;
    this.due = this.t;
    this.dir = { ...(going ?? { x: 0, y: 0, run: false }) };
    this.eye = { slot: 0, yaw: 0, pitch: 0, left: 0 };
    this.moving = NaN;
    this.last = null;
  }

  /** Seconds since it set off for where it is headed. */
  get age(): number {
    return this.goal ? this.t - this.goal.since : 0;
  }

  /** The way to the goal from here, looked up again as the goal moves, as the body goes, and every two seconds. */
  private along(g: Headed): { bearing: number; distM: number } {
    const { hands: h } = this, q = this.asked;
    if (Math.hypot(g.x - q.x, g.y - q.y) > 1 || this.t - q.at > 2 || !this.corners.length) {
      this.corners = h.way(g);
      (q.x = g.x), (q.y = g.y), (q.at = this.t);
    }
    const c = this.corners;
    let i = 0;
    if (c.length > 1) {
      // the nearest leg is where the body is on the way
      let best = Infinity;
      for (let k = 0; k + 1 < c.length; k++) {
        const ax = c[k].x, ay = c[k].y, dx = c[k + 1].x - ax, dy = c[k + 1].y - ay, l2 = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((h.x - ax) * dx + (h.y - ay) * dy) / l2));
        const d = Math.hypot(h.x - ax - u * dx, h.y - ay - u * dy);
        if (d < best - 1e-6) (best = d), (i = k + 1);
      }
    }
    // to the next corner, and on to the one after it only once there: the straight line past a corner is the wall
    while (i < c.length - 1 && Math.hypot(c[i].x - h.x, c[i].y - h.y) < ROUND_M) i++;
    const to = c[i] ?? g;
    return { bearing: wrap(Math.atan2(to.y - h.y, to.x - h.x) - h.heading), distM: Math.hypot(g.x - h.x, g.y - h.y) };
  }

  /** What the player is to be told of the goal. */
  goalNow(): GoalNow {
    const n = this.now, g = this.goal;
    if (!g) return Object.assign(n, noGoal());
    if (g.slot) {
      const at = this.hands.thing(g.slot);
      if (at) (g.x = at.x), (g.y = at.y);
    }
    const a = this.along(g);
    n.has = true;
    n.bearing = a.bearing;
    n.distM = a.distM;
    n.age = this.t - g.since;
    n.reached = a.distM <= g.r;
    return n;
  }

  /**
   * A tenth of a second. `decide` is asked twice a second, and only then; `busy` is true while the body is in the
   * middle of something its host does for it (an act, a talk).
   */
  tick(decide: (goal: GoalNow) => Command | null, busy = false): Command | null {
    const { hands: h } = this;
    let c: Command | null = null;
    if (this.last) {
      const dx = h.x - this.last.x, dy = h.y - this.last.y;
      this.moving = Math.hypot(dx, dy) > 0.04 ? Math.atan2(dy, dx) : NaN;
    }
    this.last = { x: h.x, y: h.y };
    if (this.t >= this.due - 1e-9) {
      this.due = this.t + DECIDE_S;
      const g = this.goalNow();
      c = decide(g);
      if (c) this.obey(c, g, busy);
    }
    h.want(this.dir.x, this.dir.y, this.dir.run, !!c?.jump);
    this.look();
    this.t += DT;
    return c;
  }

  private obey(c: Command, g: GoalNow, busy: boolean): void {
    const { hands: h } = this;
    if (c.letGo && this.goal) {
      g.reached ? this.tally.reached++ : this.tally.letGo++;
      this.goal = null;
      this.corners = [];
    }
    if (c.act && !busy) {
      if (h.begin(c.act.slot, c.act.verb)) {
        this.tally.began++;
        if (this.goal) this.tally.reached += this.goal.slot === c.act.slot ? 1 : 0;
        this.goal = null;
        this.dir = { x: 0, y: 0, run: false };
        return;
      }
      this.tally.refused++;
    }
    if (c.goal) this.head(c.goal);
    if (!c.pace) this.dir = { x: 0, y: 0, run: false };
    else {
      // somewhere in the slice: towards the goal if it lies there, else as it was going, else the middle. One that only goes
      // on keeps its way as the world has it: the same bearing again from a body that has turned would be another turn
      const on = !c.drew && (this.dir.x || this.dir.y) ? wrap(Math.atan2(this.dir.y, this.dir.x) - h.heading) : NaN, mid = Number.isFinite(on) ? on : c.bearing;
      const inside = (a: number) => Math.abs(wrap(a - mid)) <= HALF + 1e-6, was = Number.isFinite(on) ? on : wrap(this.moving - h.heading);
      const b = g.has && !g.reached && inside(g.bearing) ? g.bearing : Number.isFinite(was) && inside(was) ? was : mid, a = h.heading + b;
      this.dir = { x: Math.cos(a), y: Math.sin(a), run: c.pace === 2 };
    }
    // a turn is over before the next decision: people's last 0.4 seconds, seldom more than 0.6
    this.eye.slot = c.lookSlot;
    this.eye.yaw = c.yaw / DECIDE_S;
    this.eye.pitch = c.pitch / DECIDE_S;
    this.eye.left = DECIDE_S;
  }

  /** Set off for there: what was drawn, or where its host means it to go now (back to whoever it walks beside). */
  head(to: NonNullable<Command["goal"]>): void {
    const { hands: h } = this, at = to.slot ? h.thing(to.slot) : null, a = h.heading + to.bearing;
    const p = at ?? { x: h.x + Math.cos(a) * to.distM, y: h.y + Math.sin(a) * to.distM, sizeM: 0, kind: 0 };
    const w = h.way(p), end = w[w.length - 1];
    if (!end) return;
    // a place no road leads to is the nearest there is to it
    const place = at ? p : { ...p, x: end.x, y: end.y };
    const g = groupOf(place.kind), who = g === G.villager || g === G.person;
    // to a thing as near as its size lets one; to somebody as near as this person goes to people, and two bodies are no nearer than shoulders
    const r = who && to.nearM ? Math.max(NEAREST_M, to.nearM) : Math.min(3, (who ? 1.6 : 1.1) + Math.min(1.6, place.sizeM));
    this.goal = { x: place.x, y: place.y, slot: to.slot, kind: place.kind, r, since: this.t };
    this.corners = w;
    this.asked = { x: place.x, y: place.y, at: this.t };
  }

  private look(): void {
    const { hands: h, eye: e } = this;
    if (e.left <= 0) return h.turn(0, 0);
    e.left -= DT;
    let yaw = e.yaw;
    if (e.slot) {
      // to a thing: turn until it is in the middle, quicker the further off it is
      const at = h.thing(e.slot);
      if (at) yaw = wrap(Math.atan2(at.y - h.y, at.x - h.x) - h.camHeading) * 1.8;
    }
    h.turn(Math.max(-YAW_MOST, Math.min(YAW_MOST, yaw)), Math.max(-PITCH_MOST, Math.min(PITCH_MOST, e.pitch)));
  }
}
