/**
 * The mind (C117, C118, section 8): what runs in the worker, as a thing a test can run without one.
 *
 * ONE LOOP, AND IT IS `@echo/brain`'s. A tick comes in, `Live` guesses, scores and learns from it, and its buffer goes
 * back to whoever lent it. What this file adds is everything round that: the minute being recorded, what is kept and
 * when, going on from what was kept, saying twice a second how it stands, and forgetting.
 *
 * IN THE ORDER THINGS HAPPENED. The network and the record take a moment to open, and somebody is already playing.
 * What comes meanwhile waits in line and is heard in its order; nothing is skipped, because half a history teaches
 * wrongly. Only `forget` does not wait. It says when it is there at all (`waking`) and when it has both (`ready`), for the
 * page to start another if it never does.
 *
 * KEEPING: every twenty seconds, and at once when nobody is looking any more. The point and the minute it was learned
 * from are written together. A reload goes on from there: the half of the point that is who they are, and how well it
 * has guessed so far. Today's half does not outlive the page (section 7.5), nor half an hour with nobody there.
 *
 * TIME AWAY is told to the point, wherever it passed: between two pages, with this one left open overnight, in sight or
 * not, or with the computer asleep. Most browsers' own clocks stand still while it sleeps, so the one on the wall is
 * asked too. Whoever comes back is the same person and not quite as surely so, by how long it was (C122).
 *
 * ANOTHER TAB may have played meanwhile. Coming back, whoever kept last is right: if the record's point is newer
 * than this one's own last keeping, learning goes on from that one. And a window in which nobody has done anything
 * since does not write its point again, or it would put an old one over what is being learned in the next.
 *
 * A RECORD WITH NO POINT THAT CAN BE READ (a save from a version that wrote it otherwise) is not a person lost: the
 * last minutes of the ring are played to the network again and the point is built from them (section 9.3).
 *
 * A NEW SHARED NETWORK is not put under a point that was learned through another: they go on with the old one, and the new
 * one is tried meanwhile on their own last visit (across.ts). It takes over if it did no worse there, and only then.
 */
import { HZ, Live, PACKED, SOURCE, STANDS_S, T, standing, type Command, type GoalNow, type LiveReport, type Net, type SkillWeights, type Weights } from "@echo/brain";

import { addWritten, penOf, type PenSums } from "@echo/shared/pen";

import type { SenseEvent, SenseSession } from "../../game/world/senseLayer";
import { Across, NOBODY_S, between, fits, within } from "./across";
import { Aside, type Question } from "./aside";
import { Caster, type Cast } from "./cast";
import { Lately, awayFrom, type Did, type Made } from "./copy";
import { GAMES, actOf, choseGame, weighGame, type Weighed } from "./games";
import type { KeptEvents, KeptPoint, KeptSession, Networks, Store } from "./store";

export type ToMind =
  /** `writes`: their yes to how they write stands. Where it does not, what there still is of that goes (writing.ts). */
  | { kind: "open"; session: SenseSession; writes: boolean }
  | { kind: "tick"; buf: ArrayBuffer }
  | { kind: "event"; event: SenseEvent }
  /** The echo has the body: it starts from standing. */
  | { kind: "begin" }
  /** What now? `may`: the acts it is allowed, as numbers (`actNo`). */
  | { kind: "decide"; goal: GoalNow; may: readonly number[] }
  /** What the figure beside them sees, from where it stands, and what it asks, when it does. `begins`: as the client says. */
  | { kind: "aside"; buf: ArrayBuffer; begins: number | null; ask: Question | null }
  /** The page that shows it all is open: say it more often, with the network's own picture. */
  | { kind: "draw"; on: boolean }
  | { kind: "rest" }
  | { kind: "hash" }
  /** A copy of the point, to be lent to a room (copy.ts). */
  | { kind: "copy" }
  /** "That is not me", of what an echo did at a moment elsewhere (copy.ts). */
  | { kind: "notMe"; moment: string; did: Did }
  /** A game's question (games.ts, C134): how fast each act on offer would begin there. Teaches nothing. */
  | { kind: "weigh"; moment: string }
  /**
   * What was chosen at it: a kind (`thing`) and one of its verbs, or -1 for nothing begun within `within` seconds. `t`:
   * seconds since the game's session was opened.
   */
  | { kind: "chose"; moment: string; thing: number; verb: number; within: number; t: number }
  /** They take back the yes to how they write (writing.ts). */
  | { kind: "unwrite" }
  | { kind: "forget" };

export type FromMind =
  /** The code has come; the network and the record are on their way. Then: they are here. */
  | { kind: "waking" }
  | { kind: "ready" }
  | { kind: "room"; buf: ArrayBuffer }
  /** `cast`: the shadow of the point, while somebody looks at the page that shows it all. */
  | { kind: "report"; report: LiveReport; cast: Cast | null }
  | { kind: "command"; command: Command; t: number }
  | { kind: "aside"; buf: ArrayBuffer; command: Command | null }
  /** Whether this browser keeps the record. */
  | { kind: "kept"; ok: boolean }
  /** There has been a new shared network: it took over just now, or this device goes on without it. */
  | { kind: "networks"; said: Networks }
  | { kind: "hash"; hash: string; ticks: number }
  | { kind: "copy"; made: Made | null }
  | { kind: "notMe"; moved: boolean }
  | { kind: "weighed"; weighed: Weighed | null }
  | { kind: "chosen"; taught: boolean }
  | { kind: "gone"; why: "asked" | "elsewhere" }
  | { kind: "failed"; why: string };

export interface MindPorts {
  /** The shared network in use, or the one of this name. */
  weights(net?: string): Promise<Weights>;
  skill(): Promise<SkillWeights | null>;
  store(gone: () => void): Promise<Store | null>;
  post(m: FromMind, transfer?: Transferable[]): void;
  /** Once what is waiting has been heard, and so many milliseconds after that. */
  later(fn: () => void, ms?: number): void;
  now?: () => number;
}

/** Reports a second: while somebody only plays, and while they look at it learning. */
const REPORTS = 2;
const DRAWN = 4;
/** Ticks between two keepings. */
const KEEP = 200;
/** The idle work (how sure it is) grows with the point: every few seconds, and never more than a hundredth of the time. */
const SETTLE_MS = 3000;
const SETTLE_SHARE = 100;
/** So much more by the clock on the wall than by the page's is a computer that slept; less may be this worker, which is late. */
const SLEPT_S = 60;
/** How much of the ring the point is built again from, when there is no other way. */
const AGAIN_MINUTES = 30;

export class Mind {
  live: Live | null = null;
  private skill: SkillWeights | null = null;
  private aside: Aside | null = null;
  private caster: Caster | null = null;
  /** A new network being tried on the record. */
  private across: Across | null = null;
  private store: Store | null = null;
  /** What came before there was anyone to hear it; null once everything is heard as it comes. */
  private waiting: ToMind[] | null = [];
  private over = false;
  private session: KeptSession | null = null;

  /** The minute being played. */
  private bytes = new Uint8Array(600 * PACKED);
  private minute = -1;
  private n = 0;
  private events = new Map<number, SenseEvent[]>();
  private lately = new Lately();
  /** How they write, where they let it be learned, and whether there is more of it than is written down. */
  private pen: PenSums | null = null;
  private penned = false;
  /** The yes to it was taken back, and it has still to be taken out of the record. */
  private unsaid = false;
  private drawing = false;
  private owed = 0;
  private settleAt = 0;
  private sinceKept = 0;
  /** How long the echo has stood, seconds. */
  private stood = 0;
  /** When somebody was last there: by the session's clock, and by the one on the wall. */
  private there = { t: Infinity, at: 0 };
  /** In the tick that came last there was nobody. */
  private nobody = false;
  private keptAt = 0;
  /** How many ticks the point that was kept last had seen; -1 when it has still to be written down. */
  private keptSeen = -1;
  /** There is a point of theirs on the device, for all this page knows. */
  private written = false;
  /** Room was made for a write, and nothing could be written since. */
  private thinned = false;
  private writing: Promise<void> = Promise.resolve();
  private keeps = true;

  constructor(private ports: MindPorts) {
    void this.wake().catch((e: unknown) => this.fail(e));
  }

  private now(): number {
    return (this.ports.now ?? Date.now)();
  }
  private fail(e: unknown): void {
    if (this.over) return;
    this.over = true;
    this.ports.post({ kind: "failed", why: e instanceof Error ? e.message : String(e) });
  }

  private async wake(): Promise<void> {
    const { ports } = this;
    ports.post({ kind: "waking" });
    const [weights, skill, store] = await Promise.all([ports.weights(), ports.skill(), this.opened()]);
    if (this.over) return store?.close();
    this.store = store;
    if (!store) this.kept(false);
    const had = await store?.point().catch(() => null), at = this.now();
    // learned through another network than the one in use: it goes on with that one, if it is still to be had
    const was = had && had.net !== weights.version ? await ports.weights(had.net).catch(() => null) : null;
    const before = was && (await store!.sessions().catch(() => null));
    if (this.over) return;
    this.written = !!had;
    this.pen = (await store?.pen().catch(() => null)) ?? null;
    if (this.over) return;
    this.skill = skill;
    this.live = this.goOn(was ?? weights, had ?? null);
    if (store && !this.live.point.n) await this.again(store);
    if (this.over) return;
    ports.post({ kind: "ready" });
    if (before) void this.change(store!, before, weights, at).catch(() => this.stay());
    const list = this.waiting ?? [];
    for (let i = 0; i < list.length && !this.over; i++) await this.take(list[i]!);
    this.waiting = null;
  }

  private opened(): Promise<Store | null> {
    return this.ports.store(() => this.gone("elsewhere")).catch(() => null);
  }

  /** Learning goes on from what was kept, the time since then having gone by; from nobody, when nothing was. */
  private goOn(weights: Weights | Net, had: KeptPoint | null): Live {
    let live: Live;
    const skill = fits(this.skill, weights.version);
    try {
      live = new Live({ weights, skill, saved: had?.data ?? null, raw: true });
    } catch (e) {
      // not even its beginning can be read: no reason to learn nothing ever again
      if (!had) throw e;
      live = new Live({ weights, skill, raw: true });
    }
    if (had) {
      this.keptAt = had.at;
      between(live, (this.now() - had.at) / 1000);
    }
    this.keptSeen = had ? live.point.seen : -1;
    this.there = { t: Infinity, at: this.now() };
    return live;
  }

  /** Seconds since somebody was last there; from now on it is `t` that they were. */
  private alone(t: number): number {
    const { there } = this, at = this.now(), slept = (at - there.at) / 1000, away = Math.max(0, t - there.t, slept > SLEPT_S ? slept : 0);
    (there.t = t), (there.at = at);
    return away;
  }

  /** The point, built again from the ring. */
  private async again(store: Store): Promise<void> {
    const [minutes, sessions] = await Promise.all([store.newest(AGAIN_MINUTES).catch(() => []), store.sessions().catch(() => [])]);
    for (const m of minutes) {
      if (this.over) return;
      const d = new DataView(m.data);
      for (let i = 0; i < m.n; i++) this.live!.tick(d, i * PACKED);
      await new Promise<void>((on) => this.ports.later(on));
    }
    // and what was chosen in the games beside it, in the same hours (C134); after the walking, as near as matters
    const from = minutes[0]?.session ?? 0;
    for (const s of [...sessions].sort((a, b) => a.id - b.id)) {
      if (s.cell !== GAMES || s.id < from || this.over) continue;
      const kept: KeptEvents[] = await store.events(s.id).catch(() => []);
      for (const e of kept.flatMap((k) => k.list)) if (e.what === "chose" && e.moment) choseGame(this.live!, e.moment, actOf(e), e.n);
    }
    const until = sessions.reduce((t, s) => Math.max(t, s.until), 0);
    this.live!.point.leave(until ? Math.max(0, this.now() - until) / 1000 : 0);
  }

  /** There is a new shared network: whether it takes over here (across.ts). Asked once for each, and answered while they play. */
  private async change(store: Store, before: readonly KeptSession[], to: Weights, at: number): Promise<void> {
    const { net, point } = this.live!;
    const across = (this.across = new Across(store, before, net, to, this.skill, at, (ms) => new Promise((on) => this.ports.later(on, ms)), point.seen));
    const had = await store.networks();
    if (this.across !== across) return;
    if (had && !had.taken && had.from === net.version && had.to === to.version) return this.stay(), this.ports.post({ kind: "networks", said: had });
    const said = await across.weigh();
    if (this.across !== across) return;
    // too little of them in the record to say: asked again at another visit
    if (!said) return this.stay();
    let over = !said.taken;
    if (said.taken)
      await across.catchUp(
        () => !!this.waiting || this.live?.now.row[T.source] === SOURCE.echo,
        // another window may have learned meanwhile what this one did not hear, and its point is not written over
        async () => ((await this.store?.point().catch(() => null))?.at ?? 0) <= this.keptAt,
        (live) => {
          over = true;
          this.live = live;
          this.aside = this.caster = null;
          this.lately = new Lately();
          if (this.session) this.session.net = live.net.version;
          this.keptSeen = -1;
          this.keep(true);
        },
      );
    if (this.across !== across) return;
    if (!over) return this.stay();
    this.across = null;
    this.writing = this.writing.then(() => (this.over ? undefined : this.store?.decided(said))).catch(() => undefined);
    this.ports.post({ kind: "networks", said });
  }
  /** Nothing more is asked about a new network on this page: it goes on with the one it has. */
  private stay(): void {
    this.across?.stop();
    this.across = null;
  }

  hear(m: ToMind): void {
    if (m.kind === "forget") this.gone("asked");
    else if (this.over) this.back(m);
    else if (this.waiting) this.waiting.push(m);
    else {
      const wait = this.take(m);
      if (wait) void this.hold(wait);
    }
  }
  /** Something has to finish before the next thing is heard: the rest waits in line meanwhile. */
  private async hold(wait: Promise<void>): Promise<void> {
    const list = (this.waiting = [] as ToMind[]);
    try {
      await wait;
      for (let i = 0; i < list.length && !this.over; i++) await this.take(list[i]!);
      this.waiting = null;
    } catch (e) {
      this.fail(e);
    }
  }
  private back(m: ToMind): void {
    if (m.kind === "tick") this.ports.post({ kind: "room", buf: m.buf }, [m.buf]);
  }

  private take(m: ToMind): Promise<void> | void {
    const live = this.live!;
    try {
      switch (m.kind) {
        case "open":
          if (!m.writes && this.pen) this.unwrite();
          this.keep();
          this.session = { ...m.session, ticks: 0, until: this.now(), net: live.net.version };
          this.minute = -1;
          this.n = 0;
          this.events.clear();
          return;
        case "tick":
          return this.tick(m.buf);
        case "event":
          this.event(m.event);
          if (m.event.what === "back") return this.returned(this.alone(m.event.t));
          return;
        case "begin":
          this.stood = 0;
          live.player.begin(0, true);
          return;
        case "decide": {
          const { sight, row } = live.now;
          if (this.stood >= STANDS_S) live.player.begin(0, true);
          const command = live.decide(m.goal, (pair) => m.may.includes(sight.pairAct[pair]!));
          this.stood = standing(this.stood, command, row);
          this.ports.post({ kind: "command", command, t: row[T.t]! });
          return;
        }
        case "aside": {
          if (m.begins !== null || !this.aside) this.aside = new Aside(live.net, live.player.skill, m.begins ?? 0);
          const { point } = live, command = this.aside.tick(new DataView(m.buf), m.ask, (zn) => (point.ask(zn), point.lean()));
          this.ports.post({ kind: "aside", buf: m.buf, command }, [m.buf]);
          return;
        }
        case "draw":
          this.drawing = m.on;
          return;
        case "rest":
          this.keep(true);
          return;
        case "hash":
          this.ports.post({ kind: "hash", hash: live.point.hash(), ticks: live.point.seen });
          return;
        case "copy":
          this.ports.post({ kind: "copy", made: this.lately.make(live, this.pen && penOf(this.pen)) });
          return;
        case "unwrite":
          return this.unwrite();
        case "notMe": {
          const moved = awayFrom(live, m.moment, m.did);
          this.across?.too((other) => void awayFrom(other, m.moment, m.did));
          if (moved) (this.keptSeen = -1), this.keep(true);
          this.ports.post({ kind: "notMe", moved });
          return;
        }
        case "weigh":
          this.ports.post({ kind: "weighed", weighed: weighGame(live, m.moment) });
          return;
        case "chose": {
          const act = actOf({ kind: m.thing, verb: m.verb }), taught = choseGame(live, m.moment, act, m.within);
          this.across?.too((other) => void choseGame(other, m.moment, act, m.within));
          // what happened, as the record keeps what happened: a point built again from it learns it again (`again`)
          if (taught) {
            this.event({ t: m.t, what: "chose", slot: 0, kind: m.thing, verb: m.verb, n: m.within, echo: false, moment: m.moment });
            (this.keptSeen = -1), this.keep(true);
          }
          this.ports.post({ kind: "chosen", taught });
        }
      }
    } catch (e) {
      this.fail(e);
    }
  }

  private tick(buf: ArrayBuffer): Promise<void> | void {
    const live = this.live!;
    live.tick(new DataView(buf), 0);
    this.lately.saw(live);
    this.across?.tick(buf);
    const { row } = live.now, t = row[T.t]!;
    if (this.session) {
      const minute = Math.floor(t / 60 + 1e-6);
      if (minute !== this.minute) {
        if (this.n) this.keep();
        this.minute = minute;
        this.n = 0;
      }
      if (this.n < 600) this.bytes.set(new Uint8Array(buf, 0, PACKED), this.n++ * PACKED);
      this.session.ticks++;
    }
    this.ports.post({ kind: "room", buf }, [buf]);
    // somebody again, after a while: told before anything of this window is kept
    const nobody = row[T.source] === SOURCE.away, away = nobody ? 0 : this.alone(t), goes = nobody && !this.nobody;
    this.nobody = nobody;
    if (away > NOBODY_S) return this.returned(away);
    this.owed += this.drawing ? DRAWN : REPORTS;
    if (this.owed >= HZ) {
      this.owed -= HZ;
      const place = live.point.place?.c;
      if (place) (this.caster ??= Caster.of(live.net))?.step(place);
      this.ports.post({ kind: "report", report: live.report(this.drawing), cast: (this.drawing && place && this.caster?.cast(place)) || null });
    }
    // also when they go: from then on this window has nothing new to say
    if (++this.sinceKept >= KEEP || goes) this.keep(true);
    const at = performance.now();
    if (at < this.settleAt) return;
    this.settleAt = Infinity;
    this.ports.later(() => {
      const from = performance.now();
      if (!this.over) this.live?.settle();
      const to = performance.now();
      this.settleAt = to + Math.max(SETTLE_MS, (to - from) * SETTLE_SHARE);
    });
  }

  private unwrite(): void {
    this.pen = null;
    this.penned = false;
    this.unsaid = true;
    for (const [minute, list] of this.events) this.events.set(minute, list.filter((e) => e.what !== "wrote"));
    this.writing = this.writing.then(() => this.takeOut());
  }
  /** Out of the record too. Where that fails (a full disk, a store the browser took away) it is tried again before anything else is written, and at the next visit. */
  private async takeOut(): Promise<void> {
    if (!this.unsaid || this.over || !this.store) return;
    this.unsaid = await this.store.unwrite().then(() => false, () => true);
    // a new yes since, and lines under it: those are written down again
    if (!this.unsaid) this.penned ||= !!this.pen;
  }

  private event(e: SenseEvent): void {
    if (e.pen) (this.pen = addWritten(this.pen, e.pen)), (this.penned = true);
    const minute = Math.floor(e.t / 60 + 1e-6);
    const list = this.events.get(minute);
    if (list) list.push(e);
    else this.events.set(minute, [e]);
  }

  /** Somebody is there again after `away` seconds: today may be over, and another tab may have learned meanwhile. */
  private returned(away: number): Promise<void> | void {
    const live = this.live!;
    within(live, away);
    this.across?.too((other) => within(other, away));
    const { store } = this;
    if (!store) return;
    return this.writing.then(async () => {
      const there = await store.point().catch(() => null);
      if (!there || there.at <= this.keptAt || this.over) return;
      if (!this.unsaid) this.pen = await store.pen().catch(() => this.pen);
      // the other window may have gone over to a new network, or not yet; what it learned has not been heard by one that is being tried here
      const net = there.net === live.net.version ? live.net : await this.ports.weights(there.net).catch(() => null);
      if (!net || this.over) return;
      this.stay();
      this.live = this.goOn(net, there);
      if (net !== live.net) (this.aside = this.caster = null), (this.lately = new Lately());
    });
  }

  /** Write down the minute as far as it has come, and the point with it when `point` says so. */
  private keep(point = false): void {
    const { store, session, live } = this;
    if (!store || !session || !live || this.over) return;
    if (point) this.sinceKept = 0;
    // with nothing new in it, the one on the device is as good, or another window's and better
    point &&= live.point.seen !== this.keptSeen;
    const at = this.now();
    session.until = at;
    const w = {
      session: { ...session },
      minutes: this.n ? [{ session: session.id, minute: this.minute, n: this.n, data: this.bytes.slice(0, this.n * PACKED).buffer as ArrayBuffer }] : [],
      events: [...this.events].map(([minute, list]) => ({ session: session.id, minute, list: list.slice() })),
      point: point ? { at, net: live.net.version, ticks: live.point.seen, data: live.save() } : undefined,
      pen: (this.penned && this.pen) || undefined,
    };
    this.penned = false;
    if (point) (this.keptAt = at), (this.keptSeen = live.point.seen);
    for (const minute of this.events.keys()) if (minute < this.minute) this.events.delete(minute);
    this.writing = this.writing.then(async () => {
      await this.takeOut();
      if (this.over) return;
      try {
        await store.keep(w).catch((e: unknown) => {
          // once, and not again before something could be written: a disk that stays full would cost the whole record, a tenth at a time
          if (this.thinned) throw e;
          this.thinned = true;
          return store.thin().then(() => store.keep(w));
        });
        this.thinned = false;
        this.written ||= !!w.point;
        this.kept(true);
      } catch {
        // No room, or the browser took the store away (Safari does, behind another app): they play on, and in twenty
        // seconds it is tried again, with a store that was opened anew.
        if (point) this.keptSeen = -1;
        this.penned ||= !!w.pen && !!this.pen;
        this.kept(false);
        const anew = await this.opened();
        if (!anew) return;
        // there was a point and there is none: they cleared it in the browser's own settings, and this page does not put it back
        if (this.written && !this.over && (await anew.point().catch(() => undefined)) === null) this.gone("elsewhere");
        (this.over ? anew : store).close();
        if (!this.over) this.store = anew;
        await this.takeOut();
      }
    });
  }
  private kept(ok: boolean): void {
    if (ok === this.keeps || this.over) return;
    this.keeps = ok;
    this.ports.post({ kind: "kept", ok });
  }

  /** Everything learned and everything being recorded, gone from memory; the record itself is closed and erased by others. */
  private gone(why: "asked" | "elsewhere"): void {
    const first = !this.over;
    this.over = true;
    this.live = this.aside = null;
    this.stay();
    this.lately = new Lately();
    this.pen = null;
    this.session = null;
    this.bytes.fill(0);
    this.events.clear();
    this.n = 0;
    for (const m of this.waiting ?? []) this.back(m);
    this.waiting = null;
    // a write that is on its way is let through, so that whoever erases finds it and not what it leaves behind
    void this.writing.finally(() => {
      this.store?.close();
      this.store = null;
      if (first || why === "asked") this.ports.post({ kind: "gone", why });
    });
  }
}
