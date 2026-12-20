/**
 * The villagers' lives, as the page draws them (C121): which stretches it has, which it needs next, and where somebody
 * is in one of them at this very moment.
 *
 * THE PLAN IS ALWAYS THERE. Whoever has no stretch yet, or is too far off for a step to be seen, is where the plan has
 * them, as before any of this; a stretch that comes is drawn from then on. It begins and ends on the plan, so one that
 * was asked for in time is never seen to begin. Only whoever is first asked after in the middle of one (the page has
 * just opened, or they have just come near) is somewhere else in it than on their plan, and goes over to it in a few
 * seconds, at a walk.
 *
 * THE SAME FOR EVERYBODY. Nothing of this page goes into a stretch: the hour and the person are all it is asked with.
 * What somebody does about whoever is looking (stops, turns, steps round, waves) is the layer's, and comes on top.
 *
 * A stretch that does not begin where this page's own plan has that person is another village's: then something is
 * wrong, it says so once, and everybody is left on their plans.
 */
import type { Calibration, SettledParcel } from "@echo/planet";
import { POSE, newStance, poseAt, type Stance, type Stretch } from "@echo/sim/stance";

import type { FromLives, ToLives } from "./host";

/** Near enough for a step to be seen, and far enough to be let go again; metres. */
export const NEAR_M = 70;
export const FAR_M = 82;
/** The next stretch is asked for this long before it begins, ticks. */
const AHEAD = 80;
/** Questions on their way at once: the nearest are asked after first. */
const BUSY = 3;
/** Going over from the plan to a stretch: at this many metres a second, but in no less and no more than so many seconds. */
const OVER_MPS = 0.7;
const OVER_S = { least: 2, most: 6 } as const;

export interface LivesAt {
  seed: string;
  cell: string;
  radiusKm: number;
  calibration: Calibration;
  /** Where the plan has somebody at a tick of the day, ground metres (y south); null for nobody. */
  plan(id: string, tick: number): { x: number; y: number } | null;
}
/** As much of a `Worker` as is used, so that a test can be one. */
export interface LivesWorker {
  postMessage(m: ToLives, transfer?: Transferable[]): void;
  onmessage: ((e: { data: FromLives }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  terminate(): void;
}
const spawn = (): LivesWorker => new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "echo-villagers" }) as unknown as LivesWorker;

interface Somebody {
  now: Stretch | null;
  next: Stretch | null;
  asked: boolean;
  /** The tick that was asked after, and when. */
  tick: number;
  at: number;
  /** Drawn from a stretch in the last frame; and what is left of the way over to it. */
  lived: boolean;
  dx: number;
  dy: number;
  dh: number;
  over: number;
  left: number;
}

export class VillageLives {
  /** What these days go by, for a console and for tests; null while nobody lives by a network. */
  version: string | null = null;
  /** How many stretches came, and the longest anybody was waited for, milliseconds. */
  readonly tally = { came: 0, worstMs: 0 };
  private worker: LivesWorker | null = null;
  private day = -1;
  private ready = false;
  private by = new Map<string, Somebody>();
  private busy = 0;
  private wants: { id: string; tick: number; d: number }[] = [];
  private out = newStance();
  private dt = 0;
  private closed = false;

  constructor(private at: LivesAt, make: () => LivesWorker = spawn) {
    try {
      this.worker = make();
    } catch (e) {
      this.fail(e);
      return;
    }
    this.worker.onmessage = (e) => this.hear(e.data);
    this.worker.onerror = (e) => this.fail(e);
    const { seed, cell, radiusKm, calibration } = at;
    this.worker.postMessage({ kind: "open", seed, cell, radiusKm, calibration });
  }

  /**
   * Who lives here on a day: when it is built, when the day turns and when a conversation has changed something. In the
   * last case whoever still has the plan they had lives their half minute to its end; the rest is asked for again.
   */
  people(v: SettledParcel, day: number): void {
    const same = day === this.day;
    this.day = day;
    this.ready = false;
    this.busy = 0;
    for (const [id, p] of this.by) {
      p.next = null;
      p.asked = false;
      if (!same || !p.now || !this.holds(p.now)) this.by.delete(id);
    }
    const { settlement, plan, spawn: arrival, changes } = v;
    this.worker?.postMessage({ kind: "people", day, village: { settlement, plan, spawn: arrival, changes } });
  }
  /** Does it begin and end where this page's own plan has them? */
  private holds(s: Stretch): boolean {
    for (const k of s.at ? [0, s.n] : []) {
      const w = this.at.plan(s.person, s.from + k);
      if (!w || Math.hypot(w.x - s.at![k * POSE], w.y - s.at![k * POSE + 1]) > 0.05) return false;
    }
    return true;
  }

  /** Once a frame, before anybody is asked after. */
  frame(dt: number): void {
    this.dt = dt;
    this.wants.length = 0;
  }
  /** And after everybody was: the nearest of those who need a stretch are asked for. */
  ask(): void {
    const { wants } = this;
    if (!this.ready || !wants.length || this.busy >= BUSY) return;
    wants.sort((a, b) => a.d - b.d);
    for (const w of wants) {
      if (this.busy >= BUSY) break;
      const p = this.by.get(w.id)!;
      this.busy++;
      p.asked = true;
      p.tick = w.tick;
      p.at = performance.now();
      this.worker!.postMessage({ kind: "ask", day: this.day, person: w.id, tick: w.tick });
    }
  }

  /**
   * Where somebody is, and how, at a tick of the day. `plan` is what their plan says of them now, and `d` how far that is
   * from whoever looks. Null: as the plan says. The answer is good until the next question.
   */
  pose(id: string, tick: number, plan: Readonly<Stance>, d: number): Stance | null {
    if (!this.version) return null;
    let p = this.by.get(id);
    if (!p) {
      if (d > NEAR_M) return null;
      this.by.set(id, (p = { now: null, next: null, asked: false, tick: 0, at: 0, lived: false, dx: 0, dy: 0, dh: 0, over: 1, left: 0 }));
    }
    if (p.now && !has(p.now, tick)) (p.now = p.next && has(p.next, tick) ? p.next : null), (p.next = null);
    const { now } = p, { out } = this;
    if (!p.asked) {
      if (!now) {
        if (d > FAR_M && p.left <= 0) this.by.delete(id);
        else this.wants.push({ id, tick: Math.floor(tick), d });
      } else if (!p.next && d < FAR_M && tick > now.from + now.n - AHEAD) this.wants.push({ id, tick: now.from + now.n, d });
    }
    const was = p.lived;
    p.lived = !!now && poseAt(now, tick, out);
    if (!p.lived) {
      if (p.left <= 0) return null;
      Object.assign(out, plan);
    } else if (!was) {
      // over from where they are drawn, which is their plan and what is left of the last time; nothing at all where a stretch begins
      const k = this.over(p).k;
      p.dx = plan.x + p.dx * k - out.x;
      p.dy = plan.y + p.dy * k - out.y;
      p.dh = turn(plan.heading + p.dh * k - out.heading);
      p.over = p.left = Math.min(OVER_S.most, Math.max(OVER_S.least, Math.hypot(p.dx, p.dy) / OVER_MPS));
    }
    if (p.left <= 0) return out;
    p.left -= this.dt;
    const { k, mps } = this.over(p);
    // whoever is on their feet walks over: the two ways of going added up, faced as they are gone
    if (out.doing === "stand" || out.doing === "walk" || out.doing === "play") {
      const vx = out.mps * Math.cos(out.heading) - p.dx * mps, vy = out.mps * Math.sin(out.heading) - p.dy * mps, v = Math.hypot(vx, vy);
      if (v > 0.15 && out.doing === "stand") out.doing = "walk";
      if (out.doing !== "stand") out.mps = v;
      out.heading += turn(Math.atan2(vy, vx) - out.heading) * Math.min(1, (Math.hypot(p.dx, p.dy) * mps) / 0.35);
    }
    out.x += p.dx * k;
    out.y += p.dy * k;
    out.heading = turn(out.heading + p.dh * k);
    out.look *= 1 - k;
    return out;
  }
  /** How much of the way over is left, and how fast that gets less, a second. */
  private over(p: Somebody): { k: number; mps: number } {
    const u = Math.max(0, p.left / p.over);
    return { k: u * u * (3 - 2 * u), mps: (6 * u * (1 - u)) / p.over };
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.closed = true;
    this.ready = false;
    this.version = null;
    this.by.clear();
  }

  private fail(why: unknown): void {
    if (!this.closed) console.warn("[village] the villagers keep to their plans:", why instanceof Error ? why.message : why);
    this.close();
  }

  private hear(m: FromLives): void {
    if (m.kind === "cannot") return this.fail(m.why);
    // the day turned while this was on its way
    if (m.day !== this.day) return;
    if (m.kind === "ready") {
      this.ready = m.version !== null;
      this.version = m.version;
      return;
    }
    // asked before the village changed: it is answered again
    if (!this.ready) return;
    this.busy = Math.max(0, this.busy - 1);
    const p = this.by.get(m.person);
    if (!p) return;
    p.asked = false;
    this.tally.came++;
    this.tally.worstMs = Math.max(this.tally.worstMs, performance.now() - p.at);
    // somebody nobody knows over there: on their plan, and asked after again in a while
    const s: Stretch = m.stretch ?? { person: m.person, day: m.day, from: p.tick, n: 200, at: null, plain: true };
    if (!this.holds(s)) return this.fail(`${m.person} is not where their plan has them`);
    if (p.now) p.next = s;
    else p.now = s;
  }
}
const has = (s: Stretch, tick: number): boolean => tick >= s.from && tick < s.from + s.n;
const turn = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** A village's people living by the network, or null where this page cannot run it: they then keep to their plans. */
export function openLives(at: LivesAt): VillageLives | null {
  return typeof Worker === "undefined" ? null : new VillageLives(at);
}
