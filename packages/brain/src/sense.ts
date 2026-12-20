/**
 * The sense: what one body sees, hears of itself and does, written into one tick (C117).
 *
 * ONE SENSE FOR EVERY BODY. The browser's world layer, the room server and the headless village all fill the
 * same few fields and call the same three functions, so the network meets the same numbers whoever's body it is
 * in. Whatever is world-shaped (where things stand, what can be done at them) comes in here in ground metres,
 * and leaves as distance and angle.
 *
 * THE GROUND FRAME: metres, x east, y SOUTH, headings as atan2(dy, dx): the mover's frame, in metres. The
 * village's own frame has y north; whoever calls flips it, once, at the door.
 *
 * NOTHING IS ALLOCATED after the first moments: candidates live in fixed arrays, and a thing's memory (how long
 * it has been in view, whether it was met) is a row found by its name in a map. The names stay in here.
 */
import { GROUPS, KINDS, groupOf } from "./kinds.js";
import { DT, HEAD, O, SIZE, SOURCE, T, THINGS } from "./tick.js";

/** What the caller knows of the body, in the ground frame. One object, kept and written again each tick. */
export interface BodyNow {
  /** Seconds since the session began. */
  t: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  run: boolean;
  jump: boolean;
  /** STATES */
  state: number;
  /** kinds.ts `actNo`, 0 for none, and how much of it is done. */
  act: number;
  actK: number;
  holding: boolean;
  seated: boolean;
  aboard: boolean;
  indoors: boolean;
  talking: boolean;
  awaited: boolean;
  /** The way the camera looks, its tilt, and how far behind the body it is. */
  camHeading: number;
  pitch: number;
  zoom: number;
  /** The way they ask to go, in the ground frame, 0..1 long. */
  inX: number;
  inY: number;
  /** Was there a key, a finger or a mouse since the last tick? */
  touched: boolean;
  hour: number;
  weather: number;
  edgeM: number;
  waterM: number;
  watchers: number;
  source: number;
}

export const bodyNow = (): BodyNow => ({
  t: 0, x: 0, y: 0, heading: 0, speed: 0, run: false, jump: false, state: 0, act: 0, actK: 0, holding: false, seated: false,
  aboard: false, indoors: false, talking: false, awaited: false, camHeading: 0, pitch: 0.3, zoom: 6, inX: 0, inY: 0, touched: false,
  hour: 12, weather: 0, edgeM: 999, waterM: 999, watchers: 0, source: SOURCE.person,
});

export const SENSE = {
  /** Nothing further than this is a thing to the network, metres. */
  farM: 64,
  /** Half the width of what is on the screen, radians. */
  viewRad: 0.82,
  /** A thing is looked at when it is this near the middle, radians (its own width is added), and this near, metres. */
  lookRad: 0.12,
  lookM: 45,
  /** After this long out of view, "how long has it been in view" starts again, seconds. */
  forgetViewS: 3,
  /** Nobody is there: no key, finger or mouse for this long, seconds (5.3 of the owner's document). */
  awayS: 90,
  /** Squares of ground remembered for "have I stood here", metres. */
  squareM: 4,
  /** How far the eight feelers go, metres, and their step. */
  feelM: 10,
  feelStepM: 0.5,
} as const;

/** How much a thing of each group counts against its distance when the 24 are chosen: small is kept longer. */
const PULL: Record<string, number> = { villager: 0.5, person: 0.35, animal: 0.7, moment: 0.4, home: 0.8, seat: 0.8, well: 0.8, boat: 0.9, field: 1, grave: 0.9, water: 1, tree: 1.6, plant: 2, rock: 1.8 };
const pull = Float32Array.from(GROUPS, (g) => PULL[g] ?? 1);

const wrap = (a: number): number => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

const MEMORY = 8192;
const CANDIDATES = 192;
/** Numbers kept for a candidate while the 24 are chosen, and until the next tick for whoever steers by them. */
const C = 12;

export class Senser {
  readonly body: BodyNow = bodyNow();
  /** Can a body stand here? Ground metres. Asked often, so its answers are kept, half a metre to a square. */
  open: (x: number, y: number) => boolean = () => true;

  private names = new Map<string, number>();
  private used = 1;
  private seenS = new Float32Array(MEMORY);
  private lookedS = new Float32Array(MEMORY);
  private lastD = new Float32Array(MEMORY);
  private near = new Float32Array(MEMORY);
  private lastT = new Float32Array(MEMORY).fill(-1e6);
  private wasMet = new Uint8Array(MEMORY);
  private cand = new Float32Array(CANDIDATES * C);
  private refs: string[] = new Array<string>(CANDIDATES).fill("");
  private n = 0;
  private best = new Int32Array(THINGS);
  private score = new Float32Array(THINGS);
  private squares = new Map<number, number>();
  private ground = new Map<number, boolean>();
  private last = { t: -1, x: 0, y: 0, heading: 0, cam: 0, pitch: 0 };
  private still = 0;
  private going = 0;
  private idle = 0;
  private begunSlot = 0;
  private begunKind = 0;
  private begunVerb = 0;
  private ended = 0;
  private camX = 0;
  private camY = 0;

  /** Seconds from one tick to the next. A tenth, but for whoever only looks when they decide (a villager, C121). */
  dt: number = DT;

  /** Start a tick: `body` has been written, things follow with `see`, then `end`. */
  begin(): void {
    const b = this.body;
    this.n = 0;
    // the camera stands behind the body: what is in the middle of the screen is in the middle of ITS view
    const back = b.zoom * Math.cos(b.pitch);
    this.camX = b.x - Math.cos(b.camHeading) * back;
    this.camY = b.y - Math.sin(b.camHeading) * back;
  }

  private slotOf(ref: string): number {
    const known = this.names.get(ref);
    if (known !== undefined) return known;
    if (this.used >= MEMORY) {
      // a very long walk: start the memory again rather than grow for ever
      this.names.clear();
      this.used = 1;
      this.seenS.fill(0), this.lookedS.fill(0), this.wasMet.fill(0), this.lastT.fill(-1e6);
    }
    const s = this.used++;
    this.names.set(ref, s);
    return s;
  }

  /**
   * One thing near enough to matter. `heading` is NaN for what has no front; `verbs` has a bit for every act of
   * its kind that can be done now; `sizeM` is how wide it stands.
   */
  see(ref: string, kind: number, x: number, y: number, heading: number, speed: number, sizeM: number, verbs: number): void {
    if (!kind || this.n >= CANDIDATES) return;
    const b = this.body, dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
    if (d > SENSE.farM) return;
    this.refs[this.n] = ref;
    const slot = this.slotOf(ref), q = this.n++ * C, c = this.cand;
    const bearing = d < 0.05 ? 0 : wrap(Math.atan2(dy, dx) - b.heading);
    const screen = wrap(Math.atan2(y - this.camY, x - this.camX) - b.camHeading);
    const { dt } = this, was = this.lastT[slot] > b.t - 2.5 * dt ? (this.lastD[slot] - d) / dt : 0;
    const closing = this.near[slot] * 0.5 + was * 0.5;
    this.near[slot] = closing;
    this.lastD[slot] = d;
    const inView = Math.abs(screen) < SENSE.viewRad;
    if (b.t - this.lastT[slot] > SENSE.forgetViewS) this.seenS[slot] = 0;
    this.lastT[slot] = b.t;
    if (inView) this.seenS[slot] += dt;
    c[q] = kind;
    c[q + 1] = bearing;
    c[q + 2] = screen;
    c[q + 3] = d;
    c[q + 4] = closing;
    c[q + 5] = Number.isNaN(heading) || d < 0.05 ? 0 : Math.cos(heading - Math.atan2(-dy, -dx));
    c[q + 6] = verbs;
    c[q + 7] = slot;
    c[q + 8] = speed;
    c[q + 9] = sizeM;
    c[q + 10] = dx;
    c[q + 11] = dy;
  }

  /** Something was done at it, or said to it: it has been met, for the rest of the session. */
  met(ref: string): void {
    this.wasMet[this.slotOf(ref)] = 1;
  }

  /** An act was begun: `verb` is its place among the kind's verbs. It goes into the tick being written next. */
  begun(ref: string, kind: number, verb: number): void {
    this.begunSlot = this.slotOf(ref);
    this.begunKind = kind;
    this.begunVerb = verb + 1;
    this.wasMet[this.begunSlot] = 1;
  }

  /** A talk is over: `mine` when the body's own person ended it. It goes into the tick being written next. */
  talkOver(mine: boolean): void {
    this.ended = mine ? 1 : 2;
  }

  /** The slot a thing has in this session: for the caller to find again what the network chose. */
  slot(ref: string): number {
    return this.names.get(ref) ?? 0;
  }
  /** And the other way round: the name of what was seen in the last tick with this slot. */
  ref(slot: number): string | null {
    const i = this.where(slot);
    return i < 0 ? null : this.refs[i];
  }
  /** Where that thing was seen in the last tick, how wide it is and of which kind; null when it was not seen. */
  at(slot: number): { x: number; y: number; sizeM: number; kind: number } | null {
    const i = this.where(slot), q = i * C, c = this.cand;
    return i < 0 ? null : { x: this.body.x + c[q + 10], y: this.body.y + c[q + 11], sizeM: c[q + 9], kind: c[q] };
  }
  private where(slot: number): number {
    if (slot) for (let i = 0; i < this.n; i++) if (this.cand[i * C + 7] === slot) return i;
    return -1;
  }

  private free(x: number, y: number): boolean {
    const i = Math.round(x * 2), j = Math.round(y * 2), key = (i + 32768) * 65536 + (j + 32768);
    let v = this.ground.get(key);
    if (v === undefined) {
      if (this.ground.size > 60000) this.ground.clear();
      v = this.open(i / 2, j / 2);
      this.ground.set(key, v);
    }
    return v;
  }

  /** The body is in other hands from here on: how long it has stood, or gone, is theirs to begin. */
  handed(): void {
    this.still = this.going = this.idle = 0;
  }

  /** Write the tick. */
  end(r: Float32Array): void {
    const { dt } = this, b = this.body, l = this.last, first = l.t < 0 || b.t - l.t > 1.5;
    const dx = first ? 0 : b.x - l.x, dy = first ? 0 : b.y - l.y;
    // a jump from one place to another (a raft, a door, a rescue) is not a step
    const moved = Math.hypot(dx, dy) < 3;
    const cos = Math.cos(l.heading), sin = Math.sin(l.heading);
    r[T.t] = b.t;
    r[T.speed] = b.speed;
    r[T.turn] = first ? 0 : wrap(b.heading - l.heading);
    r[T.run] = b.run ? 1 : 0;
    r[T.jump] = b.jump ? 1 : 0;
    const goes = b.speed > 0.15;
    this.still = goes ? 0 : this.still + dt;
    this.going = goes ? this.going + dt : 0;
    r[T.stillS] = this.still;
    r[T.goingS] = this.going;
    r[T.state] = b.state;
    r[T.act] = b.act;
    r[T.actK] = b.actK;
    r[T.holding] = b.holding ? 1 : 0;
    r[T.seated] = b.seated ? 1 : 0;
    r[T.aboard] = b.aboard ? 1 : 0;
    r[T.indoors] = b.indoors ? 1 : 0;
    r[T.talking] = b.talking ? 1 : 0;
    r[T.awaited] = b.awaited ? 1 : 0;
    r[T.stepF] = moved ? dx * cos + dy * sin : 0;
    r[T.stepR] = moved ? -dx * sin + dy * cos : 0;
    r[T.yawRel] = wrap(b.camHeading - b.heading);
    r[T.pitch] = b.pitch;
    r[T.zoom] = b.zoom;
    r[T.dYaw] = first ? 0 : wrap(b.camHeading - l.cam);
    r[T.dPitch] = first ? 0 : b.pitch - l.pitch;
    const ch = Math.cos(b.heading), sh = Math.sin(b.heading);
    r[T.inF] = b.inX * ch + b.inY * sh;
    r[T.inR] = -b.inX * sh + b.inY * ch;
    this.idle = b.touched ? 0 : this.idle + dt;
    r[T.idleS] = this.idle;
    const h = (b.hour / 24) * 2 * Math.PI;
    r[T.hourSin] = Math.sin(h);
    r[T.hourCos] = Math.cos(h);
    r[T.weather] = b.weather;
    const sq = (Math.round(b.x / SENSE.squareM) + 32768) * 65536 + (Math.round(b.y / SENSE.squareM) + 32768);
    const stood = this.squares.get(sq) ?? 0;
    this.squares.set(sq, stood + dt);
    r[T.novelty] = 1 / (1 + stood / 5);
    r[T.edgeM] = Math.min(999, b.edgeM);
    r[T.waterM] = Math.min(999, b.waterM);
    for (let i = 0; i < 8; i++) {
      const a = b.heading + (i * Math.PI) / 4, ax = Math.cos(a), ay = Math.sin(a);
      let m: number = SENSE.feelStepM;
      while (m < SENSE.feelM && this.free(b.x + ax * m, b.y + ay * m)) m += SENSE.feelStepM;
      r[T.free + i] = Math.min(SENSE.feelM, m - SENSE.feelStepM);
    }
    r[T.watchers] = b.watchers;
    r[T.source] = b.source === SOURCE.person && this.idle > SENSE.awayS ? SOURCE.away : b.source;
    r[T.begunSlot] = this.begunSlot;
    r[T.begunKind] = this.begunKind;
    r[T.begunVerb] = this.begunVerb;
    r[T.ended] = this.ended;
    this.begunSlot = this.begunKind = this.begunVerb = this.ended = 0;

    // ── the things: what is looked at, then the 24 that matter most ────────────
    const c = this.cand, best = this.best, score = this.score;
    let look = 0, lookK = 1e9, kept = 0;
    for (let i = 0; i < this.n; i++) {
      const q = i * C, d = c[q + 3], off = Math.abs(c[q + 2]);
      // what is wide or near may be off the middle and still be what is looked at
      const miss = off - Math.atan2(c[q + 9] / 2, Math.max(0.5, d + b.zoom));
      if (miss < SENSE.lookRad && d < SENSE.lookM) {
        const k = Math.max(0, miss) * 20 + d * 0.05;
        if (k < lookK) (lookK = k), (look = i + 1);
      }
      const s = d * pull[groupOf(c[q])] * (off < SENSE.viewRad ? 0.7 : 1.15) * (c[q + 6] ? 0.3 : 1);
      if (kept === THINGS && s >= score[kept - 1]) continue;
      let j = kept < THINGS ? kept++ : THINGS - 1;
      while (j > 0 && score[j - 1] > s) (score[j] = score[j - 1]), (best[j] = best[j - 1]), j--;
      score[j] = s;
      best[j] = i;
    }
    if (look) this.lookedS[c[(look - 1) * C + 7]] += dt;
    r[T.look] = look ? c[(look - 1) * C + 7] : 0;
    r[T.n] = kept;
    for (let j = 0; j < THINGS; j++) {
      const p = HEAD + j * SIZE;
      if (j >= kept) {
        r.fill(0, p, p + SIZE);
        continue;
      }
      const q = best[j] * C, slot = c[q + 7];
      r[p + O.kind] = c[q];
      r[p + O.bearing] = c[q + 1];
      r[p + O.screen] = c[q + 2];
      r[p + O.distM] = c[q + 3];
      r[p + O.closing] = Math.max(-6, Math.min(6, c[q + 4]));
      r[p + O.faces] = c[q + 5];
      r[p + O.seenS] = this.seenS[slot];
      r[p + O.lookedS] = this.lookedS[slot];
      r[p + O.verbs] = c[q + 6];
      r[p + O.met] = this.wasMet[slot];
      r[p + O.slot] = slot;
      r[p + O.speed] = c[q + 8];
    }
    l.t = b.t;
    l.x = b.x;
    l.y = b.y;
    l.heading = b.heading;
    l.cam = b.camHeading;
    l.pitch = b.pitch;
  }

  /** The ground has changed (a house came down, another village): ask again. */
  newGround(): void {
    this.ground.clear();
  }

  /** Everything, gone: what a "no" does, at once. */
  forget(): void {
    this.names.clear();
    this.refs.fill("");
    this.squares.clear();
    this.ground.clear();
    this.used = 1;
    this.seenS.fill(0), this.lookedS.fill(0), this.lastD.fill(0), this.near.fill(0), this.lastT.fill(-1e6), this.wasMet.fill(0);
    this.n = 0;
    this.last.t = -1;
    this.still = this.going = this.idle = 0;
    this.begunSlot = this.begunKind = this.begunVerb = this.ended = 0;
  }
}

/** How many verbs each kind has: for a caller that wants "everything" as a mask. */
export const allVerbs = (kind: number): number => (1 << (KINDS[kind - 1]?.verbs.length ?? 0)) - 1;
