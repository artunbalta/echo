/**
 * The brief an echo keeps its person's body by (DECISIONS C104), signed by the web app and read by the
 * village room.
 *
 * WHY SIGNED. The web app is where the person's record is kept (C103) and where the echo's calls and
 * standing are worked out; the room is where the body is. The page carries the brief between the two,
 * so the page could change it on the way: a forged brief would let an echo do, in a room of friends,
 * what it has not earned. Signed with the identity secret both already hold (`identityToken.ts`), the
 * room reads it as the web app wrote it, or not at all.
 *
 * WHAT IS NOT SECRET about it: nothing in it is sent on to anyone. The room keeps it beside the body,
 * on the server's side of the process, and uses it only to move that body.
 *
 * VERSION 2 (C119) also vouches for a copy of the person's point, by which the echo plays the body rather than walk
 * its person's own way back: the shared network the copy belongs to, and its fingerprint. The copy itself goes from
 * the page to the room beside the brief, and the web app never has it. A brief without one is version 1, word for
 * word as it was, so a room from before reads it.
 *
 * Reached by the `@echo/shared/standin` subpath, not the barrel: it imports `node:crypto` (see
 * `identityToken.ts` for why the barrel must not).
 */
import { createCipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { HUMAN, readHumanName, type HumanPass, type HumanTicket } from "./human.js";
import { identitySecretsFor } from "./identityToken.js";
import { NIGHT, type NightTicket } from "./night.js";
import { ROOM_VILLAGES, STAND_IN, STAND_IN_LEVELS, normalizeRoomCode, readSeal, type CopySeal, type StandInBrief, type StandInCall, type StandInLevel } from "./village.js";

const VERSION = "standin1";
/** With a copy vouched for (C119). */
const VERSION_2 = "standin2";
/** A word of its own in what is signed, so no signature over a brief can ever pass for one over anything else. */
const DOMAIN = "echo.standin";
const KIND = /^[a-z-]{1,40}$/;
const KINDS_MAX = 120;

const signature = (payload: string, secret: string) => createHmac("sha256", secret).update(`${DOMAIN}|${payload}`).digest("base64url");

/** The brief as a token: `standin1.<json, base64url>.<signature>`, `standin2` with a copy vouched for. */
export function signBrief(brief: StandInBrief, secret: string): string {
  if (!brief.sub) throw new Error("[standin] refusing to sign a brief for nobody");
  if (!secret) throw new Error("[standin] refusing to sign with an empty secret");
  const payload = `${brief.copy ? VERSION_2 : VERSION}.${Buffer.from(JSON.stringify(brief), "utf8").toString("base64url")}`;
  return `${payload}.${signature(payload, secret)}`;
}

function readCall(raw: unknown): StandInCall | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.call !== "string" || !KIND.test(c.call)) return null;
  if (typeof c.p !== "number" || !Number.isFinite(c.p) || c.p < 0 || c.p > 1) return null;
  if (!STAND_IN_LEVELS.includes(c.may as StandInLevel)) return null;
  return { call: c.call, p: c.p, may: c.may as StandInLevel };
}

/**
 * The brief a token carries, or null: not one, not signed by any of `secrets`, out of date at `now`, or
 * not in the shape the room reads. Null is the only failure, as `verifyIdentity`'s is.
 */
export function verifyBrief(token: unknown, secrets: readonly string[], now: number): StandInBrief | null {
  if (typeof token !== "string" || token.length > STAND_IN.briefMaxChars) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || (parts[0] !== VERSION && parts[0] !== VERSION_2)) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const offered = Buffer.from(parts[2]!, "base64url");
  let matched = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = Buffer.from(signature(payload, secret), "base64url");
    if (expected.length === offered.length && timingSafeEqual(expected, offered)) matched = true;
  }
  if (!matched) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.sub !== "string" || !b.sub || b.sub.length > 200) return null;
  if (typeof b.exp !== "number" || !Number.isFinite(b.exp) || b.exp <= now) return null;
  if (!b.calls || typeof b.calls !== "object" || Array.isArray(b.calls)) return null;
  const entries = Object.entries(b.calls as Record<string, unknown>);
  if (entries.length > KINDS_MAX) return null;
  const calls: Record<string, StandInCall> = {};
  for (const [kind, c] of entries) {
    const call = KIND.test(kind) ? readCall(c) : null;
    if (!call) return null;
    calls[kind] = call;
  }
  // Talking (C109): one of the three. A brief from before it has no word on it, and the room reads that as silent.
  if (b.talk !== undefined && !STAND_IN_LEVELS.includes(b.talk as StandInLevel)) return null;
  // The copy vouched for (C119): version 2 has one that can be read, and version 1 has none.
  let copy: CopySeal | null = null;
  if (parts[0] === VERSION_2 && !(copy = readSeal(b.copy))) return null;
  return { sub: b.sub, exp: b.exp, calls, ...(b.talk !== undefined ? { talk: b.talk as StandInLevel } : {}), ...(copy ? { copy } : {}) };
}

// ── a room's report to the web app (DECISIONS C105) ────────────────────────────────

/** Its own word in what is signed: a report's signature can pass for nothing else, and nothing else for it. */
const REPORT = "echo.away";

/** The signature a room sends beside a report's body, as the header `x-echo-room`. */
export function signReport(body: string, secret: string): string {
  if (!secret) throw new Error("[standin] refusing to sign with an empty secret");
  return createHmac("sha256", secret).update(`${REPORT}|${body}`).digest("base64url");
}

/** Whether `signature` is a room's over exactly `body`, by any of `secrets`. */
export function verifyReport(body: string, signature: unknown, secrets: readonly string[]): boolean {
  if (typeof signature !== "string" || !signature) return false;
  const offered = Buffer.from(signature, "base64url");
  let matched = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = Buffer.from(createHmac("sha256", secret).update(`${REPORT}|${body}`).digest("base64url"), "base64url");
    if (expected.length === offered.length && timingSafeEqual(expected, offered)) matched = true;
  }
  return matched;
}

// ── a room asking the web app what an echo would say (DECISIONS C109) ─────────────────

/** Its own word in what is signed: neither a report's nor a brief's signature can pass for a request to speak. */
const SPEAK = "echo.speak";

/** The signature a room sends beside a request to speak, as the header `x-echo-room`. */
export function signSpeak(body: string, secret: string): string {
  if (!secret) throw new Error("[standin] refusing to sign with an empty secret");
  return createHmac("sha256", secret).update(`${SPEAK}|${body}`).digest("base64url");
}

/** Whether `signature` is a room's request to speak over exactly `body`, by any of `secrets`. */
export function verifySpeak(body: string, signature: unknown, secrets: readonly string[]): boolean {
  if (typeof signature !== "string" || !signature) return false;
  const offered = Buffer.from(signature, "base64url");
  let matched = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = Buffer.from(createHmac("sha256", secret).update(`${SPEAK}|${body}`).digest("base64url"), "base64url");
    if (expected.length === offered.length && timingSafeEqual(expected, offered)) matched = true;
  }
  return matched;
}

// ── things passed between people in a room, and the voice a line is said in (DECISIONS C110) ──

const sign = (domain: string, body: string, secret: string) => {
  if (!secret) throw new Error("[standin] refusing to sign with an empty secret");
  return createHmac("sha256", secret).update(`${domain}|${body}`).digest("base64url");
};
const verify = (domain: string, body: string, signature: unknown, secrets: readonly string[]) => {
  if (typeof signature !== "string" || !signature) return false;
  const offered = Buffer.from(signature, "base64url");
  let matched = false;
  for (const secret of secrets) {
    if (!secret) continue;
    const expected = Buffer.from(createHmac("sha256", secret).update(`${domain}|${body}`).digest("base64url"), "base64url");
    if (expected.length === offered.length && timingSafeEqual(expected, offered)) matched = true;
  }
  return matched;
};

/** Its own word: a hand-over the room asks the web app to make, which no other signature passes for. */
const HAND = "echo.hand";

/** The signature a room sends beside a hand-over between two people (`HandRequest`), as `x-echo-room`. */
export const signHand = (body: string, secret: string): string => sign(HAND, body, secret);

/** Whether `signature` is a room's hand-over over exactly `body`, by any of `secrets`. */
export const verifyHand = (body: string, signature: unknown, secrets: readonly string[]): boolean => verify(HAND, body, signature, secrets);

/** Its own word: a line the room vouches was said to this person, by a body that looks like this. */
const VOICE = "echo.voice";

/** What a room vouches for when it hands a line on (`ToldVoice`), in the one order it is signed in. */
export interface ToldVoice {
  /** Who it was said to: only they may have it said aloud. */
  sub: string;
  cell: string;
  room: string;
  /** The look of the body that said it (`roomLookOf`): what its voice is picked from, as a villager's is. */
  seed: string;
  sex: "f" | "m";
  age: number;
  text: string;
  at: number;
}

const voiceBody = (v: ToldVoice) => JSON.stringify([v.sub, v.cell, v.room, v.seed, v.sex, v.age, v.text, v.at]);

/** The token beside a line handed on in a room, which the voice route reads it aloud on. */
export const signToldVoice = (v: ToldVoice, secret: string): string => sign(VOICE, voiceBody(v), secret);

/** Whether `token` is the room's for exactly this line, to this person, by any of `secrets`. */
export const verifyToldVoice = (v: ToldVoice, token: unknown, secrets: readonly string[]): boolean => verify(VOICE, voiceBody(v), token, secrets);

/**
 * Closed with a key that only its person's own browser has (C119), so that whoever keeps it for them cannot read it: AES-256-GCM,
 * base64 of twelve bytes drawn for it, the text, and the tag. The page opens it (`apps/web` `lib/recap.ts`). Null when there is no
 * key, or it is not one.
 */
export function closeFor(key: unknown, text: string): string | null {
  const k = typeof key === "string" && key.length <= 64 ? Buffer.from(key, "base64") : null;
  if (k?.length !== 32) return null;
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", k, iv);
  return Buffer.concat([iv, c.update(text, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
// ── a night: the ticket in, and what its room tells the web app (DECISIONS C131) ─────────

/** Its own word: a ticket into a night, which no other signature passes for and which passes for none. */
const NIGHT_WORD = "echo.night";
const NIGHT_VERSION = "night1";
/** A ticket is small: a handful of numbers and a code. */
const NIGHT_MAX_CHARS = 600;

/** The ticket as a token: `night1.<json, base64url>.<signature>`. */
export function signNight(ticket: NightTicket, secret: string): string {
  if (!secret) throw new Error("[night] refusing to sign with an empty secret");
  const payload = `${NIGHT_VERSION}.${Buffer.from(JSON.stringify(ticket), "utf8").toString("base64url")}`;
  return `${payload}.${sign(NIGHT_WORD, payload, secret)}`;
}

/**
 * The ticket a token carries, or null: not one, not signed by any of `secrets`, past its `exp` at `now`, or not
 * in the shape a room reads. Null is the only failure.
 */
export function verifyNight(token: unknown, secrets: readonly string[], now: number): NightTicket | null {
  if (typeof token !== "string" || token.length > NIGHT_MAX_CHARS) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== NIGHT_VERSION) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  if (!verify(NIGHT_WORD, payload, parts[2], secrets)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (typeof t.night !== "string" || !t.night || t.night.length > 64) return null;
  if (!Number.isInteger(t.n) || (t.n as number) < 0 || (t.n as number) > NIGHT.guests) return null;
  const code = normalizeRoomCode(t.code);
  if (!code || code !== t.code || typeof t.cell !== "string" || !ROOM_VILLAGES.includes(t.cell)) return null;
  if (!num(t.start) || !num(t.end) || !num(t.exp) || !((t.end as number) > (t.start as number))) return null;
  if ((t.exp as number) <= now) return null;
  if (typeof t.track !== "boolean" || !num(t.iat)) return null;
  return { night: t.night, n: t.n as number, code, cell: t.cell, start: t.start as number, end: t.end as number, exp: t.exp as number, track: t.track, iat: t.iat as number };
}

/** Its own word: what a night's room tells the web app (`NightSync`, `NightTrackPart`). */
const NIGHT_ROOM_WORD = "echo.nightroom";

/** The signature a night's room sends beside what it tells the web app, as `x-echo-room`. */
export const signNightRoom = (body: string, secret: string): string => sign(NIGHT_ROOM_WORD, body, secret);

/** Whether `signature` is a night room's over exactly `body`, by any of `secrets`. */
export const verifyNightRoom = (body: string, signature: unknown, secrets: readonly string[]): boolean => verify(NIGHT_ROOM_WORD, body, signature, secrets);

// ── who's human (C140): the ticket into a game, and the pass that opens a larger one ──

const HUMAN_WORD = "echo.human";
const HUMAN_VERSION = "human1";
const PASS_WORD = "echo.humanpass";
const PASS_VERSION = "humanpass1";
const HUMAN_MAX_CHARS = 1000;

const token = (word: string, version: string, body: unknown, secret: string): string => {
  if (!secret) throw new Error("[human] refusing to sign with an empty secret");
  const payload = `${version}.${Buffer.from(JSON.stringify(body), "utf8").toString("base64url")}`;
  return `${payload}.${sign(word, payload, secret)}`;
};
const opened = (word: string, version: string, raw: unknown, secrets: readonly string[]): Record<string, unknown> | null => {
  if (typeof raw !== "string" || raw.length > HUMAN_MAX_CHARS) return null;
  const parts = raw.split(".");
  if (parts.length !== 3 || parts[0] !== version || !verify(word, `${parts[0]}.${parts[1]}`, parts[2], secrets)) return null;
  try {
    const body: unknown = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8"));
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
const id = (v: unknown): v is string => typeof v === "string" && /^[\w-]{8,80}$/.test(v);
const time = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The ticket as a token: `human1.<json, base64url>.<signature>`. */
/**
 * The keys a game's tickets and passes are signed with: its own where it has one, the village's where it has not. With its
 * own it can be open where the rest of the village is not yet, and changing it ends every pass and nothing else.
 */
export function humanSecretsFor(env: { readonly [name: string]: string | undefined }): string[] {
  const own = env.ECHO_HUMAN_SECRET;
  return identitySecretsFor({ secret: own || env.ECHO_IDENTITY_SECRET, previous: own ? undefined : env.ECHO_IDENTITY_SECRET_OLD, vercelEnv: env.VERCEL_ENV, nodeEnv: env.NODE_ENV });
}

export const signHuman = (ticket: HumanTicket, secret: string): string => token(HUMAN_WORD, HUMAN_VERSION, ticket, secret);

/** The ticket a token carries, or null: not one, not signed by any of `secrets`, past its `exp`, or not in the shape a room reads. */
export function verifyHuman(raw: unknown, secrets: readonly string[], now: number): HumanTicket | null {
  const t = opened(HUMAN_WORD, HUMAN_VERSION, raw, secrets);
  if (!t) return null;
  const code = normalizeRoomCode(t.code), name = readHumanName(t.name), { seats, rooms } = t;
  if (!code || code !== t.code || typeof t.cell !== "string" || !ROOM_VILLAGES.includes(t.cell) || !id(t.sub) || !name || name !== t.name) return null;
  if (typeof t.host !== "boolean" || !time(t.exp) || t.exp <= now || !(t.pass === null || id(t.pass))) return null;
  if (!Number.isInteger(seats) || (seats as number) < 2 || (seats as number) > HUMAN.most || !Number.isInteger(rooms) || (rooms as number) < 1) return null;
  return { code, cell: t.cell, sub: t.sub, name, host: t.host, seats: seats as number, pass: t.pass, rooms: rooms as number, exp: t.exp };
}

export const signHumanPass = (pass: HumanPass, secret: string): string => token(PASS_WORD, PASS_VERSION, pass, secret);

/** The pass a token carries, run out or not (`exp` says), or null when it is none of ours. */
export function readHumanPass(raw: unknown, secrets: readonly string[]): HumanPass | null {
  const p = opened(PASS_WORD, PASS_VERSION, raw, secrets);
  if (!p || !id(p.id) || !(p.kind === "evening" || p.kind === "team") || !time(p.from) || !time(p.exp)) return null;
  if (!(p.by === "paid" || p.by === "given" || p.by === "practice") || !(p.sub === undefined || id(p.sub))) return null;
  return { id: p.id, kind: p.kind, from: p.from, exp: p.exp, by: p.by, ...(p.sub ? { sub: p.sub } : {}) };
}
