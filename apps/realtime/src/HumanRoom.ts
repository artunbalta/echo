/**
 * A game of "Who's human?" (DECISIONS C140): one copy of the village, a few friends in it, and round them bodies the
 * computer moves (`crowd.ts`). The rules and every number are `@echo/shared` human.ts; this keeps the time, deals the
 * bodies and counts.
 *
 * A VILLAGE ROOM, WITH THESE DIFFERENCES, and no other. Its walking is `VillageRoom`'s, unchanged.
 *
 * - **The door is a ticket** (`signHuman`). Only a host's makes a room; everybody else's comes into one. How many may
 *   play, and how many games one pass may have open on this server, is the host's ticket's to say.
 * - **A body is nobody's.** Its handle is drawn and says nothing; a player's and the computer's are made by the same
 *   lines, look the same and are sent the same way. Which is which is in this process, in the players' own lists, and
 *   goes to a page only on the table, when the round is over. Found, a player is let go of that body and has another.
 * - **Nobody speaks here**, to all or to one, and nothing passes from hand to hand: the computer's bodies would not
 *   answer, and would be known by it. The players are on a call, or in one room.
 * - **No echo**: nothing stands in for anybody, nothing is learned, no brief is read.
 * - **Nothing is kept.** Names and points are here while the room is, and are written nowhere. What the server's log is told
 *   is that a game began or ended, with how many in it, and whether it was free: never a name, a code or a point.
 */
import { randomBytes } from "node:crypto";
import type { Client } from "@colyseus/core";
import {
  HUMAN,
  HUMAN_C2S,
  HUMAN_S2C,
  ROOM,
  VILLAGE_C2S,
  VILLAGE_S2C,
  crowdFor,
  epochFor,
  roomLookOf,
  type HumanCaughtMsg,
  type HumanGameMsg,
  type HumanMineMsg,
  type HumanOverMsg,
  type HumanPhase,
  type HumanPointedMsg,
  type HumanRow,
  type HumanTicket,
} from "@echo/shared";
import { humanSecretsFor, verifyHuman } from "@echo/shared/standin";

import { Crowd, WORLD, type Errand } from "./crowd.js";
import { VillageRoom } from "./VillageRoom.js";
import { Walker } from "./villageState.js";

interface HumanOptions {
  cell?: unknown;
  code?: unknown;
  ticket?: unknown;
}

const secrets = () => humanSecretsFor(process.env);

/** Games this server holds at a time: each is a village with a crowd walking in it, about a hundredth of a processor. */
const roomsMost = () => {
  const n = Number(process.env.ECHO_HUMAN_ROOMS);
  return Number.isInteger(n) && n > 0 ? n : 12;
};
/** Of them, those nobody has paid for: whoever has a pass finds a place on an evening when everybody else came too. */
const freeMost = () => Math.max(1, Math.floor((roomsMost() * 2) / 3));
/** Everything that takes time takes this share of it: 1, and less in a test. */
const pace = () => {
  const n = Number(process.env.ECHO_HUMAN_PACE);
  return process.env.NODE_ENV !== "production" && Number.isFinite(n) && n > 0 && n <= 1 ? n : 1;
};
/** How long a page has to take its place at a body it was just given, ms. */
const PLACE_MS = 5000;
/** The rules look at who stands where this often, ms. */
const LOOK_MS = 100;
/** Closer than the first and then further than the second is having walked past, metres. */
const PAST_M = [4, 7] as const;
/** Nobody begins nearer than the first to anybody, where there is such a place; a body in the middle of a round, than the second; metres. */
const DAWN_M = 9;
const CLEAR_M = 22;
/** When somebody found is somebody else, this many of the computer's are too, further than this from every player, metres. */
const ELSEWHERE = { bodies: 2, m: 32 } as const;

interface Mate {
  n: number;
  sub: string;
  name: string;
  /** Opened the game. */
  opened: boolean;
  session: string | null;
  body: string | null;
  points: number;
  before: number;
  found: number;
  wrong: number;
  caught: number;
  passed: number;
  waitUntil: number;
  errand: Errand | null;
  last: Errand | null;
  /** Seconds stood at the errand; when the next one comes, ms. */
  stood: number;
  nextAt: number;
  looks: HumanRow["looks"];
}

const open = new Set<HumanRoom>();

export class HumanRoom extends VillageRoom {
  maxClients = HUMAN.most + 4;
  private room = { seats: HUMAN.free as number, pass: null as string | null };
  private mates = new Map<string, Mate>();
  private crowd!: Crowd;
  private phase: HumanPhase = "lobby";
  private round = 0;
  private games = 0;
  private until = 0;
  private epochMs = WORLD.epochMs;
  private table: HumanRow[] | null = null;
  private next: { clear(): void }[] = [];
  private lookedAt = 0;
  /** `a>b`: a stands near b now, and has not pointed. */
  private near = new Set<string>();
  private pace = pace();

  onCreate(options: HumanOptions) {
    const t = verifyHuman(options.ticket, secrets(), Date.now());
    if (!t?.host || options.code !== t.code || options.cell !== t.cell) throw new Error("human_none");
    if (open.size >= roomsMost() || (t.pass === null && [...open].filter((r) => r.room.pass === null).length >= freeMost())) throw new Error("human_busy");
    if (t.pass !== null && [...open].filter((r) => r.room.pass === t.pass).length >= t.rooms) throw new Error("human_rooms");
    super.onCreate({ cell: t.cell, code: t.code });
    open.add(this);
    const now = Date.now();
    this.room = { seats: t.seats, pass: t.pass };
    this.epochMs = epochFor(WORLD.epochMs, WORLD.dayMs, now, HUMAN.hour);
    this.crowd = new Crowd(t.cell, now, this.epochMs);
    this.fill();
    this.onMessage(HUMAN_C2S.POINT, (client, raw) => this.point(client, raw));
    this.onMessage(HUMAN_C2S.START, (client) => this.start(client));
    // Which body is this page's, and with it how the game stands: a page that comes back asks again.
    this.onMessage(VILLAGE_C2S.WHO, (client) => {
      const you = this.yours.get(client.sessionId), m = this.mateOf(client);
      if (!you || !m) return;
      client.send(VILLAGE_S2C.YOU, you);
      this.yours.set(client.sessionId, { id: you.id });
      client.send(HUMAN_S2C.GAME, this.game(m));
      client.send(HUMAN_S2C.MINE, this.mine(m));
    });
    for (const no of [VILLAGE_C2S.OFFER, VILLAGE_C2S.ANSWER, VILLAGE_C2S.SAY_IT]) this.onMessage(no, () => {});
  }

  onDispose() {
    // A room refused at its door has no village to put away.
    if (open.delete(this)) super.onDispose();
  }

  onAuth(_client: Client, options: HumanOptions) {
    const t = verifyHuman(options.ticket, secrets(), Date.now());
    if (!t || t.code !== this.state.code || t.cell !== this.state.cell) throw new Error("human_ticket");
    const m = this.mates.get(t.sub);
    // Whoever opened it (nobody else's ticket for this code says host) has a larger pass by now: the game is larger from
    // here on, unless that pass has as many games open as it may.
    if (t.host && t.seats > this.room.seats && [...open].filter((r) => r !== this && t.pass !== null && r.room.pass === t.pass).length < t.rooms) this.room = { seats: t.seats, pass: t.pass };
    if (!m?.body && this.here().length >= this.room.seats) throw new Error("human_full");
    return { uid: `human:${t.sub}`, ticket: t };
  }

  onJoin(client: Client, _options: HumanOptions, auth?: { uid: string; ticket?: HumanTicket }) {
    const t = auth!.ticket!;
    let m = this.mates.get(t.sub);
    if (!m) {
      const n = this.mates.size + 1;
      m = { n, sub: t.sub, name: this.named(t.name), opened: t.host, session: null, body: null, points: 0, before: 0, found: 0, wrong: 0, caught: 0, passed: 0, waitUntil: 0, errand: null, last: null, stood: 0, nextAt: 0, looks: [] };
      this.mates.set(t.sub, m);
    }
    const before = m.session;
    m.session = client.sessionId;
    if (before && before !== client.sessionId) {
      this.seats.delete(before);
      this.yours.delete(before);
      const c = this.clients.find((x) => x.sessionId === before);
      c?.send(HUMAN_S2C.OVER, { reason: "replaced" } satisfies HumanOverMsg);
      c?.leave(4000);
    }
    const w = m.body ? this.state.walkers.get(m.body) : undefined;
    if (w) {
      // The same player on another page: the same body, where it stands.
      w.speed = 0;
      w.poseAt = Date.now();
      w.placeBy = Date.now() + PLACE_MS;
      this.seats.set(client.sessionId, w.id);
      this.yours.set(client.sessionId, { id: w.id, at: { x: w.x, y: w.y, yaw: w.yaw } });
    } else this.wear(m, false);
    if (this.phase === "round" && !m.errand) m.nextAt = Date.now() + 3000;
    this.fill();
    this.tellAll();
  }

  async onLeave(client: Client, consented?: boolean) {
    const m = this.mateOf(client), w = m?.body ? this.state.walkers.get(m.body) : undefined;
    if (!m) return;
    if (w) {
      w.speed = 0;
      if (w.activity === "walk") w.activity = "stand";
    }
    if (!consented) {
      try {
        await this.allowReconnection(client, ROOM.reconnectS);
        if (m.session !== client.sessionId) client.leave();
        return;
      } catch {
        // The window passed.
      }
    }
    if (m.session !== client.sessionId) return;
    m.session = null;
    this.seats.delete(client.sessionId);
    this.yours.delete(client.sessionId);
    this.undress(m);
    m.errand = null;
    this.tellAll();
  }

  protected keep(): boolean {
    return false;
  }
  protected brief(): void {}
  protected say(): void {}
  protected talk(): void {}

  // ── who is here ────────────────────────────────────────────────────────────

  private mateOf(client: Client): Mate | undefined {
    for (const m of this.mates.values()) if (m.session === client.sessionId) return m;
    return undefined;
  }
  private here(): Mate[] {
    return [...this.mates.values()].filter((m) => m.session !== null);
  }
  /** Whoever opened it, while they are here; else whoever has been here longest. */
  private host(): Mate | undefined {
    const here = this.here();
    return here.find((m) => m.opened) ?? here[0];
  }
  private named(name: string): string {
    const taken = new Set([...this.mates.values()].map((m) => m.name.toLocaleLowerCase()));
    let k = 1, is = name;
    while (taken.has(is.toLocaleLowerCase())) is = `${name} ${++k}`;
    return is;
  }

  // ── the bodies ─────────────────────────────────────────────────────────────

  /** A body, a player's or the computer's: made here and nowhere else, so there is nothing about it that says whose it is. */
  private body(at: { x: number; y: number; yaw: number }): Walker {
    const w = new Walker(), look = roomLookOf(randomBytes(9).toString("base64url"), this.state.code);
    w.id = randomBytes(6).toString("base64url");
    w.lookSeed = look.seed;
    w.sex = look.sex;
    w.age = look.age;
    w.trade = look.trade;
    w.x = at.x;
    w.y = at.y;
    w.yaw = at.yaw;
    return w;
  }

  /** The computer's bodies, as many as there should be for whoever is here. */
  private fill(want = crowdFor(Math.max(1, this.here().length)), clearM: number = DAWN_M): void {
    for (let k = this.crowd.size; k < want; k++) {
      const at = this.crowd.somewhere(clearM), w = this.body(at);
      this.crowd.add(w.id, at);
      w.here = true;
      this.state.walkers.set(w.id, w);
    }
  }
  private lose(id: string): void {
    this.crowd.remove(id);
    this.state.walkers.delete(id);
  }

  /** A body that comes out of nowhere would be the one just found: some of the computer's do the same, where nobody is near to see them go. */
  private stir(): void {
    const players = this.here().flatMap((m) => this.state.walkers.get(m.body ?? "") ?? []);
    const far = [...this.crowd.ids()].filter((id) => {
      const w = this.state.walkers.get(id)!;
      return players.every((p) => Math.hypot(p.x - w.x, p.y - w.y) > ELSEWHERE.m);
    });
    const n = this.crowd.size;
    for (let k = 0; k < ELSEWHERE.bodies && far.length; k++) this.lose(far.splice(Math.floor(Math.random() * far.length), 1)[0]!);
    this.fill(n, CLEAR_M);
  }

  private undress(m: Mate): void {
    if (m.body) this.state.walkers.delete(m.body);
    m.body = null;
    for (const k of this.near) if (k.startsWith(`${m.n}>`) || k.endsWith(`>${m.n}`)) this.near.delete(k);
  }
  /** Another body for a player, as far from everybody as the computer's that come with it. Their page is told, and takes its place there. */
  private wear(m: Mate, tell = true, clearM: number = CLEAR_M): void {
    this.undress(m);
    const at = this.crowd.somewhere(clearM), w = this.body(at), now = Date.now();
    w.refId = `human:${m.sub}`;
    // Seen from now on, as the computer's are, and not from whenever the page has taken its place.
    w.here = true;
    w.poseAt = now;
    w.placeBy = now + PLACE_MS;
    this.state.walkers.set(w.id, w);
    m.body = w.id;
    m.looks.push({ seed: w.lookSeed, age: w.age, trade: w.trade });
    if (!m.session) return;
    this.seats.set(m.session, w.id);
    this.yours.set(m.session, tell ? { id: w.id } : { id: w.id, at });
    if (tell) this.clients.find((c) => c.sessionId === m.session)?.send(VILLAGE_S2C.YOU, { id: w.id, at });
  }

  // ── the time ───────────────────────────────────────────────────────────────

  private in(s: number, then: () => void): void {
    this.next.push(this.clock.setTimeout(then, s * 1000 * this.pace));
  }
  private to(phase: HumanPhase, s: number): void {
    for (const t of this.next) t.clear();
    this.next = [];
    this.phase = phase;
    this.until = s ? Date.now() + s * 1000 * this.pace : 0;
  }

  private start(client: Client): void {
    const m = this.mateOf(client);
    if (!m || m !== this.host() || !(this.phase === "lobby" || this.phase === "over") || this.here().length < 2) return;
    for (const o of this.mates.values()) o.points = o.before = o.found = o.wrong = o.caught = o.passed = 0;
    // Whoever left before this game is no part of it.
    for (const [sub, o] of [...this.mates]) if (!o.session) this.mates.delete(sub);
    this.games++;
    this.count("began");
    this.morning(1);
  }
  /** How many games are played, and whether they are played again: the one question asked of this (docs/RUNBOOK.md). */
  private count(what: "began" | "ended"): void {
    console.log(`[human] ${what} players=${this.here().length} again=${this.games - 1} pass=${this.room.pass === null ? "none" : "yes"}`);
  }

  /** A new day, and nobody in the body they had. */
  private morning(round: number): void {
    const now = Date.now();
    this.round = round;
    this.table = null;
    this.near.clear();
    this.to("ready", HUMAN.readyS);
    this.epochMs = epochFor(WORLD.epochMs, WORLD.dayMs, this.until, HUMAN.hour);
    for (const id of [...this.crowd.ids()]) this.lose(id);
    for (const m of this.mates.values()) this.undress(m);
    this.crowd.dawn(now, this.epochMs);
    // Players among the others, in no order: whoever read the list as it came would know them by their place in it.
    const at = new Set<number>(), here = this.here(), want = crowdFor(here.length);
    while (at.size < here.length) at.add(Math.floor(Math.random() * want));
    const turns = [...at];
    for (const m of this.mates.values()) Object.assign(m, { before: m.points, waitUntil: 0, errand: null, last: null, stood: 0, looks: [], nextAt: this.until + 4000 * this.pace });
    for (let k = 1; k <= want; k++) {
      this.fill(k);
      const m = here[turns.indexOf(k - 1)];
      if (m) this.wear(m, true, DAWN_M);
    }
    for (const m of here) this.tell(m);
    this.in(HUMAN.readyS, () => {
      this.to("round", HUMAN.roundS);
      this.in(HUMAN.roundS - HUMAN.bellS, () => this.ring());
      this.in(HUMAN.roundS, () => this.evening());
      this.tellAll();
    });
    this.tellAll();
  }

  /** The bell: everybody's errand is the well. */
  private ring(): void {
    this.crowd.ring();
    for (const m of this.mates.values()) {
      m.errand = { kind: "well", ...this.crowd.well };
      this.tell(m);
    }
  }

  /** The round is over: the bell's points, and the table. */
  private evening(): void {
    for (const m of this.here()) {
      const w = m.body ? this.state.walkers.get(m.body) : undefined;
      if (w?.here && Math.hypot(w.x - this.crowd.well.x, w.y - this.crowd.well.y) <= HUMAN.bellM) m.points += HUMAN.bell;
      m.errand = null;
      this.tell(m);
    }
    const last = this.round >= HUMAN.rounds;
    if (last) this.count("ended");
    this.table = [...this.mates.values()]
      .map((m) => ({ n: m.n, name: m.name, points: m.points, round: m.points - m.before, found: m.found, wrong: m.wrong, caught: m.caught, passed: m.passed, looks: m.looks }))
      .sort((a, b) => b.points - a.points || b.found - a.found || a.n - b.n);
    this.to(last ? "over" : "table", last ? 0 : HUMAN.tableS);
    if (!last) this.in(HUMAN.tableS, () => this.morning(this.round + 1));
    this.tellAll();
  }

  // ── the rules ──────────────────────────────────────────────────────────────

  private point(client: Client, raw: unknown): void {
    const m = this.mateOf(client), me = m?.body ? this.state.walkers.get(m.body) : undefined, now = Date.now();
    if (!m || !me?.here || this.phase !== "round" || now < m.waitUntil) return;
    const at = raw && typeof raw === "object" ? (raw as { at?: unknown }).at : null;
    if (typeof at !== "string" || at === me.id) return;
    let who: Mate | undefined;
    if (at !== "villager") {
      const w = this.state.walkers.get(at);
      if (!w?.here || Math.hypot(w.x - me.x, w.y - me.y) > HUMAN.pointM + HUMAN.slackM) return;
      who = [...this.mates.values()].find((o) => o.body === at);
    }
    if (who) {
      m.points += HUMAN.found;
      m.found++;
      who.points += HUMAN.caught;
      who.caught++;
      // A moment between two, so that a finger held on somebody is not two of them.
      m.waitUntil = now + 1000;
      client.send(HUMAN_S2C.POINTED, { hit: true, name: who.name } satisfies HumanPointedMsg);
      this.clients.find((c) => c.sessionId === who.session)?.send(HUMAN_S2C.CAUGHT, { by: m.name } satisfies HumanCaughtMsg);
      if (who.session) this.wear(who);
      this.stir();
      this.tell(who);
    } else {
      m.points += HUMAN.wrong;
      m.wrong++;
      m.waitUntil = now + HUMAN.waitS * 1000 * this.pace;
      client.send(HUMAN_S2C.POINTED, { hit: false } satisfies HumanPointedMsg);
    }
    this.tell(m);
  }

  protected tick(dtMs: number): void {
    super.tick(dtMs);
    const now = Date.now();
    const { poses, strayed } = this.crowd.advance(this.state.walkers.values(), now);
    for (const { id, pose } of poses) {
      const w = this.state.walkers.get(id);
      if (w) Object.assign(w, pose);
    }
    for (const id of strayed) this.lose(id);
    if (strayed.length) this.fill();
    if (now - this.lookedAt < LOOK_MS) return;
    const dt = Math.min(500, now - this.lookedAt) / 1000;
    this.lookedAt = now;
    if (this.phase === "round") this.watch(now, dt);
    // Nobody waits for their friends in the dark: the morning again.
    else if (this.phase === "lobby" || this.phase === "over") {
      const hour = (((now - this.epochMs) / WORLD.dayMs) % 1) * 24;
      if (hour < HUMAN.lobbyTill) return;
      this.epochMs = epochFor(WORLD.epochMs, WORLD.dayMs, now, HUMAN.hour);
      for (const id of [...this.crowd.ids()]) this.lose(id);
      this.crowd.dawn(now, this.epochMs);
      this.fill();
      this.tellAll();
    }
  }

  /** Errands run, and friends walked past. */
  private watch(now: number, dt: number): void {
    const bell = this.until - now <= HUMAN.bellS * 1000 * this.pace;
    const here = this.here().flatMap((m) => {
      const w = m.body ? this.state.walkers.get(m.body) : undefined;
      return w?.here ? [{ m, w }] : [];
    });
    for (const { m, w } of here) {
      if (!bell && m.errand) {
        m.stood = w.speed < 0.3 && Math.hypot(w.x - m.errand.x, w.y - m.errand.y) <= HUMAN.errandM ? m.stood + dt : 0;
        if (m.stood >= HUMAN.errandS) {
          m.points += HUMAN.errand;
          Object.assign(m, { last: m.errand, errand: null, stood: 0, nextAt: now + HUMAN.errandEveryS * 1000 * this.pace });
          this.tell(m);
        }
      } else if (!bell && now >= m.nextAt) {
        m.errand = this.crowd.errandFrom(w, m.last);
        m.nextAt = now + 2000;
        if (m.errand) this.tell(m);
      }
      for (const o of here) {
        if (o.m === m) continue;
        const k = `${m.n}>${o.m.n}`, d = Math.hypot(o.w.x - w.x, o.w.y - w.y);
        if (d < PAST_M[0]) this.near.add(k);
        else if (d > PAST_M[1] && this.near.delete(k)) o.m.passed++;
      }
    }
  }

  // ── what the pages are told ────────────────────────────────────────────────

  private mine(m: Mate): HumanMineMsg {
    return { points: m.points, waitUntil: m.waitUntil, errand: m.errand };
  }
  private tell(m: Mate): void {
    this.clients.find((c) => c.sessionId === m.session)?.send(HUMAN_S2C.MINE, this.mine(m));
  }
  private game(m: Mate): HumanGameMsg {
    return {
      now: Date.now(),
      phase: this.phase,
      round: this.round,
      until: this.until,
      epochMs: this.epochMs,
      you: m.n,
      host: this.host()?.n ?? 0,
      seats: this.room.seats,
      crowd: this.crowd.size,
      mates: [...this.mates.values()].map((o) => ({ n: o.n, name: o.name, here: o.session !== null })),
      ...(this.table ? { table: this.table } : {}),
    };
  }
  private tellAll(): void {
    for (const m of this.here()) this.clients.find((c) => c.sessionId === m.session)?.send(HUMAN_S2C.GAME, this.game(m));
  }
}
