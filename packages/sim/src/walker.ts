/**
 * Invented people (stage S0, 9.1): a seed that moves a body the way a hand on keys, a thumb on glass or a mouse does.
 *
 * NOBODY REAL IS IN HERE, and nothing is claimed about anybody real. They exist so that the pipeline has something to
 * learn before the first person has played: their hands are slow, they overshoot, they stand about, they change their
 * minds, and what they do next depends on what is in front of them, in a way the network has to find.
 *
 * A PERSON IS DRAWN, NOT DESCRIBED. Two things make one, both from the seed. HABITS: some seventy numbers about hands, feet
 * and time (how long until a key is pressed, how large a swing of the mouse, how near one stops), each on a scale with
 * no ends. And BENTS: functions nobody named, random and smooth, of what is there, how far it is, how new, the hour,
 * who is about; what they are about is only ever "which of these rather than those", "how long here", "how fast now".
 * There is no word for anybody anywhere in this file, on purpose: what tells two of them apart is a function.
 *
 * NOT MADE EASY. Everybody shares a part of every bent (there are things most people walk up to), a day has a part of its
 * own, and within a day one drifts. How much of the spread is the person and how much is the day is measured by
 * `scripts/apart.ts`, not assumed; the numbers are in the head of that file.
 *
 * WHAT THEY SEE is the row: the same tick the network gets, and the prompt. The way round houses they know, as a person
 * sees it.
 */
import { ACT_PSI, G, GROUP_COUNT, HEAD, KIND_HASH, KIND_NAME, O, PSI, SIZE, T, actNo, fnv, gauss, groupOf, rng } from "@echo/brain";
import type { Body } from "./body.js";
import { wrap, type Point } from "./planet.js";
import { ARM_M, CAMERA, SPEAK_M } from "./rules.js";

// ── habits: numbers about hands, feet and time ──────────────────────────────────

/** How a number is spread: `x` by factors (a median), `p` a share between 0 and 1 (its odds), `n` as it is. */
type Scale = "x" | "p" | "n";
/** middle, how far people lie apart, how far one's own days do: both in the number's own scale. */
const HABITS = {
  // the hand
  react: ["x", 0.3, 0.25, 0.1], // s until something seen becomes a key pressed
  reactW: ["x", 0.34, 0.22, 0.1], // and how unevenly
  every: ["x", 0.42, 0.45, 0.14], // s between two looks at whether the way is still right
  band: ["x", 0.15, 0.6, 0.16], // rad off the way that are let go
  byEye: ["p", 0.9, 1.3, 0.45], // turning by turning the eye, rather than with the side keys
  lag: ["x", 1.0, 0.4, 0.15], // with a thumb: rad the eye may trail behind the feet
  gain: ["n", 0.97, 0.05, 0.025], // a swing of the eye lands this much of the way
  gainW: ["x", 0.1, 0.3, 0.12],
  swingA: ["x", 0.16, 0.18, 0.07], // s a swing takes at the least, and for each doubling of its size
  swingB: ["x", 0.1, 0.22, 0.08],
  swing: ["x", 1.1, 0.38, 0.14], // rad one swing can do before the hand is set down again
  regrip: ["x", 0.2, 0.28, 0.12],
  tilt: ["n", 0.17, 0.11, 0.08], // the pitch the eye comes back to
  tiltBy: ["n", 0, 0.13, 0.05], // how a swing to the side drifts up or down
  back: ["x", 5.0, 0.36, 0.14], // m the camera hangs behind
  notch: ["x", 0.09, 1.0, 0.4], // times a minute that is changed
  // the eye
  scan: ["x", 0.2, 0.5, 0.25], // times a second it wanders while standing, and while going
  scanGo: ["x", 0.055, 0.55, 0.25],
  wide: ["x", 0.55, 0.32, 0.14], // rad
  first: ["n", 0, 0.5, 0.2], // which side first
  rest1: ["x", 0.9, 0.33, 0.15], // s a glance stays
  home: ["p", 0.6, 0.8, 0.3], // and goes back to the way
  at: ["p", 0.4, 0.8, 0.3], // a glance goes to a thing rather than to nothing
  // the feet
  run: ["p", -0.9, 1.9, 0.5],
  far: ["x", 17, 0.5, 0.14], // m worth running for
  late: ["x", 0.6, 0.8, 0.2], // s from setting off to running
  ease: ["x", 2.6, 0.53, 0.15], // m before the end it is let go
  swerve: ["x", 0.075, 0.6, 0.16], // rad the way wanders
  swerveS: ["x", 2.2, 0.35, 0.1],
  corner: ["x", 0.75, 0.42, 0.1], // m from a corner it is turned
  pass: ["n", 0, 0.6, 0.15], // the side one goes round on
  gap: ["x", 1.2, 0.4, 0.12], // m one stops from a thing, and from somebody
  gapWho: ["x", 1.65, 0.4, 0.13],
  road: ["p", -0.5, 1.6, 0.3], // along the roads rather than straight across
  round: ["p", -1, 1.5, 0.3], // and not quite straight where it is straight
  bow: ["x", 0.14, 0.6, 0.15], // how far out, of the way there
  hitch: ["x", 0.02, 1.3, 0.35], // times a second the key is let go on the way, and for how long
  hitchS: ["x", 0.55, 0.5, 0.15],
  along: ["p", -1.2, 1.2, 0.35], // with what has walked on
  hop: ["x", 0.1, 1.1, 0.5], // jumps a minute
  step: ["x", 0.02, 1.4, 0.4], // small steps a second while standing
  whole: ["p", 0.4, 1.3, 0.4], // turned to the way before the first step, rather than on the way
  // the time between
  start: ["x", 3.2, 0.7, 0.35], // s before the first move
  pause: ["p", 0.1, 1.35, 0.3], // a pause between two things
  pauseS: ["x", 2.1, 0.8, 0.2],
  pauseW: ["x", 0.85, 0.14, 0.08],
  long: ["p", -2.5, 1.0, 0.35], // and a long one
  longS: ["x", 22, 0.45, 0.15],
  away: ["p", -6, 0.8, 0.5], // and one where nobody is there
  // what next
  heat: ["x", 0.8, 0.22, 0.1], // how evenly it is drawn between what is on offer
  reach: ["x", 19, 0.32, 0.14], // m a thing is worth
  place: ["n", -0.2, 0.7, 0.35], // a place rather than a thing
  fresh: ["n", 0.9, 0.7, 0.2], // what was not met yet
  onward: ["n", 0.8, 0.9, 0.2], // what lies the way one is going
  stray: ["x", 85, 0.32, 0.12], // m from the well that still feel like the village
  turn: ["x", 0.014, 0.8, 0.3], // times a second the mind is changed on the way
  chase: ["x", 9, 0.5, 0.25], // s one goes after what keeps going
  caught: ["p", -0.7, 0.8, 0.35], // something new in view draws the eye
  // doing
  does: ["n", 0.3, 0.8, 0.35], // something, once there, rather than nothing
  press: ["x", 0.85, 0.5, 0.16], // s before the key
  again: ["p", -1.6, 0.7, 0.3],
  quit: ["p", -3.3, 0.9, 0.4], // an act walked away from
  sitS: ["x", 16, 0.5, 0.28],
  lookS: ["x", 2.3, 0.7, 0.2], // s in front of a thing with nothing done
  by: ["x", 0.01, 0.65, 0.35], // times a second something is done in passing
  // talking
  hail: ["x", 2.8, 0.4, 0.12], // m from which somebody is spoken to
  sayS: ["x", 5, 0.5, 0.2], // s to answer
  sayW: ["x", 0.5, 0.2, 0.1],
  turns: ["x", 2.8, 0.42, 0.2], // answers, before one is off
  mute: ["p", -2.2, 0.8, 0.4], // gone with a line still waiting
} as const satisfies Record<string, readonly [Scale, number, number, number]>;
type Habit = keyof typeof HABITS;
/** Whoever is slow in one of the first is mostly slow in the rest of them, and whoever is loose in one of the second in those: this much of where somebody lies is the same for all. */
const TIED: readonly (readonly Habit[])[] = [
  ["react", "every", "late", "start", "pauseS", "longS", "lookS", "press", "sitS", "sayS", "rest1", "regrip", "hitchS"],
  ["band", "swerve", "bow", "gainW", "reactW", "pauseW", "corner"],
];
const ALIKE = 0.4;
const NAMES = Object.keys(HABITS) as Habit[];
const COUNT = NAMES.length;
type Now = Record<Habit, number>;

// ── bents: functions of what is there ───────────────────────────────────────────

/** One set of waves for everybody; a person is how much of each. */
const WAVES = 48;
class Bank {
  private om: Float32Array;
  private ph: Float32Array;
  readonly out = new Float32Array(WAVES);
  constructor(name: string, private dims: number) {
    const r = rng(fnv(`bank/${name}`));
    this.om = Float32Array.from({ length: WAVES * dims }, () => gauss(r) * 0.85);
    this.ph = Float32Array.from({ length: WAVES }, () => r() * 2 * Math.PI);
  }
  at(x: Float32Array): Float32Array {
    for (let i = 0; i < WAVES; i++) {
      let a = this.ph[i];
      for (let j = 0, q = i * this.dims; j < this.dims; j++) a += this.om[q + j] * x[j];
      this.out[i] = Math.sqrt(2 / WAVES) * Math.cos(a);
    }
    return this.out;
  }
}
const dot = (w: Float32Array, f: Float32Array): number => {
  let s = 0;
  for (let i = 0; i < WAVES; i++) s += w[i] * f[i];
  return s;
};
/** What is there (its kind, its group, where, how new), then how things stand (the hour, the weather, who is about). */
const THING = KIND_HASH + GROUP_COUNT + 6;
const STANDING = 8;
const things = new Bank("things", THING + STANDING);
const acts = new Bank("acts", PSI + STANDING);
const BENTS = ["go", "eye", "near", "stay", "pace", "pause", "side", "say", "keep", "do"] as const;
type Bent = (typeof BENTS)[number];
/** How much of a bent everybody has, how much is the person's, how much the day's. */
const EVERYBODY = 0.6, MINE = 0.7, TODAY = 0.35;
/** How one goes, stops and stands about is more one's own than what one goes to. */
const OWN: Partial<Record<Bent, number>> = { pace: 1.5, pause: 1.5, side: 1.5, stay: 1.5 };
const bentsOf = (seed: string, size: number, more: Partial<Record<Bent, number>> = {}): Record<Bent, Float32Array> => {
  const r = rng(fnv(seed));
  return Object.fromEntries(BENTS.map((b) => [b, Float32Array.from({ length: WAVES }, () => gauss(r) * size * (more[b] ?? 1))])) as Record<Bent, Float32Array>;
};
const everybody = bentsOf("everybody", EVERYBODY);

/** What most people are drawn to when nothing else is known, by group. */
const PULL: Partial<Record<keyof typeof G, number>> = { moment: 1.5, person: 1.1, villager: 0.8, animal: 0.4, seat: 0.1, well: 0.5, boat: 0.4, field: -0.1, grave: -0.6, home: -0.2, water: 0.3, tree: -1.4, plant: -2.1, rock: -1.4 };
const pull = new Float32Array(GROUP_COUNT);
for (const [g, v] of Object.entries(PULL)) pull[G[g as keyof typeof G]] = v!;

/** Of all that can be done with somebody, talking is what most do. */
const SPOKEN = 1.3;

// ── the person ──────────────────────────────────────────────────────────────────

/** Somebody invented. The same seed is the same one, whatever the village and the day. */
export interface Person {
  seed: number;
  habits: Float64Array;
  /** How their habits drift within a day: along two slow swings, each number its own way. */
  drift: Float64Array;
  bents: Record<Bent, Float32Array>;
  /** Keys and a mouse, or a thumb on glass: what they have in their hands most days. */
  thumb: boolean;
  /** How wide their screen is for its height, with each: a telephone is held upright more often than not. */
  screens: { keys: number; thumb: number };
  /** Put them in a body, for a day: `day` is any name for it, and has a part of its own in how they are. */
  in(body: Body, day: string | number): Walker;
}

export function invent(seed: number): Person {
  const r = rng(fnv(`person/${seed}`));
  const alike = TIED.map(() => gauss(r) * Math.sqrt(ALIKE));
  const habits = Float64Array.from(NAMES, (n) => {
    const i = TIED.findIndex((l) => l.includes(n)), g = gauss(r);
    return (i < 0 ? g : alike[i] + g * Math.sqrt(1 - ALIKE)) * HABITS[n][2];
  });
  const drift = Float64Array.from({ length: COUNT * 2 }, (_, i) => gauss(r) * HABITS[NAMES[i >> 1]][2] * 0.28);
  const p: Person = { seed, habits, drift, bents: bentsOf(`bents/${seed}`, MINE, OWN), thumb: r() < 0.36, screens: { keys: 1.3 + 0.7 * r(), thumb: r() < 0.75 ? 0.46 : 1.9 }, in: (body, day) => new Walker(p, body, String(day)) };
  return p;
}

const odds = (p: number): number => 1 / (1 + Math.exp(-p));
/** The way a hand gets anywhere: slow, fast, slow (minimum jerk). How much of it is done at share `k` of the time. */
const reachCurve = (k: number): number => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (10 - 15 * k + 6 * k * k));

interface Goal extends Point {
  slot: number;
  kind: number;
  /** How near is near enough, metres; how far it is now. */
  r: number;
  d: number;
  /** Last seen, and chosen. */
  at: number;
  since: number;
  /** It walks about itself. */
  moves: boolean;
  tries: number;
}
/** What the eye is after: the way ahead, a thing, or a heading; and whether it comes back. */
interface Gaze {
  what: "way" | "thing" | "heading";
  slot: number;
  heading: number;
  tol: number;
  tries: number;
  stay: number;
  back: boolean;
}
type State = "stand" | "go" | "there" | "busy" | "talk" | "row";

export class Walker {
  state: State = "stand";
  goal: Goal | null = null;
  private h = {} as Now;
  private base: Float64Array;
  private w: Record<Bent, Float32Array>;
  private r: () => number;
  /** What is in their hand today. */
  readonly thumb: boolean;
  private n = 0;
  private slow = [0, 0];
  private x = new Float32Array(THING + STANDING);
  private a = new Float32Array(PSI + STANDING);
  private u = new Float64Array(64);
  // the eye
  private swing: { t0: number; dur: number; yaw: number; pitch: number } | null = null;
  private gaze: Gaze | null = null;
  private eyeAt = 0;
  private turning = false;
  // the feet
  private going = false;
  private running = false;
  private runAt = Infinity;
  private stick = 0;
  private lean = 0;
  private aside = 0;
  private asideTill = 0;
  private checkAt = 0;
  private hopTill = 0;
  private slowS = 0;
  private stuckN = 0;
  private way: Point[] = [];
  private leg = 0;
  private wayAt = 0;
  // the time
  private till = 0;
  private quiet = false;
  private lull = 0;
  private press: { ref: string; verb: number; at: number } | null = null;
  private quitAt = Infinity;
  private gone = new Map<number, number>();
  private known = new Map<number, number>();
  private caughtAt = 0;
  private sayAt = -1;
  private leaveAt = Infinity;
  private said = 0;
  private asked = false;
  private course = 0;
  private legs = 0;

  constructor(readonly who: Person, readonly body: Body, day: string) {
    const r = (this.r = rng(fnv(`walk/${who.seed}/${day}`))), d = rng(fnv(`day/${who.seed}/${day}`));
    this.base = Float64Array.from(NAMES, (n, i) => who.habits[i] + gauss(d) * HABITS[n][3]);
    const today = bentsOf(`bents/${who.seed}/${day}`, TODAY);
    this.w = Object.fromEntries(BENTS.map((b) => [b, who.bents[b].map((v, i) => v + everybody[b][i] + today[b][i])])) as Record<Bent, Float32Array>;
    // now and then it is the other device
    this.thumb = d() < 0.07 ? !who.thumb : who.thumb;
    this.habits();
    this.till = this.h.start * Math.exp(0.5 * gauss(r));
    body.aspect = this.thumb ? who.screens.thumb : who.screens.keys;
    body.zoomTo(CAMERA.startM);
    this.course = body.heading;
  }

  /** The numbers as they are this second: the person's, the day's, and where the day has drifted to. */
  private habits(): void {
    const { drift } = this.who;
    for (let i = 0; i < 2; i++) this.slow[i] = this.slow[i] * 0.9945 + gauss(this.r) * 0.105;
    for (let i = 0; i < COUNT; i++) {
      const n = NAMES[i], [scale, mid] = HABITS[n], v = this.base[i] + drift[i * 2] * this.slow[0] + drift[i * 2 + 1] * this.slow[1];
      this.h[n] = scale === "x" ? mid * Math.exp(v) : scale === "p" ? odds(mid + v) : mid + v;
    }
  }
  private get t(): number {
    return this.n / 10;
  }
  /** Around a middle, by factors: how every time and distance here is drawn. */
  private about(mid: number, spread = 0.4): number {
    return mid * Math.exp(spread * gauss(this.r));
  }
  private soon(): number {
    return this.about(this.h.react, this.h.reactW);
  }
  /** Something that happens `rate` times a second, asked `every` seconds. */
  private happens(rate: number, every = 0.1): boolean {
    return this.r() < 1 - Math.exp(-rate * every);
  }

  // ── what a thing is to them ────────────────────────────────────────────────

  private standing(row: Float32Array, out: Float32Array, o: number): void {
    out[o] = row[T.hourSin] * 0.6;
    out[o + 1] = row[T.hourCos] * 0.6;
    out[o + 2] = row[T.weather] >= 2 ? 0.5 : 0;
    out[o + 3] = Math.min(1, row[T.watchers] / 6) * 0.7;
    out[o + 4] = row[T.holding] ? 0.5 : 0;
    out[o + 5] = row[T.waterM] < 15 ? 0.5 : 0;
    out[o + 6] = Math.min(1, this.t / 600) * 0.6;
    out[o + 7] = row[T.novelty] * 0.5;
  }
  /** A bent, asked about thing `i` of the row; about no thing at all when `i` is -1 (a place, a moment of nothing). */
  private describe(row: Float32Array, i: number, d = 0, bearing = 0): Float32Array {
    const { x } = this;
    x.fill(0, 0, THING);
    let met = 0, speed = 0, faces = 0;
    if (i >= 0) {
      const q = HEAD + i * SIZE, k = row[q + O.kind], g = groupOf(k);
      for (let j = 0; j < KIND_HASH; j++) x[j] = KIND_NAME[k * KIND_HASH + j] * 1.1;
      x[KIND_HASH + g] = 1;
      (d = row[q + O.distM]), (bearing = row[q + O.bearing]), (met = row[q + O.met]), (speed = row[q + O.speed]), (faces = row[q + O.faces]);
    }
    const o = KIND_HASH + GROUP_COUNT;
    x[o] = Math.log1p(d) * 0.35;
    x[o + 1] = Math.cos(bearing) * 0.4;
    x[o + 2] = Math.sin(bearing) * 0.4;
    x[o + 3] = met * 0.8;
    x[o + 4] = Math.min(1, speed) * 0.6;
    x[o + 5] = faces * 0.3;
    this.standing(row, x, THING);
    return things.at(x);
  }
  private bent(b: Bent, f: Float32Array): number {
    return dot(this.w[b], f);
  }

  // ── the hand on the mouse ──────────────────────────────────────────────────

  private look(g: Partial<Gaze> & { what: Gaze["what"] }, wait = this.soon()): void {
    this.gaze = { slot: 0, heading: 0, tol: 0.09, tries: 0, stay: 0, back: false, ...g };
    this.eyeAt = Math.max(this.eyeAt, this.t + wait);
  }
  private eye(row: Float32Array): void {
    const { body: b, h, t } = this, s = this.swing;
    if (s) {
      const k = reachCurve((t + 0.1 - s.t0) / s.dur) - reachCurve((t - s.t0) / s.dur);
      b.turn(s.yaw * k * 10, s.pitch * k * 10);
      this.turning = true;
      if (t + 0.1 >= s.t0 + s.dur) (this.swing = null), (this.eyeAt = t + 0.1 + this.about(h.regrip, 0.35));
      return;
    }
    if (this.turning) b.turn(0), (this.turning = false);
    const g = this.gaze;
    if (!g || t < this.eyeAt) return;
    let off = 0;
    if (g.what === "way") off = wrap(this.course - b.camHeading);
    else if (g.what === "heading") off = wrap(g.heading - b.camHeading);
    else {
      const i = this.find(row, g.slot);
      if (i < 0) return void (this.gaze = null);
      off = row[HEAD + i * SIZE + O.screen];
    }
    if (Math.abs(off) <= g.tol || g.tries > 5) {
      // there. A glance stays a while, and then the eye goes back to the way
      if (g.stay > 0) return void ((this.eyeAt = t + g.stay), (g.stay = 0), (g.tries = 9));
      this.gaze = null;
      if (g.back && this.state === "go") this.look({ what: "way", tol: h.band });
      return;
    }
    g.tries++;
    const size = Math.min(Math.abs(off), this.about(h.swing, 0.15)), yaw = Math.sign(off) * size * (h.gain + h.gainW * gauss(this.r));
    const pitch = h.tiltBy * Math.abs(yaw) + (h.tilt - b.pitch) * 0.35 + 0.025 * gauss(this.r);
    this.swing = { t0: t, dur: this.about((h.swingA + h.swingB * Math.log2(1 + size / 0.08)) * (this.thumb ? 1.25 : 1), 0.14), yaw, pitch };
    this.eye(row);
  }
  /** The eye wanders: to something that is there, or to nothing. */
  private glance(row: Float32Array): void {
    const { h, r } = this;
    if (r() < h.at) {
      let best = -1, top = -Infinity;
      for (let i = 0; i < row[T.n]; i++) {
        const q = HEAD + i * SIZE, g = groupOf(row[q + O.kind]), s = Math.abs(row[q + O.screen]);
        if (s > 2.2 || row[q + O.distM] > 45) continue;
        const u = pull[g] * 0.8 + this.bent("eye", this.describe(row, i)) - s * 0.9 - row[q + O.lookedS] * 0.12 - row[q + O.distM] / 30 - Math.log(-Math.log(r() + 1e-12));
        if (u > top) (top = u), (best = i);
      }
      if (best >= 0) return this.look({ what: "thing", slot: row[HEAD + best * SIZE + O.slot], tol: 0.14, stay: this.about(h.rest1, 0.6), back: r() < h.home }, 0);
    }
    const side = r() < odds(h.first * 2) ? 1 : -1;
    this.look({ what: "heading", heading: wrap(this.body.camHeading + side * this.about(h.wide, 0.5)), tol: 0.2, stay: this.about(h.rest1, 0.6), back: r() < h.home }, 0);
  }

  // ── the feet ───────────────────────────────────────────────────────────────

  /** The keys as they are: which way from where the eye looks, run or not, jump or not. */
  private feet(): void {
    const { body: b, t } = this;
    if (!this.going) return b.want({ x: 0, y: 0, jump: t < this.hopTill });
    const a = b.camHeading + this.stick;
    b.want({ x: Math.cos(a), y: Math.sin(a), run: this.running, jump: t < this.hopTill });
  }
  private halt(): void {
    this.going = this.running = false;
    this.runAt = Infinity;
  }
  /** Keys have eight ways from where one looks; a thumb has them all. */
  private steer(off: number): void {
    if (this.thumb) this.stick = off + 0.05 * gauss(this.r);
    else {
      const k = Math.round(off / (Math.PI / 4)) * (Math.PI / 4);
      // what is held is held until another is clearly better
      if (Math.abs(wrap(off - this.stick)) > Math.PI / 8 + 0.1) this.stick = wrap(k);
    }
  }
  private walk(row: Float32Array): void {
    const { body: b, h, t, r } = this, g = this.goal!;
    this.lean = this.lean * Math.exp(-0.1 / h.swerveS) + gauss(r) * h.swerve * Math.sqrt(0.2 / h.swerveS);
    if (!this.going) {
      if (t < this.till) return;
      this.going = true;
      this.checkAt = t;
      const p = this.way[this.leg] ?? g;
      this.course = Math.atan2(p.y - b.y, p.x - b.x);
      this.stick = 0;
      this.steer(wrap(this.course - b.camHeading));
    }
    if (this.happens(h.hitch)) return void ((this.going = false), (this.till = t + this.about(h.hitchS, 0.5)));
    if (t >= this.runAt && !this.running && b.held === null) (this.running = true), (this.runAt = Infinity);
    if (this.running && g.d < g.r + h.ease) this.running = false;

    // is it there yet?
    const end = this.way[this.way.length - 1] ?? g, left = Math.hypot(end.x - b.x, end.y - b.y);
    if (!b.acting && (g.d <= g.r || (left < 0.35 && this.leg >= this.way.length - 1))) return this.arrive(row);
    // it keeps going, and so does one, for a while
    if (g.moves && t - g.since > h.chase && g.d > g.r * 1.3) return this.drop();
    while (this.leg < this.way.length - 1) {
      // a corner is cut as early as one does that, once what is behind it can be walked to
      const p = this.way[this.leg], q = this.way[this.leg + 1], d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d > h.corner || (d > 0.3 && !b.ground.clear(b, q))) break;
      this.leg++;
      this.checkAt = t;
    }

    // not getting on: something stands there
    this.slowS = b.speed < 0.35 ? this.slowS + 0.1 : Math.max(0, this.slowS - 0.2);
    if (this.slowS > 0.5 + h.react) this.unstick();

    if (t < this.checkAt) return;
    this.checkAt = t + this.about(h.every, 0.35);
    const p = this.way[this.leg] ?? g;
    let to = Math.atan2(p.y - b.y, p.x - b.x) + this.lean;
    // somebody in the way is gone round, on the side one goes round on
    if (t >= this.asideTill) {
      this.aside = 0;
      for (let i = 0; i < row[T.n]; i++) {
        const q = HEAD + i * SIZE, k = groupOf(row[q + O.kind]), off = wrap(row[q + O.bearing] + b.heading - to);
        if ((k !== G.villager && k !== G.person && k !== G.moment) || row[q + O.slot] === g.slot || row[q + O.distM] > 1.2 + b.speed * 0.6 || Math.abs(off) > 0.5) continue;
        this.aside = (off > 0.12 ? -1 : off < -0.12 ? 1 : r() < odds(h.pass * 3) ? 1 : -1) * this.about(0.6, 0.3);
        this.asideTill = t + this.about(0.7, 0.3);
      }
    }
    to += this.aside;
    this.course = wrap(to);
    const eye = wrap(to - b.camHeading), off = wrap(eye - this.stick);
    if (this.thumb) {
      if (Math.abs(off) > h.band * 0.7) this.steer(eye);
      if (Math.abs(eye) > h.lag && r() < h.byEye * 0.6 && !this.gaze && !this.swing) this.look({ what: "way", tol: 0.25 }, this.soon() * 0.5);
    } else if (Math.abs(off) > h.band || (Math.abs(eye) > 0.5 && r() < h.byEye * 0.15)) {
      if (r() < h.byEye && !this.gaze) this.look({ what: "way", tol: Math.max(0.05, h.band * 0.6) }, this.soon() * 0.4);
      if (Math.abs(eye) > 0.6 || !this.gaze) this.steer(eye);
      else if (Math.abs(this.stick) > 0.1 && Math.abs(eye) < 0.45) this.stick = 0;
    }
  }
  /** A step to where there is room, back if need be; after a few of them another way, and then something else. */
  private unstick(): void {
    const { r, t, h } = this, g = this.goal!;
    this.slowS = 0;
    this.stuckN++;
    if (this.stuckN > 5) return this.drop();
    if (this.stuckN === 3 && !this.route(g)) return this.drop();
    this.aside = this.room(r() < odds(h.pass * 2) ? 1 : -1);
    this.asideTill = t + this.about(0.65, 0.3);
    this.checkAt = t;
    this.steer(wrap(this.course + this.aside - this.body.camHeading));
  }
  /** How far off the way there is room to step to, on this side first. */
  private room(side: number): number {
    const { body: b, r } = this;
    for (const a of [0.8, 1.25, 1.7, 2.3, 2.9])
      for (const s of [side, -side]) {
        const c = this.course + s * a;
        if ([0.25, 0.5, 0.8].every((m) => ((x, y) => b.ground.walkable(x, y) && !b.village.blocked(x, y, b))(b.x + Math.cos(c) * m, b.y + Math.sin(c) * m))) return s * a;
      }
    return side * (1.1 + 0.5 * r());
  }
  /** Let it go: not this one, for now. */
  private drop(): void {
    if (this.goal?.slot) this.gone.set(this.goal.slot, this.t);
    this.stand(this.soon() + this.about(0.6, 0.6));
  }
  /** The corners to it. A new way (`fresh`) may go by the roads, or bow out to a side; one found again is only found. */
  private route(g: Point, fresh = false): boolean {
    const { body: b, h, r } = this, { ground } = b, far = Math.hypot(g.x - b.x, g.y - b.y);
    this.way = fresh && far > 10 && r() < h.road ? ground.byRoad(b, g) : [];
    if (!this.way.length) this.way = b.way(g);
    if (fresh && this.way.length === 1 && far > 7 && r() < h.round) {
      const end = this.way[0], dx = end.x - b.x, dy = end.y - b.y, k = 0.3 + 0.35 * r(), out = (r() < odds(h.pass * 2) ? 1 : -1) * this.about(h.bow, 0.4), m = { x: b.x + dx * k - dy * out, y: b.y + dy * k + dx * out };
      if (ground.clear(b, m) && ground.clear(m, end)) this.way = [m, end];
    }
    this.leg = 0;
    this.wayAt = this.t;
    return this.way.length > 0;
  }

  // ── where to next ──────────────────────────────────────────────────────────

  /** One of what is there, or a place: drawn, so that the same moment is not always the same choice. */
  private choose(row: Float32Array, must = 0): boolean {
    const { body: b, h, r, t, u } = this, n = row[T.n], promise = b.moments?.promise() ?? null;
    const places: Point[] = [];
    let total = 0;
    const put = (i: number, v: number) => (total += u[i] = v < -20 ? 0 : Math.exp(Math.min(20, v / h.heat)));
    for (let i = 0; i < n; i++) {
      const q = HEAD + i * SIZE, slot = row[q + O.slot], d = row[q + O.distM], s = Math.abs(row[q + O.screen]), k = groupOf(row[q + O.kind]);
      const last = this.gone.get(slot);
      let v = pull[k] + this.bent("go", this.describe(row, i)) - d / h.reach + (row[q + O.met] ? -h.fresh : 0) + (s < 0.82 ? 0.3 : -0.5) + h.onward * 0.5 * Math.cos(row[q + O.bearing]);
      if (last !== undefined) v -= 3.2 * Math.exp(-(t - last) / 100);
      if (d < 0.8 && k !== G.moment) v -= 1.5;
      if (must && slot === must) v += 2.2;
      put(i, v);
    }
    const { centre } = b.ground;
    for (let k = 0; k < 16; k++) {
      const a = b.camHeading + ((k % 8) * Math.PI) / 4 + (r() - 0.5) * 0.7, d = this.about(k < 8 ? 11 : 26, 0.35), x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d;
      const p = b.ground.standBy(x, y, 2.5);
      places.push(p ?? { x, y });
      const out = Math.hypot(x - centre.x, y - centre.y) - h.stray, bearing = wrap(a - b.heading);
      put(n + k, p ? h.place - 2.2 + h.onward * 0.6 * Math.cos(bearing) + this.bent("go", this.describe(row, -1, d, bearing)) - Math.max(0, out) / 14 : -99);
    }
    // somebody is waiting to be walked home, or for a loaf
    if (promise) places.push({ x: promise.x, y: promise.y }), put(n + 16, 1.6 + 1.2 * this.bent("keep", this.describe(row, -1, 10, 0)));
    let q = r() * total, i = 0;
    const all = n + places.length;
    for (; i < all - 1; i++) if ((q -= u[i]) <= 0) break;
    const thing = i < n, p = HEAD + i * SIZE, who = thing ? groupOf(row[p + O.kind]) : -1, person = who === G.villager || who === G.person || who === G.moment;
    const a = thing ? b.heading + row[p + O.bearing] : 0, d = thing ? row[p + O.distM] : 0;
    const at = thing ? { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d } : places[i - n];
    const near = thing ? Math.exp(0.32 * this.bent("near", this.describe(row, i)) + 0.18 * gauss(r)) * (person ? h.gapWho : h.gap) : 0.8;
    this.goal = { ...at, slot: thing ? row[p + O.slot] : 0, kind: thing ? row[p + O.kind] : 0, r: near, d: Math.hypot(at.x - b.x, at.y - b.y), at: t, since: t, moves: false, tries: 0 };
    if (!this.route(this.goal, true)) {
      if (thing) this.gone.set(row[p + O.slot], t);
      this.goal = null;
      return false;
    }
    return true;
  }
  /** Off: the eye to the way, the keys a moment later, or the other way round. */
  private set(row: Float32Array): void {
    const { body: b, h, r, t } = this, g = this.goal!, first = this.way[0] ?? g, total = this.way.reduce((s, p, i) => s + Math.hypot(p.x - (i ? this.way[i - 1].x : b.x), p.y - (i ? this.way[i - 1].y : b.y)), 0);
    this.state = "go";
    this.legs++;
    this.stuckN = this.slowS = 0;
    this.aside = 0;
    this.till = t + this.soon();
    this.course = Math.atan2(first.y - b.y, first.x - b.x);
    const off = Math.abs(wrap(this.course - b.camHeading));
    if (off > h.band && (r() < h.byEye || (this.thumb && off > h.lag))) {
      this.look({ what: "way", tol: Math.max(0.06, h.band) }, this.soon() * 0.6);
      if (off > 0.7 && r() < h.whole) this.till += this.about(0.25 + 0.2 * off, 0.4);
    } else this.gaze = null;
    const run = Math.log(h.run / (1 - h.run)) + (total - h.far) / (h.far * 0.6) + 0.9 * this.bent("pace", this.describe(row, -1, total, 0));
    this.runAt = r() < odds(run) ? this.till + (r() < 0.35 ? 0 : this.about(h.late, 0.6)) : Infinity;
  }
  /** Stand here for a while: a pause between two things, a long one, or nobody there at all. */
  private stand(s?: number): void {
    const { h, r, t } = this;
    this.state = "stand";
    this.halt();
    this.goal = null;
    this.press = null;
    this.quiet = false;
    this.lull = 1;
    if (s === undefined) {
      if (r() < h.away) (s = 92 + 60 * r()), (this.quiet = true);
      else if (r() < h.long) (s = Math.min(85, this.about(h.longS, 0.55))), (this.lull = r() < 0.5 ? 0.15 : 0.6);
      else s = this.about(h.pauseS, h.pauseW);
    }
    this.till = t + Math.min(160, s);
  }
  private onward(row: Float32Array): void {
    const p = Math.log(this.h.pause / (1 - this.h.pause)) + this.bent("pause", this.describe(row, -1, 0, 0));
    if (this.r() < odds(p)) this.stand();
    else this.stand(this.soon() + 0.15);
  }

  // ── once there ─────────────────────────────────────────────────────────────

  private arrive(row: Float32Array): void {
    const { h, r, t } = this, g = this.goal!;
    this.halt();
    this.state = "there";
    if (g.slot) this.gone.set(g.slot, t);
    const i = this.find(row, g.slot);
    if (i >= 0 && Math.abs(row[HEAD + i * SIZE + O.screen]) > 0.22 && r() < 0.35 + 0.5 * h.byEye) this.look({ what: "thing", slot: g.slot, tol: 0.15 }, this.soon() * 0.7);
    this.press = null;
    this.till = t + this.soon() + (g.slot ? this.about(h.press, 0.5) : 0);
  }
  /** What could be done here, or nothing: which, if any. */
  private offer(row: Float32Array, bias: number): number {
    const near = this.body.near!, { h, r } = this;
    let top = -Math.log(-Math.log(r() + 1e-12)), best = -1;
    this.standing(row, this.a, PSI);
    const bits = near.verbs;
    for (let j = 0; j < bits.length; j++) {
      const no = actNo(near.kind, bits[j].verb);
      if (!no) continue;
      for (let k = 0; k < PSI; k++) this.a[k] = ACT_PSI[(no - 1) * PSI + k] * 2.2;
      const v = (h.does + bias + (bits[j].id === "talk" ? SPOKEN : 0) + 1.25 * this.bent("do", acts.at(this.a))) / h.heat - 0.5 * Math.log(bits.length) - Math.log(-Math.log(r() + 1e-12));
      if (v > top) (top = v), (best = bits[j].verb);
    }
    return best;
  }
  private there(row: Float32Array): void {
    const { body: b, h, r, t } = this, g = this.goal!, p = this.press;
    if (p) {
      if (t < p.at) return;
      this.press = null;
      if (b.near?.ref === p.ref && b.begin(p.ref, p.verb)) return this.busy0(row);
    }
    if (t < this.till) return;
    const near = b.near, its = !!near && (b.sensed.slot(near.ref) === g.slot || !g.slot);
    if (near && (its || r() < 0.2)) {
      const i = this.find(row, b.sensed.slot(near.ref)), verb = this.offer(row, (i >= 0 && pull[groupOf(near.kind)] < -1 ? -0.9 : 0) + (g.slot ? 0 : -1.2));
      if (verb >= 0) return void (this.press = { ref: near.ref, verb, at: t + this.about(h.press * 0.6, 0.5) });
    } else if (g.slot && g.tries < 2 && r() < 0.7) {
      // not near enough for it: a step closer, if it is still there
      const i = this.find(row, g.slot);
      if (i >= 0) {
        const q = HEAD + i * SIZE, a = b.heading + row[q + O.bearing];
        (g.x = b.x + Math.cos(a) * row[q + O.distM]), (g.y = b.y + Math.sin(a) * row[q + O.distM]), (g.d = row[q + O.distM]);
        g.r = Math.max(0.5, Math.min(g.r, g.d) * 0.6);
        g.tries++;
        if (g.d > g.r + 0.2 && this.route(g)) return void ((this.state = "go"), (this.till = t + this.soon() * 0.5), (this.runAt = Infinity));
      }
    }
    // it has walked on: along with it, or not
    const i = this.find(row, g.slot), q = HEAD + i * SIZE;
    if (i >= 0 && (row[q + O.speed] > 0.3 || row[q + O.closing] < -0.4) && row[q + O.distM] > g.r && r() < odds(Math.log(h.along / (1 - h.along)) + this.bent("keep", this.describe(row, i)))) {
      const a = b.heading + row[q + O.bearing];
      (g.x = b.x + Math.cos(a) * row[q + O.distM]), (g.y = b.y + Math.sin(a) * row[q + O.distM]), (g.d = row[q + O.distM]), (g.since = t), (g.moves = true);
      if (this.route(g)) return void ((this.state = "go"), (this.till = t + this.soon() * 0.6), (this.runAt = Infinity));
    }
    // nothing done: it is looked at for a while, or not at all
    const stay = this.about(h.lookS, 0.7) * Math.exp(0.6 * this.bent("stay", this.describe(row, i, 0, 0)));
    this.stand(Math.min(60, g.slot ? stay : stay * 0.5));
  }
  private busy0(row: Float32Array): void {
    const { body: b, h, r, t } = this;
    this.halt();
    this.feet();
    this.press = null;
    this.gaze = null;
    if (b.talk) {
      this.state = "talk";
      this.sayAt = -1;
      this.said = 0;
      this.asked = false;
      this.leaveAt = Infinity;
      return;
    }
    this.state = "busy";
    const a = b.acting;
    if (!a) return this.onward(row);
    const i = this.find(row, b.sensed.slot(a.ref)), stay = Math.exp(0.5 * this.bent("stay", this.describe(row, i, 0, 0)));
    this.quitAt = a.verb.holdS === 0 ? t + 1.2 + Math.min(100, this.about(h.sitS * stay, 0.65)) : r() < h.quit ? t + 0.4 + r() * a.verb.holdS : Infinity;
  }
  private busy(row: Float32Array): void {
    const { body: b, h, r, t } = this;
    if (!b.acting) {
      if (b.aboard) return this.afloat();
      if (b.near && r() < h.again) return void ((this.state = "there"), (this.goal ??= { x: b.x, y: b.y, slot: b.sensed.slot(b.near.ref), kind: b.near.kind, r: 1, d: 0, at: t, since: t, moves: false, tries: 2 }), (this.till = t + this.soon()));
      return this.onward(row);
    }
    // up, or off: walking is how it is said
    if (t >= this.quitAt && (b.acting.arrived || b.acting.verb.holdS > 0)) {
      this.quitAt = Infinity;
      if (this.choose(row)) this.set(row);
      else b.stop(), this.stand(0.5);
    }
  }

  // ── talking ────────────────────────────────────────────────────────────────

  private talk(row: Float32Array): void {
    const { body: b, h, r, t } = this, k = b.talk;
    if (!k) return this.onward(row);
    if (k.awaited && !this.asked) {
      this.asked = true;
      const s = this.about(h.sayS * Math.exp(0.35 * this.bent("say", this.describe(row, this.find(row, b.sensed.slot(k.ref)), 2, 0))), h.sayW);
      if (r() < h.mute) this.leaveAt = t + Math.min(30, s);
      else this.sayAt = t + Math.max(0.6, Math.min(55, s));
    }
    if (this.sayAt >= 0 && t >= this.sayAt) {
      b.answer();
      this.said++;
      this.sayAt = -1;
      this.asked = false;
      // the last word, and off
      if (r() < 1 / h.turns) this.leaveAt = t + this.about(1.1, 0.5);
    }
    if (t >= this.leaveAt) {
      this.leaveAt = Infinity;
      b.stop();
      this.stand(this.soon() + this.about(0.5, 0.6));
    }
  }

  // ── on the water ───────────────────────────────────────────────────────────

  private afloat(): void {
    const { body: b, r, t } = this;
    this.state = "row";
    this.course = wrap(b.heading + 0.5 * gauss(r));
    this.leg = this.stuckN = this.slowS = 0;
    this.going = true;
    this.running = false;
    this.stick = 0;
    this.till = t + this.about(14, 0.5);
    this.steer(wrap(this.course - b.camHeading));
    if (Math.abs(wrap(this.course - b.camHeading)) > 0.5) this.look({ what: "way" });
  }
  private row(): void {
    const { body: b, r, t } = this, home = b.aboard;
    if (!home) return this.stand();
    const d = Math.hypot(home.x - b.x, home.y - b.y);
    if (this.leg === 2) {
      // back to the mooring, or onto any shore when that is long in coming
      if (b.near && d < 5 && r() < 0.15) return void (this.halt(), this.feet(), b.begin(b.near.ref, "moor") && ((this.state = "busy"), (this.quitAt = Infinity)));
      if (t > this.till && b.ashore()) return this.stand(1);
      if (t > this.till + 40) return void (b.stop(), this.stand(1));
      this.course = Math.atan2(home.y - b.y, home.x - b.x);
      this.going = d > 2;
    } else if (t > this.till) {
      if (this.leg === 0) (this.leg = 1), this.halt(), (this.till = t + this.about(7, 0.7));
      else (this.leg = 2), (this.till = t + 75), this.look({ what: "way" });
      return;
    }
    // land ahead: another way, for a few strokes
    this.slowS = this.going && b.speed < 0.3 ? this.slowS + 0.1 : 0;
    if (this.slowS > 0.6 + this.h.react) {
      this.slowS = 0;
      this.aside = (r() < 0.5 ? 1 : -1) * (0.9 + 1.3 * r());
      this.asideTill = t + 2 + 2 * r();
      if (this.leg === 0) this.course = wrap(this.course + this.aside);
      // a boat drawn up on the sand goes nowhere: out of it again
      if (++this.stuckN > 2 && d < 3) (this.leg = 2), (this.till = t + 8);
      this.checkAt = t;
    }
    if (this.going && t >= this.checkAt) {
      this.checkAt = t + this.about(this.h.every, 0.35);
      this.steer(wrap(this.course + (t < this.asideTill && this.leg === 2 ? this.aside : 0) - b.camHeading));
    }
  }

  // ── a tenth of a second ────────────────────────────────────────────────────

  /** Where a thing is in the row, by its number in this session; -1 when it is not. */
  private find(row: Float32Array, slot: number): number {
    if (slot) for (let i = 0; i < row[T.n]; i++) if (row[HEAD + i * SIZE + O.slot] === slot) return i;
    return -1;
  }

  /** What they see is `row`, the one just sensed; what they do about it moves the body from the next tick on. */
  tick(row: Float32Array): void {
    this.n++;
    const { body: b, h, r, t } = this;
    if (this.n % 10 === 0) this.habits();
    b.drain();
    const g = this.goal;
    if (g?.slot) {
      const i = this.find(row, g.slot);
      if (i >= 0) {
        const q = HEAD + i * SIZE, a = b.heading + row[q + O.bearing], x = b.x + Math.cos(a) * row[q + O.distM], y = b.y + Math.sin(a) * row[q + O.distM], end = this.way[this.way.length - 1];
        g.d = row[q + O.distM];
        g.at = t;
        // it has moved on: so does the way to it
        if (this.state === "go" && end && Math.hypot(x - g.x, y - g.y) > 0.8 && t - this.wayAt > 0.7) (g.x = x), (g.y = y), (g.moves = true), this.route(g) || this.drop();
      } else {
        g.d = Math.hypot(g.x - b.x, g.y - b.y);
        const k = groupOf(g.kind);
        if (this.state === "go" && t - g.at > 2.5 && (k === G.moment || k === G.villager || k === G.animal || k === G.person)) this.stand(this.soon() + 0.4);
      }
    } else if (g) g.d = Math.hypot(g.x - b.x, g.y - b.y);

    if (b.talk && this.state !== "talk") this.busy0(row);
    const was = this.state;
    if (was === "stand") {
      if (t >= this.till && !this.swing) {
        if (this.choose(row)) this.set(row);
        else this.till = t + 0.5 + r();
      }
    } else if (was === "go") {
      this.walk(row);
      if (this.state === "go" && this.going) {
        // the mind changed, or something done in passing
        if (this.happens(h.turn)) this.r() < 0.5 ? this.onward(row) : this.choose(row) ? this.set(row) : this.stand(0.5);
        else if (b.near && b.sensed.slot(b.near.ref) !== g?.slot && this.happens(h.by)) {
          const verb = this.offer(row, -0.2);
          if (verb >= 0) this.halt(), (this.state = "there"), (this.press = { ref: b.near.ref, verb, at: t + this.about(h.press * 0.5, 0.4) }), (this.till = t + 2);
        }
      }
      // somebody can be spoken to from further off than arm's length: whoever one was going to, and now and then whoever is passed
      if (this.state === "go" && this.n % 3 === 0) {
        const who = b.someone(), slot = who ? b.sensed.slot(who.ref) : 0, to = slot !== 0 && slot === g?.slot;
        if (who && slot && who.d > ARM_M && who.d < Math.min(SPEAK_M, h.hail * (to ? 1.6 : 1.2)) && !this.gone.has(slot) && this.happens(to ? 0.5 : h.by * 2, 0.3) && this.offer1(row, who.kind) && b.begin(who.ref, "talk")) this.gone.set(slot, t), this.busy0(row);
      }
    } else if (was === "there") this.there(row);
    else if (was === "busy") this.busy(row);
    else if (was === "talk") this.talk(row);
    else this.row();

    this.notice(row);
    // the small things hands do on their own
    if (!this.quiet) {
      const still = !this.going, busy = this.state === "talk" ? 0.25 : this.state === "busy" ? 0.5 : 1;
      if (!this.gaze && !this.swing && this.happens((still ? h.scan * this.lull : h.scanGo) * busy)) this.glance(row);
      if (this.state !== "busy" && this.state !== "talk" && t >= this.hopTill && this.happens((h.hop * (this.going ? 1.4 : 0.8)) / 60)) this.hopTill = t + 0.1 + (r() < 0.3 ? 0.1 : 0);
      if (this.happens(h.notch / 60)) b.zoomTo(b.zoom * CAMERA.perNotch ** Math.round(Math.log(this.about(h.back, 0.2) / b.zoom) / Math.log(CAMERA.perNotch)));
      if (this.state === "stand" && this.till - t > 1 && this.happens(h.step * this.lull)) this.going = true, (this.stick = this.thumb ? (r() - 0.5) * 6 : Math.round(r() * 8) * (Math.PI / 4)), (this.checkAt = t + this.about(0.28, 0.4));
      if (this.state === "stand" && this.going && t >= this.checkAt) this.halt();
    }
    this.eye(row);
    this.feet();
  }
  /** Somebody asked them to go there: off they go, their own way, and stand about once they are. False when they are busy with somebody or out on the water, or there is no way. */
  send(row: Float32Array, to: Point, near = 0.8): boolean {
    const { body: b, t } = this;
    if (b.talk || b.aboard || this.state === "talk" || this.state === "row") return false;
    const was = this.goal;
    this.goal = { x: to.x, y: to.y, slot: 0, kind: 0, r: near, d: Math.hypot(to.x - b.x, to.y - b.y), at: t, since: t, moves: false, tries: 2 };
    if (!this.route(this.goal, true)) return (this.goal = was), was && this.route(was), false;
    this.press = null;
    this.quitAt = Infinity;
    this.set(row);
    return true;
  }
  /** Would they speak to them? The same question as at arm's length, asked of the one verb the T key has. */
  private offer1(row: Float32Array, kind: number): boolean {
    this.standing(row, this.a, PSI);
    const no = actNo(kind, 1);
    for (let k = 0; k < PSI; k++) this.a[k] = ACT_PSI[(no - 1) * PSI + k] * 2.2;
    return this.r() < odds((this.h.does + SPOKEN + 1.25 * this.bent("do", acts.at(this.a))) / this.h.heat);
  }
  /** Something new has come into view: the eye goes to it, and sometimes the feet after. */
  private notice(row: Float32Array): void {
    const { h, r, t } = this;
    for (let i = 0; i < row[T.n]; i++) {
      const q = HEAD + i * SIZE, slot = row[q + O.slot], g = groupOf(row[q + O.kind]);
      if (g !== G.moment && g !== G.villager && g !== G.person && g !== G.animal) continue;
      const last = this.known.get(slot);
      if (Math.abs(row[q + O.screen]) > 0.82 || row[q + O.distM] > 40) continue;
      this.known.set(slot, t);
      if ((last !== undefined && t - last < 25) || t < this.caughtAt || this.quiet || (this.state !== "stand" && this.state !== "go")) continue;
      const u = this.bent("eye", this.describe(row, i));
      if (r() > odds(Math.log(h.caught / (1 - h.caught)) + u + (g === G.moment ? 0.7 : g === G.animal ? -1 : 0))) continue;
      this.caughtAt = t + 2 + 3 * r();
      if (!this.swing && this.gaze?.what !== "way") this.look({ what: "thing", slot, tol: 0.14, stay: this.about(h.rest1, 0.5), back: r() < h.home });
      const go = this.bent("go", this.describe(row, i)) + pull[g] - row[q + O.distM] / h.reach;
      if (slot !== this.goal?.slot && r() < odds(go * 1.5 - 1.2)) {
        if (this.state === "stand") this.till = Math.min(this.till, t + this.about(h.rest1, 0.4));
        if (this.choose(row, slot)) this.set(row);
        else this.stand(0.5);
      }
    }
  }
}
