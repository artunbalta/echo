/**
 * The first night (DECISIONS C131): twelve adults who do not know each other come into one copy of the
 * village at the same hour and play for forty minutes. Leaving, each says privately of everyone they met
 * "I would like to see them again" or not; where two said yes to each other, they are introduced the next
 * day at noon. The one question a night answers: would people want this again, and pay for it?
 *
 * WHAT A NIGHT IS NOT: no matching, no guess, no network, no echo, no personality question, no score. Who
 * is in a night is chosen by whoever made it, at random as far as this code knows.
 *
 * WHO IS MARKED. In a night room, and only there, every body is a person: a guest or the host. Each wears a
 * thin violet ring (`NIGHT.ring`, the colour the art bible keeps for live humans), so the sentence at the
 * door is true at every moment: everyone with a violet ring is a real person invited tonight, everyone else
 * is a villager the computer plays. No echo ever stands in for anyone here (C104 does not hold in a night).
 *
 * Pure. The room (apps/realtime) and the pages (apps/web) read these, so a number is one number.
 */
import { WALKER_ACTIVITIES, type WalkerActivity } from "./village.js";

/** The Colyseus room name of a night: a room of its own, apart from the village rooms friends make. */
export const NIGHT_ROOM = "night";

export const NIGHT = {
  /** Guests a night is made for. The host is number 0 and is never counted. */
  guests: 12,
  /** How long a night lasts, minutes. */
  minutes: 40,
  /** How long before the start the door opens, seconds: 20:50 for a night at 21:00. */
  doorS: 10 * 60,
  /** "Five minutes left": said this many seconds before the end. */
  warnS: 5 * 60,
  /** Two people have met when a line passed between them with T, or they stood closer than this... */
  metM: 5,
  /** ...for this many seconds in all. */
  metS: 60,
  /** The answers are shown at this hour the day after the night, the host's own clock. */
  revealHour: 12,
  /** A contact left for someone is erased this many days after the answers are shown. */
  contactDays: 14,
  /** The longest contact, characters. */
  contactMaxChars: 120,
  /** A night with fewer guests than this is not counted: it is held again. */
  minCame: 8,
  /** Go on if at least this share of those who came would come again (C131, set before any night). */
  again: 1 / 2,
  /** ...and at least this share really paid for a second night. */
  paid: 1 / 3,
  /** What the room knows goes to the web app this often, ms. */
  syncMs: 10_000,
  /** The walks go this often, ms, at the end, and when the server goes. */
  trackMs: 5 * 60_000,
  /** Samples of a walk a second, and bytes a sample. */
  trackHz: 10,
  sampleBytes: 16,
  /** The ring under a person's feet: the colour, and its radii in metres. */
  ring: "#a06cd5",
  ringInnerM: 0.42,
  ringOuterM: 0.5,
} as const;

/** What a page sends in a night, beyond what it sends in any room: to stop seeing someone, and to tell the host. */
export const NIGHT_C2S = { BLOCK: "nightBlock", TELL: "nightTell" } as const;

/**
 * What the room sends in a night: the server's clock and the night's end (`CLOCK`, on coming in and now and
 * then); "five minutes left" (`WARN`); the end (`END`, then the room closes); that this guest came in from
 * somewhere else and this connection is over (`REPLACED`); and, to the host only, that a guest told them
 * something about another (`TOLD`).
 */
export const NIGHT_S2C = { CLOCK: "nightClock", WARN: "nightWarn", END: "nightEnd", REPLACED: "nightReplaced", TOLD: "nightTold" } as const;

export interface NightClockMsg {
  /** The server's clock when sent, ms. */
  now: number;
  start: number;
  end: number;
}

export interface NightEndMsg {
  /** Over at its hour; put off by the host; or this guest taken out by the host. */
  reason: "over" | "postponed" | "removed";
}

/** To the host: a guest pressed "tell the host" while talking to another. Numbers only. */
export interface NightToldMsg {
  from: number;
  about: number;
  at: number;
}

/**
 * The ticket into a night (`signNight`): which night, which guest, which room, when it starts and ends, until
 * when it opens the door, and whether this guest said yes to their walk being kept. Handed only by the
 * POST behind "Come in" on the guest's own page, never by opening a link.
 */
export interface NightTicket {
  night: string;
  /** 0 is the host; 1 to `NIGHT.guests` the guests. */
  n: number;
  code: string;
  cell: string;
  /** ms */
  start: number;
  end: number;
  /** ms: after this the ticket opens nothing. */
  exp: number;
  /** Their walk may be kept (section 6 of the night's plan): only then does the room keep it. */
  track: boolean;
  /**
   * When it was handed, ms. Coming in again from somewhere else takes the body over (the phone, then the
   * computer), so the newest ticket is the guest's; one handed before it opens nothing while it is in use.
   */
  iat: number;
}

/** The handle of a guest's body in a night: `g0` the host, `g1`… the guests. Fixed, so a reload is the same person. */
export const nightBody = (n: number): string => `g${n}`;

/** The guest number of a body in a night, or null. */
export function nightGuestOf(id: unknown): number | null {
  if (typeof id !== "string" || !/^g(0|[1-9]\d?)$/.test(id)) return null;
  const n = Number(id.slice(1));
  return n <= NIGHT.guests ? n : null;
}

/** The key of what two guests share, the smaller number first. */
export const pairKey = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** Where a night is at `now`. */
export type NightPhase = "before" | "door" | "on" | "over" | "shown";

export function nightPhase(n: { start: number; end: number; reveal: number }, now: number): NightPhase {
  if (now < n.start - NIGHT.doorS * 1000) return "before";
  if (now < n.start) return "door";
  if (now < n.end) return "on";
  if (now < n.reveal) return "over";
  return "shown";
}

// ── what the room tells the web app (signed: `signNightRoom`) ─────────────────────

/** Two guests, as the room has seen them: when they first came close or spoke, seconds close, a line passed. */
export interface NightPair {
  a: number;
  b: number;
  /** ms, or null if they were never within `NIGHT.metM` and never spoke. */
  first: number | null;
  /** Seconds closer than `NIGHT.metM`, in all. */
  s: number;
  talked: boolean;
}

/** Whether two guests have met: a line passed between them with T, or a minute close. */
export const hasMet = (p: { s: number; talked: boolean }): boolean => p.talked || p.s >= NIGHT.metS;

export interface NightSync {
  kind: "hello" | "sync" | "end" | "shutdown";
  night: string;
  code: string;
  at: number;
  /** The guests inside now. */
  inside?: number[];
  /** When each guest first came in and last went out (null while inside), ms. */
  seen?: { n: number; in: number; out: number | null }[];
  pairs?: NightPair[];
  /** [who stopped seeing, whom]. */
  blocks?: [number, number][];
  tells?: NightToldMsg[];
  /** At the end: who was inside when it closed. */
  stayed?: number[];
}

/** One stretch of one guest's walk: `part` is ms from the start to its first sample; `bytes` base64. */
export interface NightTrackPart {
  kind: "track";
  night: string;
  code: string;
  n: number;
  part: number;
  bytes: string;
}

/** What the web app answers the room: the night's hours as they stand, who was taken out, and who stopped seeing whom. */
export interface NightRoomAnswer {
  start: number;
  end: number;
  reveal: number;
  removed: number[];
  blocks: [number, number][];
  /** On `hello` only, so a room that came up again goes on from where the last one was. */
  pairs?: NightPair[];
  seen?: { n: number; in: number; out: number | null }[];
}

// ── a walk, kept: sixteen bytes a sample ──────────────────────────────────────────

const ACTIVITIES = WALKER_ACTIVITIES;
/** A line this guest said: to whom, and how many letters. Never the line. */
export const WORD_SAID = 0x20;
/** A line said to this guest: when, and by whom where they too said yes; otherwise `UNKNOWN`. */
export const WORD_HEARD = 0x21;
/** A guest whose walk is not kept, named in someone else's. */
export const UNKNOWN_GUEST = 254;
/** A line said aloud, to whoever was near. */
export const ALOUD = 255;

export type NightSample =
  | { kind: "pose"; t: number; x: number; y: number; yaw: number; speed: number; activity: WalkerActivity }
  | { kind: "said" | "heard"; t: number; other: number; letters: number };

/**
 * One sample, at byte `at` of `view`: [i32 t ms from the start][f32 x][f32 y][i16 yaw][u8 speed /0.05][u8 kind]
 * for a pose; [i32 t][u8 other][u8 0][u16 letters][8 × 0][u8 kind] for a line. Little-endian.
 */
export function writeSample(view: DataView, at: number, s: NightSample): void {
  view.setInt32(at, Math.round(s.t), true);
  if (s.kind === "pose") {
    view.setFloat32(at + 4, s.x, true);
    view.setFloat32(at + 8, s.y, true);
    const yaw = Math.atan2(Math.sin(s.yaw), Math.cos(s.yaw));
    view.setInt16(at + 12, Math.round((yaw / Math.PI) * 32767), true);
    view.setUint8(at + 14, Math.max(0, Math.min(255, Math.round(s.speed / 0.05))));
    view.setUint8(at + 15, Math.max(0, ACTIVITIES.indexOf(s.activity)));
    return;
  }
  view.setUint8(at + 4, Math.max(0, Math.min(255, s.other)));
  view.setUint8(at + 5, 0);
  view.setUint16(at + 6, Math.max(0, Math.min(65535, s.letters)), true);
  for (let k = 8; k < 15; k++) view.setUint8(at + k, 0);
  view.setUint8(at + 15, s.kind === "said" ? WORD_SAID : WORD_HEARD);
}

/** Every sample in `bytes`, in order. A length that is not a whole number of samples reads as far as it goes. */
export function readSamples(bytes: Uint8Array): NightSample[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: NightSample[] = [];
  for (let at = 0; at + NIGHT.sampleBytes <= bytes.byteLength; at += NIGHT.sampleBytes) {
    const t = view.getInt32(at, true);
    const kind = view.getUint8(at + 15);
    if (kind === WORD_SAID || kind === WORD_HEARD) {
      out.push({ kind: kind === WORD_SAID ? "said" : "heard", t, other: view.getUint8(at + 4), letters: view.getUint16(at + 6, true) });
      continue;
    }
    out.push({
      kind: "pose",
      t,
      x: view.getFloat32(at + 4, true),
      y: view.getFloat32(at + 8, true),
      yaw: (view.getInt16(at + 12, true) / 32767) * Math.PI,
      speed: view.getUint8(at + 14) * 0.05,
      activity: ACTIVITIES[kind] ?? "stand",
    });
  }
  return out;
}
