/**
 * The sense layer (C117): ten times a second, what this body sees, does and has in reach, as one tick.
 *
 * THE ORDINARY MOMENT IS THE DATA. Everything measured here until now was a choice somebody was asked to make.
 * This layer asks nothing. It writes a tick every tenth of a second for as long as somebody plays, and standing
 * still is a tick like any other: nothing is skipped for being like the one before it. What the ticks mean is
 * learned elsewhere (`lib/brain`, `@echo/brain`); here they are only written, once, and honestly.
 *
 * LAST, AND IN `beforeRender`. The eye is half of what is learned, and the camera is only final after every
 * `update` has run (`PlanetWorld`). So this layer is last in the list and does its reading in the hook that comes
 * after the camera. That hook may not allocate, so it does not: the tick is one row of numbers kept for the life of
 * the page, the things are walked with functions made once, and what is sent goes in a buffer lent by a pool.
 *
 * AN EXACT SCHEDULE. A tick is due at t0 + k * 100 ms, whatever the frames do. A frame comes when it comes, so the
 * body and the eye are read between the last frame and this one at the very instant a tick was due: read at the frame
 * instead, a steady walk would come out as steps that are long and short by a sixth. A slow frame makes up the ticks
 * it missed, up to a second of them; longer than that nobody saw anything, and it is a gap. A tab nobody looks at
 * draws no frames: it ends with one tick marked away, and what follows is a gap too.
 *
 * CONSENT GATES THE TICK, NOT THE SENDING, the way `walkLayer.ts` does it. While the chain is not armed nothing is
 * read and nothing is written, not even into memory; and a no forgets everything at once, the record on the device
 * with it (`SenseSink.forget`). Both the chain's own word and every frame are asked, so a no given while the
 * world is not drawing (a portrait, a crossing) is not held until it draws again.
 *
 * ONE FLIP. The mover's frame is tiles, x east and y SOUTH; the village's people and things are in metres with y
 * NORTH. The sense wants the mover's frame in metres. So the player's numbers are only scaled, and whatever is the
 * village's is turned over here, once, as it is handed to the senser, and nowhere further in.
 *
 * NO NAMES LEAVE THIS FILE. A thing is told apart from the next by a number that means something only within one
 * session (`Senser`). Someone else in a village room is a distance and an angle: not which way they look, not who
 * they are (section 14 of the owner's instruction).
 *
 * ONE PAGE, ONE SENSE. A raft crossing builds the next parcel's world beside this one (C57). What has been sensed is
 * the person's and not the parcel's, so it lives in `Sense`, which the page makes once, and each world's layer only
 * lends it ground to read. The frame of the new parcel is another one: the step across the line is added as an
 * offset, so nobody seems to have jumped two kilometres.
 */
import { SOURCE, STATES, TICK, WEATHERS, Senser, actNo, groupOf, kindNo, pack, G, type At } from "@echo/brain";
import { SITUATIONS, navGraph, route, scatterRef, verbsOf, villageThings, worldDayIndex, type WorldClock, type WorldEffect } from "@echo/planet";

import type { Written } from "@echo/shared";

import type { Doings } from "../../lib/brain/doings";
import type { AnimalsLayer } from "./animalsLayer";
import type { DirectorLayer } from "./directorLayer";
import type { HomeLayer } from "./homeLayer";
import type { InteriorLayer } from "./interiorLayer";
import type { MeasureChain } from "./measure";
import type { MomentsLayer } from "./momentsLayer";
import type { OthersLayer } from "./othersLayer";
import type { LayerContext, WorldLayer } from "./PlanetWorld";
import type { PlayerLayer } from "./playerLayer";
import type { SkyLayer } from "./skyLayer";
import type { VillagersLayer } from "./villagersLayer";
import type { WeatherLayer } from "./weatherLayer";

/** Half a body's width, as the player layer has it: what stops it when it walks. */
const BODY_M = 0.35;
/** Milliseconds between two ticks. */
export const TICK_MS = 100;
/** A frame later than this after the last one makes nothing up: nobody saw anything in between. */
const MOST_MADE_UP = 10;
/** Where the water and the border are looked for, and how far. */
const RAYS = 32;
const RAY_STEP = 7;
const RAYS_A_TICK = 2;
const REACH_M = 128;
/** Scatter: the squares it is kept in, how far it is looked at, and how many of the nearest are handed over. */
const SQUARE_M = 16;
const SCATTER_M = 48;
const SCATTER_MOST = 80;
/** Somebody was passed: they came this near, and are this far again without a word. */
const PASS_IN_M = 3;
const PASS_OUT_M = 4.5;
/** How wide a thing that grows stands, for whether it is in the middle of the screen. */
const WIDE: Record<number, number> = { [G.tree]: 1.4, [G.plant]: 0.8, [G.rock]: 1 };

/** Something that happened, with its exact time in the session, and a number instead of a name. */
export interface SenseEvent {
  t: number;
  what: "begun" | "done" | "left" | "talk" | "over" | "line" | "answer" | "wrote" | "sat" | "rose" | "in" | "out" | "aboard" | "ashore" | "passed" | "echo" | "mine" | "hidden" | "back" | "chose";
  slot: number;
  kind: number;
  verb: number;
  n: number;
  echo: boolean;
  /** For `wrote` (C129): how a line was written, never a letter of it. */
  pen?: Written;
  /** For `chose` (C134): the moment a game asked about (`@echo/brain` game.ts); `n` is how long there was to begin something. */
  moment?: string;
}

export interface SenseSession {
  id: number;
  /** When it began, by the clock on the wall. */
  at: number;
  cell: string;
}

/** Where the ticks go: the worker's client on a page (`lib/brain/client.ts`), an array in a test. */
export interface SenseSink {
  /** What they have said about being learned from. A new yes opens what an erasure closed. */
  said(consent: "unset" | "accepted" | "declined"): void;
  /** Erased on this page and nobody has said yes again, or asked to stop: nothing is to be sensed. */
  readonly closed: boolean;
  open(session: SenseSession): void;
  /** 400 bytes to write the next tick into, or null when there is nowhere to put it. */
  room(): DataView | null;
  /** What `room` lent last is written: take it. */
  tick(t: number): void;
  event(e: SenseEvent): void;
  /** Nobody is looking any more: keep what there is, now. */
  rest(): void;
  /** A no: everything kept on this device goes. */
  forget(): unknown;
  /** Tell whoever asks of any change in the above, so that an erasure is not held until the world draws again. */
  subscribe?(fn: () => void): () => void;
}

export interface SenseOptions {
  chain: Pick<MeasureChain, "armed" | "consent" | "subscribe">;
  sink: SenseSink;
  doings: Doings;
  /**
   * Is something open over the world, for them to read? Standing there meanwhile is not how they play, and it would be
   * learned as that: the ticks are written, as of somebody who is away, until they move or it is closed.
   */
  reads?: () => boolean;
  now?: () => number;
}

interface Pose {
  at: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  cam: number;
  pitch: number;
  boom: number;
}
const pose = (): Pose => ({ at: -1, x: 0, y: 0, heading: 0, speed: 0, cam: 0, pitch: 0, boom: 4 });

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** What a world's layer lends: its ground and the things on it. */
export interface Ground {
  readonly cell: string;
  /** Every frame: where the person's body is, which way the eye looks, and what it is doing. */
  read(to: Sense, now: number): void;
  /** Every frame in which a tick of theirs is due: what changes slowly about the body. */
  about(to: Sense): void;
  /** The hour and the weather, who could see this body, and the water and the border near it. */
  air(to: Eyes, now: number): void;
  /** For each tick: everything near enough to matter. */
  things(to: Eyes): void;
  /** Can a body stand here, with `r` metres about it (its own width when not said)? */
  open(x: number, y: number, r?: number): boolean;
  road(ax: number, ay: number, bx: number, by: number): At[];
}

/** Somebody who looks about in a world: the person (`Sense`), or the figure beside them (`lib/brain/beside.ts`). */
export abstract class Eyes {
  readonly senser = new Senser();
  /** Added to a world's own metres, so that two parcels are one walk. */
  ox = 0;
  oy = 0;
  /** Where the body is now. */
  now = pose();
  waterX = 0;
  waterY = 0;
  waterM = 999;
  edgeX = 0;
  edgeY = 0;
  edgeM = 999;
  ray = 0;

  /** One thing of the world, in that world's own metres, y south already. */
  abstract see(ref: string, kind: number, x: number, y: number, heading: number, speed: number, sizeM: number): void;

  /** How far the water and the border are from where the body is put for this tick. */
  protected shores(): void {
    const b = this.senser.body;
    b.waterM = this.waterM >= REACH_M ? 999 : Math.hypot(this.waterX + this.ox - b.x, this.waterY + this.oy - b.y);
    b.edgeM = this.edgeM >= REACH_M ? 999 : Math.hypot(this.edgeX + this.ox - b.x, this.edgeY + this.oy - b.y);
  }
}

/** The page's one sense. Worlds come and go under it (C57). */
export class Sense extends Eyes {
  /** The last tick, as a row (`T`, `O` of `@echo/brain`). */
  readonly row = new Float32Array(TICK);
  /** Ticks written since the page opened; a page that never had a yes has written none. */
  ticks = 0;
  session: SenseSession | null = null;
  /** Called after a tick has been sent, for the echo that plays (`lib/brain/play.ts`). */
  onTick: ((row: Float32Array, t: number) => void) | null = null;
  before = pose();
  touched = false;
  /** What the body was last frame, to tell a change from a state. */
  sat = false;
  inside = false;
  afloat = false;

  private ground: Ground | null = null;
  private t0 = 0;
  private next = 0;
  private armed: boolean;
  /** The nearest person of the tick being written, and the one who came near and has not gone yet. */
  private nearRef = "";
  private nearKind = 0;
  private nearM = 99;
  private passRef = "";
  private passKind = 0;
  private passM = 99;
  private passLeast = 99;
  /** Something was said or done while they were near, so going on is not passing them by. */
  private passMet = false;
  private ended = false;
  private said: "unset" | "accepted" | "declined" | null = null;

  constructor(readonly options: SenseOptions) {
    super();
    this.armed = false;
    this.senser.open = (x, y) => this.open(x, y);
  }

  /** Begin to attend to the page and to what the person says about it, until the function given back is called. */
  attend(): () => void {
    const { chain, sink } = this.options;
    // a no with nothing drawing, or an erasure: it is heard there and then
    const off = [chain.subscribe(() => this.consent()), sink.subscribe?.(() => this.consent())];
    this.consent();
    // somebody who said no, here or on another page, has nothing on this device either
    if (chain.consent() === "declined" && !this.armed) sink.forget();
    const dom = typeof window !== "undefined" && typeof document !== "undefined";
    if (dom) {
      for (const e of TOUCHES) window.addEventListener(e, this.onTouch, { passive: true, capture: true });
      document.addEventListener("visibilitychange", this.onHidden);
      window.addEventListener("pagehide", this.onHidden);
    }
    return () => {
      for (const f of off) f?.();
      this.rest();
      this.options.doings.listening = false;
      this.options.doings.clear();
      if (!dom) return;
      for (const e of TOUCHES) window.removeEventListener(e, this.onTouch, { capture: true });
      document.removeEventListener("visibilitychange", this.onHidden);
      window.removeEventListener("pagehide", this.onHidden);
    };
  }

  private onTouch = (): void => {
    this.touched = true;
  };

  /** The tab went out of sight, or the page away. */
  private onHidden = (e: Event): void => {
    if (e.type !== "visibilitychange" || document.hidden) this.rest();
  };

  /** Nobody is looking: one last tick that says so, and whatever is held is kept. */
  private rest(): void {
    if (!this.session || this.ended || !this.consent()) return;
    this.ended = true;
    this.note("hidden");
    this.write(this.next, SOURCE.away);
    this.next++;
    this.options.sink.rest();
  }

  /** Is it allowed, now? A no that has just been given forgets everything; a yes begins from nothing. */
  consent(): boolean {
    const { chain, sink, doings } = this.options;
    const said = chain.consent();
    if (said !== this.said) sink.said((this.said = said));
    const armed = chain.armed() && !sink.closed;
    if (armed !== this.armed) {
      this.armed = doings.listening = armed;
      // a sink that closed itself (erased, or asked to stop) has seen to the device already
      this.forget(!armed && !sink.closed);
    }
    return armed;
  }

  /** Everything sensed, gone; and what is on the device too, when `device` says so. */
  forget(device = true): void {
    this.senser.forget();
    this.session = null;
    this.passRef = "";
    this.row.fill(0);
    this.before.at = this.now.at = -1;
    this.waterM = this.edgeM = 999;
    this.ox = this.oy = 0;
    this.sat = this.inside = this.afloat = this.ended = false;
    this.options.doings.clear();
    if (device) this.options.sink.forget();
  }

  /** Can a body stand here, with this much room about it? In the walk's own metres, as everything here is. */
  open(x: number, y: number, r?: number): boolean {
    return this.ground?.open(x - this.ox, y - this.oy, r) ?? true;
  }
  /** The villagers' own way round their houses: the corners between a and b, none where there is no village. */
  road(ax: number, ay: number, bx: number, by: number): At[] {
    const { ox, oy } = this;
    return (this.ground?.road(ax - ox, ay - oy, bx - ox, by - oy) ?? []).map((p) => ({ x: p.x + ox, y: p.y + oy }));
  }

  /** The body goes to the echo, or comes back: told in the record, and how long it has stood is counted anew. */
  handed(to: "echo" | "mine"): void {
    this.senser.handed();
    this.note(to);
  }

  /** Put a thing that happened into the record, with the time it is now. */
  note(what: SenseEvent["what"], n = 0): void {
    if (!this.session) return;
    this.options.sink.event({ t: this.clock(this.time()), what, slot: 0, kind: 0, verb: -1, n, echo: false });
  }

  private time(): number {
    return (this.options.now ?? nowMs)();
  }
  private clock(at: number): number {
    return Math.max(0, at - this.t0) / 1000;
  }

  /** Another world is in front of the person now, or the first one is: its ground from here on. */
  stand(ground: Ground): void {
    if (this.ground === ground) return;
    const had = this.ground !== null;
    this.ground = ground;
    this.senser.newGround();
    this.waterM = this.edgeM = 999;
    if (!had || !this.session) return;
    // the same step in two parcels' metres: what the body was, less where it says it is now
    const { x, y } = this.now;
    ground.read(this, this.now.at);
    this.ox += x - this.now.x;
    this.oy += y - this.now.y;
    this.now.x = x;
    this.now.y = y;
  }

  /** One drawn frame: whatever ticks came due since the last one. `at` is when it began, which is when the body was there. */
  frame(ground: Ground, at?: number): void {
    if (!this.consent()) return;
    const now = this.options.now || !at ? this.time() : at;
    this.stand(ground);
    const swap = this.before;
    this.before = this.now;
    this.now = swap;
    ground.read(this, now);
    if (!this.session) {
      this.t0 = now;
      this.next = 0;
      this.session = { id: Date.now(), at: Date.now(), cell: ground.cell };
      this.before.at = -1;
      this.options.sink.open(this.session);
      this.touched = true;
    }
    if (this.ended) {
      this.ended = false;
      this.note("back");
    }
    this.changes();
    const due = Math.floor((now - this.t0) / TICK_MS);
    if (due < this.next) return;
    if (due - this.next >= MOST_MADE_UP) {
      // longer than a second: a gap, and the body is where it is
      this.next = due;
      this.before.at = -1;
    }
    ground.about(this);
    ground.air(this, now);
    const b = this.senser.body, reads = b.source === SOURCE.person && b.inX === 0 && b.inY === 0 && !!this.options.reads?.();
    for (; this.next <= due; this.next++) this.write(this.next, reads ? SOURCE.away : -1);
  }

  /** What changed about the body since the last frame: a fact with a time, beside the ticks. */
  private changes(): void {
    const b = this.senser.body;
    if (b.seated !== this.sat) (this.sat = b.seated), this.note(b.seated ? "sat" : "rose");
    if (b.indoors !== this.inside) {
      this.inside = b.indoors;
      this.note(b.indoors ? "in" : "out");
      // doors open and walls stand elsewhere: ask the ground again
      this.senser.newGround();
    }
    if (b.aboard !== this.afloat) {
      this.afloat = b.aboard;
      this.note(b.aboard ? "aboard" : "ashore");
      this.senser.newGround();
    }
  }

  /** Tick number `k`, read between the two frames it fell between. `source` -1: whoever has the body. */
  private write(k: number, source: number): void {
    const ground = this.ground;
    const view = this.options.sink.room();
    if (!ground || !view) return;
    const { senser, before: p, now: q } = this;
    const b = senser.body;
    const at = this.t0 + k * TICK_MS;
    // between the two frames; and not between two places, where the body was put somewhere else
    const f = p.at < 0 || q.at <= p.at || Math.hypot(q.x - p.x, q.y - p.y) > 3 ? 1 : Math.max(0, Math.min(1, (at - p.at) / (q.at - p.at)));
    const g = 1 - f;
    b.t = (k * TICK_MS) / 1000;
    b.x = f === 1 ? q.x : p.x * g + q.x * f;
    b.y = f === 1 ? q.y : p.y * g + q.y * f;
    b.heading = f === 1 ? q.heading : wrap(p.heading + wrap(q.heading - p.heading) * f);
    b.speed = q.speed;
    b.camHeading = f === 1 ? q.cam : wrap(p.cam + wrap(q.cam - p.cam) * f);
    b.pitch = f === 1 ? q.pitch : p.pitch * g + q.pitch * f;
    b.zoom = q.boom;
    b.touched = this.touched;
    this.touched = false;
    this.shores();
    const player = b.source;
    if (source >= 0) b.source = source;

    senser.begin();
    this.nearM = this.passM = 99;
    this.hasOffered = false;
    ground.things(this);
    // the prompt may be on something the ground does not know of, and it is in front of them all the same
    const o = this.options.doings.offered;
    if (o && !this.hasOffered && o.kind > 0 && o.kind !== WATER) this.see(o.ref, o.kind, o.x, -o.y, NaN, 0, Math.max(0.6, o.sizeM * 2));
    this.told();
    senser.end(this.row);
    b.source = player;
    b.jump = false;

    pack(this.row, view);
    this.options.sink.tick(b.t);
    this.ticks++;
    this.passing();
    this.onTick?.(this.row, b.t);
  }

  /** What the panels told since the last tick: begun, finished, a talk, an answer. */
  private told(): void {
    const { doings, sink } = this.options;
    const { senser } = this;
    const b = senser.body;
    b.talking = doings.talking;
    b.awaited = doings.awaited;
    const list = doings.happened;
    for (let i = 0; i < list.length; i++) {
      const h = list[i]!;
      const ref = h.kind === WATER ? "water" : h.ref;
      if ((h.what === "begun" || h.what === "talk") && h.kind > 0 && h.verb >= 0) senser.begun(ref, h.kind, h.verb);
      else if (h.what === "over") senser.talkOver(h.n > 0);
      // a line answered and another come within one tick would look like one long wait
      else if (h.what === "answer") b.awaited = false;
      sink.event({ t: this.clock(h.at), what: h.what, slot: h.kind > 0 ? senser.slot(ref) : 0, kind: h.kind, verb: h.verb, n: h.n, echo: h.byEcho, ...(h.pen ? { pen: h.pen } : {}) });
    }
    if (list.length) doings.clear();
    const d = doings.doing;
    b.act = d ? actNo(d.kind, d.verb) : 0;
  }

  /** Someone came near and is gone again, and nothing was said or done while they were: they were passed. */
  private passing(): void {
    const b = this.senser.body;
    if (!this.passRef) {
      if (this.nearM >= PASS_IN_M) return;
      this.passRef = this.nearRef;
      this.passKind = this.nearKind;
      this.passLeast = this.nearM;
      this.passMet = false;
    } else if (this.passM >= 99) this.passRef = "";
    else if (this.passM < PASS_OUT_M) this.passLeast = Math.min(this.passLeast, this.passM);
    else {
      if (!this.passMet) this.options.sink.event({ t: b.t, what: "passed", slot: this.senser.slot(this.passRef), kind: this.passKind, verb: -1, n: this.passLeast, echo: b.source === SOURCE.echo });
      this.passRef = "";
    }
    if (b.talking || b.act) this.passMet = true;
  }

  see(ref: string, kind: number, x: number, y: number, heading: number, speed: number, sizeM: number): void {
    const { offered, talkable } = this.options.doings;
    const wx = x + this.ox;
    const wy = y + this.oy;
    const bits = offered !== null && (offered.ref === ref || (kind === WATER && offered.kind === WATER)) ? offered.verbs : talkable !== null && talkable.ref === ref ? talkable.verbs : 0;
    if (bits && offered?.ref === ref) this.hasOffered = true;
    this.senser.see(ref, kind, wx, wy, heading, speed, sizeM, bits);
    if (kind === VILLAGER || kind === PERSON) {
      const d = Math.hypot(wx - this.senser.body.x, wy - this.senser.body.y);
      if (ref === this.passRef) this.passM = d;
      if (d < this.nearM) (this.nearM = d), (this.nearRef = ref), (this.nearKind = kind);
    }
  }
  /** Whether the thing in the prompt was among what the layer found by itself. */
  private hasOffered = false;
}

const nowMs = (): number => performance.now();
const TOUCHES = ["keydown", "pointerdown", "pointermove", "wheel", "touchmove"] as const;
const WATER = kindNo("water");
const VILLAGER = kindNo("villager");
const PERSON = kindNo("person");

interface Gate extends WorldLayer {
  blockedTile(x: number, y: number, radiusM: number): boolean;
}
interface Scatter extends Gate {
  placement(): { placed: readonly { classId: string; x: number; y: number }[] } | null;
}
interface Marks extends WorldLayer {
  marks(): ReadonlyMap<string, WorldEffect>;
}

export interface SenseLayer extends WorldLayer {
  readonly sense: Sense;
  /** This world, for another pair of eyes in it (C119); null before it is built. */
  ground(): Ground | null;
  beforeRender(ctx: LayerContext): void;
}

export function senseLayer({ sense, clock }: { sense: Sense; clock: WorldClock }): SenseLayer {
  let ground: Ground | null = null;

  return {
    name: "sense",
    sense,
    ground: () => ground,
    async build(ctx, signal) {
      if (signal.aborted) return;
      ground = groundOf(ctx, clock);
    },
    beforeRender(ctx) {
      if (ground) sense.frame(ground, ctx.frameAt);
    },
    dispose() {
      ground = null;
    },
  };
}

/** One world's ground and things, put once into arrays a frame can walk. */
function groundOf(ctx: LayerContext, clock: WorldClock): Ground {
  const { frame } = ctx;
  const m = frame.tileM;
  const player = ctx.layer<WorldLayer & PlayerLayer>("player");
  const villagers = ctx.layer<VillagersLayer>("villagers");
  const others = ctx.layer<OthersLayer>("others");
  const animals = ctx.layer<AnimalsLayer>("animals");
  const moments = ctx.layer<MomentsLayer>("moments");
  const director = ctx.layer<DirectorLayer>("director");
  const home = ctx.layer<HomeLayer>("home");
  const interior = ctx.layer<InteriorLayer>("interior");
  const weather = ctx.layer<WeatherLayer>("weather");
  const sky = ctx.layer<SkyLayer>("sky");
  const marks = ctx.layer<Marks>("interact");
  const scatter = ctx.layer<Scatter>("scatter");
  const gates = [scatter, ctx.layer<Gate>("settlement"), ctx.layer<Gate>("market"), home as unknown as Gate].filter((g): g is Gate => typeof g?.blockedTile === "function");

  // ── what grows and lies about: places in arrays, sorted by square ─────────────────────────
  const placed = (scatter?.placement?.()?.placed ?? []).filter((p) => kindNo(p.classId) > 0 && verbsOf(p.classId).length > 0);
  const squareOf = (x: number, y: number) => (Math.floor(x / SQUARE_M) + 4096) * 8192 + (Math.floor(y / SQUARE_M) + 4096);
  const order = placed.map((_, i) => i).sort((a, b) => squareOf(placed[a]!.x, placed[a]!.y) - squareOf(placed[b]!.x, placed[b]!.y));
  const sx = new Float32Array(order.length);
  const sy = new Float32Array(order.length);
  const sk = new Uint8Array(order.length);
  const sw = new Float32Array(order.length);
  const sref: (string | null)[] = new Array(order.length).fill(null);
  /** A square's first thing, and the one after its last. */
  const squares = new Map<number, { from: number; to: number }>();
  order.forEach((at, i) => {
    const p = placed[at]!;
    sx[i] = p.x;
    sy[i] = p.y;
    sk[i] = kindNo(p.classId);
    sw[i] = WIDE[groupOf(sk[i]!)] ?? 1;
    const q = squareOf(p.x, p.y);
    const s = squares.get(q);
    if (s) s.to = i + 1;
    else squares.set(q, { from: i, to: i + 1 });
  });
  const kept = new Int32Array(order.length);
  const keptM = new Float32Array(order.length);
  const rings = new Uint16Array(SCATTER_M);

  // ── the village's own things, asked for once a day or when the village changes ────────────
  const vref: string[] = [];
  let vn = 0;
  let vx = new Float32Array(0);
  let vy = new Float32Array(0);
  let vs = new Float32Array(0);
  let vk = new Uint8Array(0);
  let vday = -1;
  let vfor: unknown = null;
  let vat = -1e9;
  const village = (now: number) => {
    if (now - vat < 5000) return;
    vat = now;
    const v = ctx.region.village;
    const day = worldDayIndex(clock, Date.now());
    if (!v || (vday === day && vfor === v)) return;
    vday = day;
    vfor = v;
    const list = villageThings(v.settlement, v.plan, day);
    vn = list.length;
    vref.length = 0;
    vx = new Float32Array(vn);
    vy = new Float32Array(vn);
    vs = new Float32Array(vn);
    vk = new Uint8Array(vn);
    list.forEach((t, i) => {
      vref.push(t.ref);
      vx[i] = t.x;
      vy[i] = t.y;
      // a house is known by its door, and is as wide as a house
      vs[i] = t.kind === "house" ? 5 : Math.max(0.6, t.sizeM * 2);
      vk[i] = kindNo(t.kind);
    });
  };

  // ── references made once for each body, so a tick makes none ──────────────────────────────
  const refs = new Map<string, string>();
  const refFor = (set: string, id: string) => {
    const key = refs.get(id);
    if (key !== undefined && key.startsWith(set)) return key;
    const made = set + id;
    refs.set(id, made);
    return made;
  };

  let to: Eyes;
  const seeVillager = (id: string, x: number, y: number, heading: number, speed: number) => to.see(refFor("villager:", id), VILLAGER, x, -y, -heading, speed, 0.6);
  const seePerson = (id: string, x: number, y: number) => to.see(refFor("person:", id), PERSON, x, -y, NaN, 0, 0.6);
  const seeAnimal = (id: string, kind: string, x: number, y: number) => to.see(refFor("animal:", id), kindNo(kind), x, -y, NaN, 0, kind === "bird" || kind === "hen" ? 0.4 : 0.8);
  const seeMoment = (set: "moment" | "egg", id: string, kind: string, x: number, y: number, sizeM: number) => to.see(refFor(set === "egg" ? "egg:" : "moment:", id), kindNo(kind), x, -y, NaN, 0, Math.max(0.6, sizeM * 2));

  const things = (inner: Eyes) => {
    to = inner;
    const b = inner.senser.body;
    const mx = b.x - inner.ox;
    const my = -(b.y - inner.oy);
    villagers?.each(seeVillager);
    others?.each(seePerson);
    animals?.each(seeAnimal);
    moments?.each(seeMoment);
    const staged = director?.staging();
    if (staged) inner.see(refFor("staged:", staged.id), kindNo(SITUATIONS[staged.situation].kind), staged.x, -staged.y, NaN, 0, 1);
    if (home && (home.home() || home.site())) for (const t of home.things(mx, my)) inner.see(t.ref, kindNo(t.kind), t.x, -t.y, NaN, 0, t.kind === "home" ? 5 : 1);
    for (let i = 0; i < vn; i++) if (Math.abs(vx[i]! - mx) < 64 && Math.abs(vy[i]! - my) < 64) inner.see(vref[i]!, vk[i]!, vx[i]!, -vy[i]!, NaN, 0, vs[i]!);
    if (inner.waterM < REACH_M) inner.see("water", WATER, inner.waterX, inner.waterY, NaN, 0, 2);
    growing(inner, mx, my);
  };

  /** The nearest of what grows and lies about, up to a number: near a wood there are hundreds, and the far ones say little. */
  const growing = (inner: Eyes, mx: number, my: number) => {
    rings.fill(0);
    let n = 0;
    const i0 = Math.floor((mx - SCATTER_M) / SQUARE_M), i1 = Math.floor((mx + SCATTER_M) / SQUARE_M);
    const j0 = Math.floor((my - SCATTER_M) / SQUARE_M), j1 = Math.floor((my + SCATTER_M) / SQUARE_M);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const square = squares.get((i + 4096) * 8192 + (j + 4096));
        if (!square) continue;
        for (let at = square.from; at < square.to; at++) {
          const dx = sx[at]! - mx;
          const dy = sy[at]! - my;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d >= SCATTER_M) continue;
          kept[n] = at;
          keptM[n++] = d;
          rings[Math.floor(d)]!++;
        }
      }
    }
    let out = 0;
    let room = SCATTER_MOST;
    while (out < SCATTER_M && room - rings[out]! >= 0) room -= rings[out++]!;
    const taken = marks?.marks();
    for (let k = 0; k < n; k++) {
      if (keptM[k]! >= out) continue;
      const at = kept[k]!;
      const ref = (sref[at] ??= refAt(order[at]!));
      if (taken?.get(ref)?.kind === "taken" || home?.clears(sx[at]!, sy[at]!)) continue;
      inner.see(ref, sk[at]!, sx[at]!, -sy[at]!, NaN, 0, sw[at]!);
    }
  };
  // written from the place itself and not from the array's shorter numbers, so that it is the prompt's own
  const refAt = (i: number) => scatterRef(placed[i]!.classId, placed[i]!.x, placed[i]!.y);

  /** The nearest water and the border of what is built, a few directions a tick: both stand still, so what is found stays found. */
  const scan = (inner: Eyes) => {
    const p = inner.now;
    const x = p.x - inner.ox;
    const y = p.y - inner.oy;
    inner.waterM = inner.waterM >= REACH_M ? REACH_M : Math.hypot(inner.waterX - x, inner.waterY - y);
    inner.edgeM = inner.edgeM >= REACH_M ? REACH_M : Math.hypot(inner.edgeX - x, inner.edgeY - y);
    for (let n = 0; n < RAYS_A_TICK; n++) {
      const a = (inner.ray * 2 * Math.PI) / RAYS;
      inner.ray = (inner.ray + RAY_STEP) % RAYS;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const far = Math.max(inner.waterM, inner.edgeM);
      for (let d = 0.5; d < far; d += Math.max(0.75, d * 0.07)) {
        const wx = x + c * d;
        const wy = y + s * d;
        if (d < inner.waterM && frame.heightAtTile(wx / m, wy / m) < 0) (inner.waterM = d), (inner.waterX = wx), (inner.waterY = wy);
        if (d < inner.edgeM && !ctx.region.bound.contains(wx, -wy)) (inner.edgeM = d), (inner.edgeX = wx), (inner.edgeY = wy);
        if (d >= inner.waterM || d >= inner.edgeM) break;
      }
    }
  };

  const read = (inner: Sense, now: number) => {
    const b = inner.senser.body;
    const p = inner.now;
    p.at = now;
    if (!player) return;
    const s = player.mover();
    const v = player.view();
    const asked = player.asked();
    p.x = s.x * m + inner.ox;
    p.y = s.y * m + inner.oy;
    p.heading = s.heading;
    p.speed = Math.hypot(s.vx, s.vy) * m;
    p.cam = v.heading;
    p.pitch = v.pitch;
    p.boom = v.boomM;
    b.seated = player.sitting();
    b.aboard = player.aboard();
    b.indoors = (interior?.inside() ?? null) !== null || (home?.inside() ?? false);
    b.inX = asked.dx;
    b.inY = asked.dy;
    b.run = s.state === "run";
    // a jump that began between two ticks is in the next one
    if (s.jumpT >= 0) b.jump = true;
    // a key held down, or a thumb at rest on the stick, sends nothing new and is somebody being there
    if (asked.dx !== 0 || asked.dy !== 0 || asked.jump) inner.touched = true;
    b.source = player.driven() ? SOURCE.echo : SOURCE.person;
  };

  const about = (inner: Sense) => {
    if (!player) return;
    const b = inner.senser.body;
    b.state = Math.max(0, STATES.indexOf(player.mover().state));
    const d = inner.options.doings.doing;
    b.actK = d && d.holdS > 0 ? Math.min(1, (player.actSeconds() ?? 0) / d.holdS) : 0;
    b.holding = player.holding();
  };
  const air = (inner: Eyes, now: number) => {
    const b = inner.senser.body;
    const p = inner.now;
    village(now);
    b.hour = (sky?.timeOfDay() ?? 0.5) * 24;
    b.weather = Math.max(0, WEATHERS.indexOf((weather?.weather()?.kind ?? "clear") as (typeof WEATHERS)[number]));
    b.watchers = villagers?.watchers(p.x - inner.ox, -(p.y - inner.oy), 30) ?? 0;
    scan(inner);
  };

  const open = (x: number, y: number, r = BODY_M): boolean => {
    const tx = x / m;
    const ty = y / m;
    if (player?.aboard()) return frame.heightAtTile(tx, ty) < -0.02;
    if (!frame.walkableTile(tx, ty) && !Number.isFinite(player?.deckAt?.(tx, ty) ?? -Infinity)) return false;
    for (let i = 0; i < gates.length; i++) if (gates[i]!.blockedTile(tx, ty, r)) return false;
    return true;
  };
  const road = (ax: number, ay: number, bx: number, by: number): At[] => {
    const plan = ctx.region.village?.plan;
    return plan ? route(navGraph(plan), { x: ax, y: -ay }, { x: bx, y: -by }).map((p) => ({ x: p.x, y: -p.y })) : [];
  };

  return { cell: ctx.region.cell, read, about, air, things, open, road };
}
