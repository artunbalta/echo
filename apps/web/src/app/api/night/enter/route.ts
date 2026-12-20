/**
 * Coming in to a night (DECISIONS C131): `POST /api/night/enter` `{ key, adult, track }`.
 *
 * The only way to a ticket. Opening the link changes nothing; this, behind "Come in", does: it is said
 * that the guest is an adult (required), whether their walk may be kept (a no takes back what was kept
 * before), and from when the door opens to the end it hands the ticket. The ticket goes back in the answer
 * and, with the key, in a cookie the world's page reads until the night is over: that cookie is also what
 * lets a guest past the thirty-second look (C97), which is for visitors and not for an invited guest.
 */
import { NextResponse } from "next/server";

import { NIGHT_COOKIE, cookieValue, guestOfKey, phaseOf, ticketFor, worldPath } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";
import { subjectOf } from "@/lib/subject";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  let body: { key?: unknown; adult?: unknown; track?: unknown };
  try {
    body = await req.json();
  } catch {
    return no("bad_request", 400);
  }
  const store = nightStore();
  if (!store) return no("no_store", 503);
  const found = await guestOfKey(store, body.key);
  if (found === "unavailable") return no("unavailable", 503);
  if (found === "not_found") return no("not_found", 404);
  const { guest, night } = found;
  if (guest.removedAt !== null) return no("removed", 403);
  const now = Date.now();
  const phase = phaseOf(night, now);
  if (phase === "before") return no("not_yet", 425);
  if (phase !== "door" && phase !== "on") return no("over", 410);
  if (body.adult !== true) return no("adult", 400);
  const track = body.track === true;
  // Who they are, where this browser already has a signed identity: for erasure, and for nothing else.
  const caller = subjectOf(req);
  if (!(await store.enter(night.id, guest.n, { subject: caller.ok ? caller.subject : null, track, at: now }))) return no("unavailable", 503);
  const ticket = ticketFor(night, guest.n, track, now);
  if (!ticket) return no("identity_unconfigured", 503);
  const res = NextResponse.json({ ticket, path: worldPath(night) }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(NIGHT_COOKIE, cookieValue(String(body.key), ticket), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(night.end),
  });
  return res;
}
