/**
 * The live loop (section 8.1): ten times a second, first guess, then see, then score, then learn. In that order and
 * no other: a moment is scored before the point has learned anything from it.
 *
 * Only the person's own hand teaches. A tick the echo made, or one with nobody there, is neither learned from nor
 * scored; without that line the echo would learn to copy itself and the person would be gone.
 *
 * Taking the body back from the echo says "I would have done it like this": what they do in the ten seconds after
 * counts double (11.6).
 *
 * Runs in a worker in the browser, and as it is in the village without a screen and in the tests.
 */
import { picture, type Picture } from "./picture.js";
import { Player, type Command, type GoalNow } from "./act.js";
import { Copy, type Compiled, type Probe } from "./compile.js";
import { Copycat } from "./copycat.js";
import { NUM, PLACE, BODY, newEnc, type Enc } from "./encode.js";
import { A, CHI, SECTORS } from "./heads.js";
import { bitsAct, bitsBody, bitsEye, bitsGoal, bitsPeople, whichAct, whichBody, whichEye, whichGoal, describe, guess, newDream, newGuess, teachAct, teachGoal, teachPeople, teachSoon, type Dream, type Guess, type Truth } from "./guess.js";
import { fnv, rng } from "./kinds.js";
import { teachChoice } from "./game.js";
import { GOALS, HELD, Labels, WAITING, type Waiting } from "./labels.js";
import { Net, Z, newSight, type Sight, type Weights } from "./net.js";
import { AT, OUT, PART, Point, type Part, type SavedPoint } from "./point.js";
import { Score, type Asked, type Told } from "./score.js";
import { Skill, type SkillWeights } from "./skill.js";
import { DT, HZ, SOURCE, T, THINGS, TICK, unpack } from "./tick.js";
import { Ways } from "./ways.js";

const TAKEN_BACK_S = 10;
const RAW = BODY + PLACE + THINGS * NUM + THINGS + 1;

interface Moment {
  enc: Enc;
  sight: Sight;
  chi: Float32Array;
  me: Guess;
  general: Guess;
  copy: Guess;
  other: Guess;
}
const moment = (): Moment => ({ enc: newEnc(), sight: newSight(), chi: new Float32Array(THINGS * CHI), me: newGuess(), general: newGuess(), copy: newGuess(), other: newGuess() });

export interface LiveReport {
  /** Version and origin of the shared network: said wherever a number is shown. */
  net: { version: string; from: string; size: number };
  ticks: number;
  seconds: number;
  /** Moments that hold the point, and in how many directions there is evidence. */
  moments: number;
  ways: number;
  /** Along the ways people differ: in how many there is evidence of who they are, and in how many of how they are today (`Place.apart`). Null under a network that tells no days apart. */
  apart: { who: number; today: number } | null;
  asked: Record<Asked, Told>;
  recent: Record<Asked, Told>;
  /** Whether it may be said to know them (`Score.knows`). Never where nobody else's point was there to be beaten. */
  knows: Record<Asked, boolean>;
  curve: { me: Float32Array; general: Float32Array; n: Uint16Array };
  /** This instant: how like each remembered moment it is, how far the point is moving, how well moments like this are known. */
  now: { like: Float32Array; moved: number; sure: number; learning: boolean };
  /**
   * The last guess about the body that has come due: what it had said, what would have been said of anybody, and what
   * was done. Only ever shown after the fact: a guess seen before the act would change the act (C95).
   */
  due: { me: Float32Array; general: Float32Array; did: number } | null;
  picture: Picture | null;
}

/** What a point can still tell of itself when it lies there kept, without its network: how long it has known them, and how well it guessed. */
export type Kept = Pick<LiveReport, "ticks" | "seconds" | "asked" | "recent" | "knows" | "curve">;
/** `against`: somebody else's point was there to be beaten. Without one it may not be said to know anybody. */
const toldBy = (s: Score, ticks: number, against: boolean): Kept => {
  const each = <V>(f: (q: Asked) => V): Record<Asked, V> => ({ body: f("body"), eye: f("eye"), act: f("act"), goal: f("goal"), people: f("people") });
  return { ticks, seconds: ticks * DT, asked: each((q) => s.told(q)), recent: each((q) => s.told(q, true)), knows: each((q) => against && s.knows(q)), curve: s.curve("body") };
};
/** Read out of what `Live.save` made; null of anything else. */
export function toldOf(saved: ArrayBuffer): Kept | null {
  const { head, parts } = unpackParts(saved), s = new Score();
  if (head.kind !== "echo.point/1") return null;
  s.restore(new Float64Array(parts[SCORED].slice(0)));
  return toldBy(s, head.seen, !!head.against);
}

export interface LiveOptions {
  weights: Weights | Net;
  saved?: ArrayBuffer | null;
  /**
   * Somebody else's point, to be compared with, or a copy of one that left its device (compile.ts). Left out, it is the
   * one the network brings along: somebody invented whom it never learned from, until people lend theirs.
   */
  other?: SavedPoint | Compiled | null;
  cap?: number;
  /** How to get there without being stuck (skill.ts), if there is one for this network. */
  skill?: SkillWeights | null;
  /** The dice. */
  rand?: () => number;
  /**
   * False: it guesses and is scored, and stays as it was. For asking what one day says about another: a point that goes
   * on learning on the second day is soon right about whoever that day belongs to, also where the first was somebody else's.
   */
  learns?: boolean;
  /** Keep what each remembered moment looked like, so it can be read again under a new shared network (9.3). */
  raw?: boolean;
  /** Every scored moment: the surprise of the four who guess (me, general, copycat, another), and, where something changed, at which change it was. */
  onScore?(q: Asked, all: Float64Array, which: Float64Array | null, t: number): void;
}

export class Live {
  readonly net: Net;
  point: Point;
  readonly score = new Score();
  private copycat = new Copycat();
  /** How somebody else would lean at a moment. */
  private other: ((zn: Float32Array) => Float32Array) | null;
  private ring = Array.from({ length: WAITING + 1 }, moment);
  private goals = Array.from({ length: GOALS }, moment);
  private labels: Labels;
  private row = new Float32Array(TICK);
  private e = new Float32Array(OUT);
  /** What the guess's own draws would have taught: for how sure a place is. Its dice come from the count of ticks, so the same record gives the same point. */
  private dream = newDream();
  private tmp = new Float32Array(1 + THINGS + 64);
  private raw: Float32Array | null;
  private unfaded = 0;
  private taken = -1e9;
  private lastSource: number = SOURCE.person;
  private moved = 0;
  private learning = false;
  private learns: boolean;
  private due = { me: new Float32Array(A), general: new Float32Array(A), did: -1 };
  /** The moment of the tick that came last. */
  at = 0;
  readonly on: LiveOptions["onScore"];
  /** The same network carried out (act.ts): for when the echo has the body. */
  readonly player: Player;

  constructor(o: LiveOptions) {
    this.net = o.weights instanceof Net ? o.weights : new Net(o.weights);
    this.on = o.onScore;
    this.learns = o.learns ?? true;
    this.player = new Player(this.net, o.rand ?? rng(fnv(String(Date.now()))), o.skill ? new Skill(o.skill) : null);
    this.raw = o.raw ? new Float32Array((o.cap ?? 512) * RAW) : null;
    const ways = Ways.of(this.net);
    this.point = new Point(this.net.hyper, o.cap, ways);
    this.other = this.somebodyElse(o.other === undefined ? this.net.weights.other : o.other, ways);
    if (o.saved) this.restore(o.saved);
    this.labels = new Labels({
      soon: (i, t, m) => this.soon(this.ring[i], t, m),
      act: (i, t, m) => this.act(this.ring[i], t, m),
      goal: (j, t, m) => this.goal(this.goals[j], t, m),
      people: (i, t, m) => this.people(this.ring[i], t, m),
      hold: (i) => copyMoment(this.ring[i], this.ring[HELD]),
    });
  }

  private somebodyElse(o: SavedPoint | Compiled | null | undefined, ways: Ways | null): ((zn: Float32Array) => Float32Array) | null {
    if (o?.net !== this.net.version) return null;
    if ("kind" in o) {
      const copy = new Copy(o, this.net);
      return (zn) => copy.lean(zn);
    }
    const p = Point.of(o, this.net.hyper, undefined, ways);
    return (zn) => (p.ask(zn), p.lean());
  }

  /** One packed tick. */
  tick(d: DataView, at = 0): void {
    unpack(d, at, this.row);
    this.step(this.row);
  }

  /** One tick as a row. It must have been through `pack` and `unpack`, so that a record read again says the same. */
  step(r: Float32Array): void {
    if (r !== this.row) this.row.set(r);
    const src = r[T.source];
    if (this.lastSource === SOURCE.echo && src === SOURCE.person) this.taken = r[T.t];
    this.lastSource = src;
    this.learning = this.learns && src === SOURCE.person;
    this.dream.rand = rng((this.point.seen ^ 0x5bd1e995) >>> 0);
    const { at, goal } = this.labels.push(r);
    this.at = at;
    if (src === SOURCE.away) return;
    const m = this.ring[at];
    this.labels.hist.encode(r, m.enc);
    this.net.see(m.enc, r, m.sight);
    describe(m.enc, m.chi);
    this.point.ask(m.sight.zn);
    guess(m.sight, m.chi, this.point.lean(), m.me);
    if (src !== SOURCE.person) return;
    guess(m.sight, m.chi, null, m.general);
    const w = this.labels.ring[at];
    this.copycat.say(w.curA, w.curB, w.curLook, m.sight, m.copy);
    if (this.other) guess(m.sight, m.chi, this.other(m.sight.zn), m.other);
    if (goal >= 0) copyMoment(m, this.goals[goal]);
    this.point.seen++;
    if (this.learns && ++this.unfaded >= 10 * HZ) this.point.fade(this.unfaded * DT), (this.unfaded = 0);
  }

  private four = new Float64Array(4);
  private fourWhich = new Float64Array(4);
  /** A score belongs to the ten seconds in which its answer came, not to those in which the guess was made: goals are answered up to a minute later. */
  private add(q: number, name: Asked, m: Moment, bits: (g: Guess) => number, which: ((g: Guess) => number) | null): void {
    const at = this.row[T.t];
    const a = this.four, w = this.fourWhich;
    const each = (f: (g: Guess) => number, out: Float64Array): void => {
      out[0] = f(m.me);
      out[1] = f(m.general);
      out[2] = name === "people" ? out[1] : f(m.copy);
      out[3] = this.other ? f(m.other) : out[1];
    };
    each(bits, a);
    if (which) each(which, w);
    this.score.add(q, a, which ? w : null, at);
    this.on?.(name, a, which ? w : null, at);
  }

  private weight(t: number): number {
    return t - this.taken < TAKEN_BACK_S && t >= this.taken ? 2 : 1;
  }
  private push(m: Pick<Moment, "enc" | "sight">, part: Part, w: number): void {
    if (!this.learns) return;
    const { from, to } = PART[part], e = this.e;
    let s = 0;
    for (let c = from; c < to; c++) s += e[c] * e[c];
    this.moved = this.moved * 0.9 + 0.1 * Math.sqrt(s);
    const { at, fresh } = this.point.push(m.sight.zn, e, part, w, this.dream.out);
    if (fresh && this.raw) keepRaw(m.enc, this.raw, at * RAW);
  }

  private soon(m: Moment, t: Truth, w: Waiting): void {
    this.due.me.set(m.me.a), this.due.general.set(m.general.a), (this.due.did = t.a);
    const n = m.sight.n, changeB = t.b !== w.curB || t.look !== w.curLook;
    this.add(0, "body", m, (g) => bitsBody(g, t), t.a !== w.curA ? (g) => whichBody(g, t, w.curA) : null);
    this.add(1, "eye", m, (g) => bitsEye(g, t), changeB ? (g) => whichEye(g, t, n, w.curB, w.curLook) : null);
    this.copycat.soon(w.curA, t.a, w.curB, t.b, w.curLook, t.look, t.jump);
    this.point.ask(m.sight.zn);
    const g = guess(m.sight, m.chi, this.point.lean(AT.a, AT.rate), this.scratch);
    teachSoon(g, t, m.chi, m.sight.n, w.curA, w.curB, w.curLook, this.e, this.tmp, this.dream);
    this.push(m, "body", this.weight(w.t));
  }
  private act(m: Moment, t: Truth, w: Waiting): void {
    if (!m.sight.pairs || t.act > m.sight.pairs) return;
    this.add(2, "act", m, (g) => bitsAct(g, t), t.act > 0 ? (g) => whichAct(g, t) : null);
    this.copycat.act(m.sight, t.act);
    this.point.ask(m.sight.zn);
    const g = guess(m.sight, m.chi, this.point.lean(AT.rate, AT.place), this.scratch);
    if (teachAct(g, m.sight, t, this.e, this.dream)) this.push(m, "act", this.weight(w.t));
  }
  private goal(m: Moment, t: Truth, w: Waiting): void {
    this.add(3, "goal", m, (g) => bitsGoal(g, t), t.goal > 0 ? (g) => whichGoal(g, t, m.sight.n) : null);
    this.copycat.goal(t.goal);
    this.point.ask(m.sight.zn);
    const g = guess(m.sight, m.chi, this.point.lean(AT.place, AT.e), this.scratch);
    teachGoal(g, t, m.chi, m.sight.n, this.e, this.tmp, this.dream);
    this.push(m, "goal", this.weight(w.t));
  }
  private people(m: Moment, t: Truth, w: Waiting): void {
    this.add(4, "people", m, (g) => bitsPeople(g, t), (g) => bitsPeople(g, t));
    this.point.ask(m.sight.zn);
    const g = guess(m.sight, m.chi, this.point.lean(AT.e, OUT), this.scratch);
    teachPeople(g, t, this.e, this.dream);
    this.push(m, "people", this.weight(w.t));
  }
  private scratch = newGuess();

  /** What the last tick looked like, and what they would do next: for an echo that plays (act.ts), and for pictures. */
  get now(): { sight: Sight; me: Guess; chi: Float32Array; row: Float32Array } {
    const m = this.ring[this.at];
    return { sight: m.sight, me: m.me, chi: m.chi, row: this.row };
  }

  /** The echo has the body: what to do for the next half second, from the tick that came last. Teaches nothing. */
  decide(goal: GoalNow, may?: (pair: number) => boolean): Command {
    const m = this.ring[this.at];
    this.point.ask(m.sight.zn);
    return this.player.decide(this.row, m.sight, m.chi, this.point.lean(), goal, may);
  }

  /**
   * "That is not me": away from what the echo did at a moment, twice as hard as a moment teaches (10.4). `a` is the way
   * the body went, `act` the pair it began, `goal` the answer to "where to" it set off for (`Command.goal.pick`).
   */
  notMe(sight: Sight, chi: Float32Array, did: { a?: number; act?: number; goal?: number }): void {
    this.point.ask(sight.zn);
    const g = guess(sight, chi, this.point.lean(), this.scratch), e = this.e;
    if (did.a !== undefined) {
      e.fill(0, AT.a, AT.rate);
      for (let i = 0; i < g.a.length; i++) e[AT.a + i] = 2 * (g.a[i] - (i === did.a ? 1 : 0));
      this.point.push(sight.zn, e, "body");
    }
    if (did.act !== undefined && did.act < sight.pairs) {
      teachAct(g, sight, { a: -1, jump: -1, b: -1, look: -1, act: did.act + 1, goal: -1, e: new Int8Array(4) }, e);
      for (let c = AT.rate; c < AT.place; c++) e[c] *= -2;
      this.point.push(sight.zn, e, "act");
    }
    if (did.goal !== undefined && did.goal < SECTORS + sight.n) {
      teachGoal(g, { a: -1, jump: -1, b: -1, look: -1, act: -1, goal: did.goal, e: new Int8Array(4) }, chi, sight.n, e, this.tmp);
      for (let c = AT.place; c < AT.e; c++) e[c] *= -2;
      this.point.push(sight.zn, e, "goal");
    }
  }

  /**
   * A game's question (game.ts, C134): how fast this person would begin each act on offer at a moment, by their leaning
   * there, in the order of `sight.pairAct`, and all of them together. Teaches nothing and is scored nowhere: a game seals
   * what it makes of this before they choose, and opens it after.
   */
  weigh(sight: Sight, chi: Float32Array): { acts: number[]; rate: number[]; total: number } {
    this.point.ask(sight.zn);
    const g = guess(sight, chi, this.point.lean(), this.scratch), acts: number[] = [], rate: number[] = [];
    for (let k = 0; k < sight.pairs; k++) acts.push(sight.pairAct[k]), rate.push(g.rate[k]);
    return { acts, rate, total: g.total };
  }

  /**
   * What they chose in a game, learned as the village learns an act (`act` above), under the chances the game sealed
   * (game.ts `chances`): `act` the act begun, or 0 for nothing begun within `within` seconds where that was an answer.
   * Only the acts' part of the point moves, and nothing is scored: the game keeps its own count. False where nothing was
   * taught: an act that was not on offer, nothing where it was not an answer, or a point that does not learn.
   */
  chose(enc: Enc, sight: Sight, chi: Float32Array, act: number, within = 0): boolean {
    if (!this.learns || !sight.pairs) return false;
    let y = 0;
    for (let k = 0; k < sight.pairs && act; k++) if (sight.pairAct[k] === act) y = k + 1;
    if (act ? !y : !(within > 0)) return false;
    this.point.ask(sight.zn);
    const g = guess(sight, chi, this.point.lean(AT.rate, AT.place), this.scratch);
    teachChoice(g, sight, y, within, this.e, this.dream);
    this.push({ enc, sight }, "act", 1);
    return true;
  }

  /**
   * Some of the moments the point holds, seen again, from all over them: what a copy is tried on (compile.ts) when there has
   * been no recent past to try it on. None where what they looked like was not kept.
   */
  held(most: number): Probe[] {
    const { raw, point } = this, n = raw ? Math.min(most, point.n) : 0, enc = newEnc(), none = new Float32Array(TICK), out: Probe[] = [];
    for (let i = 0; i < n; i++) {
      const sight = newSight(), chi = new Float32Array(THINGS * CHI);
      readRaw(raw!, Math.floor((i * point.n) / n) * RAW, enc), this.net.see(enc, none, sight), describe(enc, chi);
      out.push({ sight, chi });
    }
    return out;
  }

  /** Idle work: how sure it is, and in how many directions. */
  settle(): void {
    this.point.settle();
  }

  /** Everything there is to show. `draw` adds the network's own picture, which is only worth making while somebody looks. */
  report(draw = false): LiveReport {
    const m = this.ring[this.at];
    this.point.ask(m.sight.zn);
    const sure = this.point.sure(m.sight.zn);
    return {
      net: { version: this.net.version, from: this.net.from, size: this.net.size },
      ...toldBy(this.score, this.point.seen, !!this.other),
      moments: this.point.n,
      ways: this.point.ways,
      apart: this.point.apart,
      now: { like: this.point.k.slice(0, this.point.n), moved: this.moved, sure, learning: this.learning },
      due: this.due.did < 0 ? null : { me: this.due.me.slice(), general: this.due.general.slice(), did: this.due.did },
      picture: draw ? picture(this.net, m.enc.kinds, m.sight.n) : null,
    };
  }

  // ── keeping and going on ──────────────────────────────────────────────────────

  save(): ArrayBuffer {
    const p = this.point.save(this.net.version), sc = this.score.save();
    return packParts({ kind: "echo.point/1", net: this.net.version, n: p.n, cap: p.cap, seen: p.seen, raw: !!this.raw, stays: !!p.stays, against: !!this.other }, [p.z, p.slow, p.every, p.counts, sc, this.raw ? this.raw.slice(0, p.n * RAW) : new Float32Array(0), p.place ?? new Float32Array(0), p.leant ?? new Float32Array(0)]);
  }
  private restore(buf: ArrayBuffer): void {
    const { head, parts } = unpackParts(buf);
    if (head.kind !== "echo.point/1") return;
    const [z, slow, every, counts, sc, raw, place, leant] = parts;
    // how well another network guessed says nothing of this one: what may be said of them is counted anew
    if (head.net === this.net.version) this.score.restore(new Float64Array(sc.slice(0)));
    const saved: SavedPoint = { n: head.n, cap: head.cap, seen: head.seen, net: head.net, z: new Float32Array(z), slow: new Float32Array(slow), every: new Float32Array(every), counts: new Float32Array(counts), ...(place?.byteLength ? { place: new Float32Array(place), leant: new Float32Array(leant), stays: head.stays } : {}) };
    if (this.raw && raw.byteLength) this.raw.set(new Float32Array(raw));
    if (head.net !== this.net.version) {
      // another shared network: the moments are read again through it, or, where they were not kept, nothing is claimed
      if (!raw.byteLength) return;
      const all = new Float32Array(raw), enc = newEnc(), s = newSight(), none = new Float32Array(TICK);
      for (let j = 0; j < saved.n; j++) readRaw(all, j * RAW, enc), this.net.see(enc, none, s), saved.z.set(s.zn, j * Z);
    }
    this.point = Point.of(saved, this.net.hyper, this.point.cap, Ways.of(this.net), head.net === this.net.version);
  }
}

const copyMoment = (a: Moment, b: Moment): void => {
  const s = a.sight, d = b.sight;
  b.enc.body.set(a.enc.body), b.enc.place.set(a.enc.place), b.enc.things.set(a.enc.things), b.enc.kinds.set(a.enc.kinds), (b.enc.n = a.enc.n);
  d.z.set(s.z), d.zn.set(s.zn), d.tok.set(s.tok), (d.n = s.n), d.a.set(s.a), (d.jump = s.jump), d.b.set(s.b), d.look.set(s.look);
  (d.pairs = s.pairs), d.rate.set(s.rate), d.pairThing.set(s.pairThing), d.pairAct.set(s.pairAct), d.goal.set(s.goal), d.e.set(s.e);
  b.chi.set(a.chi);
  for (const k of ["me", "general", "copy", "other"] as const) b[k].goal.set(a[k].goal), b[k].e.set(a[k].e);
};
const keepRaw = (e: Enc, out: Float32Array, o: number): void => {
  out.set(e.body, o);
  out.set(e.place, (o += BODY));
  out.set(e.things, (o += PLACE));
  for (let i = 0; i < THINGS; i++) out[o + THINGS * NUM + i] = e.kinds[i];
  out[o + THINGS * NUM + THINGS] = e.n;
};
const readRaw = (a: Float32Array, o: number, e: Enc): void => {
  e.body.set(a.subarray(o, o + BODY));
  e.place.set(a.subarray(o + BODY, o + BODY + PLACE));
  o += BODY + PLACE;
  e.things.set(a.subarray(o, o + THINGS * NUM));
  for (let i = 0; i < THINGS; i++) e.kinds[i] = a[o + THINGS * NUM + i];
  e.n = a[o + THINGS * NUM + THINGS];
};

/** Where the score stands among the parts of a kept point. */
const SCORED = 4;

/** A small JSON head and some arrays after it, in one buffer. */
export function packParts(head: Record<string, unknown>, parts: readonly (Float32Array | Float64Array | Uint8Array)[]): ArrayBuffer {
  const h = new TextEncoder().encode(JSON.stringify({ ...head, parts: parts.map((p) => p.byteLength) }));
  const start = 8 + Math.ceil(h.length / 8) * 8;
  let size = start;
  for (const p of parts) size += Math.ceil(p.byteLength / 8) * 8;
  const buf = new ArrayBuffer(size), u = new Uint8Array(buf);
  new DataView(buf).setUint32(0, h.length, true);
  u.set(h, 8);
  let o = start;
  for (const p of parts) u.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o), (o += Math.ceil(p.byteLength / 8) * 8);
  return buf;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function unpackParts(buf: ArrayBuffer): { head: any; parts: ArrayBuffer[] } {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  let o = 8 + Math.ceil(n / 8) * 8;
  const parts = (head.parts as number[]).map((b) => {
    const p = buf.slice(o, o + b);
    o += Math.ceil(b / 8) * 8;
    return p;
  });
  return { head, parts };
}
