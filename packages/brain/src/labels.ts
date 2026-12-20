/**
 * What happened next: the truth about a moment, read off the ticks that followed it (section 8.1).
 *
 * A guess made now is about a second from now, or a minute. So every moment waits until its answer is there, and the
 * same reading is used wherever a record is read: live in the browser, when a record is run again, when the shared
 * network is trained, and when a test asks whose record it is. One way of asking "what did they do", one answer.
 *
 * WHAT IS NOT ANSWERED. A window in which the echo held the body, nobody was there, or the record has a gap, has no
 * answer: it is dropped, never guessed at.
 */
import { History } from "./encode.js";
import { ARRIVE_S, PLACE_S, SECTORS, SETTLE_M, SETTLE_S, SOON, apartOf, classA, classB, goingOn, lookedAt, sectorOf, sideOf, waitOf } from "./heads.js";
import { G, actNo, groupOf } from "./kinds.js";
import { HEAD, HZ, O, SIZE, SOURCE, T, TICK } from "./tick.js";
import { newTruth, type Truth } from "./guess.js";

/** Moments that wait a second. */
export const WAITING = SOON + 2;
/** Moments that wait up to a minute, one a second. */
export const GOALS = ARRIVE_S + 4;

export interface Waiting {
  row: Float32Array;
  live: boolean;
  x: number;
  y: number;
  at: number;
  cam: number;
  pitch: number;
  t: number;
  /** What "goes on as it was" would be. */
  curA: number;
  curB: number;
  curLook: number;
  /** Where it was headed if it is not at anything by then. */
  place: number;
}
const waiting = (): Waiting => ({ row: new Float32Array(TICK), live: false, x: 0, y: 0, at: 0, cam: 0, pitch: 0, t: 0, curA: 0, curB: 0, curLook: 0, place: -1 });

export interface Answers {
  /** The body and the eye a second after moment `i` of the ring. */
  soon(i: number, t: Truth, m: Waiting): void;
  /** Whether an act began right after moment `i`. Only asked where one could. */
  act(i: number, t: Truth, m: Waiting): void;
  /** Where goal-moment `j` was headed. */
  goal(j: number, t: Truth, m: Waiting): void;
  /** Something between people, told by the moment `i` before it. */
  people(i: number, t: Truth, m: Waiting): void;
  /** Moment `from` of the ring will be asked about much later: keep what belongs to it under HELD. */
  hold(from: number): void;
  /** It came to something just now (its slot). Told after what waited for it. */
  arrived?(slot: number, r: Float32Array): void;
}
/** The one place of the ring that is not written over: the moment a line began to wait for an answer. */
export const HELD = WAITING;

export class Labels {
  readonly hist = new History();
  readonly ring = Array.from({ length: WAITING + 1 }, waiting);
  readonly goals = Array.from({ length: GOALS }, waiting);
  private n = 0;
  private g = 0;
  private truth = newTruth();
  private pose = { x: 0, y: 0, at: 0, cam: 0, pitch: 0 };
  private settled = false;
  private wasTalking = false;
  private askedAt = -1;
  private clean = 0;

  constructor(private on: Answers) {}

  private empty(): Truth {
    const t = this.truth;
    t.a = t.b = t.jump = t.look = t.act = t.goal = -1;
    t.e.fill(-1);
    return t;
  }
  private displaced(m: Waiting): [number, number] {
    const dx = this.pose.x - m.x, dy = this.pose.y - m.y, c = Math.cos(m.at), s = Math.sin(m.at);
    return [dx * c + dy * s, -dx * s + dy * c];
  }

  /**
   * Take the next tick: first whatever it answers is told (`on`), then the tick itself becomes a moment that waits.
   * Returns its place in the ring, and in the ring of goals when it is one of those (else -1).
   */
  push(r: Float32Array): { at: number; goal: number } {
    const mine = r[T.source] === SOURCE.person;
    const whole = this.hist.push(r);
    if (!whole) this.drop();
    this.hist.pose(this.pose);
    const { ring, goals, pose } = this;
    this.clean = mine ? this.clean + 1 : 0;

    // ── an act, or none, right after the last moment ─────────────────────────
    const last = this.n ? ring[(this.n - 1) % WAITING] : null;
    if (last?.live && mine) {
      let could = false, y = 0, k = 0;
      for (let i = 0; i < last.row[T.n]; i++) {
        const q = HEAD + i * SIZE, bits = last.row[q + O.verbs], kind = last.row[q + O.kind];
        for (let v = 0; v < 8; v++) {
          if (!((bits >> v) & 1) || !actNo(kind, v)) continue;
          could = true;
          k++;
          if (r[T.begunVerb] === v + 1 && r[T.begunSlot] === last.row[q + O.slot]) y = k;
        }
      }
      // an act at something that was not on offer a tick before says nothing about what was
      if (could && (y > 0 || !r[T.begunVerb])) {
        const t = this.empty();
        t.act = y;
        this.on.act((this.n - 1) % WAITING, t, last);
      }
    }

    // ── a second later ───────────────────────────────────────────────────────
    if (this.n >= SOON) {
      const i = (this.n - SOON) % WAITING, m = ring[i];
      if (m.live && this.clean > SOON) {
        const t = this.empty(), [f, s] = this.displaced(m);
        t.a = classA(f, s);
        t.jump = r[T.jump];
        for (let k = 1; k < SOON && !t.jump; k++) t.jump = ring[(this.n - k) % WAITING].row[T.jump];
        t.b = classB(pose.cam - m.cam, pose.pitch - m.pitch);
        t.look = lookedAt(m.row, r[T.look]);
        this.on.soon(i, t, m);
      }
    }

    // ── with people ──────────────────────────────────────────────────────────
    const talking = r[T.talking] > 0;
    const before = this.n >= SOON ? (this.n - SOON) % WAITING : -1;
    if (mine && before >= 0 && ring[before].live) {
      const person = this.nearestPerson(r);
      if (talking && !this.wasTalking && person >= 0) {
        const t = this.empty();
        t.e[0] = apartOf(r[person + O.distM]);
        t.e[1] = sideOf(r[person + O.bearing]);
        this.on.people(before, t, ring[before]);
      }
      if (r[T.ended]) {
        const t = this.empty();
        t.e[3] = r[T.ended] === 1 ? 0 : 1;
        this.on.people(before, t, ring[before]);
      }
    }
    if (r[T.awaited] && this.askedAt < 0) {
      this.askedAt = r[T.t];
      const held = ring[HELD];
      held.live = !!last?.live;
      if (last?.live) Object.assign(held, last, { row: held.row }), held.row.set(last.row), this.on.hold((this.n - 1) % WAITING);
    } else if (!r[T.awaited] && this.askedAt >= 0) {
      // answered, unless the talk ended without one
      if (mine && ring[HELD].live && talking) {
        const t = this.empty();
        t.e[2] = waitOf(r[T.t] - this.askedAt);
        this.on.people(HELD, t, ring[HELD]);
      }
      this.askedAt = -1;
    }
    this.wasTalking = talking;

    // ── where it was headed ──────────────────────────────────────────────────
    const slot = this.arrived(r);
    for (let j = 0; j < GOALS; j++) {
      const m = goals[j];
      if (!m.live) continue;
      if (!mine) {
        m.live = false;
        continue;
      }
      const age = r[T.t] - m.t, [f, s] = this.displaced(m);
      if (m.place < 0 && age >= PLACE_S) m.place = sectorOf(f, s);
      if (slot > 0 && age >= 1) {
        const k = lookedAt(m.row, slot), t = this.empty();
        t.goal = k ? SECTORS + k - 1 : sectorOf(f, s);
        m.live = false;
        this.on.goal(j, t, m);
      } else if (age >= ARRIVE_S) {
        const t = this.empty();
        t.goal = m.place;
        m.live = false;
        this.on.goal(j, t, m);
      }
    }

    if (slot > 0 && mine) this.on.arrived?.(slot, r);

    // ── and now this one waits ───────────────────────────────────────────────
    const at = this.n % WAITING;
    this.keep(ring[at], r, mine);
    let goal = -1;
    if (this.n % HZ === 0) {
      goal = this.g++ % GOALS;
      this.keep(goals[goal], r, mine);
      goals[goal].place = -1;
    }
    this.n++;
    return { at, goal };
  }

  private keep(m: Waiting, r: Float32Array, mine: boolean): void {
    const p = this.pose, n = this.n;
    m.row.set(r);
    m.live = mine;
    m.x = p.x;
    m.y = p.y;
    m.at = p.at;
    m.cam = p.cam;
    m.pitch = p.pitch;
    m.t = r[T.t];
    m.curA = goingOn(r);
    const back = n >= SOON ? this.ring[(n - SOON) % WAITING] : null;
    m.curB = back?.live ? classB(p.cam - back.cam, p.pitch - back.pitch) : classB(0, 0);
    m.curLook = lookedAt(r, r[T.look]);
  }

  private nearestPerson(r: Float32Array): number {
    let best = -1, d = 8;
    for (let i = 0; i < r[T.n]; i++) {
      const q = HEAD + i * SIZE, g = groupOf(r[q + O.kind]);
      if ((g === G.villager || g === G.person || g === G.moment) && r[q + O.distM] < d) (d = r[q + O.distM]), (best = q);
    }
    return best;
  }

  /** The slot of what was reached in this tick, or 0: an act begun at it, or having come to stand by it. */
  private arrived(r: Float32Array): number {
    if (r[T.begunVerb]) return (this.settled = true), r[T.begunSlot];
    if (r[T.stillS] < SETTLE_S) return (this.settled = false), 0;
    if (this.settled) return 0;
    this.settled = true;
    let best = 0, top = SETTLE_M;
    for (let i = 0; i < r[T.n]; i++) {
      const q = HEAD + i * SIZE, g = groupOf(r[q + O.kind]);
      if (g === G.tree || g === G.plant || g === G.rock) continue;
      const d = r[q + O.distM] - (r[q + O.slot] === r[T.look] ? 1 : 0);
      if (d < top) (top = d), (best = r[q + O.slot]);
    }
    return best;
  }

  /** A gap: whatever waited will never be answered. */
  drop(): void {
    for (const m of this.ring) m.live = false;
    for (const m of this.goals) m.live = false;
    this.askedAt = -1;
    this.wasTalking = this.settled = false;
    this.clean = 0;
  }
}
