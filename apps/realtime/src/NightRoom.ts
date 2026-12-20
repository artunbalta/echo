/**
 * A night's room (DECISIONS C131): one copy of the village for twelve guests who do not know each other and
 * the host, for forty minutes, entered only with a ticket the web app signed (`signNight`).
 *
 * A VILLAGE ROOM, WITH THESE DIFFERENCES, and no other. Its walking, earshot, lines to one person, offers and
 * the rest are `VillageRoom`'s, unchanged.
 *
 * - **The door is a ticket.** No ticket, one past its time, a forged one or one for another night is refused,
 *   and so is a ticket handed before the one in use (`iat`). Watching is refused: there is no echo to watch.
 * - **No echo, ever.** `keep()` is false and a brief is not read, so a guest who leaves leaves with their
 *   body. Every body here is a person, which is what lets the page ring them all (C131).
 * - **A body is a guest's number** (`g1`…`g12`, the host `g0`), and its look is drawn from the night and the
 *   number (`roomLookOf("<night>:<n>", code)`), so a reload, a dropped connection or a server that came up
 *   again brings back the same person. Coming in from somewhere else (the phone, then the computer) takes the
 *   body over; the other connection is told and let go, and the people in the room do not change in number.
 * - **The clock is the room's.** At the end it says so to everyone at once and closes; before, it says "five
 *   minutes left". New comers are refused once it is over.
 * - **Who met whom** (`NIGHT.metM`, `NIGHT.metS`): a line passed with T, or a minute in all closer than five
 *   metres while the night is on. The host is not counted.
 * - **Stopping seeing someone** (`NIGHT_C2S.BLOCK`). From then on neither is sent the other's body
 *   (`NightState`'s per-page views) nor any line or offer of theirs, and they are never introduced. The one
 *   stopped is told nothing.
 * - **Telling the host** (`NIGHT_C2S.TELL`): to the host's page at once if they are in, and to the web app
 *   with the guests' numbers.
 * - **Their walk, for those who said yes** (section 6 of the plan): ten samples a second of where, which way,
 *   how fast and what doing, sixteen bytes each; and of a line only when, to whom and how many letters. The
 *   line itself is written nowhere. Nothing is computed from any of it.
 *
 * WHAT GOES TO THE WEB APP, signed with a word of its own (`signNightRoom`): who is inside, who met whom,
 * who stopped seeing whom and what the host was told, every ten seconds and at once after a block or a
 * tell; the walks every five minutes; and all of it at the end and when the server goes. A room made again
 * after a restart asks first what the last one knew (`hello`), so nobody's meetings are lost in between.
 */
import type { Client } from "@colyseus/core";
import { StateView } from "@colyseus/schema";
import {
  ALOUD,
  NIGHT,
  NIGHT_C2S,
  NIGHT_S2C,
  ROOM,
  UNKNOWN_GUEST,
  nightBody,
  nightGuestOf,
  pairKey,
  roomLookOf,
  writeSample,
  type NightClockMsg,
  type NightEndMsg,
  type NightPair,
  type NightRoomAnswer,
  type NightSample,
  type NightSync,
  type NightTicket,
  type NightToldMsg,
  type NightTrackPart,
} from "@echo/shared";
import { identitySecretsFor } from "@echo/shared/identity";
import { signNightRoom, verifyNight } from "@echo/shared/standin";

import { VillageRoom } from "./VillageRoom.js";
import { NightState, Walker, type VillageState } from "./villageState.js";

interface NightOptions {
  cell?: unknown;
  code?: unknown;
  ticket?: unknown;
  watch?: unknown;
}

const secrets = () =>
  identitySecretsFor({
    secret: process.env.ECHO_IDENTITY_SECRET,
    previous: process.env.ECHO_IDENTITY_SECRET_OLD,
    vercelEnv: process.env.VERCEL_ENV,
    nodeEnv: process.env.NODE_ENV,
  });

/** How long the web app is given to answer, ms. */
const WEB_MS = 4000;
/** A stretch of walk is sent once it holds this many samples: five minutes at ten a second. */
const PART_BYTES = (NIGHT.trackMs / 1000) * NIGHT.trackHz * NIGHT.sampleBytes;
/** Stretches kept for a web app that does not answer, per guest, before the oldest is let go. */
const UNSENT_MAX = 24;
/** One tell about the same guest from the same guest a minute, at most. */
const TELL_EVERY_MS = 60_000;
/** How often what the room knows goes to the web app, ms: `NIGHT.syncMs`, shorter where a test says so. */
const syncMs = () => {
  const v = Number(process.env.ECHO_NIGHT_SYNC_MS);
  return Number.isFinite(v) && v > 0 ? Math.min(v, NIGHT.syncMs) : NIGHT.syncMs;
};
/** How long a page coming in to a body still standing has to take its place there, ms (as `VillageRoom`'s). */
const PLACE_MS = 5000;

interface Guest {
  n: number;
  /** The newest ticket that came in, and whether its guest said yes to their walk being kept. */
  iat: number;
  track: boolean;
  firstIn: number | null;
  lastOut: number | null;
  /** Their walk since the last stretch was cut: the bytes, how many are used, and the first sample's time. */
  buf: Uint8Array;
  used: number;
  part: number | null;
  /** Stretches cut and not yet taken by the web app. */
  unsent: NightTrackPart[];
}

type Waiting = PromiseLike<unknown> & { reject(e?: unknown): void };

export class NightRoom extends VillageRoom {
  maxClients = NIGHT.guests + 1 + 8;
  /** Which night, and its hours as the web app last said them. */
  private night = { id: "", start: 0, end: 0, reveal: 0 };
  private guests = new Map<number, Guest>();
  /** Which connection moves each body now: the newest to come in for it. */
  private owner = new Map<string, string>();
  /** Connections waiting to come back, by session id: told no when their guest came in from somewhere else. */
  private waiting = new Map<string, Waiting>();
  private pairs = new Map<string, NightPair>();
  /** `a>b`: guest a stopped seeing guest b. */
  private blocks = new Set<string>();
  private removed = new Set<number>();
  private tells: NightToldMsg[] = [];
  private lastTell = new Map<string, number>();
  private over = false;
  private stayed: number[] | null = null;
  private timers: { clear(): void }[] = [];
  private syncing = false;
  /** A sync asked for while one was on its way: sent as soon as that one is back. */
  private resync = false;
  private flushed = false;
  /** When the walks were last sampled: ten times a second by the clock, whatever the room's step (C131). */
  private sampledAt = 0;
  /** The web app's answer to `hello`: who comes in waits for it, so nobody is let in that was taken out. */
  private ready: Promise<void> = Promise.resolve();

  protected makeState(): VillageState {
    // The same shape, with the bodies sent per page (`refreshViews`).
    return new NightState() as unknown as VillageState;
  }

  onCreate(options: NightOptions) {
    const t = verifyNight(options.ticket, secrets(), Date.now());
    // A night's room is made by a guest of that night coming in, and by nothing else.
    if (!t || options.code !== t.code || options.cell !== t.cell || Date.now() >= t.end) throw new Error("night_refused");
    super.onCreate({ cell: t.cell, code: t.code });
    this.night = { id: t.night, start: t.start, end: t.end, reveal: 0 };
    this.onMessage(NIGHT_C2S.BLOCK, (client, raw) => this.block(client, raw));
    this.onMessage(NIGHT_C2S.TELL, (client, raw) => this.tell(client, raw));
    this.schedule();
    // The night as the web app has it, and what a room before this one knew of it (a restart, C106). Asked,
    // not waited for here: a room is found by the next guest only once this returns, and a second guest
    // pressing "Come in" in the same second must find this one, not make another.
    this.ready = this.tellWeb({ kind: "hello", night: t.night, code: t.code, at: Date.now() }).then((answer) => {
      if (answer) this.take(answer, true);
    });
    this.clock.setInterval(() => void this.sync("sync"), syncMs());
    this.clock.setInterval(() => void this.sendTracks(), NIGHT.trackMs);
  }

  async onAuth(_client: Client, options: NightOptions) {
    if (options.watch === true) throw new Error("night_no_watch");
    await this.ready;
    const now = Date.now();
    const t = verifyNight(options.ticket, secrets(), now);
    if (!t) throw new Error("night_ticket");
    if (t.night !== this.night.id || t.code !== this.state.code || t.cell !== this.state.cell) throw new Error("night_other");
    if (this.over || now >= this.night.end) throw new Error("night_over");
    if (now < this.night.start - NIGHT.doorS * 1000) throw new Error("night_not_yet");
    if (this.removed.has(t.n)) throw new Error("night_removed");
    // A ticket handed before the one in use opens nothing while that one is here: the phone that wakes up
    // after the computer came in does not take the body back.
    const g = this.guests.get(t.n);
    if (g && t.iat < g.iat && this.owner.has(nightBody(t.n))) throw new Error("night_replaced");
    return { uid: `night:${t.night}:${t.n}`, ticket: t };
  }

  onJoin(client: Client, _options: NightOptions, auth?: { uid: string; ticket: NightTicket }) {
    const t = auth!.ticket;
    const id = nightBody(t.n);
    const now = Date.now();
    let g = this.guests.get(t.n);
    if (!g) {
      g = { n: t.n, iat: t.iat, track: t.track, firstIn: null, lastOut: null, buf: new Uint8Array(PART_BYTES), used: 0, part: null, unsent: [] };
      this.guests.set(t.n, g);
    }
    if (t.iat >= g.iat) {
      g.iat = t.iat;
      // A yes or a no given again on coming in counts from now: a no stops the keeping at once.
      if (g.track && !t.track) this.cut(g);
      g.track = t.track;
    }
    g.firstIn ??= now;
    g.lastOut = null;
    // Come in from somewhere else: this connection takes the body, and the other one is over.
    const before = this.owner.get(id);
    if (before && before !== client.sessionId) this.replace(before);
    let w = this.state.walkers.get(id);
    // The body is still here (a reload, the phone then the computer): this page takes its place where it stands.
    const at = w?.here ? { x: w.x, y: w.y, yaw: w.yaw } : null;
    if (w && at) {
      w.speed = 0;
      w.poseAt = now;
      w.placeBy = now + PLACE_MS;
    }
    if (!w) {
      w = new Walker();
      w.id = id;
      w.refId = auth!.uid;
      const look = roomLookOf(`${t.night}:${t.n}`, this.state.code);
      w.lookSeed = look.seed;
      w.sex = look.sex;
      w.age = look.age;
      w.trade = look.trade;
      this.state.walkers.set(id, w);
    }
    this.owner.set(id, client.sessionId);
    this.seats.set(client.sessionId, id);
    this.yours.set(client.sessionId, at ? { id, at } : { id });
    client.view = new StateView();
    this.refreshViews();
    client.send(NIGHT_S2C.CLOCK, this.clockMsg());
  }

  async onLeave(client: Client, consented?: boolean) {
    const id = this.seats.get(client.sessionId);
    if (!id || this.owner.get(id) !== client.sessionId) {
      // A connection whose guest came in from somewhere else: nothing of theirs goes with it.
      this.seats.delete(client.sessionId);
      this.yours.delete(client.sessionId);
      return;
    }
    const w = this.state.walkers.get(id);
    // A body nobody moves stands, as in any room.
    if (w) {
      w.speed = 0;
      if (w.activity === "walk") w.activity = "stand";
    }
    if (!consented && !this.over) {
      const wait = this.allowReconnection(client, ROOM.reconnectS) as unknown as Waiting;
      this.waiting.set(client.sessionId, wait);
      try {
        await wait;
        return;
      } catch {
        // The window passed, or they came in from somewhere else.
      } finally {
        this.waiting.delete(client.sessionId);
      }
    }
    this.seats.delete(client.sessionId);
    this.yours.delete(client.sessionId);
    if (this.owner.get(id) !== client.sessionId) return;
    // No echo keeps it (C131): the body goes with its person.
    this.owner.delete(id);
    this.state.walkers.delete(id);
    const n = nightGuestOf(id);
    const g = n === null ? undefined : this.guests.get(n);
    if (g) g.lastOut = Date.now();
  }

  /** Never: no echo stands in for anyone in a night. */
  protected keep(): boolean {
    return false;
  }

  /** A brief is not read here: there is nobody's echo for it to be kept by. */
  protected brief(): void {}

  /** Only the connection that moves a body now moves it; one whose guest came in from somewhere else moves nothing. */
  protected bodyOf(client: Client): Walker | undefined {
    const id = this.seats.get(client.sessionId);
    return id && this.owner.get(id) === client.sessionId ? this.state.walkers.get(id) : undefined;
  }

  /** Whether guest `a` and guest `b` see each other: always, unless one stopped seeing the other. */
  private sees(a: number, b: number): boolean {
    return a === b || (!this.blocks.has(`${a}>${b}`) && !this.blocks.has(`${b}>${a}`));
  }

  protected reaches(from: Walker, to: Walker): boolean {
    const a = nightGuestOf(from.id);
    const b = nightGuestOf(to.id);
    return a !== null && b !== null && this.sees(a, b);
  }

  /**
   * Each page is sent exactly the bodies its guest may see: everyone but those they stopped seeing or who
   * stopped seeing them. A page coming in is among `this.clients` by its `onJoin` already.
   */
  private refreshViews(): void {
    for (const c of this.clients) {
      const view = c.view as StateView | undefined;
      if (!view) continue;
      const mine = this.seats.get(c.sessionId);
      const me = mine && this.owner.get(mine) === c.sessionId ? nightGuestOf(mine) : null;
      for (const w of this.state.walkers.values()) {
        const n = nightGuestOf(w.id);
        const may = me !== null && n !== null && this.sees(me, n);
        if (may && !view.has(w)) view.add(w);
        else if (!may && view.has(w)) view.remove(w);
      }
    }
  }

  /** Another connection took this one's guest: it is told, and let go; one waiting to come back is told no. */
  private replace(sessionId: string): void {
    this.waiting.get(sessionId)?.reject(new Error("night_replaced"));
    this.waiting.delete(sessionId);
    this.seats.delete(sessionId);
    this.yours.delete(sessionId);
    const c = this.clients.find((x) => x.sessionId === sessionId);
    if (!c) return;
    c.send(NIGHT_S2C.REPLACED, {});
    c.leave(4000);
  }

  /** A guest taken out by the host: told, and let go, and not let in again. */
  private kick(n: number, reason: NightEndMsg["reason"]): void {
    const s = this.owner.get(nightBody(n));
    if (!s) return;
    this.waiting.get(s)?.reject(new Error("night_removed"));
    const c = this.clients.find((x) => x.sessionId === s);
    if (!c) return;
    c.send(NIGHT_S2C.END, { reason } satisfies NightEndMsg);
    c.leave(4000);
  }

  private pairOf(a: number, b: number): NightPair {
    const key = pairKey(a, b);
    let p = this.pairs.get(key);
    if (!p) this.pairs.set(key, (p = { a: Math.min(a, b), b: Math.max(a, b), first: null, s: 0, talked: false }));
    return p;
  }

  private block(client: Client, raw: unknown): void {
    const w = this.bodyOf(client);
    const me = w ? nightGuestOf(w.id) : null;
    // Who, by the handle the page knows them by (`g7`).
    const whom = nightGuestOf(raw && typeof raw === "object" ? (raw as { who?: unknown }).who : raw);
    // A guest stops seeing a guest. Not the host, and not the host anyone: the host is there to keep the night.
    if (!me || !whom || whom === me || this.blocks.has(`${me}>${whom}`)) return;
    this.blocks.add(`${me}>${whom}`);
    this.refreshViews();
    // At once, so the web app has it before anything could lose it.
    void this.sync("sync");
  }

  private tell(client: Client, raw: unknown): void {
    const w = this.bodyOf(client);
    const from = w ? nightGuestOf(w.id) : null;
    const about = nightGuestOf(raw && typeof raw === "object" ? (raw as { about?: unknown }).about : raw);
    if (!from || about === null || about === 0 || about === from) return;
    const now = Date.now();
    const key = `${from}>${about}`;
    if (now - (this.lastTell.get(key) ?? 0) < TELL_EVERY_MS) return;
    this.lastTell.set(key, now);
    const msg: NightToldMsg = { from, about, at: now };
    this.tells.push(msg);
    const host = this.owner.get(nightBody(0));
    this.clients.find((c) => c.sessionId === host)?.send(NIGHT_S2C.TOLD, msg);
    void this.sync("sync");
  }

  /** A line said to one body reached them: the two have met, and each walk that is kept notes it. */
  protected told(to: Walker, from: Walker, text: string): void {
    super.told(to, from, text);
    const a = nightGuestOf(from.id);
    const b = nightGuestOf(to.id);
    if (a === null || b === null) return;
    const now = Date.now();
    if (a !== 0 && b !== 0) {
      const p = this.pairOf(a, b);
      p.talked = true;
      p.first ??= now;
    }
    this.word(a, "said", b, [...text].length, now);
    this.word(b, "heard", a, 0, now);
  }

  protected saidAloud(from: Walker, heard: readonly Walker[], text: string): void {
    const a = nightGuestOf(from.id);
    if (a === null) return;
    const now = Date.now();
    this.word(a, "said", ALOUD, [...text].length, now);
    for (const h of heard) {
      const b = nightGuestOf(h.id);
      if (b !== null) this.word(b, "heard", a, 0, now);
    }
  }

  /** A line in a kept walk: when, to or from whom, how many letters. Who, only where they too said yes. */
  private word(n: number, kind: "said" | "heard", other: number, letters: number, now: number): void {
    const g = this.guests.get(n);
    if (!g?.track || now < this.night.start || now >= this.night.end) return;
    const named = other === ALOUD || kind === "said" || this.guests.get(other)?.track ? other : UNKNOWN_GUEST;
    this.sample(g, { kind, t: now - this.night.start, other: named, letters });
  }

  private sample(g: Guest, s: NightSample): void {
    if (g.used + NIGHT.sampleBytes > g.buf.length) this.cut(g);
    if (g.part === null) g.part = s.t;
    writeSample(new DataView(g.buf.buffer, g.buf.byteOffset, g.buf.byteLength), g.used, s);
    g.used += NIGHT.sampleBytes;
  }

  /** What is kept of a walk so far becomes a stretch to send. */
  private cut(g: Guest): void {
    if (!g.used || g.part === null) return;
    g.unsent.push({ kind: "track", night: this.night.id, code: this.state.code, n: g.n, part: g.part, bytes: Buffer.from(g.buf.subarray(0, g.used)).toString("base64") });
    if (g.unsent.length > UNSENT_MAX) g.unsent.shift();
    g.used = 0;
    g.part = null;
  }

  protected tick(dtMs: number): void {
    super.tick(dtMs);
    const now = Date.now();
    if (now < this.night.start || now >= this.night.end || this.over) return;
    const here = [...this.state.walkers.values()].filter((w) => w.here);
    // Who stands close to whom, while the night is on. The host is not counted.
    for (let i = 0; i < here.length; i++) {
      for (let j = i + 1; j < here.length; j++) {
        const a = nightGuestOf(here[i]!.id);
        const b = nightGuestOf(here[j]!.id);
        if (!a || !b) continue;
        if (Math.hypot(here[i]!.x - here[j]!.x, here[i]!.y - here[j]!.y) >= NIGHT.metM) continue;
        const p = this.pairOf(a, b);
        p.first ??= now;
        p.s += dtMs / 1000;
      }
    }
    // Ten samples a second of each walk that may be kept, by the clock: the room steps far more often than that.
    const period = 1000 / NIGHT.trackHz;
    if (now - this.sampledAt < period) return;
    this.sampledAt = now - this.sampledAt < 2 * period ? this.sampledAt + period : now;
    for (const w of here) {
      const n = nightGuestOf(w.id);
      const g = n ? this.guests.get(n) : undefined;
      if (!g?.track) continue;
      this.sample(g, { kind: "pose", t: now - this.night.start, x: w.x, y: w.y, yaw: w.yaw, speed: w.speed, activity: w.activity as "walk" });
    }
  }

  private clockMsg(): NightClockMsg {
    return { now: Date.now(), start: this.night.start, end: this.night.end };
  }

  /** "Five minutes left" and the end, by the room's clock. */
  private schedule(): void {
    for (const t of this.timers) t.clear();
    this.timers = [];
    const now = Date.now();
    const warnAt = this.night.end - NIGHT.warnS * 1000;
    if (warnAt > now) this.timers.push(this.clock.setTimeout(() => this.broadcast(NIGHT_S2C.WARN, {}), warnAt - now));
    this.timers.push(this.clock.setTimeout(() => this.close("over"), Math.max(0, this.night.end - now)));
  }

  /** The end, for everyone at once: told, and let go. What the room knew goes to the web app as it closes. */
  private close(reason: NightEndMsg["reason"]): void {
    if (this.over) return;
    this.over = true;
    this.stayed = reason === "over" ? this.inside() : null;
    this.broadcast(NIGHT_S2C.END, { reason } satisfies NightEndMsg);
    void this.disconnect();
  }

  private inside(): number[] {
    return [...this.owner.keys()].map(nightGuestOf).filter((n): n is number => n !== null && n > 0);
  }

  private snapshot(kind: NightSync["kind"]): NightSync {
    return {
      kind,
      night: this.night.id,
      code: this.state.code,
      at: Date.now(),
      inside: this.inside(),
      seen: [...this.guests.values()].filter((g) => g.n > 0 && g.firstIn !== null).map((g) => ({ n: g.n, in: g.firstIn!, out: g.lastOut })),
      pairs: [...this.pairs.values()].map((p) => ({ ...p, s: Math.round(p.s * 10) / 10 })),
      blocks: [...this.blocks].map((k) => k.split(">").map(Number) as [number, number]),
      tells: this.tells.splice(0),
      ...(kind === "end" && this.stayed ? { stayed: this.stayed } : {}),
    };
  }

  private async sync(kind: "sync" | "end" | "shutdown"): Promise<void> {
    if (kind === "sync" && this.syncing) {
      this.resync = true;
      return;
    }
    this.syncing = true;
    try {
      const body = this.snapshot(kind);
      const answer = await this.tellWeb(body);
      if (!answer) {
        // Not heard: the tells wait for the next time.
        this.tells.unshift(...(body.tells ?? []));
        return;
      }
      this.take(answer, false);
    } finally {
      this.syncing = false;
      if (this.resync && kind === "sync") {
        this.resync = false;
        void this.sync("sync");
      }
    }
  }

  /** Each guest's walk so far, cut and sent, with any stretch an earlier time could not send. */
  private async sendTracks(): Promise<void> {
    for (const g of this.guests.values()) {
      this.cut(g);
      while (g.unsent.length) {
        const part = g.unsent[0]!;
        if (!(await this.tellWeb(part))) break;
        g.unsent.shift();
      }
    }
  }

  /** What the web app says back: the night's hours, who was taken out, who stopped seeing whom. */
  private take(a: NightRoomAnswer, first: boolean): void {
    const moved = a.start !== this.night.start || a.end !== this.night.end;
    this.night = { ...this.night, start: a.start, end: a.end, reveal: a.reveal };
    let changed = false;
    for (const [x, y] of a.blocks) {
      const key = `${x}>${y}`;
      if (this.blocks.has(key)) continue;
      this.blocks.add(key);
      changed = true;
    }
    if (first) {
      for (const p of a.pairs ?? []) this.pairs.set(pairKey(p.a, p.b), { a: Math.min(p.a, p.b), b: Math.max(p.a, p.b), first: p.first, s: p.s, talked: p.talked });
      for (const s of a.seen ?? []) {
        if (this.guests.has(s.n)) continue;
        this.guests.set(s.n, { n: s.n, iat: 0, track: false, firstIn: s.in, lastOut: s.out, buf: new Uint8Array(PART_BYTES), used: 0, part: null, unsent: [] });
      }
    }
    for (const n of a.removed) {
      if (this.removed.has(n)) continue;
      this.removed.add(n);
      this.kick(n, "removed");
    }
    if (changed) this.refreshViews();
    if (!moved) return;
    // Put off by the host: if the door is no longer open, everyone is told and let go; else the hours move.
    if (!first && Date.now() < this.night.start - NIGHT.doorS * 1000) return this.close("postponed");
    this.schedule();
    if (!first) this.broadcast(NIGHT_S2C.CLOCK, this.clockMsg());
  }

  private async tellWeb(msg: NightSync | NightTrackPart): Promise<NightRoomAnswer | null> {
    const url = process.env.ECHO_WEB_URL;
    const secret = secrets()[0];
    if (!url || !secret) return null;
    const body = JSON.stringify(msg);
    try {
      const r = await fetch(`${url.replace(/\/$/, "")}/api/night/room`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-echo-room": signNightRoom(body, secret) },
        body,
        signal: AbortSignal.timeout(WEB_MS),
      });
      if (!r.ok) return null;
      return readAnswer(await r.json());
    } catch {
      return null;
    }
  }

  /** What is left goes to the web app before the room goes: at the end, when everyone left, or when the server goes. */
  private async flush(kind: "sync" | "end" | "shutdown"): Promise<void> {
    if (this.flushed) return;
    this.flushed = true;
    await this.sync(kind);
    await this.sendTracks();
  }

  async onBeforeShutdown() {
    await this.flush("shutdown");
    // As `VillageRoom`'s: said here, or a timer Colyseus began for an empty room could keep the room, and the process, up.
    this.autoDispose = true;
    await this.disconnect();
  }

  async onDispose() {
    super.onDispose();
    await this.flush(this.over ? "end" : "sync");
  }
}

/** The web app's answer, as far as it is one. */
function readAnswer(raw: unknown): NightRoomAnswer | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  if (!num(a.start) || !num(a.end) || !num(a.reveal)) return null;
  const ints = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : []);
  const blocks = Array.isArray(a.blocks) ? a.blocks.filter((b): b is [number, number] => Array.isArray(b) && b.length === 2 && b.every(Number.isInteger)) : [];
  const pairs = Array.isArray(a.pairs)
    ? (a.pairs as Record<string, unknown>[]).filter((p) => p && Number.isInteger(p.a) && Number.isInteger(p.b) && num(p.s)).map((p) => ({ a: p.a as number, b: p.b as number, first: num(p.first) ? p.first : null, s: p.s as number, talked: p.talked === true }))
    : undefined;
  const seen = Array.isArray(a.seen)
    ? (a.seen as Record<string, unknown>[]).filter((s) => s && Number.isInteger(s.n) && num(s.in)).map((s) => ({ n: s.n as number, in: s.in as number, out: num(s.out) ? s.out : null }))
    : undefined;
  return { start: a.start, end: a.end, reveal: a.reveal, removed: ints(a.removed), blocks, ...(pairs ? { pairs } : {}), ...(seen ? { seen } : {}) };
}
