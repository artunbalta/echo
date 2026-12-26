/**
 * A body its echo plays as it has learned its person (DECISIONS C119), in the room's own village.
 *
 * WHAT THIS CHANGES OF C104. There the body walks its person's own way back. Here it goes where they would go: the same
 * `Echo` the page has for "let it play" is asked twice a second what somebody who leans like this would do now, and the
 * body does it ten times a second. It walks by the page's own rules (`stepMover`, the ground, the walls, whoever stands
 * in the way) in the village every page works out for itself (`@echo/sim`, from the seed and the world's clock), so it
 * may go anywhere a person could, and nowhere else. Everything else of C104 stays: it has the body for as long as a
 * keeping lasts, its person takes it back where it got to, and nothing it does is theirs.
 *
 * WHAT IT MAY DO (the owner's document, 10.4). Walk, stand, look, sit, and the few acts that leave nothing behind and are
 * done to nobody (`FREE`): as the network draws them. What leaves a mark: at the moments of C104 and no others, by the
 * person's own brief, exactly as C103 has it; the network is not asked. Talking: exactly as C109 has it, and it never
 * speaks first. Money, parcels and accounts are not in this village at all.
 *
 * WHAT IT SEES OF ANYBODY ELSE is where they stand, from where it stands (14): somebody's body is in here as a place
 * (`Stood`) and as nothing more: no name, no look, no line said.
 *
 * WITH PEOPLE (10.3). It comes as near as its person does (the driver's). Spoken to, it goes on for as long as noticing
 * takes, stops, turns, and answers when its person would have (`Echo.answers`) and typing the line is done, whichever
 * is later; the talk is over when it walks off as they would, or the other does. Where it may not answer it does the
 * same and says nothing.
 *
 * ONE VILLAGE TO A ROOM, AND ONLY WHILE SOMEBODY IS PLAYED IN IT (`Home`). The ground is the process's and shared; a
 * village is people on their day plans, which nobody moves: opening one takes milliseconds. Its tick is a tenth of a
 * second of the world's clock whatever the room's own timer does, and between two ticks a body is where a body
 * between them would be (`pose`).
 *
 * THE FRAME. The room speaks planet-local metres with y to the north and three's yaw; the village in here has y to the
 * south (`flip`). Points and headings cross once, coming in and going out.
 *
 * IT DOES NOT KNOW WHO IS WATCHING (C105): nothing in here takes a watcher, and what the room tells one is read.
 */
import { BENCH, WORLD_EPOCH, alongBench, timeOfDay, visitorName, worldClock, worldDayIndex, type MomentKind } from "@echo/planet";
import { Echo, SOURCE, STANDS_S, Skill, TICK, kindNo, standing } from "@echo/brain";
import { BODY_M, Body, FREE, TICK_S, TILE_M, Village, flip, handsOf, wrap, type Ground, type Point } from "@echo/sim";
import { parcelMovement, readPose, type AwayEntry, type PoseMsg, type Recap, type StandInCall } from "@echo/shared";

import { decide, meetable, note, takesS, type EchoBody } from "./echoBody.js";
import type { Lent } from "./mind.js";
import { Story } from "./recap.js";

const CLOCK = worldClock(WORLD_EPOCH);
const TICK_MS = TICK_S * 1000;
/** A process held up makes good this many ticks at once; what is past that is let go, and the village goes on from now. */
const BEHIND = 5;
/** A ground is drawn up again when the one there is is this many world days old: a real day. In between nothing of it changes. */
const GROUND_DAYS = 120;
/** Left where there is no floor (in a house, inside the stall), it walks out to the nearest there is, no further than this, metres. */
const OUT_M = 6;
const WALK_MPS = parcelMovement(TILE_M).walk * TILE_M;
/** Slower than this it was about to stand, and faster than that it ran, metres a second (`beside.ts`, on the page). */
const GOES_MPS = 0.5;
const RUNS_MPS = 2.6;

const STILL = { x: 0, y: 0 };
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Seconds until somebody spoken to has noticed. */
const NOTICE_S = [0.5, 1.6] as const;
/** Where it may not answer, it looks at whoever spoke for as long as its person would have waited, and no longer than this, seconds. */
const SILENT_S = 12;
/** An answer its person would have waited longer for is given by then: the one who asked still has the talk open (25 s). */
const ANSWER_MOST_S = 22;
/**
 * After its own line (C110), and where it has none for them, it stays turned to them this long at least, seconds. Then it goes when its person would; but the
 * network has never seen somebody go unanswered, and says "stand" for as long as one likes: whoever nobody says anything
 * to walks on after a while, never the same one.
 */
const STAY_S = 2.5;
const QUIET_S = [8, 30] as const;
/** Getting to a moment it may do something at: no longer than this, seconds (C104). */
const GO_S = 40;
/** Wanting to go for this long, seconds, and not this far from where it began, metres: stuck (`play.ts`, on the page). */
const STUCK_S = 2;
const STUCK_M = 0.5;

// ── everybody else ───────────────────────────────────────────────────────────

/** Somebody else's body, as this village has it: a place taken up. It does nothing by itself, and nothing more of it is known. */
export class Stood extends Body {
  private on: { bench: number; along: number } | null = null;
  private sits = false;
  override tick(): void {}
  override after(): void {}
  override seatedOn(): { bench: number; along: number } | null {
    return this.on;
  }
  stand(x: number, y: number, sits: boolean): void {
    if (x === this.x && y === this.y && sits === this.sits) return;
    this.x = x;
    this.y = y;
    this.sits = sits;
    this.on = sits ? benchAt(this.ground, x, y) : null;
  }
}
/** The bench somebody sits on here, and where along it, so that nobody sits down in their lap. */
function benchAt(g: Ground, x: number, y: number): { bench: number; along: number } | null {
  const bench = g.plan.benches.findIndex((b) => {
    const a = alongBench(b, { x, y: flip(y) });
    return a.off < 0.3 && Math.abs(a.along) <= BENCH.lengthM / 2;
  });
  return bench < 0 ? null : { bench, along: alongBench(g.plan.benches[bench], { x, y: flip(y) }).along };
}

/** A body in the room, as the room's own step knows it. */
export interface Present {
  id?: string;
  x: number;
  y: number;
  activity: string;
  here?: boolean;
  echo: EchoBody | null;
}

// ── the village they are in ──────────────────────────────────────────────────

const groundDays = new Map<string, number>();
/** The day the ground of this cell is drawn up for: the same for every room of this process, so there is one. */
export function groundDay(cell: string, now: number): number {
  const today = worldDayIndex(CLOCK, now), had = groundDays.get(cell);
  if (had !== undefined && Math.abs(today - had) < GROUND_DAYS) return had;
  groundDays.set(cell, today);
  return today;
}

/** Draw up the ground of these villages now, rather than when the first echo is given a body: half a second each. */
export function warm(cells: readonly string[], now = Date.now()): void {
  for (const cell of cells) {
    const v = new Village({ cell, day: groundDay(cell, now) }), { x, y } = v.ground.arrival;
    // the first question about the water is the dear one
    v.ground.waterM(x, y);
  }
}

/** The room's village, there while an echo plays a body in it. */
export class Home {
  readonly village: Village;
  private at: number;
  private others = new Map<string, Stood>();
  private played = new Map<string, Played>();

  /** `look`: what a body in the room is named by (`Walker.lookSeed`), for the story their person is told and for nothing else. */
  constructor(cell: string, now: number, private look: (id: string) => string | null = () => null) {
    this.village = new Village({ cell, day: groundDay(cell, now), hour: timeOfDay(CLOCK, now) * 24 });
    this.at = now;
    this.settle(now);
  }

  get empty(): boolean {
    return this.played.size === 0;
  }

  /** The village as it is at this moment on every page: the same day, the same minute of it. */
  private settle(now: number): void {
    const v = this.village, day = worldDayIndex(CLOCK, now);
    // a new day is begun by the village's own midnight
    if (v.day !== day) (v.day = day - 1), (v.hour01 = 1), v.tick();
    v.hour01 = timeOfDay(CLOCK, now);
  }

  /** Everybody else where they are now, and the village on to `now`: the same whether the room asks often or seldom. */
  advance(present: Iterable<Present>, now: number): void {
    const gone = new Set(this.others.keys());
    for (const w of present) {
      if (!w.id || w.echo?.play || w.here === false || w.activity === "row") continue;
      gone.delete(w.id);
      let s = this.others.get(w.id);
      if (!s) {
        s = new Stood(this.village, refOf(w.id), { x: w.x, y: flip(w.y), moments: false });
        this.village.bodies.push(s);
        this.others.set(w.id, s);
      }
      s.stand(w.x, flip(w.y), w.activity === "sit");
    }
    for (const id of gone) {
      this.village.leave(this.others.get(id)!);
      this.others.delete(id);
    }
    for (let n = 0; n < BEHIND && now - this.at >= TICK_MS; n++) {
      this.at += TICK_MS;
      this.village.tick();
      for (const p of this.played.values()) p.tick(this.at);
    }
    if (now - this.at >= TICK_MS) (this.at = now), this.settle(now);
  }

  /** How far between the last tick and the next it is at `now`, 0..1; below 0 it was before the last one. */
  between(now: number): number {
    return Math.max(-1, Math.min(1, (now - this.at) / TICK_MS));
  }

  /** What somebody in here goes by in this copy (C107), by their name in the village. For `Story`: no echo asks. */
  nameOf(ref: string): string | null {
    const { villagers, ground } = this.village, seed = ref.startsWith(PEOPLE) ? this.look(ref.slice(PEOPLE.length)) : null;
    const n = seed ? visitorName(ground.settlement.culture, seed) : villagers.find((v) => v.ref === ref)?.person;
    return n ? `${n.given} ${n.family}` : null;
  }

  /** A body in here by the room's handle, whoever moves it. */
  who(id: string): Body | null {
    return this.others.get(id) ?? this.played.get(id)?.body ?? null;
  }

  /**
   * The body, taken over where it stands, to be played from now on as somebody who leans like `mind`. Null where it can
   * be played nowhere near: the old walking is left to it then.
   */
  enter(id: string, at: PoseMsg, mind: Lent, keeping: EchoBody, rand: () => number): Played | null {
    const was = this.others.get(id);
    if (was) this.village.leave(was), this.others.delete(id);
    const out = this.wayOut({ x: at.x, y: flip(at.y) }, rand);
    if (!out) return null;
    const p = new Played(this, id, at, out, mind, keeping, rand);
    this.played.set(id, p);
    return p;
  }

  leave(id: string): void {
    const p = this.played.get(id);
    if (!p) return;
    this.played.delete(id);
    this.village.leave(p.body);
  }

  /** Something in here went wrong: nobody is played in it any more, and the log says what it was. The room lets it go. */
  failed(err: unknown): void {
    console.warn(`[echo] the village on ${this.village.cell} failed the echoes playing in it; they walk the old way: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
    this.played.clear();
  }

  /** From where there is no floor to where there is: nothing to walk where there is one, and null where none is near. */
  private wayOut(p: Point, rand: () => number): Point[] | null {
    const v = this.village, g = v.ground, floor = (x: number, y: number) => v.open(x, y) && g.walkable(x, y) && !g.solid(x, y, BODY_M);
    // nobody gets out of what they stand in by walking (`stepMover`): a shoulder in the wall is enough
    if (g.walkable(p.x, p.y) && !g.solid(p.x, p.y, BODY_M)) return [];
    for (const q of g.plan.plots) {
      const c = Math.cos(q.facing), s = Math.sin(q.facing), dx = p.x - q.x, dy = flip(p.y) - q.y, ahead = dx * c + dy * s, aside = dy * c - dx * s;
      if (Math.abs(ahead) > q.depthM / 2 + 0.4 || Math.abs(aside) > q.widthM / 2 + 0.4) continue;
      // in a house: out by the door
      const at = (d: number): Point => ({ x: q.x + c * d, y: flip(q.y + s * d) }), step = at(q.depthM / 2 + 0.75);
      if (g.walkable(step.x, step.y)) return [at(q.depthM / 2 - 0.4), step];
    }
    let best: Point | null = null, top = OUT_M;
    for (let d = 0.25; d < top; d += 0.25)
      for (let k = 0, n = Math.ceil(d * 12), a0 = rand() * 2 * Math.PI; k < n; k++) {
        const a = a0 + (k / n) * 2 * Math.PI, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (floor(x, y)) (best = { x, y }), (top = d);
      }
    return best && [best];
  }
}

const PEOPLE = "person:";
const refOf = (id: string): string => PEOPLE + id;

// ── a body, played ───────────────────────────────────────────────────────────

/** Where the body is at a tick, ground frame, and what it is seen doing. */
export interface At extends Point {
  heading: number;
  speed: number;
  activity: PoseMsg["activity"];
}
/** The page's own word for what a body is doing (`othersLayer.activityOf`). */
export const seen = (b: Body): At => ({
  x: b.x,
  y: b.y,
  heading: b.heading,
  speed: b.speed,
  activity: b.acting?.arrived && b.acting.seat ? "sit" : b.acting || b.mover.state === "activity" ? "work" : b.speed > 0.1 ? "walk" : "stand",
});

/** A moment it may do something at: what it goes to do there. */
interface Errand {
  ref: string;
  kind: MomentKind;
  call: StandInCall;
  /** Ticks left to get there. */
  left: number;
  begun: boolean;
}
/** Somebody has spoken to it. Times in ticks. */
interface Heard {
  who: string;
  /** Until it has noticed. */
  notice: number;
  turned: boolean;
  /** An answer is being made for it: it stands there until it is said, or there is none. */
  answering: boolean;
  /** Its person would have answered by now. */
  waited: boolean;
  /** It has said something to them. */
  spoke: boolean;
  since: number;
  stay: number;
  /** With nobody saying anything for this long it is over. */
  quiet: number;
}

const PERSON = kindNo("person");

export class Played {
  readonly body: Body;
  private echo: Echo;
  private story: Story;
  private row = new Float32Array(TICK);
  /** At the last tick, the one before it and the one before that: a pose is of a moment a little while ago (`advanceKept`). */
  private old: At;
  private was: At;
  private is: At;
  private out: Point[];
  private met = new Set<string>();
  private errands: Errand[] = [];
  private heard: Heard | null = null;
  private way: Point[] = [];
  private wayAt = -99;
  private n = 0;
  private held = { x: 0, y: 0, ticks: 0 };
  /** How long it has stood, seconds, and how long it may this time: drawn, since a body that always set off after the same time would be known by it. */
  private stood = 0;
  private may: number;
  private now = 0;

  constructor(private home: Home, readonly id: string, at: PoseMsg, out: Point[], private mind: Lent, private keeping: EchoBody, private rand: () => number) {
    const x = at.x, y = flip(at.y), heading = wrap(Math.PI / 2 - at.yaw), b = (this.body = home.village.body({ ref: refOf(id), x, y, heading, seed: keeping.seed, source: SOURCE.echo, moments: meetable }));
    this.out = out;
    // what it was in the middle of goes on: a body does not stop dead because somebody else has it now
    const v = out.length ? 0 : at.speed, dir = { x: Math.cos(heading), y: Math.sin(heading), run: v > RUNS_MPS };
    if (v > 0.1) b.mover = { ...b.mover, state: dir.run ? "run" : "walk", vx: (dir.x * v) / TILE_M, vy: (dir.y * v) / TILE_M };
    this.echo = new Echo({ net: mind.net, lean: (zn) => this.mind.copy.lean(zn), skill: mind.skill && new Skill(mind.skill), rand }, handsOf(b), (pair, s) => FREE.has(s.pairAct[pair]));
    this.echo.begin(v > GOES_MPS ? dir : undefined);
    this.may = this.stands();
    this.story = new Story(home.village, b, this.echo, this.row, rand, (ref) => home.nameOf(ref));
    this.old = this.was = this.is = seen(b);
  }

  /** What it has done so far, as its person is told it on coming back (recap.ts). */
  recap(): Recap {
    return this.story.tell();
  }

  /** A newer copy of the same point, for the same network: it goes on by that one. False when it is for another. */
  takes(mind: Lent): boolean {
    if (mind.net !== this.mind.net) return false;
    this.mind = mind;
    return true;
  }

  /** The body at `now`, in the room's own frame, through the door every page's pose comes in by. */
  pose(now: number): PoseMsg {
    const t = this.home.between(now), k = t < 0 ? t + 1 : t, [a, b] = t < 0 ? [this.old, this.was] : [this.was, this.is], far = dist(a, b) > 0.6 || (a.activity === "sit") !== (b.activity === "sit");
    const q = far ? 1 : k, turn = wrap(b.heading - a.heading), mix = (p: number, r: number) => (p === r ? r : p + (r - p) * q);
    const p = readPose({ x: mix(a.x, b.x), y: flip(mix(a.y, b.y)), yaw: Math.PI / 2 - (a.heading + turn * q), speed: mix(a.speed, b.speed), activity: q < 0.5 ? a.activity : b.activity });
    if (!p) throw new Error("a pose that is none");
    return p;
  }

  // ── a tenth of a second, after the village's own ───────────────────────────

  tick(now: number): void {
    const { body: b } = this;
    this.n++;
    this.now = now;
    this.old = this.was;
    this.was = this.is;
    // what happened to it is told by `Story`, from what it does
    b.drain();
    if (this.out.length) return void (this.is = this.leaving());
    this.is = seen(b);
    b.sense(this.row);
    const errand = this.errands[0] ?? null, busy = !!b.acting || !!b.talk || !!this.heard?.turned || errand !== null;
    if (this.stood >= this.may) this.echo.player.begin(0, true), (this.may = this.stands());
    const did = this.echo.tick(this.row, busy);
    if (did) this.stood = busy ? 0 : standing(this.stood, did, this.row);
    this.story.step(now, did, busy);
    this.comes(now);
    if (this.heard && this.listens()) return;
    if (errand) this.attends(errand, now);
    else this.free();
  }

  /** No longer than anybody stands who is there at all (`STANDS_S`), and at least half of that, seconds. */
  private stands(): number {
    return STANDS_S * (1 - this.rand() / 2);
  }

  /** Out of the walls it was left in, at a walk, before it is anybody's to steer. */
  private leaving(): At {
    const { body: b, out } = this, to = out[0], d = dist(to, b), step = WALK_MPS * TICK_S, heading = d > 1e-6 ? Math.atan2(to.y - b.y, to.x - b.x) : b.heading;
    const k = d > step ? step / d : 1;
    b.x += (to.x - b.x) * k;
    b.y += (to.y - b.y) * k;
    b.mover = { ...b.mover, x: b.x / TILE_M, y: b.y / TILE_M, heading, vx: 0, vy: 0 };
    if (d <= step) out.shift();
    return { x: b.x, y: b.y, heading, speed: WALK_MPS, activity: "walk" };
  }

  /** Wanting to go and getting nowhere: it lets go of where it was headed, and chooses anew. */
  private free(): void {
    const { held, body: b } = this;
    if (b.acting || b.talk || !b.asking || dist(b, held) > STUCK_M) return void ((held.x = b.x), (held.y = b.y), (held.ticks = 0));
    if (++held.ticks < STUCK_S / TICK_S) return;
    held.ticks = 0;
    this.echo.driver.begin();
  }

  /** At a walk towards `to`, by the way there is. */
  private towards(to: Point): void {
    const { body: b } = this;
    if (this.n - this.wayAt >= 10 || !this.way.length) (this.way = b.way(to)), (this.wayAt = this.n);
    while (this.way.length > 1 && dist(this.way[0], b) < 0.6) this.way.shift();
    const c = this.way[0], d = c ? dist(c, b) : 0;
    b.want(d > 0.05 ? { x: (c.x - b.x) / d, y: (c.y - b.y) / d } : STILL);
  }

  // ── what leaves a mark: the moments of C104, by the person's own brief (C103) ───

  /** What has come to it and can be done something about: decided as it comes, by the brief and nothing else. */
  private comes(now: number): void {
    for (const o of this.body.moments!.seen) {
      if (o.ax !== o.ax || !o.ref.startsWith("moment:") || this.met.has(o.ref)) continue;
      this.met.add(o.ref);
      const kind = o.id as MomentKind, { call, acts } = decide(this.keeping.brief, kind);
      if (acts) this.errands.push({ ref: o.ref, kind, call, left: GO_S / TICK_S, begun: false });
      else this.story.entry(note(this.keeping, { at: now, kind, ...call }, false), o.ref);
    }
  }

  /** There, and then at it until it is done. What went by before it got there is not told: nothing was done, and nothing was held back. */
  private attends(e: Errand, now: number): void {
    const { body: b } = this, a = b.acting, over = () => void (this.errands.shift(), (this.way = []), this.echo.driver.begin());
    if (e.begun) {
      if (!a || a.ref !== e.ref) return over();
      b.want(STILL);
      // sitting down to something, or listening, is done when it has been long enough
      if (a.verb.holdS === 0 && a.arrived && a.t >= takesS(e.call.call)) b.stop();
      return;
    }
    const o = b.moments!.seen.find((q) => q.ref === e.ref);
    if (!o || e.left-- <= 0) return over();
    // up from where it sat, done with what it was at
    if (a) return a.verb.holdS ? b.want(STILL) : b.stop();
    if (b.near?.ref !== e.ref) return this.towards(o.ax === o.ax ? { x: o.ax, y: o.ay } : o);
    const about = this.story.about(e.ref, e.call.call);
    if (!b.near.verbs.some((v) => v.id === e.call.call) || !b.begin(e.ref, e.call.call)) return over();
    e.begun = true;
    b.want(STILL);
    this.story.entry(note(this.keeping, { at: now, kind: e.kind, ...e.call }, true), e.ref, about);
  }

  // ── spoken to (C109, C110) ─────────────────────────────────────────────────

  /** Somebody said something to it. `answering` when an answer is being made for its person: what was said stays with the room. */
  spokenTo(who: string, answering: boolean): void {
    const h = this.heard;
    this.story.heard(this.now, refOf(who));
    // one at a time: whoever it is typing an answer to comes first
    if (h && h.who !== who && h.answering) return;
    if (h?.who === who) {
      h.answering ||= answering;
      h.since = 0;
      if (this.body.talk && !this.body.talk.awaited) (this.body.talk.awaited = true), (h.waited = false);
      return;
    }
    if (h) this.parted();
    const some = ([a, b]: readonly [number, number]) => Math.round((a + this.rand() * (b - a)) / TICK_S);
    this.heard = { who, notice: some(NOTICE_S), turned: false, answering, waited: false, spoke: false, since: 0, stay: 0, quiet: some(QUIET_S) };
  }
  /** Whether its person would have answered by now: they have looked up, and waited as long as they wait. */
  get wouldAnswer(): boolean {
    return !this.heard || this.heard.waited;
  }
  /** Its line has been said, and is in the log as `entry`: it stays with them a moment, and then as long as its person would. */
  said(who: string, entry: AwayEntry | null = null): void {
    this.story.spoke(this.now, refOf(who), entry);
    if (this.heard?.who !== who) this.parted(), this.spokenTo(who, false);
    const h = this.heard!;
    h.notice = 0;
    h.answering = false;
    h.spoke = true;
    h.since = 0;
    h.stay = STAY_S / TICK_S;
    const them = this.body.talk && this.home.who(who);
    if (them) this.turnsTo(them);
    this.body.answer();
  }
  /** There is nothing to say after all. */
  silent(who: string): void {
    if (this.heard?.who === who) this.heard.answering = false;
  }

  /** As the page turns a standing body, at once: when a talk begins, and with each line of its own. Whoever sits or has their hands full stays as they are. */
  private turnsTo(who: Point): void {
    const { body: b } = this;
    if (!b.acting && b.speed <= 0.08) b.mover = { ...b.mover, heading: Math.atan2(who.y - b.y, who.x - b.x) };
  }

  /** The talk, for a tenth of a second. False while it has not noticed yet, and when there is none any more. */
  private listens(): boolean {
    const h = this.heard!, { body: b, home } = this, who = home.who(h.who);
    if (h.notice > 0) return h.notice--, false;
    // they have gone; or the two are too far apart to talk by now, and it looks round at them for a moment all the same
    if (!who || (h.turned && !b.talk && h.since++ >= STAY_S / TICK_S)) return (this.heard = null), false;
    if (h.turned && !b.talk) return b.want(STILL), true;
    if (!b.talk) {
      if (!b.acting && b.speed > 0.08) return b.want(STILL), true;
      this.turnsTo(who);
      b.talk = { ref: who.ref, kind: PERSON, villager: null, other: who, awaited: !h.spoke, theirsAt: Infinity, turns: 0, walkedIn: true };
      h.turned = true;
      return b.want(STILL), true;
    }
    h.since++;
    h.waited ||= this.echo.answers || h.since >= ANSWER_MOST_S / TICK_S;
    if (h.answering || h.stay > 0 || h.since <= STAY_S / TICK_S) {
      if (h.stay > 0) h.stay--;
      return b.want(STILL), true;
    }
    // from here on it goes when its person would, which ends the talk. And when it has nothing to say to them, or nobody has said
    // anything for long: on with what it was doing
    if (b.talk.awaited ? h.waited || h.since >= SILENT_S / TICK_S : h.since >= h.quiet) this.parted();
    return true;
  }
  private parted(): void {
    const { body: b } = this;
    this.heard = null;
    if (!b.talk) return;
    // whoever sits goes on sitting
    if (b.acting) (b.talk = null), b.sensed.talkOver(true);
    else b.stop();
  }

  // ── the end of it ──────────────────────────────────────────────────────────

  /** It is over: up from where it sits, and out of the village. Returns where it got to, standing. */
  end(): PoseMsg {
    this.parted();
    if (this.body.acting) this.body.stop();
    this.is = this.was = this.old = seen(this.body);
    const at = { ...this.pose(0), speed: 0, activity: "stand" as const };
    this.home.leave(this.id);
    return at;
  }

  /** What a kept body is when it is written out whole, as the tests do: where it is. Never its mind. */
  toJSON(): unknown {
    return { is: this.is, errands: this.errands.length, heard: this.heard !== null };
  }
}
