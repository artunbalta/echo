/**
 * A body in a village: what a page gives a person to live with, without the page (C119).
 *
 * THE SAME HANDS AND FEET. `stepMover` thirty times a second with the page's own profile (rain, snow and a load in the
 * arms included); a camera that only turns when it is turned, within the page's limits; one prompt, for the one thing
 * that would have it (`interactLayer.nearest`, its order, its focus, its hysteresis) and its first four verbs
 * (`Interact.tsx`). An act steps up to the thing, takes its time, and ends by being done, or by walking off.
 *
 * WHAT HAPPENS IS SAID, NOT JUDGED. `events` tells what a reward may want to know (reached, stood against something, walked
 * into somebody, left a thing half done); what any of it is worth is somebody else's to say.
 *
 * WHAT IT SEES is what the page's sense layer hands over (`senseLayer.ts`): the same things, as far, as wide, in the same
 * order; the bits of the prompt, and of the T key beside it.
 *
 * WHERE IT DIFFERS. Houses stay shut, so nobody is ever indoors. Nothing is kept between visits: no bond with a dog, no
 * mark on a field. A trade is taken half the time. The camera is as far behind the body as it was asked to be, whatever
 * stands there. In a boat there is rowing, the mooring and the shore, and no fishing over the side.
 */
import { BENCH, FATE_VERBS, PACK_SIZE, alongBench, benchPlace, benchSeat, fateTurn, type MomentKind, type Pose, type Verb } from "@echo/planet";
import { G, SOURCE, STATES, Senser, actNo, groupOf, kindNo, rng, fnv } from "@echo/brain";
import { initialMover, parcelMovement, stepMover, type MoveInput, type MoverState } from "@echo/shared";
import { flip, wrap, type Point } from "./planet.js";
import { TILE_M } from "./ground.js";
import { Moments } from "./moments.js";
import { ARM_M, CAMERA, SEE, SPEAK_M, STEPS, TICK_S, VERBS, wideM } from "./rules.js";
import type { Villager, Village } from "./village.js";

const STEP_S = TICK_S / STEPS;
/** `interactLayer`: nothing further than this is looked at for the prompt. */
const LOOK_M = 9;
const LIMBS = parcelMovement(TILE_M);
const ROW = { ...LIMBS, walk: 1.4 / TILE_M, run: 1.4 / TILE_M };
const TURN = 11;
const KIND = { person: kindNo("person"), villager: kindNo("villager"), water: kindNo("water"), boat: kindNo("boat"), hen: kindNo("hen"), bird: kindNo("bird"), house: kindNo("house") };
const TALK = { [KIND.villager]: VERBS[KIND.villager].verbs.findIndex((v) => v.id === "talk"), [KIND.person]: VERBS[KIND.person].verbs.findIndex((v) => v.id === "talk") };
/** How wide what grows stands, by kind. */
const GROWN = VERBS.map((_, k) => (groupOf(k) === G.tree ? SEE.treeM : groupOf(k) === G.plant ? SEE.plantM : SEE.rockM));
/** The sea is one thing, whichever of its edges is touched. */
const SEA = "water";
// how far what grows is, and how many there are in each metre, while the nearest of it is found
let farM = new Float32Array(1024);
const rings = new Uint16Array(SEE.propM);

/** `actSites`: gestures done by hand, and how near the body stands to what it is done to. */
const BY_HAND = new Set([
  "pick-up", "take", "give", "offer", "feed", "set-down", "pick-place", "leave-be", "touch", "lift", "tidy", "search", "eat", "pluck", "draw-water", "knock", "push", "shoulder", "pull", "swing", "push-open",
  "turn", "untie", "hammer", "lay", "stack", "paint", "stroke", "tussle", "help-up", "peer", "peep", "reflect", "respect", "drop",
]);
const STAND: Record<string, number> = {
  "ball-game": 0.5, "stray-ball": 0.5, "honey-stall": 0.62, well: 1, "well-custom": 1, house: 0.5, "banging-door": 0.55, "open-gate": 0.6, "stuck-cart": 1.05, "lost-purse": 0.5, litter: 0.5, woodpile: 0.7,
  "imece-wall": 0.75, "caught-lamb": 0.6, grave: 0.7, dog: 0.55, goat: 0.6, hen: 0.5, villager: 0.8, person: 0.8, "bread-errand": 0.8, "bread-mother": 0.8, "heavy-jugs": 0.75, "fallen-elder": 0.6, "drunk-or-ill": 0.6, "still-pool": 0.9, water: 0.4,
};
const DOOR = new Set(["knock", "shoulder", "set-down", "push-open", "pull"]);
/** Gestures that take the body with them, for how much of the act (`gestures.ts`). */
const GOES: Record<string, number> = { "walk-on": 1, "step-aside": 0.35, creep: 1, wade: 1 };
const LEANT_ON = new Set(["conifer", "broadleaf", "buttress-tree", "canopy-palm", "acacia", "fallen-log", "boulder", "lichen-rock", "driftwood", "shore-rock", "ruin"]);
const UP_M = 0.55;

export interface Wish {
  /** The way they ask to go, ground frame. Longer than 0.1 is going; how long says nothing more, as with keys. */
  x: number;
  y: number;
  run?: boolean;
  jump?: boolean;
}
/** The thing with the prompt, and what is shown on it. */
export interface Near {
  ref: string;
  id: string;
  kind: number;
  x: number;
  y: number;
  sizeM: number;
  distM: number;
  verbs: { id: string; verb: number; holdS: number }[];
  /** The same verbs as bits, one for each place in the kind's list. */
  bits: number;
}
export type BodyEventKind =
  | "arrived" | "stuck" | "into" | "in-the-way"
  | "began" | "done" | "left" | "blocked"
  | "talk" | "talk-closed" | "talk-left" | "talk-over"
  | "promise" | "kept" | "broken";
/**
 * Something that happened. `stuck`: stood against something while wanting to go, told every second it lasts, `s` how long so
 * far. `into`: walked into somebody, who had to step round. `in-the-way`: stood where somebody was going. `left`: an act
 * walked away from, `s` how much of it was done (0..1). `blocked`: the doorstep could not be reached. `talk-closed`:
 * they ended a talk with nothing waiting; `talk-left`: with a line waiting for an answer; `talk-over`: the other did.
 */
export interface BodyEvent {
  t: number;
  kind: BodyEventKind;
  ref?: string;
  verb?: string;
  s?: number;
}
export interface BodyOptions {
  ref?: string;
  x?: number;
  y?: number;
  heading?: number;
  seed?: string;
  pack?: Record<string, number>;
  /** Do moments come to them? They do, unless told not to; or only those of the kinds this says. */
  moments?: boolean | ((kind: MomentKind) => boolean);
  /** `SOURCE`: whose hand this body is in. */
  source?: number;
  /** How wide the screen is for its height: on a narrow one the camera stands less far over the shoulder. */
  aspect?: number;
}

interface Seat extends Point {
  heading: number;
  up: Point;
  bench: number;
  along: number;
}
interface Acting {
  ref: string;
  id: string;
  kind: number;
  verb: Verb;
  no: number;
  x: number;
  y: number;
  standM: number | null;
  door: Point | null;
  seat: Seat | null;
  sits: boolean;
  arrived: boolean;
  waited: number;
  t: number;
  heading: number | null;
  /** Not yet seen standing still since it was begun: what was already under way is no wish to stop. */
  walkedIn: boolean;
}
interface Talk {
  ref: string;
  kind: number;
  villager: Villager | null;
  other: Body | null;
  awaited: boolean;
  /** When the other's next line comes; Infinity while it is this one's turn. */
  theirsAt: number;
  turns: number;
  walkedIn: boolean;
}

const still = (pose: Pose): MoveInput => ({ dx: 0, dy: 0, run: false, jump: false, activity: pose });

export class Body {
  mover: MoverState;
  x: number;
  y: number;
  /** Ticks lived. */
  n = 0;
  camHeading: number;
  pitch: number = CAMERA.startPitch;
  zoom: number = CAMERA.startM;
  acting: Acting | null = null;
  talk: Talk | null = null;
  aboard: { household: number; x: number; y: number; ref: string } | null = null;
  near: Near | null = null;
  pack: Record<string, number>;
  /** What is in the hand, out of the pack. */
  held: string | null = null;
  source: number;
  aspect: number;
  events: BodyEvent[] = [];
  /** How long it has stood against something while wanting to go, seconds. */
  stuckS = 0;
  readonly moments: Moments | null;
  readonly sensed = new Senser();
  readonly ground;
  private wish: Required<Wish> = { x: 0, y: 0, run: false, jump: false };
  private yawRate = 0;
  private pitchRate = 0;
  private touched = false;
  private goal: (Point & { r: number }) | null = null;
  private answered = new Set<string>();
  private rand: () => number;
  private promised = false;
  private trail = { x: 0, y: 0, n: 0 };
  private pushed = new Map<string, number>();
  private fates = new Map<string, { at: number; on: boolean }>();
  private nearAt = { n: -99, x: NaN, y: NaN, cam: NaN };
  private sea: Point = { x: NaN, y: NaN };
  /** What grows near enough to be seen (`at`), and what soon may be (`near`), from where that was last asked. */
  private grown = { x: NaN, y: NaN, n: 0, at: new Int32Array(SEE.propMost), fromX: NaN, fromY: NaN, m: 0, near: new Int32Array(512) };

  constructor(readonly village: Village, readonly ref: string, o: BodyOptions = {}) {
    const g = (this.ground = village.ground), a = g.arrival;
    this.x = o.x ?? a.x;
    this.y = o.y ?? a.y;
    this.mover = initialMover(this.x / TILE_M, this.y / TILE_M, o.heading ?? a.heading);
    this.camHeading = this.mover.heading;
    this.pack = { ...o.pack };
    this.source = o.source ?? SOURCE.person;
    this.aspect = o.aspect ?? 1.6;
    this.rand = rng(fnv(`${o.seed ?? ref}/world`));
    this.moments = o.moments === false ? null : new Moments(village, o.seed ?? ref, typeof o.moments === "function" ? o.moments : undefined);
    this.sensed.open = (px, py) => (this.aboard ? g.height(px, py) < -0.02 : village.open(px, py));
    this.trail = { x: this.x, y: this.y, n: 0 };
    this.look4();
  }

  // ── what moves it ──────────────────────────────────────────────────────────

  /** The way they ask to go from now on, until asked otherwise: keys held, a thumb on the stick. */
  want(w: Wish): void {
    const s = this.wish, run = !!w.run, jump = !!w.jump;
    if (w.x !== s.x || w.y !== s.y || run !== s.run || jump !== s.jump) this.touched = true;
    (s.x = w.x), (s.y = w.y), (s.run = run), (s.jump = jump);
  }
  /** Turn the camera at this rate from now on, radians a second: positive yaw to the right, positive pitch looks down. */
  turn(yawRate: number, pitchRate = 0): void {
    this.yawRate = yawRate;
    this.pitchRate = pitchRate;
  }
  /** Put the camera this way, at once. */
  look(heading: number, pitch = this.pitch): void {
    this.camHeading = wrap(heading);
    this.pitch = Math.max(CAMERA.pitchMin, Math.min(CAMERA.pitchMax, pitch));
    this.touched = true;
  }
  zoomTo(m: number): void {
    this.zoom = Math.max(CAMERA.nearM, Math.min(CAMERA.farM, m));
    this.touched = true;
  }
  /** A hand was on the keys without any of the above saying so. */
  touch(): void {
    this.touched = true;
  }
  /** Where they mean to get: told of once, when they are within `r` of it (`arrived`). Null lets it go. */
  aim(p: Point | null, r = 1.2): void {
    this.goal = p && { x: p.x, y: p.y, r };
  }
  get asking(): boolean {
    return Math.hypot(this.wish.x, this.wish.y) > 0.1 || this.wish.jump;
  }
  get heading(): number {
    return this.mover.heading;
  }
  /** Metres a second, as it goes. */
  get speed(): number {
    return Math.hypot(this.mover.vx, this.mover.vy) * TILE_M;
  }
  /** The way the screen looks: its middle is a little to the right of the body, over the shoulder (`playerLayer.view`). */
  get view(): number {
    const k = Math.max(0, Math.min(1, (this.zoom - 1) / 2.9)), aside = Math.min(0.61, this.aspect * 0.52) * k * k * (3 - 2 * k);
    return wrap(this.camHeading + Math.atan2(aside, this.zoom * Math.cos(this.pitch)));
  }
  get seated(): boolean {
    return !!this.acting?.sits && this.acting.arrived;
  }
  seatedOn(): { bench: number; along: number } | null {
    const s = this.seated ? this.acting!.seat : null;
    return s && s.bench >= 0 ? s : null;
  }
  get t(): number {
    return this.n * TICK_S;
  }

  // ── what it does ───────────────────────────────────────────────────────────

  /**
   * Do this to the thing with the prompt: `verb` is its id, or its place in the kind's list. False when that is not on
   * offer. `talk` is also offered for anybody within seven metres, as the T key does it.
   */
  begin(ref: string, verb: string | number): boolean {
    if (this.acting || this.talk || this.answered.has(ref)) return false;
    const near = this.near, kind = near?.ref === ref ? near.kind : ref.startsWith("villager:") ? KIND.villager : KIND.person;
    const id = typeof verb === "number" ? VERBS[kind].verbs[verb]?.id : verb;
    if (id === "talk") return this.speak(ref, kind);
    const on = near?.ref === ref ? near.verbs.find((v) => v.id === id) : undefined;
    if (!near || !on) return false;
    const v = VERBS[near.kind].verbs[on.verb];
    const a: Acting = {
      ref, id: near.id, kind: near.kind, verb: v, no: actNo(near.kind, on.verb), x: near.x, y: near.y, door: null, seat: null, sits: v.gesture === "sit" || v.gesture === "lie", arrived: false, waited: 0, t: 0, walkedIn: true,
      standM: STAND[near.id] ?? (BY_HAND.has(v.gesture) ? Math.min(0.9, Math.max(0.45, Math.min(near.sizeM, 0.4) + 0.4)) : null),
      heading: Math.atan2(near.y - this.y, near.x - this.x),
    };
    if (a.sits) a.seat = this.seatAt(near, v);
    if (a.seat) (a.x = a.seat.x), (a.y = a.seat.y);
    else if (near.id === "house" && DOOR.has(v.gesture)) a.door = this.doorstep(near.ref, a);
    a.arrived = !a.seat && !a.door && a.standM === null;
    this.acting = a;
    this.touched = true;
    this.sensed.begun(ref, near.kind, on.verb);
    this.say("began", ref, v.id);
    this.clearNear();
    return true;
  }
  /** Step away from whatever is under way: an act, a talk. What walking off does. */
  stop(): void {
    if (this.acting) this.finish(this.acting.verb.holdS > 0);
    if (this.talk) this.end(true);
    this.touched = true;
  }
  /** In a talk, the line that was waited for. */
  answer(): boolean {
    const t = this.talk;
    if (!t?.awaited) return false;
    t.awaited = false;
    t.turns++;
    this.touched = true;
    if (t.other) {
      const o = t.other.talk;
      if (o?.other === this) o.awaited = true;
    } else t.theirsAt = this.t + 0.9 + this.rand() * 2.6;
    return true;
  }
  /** Take something out of the pack and hold it, or put it back (null). */
  hold(item: string | null): void {
    this.held = item && (this.pack[item] ?? 0) > 0 ? item : null;
    this.touched = true;
  }
  /** In a boat, where there is land to step on: onto it. */
  ashore(): boolean {
    const at = this.aboard && this.shore();
    if (!at) return false;
    this.land(at);
    return true;
  }
  /** Land within two and a half metres of the boat, or null. */
  shore(): Point | null {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI, x = this.x + Math.cos(a) * 2.5, y = this.y - Math.sin(a) * 2.5;
      if (this.ground.open(x, y)) return { x, y };
    }
    return null;
  }
  /** What has happened since this was last asked. */
  drain(): BodyEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private say(kind: BodyEventKind, ref?: string, verb?: string, s?: number): void {
    this.events.push({ t: this.t, kind, ...(ref ? { ref } : {}), ...(verb ? { verb } : {}), ...(s !== undefined ? { s } : {}) });
  }
  private place(x: number, y: number, heading = this.mover.heading): void {
    this.mover = { ...initialMover(x / TILE_M, y / TILE_M, heading), jumpHeld: this.mover.jumpHeld };
    this.x = x;
    this.y = y;
    this.trail = { x, y, n: this.n };
  }

  // ── sitting down, and the doorstep ─────────────────────────────────────────

  /**
   * Up off a seat: onto the feet in front of it, or the nearest place there is, as the page looks for it (`playerLayer`'s
   * `footing`). On a market day the stall stands right in front of some benches.
   */
  private rise(s: Seat): void {
    for (let r = 0; r < 1.6; r += 0.15)
      for (let k = 0; k < (r ? 12 : 1); k++) {
        const a = s.heading + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 6, x = s.up.x + Math.cos(a) * r, y = s.up.y + Math.sin(a) * r;
        if (this.ground.walkable(x, y) && !this.village.blocked(x, y, this)) return this.place(x, y, s.heading);
      }
    this.place(s.up.x, s.up.y, s.heading);
  }

  private seatAt(n: Near, v: Verb): Seat | null {
    const g = this.ground, plan = g.plan, me = { x: this.x, y: flip(this.y) };
    const to = (x: number, y: number, heading: number, bench = -1, along = 0): Seat => {
      const u = { x: x + Math.cos(heading) * UP_M, y: y + Math.sin(heading) * UP_M };
      return { x, y, heading, up: bench >= 0 && g.walkable(u.x, u.y) ? u : { x, y }, bench, along };
    };
    if (n.ref.startsWith("moment:")) {
      const s = this.moments?.seat(n.ref, v.id);
      if (!s) return null;
      const i = n.id === "bench-sit" ? plan.benches.findIndex((b) => alongBench(b, { x: s.x, y: flip(s.y) }).off < 0.3 && Math.abs(alongBench(b, { x: s.x, y: flip(s.y) }).along) < BENCH.lengthM / 2) : -1;
      return to(s.x, s.y, s.heading, i, i >= 0 ? alongBench(plan.benches[i], { x: s.x, y: flip(s.y) }).along : 0);
    }
    if (LEANT_ON.has(n.id)) return Math.hypot(this.x - n.x, this.y - n.y) < 0.05 ? null : to(this.x, this.y, Math.atan2(this.y - n.y, this.x - n.x));
    if (n.id !== "bench") return null;
    const i = Number(n.ref.split(":")[1]), b = plan.benches[i];
    if (!b) return null;
    const taken = this.village.takenOn(i), at = alongBench(b, me).along;
    const own = [...BENCH.seats].sort((p, q) => Math.abs(p - at) - Math.abs(q - at)).find((s) => benchPlace(taken, s) === s);
    const along = own ?? benchPlace(taken, at);
    if (along === null) return null;
    const s = benchSeat(plan, b, along);
    return to(s.x, flip(s.y), flip(s.heading), i, along);
  }
  private doorstep(ref: string, a: Acting): Point | null {
    const p = this.ground.plan.plots.find((q) => `house:${q.index}` === ref);
    if (!p) return null;
    const c = Math.cos(p.facing), s = Math.sin(p.facing), d = p.depthM / 2 + 0.112;
    (a.x = p.x + c * d), (a.y = flip(p.y + s * d));
    return { x: p.x + c * (d + 0.51), y: flip(p.y + s * (d + 0.51)) };
  }

  // ── an act, begun and ended ────────────────────────────────────────────────

  private finish(left: boolean): void {
    const a = this.acting!, v = a.verb, { village: w } = this;
    if (a.seat && a.arrived) this.rise(a.seat);
    this.acting = null;
    if (left) return this.say("left", a.ref, v.id, v.holdS ? Math.min(1, a.t / v.holdS) : 0);
    this.say("done", a.ref, v.id, a.t);
    if (a.ref.startsWith("moment:") || a.ref.startsWith("egg:")) {
      this.moments?.acted(a.ref, v.id);
      if (a.ref.startsWith("moment:")) this.answered.add(a.ref);
    }
    // what leaves the hand, and what comes into it
    const take = (item: string) => {
      const n = (this.pack[item] ?? 0) - 1;
      if (n > 0) this.pack[item] = n;
      else delete this.pack[item];
      if (this.held === item && !(n > 0)) this.held = null;
    };
    const got = (item: string) => ((this.pack[item] = (this.pack[item] ?? 0) + 1), (this.held = item));
    if (v.id === "trade" || v.id === "ask-back") {
      if (this.rand() < 0.5) {
        if (v.id === "trade" && this.held) take(this.held);
        if (this.packed < PACK_SIZE) got(this.rand() < 0.5 ? "bread" : "fish");
      }
    } else if (v.needs === "carrying" && this.held) take(this.held);
    if (v.gives && this.packed < PACK_SIZE) got(v.gives);
    if (v.effect?.kind === "taken" && a.ref.includes("@")) w.taken.add(a.ref);
    if (v.id === "board") this.boardIt(a);
    else if (v.id === "moor") {
      const d = this.ground.plan.dock;
      this.land(d ? { x: d.root.x, y: flip(d.root.y) } : { x: a.x, y: a.y });
    }
  }
  private get packed(): number {
    let n = 0;
    for (const k in this.pack) n += this.pack[k];
    return n;
  }
  private boardIt(a: Acting): void {
    const d = this.ground.plan.dock;
    this.aboard = { household: Number(a.ref.split(":")[1]), x: a.x, y: a.y, ref: a.ref };
    this.place(a.x, a.y, d ? flip(d.heading) : 0);
    this.sensed.newGround();
  }
  private land(p: Point): void {
    if (this.aboard) this.sensed.newGround();
    this.aboard = null;
    const at = this.ground.standBy(p.x, p.y, 6) ?? p;
    this.place(at.x, at.y);
  }

  // ── a talk ─────────────────────────────────────────────────────────────────

  private speak(ref: string, kind: number): boolean {
    const v = ref.startsWith("villager:") ? this.village.villager(ref.slice(9)) : null;
    const o = v ? null : this.village.bodies.find((b) => b.ref === ref && b !== this) ?? null, who = v ?? o;
    if (!who || this.aboard || Math.hypot(who.x - this.x, who.y - this.y) > SPEAK_M) return false;
    if (v && (!v.out || v.atSea || v.held)) return false;
    if (o && (o.talk || o.acting || o.aboard)) return false;
    this.talk = { ref, kind, villager: v, other: o, awaited: false, theirsAt: v ? this.t + 0.8 + this.rand() * 1.8 : Infinity, turns: 0, walkedIn: true };
    if (v) v.held = this;
    // between two people, whoever begins has said something: it waits for the other
    if (o) (o.talk = { ref: this.ref, kind: KIND.person, villager: null, other: this, awaited: true, theirsAt: Infinity, turns: 0, walkedIn: true }), o.sensed.met(this.ref), o.say("talk", this.ref);
    this.touched = true;
    this.sensed.begun(ref, kind, VERBS[kind].verbs.findIndex((q) => q.id === "talk"));
    this.say("talk", ref);
    this.clearNear();
    return true;
  }
  /** It ends: `mine` when this one ended it. */
  private end(mine: boolean): void {
    const t = this.talk!;
    this.talk = null;
    this.sensed.talkOver(mine);
    this.say(mine ? (t.awaited ? "talk-left" : "talk-closed") : "talk-over", t.ref, undefined, t.turns);
    if (t.villager?.held === this) t.villager.held = null;
    if (t.other?.talk?.other === this) t.other.end(!mine);
  }
  /** The village's people are drawn up anew at midnight: whoever was spoken to is found again, or is gone. */
  lost(find: (v: Villager) => Villager | null): void {
    if (!this.talk?.villager) return;
    const v = find(this.talk.villager);
    if (v) (this.talk.villager = v), (v.held = this);
    else this.end(false);
  }

  // ── a tenth of a second ────────────────────────────────────────────────────

  /** `Village.tick` calls it, and `after` when the village has moved too. */
  tick(): void {
    this.n++;
    for (let k = 0; k < STEPS; k++) this.step(STEP_S);
  }
  after(): void {
    const a = this.acting, asks = this.asking;
    if (a) {
      if (a.door && !a.arrived && a.waited >= 3.3) {
        this.acting = null;
        this.say("blocked", a.ref, a.verb.id);
      } else if (a.verb.holdS > 0 && a.t >= a.verb.holdS - 1e-9) this.finish(false);
      else if (!asks) a.walkedIn = false;
      else if (!a.walkedIn) this.finish(a.verb.holdS > 0);
    }
    const t = this.talk;
    if (t) {
      const who = t.villager ?? t.other!;
      if (!asks) t.walkedIn = false;
      if ((asks && !t.walkedIn) || Math.hypot(who.x - this.x, who.y - this.y) > SPEAK_M + 2) this.end(true);
      else if (this.t >= t.theirsAt) {
        t.theirsAt = Infinity;
        // they have a day of their own: every turn makes it likelier they get back to it
        if (t.turns && this.rand() < 0.04 + 0.05 * t.turns) this.end(false);
        else t.awaited = true;
      }
    }
    const back = this.zoom * Math.cos(this.pitch);
    const eye = { x: this.x - Math.cos(this.camHeading) * back, y: this.y - Math.sin(this.camHeading) * back };
    this.moments?.tick(TICK_S, this.x, this.y, this.camHeading, eye, !!this.aboard);
    const open = !!this.moments?.promise();
    if (open && !this.promised) this.say("promise");
    else if (!open && this.promised) this.say(this.moments!.over === "kept" || this.moments!.over === "arrived" ? "kept" : "broken");
    this.promised = open;
    this.look4();
    this.notice(asks);
  }

  private step(dt: number): void {
    const { wish, acting: a, village: v } = this;
    if (this.yawRate || this.pitchRate) {
      this.camHeading = wrap(this.camHeading + this.yawRate * dt);
      this.pitch = Math.max(CAMERA.pitchMin, Math.min(CAMERA.pitchMax, this.pitch + this.pitchRate * dt));
      this.touched = true;
    }
    if (this.asking) this.touched = true;
    let move: MoveInput, pace = 1, heading: number | null = null;
    if (a) {
      move = still(a.verb.pose);
      heading = a.heading;
      if (!a.arrived) {
        a.waited += dt;
        if (a.door) {
          // onto the doorstep, slower as it comes, then turned to the door
          const dx = a.door.x - this.x, dy = a.door.y - this.y, d = Math.hypot(dx, dy), face = Math.atan2(a.y - this.y, a.x - this.x);
          if (d > 0.045 && a.waited < 3.3) {
            pace = Math.max(0.16, Math.min(1, d * 3.1));
            move = { dx, dy, run: false, jump: false, activity: null };
            heading = null;
          } else if (d <= 0.095) {
            heading = face;
            if (Math.abs(wrap(face - this.mover.heading)) < 0.06 && this.speed < 0.13) (a.arrived = true), (a.heading = face);
          }
        } else {
          const dx = a.x - this.x, dy = a.y - this.y, d = Math.hypot(dx, dy), want = a.seat ? 0.45 : a.standM!;
          const stuck = a.waited > 0.35 && this.speed < 0.08;
          if (d > want + 0.08 && a.waited < 1.5 && !stuck) (move = { dx: dx / d, dy: dy / d, run: false, jump: false, activity: null }), (heading = null);
          else {
            a.arrived = true;
            if (a.seat) this.place(a.seat.x, a.seat.y, a.seat.heading), (a.heading = a.seat.heading);
            else if (d > 1e-4) a.heading = Math.atan2(dy, dx);
            heading = a.heading;
          }
        }
      } else {
        a.t += dt;
        const k = GOES[a.verb.gesture];
        if (k && a.t < a.verb.holdS * k) move = { dx: Math.cos(this.mover.heading), dy: Math.sin(this.mover.heading), run: false, jump: false, activity: null };
      }
    } else if (this.talk) {
      const who = this.talk.villager ?? this.talk.other!;
      move = { dx: 0, dy: 0, run: false, jump: false, activity: null };
      heading = Math.atan2(who.y - this.y, who.x - this.x);
    } else move = { dx: wish.x, dy: wish.y, run: wish.run, jump: wish.jump, activity: null };
    if (!(Math.hypot(move.dx, move.dy) > (a ? 0 : 0.1))) move.dx = move.dy = 0;

    const m = this.mover, going = move.dx || move.dy || m.vx || m.vy;
    if (this.aboard) {
      if (going) this.mover = stepMover(m, { ...move, run: false, jump: false }, dt, (x, y) => this.ground.height(x * TILE_M, y * TILE_M) < -0.02, undefined, ROW);
      else if (m.state !== "idle") this.mover = { ...m, state: "idle" };
    } else if (!going && m.jumpT < 0 && !move.jump && !m.jumpHeld) {
      // nothing is asked and nothing moves: `stepMover` would give the same body back
      const state = move.activity ? "activity" : "idle";
      if (m.state !== state || m.activity !== move.activity) this.mover = { ...m, state, activity: move.activity };
    } else {
      const w = v.weather, grip = w === "snow" ? 0.68 : w === "storm" ? 0.74 : w === "rain" ? 0.87 : 1, load = this.loaded ? 0.74 : 1;
      this.mover = stepMover(m, move, dt, (x, y) => this.ground.walkable(x * TILE_M, y * TILE_M), (x, y) => v.blocked(x * TILE_M, y * TILE_M, this), {
        walk: LIMBS.walk * load * pace, run: LIMBS.run * load, accel: LIMBS.accel * grip * load, decel: LIMBS.decel * grip,
      });
    }
    this.x = this.mover.x * TILE_M;
    this.y = this.mover.y * TILE_M;
    if (heading !== null) {
      const d = wrap(heading - this.mover.heading);
      this.mover.heading = a?.seat && a.arrived ? heading : wrap(this.mover.heading + Math.max(-dt * TURN, Math.min(dt * TURN, d)));
    }
  }
  get loaded(): boolean {
    return this.held !== null || !!this.moments?.load;
  }

  /** What a reward may want to know of the last tenth of a second. */
  private notice(asks: boolean): void {
    const { village: v, goal } = this;
    if (goal && Math.hypot(goal.x - this.x, goal.y - this.y) <= goal.r) (this.goal = null), this.say("arrived");
    // wanting to go and getting nowhere: less than a third of a metre in a second
    if (asks && !this.acting && !this.talk && Math.hypot(this.wish.x, this.wish.y) > 0.1) {
      if (this.n - this.trail.n >= 10) {
        const d = Math.hypot(this.x - this.trail.x, this.y - this.trail.y);
        if (d < 0.33) this.say("stuck", v.somebody(this.x + this.wish.x * 0.3, this.y + this.wish.y * 0.3, this)?.ref, undefined, (this.stuckS += 1));
        else this.stuckS = 0;
        this.trail = { x: this.x, y: this.y, n: this.n };
      }
    } else (this.stuckS = 0), (this.trail = { x: this.x, y: this.y, n: this.n });
    // somebody had to step round: because it came at them, or because it stood there
    const once = (ref: string, kind: "into" | "in-the-way") => {
      if (this.n - (this.pushed.get(ref) ?? -1e9) > 40) this.say(kind, ref);
      this.pushed.set(ref, this.n);
    };
    const fast = this.speed;
    for (const p of v.villagers) {
      if (p.roundOf !== this) continue;
      const toward = fast > 0.5 && Math.cos(this.mover.heading - p.roundAt) > 0.5;
      if (toward) once(p.ref, "into");
      else if (fast < 0.2 && p.speed > 0.2) once(p.ref, "in-the-way");
    }
    for (const b of v.bodies) {
      if (b === this || Math.hypot(b.x - this.x, b.y - this.y) > 0.8) continue;
      if (fast > 0.5 && Math.cos(this.mover.heading - Math.atan2(b.y - this.y, b.x - this.x)) > 0.5) once(b.ref, "into");
      else if (fast < 0.2 && b.stuckS > 0) once(b.ref, "in-the-way");
    }
    if (this.moments && fast > 0.5)
      for (const s of this.moments.seen) {
        if (!(s.speed > 0.2 || !Number.isNaN(s.heading)) || s.sizeM > 0.8 || Math.hypot(s.x - this.x, s.y - this.y) > 0.4) continue;
        once(s.ref, "into");
      }
  }

  // ── the prompt (`interactLayer.nearest`, `Interact.tsx`) ───────────────────

  private clearNear(): void {
    this.near = null;
    this.nearAt.n = -99;
  }
  private look4(): void {
    const q = this.nearAt, { x, y } = this;
    if (this.acting || this.talk) return this.clearNear();
    if (this.aboard) {
      const b = this.aboard, d = Math.hypot(b.x - x, b.y - y);
      this.near = d < 6 ? this.shown({ ref: b.ref, id: "boat", kind: KIND.boat, x: b.x, y: b.y, sizeM: 2, distM: d, verbs: [], bits: 0 }) : null;
      return;
    }
    // looked for again when the body or the eye has moved, and else three times a second
    if (this.n - q.n < 3 && Math.abs(x - q.x) + Math.abs(y - q.y) < 0.005 && Math.abs(wrap(this.camHeading - q.cam)) < 0.005) return;
    (q.n = this.n), (q.x = x), (q.y = y), (q.cam = this.camHeading);
    const { village: v, ground: g } = this, was = this.near?.ref;
    const at = this.view, vx = Math.cos(at) * Math.cos(this.pitch), vy = Math.sin(at) * Math.cos(this.pitch);
    let top = Infinity, ref = "", kind = 0, bx = 0, by = 0, size = 0, dist = 0, prop = -1;
    const consider = (r: string, i: number, k: number, tx: number, ty: number, sizeM: number, focus: number, setOut: boolean) => {
      const dx = tx - x, dy = ty - y, far = Math.hypot(dx, dy), d = Math.max(0, far - sizeM);
      if (d > VERBS[k].reachM || !VERBS[k].verbs.length) return;
      if (i >= 0 && v.taken.size && v.taken.has(g.propRef(i))) return;
      const front = Math.max(-1, Math.min(1, (dx * vx + dy * vy) / Math.max(0.1, far)));
      const rank = setOut ? d - 1.5 : d - focus + 0.39 * (1 - front) - (was !== undefined && was === (i >= 0 ? g.propRef(i) : r) ? 0.17 : 0);
      if (rank < top) (top = rank), (ref = r), (kind = k), (bx = tx), (by = ty), (size = sizeM), (dist = d), (prop = i);
    };
    if (this.moments) for (const o of this.moments.seen) if (o.ax === o.ax && !this.answered.has(o.ref)) consider(o.ref, -1, o.kind, o.ax, o.ay, o.sizeM, 0, true);
    for (const t of v.things) if (Math.abs(t.x - x) < LOOK_M + t.sizeM && Math.hypot(t.x - x, t.y - y) < LOOK_M + t.sizeM) consider(t.ref, -1, t.kind, t.x, t.y, t.sizeM, 0, false);
    g.around(x, y, 3.5, (i) => consider("", i, g.props.kind[i], g.props.x[i], g.props.y[i], 0.4, 0, false));
    if (g.waterM(x, y) < 7)
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 2 * Math.PI, wx = x + Math.cos(a) * 2.5, wy = y - Math.sin(a) * 2.5;
        if (g.height(wx, wy) >= 0) continue;
        consider(SEA, -1, KIND.water, wx, wy, 0, 0, false);
        break;
      }
    let beast = null as (typeof v.beasts)[number] | null, far = 2.6;
    for (const b of v.beasts) {
      if (!b.out || !VERBS[b.kind].verbs.length || Math.abs(b.x - x) > far) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < far) (far = d), (beast = b);
    }
    if (beast) consider(beast.ref, -1, beast.kind, beast.x, beast.y, 0.3, 0.56, false);
    const who = this.someone();
    if (who && who.d < ARM_M) consider(who.ref, -1, who.kind, who.x, who.y, 0, 0.96, false);
    this.near = kind ? this.shown({ ref: prop >= 0 ? g.propRef(prop) : ref, id: VERBS[kind].id, kind, x: bx, y: by, sizeM: size, distM: dist, verbs: [], bits: 0 }) : null;
  }
  /** Whoever is nearest to speak to: a villager out on land, or another body. The T key's. */
  someone(): { ref: string; kind: number; x: number; y: number; d: number } | null {
    let best: { ref: string; kind: number; x: number; y: number; d: number } | null = null, d = SPEAK_M;
    for (const p of this.village.villagers) {
      if (!p.out || Math.abs(p.x - this.x) > d) continue;
      const q = Math.hypot(p.x - this.x, p.y - this.y);
      if (q < d) (d = q), (best = { ref: p.ref, kind: KIND.villager, x: p.x, y: p.y, d: q });
    }
    for (const b of this.village.bodies) {
      if (b === this || b.aboard || Math.abs(b.x - this.x) > d) continue;
      const q = Math.hypot(b.x - this.x, b.y - this.y);
      if (q < d) (d = q), (best = { ref: b.ref, kind: KIND.person, x: b.x, y: b.y, d: q });
    }
    return best;
  }
  /** What of it can be done now: what the hand, the pack and the day allow, the first four. */
  private shown(n: Near): Near {
    const { held } = this, room = this.packed < PACK_SIZE;
    VERBS[n.kind].verbs.forEach((v, i) => {
      if (n.verbs.length === 4) return;
      if (v.needs === "aboard" ? !this.aboard : this.aboard) return;
      if (v.needs === "carrying" && (held === null || (v.takes && !v.takes.includes(held)))) return;
      if (v.needs === "empty-handed" && !room) return;
      if (v.spends && (this.pack[v.spends.item] ?? 0) < v.spends.count) return;
      if (FATE_VERBS.has(v.id) && !this.fate(v.id, n.ref)) return;
      n.verbs.push({ id: v.id, verb: i, holdS: v.holdS });
      n.bits |= 1 << i;
    });
    return n;
  }
  /** A death met on its way (C66): asked of the day once in ten seconds, since it reads the whole village. */
  private fate(verb: string, ref: string): boolean {
    const key = `${verb}|${ref}`, f = this.fates.get(key);
    if (f && this.n - f.at < 100) return f.on;
    const on = fateTurn(verb, ref, this.ground.settlement, this.ground.plan, this.village.day, this.village.hour01) !== null;
    this.fates.set(key, { at: this.n, on });
    return on;
  }

  // ── the sense ──────────────────────────────────────────────────────────────

  /** One row of what this body sees and does now, as the page's layer fills it (`senseLayer.groundOf`). */
  sense(r: Float32Array): void {
    const { village: v, ground: g, sensed: s, acting: a, talk, near, x, y } = this, b = s.body, m = this.mover;
    b.t = this.t;
    b.x = x;
    b.y = y;
    b.heading = m.heading;
    b.speed = this.speed;
    b.run = m.state === "run";
    b.jump = m.jumpT >= 0;
    b.state = (STATES as readonly string[]).indexOf(m.state);
    b.act = a ? a.no : 0;
    b.actK = a && a.verb.holdS > 0 ? Math.min(1, a.t / a.verb.holdS) : 0;
    b.holding = this.loaded;
    b.seated = this.seated && a!.verb.holdS === 0;
    b.aboard = !!this.aboard;
    b.talking = !!talk;
    b.awaited = !!talk?.awaited;
    b.camHeading = this.view;
    b.pitch = this.pitch;
    b.zoom = this.zoom;
    const l = Math.hypot(this.wish.x, this.wish.y), k = l > 0.1 ? 1 / Math.max(1, l) : 0;
    b.inX = this.wish.x * k;
    b.inY = this.wish.y * k;
    b.touched = this.touched;
    b.hour = v.hour;
    b.weather = v.weatherNo;
    b.edgeM = g.edgeM(x, y);
    b.waterM = g.waterM(x, y, this.sea);
    b.watchers = v.watchers(x, y);
    b.source = this.source;
    this.touched = false;
    s.begin();
    // the prompt's thing has its verbs; whoever the T key would speak to has that one, unless the prompt is on somebody
    const asks = near !== null && (near.kind === KIND.villager || near.kind === KIND.person), who = a || talk || this.aboard || asks ? null : this.someone();
    let told = false;
    const bits = (ref: string) => (near !== null && near.ref === ref ? ((told = true), near.bits) : who !== null && who.ref === ref ? 1 << TALK[who.kind] : 0);
    const F = SEE.farM;
    for (const p of v.villagers) if (p.out && Math.abs(p.x - x) < F) s.see(p.ref, KIND.villager, p.x, p.y, p.heading, p.speed, SEE.personM, bits(p.ref));
    // of somebody else's body no more than where it is
    for (const p of v.bodies) if (p !== this && Math.abs(p.x - x) < F) s.see(p.ref, KIND.person, p.x, p.y, NaN, 0, SEE.personM, bits(p.ref));
    for (const p of v.beasts) if (p.out && Math.abs(p.x - x) < F) s.see(p.ref, p.kind, p.x, p.y, NaN, 0, p.kind === KIND.hen || p.kind === KIND.bird ? SEE.smallM : SEE.animalM, bits(p.ref));
    if (this.moments) for (const p of this.moments.shown) s.see(p.ref, p.kind, p.x, p.y, NaN, 0, wideM(p.sizeM), bits(p.ref));
    for (const p of v.things) if (Math.abs(p.x - x) < F && Math.abs(p.y - y) < F) s.see(p.ref, p.kind, p.x, p.y, NaN, 0, p.kind === KIND.house ? SEE.houseM : wideM(p.sizeM), bits(p.ref));
    if (this.sea.x === this.sea.x && b.waterM < 999) s.see(SEA, KIND.water, this.sea.x, this.sea.y, NaN, 0, SEE.waterM, bits(SEA));
    this.growing();
    const { at, n } = this.grown;
    for (let k = 0; k < n; k++) {
      const i = at[k], ref = g.propRef(i);
      if (!v.taken.size || !v.taken.has(ref)) s.see(ref, g.props.kind[i], g.props.x[i], g.props.y[i], NaN, 0, GROWN[g.props.kind[i]], bits(ref));
    }
    if (near && !told && near.kind !== KIND.water) s.see(near.ref, near.kind, near.x, near.y, NaN, 0, wideM(near.sizeM), near.bits);
    s.end(r);
  }
  /** The nearest of what grows and lies about, up to a number: whole metres at a time, as the page counts them. */
  private growing(): void {
    const q = this.grown, { x, y, ground: g } = this, { x: px, y: py } = g.props;
    if (x === q.x && y === q.y) return;
    (q.x = x), (q.y = y);
    // whatever can come within reach before the body has gone a metre from here
    if (!(Math.hypot(x - q.fromX, y - q.fromY) < 1)) {
      (q.fromX = x), (q.fromY = y), (q.m = 0);
      g.around(x, y, SEE.propM + 1, (i, d) => {
        if (d >= SEE.propM + 1) return;
        if (q.m === q.near.length) {
          const more = new Int32Array(q.m * 2);
          more.set(q.near), (q.near = more);
        }
        q.near[q.m++] = i;
      });
      if (farM.length < q.m) farM = new Float32Array(q.near.length);
    }
    rings.fill(0);
    for (let k = 0; k < q.m; k++) {
      const i = q.near[k], dx = px[i] - x, dy = py[i] - y, d = Math.sqrt(dx * dx + dy * dy);
      farM[k] = d;
      if (d < SEE.propM) rings[Math.floor(d)]++;
    }
    let out = 0, room: number = SEE.propMost;
    while (out < SEE.propM && room >= rings[out]) room -= rings[out++];
    q.n = 0;
    for (let k = 0; k < q.m; k++) if (farM[k] < out) q.at[q.n++] = q.near[k];
  }
  /** The way there round the houses, the trees and the sea, as corners to walk to (`Ground.way`). */
  way(to: Point): Point[] {
    return this.ground.way({ x: this.x, y: this.y }, to);
  }
}
