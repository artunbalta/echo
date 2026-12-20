/**
 * An agent's wish, carried out by the page (DECISIONS C125; section 13.1 of the owner's instruction): "let my echo walk around
 * the village while I am out".
 *
 * WHY THE PAGE. What the echo has learned is in this browser and nowhere else, who somebody is in the village is this browser's
 * too, and whether their echo may take their place is theirs to say in the village (C103). Forenod has none of that. It only
 * writes the wish down, for somebody who has switched it on in their own settings there; a page of the village left open picks
 * it up here, does it, and says what came of it. Nobody does it when no page is open, and the agent is told so.
 *
 * WHAT THE WISH CAN SAY: go, with the code of a room or without one; have a look; come back. Nothing about what the echo may do:
 * that is in the brief the web app signs from what it has earned (C103, C109), asked for here as it is on leaving a room.
 *
 * HOW IT GOES. The body goes into the room by a connection of its own, stands where this page's body stands, is handed the brief
 * and the copy (C119), and the connection leaves: from there on it is an echo keeping a place like any other, up to its time,
 * and the door of the village offers to watch it. The page stays as it is. Only a page that stands in that very room itself
 * gives its own body over, and takes it back at the next touch.
 *
 * A PAGE NOBODY LOOKS AT has its clocks slowed by the browser. So nothing here goes round in circles: it waits for a message,
 * with one clock for when none comes.
 *
 * `Courier` is what to do when; `village` is how it is done in the real one. The tests have a village of their own.
 */
import { Client, type Room } from "colyseus.js";
import { VILLAGE_C2S, VILLAGE_ROOM, VILLAGE_S2C, newRoomCode, normalizeRoomCode, type AwayEntry, type BriefMsg, type KeepsMsg, type PoseMsg, type Recap, type WatchMsg, type YouMsg } from "@echo/shared";

import { config } from "./config";
import { ensureIdentity, identityHeaders, identityToken } from "./identity";
import { lending, renew } from "./lend";
import { ROOM_KEPT_KEY, recapKey } from "./recap";
import { joinRoom, keptIn, leaveRoom, roomView, roomable } from "./villageRoom";
import type { Seen } from "./walkWords";

/** What there is to do, as Forenod says it (`apps/api/src/walk.ts` `Job`). */
export interface Job {
  id: string;
  state: "asked" | "going" | "out";
  room?: string;
  since?: number;
  until?: number;
  stop?: true;
  look?: true;
}
/** Why it cannot go: they are here themselves, have not let it, no village with rooms, no answer from the rooms, a full one, or it did not take. */
export type Why = "here" | "no_yes" | "nowhere" | "offline" | "full" | "lost";
export interface Out {
  cell: string;
  room: string;
  place: string;
  /** Not known when it was out already. */
  how?: "plays" | "walks";
  since: number;
  until: number;
}
/** What an echo did: the moments it met, and where it played the story of it (C119). */
export interface Did {
  log: AwayEntry[];
  recap?: Recap;
}
export interface Ended extends Did {
  ended: number;
}
export interface Village {
  /** Whether their person is in the village themselves. */
  here(): boolean;
  send(room?: string): Promise<Out | Why>;
  /** What it has met so far. Null where nothing is kept in that room, or nobody answers. */
  look(room: string): Promise<Did | null>;
  /** Back from that room, with what it did. Null where there was nothing to bring back. */
  back(room: string): Promise<Ended | null>;
  /** What the web app has of a keeping in that room that began about then. */
  kept(room: string, since: number): Promise<Ended | null>;
}
export interface Site {
  ask(): Promise<{ on: boolean; walk: Job | null }>;
  /** False: somebody else has it, or it has moved on. */
  say(id: string, what: object): Promise<boolean>;
}

const hex = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** Left with a walk, so that the village can say by itself that it is over when this page is shut: whose it was, to whoever knows already. */
export const fingerprint = (walk: string, subject: string): Promise<string> => hex(`forenod-walk|${walk}|${subject}`);

export class Courier {
  /** Whether their agents may ask at all, as Forenod said last. */
  on = false;
  private at: Promise<void> | null = null;
  private again = false;

  constructor(
    private site: Site,
    private village: Village,
    private words: (did: Did) => Seen,
    private subject: () => Promise<string>,
    private now: () => number = Date.now,
  ) {}

  /** See whether there is anything to do, and do it. One thing at a time: news that comes meanwhile is looked at after. */
  turn(): Promise<void> {
    this.again = true;
    return (this.at ??= this.round().finally(() => {
      this.at = null;
    }));
  }
  private async round(): Promise<void> {
    while (this.again) {
      this.again = false;
      const { on, walk } = await this.site.ask();
      this.on = on;
      if (!walk) continue;
      if (walk.state === "asked") await this.send(walk);
      else if (walk.state === "out" && walk.room) await this.out(walk, walk.room);
    }
  }
  private async send({ id, room }: Job): Promise<void> {
    if (!(await this.site.say(id, { state: "going" }))) return;
    const r = this.village.here() ? "here" : await this.village.send(room).catch((): Why => "lost");
    if (typeof r === "string") await this.site.say(id, { state: "cannot", why: r });
    else await this.site.say(id, { state: "out", ...r, who: await fingerprint(id, await this.subject()) });
  }
  private async out(w: Job, room: string): Promise<void> {
    const { since = 0, until = 0 } = w, over = this.now() >= until;
    if (w.stop || over) {
      // brought back, or it had come back already and the web app has what it did
      const b = (over ? null : await this.village.back(room)) ?? (await this.village.kept(room, since));
      await this.site.say(w.id, { state: "back", ended: Math.round(b?.ended ?? Math.min(this.now(), until)), seen: b && this.words(b) });
    } else if (w.look) {
      const so = await this.village.look(room);
      if (so) return void (await this.site.say(w.id, { state: "seen", seen: this.words(so) }));
      const b = await this.village.kept(room, since);
      if (b) await this.site.say(w.id, { state: "back", ended: Math.round(b.ended), seen: this.words(b) });
    }
  }
  /** Their person said no, or had it all erased: what Forenod has of it goes too, and one that is out is out no more. */
  async forget(): Promise<void> {
    if (!this.on) return;
    const { walk } = await this.site.ask();
    if (walk?.state === "out") await this.site.say(walk.id, { state: "back", ended: this.now(), seen: null });
  }
}

// ── the real village ──────────────────────────────────────────────────────────────────

/** How long a room is given to say something, ms. The agent's call waits for 35 s in all. */
const ANSWER_MS = 6000;
/** What the web app has of a keeping is of this walk when the two began this near each other, ms. */
const SAME_MS = 60_000;

const enter = async (how: "join" | "joinOrCreate", cell: string, code: string, watch = false): Promise<Room> => {
  const userId = await ensureIdentity();
  const r = await new Client(config.realtimeUrl)[how](VILLAGE_ROOM, { cell, code, userId, token: identityToken(), ...(watch ? { watch: true } : {}) });
  r.onMessage("*", () => {});
  return r;
};
const within = <T>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);
/** Ask the room something, and what it says to it. */
const answer = <T>(r: Room, kind: string, ask: () => void): Promise<T | null> => {
  const said = new Promise<T>((ok) => void r.onMessage(kind, (m: T) => ok(m)));
  ask();
  return within(said, ANSWER_MS);
};
const did = ({ log, recap }: Did): Did => ({ log, ...(recap ? { recap } : {}) });
const went = (r: Room): Promise<unknown> => within(Promise.resolve(r.leave(true)).catch(() => {}), ANSWER_MS);
const why = (e: unknown): Why => (/full|maxClients|locked/i.test(e instanceof Error ? e.message : String(e ?? "")) ? "full" : "offline");

async function watched(cell: string, code: string): Promise<WatchMsg | null> {
  const r = await within(enter("join", cell, code, true).catch(() => null), ANSWER_MS);
  if (!r) return null;
  const m = await answer<WatchMsg>(r, VILLAGE_S2C.WATCH, () => r.send(VILLAGE_C2S.WHO));
  void went(r);
  return m;
}

/** `cell`: the village this page shows. `place`: its name, and where the page's body stands in it on dry ground. */
export function village(cell: () => string, place: () => { name: string; at: PoseMsg } | null, used: () => boolean): Village & { touched(): void } {
  /** The room this page's own body was given over in, to be taken back at the next touch. */
  let gave: { cell: string; code: string } | null = null;

  /** The brief their echo keeps a place by, and the copy it plays by where the room can read one. False: they have not let it. */
  async function brief(nets: readonly string[]): Promise<BriefMsg | false> {
    await renew(nets);
    const l = lending(), copy = l && nets.includes(l.net) ? l : null;
    const r = await fetch("/api/echo/standin", {
      headers: identityHeaders({ "content-type": "application/json" }),
      ...(copy ? { method: "POST", body: JSON.stringify({ copy: { net: copy.net, sha256: copy.sha256 } }) } : {}),
    });
    const d = r.ok ? ((await r.json()) as { on?: boolean; brief?: string; lent?: string }) : null;
    if (!d?.on || !d.brief) return false;
    // and what closes the moments it is told by, in the record kept for this browser (`recap.ts`)
    const key = copy && recapKey();
    return copy && d.lent ? { token: d.lent, copy: copy.text, ...(key ? { key } : {}) } : { token: d.brief };
  }

  async function into(code: string, stand: { name: string; at: PoseMsg }): Promise<"plays" | "walks" | Why> {
    const c = cell();
    const r = await within(enter("joinOrCreate", c, code), ANSWER_MS * 2);
    if (!r) return "offline";
    try {
      const you = await answer<YouMsg>(r, VILLAGE_S2C.YOU, () => r.send(VILLAGE_C2S.WHO));
      if (!you) return "lost";
      const b = await brief(you.nets ?? []);
      if (!b) return "no_yes";
      const keeps = await answer<KeepsMsg>(r, VILLAGE_S2C.KEEPS, () => r.send(VILLAGE_C2S.BRIEF, b));
      if (!keeps) return "lost";
      r.send(VILLAGE_C2S.POSE, { ...(you.at ?? stand.at), speed: 0, activity: "stand" } satisfies PoseMsg);
      return keeps.how;
    } finally {
      await went(r);
    }
  }

  return {
    here: used,
    touched() {
      const g = gave;
      gave = null;
      if (g && cell() === g.cell) void joinRoom(g.cell, g.code);
    },
    async send(asked) {
      const c = cell(), stand = place();
      if (!roomable(c) || !stand) return "nowhere";
      const v = roomView(), kept = keptIn(c);
      let code = normalizeRoomCode(asked) ?? newRoomCode(), how: "plays" | "walks" | undefined;
      // It keeps a place already, since they left a room by themselves: that is the walk, or it comes back from there first.
      if (kept && (!asked || code === kept.code)) {
        const m = await watched(c, kept.code);
        if (m) return { cell: c, room: kept.code, place: stand.name, since: m.since, until: m.until };
      } else if (kept) await this.back(kept.code);
      if (v.status === "in" && v.code) {
        // The page stands in a room: its own body is the one that goes on there, and there is no second one to send elsewhere.
        if (asked && code !== v.code) return "here";
        if (!v.keeps) return "no_yes";
        [code, how] = [v.code, v.keeps];
        gave = { cell: c, code };
        leaveRoom();
      } else {
        const r = await into(code, stand).catch(why);
        if (r !== "plays" && r !== "walks") return r;
        how = r;
      }
      const m = await watched(c, code);
      if (!m) return "lost";
      try {
        localStorage.setItem(ROOM_KEPT_KEY, JSON.stringify({ cell: c, code, at: m.since }));
      } catch {
        // Not offered at the door, then.
      }
      return { cell: c, room: code, place: stand.name, ...(how ? { how } : {}), since: m.since, until: m.until };
    },
    look: async (code) => watched(cell(), code),
    async back(code) {
      // Only where something is kept: coming in anywhere else would make a room.
      if (!(await watched(cell(), code))) return null;
      const r = await within(enter("joinOrCreate", cell(), code).catch(() => null), ANSWER_MS);
      if (!r) return null;
      const you = await answer<YouMsg>(r, VILLAGE_S2C.YOU, () => r.send(VILLAGE_C2S.WHO));
      r.send(VILLAGE_C2S.BRIEF, { token: null } satisfies BriefMsg);
      await went(r);
      try {
        localStorage.removeItem(ROOM_KEPT_KEY);
      } catch {
        // The room says that there is nothing to watch.
      }
      return you?.away ? { ended: you.away.until, ...did(you.away) } : null;
    },
    async kept(code, since) {
      await ensureIdentity();
      const r = await fetch("/api/echo/keeping", { headers: identityHeaders() });
      const d = r.ok ? ((await r.json()) as { records?: ({ room: string; since: number; until: number } & Did)[] }) : null;
      const k = d?.records?.find((x) => x.room === code && Math.abs(x.since - since) < SAME_MS);
      return k ? { ended: k.until, ...did(k) } : null;
    },
  };
}
