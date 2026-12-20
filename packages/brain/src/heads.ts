/**
 * The five questions the network answers about the next moment, and how an answer is read off what then happened
 * (section 6.1). Always a distribution over what could happen, never one number: someone who passes a tree on the
 * left half the time and on the right half the time does not walk through it.
 */
import { DT, HZ, O, HEAD, SIZE, T, THINGS } from "./tick.js";

// ── A. the body, one second from now ────────────────────────────────────────────
/** Ticks until A and B are known. */
export const SOON = HZ;
/** Directions, from straight ahead clockwise. */
export const WAYS = 16;
/** 0 stands; 1..16 walks that way; 17..32 runs that way. */
export const A = 1 + 2 * WAYS;
/** Came less far than this in a second: it stood. Further than that: it ran. Metres. */
export const STOOD_M = 0.25;
export const RAN_M = 2.6;
const TURN = 2 * Math.PI;
const way = (a: number): number => ((Math.round((a / TURN) * WAYS) % WAYS) + WAYS) % WAYS;
/** The class of having come (ahead, right) metres in a second. */
export function classA(ahead: number, right: number): number {
  const d = Math.hypot(ahead, right);
  return d < STOOD_M ? 0 : 1 + way(Math.atan2(right, ahead)) + (d >= RAN_M ? WAYS : 0);
}
/** The direction a class goes, from straight ahead; 0 for standing. */
export const wayOf = (a: number): number => {
  const w = a ? (a - 1) % WAYS : 0;
  return ((w > WAYS / 2 ? w - WAYS : w) * TURN) / WAYS;
};
export const paceOf = (a: number): 0 | 1 | 2 => (a === 0 ? 0 : a <= WAYS ? 1 : 2);

// ── from what was learned to what is drawn ──────────────────────────────────────
/** How a body of the village sets off and stops (`parcelMovement` in @echo/shared): metres a second, and a second of that. */
const WALKS = 1.65;
const SETS_OFF = 7;
const BRAKES = 10;
/** Between a walk and a run, metres a second. */
const RUNS = 2.2;
/**
 * The chances of class 0..32, as they were learned, made into what the body does when the second is OVER. In place.
 *
 * A CLASS SAYS HOW FAR IT CAME, since that is what anybody's record shows without a doubt. Of a body that walks, "came less
 * than STOOD_M" is true only if it stops in the first tenth of the second: later, it has come further. So the chance that was
 * learned is the chance of stopping in that first part, and an echo that draws with it once a second stops an eighth as
 * often as its person. Whoever stops does so at any moment of the second alike: 1 - (1 - p)^(1 / part). It is the same for a
 * body that stands (one that sets off in the last part of it has not come STOOD_M yet) and between walking and running
 * (2.6 m in a second is a run only if it began in the first half of it, from standing in the first tenth). A change begins
 * on a tick, half of one late on average, and LEAST keeps a chance from being made out of noise.
 *
 * The parts of standing follow from how bodies move. Those of running were counted, on 150 invented walkers, and so was how
 * many of those who leave off running stand when the second is over. Of who goes at 1.65 m/s 2.6% are labelled as standing,
 * 19.5% stand a second on, and out of the first this makes 19.6%.
 */
const LEAST = 0.12;
const RUN_OF = { standing: 1 / 9.6, walking: 1 / 1.6, running: 1 / 1.9, stands: 0.28 };
export function afterwards(p: Float32Array, speed: number): void {
  let walk = 0, run = 0;
  for (let i = 1; i <= WAYS; i++) (walk += p[i]), (run += p[i + WAYS]);
  const whole = (c: number, part: number): number => 1 - (1 - Math.min(1 - 1e-7, c)) ** (1 / part);
  let stands: number, runs: number;
  if (speed < STOOD_M) {
    stands = p[0] ** (1 / (1 - STOOD_M / WALKS - WALKS / (2 * SETS_OFF) + DT / 2));
    runs = Math.min(1 - stands, whole(run, RUN_OF.standing));
  } else if (speed < RUNS) {
    stands = whole(p[0], Math.min(1, Math.max(LEAST, STOOD_M / speed - speed / (2 * BRAKES) + DT / 2)));
    runs = Math.min(1 - stands, whole(run, RUN_OF.walking));
  } else {
    runs = Math.min(1 - 1e-7, run) ** (1 / RUN_OF.running);
    stands = Math.max(Math.min(p[0], 1 - runs), (1 - runs) * RUN_OF.stands);
  }
  const w = walk > 0 ? Math.max(0, 1 - stands - runs) / walk : 0, r = run > 0 ? runs / run : 0;
  p[0] = stands;
  for (let i = 1; i <= WAYS; i++) (p[i] *= w), (p[i + WAYS] *= r);
}
/**
 * How much less likely the eye is to come to lie a radian further off the way the body goes, in nats. The body and the eye
 * are asked about apart, as if neither knew of the other; but people look where they go. Drawn apart, the eye of an echo
 * strayed until it looked anywhere at all (1.2 radians off its way on average, a walker 0.5). So the way is drawn first and
 * the eye given the way. One number, learned from 41,504 moments of invented walkers and tried on 15,817 of others: the
 * guess of the eye is 0.07 nats better for it, and the eye lies 0.42 radians off the way a second on, as theirs does.
 */
export const EYE_OFF = 1.2;

/** What it is doing now, said in the same classes: what "goes on as it was" would be. */
export function goingOn(r: Float32Array): number {
  if (r[T.speed] < STOOD_M) return 0;
  const a = Math.hypot(r[T.stepF], r[T.stepR]) > 0.005 ? Math.atan2(r[T.stepR], r[T.stepF]) - r[T.turn] : 0;
  return 1 + way(a) + (r[T.speed] >= RAN_M ? WAYS : 0);
}

// ── B. the eye, one second from now ─────────────────────────────────────────────
const YAW = [-1.4, -0.7, -0.25, -0.06, 0.06, 0.25, 0.7, 1.4];
const PITCH = [-0.15, -0.03, 0.03, 0.15];
export const YAWS = YAW.length + 1;
export const PITCHES = PITCH.length + 1;
export const B = YAWS * PITCHES;
/** The eye stays where it is. */
export const B_STILL = 4 * PITCHES + 2;
const bin = (v: number, e: readonly number[]): number => {
  let i = 0;
  while (i < e.length && v >= e[i]) i++;
  return i;
};
export const classB = (dYaw: number, dPitch: number): number => bin(dYaw, YAW) * PITCHES + bin(dPitch, PITCH);
/** A turn of the eye inside a class: somewhere between its edges, `u` in 0..1. */
export function turnOf(b: number, u: number, v: number): { yaw: number; pitch: number } {
  const span = (i: number, e: readonly number[], far: number, k: number): number => {
    const lo = i === 0 ? -far : e[i - 1], hi = i === e.length ? far : e[i];
    return lo + (hi - lo) * k;
  };
  const y = Math.floor(b / PITCHES), p = b % PITCHES;
  return { yaw: y === 4 ? 0 : span(y, YAW, 2.4, u), pitch: p === 2 ? 0 : span(p, PITCH, 0.4, v) };
}
/** How far a class turns the eye, from the middle of what it covers. */
const YAW_MID = [-1.8, -1.05, -0.475, -0.155, 0, 0.155, 0.475, 1.05, 1.8];
export const yawOf = (b: number): number => YAW_MID[Math.floor(b / PITCHES)];
/** Would a turn of so much fall in class b's yaw? */
export const sameYaw = (b: number, turn: number): boolean => bin(turn, YAW) === Math.floor(b / PITCHES);
/** The chance of class b's yaw, whatever the pitch. */
export function yawed(p: Float32Array, b: number): number {
  const at = Math.floor(b / PITCHES) * PITCHES;
  let s = 0;
  for (let i = 0; i < PITCHES; i++) s += p[at + i];
  return s;
}
/** Which of the things of tick `r` is looked at: its place + 1, or 0 for none of them. */
export function lookedAt(r: Float32Array, slot: number): number {
  if (slot) for (let i = 0; i < r[T.n]; i++) if (r[HEAD + i * SIZE + O.slot] === slot) return i + 1;
  return 0;
}

// ── C. an act, now ──────────────────────────────────────────────────────────────
/** The most (thing, act) pairs weighed in one tick. */
export const PAIRS = 16;
export { DT as C_DT };

// ── D. where it is going, ten seconds to a minute from now ──────────────────────
/** 0 stays about; then eight directions near (6..25 m), then eight directions far. */
export const SECTORS = 17;
export const NEAR_M = 6;
export const FAR_M = 25;
/** A place is judged this long after the moment; an arrival at a thing at any time before. Seconds. */
export const PLACE_S = 30;
export const ARRIVE_S = 60;
export function sectorOf(ahead: number, right: number): number {
  const d = Math.hypot(ahead, right);
  if (d < NEAR_M) return 0;
  const w = ((Math.round((Math.atan2(right, ahead) / TURN) * 8) % 8) + 8) % 8;
  return 1 + w + (d >= FAR_M ? 8 : 0);
}
/** The middle of a sector, from the body: for an echo that means to go there. */
export function placeOf(s: number): { bearing: number; distM: number } {
  if (!s) return { bearing: 0, distM: 0 };
  const w = (s - 1) % 8;
  return { bearing: ((w > 4 ? w - 8 : w) * TURN) / 8, distM: s > 8 ? 40 : 14 };
}
/** Arrived: an act begun at a thing, or this long standing this near to it. */
export const SETTLE_S = 1.5;
export const SETTLE_M = 3.2;

// ── E. with people, once an event ───────────────────────────────────────────────
const APART = [0.8, 1, 1.3, 1.7, 2.2, 2.8, 3.5];
/** Answer times, log-spaced, seconds. */
const WAIT = [0.5, 1, 1.7, 2.8, 4.6, 7.6, 12.5, 20, 35];
export const E_APART = APART.length + 1;
export const E_SIDE = 8;
export const E_WAIT = WAIT.length + 1;
export const E_END = 2;
export const E = E_APART + E_SIDE + E_WAIT + E_END;
/** Where each of the four begins within E. */
export const E_AT = [0, E_APART, E_APART + E_SIDE, E_APART + E_SIDE + E_WAIT] as const;
export const E_N = [E_APART, E_SIDE, E_WAIT, E_END] as const;
export const apartOf = (m: number): number => bin(m, APART);
export const sideOf = (bearing: number): number => ((Math.round((bearing / TURN) * E_SIDE) % E_SIDE) + E_SIDE) % E_SIDE;
export const waitOf = (s: number): number => bin(s, WAIT);
/** A time inside a class of waits, seconds. */
export const waitIn = (c: number, u: number): number => {
  const lo = c === 0 ? 0.25 : WAIT[c - 1], hi = c === WAIT.length ? 60 : WAIT[c];
  return lo * (hi / lo) ** u;
};
/** A distance inside a class of distances, metres. */
export const apartIn = (c: number, u: number): number => {
  const lo = c === 0 ? 0.6 : APART[c - 1], hi = c === APART.length ? 4.5 : APART[c];
  return lo + (hi - lo) * u;
};

// ── how a thing is described to the point ───────────────────────────────────────
/** group (14) + eight plain facts + the kind's random name (8) */
export const CHI = 30;
export { THINGS };
