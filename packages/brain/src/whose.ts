/**
 * Whose is this? (sections 8.2, 11.7, T3, T6): several people's points are asked about the same ticks, and whoever is least
 * surprised by what was done is the likeliest to have done it.
 *
 * Nothing is learned and nobody's name is in here. The same reading serves three questions: whether a day somebody played
 * is known again a day later (T3), whether an echo is still its person after it has learned to walk better (T6), and
 * whose walking an answer file is when the order of the people is shuffled, which must come out at chance.
 *
 * HOW MUCH IS ASKED. Ten ticks a second say nearly the same thing ten times, so the body, the eye and the way are asked
 * once a second. An act that was begun is always asked about, and the moments in which one could have been and none was
 * are asked one in ten and count ten times: the sum is the sum over all of them. Where something changed, which change it
 * was is kept apart (guess.ts says why it is asked that way).
 *
 * WHOSE HANDS. An echo that kept somebody's body for a while wrote into the same record, and it walks as their point says.
 * Where the question is whose echo it is (T6), that is what is asked about; where it is whose day it was (T3), it must be
 * left out, or the point would know itself again: `own`.
 *
 * WHAT LUCK WOULD DO. Where every day has somebody, and names are handed out at random, how often at least so many come
 * out right is counted, not drawn (`byLuck`); and whether all of them together are less surprised by their own days than
 * by one another's is asked of the whole table (`together`), which finds less than counting names can (docs/MATH.md, 9).
 */
import { newEnc, type Enc } from "./encode.js";
import { bitsAct, bitsBody, bitsEye, bitsGoal, bitsPeople, describe, guess, newGuess, whichAct, whichBody, whichEye, whichGoal, type Guess, type Truth } from "./guess.js";
import { CHI } from "./heads.js";
import { rng } from "./kinds.js";
import { GOALS, HELD, Labels, WAITING } from "./labels.js";
import { newSight, type Net, type Sight } from "./net.js";
import { OUT } from "./row.js";
import { ASKED } from "./score.js";
import { HZ, SOURCE, T, THINGS, TICK } from "./tick.js";

type Lean = (zn: Float32Array) => Float32Array | null;
interface Moment {
  row: Float32Array;
  enc: Enc;
  sight: Sight;
  chi: Float32Array;
  on: boolean;
  /** Whether the network has looked at it yet: most moments are never asked about. */
  seen: boolean;
  /** How everybody leans here, one after another: worked out when the first answer about this moment comes, and read again for the next. */
  leans: Float32Array | null;
  leant: boolean;
}
const moment = (): Moment => ({ row: new Float32Array(TICK), enc: newEnc(), sight: newSight(), chi: new Float32Array(THINGS * CHI), on: false, seen: false, leans: null, leant: false });

export class Whose {
  /** Surprise in bits: for each who is asked, a row of the five questions (score.ts ASKED). */
  readonly bits: Float64Array;
  /** The same where something changed: which change it was, given that there was one. */
  readonly changes: Float64Array;
  /** How many moments each question was asked of, and at how many something changed. */
  readonly asked = new Float64Array(ASKED.length);
  readonly changed = new Float64Array(ASKED.length);
  private ring = Array.from({ length: WAITING + 1 }, moment);
  private goals = Array.from({ length: GOALS }, moment);
  private labels: Labels;
  private look: (m: Moment) => Moment;
  private g = newGuess();
  private row = new Float32Array(TICK);
  private n = 0;

  /** With `own`, only what a person did is asked about, and nothing an echo did with their body. */
  constructor(private net: Net, readonly who: readonly Lean[], private own = false) {
    this.bits = new Float64Array(who.length * ASKED.length);
    this.changes = new Float64Array(who.length * ASKED.length);
    const look = (m: Moment): Moment => {
      if (!m.seen) this.net.see(m.enc, m.row, m.sight), describe(m.enc, m.chi), (m.seen = true);
      return m;
    };
    this.look = look;
    // everybody guesses once at a moment, whatever is asked of it
    const ask = (m: Moment, t: Truth, w: number, ...of: readonly (readonly [q: number, bits: (g: Guess, t: Truth) => number, which: ((g: Guess) => number) | null])[]) => {
      for (const [q, , which] of of) (this.asked[q] += w), (this.changed[q] += which ? 1 : 0);
      if (!m.leant) {
        const a = (m.leans ??= new Float32Array(who.length * OUT));
        who.forEach((lean, i) => { const v = lean(m.sight.zn); v ? a.set(v, i * OUT) : a.fill(0, i * OUT, (i + 1) * OUT); });
        m.leant = true;
      }
      for (let i = 0, o = 0; i < who.length; i++, o += ASKED.length) {
        const g = guess(m.sight, m.chi, m.leans!.subarray(i * OUT, (i + 1) * OUT), this.g);
        for (const [q, bits, which] of of) {
          this.bits[o + q] += w * bits(g, t);
          if (which) this.changes[o + q] += which(g);
        }
      }
    };
    this.labels = new Labels({
      soon: (i, t, w) => {
        if (!this.ring[i].on) return;
        const m = look(this.ring[i]), n = m.sight.n;
        ask(m, t, 1, [0, bitsBody, t.a !== w.curA ? (g) => whichBody(g, t, w.curA) : null], [1, bitsEye, t.b !== w.curB || t.look !== w.curLook ? (g) => whichEye(g, t, n, w.curB, w.curLook) : null]);
      },
      act: (i, t) => {
        const m = this.ring[i];
        if ((t.act > 0 || m.on) && look(m).sight.pairs && t.act <= m.sight.pairs) ask(m, t, t.act > 0 ? 1 : HZ, [2, bitsAct, t.act > 0 ? (g) => whichAct(g, t) : null]);
      },
      goal: (j, t) => ask(this.goals[j], t, 1, [3, bitsGoal, t.goal > 0 ? (g) => whichGoal(g, t, this.goals[j].sight.n) : null]),
      people: (i, t) => ask(look(this.ring[i]), t, 1, [4, bitsPeople, (g) => bitsPeople(g, t)]),
      hold: (i) => put(look(this.ring[i]), this.ring[HELD]),
    });
  }

  /** One tick of what somebody, or somebody's echo, did. */
  step(r: Float32Array): void {
    const { row } = this;
    row.set(r);
    // whoever's hand it was, it is the one being asked about, unless only a person's own is
    if (row[T.source] === SOURCE.echo) row[T.source] = this.own ? SOURCE.away : SOURCE.person;
    const { at, goal } = this.labels.push(row), m = this.ring[at];
    (m.on = this.n++ % HZ === 0), (m.seen = m.leant = false);
    m.row.set(row);
    this.labels.hist.encode(row, m.enc);
    if (goal >= 0) put(this.look(m), this.goals[goal]);
  }

  /** All five together, for one of them: bits. With `changes`, only where something changed. */
  total(i: number, changes = false): number {
    const from = changes ? this.changes : this.bits;
    let s = 0;
    for (let q = 0; q < ASKED.length; q++) s += from[i * ASKED.length + q];
    return s;
  }
  /** Who is least surprised, and by how many bits less than the next. */
  best(): { who: number; by: number } {
    let a = 0, b = -1;
    for (let i = 1; i < this.who.length; i++) {
      const t = this.total(i);
      if (t < this.total(a)) (b = a), (a = i);
      else if (b < 0 || t < this.total(b)) b = i;
    }
    return { who: a, by: b < 0 ? 0 : this.total(b) - this.total(a) };
  }
}

/**
 * Every day has picked the one it fits best (`picked`), and the names are then handed out at random: how often do at least
 * `right` of them come out right? Exactly: ways to put rooks on a board. Ten coins of one in ten say half as much.
 */
export function byLuck(picked: readonly number[], right: number): number {
  const n = picked.length, many = new Map<number, number>();
  if (right < 1) return 1;
  for (const p of picked) many.set(p, (many.get(p) ?? 0) + 1);
  let e = [1], s = 0;
  for (const m of many.values()) e = Array.from({ length: e.length + 1 }, (_, j) => (e[j] ?? 0) + (j ? e[j - 1] * m : 0));
  // how often a given j of them are all right, added up over all j; then how often at least so many are
  for (let j = 1, all = 1, c = 1; j < e.length; j++) {
    all /= n - j + 1;
    if (j > right) c *= -(j - 1) / (j - right);
    if (j >= right) s += c * e[j] * all;
  }
  return Math.max(0, Math.min(1, s));
}

/**
 * `table[i][j]`: how surprised the point of j was by the day of i, in bits. How often, when the days are handed round at
 * random, all of them together are as little surprised as they are by their own: out of `draws` ways to hand them round.
 */
export function together(table: readonly (readonly number[])[], draws = 20000, rand = rng(1)): number {
  const n = table.length, at = table.map((_, i) => i), own = at.reduce((s, i) => s + table[i][i], 0);
  let as = 1;
  for (let d = 0; d < draws; d++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [at[i], at[j]] = [at[j], at[i]];
    }
    let s = 0;
    for (let i = 0; i < n; i++) s += table[i][at[i]];
    if (s <= own + 1e-9) as++;
  }
  return as / (draws + 1);
}

const put = (a: Moment, b: Moment): void => {
  const s = a.sight, d = b.sight;
  d.z.set(s.z), d.zn.set(s.zn), d.tok.set(s.tok), (d.n = s.n), d.a.set(s.a), (d.jump = s.jump), d.b.set(s.b), d.look.set(s.look);
  (d.pairs = s.pairs), d.rate.set(s.rate), d.pairThing.set(s.pairThing), d.pairAct.set(s.pairAct), d.goal.set(s.goal), d.e.set(s.e);
  b.chi.set(a.chi);
  (b.on = a.on), (b.seen = true), (b.leant = false);
};
