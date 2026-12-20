/**
 * The echo plays: the guess, carried out (section 10.1).
 *
 * There is no second mind for playing. The network that says what this person would do next says it, the point
 * leans it their way, and here it is done. Every half second: where to be in a second, where to look, whether to
 * begin an act and which, and, when there is no goal, where to head.
 *
 * DRAWN, NEVER THE LIKELIEST. Always doing the likeliest thing gives a soulless average: the pauses, the glances
 * and the detours are exactly what would be lost. So everything is drawn from the distribution.
 *
 * WHAT CANNOT BE DONE IS TAKEN OUT FIRST: a way with something standing in it, an act not in reach.
 *
 * A GUESS ABOUT A SECOND FROM NOW, ASKED TWICE A SECOND. Drawing afresh every half second would leave a pause twice
 * as soon as the person does. So a draw replaces what is being done with chance 1/2 (half a second of a one-second
 * question); otherwise the body goes on. How often it does each thing is then the person's own exactly; how long it
 * keeps to one is a little longer than theirs, by x / (1 - e^-x) where they would change x times a second (docs/MATH.md, 10).
 * For that the question has to be what the body does when the second is over, and the network was asked how far it comes in
 * it. `afterwards` (heads.ts) turns the one into the other.
 *
 * A GOAL GIVES IT A DIRECTION. Walking on one-second guesses alone is a drunk's walk: small errors add up. While it
 * is headed somewhere, the way there bends the guess (`Net.bend`), and the goal is let go when it is reached, or after
 * the time such goals take.
 *
 * Pure but for the dice, which are handed in.
 */
import { A, ARRIVE_S, B, EYE_OFF, E_AT, E_N, SECTORS, WAYS, afterwards, apartIn, lookedAt, paceOf, placeOf, sameYaw, turnOf, wayOf, yawOf, yawed } from "./heads.js";
import { guess, newGuess, soft, type Guess } from "./guess.js";
import { G, groupOf } from "./kinds.js";
import { Net, Z, type Sight } from "./net.js";
import { SENSE } from "./sense.js";
import type { Skill } from "./skill.js";
import { HEAD, O, SIZE, T, THINGS } from "./tick.js";

/** Seconds between two decisions. */
export const DECIDE_S = 0.5;
/** How far along the way one looks when heading somewhere, metres: what `bend` was taught with. */
export const AHEAD_M = 6;

/** What the host knows of the goal it is carrying the body to. */
export interface GoalNow {
  has: boolean;
  /** From the body's heading to the next corner of the way there (drive.ts), or to the goal itself. */
  bearing: number;
  distM: number;
  /** Seconds since it was chosen. */
  age: number;
  reached: boolean;
}
export const noGoal = (): GoalNow => ({ has: false, bearing: 0, distM: 0, age: 0, reached: false });

export interface Command {
  /** Which way to go from the body's heading, and how: 0 stand, 1 walk, 2 run. */
  bearing: number;
  pace: 0 | 1 | 2;
  /** Drawn now; false: it goes on as it was, the way it was going. */
  drew: boolean;
  jump: boolean;
  /** How far the eye turns from here, once, or to which thing (its place in the tick, -1 for none). */
  yaw: number;
  pitch: number;
  lookAt: number;
  /** The same thing's slot, 0 for none: places in a tick change, slots do not. */
  lookSlot: number;
  /** Begin this: the thing's place in the tick and its verb, or null. `pair` is its place among what could be done. */
  act: { thing: number; verb: number; kind: number; slot: number; pair: number } | null;
  /**
   * Head there now: a thing of the tick, or a place seen from the body. `pick` is which of the answers to "where to"
   * was drawn. Headed for somebody, `nearM` is how near this person stands to those they speak with (E), drawn too.
   */
  goal: { thing: number; slot: number; bearing: number; distM: number; pick?: number; nearM?: number } | null;
  /** The goal the host has is to be let go. */
  letGo: boolean;
  /** What was drawn for the body, for "that is not me" and for learning to play better. */
  a: number;
}

const pick = (p: Float32Array, n: number, u: number, from = 0): number => {
  for (let i = 0; i < n; i++) if ((u -= p[from + i]) <= 0) return i;
  // rounding left a crumb: the likeliest
  let m = 0;
  for (let i = 1; i < n; i++) if (p[from + i] > p[from + m]) m = i;
  return m;
};

const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** A way is open when the body can go this far along it in the next second, walking or running, metres. */
const WALK_M = 0.9;
const RUN_M = 2;

/**
 * An echo stands no longer than this, seconds, with nothing to do and not seated: then it sets off, as it does when it is
 * handed the body. Whoever touches nothing for so long is away and is not learned from (5.3), so nothing learned of them can
 * mean a longer stand. It is seldom needed: 8 stands in 32 hours of echoes in the village without a screen. Whoever lets an
 * echo play sees to it, not `Player`: what was measured of it (docs/MATH.md, 10 and 11) was measured without.
 */
export const STANDS_S = SENSE.awayS;
/** How long it has stood after this decision, `was` being how long before it. */
export const standing = (was: number, c: Command, row: Float32Array): number => (c.pace || c.act || row[T.act] > 0 || row[T.seated] > 0 ? 0 : was + DECIDE_S);

export class Player {
  private a = 0;
  private still = 0;
  /** Asked to play: the next thing it does is to set off, if there is a way. */
  private off = false;
  private eye = { slot: 0, yaw: 0, pitch: 0 };
  readonly guess: Guess = newGuess();
  /**
   * For learning to play better while nobody plays (section 11): the person's own answer about the body, goal and all
   * but before any skill (log chances); which ways were open; the chances `a` was drawn from; whether it was drawn in
   * the last decision or the body only went on; and whether it was headed anywhere, which is when a skill may speak.
   */
  readonly person = new Float32Array(A);
  readonly open = new Uint8Array(A);
  readonly scores = new Float32Array(A);
  drew = false;
  headed = false;
  private bend = new Float32Array(A);
  private some = new Float32Array(SECTORS + THINGS);
  private seen = new Float32Array(B);

  constructor(private net: Net, private rand: () => number, public skill: Skill | null = null) {}

  /**
   * The body was just handed over: standing, or (1, 2) already going straight on at this pace. `off`: by somebody who looks
   * on and asked it to play. They stood there to ask, and how long they would have gone on standing is not what they want
   * to see: so it sets off at once, and from then on everything is drawn as ever.
   */
  begin(pace = 0, off = false): void {
    this.off = off && !pace;
    this.a = pace ? 1 + (pace - 1) * WAYS : 0;
    this.still = 0;
    this.eye = { slot: 0, yaw: 0, pitch: 0 };
  }

  /** The answers that are open, by the same odds among themselves. */
  private among(p: Float32Array, n: number, to: (answer: number) => boolean): Float32Array {
    const { some } = this;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += some[i] = !i || to(i) ? p[i] : 0;
    if (!sum) some[0] = sum = 1;
    for (let i = 0; i < n; i++) some[i] /= sum;
    return some;
  }

  /** What they would do now, with no decision made of it. */
  weigh(s: Sight, chi: Float32Array, g: Float32Array | null): Guess {
    return guess(s, chi, g, this.guess);
  }

  /**
   * One decision. `g` is the point's leaning at this moment (null: people in general), `row` the tick it was read from.
   * `may(act pair)` says whether the echo is allowed that act (10.4): what it may not do is not drawn at all.
   * `to(answer)`, when given, says the same of the answers to "where to": whoever walks beside somebody draws among what
   * lies near them (10.2). To stay about is always open.
   */
  decide(row: Float32Array, s: Sight, chi: Float32Array, g: Float32Array | null, goal: GoalNow, may: (pair: number) => boolean = () => true, to?: (answer: number) => boolean): Command {
    const { rand, scores, open } = this, q = guess(s, chi, g, this.guess);
    const out: Command = { bearing: 0, pace: 0, drew: false, jump: false, yaw: 0, pitch: 0, lookAt: -1, lookSlot: 0, act: null, goal: null, letGo: false, a: 0 };

    // ── the body ─────────────────────────────────────────────────────────────
    for (let i = 0; i < A; i++) scores[i] = Math.log(Math.max(1e-9, q.a[i]));
    this.headed = goal.has && !goal.reached;
    if (this.headed) {
      this.net.bend(s.z, goal.bearing, goal.distM, this.bend);
      for (let i = 0; i < A; i++) scores[i] += this.bend[i];
    }
    // what was learned is how far it comes in the second, what is drawn is what it does at the end of it
    soft(scores, 0, A);
    afterwards(scores, row[T.speed]);
    for (let i = 0; i < A; i++) scores[i] = Math.log(Math.max(1e-9, scores[i]));
    this.person.set(scores);
    if (this.skill) this.skill.correct(s.z, goal, scores, row);
    let ways = 0;
    open[0] = 1;
    for (let i = 1; i < A; i++) {
      const w = (i - 1) % WAYS, f = row[T.free + Math.round(w / 2) % 8], f2 = row[T.free + Math.floor(w / 2)];
      open[i] = Math.min(f, f2) >= (i > WAYS ? RUN_M : WALK_M) ? 1 : 0;
      ways += open[i];
    }
    // shut in on every side: let it try any way rather than stand for ever
    for (let i = 1; i < A; i++) if (ways && !open[i]) scores[i] = -30;
    const held = row[T.act] > 0 || row[T.seated] > 0, off = this.off && !held && ways > 0;
    if (off) scores[0] = -30;
    soft(scores, 0, A);
    // going on: the body has turned to the way it drew, which is straight ahead of it now
    this.drew = rand() < DECIDE_S || off || (this.a > 0 && ways > 0 && !open[this.a]);
    // seated or at work, the same question says when to get up: moving off ends it
    const a = (out.a = this.drew ? pick(scores, A, rand()) : this.a);
    this.a = a && 1 + WAYS * (paceOf(a) - 1);
    out.drew = this.drew;
    out.bearing = wayOf(a);
    out.pace = paceOf(a);
    if (a) this.off = false;
    out.jump = !held && rand() < q.jump * DECIDE_S;
    this.still = a ? 0 : this.still + DECIDE_S;

    // ── the eye ──────────────────────────────────────────────────────────────
    // Also asked about a second and answered twice in it. What is drawn is a turn, and a turn is made once: whoever only goes
    // on keeps to the thing the eye is on, or rests it
    this.eye.yaw = this.eye.pitch = 0;
    if (rand() < DECIDE_S) {
      // given the way the body goes: people look where they go (EYE_OFF)
      const eye = this.seen;
      let all = 0;
      for (let i = 0; i < B; i++) all += eye[i] = a ? q.b[i] * Math.exp(-EYE_OFF * Math.abs(wrap(row[T.yawRel] + yawOf(i) - out.bearing))) : q.b[i];
      const c = pick(eye, B, rand() * all), t = turnOf(c, rand(), rand()), now = lookedAt(row, row[T.look]);
      // What is looked at a second on is looked at from where the eye then is: the two guesses are of one thing. So of what lies
      // where the eye turns each is what it goes to with its own chance out of the chance of turning there. Going to a thing
      // is only said when it is a change: resting on it is what `b` says it does
      let u = rand() * yawed(q.b, c), slot = 0;
      for (let i = 0; i < s.n && !slot; i++) {
        const o = HEAD + i * SIZE;
        if (i + 1 !== now && sameYaw(c, wrap(row[o + O.bearing] - row[T.yawRel])) && (u -= q.look[1 + i]) <= 0) slot = row[o + O.slot];
      }
      this.eye = { slot, yaw: t.yaw, pitch: t.pitch };
    }
    out.lookSlot = this.eye.slot;
    out.lookAt = out.lookSlot ? lookedAt(row, out.lookSlot) - 1 : -1;
    out.yaw = this.eye.yaw;
    out.pitch = this.eye.pitch;

    // ── an act, or none ──────────────────────────────────────────────────────
    if (!held && s.pairs) {
      let total = 0;
      for (let k = 0; k < s.pairs; k++) if (may(k)) total += q.rate[k];
      if (rand() < 1 - Math.exp(-DECIDE_S * total)) {
        let u = rand() * total;
        for (let k = 0; k < s.pairs; k++) {
          if (!may(k) || (u -= q.rate[k]) > 0) continue;
          const i = s.pairThing[k], o = HEAD + i * SIZE, bits = row[o + O.verbs];
          let verb = 0, nth = k;
          for (let j = 0; j < k; j++) if (s.pairThing[j] !== i) nth--;
          for (; verb < 8; verb++) if ((bits >> verb) & 1 && nth-- === 0) break;
          out.act = { thing: i, verb, kind: row[o + O.kind], slot: row[o + O.slot], pair: k };
          break;
        }
      }
    }

    // ── where to ─────────────────────────────────────────────────────────────
    if (goal.has && (goal.reached || goal.age > ARRIVE_S)) out.letGo = true;
    // it sets off when it would move anyway, and then it knows where
    if ((!goal.has || out.letGo) && a && !held) {
      const n = pick(to ? this.among(q.goal, SECTORS + s.n, to) : q.goal, SECTORS + s.n, rand());
      if (n >= SECTORS) {
        const o = HEAD + (n - SECTORS) * SIZE, g = groupOf(row[o + O.kind]);
        out.goal = { thing: n - SECTORS, slot: row[o + O.slot], bearing: row[o + O.bearing], distM: row[o + O.distM], pick: n };
        if (g === G.villager || g === G.person) out.goal.nearM = apartIn(pick(q.e, E_N[0], rand(), E_AT[0]), rand());
      } else if (n > 0) {
        const p = placeOf(n);
        out.goal = { thing: -1, slot: 0, bearing: p.bearing + (rand() - 0.5) * 0.7, distM: p.distM * (0.7 + 0.6 * rand()), pick: n };
      }
    }
    return out;
  }
}
void Z;
