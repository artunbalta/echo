import "server-only";

/**
 * "Who's human?" as the web app holds it (DECISIONS C140): the tickets into a game, and the pass of whoever paid.
 *
 * NOTHING IS KEPT HERE. A ticket and a pass are signed and are the browser's to carry, each in a cookie no page can read;
 * the room reads the ticket (`apps/realtime` HumanRoom), and this reads the pass when a game is opened. So a game needs no
 * database, and nobody who plays has an account, an email or a record.
 *
 * A PASS IS WHOEVER HOLDS IT: its link opens it on another computer, as a door code would. What it buys is bounded all the
 * same, by its hours and by how many games it may have open at a time.
 */
import { randomBytes } from "node:crypto";

import { HUMAN, HUMAN_PRICE, newRoomCode, readHumanName, roomsOf, seatsOf, type HumanPass, type HumanPassKind, type HumanTicket } from "@echo/shared";
import { humanSecretsFor, readHumanPass, signHuman, signHumanPass, verifyHuman } from "@echo/shared/standin";
import { humanSales, tillFor, type HumanSold } from "@forenod/api/human.ts";

import { OPEN_VILLAGE } from "./openVillage";

/** The ticket into the game this browser is in, and the pass it has. */
export const HUMAN_COOKIE = "echo_human";
export const HUMAN_PASS_COOKIE = "echo_human_pass";
const HOUR = 3_600_000;
/** How long a ticket is good: an evening, and whoever comes back late in it. */
const TICKET_MS = 12 * HOUR;

export const humanPath = (code: string): string => `/human/${code}`;
export const kept = (maxAgeMs: number) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: Math.max(0, Math.floor(maxAgeMs / 1000)) });
export const TICKET_KEPT = () => kept(TICKET_MS);

const secrets = () => humanSecretsFor(process.env);
/** Whether a game can be had here at all: a key to sign with, and a room server to go to. Until then no page offers one. */
export const playable = (): boolean => secrets().length > 0 && (local() || !!process.env.NEXT_PUBLIC_REALTIME_URL);

/** The game this browser is in, or null. */
export const ticketOf = (raw: string | undefined, now: number): HumanTicket | null => (raw ? verifyHuman(raw, secrets(), now) : null);

/** The ticket this browser has for the game `code`, or null. */
export function ticketFor(raw: string | undefined, code: string, now: number): HumanTicket | null {
  const t = ticketOf(raw, now);
  return t?.code === code ? t : null;
}

const signed = (t: HumanTicket): string | null => {
  const secret = secrets()[0];
  return secret ? signHuman(t, secret) : null;
};
const sub = () => randomBytes(12).toString("base64url");

/** A new game for `name`, as large as their pass; or, with the ticket of one they opened, that game made as large as the pass they have by now. */
export function opened(name: string, pass: HumanPass | null, now: number, was: HumanTicket | null = null): { code: string; ticket: string } | null {
  const code = was?.code ?? newRoomCode();
  const ticket = signed({
    code,
    cell: OPEN_VILLAGE,
    sub: was?.sub ?? sub(),
    name: was?.name ?? name,
    host: true,
    seats: Math.max(seatsOf(pass), was?.seats ?? 0),
    pass: pass?.id ?? was?.pass ?? null,
    rooms: Math.max(roomsOf(pass), was?.rooms ?? 0),
    exp: now + TICKET_MS,
  });
  return ticket ? { code, ticket } : null;
}

/** Into the game `code` as `name`; the same player as before, where this browser was in it already. */
export function guest(name: string, code: string, now: number, was: HumanTicket | null): string | null {
  return signed(was ? { ...was, exp: now + TICKET_MS } : { code, cell: OPEN_VILLAGE, sub: sub(), name, host: false, seats: HUMAN.free, pass: null, rooms: 1, exp: now + TICKET_MS });
}

/** What a name comes to, or null: `readHumanName`, here so that a route has one thing to import. */
export const nameOf = readHumanName;

// ── the pass ───────────────────────────────────────────────────────────────────

export const passToken = (p: HumanPass): string | null => {
  const secret = secrets()[0];
  return secret ? signHumanPass(p, secret) : null;
};
export const passFrom = (raw: unknown): HumanPass | null => readHumanPass(raw, secrets());

const local = () => process.env.NODE_ENV !== "production" || process.env.FORENOD_LOCAL === "1" || /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(process.env.APP_URL ?? "");
/** Never open where no game can be had. */
export const sales = () => (playable() ? humanSales(process.env, local()) : "closed");
export const till = () => tillFor(process.env.STRIPE_SECRET_KEY ?? "");

/**
 * The pass this browser has now, or null. A team's that has run out is asked of Stripe again: paid for another month, it
 * goes on, and `token` is the new one to keep. Stripe not answering is no reason to shut a team out for a day.
 */
export async function passNow(raw: string | undefined, now: number): Promise<{ pass: HumanPass; token?: string } | null> {
  const p = passFrom(raw);
  if (!p) return null;
  if (p.exp > now) return { pass: p };
  if (!p.sub || !process.env.STRIPE_SECRET_KEY) return null;
  let exp: number | null;
  try {
    exp = await till().paidTill(p.sub);
  } catch {
    exp = p.exp + 3 * 24 * HOUR;
  }
  if (!exp || exp <= now) return null;
  const pass = { ...p, exp };
  return { pass, token: passToken(pass) ?? undefined };
}

export const passOf = (s: HumanSold): HumanPass => ({ id: s.id, kind: s.kind, from: s.from, exp: s.exp, by: "paid", ...(s.sub ? { sub: s.sub } : {}) });
/** A pass handed over with no money: practice, on somebody's own computer. */
export const practicePass = (kind: HumanPassKind, now: number): HumanPass => ({ id: `practice-${sub()}`, kind, from: now, exp: now + (kind === "team" ? 30 * 24 : HUMAN.eveningH) * HOUR, by: "practice" });
/** A team's cookie outlives its month, so that it can be asked whether there is another. */
export const passKept = (p: HumanPass, now: number) => kept(p.exp - now + (p.sub ? 400 * 24 * HOUR : 0));
export const PRICE = HUMAN_PRICE;
