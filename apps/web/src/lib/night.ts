import "server-only";

/**
 * A night, as the web app holds it (DECISIONS C131): the guests' links, their tickets, whom each met, what
 * the answers come to, and the numbers the host sees at the end. The pages and routes read this; the room
 * keeps the night's minutes (`apps/realtime/src/NightRoom.ts`).
 *
 * A LINK IS A KEY. Each guest is given `/night/<key>`: 128 random bits, kept only as their SHA-256. Opening
 * it changes nothing (a messaging app opens every link it is sent, to draw a preview); the ticket into the
 * room is handed only by the POST behind "Come in" (`/api/night/enter`).
 *
 * WHAT ANYONE IS SHOWN of the others' answers: nothing before noon the next day; after, only the yeses that
 * were mutual, each with what that person left to be given. A no and no answer read alike, byte for byte.
 */
import { createHash, randomBytes } from "node:crypto";

import { NIGHT, hasMet, nightPhase, roomLookOf, type NightPair, type NightPhase, type NightRoomAnswer } from "@echo/shared";
import { signNight, verifyNight } from "@echo/shared/standin";
import { geographySampler, settlementAt, visitorName, worldClock, worldDayIndex, WORLD_EPOCH } from "@echo/planet";

import type { GuestRow, NightRow, NightStore, PairRow, VoteRow } from "./nightStore";
import { planet } from "./planet";
import { identitySecrets } from "./subject";

/** The cookie that carries a guest's way into the world and back: `<key>.<ticket>`, until the night ends. */
export const NIGHT_COOKIE = "echo_night";
/** A key as `newKey` makes it. */
export const KEY_RE = /^[A-Za-z0-9_-]{22}$/;
export const newKey = (): string => randomBytes(16).toString("base64url");
export const keyHash = (key: string): string => createHash("sha256").update(`echo-night:${key}`).digest("hex");
export const newNightId = (): string => randomBytes(9).toString("base64url");

/** The ticket for guest `n` (0 the host): handed by a POST only. Null where no secret is set. */
export function ticketFor(night: NightRow, n: number, track: boolean, now: number): string | null {
  const secret = identitySecrets()[0];
  if (!secret) return null;
  return signNight({ night: night.id, n, code: night.code, cell: night.cell, start: night.start, end: night.end, exp: night.end, track, iat: now }, secret);
}

export const phaseOf = (night: NightRow, now: number): NightPhase => nightPhase(night, now);

/** The village's naming culture, once a process: a body is named in it as a visitor is (C107). */
const cultures = new Map<string, string>();
function cultureOf(cell: string): string {
  const kept = cultures.get(cell);
  if (kept) return kept;
  let culture = "";
  try {
    const { field, calibration, commons, world } = planet();
    const day = worldDayIndex(worldClock(WORLD_EPOCH), Date.now());
    culture = settlementAt(world.seed, cell, geographySampler(field, calibration, world.radiusKm, { commons: commons.cells })(cell), day)?.culture ?? "";
  } catch {
    // The first culture, as `visitorName` falls back to.
  }
  cultures.set(cell, culture);
  return culture;
}

export interface Who {
  n: number;
  name: string;
  age: number;
  trade: string;
}

/** Who guest `n` was tonight: the name, age and trade their body had, as every page in the room drew them. */
export function whoWas(night: NightRow, n: number): Who {
  const look = roomLookOf(`${night.id}:${n}`, night.code);
  const name = visitorName(cultureOf(night.cell), look.seed);
  return { n, name: `${name.given} ${name.family}`, age: look.age, trade: look.trade };
}

const blocked = (votes: readonly VoteRow[], from: number, to: number) => votes.some((v) => v.from === from && v.to === to && v.block);
const said = (votes: readonly VoteRow[], from: number, to: number) => votes.find((v) => v.from === from && v.to === to)?.yes ?? null;

export interface Met extends Who {
  /** When they first came close or spoke, ms. */
  first: number | null;
  /** What this guest said of them so far. */
  yes: boolean | null;
}

/**
 * Everyone guest `me` met (a line with T, or a minute close), but those they stopped seeing and those who
 * are gone. The one stopped still finds the one who stopped them here, so nobody is told they were.
 */
export function metBy(night: NightRow, me: number, guests: readonly GuestRow[], pairs: readonly PairRow[], votes: readonly VoteRow[]): Met[] {
  const here = new Set(guests.map((g) => g.n));
  const out: Met[] = [];
  for (const p of pairs) {
    if (!hasMet(p) || (p.a !== me && p.b !== me)) continue;
    const o = p.a === me ? p.b : p.a;
    if (o === 0 || !here.has(o) || blocked(votes, me, o)) continue;
    out.push({ ...whoWas(night, o), first: p.first, yes: said(votes, me, o) });
  }
  return out.sort((x, y) => (x.first ?? 0) - (y.first ?? 0) || x.n - y.n);
}

export interface Shown extends Who {
  /** What they left to be given; null: they left nothing. */
  contact: string | null;
}

/**
 * What guest `me` is shown at noon: each one they said yes to who said yes to them, neither having stopped
 * seeing the other, by number. Nothing else: who said no, who did not answer and who stopped seeing them
 * are all absent alike.
 */
export function shownTo(night: NightRow, me: number, guests: readonly GuestRow[], pairs: readonly PairRow[], votes: readonly VoteRow[], now: number = Date.now()): Shown[] {
  const byN = new Map(guests.map((g) => [g.n, g]));
  // A contact is given for `NIGHT.contactDays` after the answers are shown, and then never, erased or not yet.
  const giving = now <= night.reveal + NIGHT.contactDays * 86_400_000;
  const out: Shown[] = [];
  for (const p of pairs) {
    if (!hasMet(p) || (p.a !== me && p.b !== me)) continue;
    const o = p.a === me ? p.b : p.a;
    const them = byN.get(o);
    if (!them || !byN.has(me)) continue;
    if (said(votes, me, o) !== true || said(votes, o, me) !== true) continue;
    if (blocked(votes, me, o) || blocked(votes, o, me)) continue;
    out.push({ ...whoWas(night, o), contact: giving ? them.contact : null });
  }
  return out.sort((x, y) => x.n - y.n);
}

/** The result as the route sends it: the same answer, byte for byte, whatever it is that is absent. */
export const resultBody = (shown: readonly Shown[]): string => JSON.stringify({ shown: shown.map((s) => ({ n: s.n, name: s.name, age: s.age, trade: s.trade, contact: s.contact })) });
export const NOT_YET_BODY = JSON.stringify({ error: "not_yet" });

export interface Numbers {
  invited: number;
  came: number;
  stayed: number;
  /** Pairs who met, of the 66 there could be. */
  met: number;
  /** Pairs who said yes to each other, neither having stopped seeing the other. */
  mutual: number;
  /** Who would come to a second night. */
  again: number;
  /** At least this many must say so for the night to go on (C131: half of those who came). */
  againNeeded: number;
  /** At least this many must have really paid (C131: a third of those who came), read by the owner from the payment account. */
  paidNeeded: number;
  /** Fewer than `NIGHT.minCame` came: the night is not counted, and is held again. */
  counted: boolean;
  blocks: number;
}

/** The night in numbers, and nothing that says who said what of whom. */
export function numbersOf(guests: readonly GuestRow[], pairs: readonly PairRow[], votes: readonly VoteRow[]): Numbers {
  const came = guests.filter((g) => g.enteredAt !== null).length;
  const here = new Set(guests.map((g) => g.n));
  const met = pairs.filter((p) => hasMet(p) && here.has(p.a) && here.has(p.b));
  const mutual = met.filter((p) => said(votes, p.a, p.b) === true && said(votes, p.b, p.a) === true && !blocked(votes, p.a, p.b) && !blocked(votes, p.b, p.a)).length;
  return {
    invited: guests.length,
    came,
    stayed: guests.filter((g) => g.stayed).length,
    met: met.length,
    mutual,
    again: guests.filter((g) => g.again === true).length,
    againNeeded: Math.ceil(came * NIGHT.again),
    paidNeeded: Math.ceil(came * NIGHT.paid),
    counted: came >= NIGHT.minCame,
    blocks: votes.filter((v) => v.block).length,
  };
}

/** What the room is told back: the hours, who is out (taken out, or gone by their own hand), who stopped seeing whom. */
export function roomAnswer(night: NightRow, guests: readonly GuestRow[], pairs: readonly PairRow[], votes: readonly VoteRow[], hello: boolean): NightRoomAnswer {
  const byN = new Map(guests.map((g) => [g.n, g]));
  const removed: number[] = [];
  for (let n = 1; n <= NIGHT.guests; n++) {
    const g = byN.get(n);
    if (!g || g.removedAt !== null) removed.push(n);
  }
  const answer: NightRoomAnswer = {
    start: night.start,
    end: night.end,
    reveal: night.reveal,
    removed,
    blocks: votes.filter((v) => v.block).map((v) => [v.from, v.to] as [number, number]),
  };
  if (!hello) return answer;
  return {
    ...answer,
    pairs: pairs.map((p): NightPair => ({ a: p.a, b: p.b, first: p.first, s: p.s, talked: p.talked })),
    seen: guests.filter((g) => g.enteredAt !== null).map((g) => ({ n: g.n, in: g.enteredAt!, out: g.leftAt })),
  };
}

/** A guest found by the key in their link, with their night: or why not. */
export async function guestOfKey(store: NightStore, key: unknown): Promise<{ guest: GuestRow; night: NightRow } | "not_found" | "unavailable"> {
  if (typeof key !== "string" || !KEY_RE.test(key)) return "not_found";
  const guest = await store.byKey(keyHash(key));
  if (guest === undefined) return "unavailable";
  if (guest === null) return "not_found";
  const night = await store.night(guest.night);
  if (night === undefined) return "unavailable";
  if (night === null) return "not_found";
  return { guest, night };
}

/** Everything one night's pages and routes read, at once; undefined if the store could not be asked. */
export async function nightData(store: NightStore, id: string): Promise<{ guests: GuestRow[]; pairs: PairRow[]; votes: VoteRow[] } | undefined> {
  const [guests, pairs, votes] = await Promise.all([store.guests(id), store.pairs(id), store.votes(id)]);
  if (!guests || !pairs || !votes) return undefined;
  return { guests, pairs, votes };
}

/** The contact as kept: one line, no longer than `NIGHT.contactMaxChars`, or null. */
export function cleanContact(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const one = raw.replace(/[\r\n\t]+/g, " ").trim().slice(0, NIGHT.contactMaxChars);
  return one || null;
}

/** Where the world is for a night: its copy of the village. */
export const worldPath = (night: NightRow): string => `/parcel/${night.cell}?room=${night.code}`;

/** The cookie's value, and reading it back. */
export const cookieValue = (key: string, ticket: string): string => `${key}.${ticket}`;
export function readCookie(raw: string | undefined): { key: string; ticket: string } | null {
  if (!raw) return null;
  const at = raw.indexOf(".");
  if (at < 0) return null;
  const key = raw.slice(0, at);
  return { key: key === "host" || KEY_RE.test(key) ? key : "", ticket: raw.slice(at + 1) };
}

/**
 * Whom the world's page is for, from the night's cookie: a guest come in through the door to this copy of the
 * village, with a ticket still good, or nobody. Such a guest is invited, so is never given the thirty-second
 * look (C97).
 */
export function nightOfCookie(raw: string | undefined, cell: string, room: unknown, now: number): { ticket: string; key: string; code: string; n: number; start: number; end: number } | null {
  const kept = readCookie(raw);
  const t = kept ? verifyNight(kept.ticket, identitySecrets(), now) : null;
  if (!kept || !t || t.cell !== cell || room !== t.code) return null;
  return { ticket: kept.ticket, key: kept.key, code: t.code, n: t.n, start: t.start, end: t.end };
}
