/**
 * The page's side of the brain (C117, C118): lends the sense its buffers, hands them to the worker, and tells whoever
 * draws it how the learning stands.
 *
 *   import { brain } from "@/lib/brain/client";
 *   brain.subscribe((report) => ...)   a `LiveReport` twice a second while the world is open and somebody is learned
 *                                      from, and only then; null when there is nothing (any more)
 *   brain.report                       the last one
 *   brain.state                        off / asking / learning / echo / cannot; `subscribe` is told of a change too
 *   brain.draw(true)                   the page that shows it all is open: four a second, with the network's picture
 *   brain.handOver() / takeBack()      "let it play", and their own hand again; `notNow` says why the first came to
 *                                      nothing
 *   brain.walkBeside(true)             their figure beside them (`companion.ts`), for as long as this page is open;
 *                                      `accompanied` says whether it can be out now
 *   brain.pause(true)                  stop learning: not one tick more is made, here or after a reload, until
 *                                      `again()`; what was learned stays on this device
 *   brain.forget()                     everything learned and recorded here goes; this page learns nothing more until
 *                                      a reload or a new yes
 *   brain.again()                      that new yes, or going on after a stop, pressed on this page
 *   brain.copy()                       a copy of the point to lend to a room (copy.ts; only `lib/lend.ts` asks), or null
 *   brain.notMe(moment, did)           "that is not me", of what the echo did at a moment elsewhere
 *   brain.weigh(moment)                a game's question (C134): how fast each act on offer would begin, by the point
 *   brain.chose(moment, ...)           what was chosen at it, learned as the village learns an act
 *
 * ONE TO A PAGE, because there is one world to a page, and it is nothing at all until the first tick: no worker is
 * started and no network is fetched for somebody who has not said yes.
 *
 * NO COPY OF A TICK STAYS HERE. A buffer is written by the sense, given away to the worker (a transfer, so there is
 * one of it), and given back when it has been read; the pool is as large as the worker is late, and it may be a minute late.
 *
 * IT NEVER STAYS HALF STARTED. Between a yes and the first thing learned lie the worker's code, the network's file and the
 * record, and any of them may be slow or not come. A worker that does not say it is there is started again, for as long
 * as somebody plays. One that breaks, or falls a minute behind, is started again three times, and goes on from what was
 * last kept. A minute of what they do meanwhile is held for it, and after a few seconds `waiting` says so, because a corner
 * that says nothing looks broken. Then, or where there are no workers at all, this machine cannot do it: no more ticks are
 * made, the state says so, and the village goes on.
 */
import { PACKED, pack, type Command, type GoalNow, type LiveReport } from "@echo/brain";

import type { SenseEvent, SenseSession, SenseSink } from "../../game/world/senseLayer";
import type { Question } from "./aside";
import type { Cast } from "./cast";
import type { Did, Made } from "./copy";
import type { Weighed } from "./games";
import type { FromMind, ToMind } from "./mind";
import { seat } from "../ten/seat";
import { brainGoing, eraseBrain, holdsBrain, openStore, PAUSED_KEY, type Networks } from "./store";
import { onWriting, writing } from "./writing";

/**
 * off       a no, or stopped, or erased on this page, or a page where nobody is learned from
 * asking    the question has not been answered: nothing is sensed
 * learning  somebody plays and is learned from
 * echo      their echo has the body; nothing is learned until they take it back
 * cannot    it cannot run here: no worker, or the machine is too slow for it. The village works as it always did
 */
export type BrainState = "off" | "asking" | "learning" | "echo" | "cannot";

/** As much of a `Worker` as is used, so that a test can be one. */
export interface Talks {
  postMessage(m: ToMind, transfer?: Transferable[]): void;
  onmessage: ((e: { data: FromMind }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  terminate(): void;
}

/** Why the body was not to be had: in a boat, in the middle of a talk, or nothing sensed here yet. */
export type NotNow = "boat" | "talk" | "asleep";

/** Whoever can move the body for the echo (`lib/brain/play.ts`), while a world is open. */
export interface Hands {
  /** Null when the body is theirs now, and what they do comes through `command`; else why it is not. */
  begin(): NotNow | null;
  end(): void;
  command(c: Command): void;
}

/** This many ticks on their way is a minute of them. */
const LATE = 600;
/** A worker that does not say it is there: started again after so long, less often each time. Milliseconds, all of these. */
const SILENT_MS = [8000, 15_000, 30_000, 60_000];
/** One that broke, or fell a minute behind: another, after so long; and then it cannot run here. */
const BROKE_MS = [1000, 5000, 15_000];
/** Not ready after so long: it is said that it waits. */
const SLOW_MS = 3000;
export const PATIENCE = { silent: SILENT_MS, broke: BROKE_MS, slow: SLOW_MS };
/** A worker that does not answer when it is told to forget is ended all the same. */
const FORGET_MS = 1500;

const spawnWorker = (): Talks => new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "echo-brain" }) as unknown as Talks;

export class Brain implements SenseSink {
  report: LiveReport | null = null;
  /** The shadow of the point, while the page that shows it all is open. */
  cast: Cast | null = null;
  /** Whether this browser keeps the record from one visit to the next. */
  keeps = true;
  /** There has been a new shared network, and what became of it here (across.ts). */
  networks: Networks | null = null;
  hands: Hands | null = null;
  /** Why the last "let it play" came to nothing, or null. */
  notNow: NotNow | null = null;
  /** Their figure beside them has been asked for, and who does what is decided for it. */
  beside = false;
  figure: ((c: Command) => void) | null = null;

  /** Erased on this page and no new yes since. */
  private erased = false;
  private stopped = false;

  private worker: Talks | null = null;
  /** The worker has the network and the record. */
  private awake = false;
  /** It has been long enough in coming to say so. */
  private slow = false;
  private silences = 0;
  private breaks = 0;
  private watch: ReturnType<typeof setTimeout> | undefined;
  private slowly: ReturnType<typeof setTimeout> | undefined;
  private session: SenseSession | null = null;
  private consent: "unset" | "accepted" | "declined" | null = null;
  private broken = "";
  private playing = false;
  private drawing = false;
  private free: ArrayBuffer[] = [];
  private spare: ArrayBuffer[] = [];
  private lent: ArrayBuffer | null = null;
  private away = 0;
  /** Said while an erasure was going on: the next worker hears it, once the last one's record is gone. */
  private outbox: { m: ToMind; transfer: Transferable[] }[] | null = null;
  private listeners = new Set<(report: LiveReport | null) => void>();
  private hashes: ((h: { hash: string; ticks: number } | null) => void)[] = [];
  private copies: ((made: Made | null) => void)[] = [];
  private moves: ((moved: boolean) => void)[] = [];
  private weighs: ((w: Weighed | null) => void)[] = [];
  private choices: ((taught: boolean) => void)[] = [];
  private forgotten: (() => void) | null = null;
  // the same two objects for every tick
  private message = { kind: "tick" as const, buf: null as unknown as ArrayBuffer };
  private list: Transferable[] = [];

  constructor(private spawn: () => Talks = spawnWorker, private patience = PATIENCE) {
    holdsBrain(() => this.letGo());
    // a no, and not "never asked", which is what an erasure leaves behind
    onWriting(() => writing() === false && this.unwrite());
    try {
      this.stopped = typeof localStorage !== "undefined" && localStorage.getItem(PAUSED_KEY) === "1";
    } catch {
      // a private window: it begins again, and can be stopped again
    }
  }

  /** Nothing is to be sensed: erased here, or they asked it to stop. */
  get closed(): boolean {
    return this.erased || this.stopped;
  }
  /** They asked it to stop, and what it has learned is still here. */
  get paused(): boolean {
    return this.stopped && !this.erased;
  }

  get state(): BrainState {
    if (this.broken) return "cannot";
    if (this.consent === "unset") return "asking";
    if (this.consent !== "accepted" || this.closed) return "off";
    return this.playing ? "echo" : "learning";
  }
  /** Somebody is to be learned from, and the network has not come yet. */
  get waiting(): boolean {
    return this.slow && !this.awake && this.state === "learning";
  }
  /** Why it cannot run here, for a console; "" while it can. */
  get trouble(): string {
    return this.broken;
  }

  subscribe = (fn: (report: LiveReport | null) => void): (() => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  private tell(): void {
    for (const fn of this.listeners) fn(this.report);
  }

  // ── what the sense says ─────────────────────────────────────────────────────────────

  said(consent: "unset" | "accepted" | "declined"): void {
    // a new yes, and not the one this page found when it opened, also takes back an earlier "stop"
    if (consent === "accepted" && this.consent !== null) (this.erased = false), this.remember(false);
    this.consent = consent;
    this.tell();
  }
  private remember(stopped: boolean): void {
    this.stopped = stopped;
    try {
      if (stopped) localStorage.setItem(PAUSED_KEY, "1");
      else localStorage.removeItem(PAUSED_KEY);
    } catch {
      // a private window: it holds for as long as the page does
    }
  }

  /** Stop learning, or go on. What was learned stays: "forget me" is another thing. */
  pause(on: boolean): void {
    if (!on) return this.again();
    if (this.stopped) return;
    this.takeBack();
    this.rest();
    this.remember(true);
    this.tell();
  }
  /** Asked for again on this page: what a stop or an erasure closed is open, with whatever is still on the device. */
  again(): void {
    if (!this.closed) return;
    this.erased = false;
    this.remember(false);
    this.tell();
  }
  /** Somebody looks at it learning, or no longer does. */
  draw(on: boolean): void {
    this.drawing = on;
    this.send({ kind: "draw", on });
  }

  open(session: SenseSession): void {
    this.session = session;
    this.start();
    this.send(this.opening(session));
    this.tell();
  }
  private opening(session: SenseSession): ToMind {
    return { kind: "open", session, writes: writing() === true };
  }

  room(): DataView | null {
    if (this.closed || this.broken || !(this.worker || this.outbox)) return null;
    if (this.away >= LATE) {
      // one that is not here yet may still come: what they do after this minute is not kept, and it goes on from then
      if (this.awake) this.fail("the worker is a minute late");
      return null;
    }
    this.lent = this.free.pop() ?? new ArrayBuffer(PACKED);
    return new DataView(this.lent);
  }
  tick(): void {
    const buf = this.lent;
    if (!buf) return;
    this.lent = null;
    this.away++;
    if (!this.worker) return this.send({ kind: "tick", buf }, [buf]);
    this.message.buf = buf;
    this.list[0] = buf;
    this.worker.postMessage(this.message, this.list);
  }
  event(event: SenseEvent): void {
    this.send({ kind: "event", event });
  }
  rest(): void {
    this.send({ kind: "rest" });
  }

  // ── the echo plays ──────────────────────────────────────────────────────────────────

  /** Let it play. False when it cannot: nobody is learned from here, or the body is not to be had now (`notNow`). */
  handOver(): boolean {
    if (this.playing) return true;
    // one of the ten (C127): a point asked about its own walking would know itself again
    if (this.state !== "learning" || seat()) return false;
    this.notNow = this.awake && this.hands ? this.hands.begin() : "asleep";
    if (this.notNow) return false;
    this.playing = true;
    this.send({ kind: "begin" });
    this.tell();
    return true;
  }
  /** Their own hand again. Also said by the body itself, when a key, the stick or a drag takes it back. */
  takeBack(): void {
    if (!this.playing) return;
    this.playing = false;
    this.hands?.end();
    this.tell();
  }
  /** Ask what to do for the next half second; it comes to `hands.command`. Send the tick first. */
  decide(goal: GoalNow, may: readonly number[]): void {
    this.send({ kind: "decide", goal, may });
  }

  // ── the figure beside them ──────────────────────────────────────────────────────────

  /** There is a point to walk as, and their echo has not got the body: one of it is enough. */
  get canAccompany(): boolean {
    return this.state === "learning" && !!this.report?.moments;
  }
  /** It is asked for, and can be out now. */
  get accompanied(): boolean {
    return this.beside && this.canAccompany;
  }
  walkBeside(on: boolean): void {
    if (this.beside === on) return;
    this.beside = on;
    this.tell();
  }
  /**
   * What the figure sees, and what it asks; what it is to do comes to `figure`. Nothing is learned from it. `begins`:
   * with this tick it is its own again, and goes at this pace already (0 standing); null: it goes on.
   */
  aside(row: Float32Array, begins: number | null, ask: Question | null): void {
    if (!this.worker) return;
    const buf = this.spare.pop() ?? new ArrayBuffer(PACKED);
    pack(row, new DataView(buf));
    this.worker.postMessage({ kind: "aside", buf, begins, ask }, [buf]);
  }

  // ── forgetting ──────────────────────────────────────────────────────────────────────

  /** Everything learned from them and recorded of them on this device. */
  forget(): Promise<void> {
    return eraseBrain();
  }

  /** Stop here, and have the worker let go of the record: what `eraseBrain` asks before it erases. */
  private async letGo(): Promise<void> {
    this.erased = true;
    this.stopped = false;
    this.takeBack();
    this.report = this.cast = this.networks = null;
    this.keeps = true;
    this.broken = "";
    this.lent = null;
    this.beside = false;
    this.outbox = null;
    this.session = null;
    this.silences = this.breaks = 0;
    const w = this.worker;
    this.gone();
    this.tell();
    if (!w) return;
    await new Promise<void>((done) => {
      this.forgotten = done;
      setTimeout(done, FORGET_MS);
      w.postMessage({ kind: "forget" });
    });
    this.forgotten = null;
    w.terminate();
  }

  /** A short name for exactly the point there is now, for whoever checks that it has or has not moved. */
  hash(): Promise<{ hash: string; ticks: number } | null> {
    if (!this.worker) return Promise.resolve(null);
    return new Promise((ok) => {
      this.hashes.push(ok);
      this.send({ kind: "hash" });
    });
  }

  // ── an echo of theirs somewhere else (copy.ts) ──────────────────────────────────────

  /** A copy of the point there is now. Null where nobody is learned from, or nothing is learned yet, or it was erased meanwhile. */
  copy(): Promise<Made | null> {
    if (!this.worker || this.closed) return Promise.resolve(null);
    return new Promise((ok) => {
      this.copies.push(ok);
      this.send({ kind: "copy" });
    });
  }
  /** "That is not me", of what their echo did at a moment somewhere else: whether the point moved away from it. */
  notMe(moment: string, did: Did): Promise<boolean> {
    if (!this.worker || this.closed) return Promise.resolve(false);
    return new Promise((ok) => {
      this.moves.push(ok);
      this.send({ kind: "notMe", moment, did });
    });
  }
  // ── the games beside the village (C134) ─────────────────────────────────────────────

  /** A game's question (`gameMoment`): how fast each act on offer would begin there, by the point. Null where nobody is learned from here. */
  weigh(moment: string): Promise<Weighed | null> {
    if (!this.worker || this.state !== "learning") return Promise.resolve(null);
    return new Promise((ok) => {
      this.weighs.push(ok);
      this.send({ kind: "weigh", moment });
    });
  }
  /**
   * What was chosen at it: a kind (`thing`) and one of its verbs, or -1 for nothing begun within `within` seconds; `t`
   * since the game's session was opened. Whether it was learned. Never at the table ten friends sit at (C127).
   */
  chose(moment: string, thing: number, verb: number, within: number, t: number): Promise<boolean> {
    if (!this.worker || this.state !== "learning" || seat()) return Promise.resolve(false);
    return new Promise((ok) => {
      this.choices.push(ok);
      this.send({ kind: "chose", moment, thing, verb, within, t });
    });
  }

  /** They took back the yes to how they write: what was kept of it goes. */
  private unwrite(): void {
    if (this.worker || this.outbox) return this.send({ kind: "unwrite" });
    // nobody is learned from on this page, and the record is here all the same; what cannot be done now is done when it is opened again
    void openStore().then((s) => s?.unwrite().catch(() => undefined).finally(() => s.close()));
  }
  /** There is no worker any more: what was lent to it is not coming back, and whoever waits for it is told there is nothing. */
  private gone(): void {
    this.worker = null;
    this.awake = this.slow = false;
    clearTimeout(this.watch);
    clearTimeout(this.slowly);
    this.slowly = undefined;
    this.lent = null;
    this.free.length = this.spare.length = this.away = 0;
    for (const ok of this.copies.splice(0)) ok(null);
    for (const ok of this.moves.splice(0)) ok(false);
    for (const ok of this.weighs.splice(0)) ok(null);
    for (const ok of this.choices.splice(0)) ok(false);
    for (const ok of this.hashes.splice(0)) ok(null);
  }

  // ── the worker ──────────────────────────────────────────────────────────────────────

  private start(): void {
    if (this.worker || this.broken) return;
    const going = brainGoing();
    if (going) {
      // the record is being removed, and one opened now would be removed with it: said first, heard after
      if (!this.outbox) void going.then(() => this.outbox && this.start());
      this.outbox ??= [];
      return;
    }
    const waiting = this.outbox ?? [];
    this.outbox = null;
    try {
      const w = (this.worker = this.spawn());
      w.onmessage = (e) => this.heard(w, e.data);
      w.onerror = () => this.worker === w && this.fail(this.awake ? "the worker broke" : "the worker did not start");
    } catch (e) {
      this.fail(e instanceof Error ? e.message : String(e));
      return;
    }
    for (const { m, transfer } of waiting) this.worker.postMessage(m, transfer);
    if (this.drawing) this.worker.postMessage({ kind: "draw", on: true });
    const { silent, slow } = this.patience;
    clearTimeout(this.watch);
    this.watch = setTimeout(() => this.another(0), silent[Math.min(this.silences++, silent.length - 1)]);
    this.slowly ??= setTimeout(() => ((this.slow = true), this.tell()), slow);
  }
  /** The worker there was came to nothing: another one, which hears the session from its beginning and what has been done since now. */
  private another(after: number): void {
    const { slow, slowly } = this;
    // one that had begun has written some of this minute down: the rest of the visit has a number of its own and is written over nothing
    if (this.awake && this.session) this.session = { ...this.session, id: this.session.id + 1 };
    this.worker?.terminate();
    this.slowly = undefined;
    this.gone();
    (this.slow = slow), (this.slowly = slowly);
    this.outbox = this.session ? [{ m: this.opening(this.session), transfer: [] }] : [];
    this.watch = setTimeout(() => (this.closed ? void (this.outbox = null) : this.start()), after);
  }
  private send(m: ToMind, transfer: Transferable[] = []): void {
    if (this.worker) this.worker.postMessage(m, transfer);
    else this.outbox?.push({ m, transfer });
  }
  private fail(why: string): void {
    this.takeBack();
    const after = this.worker ? this.patience.broke[this.breaks++] : undefined;
    if (after !== undefined) return this.another(after);
    this.broken = why;
    this.worker?.terminate();
    this.gone();
    this.outbox = null;
    this.report = this.cast = null;
    if (process.env.NODE_ENV !== "production") console.warn(`[brain] ${why}`);
    this.tell();
  }

  private heard(w: Talks, m: FromMind): void {
    if (m.kind === "gone" && m.why === "asked") return this.forgotten?.();
    if (w !== this.worker) return;
    switch (m.kind) {
      case "waking":
        // its code is here, and it sees to the rest itself (weights.ts, store.ts)
        return clearTimeout(this.watch);
      case "ready":
        this.awake = true;
        this.slow = false;
        clearTimeout(this.slowly);
        return this.tell();
      case "room":
        this.away--;
        this.free.push(m.buf);
        return;
      case "report":
        this.report = m.report;
        this.cast = m.cast;
        return this.tell();
      case "command":
        if (this.playing) this.hands?.command(m.command);
        return;
      case "aside":
        this.spare.push(m.buf);
        if (m.command) this.figure?.(m.command);
        return;
      case "kept":
        this.keeps = m.ok;
        return this.tell();
      case "networks":
        this.networks = m.said;
        return this.tell();
      case "hash":
        return this.hashes.shift()?.(m);
      case "copy":
        return this.copies.shift()?.(m.made);
      case "notMe":
        return this.moves.shift()?.(m.moved);
      case "weighed":
        return this.weighs.shift()?.(m.weighed);
      case "chosen":
        return this.choices.shift()?.(m.taught);
      case "gone":
        // erased in another tab: here too, and nothing more is learned on this page
        this.gone();
        w.terminate();
        return void this.letGo();
      case "failed":
        return this.fail(m.why);
    }
  }
}

/** The page's own. */
export const brain = new Brain();
