/**
 * The host's side of a night (DECISIONS C131): `POST /api/night/host` `{ do, ... }`, for moderators only
 * (`ECHO_MODERATORS`).
 *
 *   list                         the nights, each with its guests by number: came, inside, taken out; the
 *                                numbers once it is over; and what guests told the host, as numbers
 *   make     { start, reveal }   a night of twelve: a room code and twelve links, shown this once
 *   key      { night, n }        a new link for one guest (the old one opens nothing from now)
 *   remove   { night, n }        take a guest out: let go from the room and kept out
 *   postpone { night, start, reveal }  move the night; a room that is open lets everyone go
 *   enter    { night }           the host's own way in, as number 0, never counted
 *
 * Never: who said yes or no to whom.
 */
import { NextResponse } from "next/server";
import { NIGHT, ROOM_VILLAGES, newRoomCode } from "@echo/shared";

import { isModerator } from "@/lib/moderation";
import { NIGHT_COOKIE, cookieValue, keyHash, newKey, newNightId, nightData, numbersOf, phaseOf, ticketFor, worldPath } from "@/lib/night";
import { nightStore, type NightRow } from "@/lib/nightStore";
import { OPEN_VILLAGE } from "@/lib/openVillage";
import { subjectOf, subjectRejection } from "@/lib/subject";
import { villageStore } from "@/lib/villageStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });
const ok = (body: unknown) => NextResponse.json(body, { headers: { "cache-control": "no-store" } });
const MIN = 60_000;
const time = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The link a guest is given: in Turkish when the host reads the site in Turkish (`?lang=`, src/proxy.ts). */
const linkFor = (req: Request, key: string) =>
  new URL(`/night/${key}${/(?:^|;\s*)(?:echo\.lang|lang)=tr(?:;|$)/.test(req.headers.get("cookie") ?? "") ? "?lang=tr" : ""}`, req.url).toString();

export async function POST(req: Request) {
  const caller = subjectOf(req);
  if (!caller.ok) {
    const { body, status } = subjectRejection(caller);
    return NextResponse.json(body, { status });
  }
  if (!isModerator(caller.subject)) return no("not_host", 403);
  let body: { do?: unknown; night?: unknown; n?: unknown; start?: unknown; reveal?: unknown };
  try {
    body = await req.json();
  } catch {
    return no("bad_request", 400);
  }
  const store = nightStore();
  if (!store) return no("no_store", 503);
  const now = Date.now();

  if (body.do === "make") {
    const start = body.start;
    const reveal = body.reveal;
    if (!time(start) || !time(reveal) || start < now - MIN) return no("bad_time", 400);
    const end = start + NIGHT.minutes * MIN;
    if (reveal < end || reveal > end + 48 * 60 * MIN) return no("bad_reveal", 400);
    const cell = ROOM_VILLAGES.includes(OPEN_VILLAGE) ? OPEN_VILLAGE : ROOM_VILLAGES[0]!;
    const keys = Array.from({ length: NIGHT.guests }, () => newKey());
    for (let tries = 0; tries < 5; tries++) {
      const night: NightRow = { id: newNightId(), cell, code: newRoomCode(), start, end, reveal, madeBy: caller.subject, madeAt: now };
      if (await store.make(night, keys.map(keyHash))) return ok({ night, keys: keys.map((key, i) => ({ n: i + 1, key, url: linkFor(req, key) })) });
    }
    return no("unavailable", 503);
  }

  if (body.do === "list") {
    const nights = await store.nights(20);
    if (!nights) return no("unavailable", 503);
    const reports = (await villageStore()?.reports(500)) ?? [];
    const out = [];
    for (const night of nights) {
      const data = await nightData(store, night.id);
      if (!data) return no("unavailable", 503);
      const phase = phaseOf(night, now);
      const told = reports
        .filter((r) => r.note?.startsWith(`night ${night.id}: `))
        .map((r) => {
          const m = /: (\d+) about (\d+)$/.exec(r.note ?? "");
          return m ? { from: Number(m[1]), about: Number(m[2]), at: Date.parse(r.madeAt) } : null;
        })
        .filter(Boolean);
      out.push({
        night,
        phase,
        guests: data.guests.map((g) => ({ n: g.n, came: g.enteredAt !== null, inside: g.enteredAt !== null && g.leftAt === null && phase === "on", removed: g.removedAt !== null })),
        numbers: phase === "over" || phase === "shown" ? numbersOf(data.guests, data.pairs, data.votes) : null,
        told,
      });
    }
    return ok({ nights: out, now });
  }

  const night = typeof body.night === "string" ? await store.night(body.night) : null;
  if (night === undefined) return no("unavailable", 503);
  if (!night) return no("not_found", 404);

  if (body.do === "key") {
    if (!Number.isInteger(body.n) || (body.n as number) < 1 || (body.n as number) > NIGHT.guests) return no("bad_guest", 400);
    const key = newKey();
    if (!(await store.setKey(night.id, body.n as number, keyHash(key)))) return no("unavailable", 503);
    return ok({ n: body.n, key, url: linkFor(req, key) });
  }
  if (body.do === "remove") {
    if (!Number.isInteger(body.n) || (body.n as number) < 1 || (body.n as number) > NIGHT.guests) return no("bad_guest", 400);
    if (!(await store.remove(night.id, body.n as number, now))) return no("unavailable", 503);
    return ok({ ok: true });
  }
  if (body.do === "postpone") {
    const start = body.start;
    const reveal = body.reveal;
    if (!time(start) || !time(reveal) || start < now) return no("bad_time", 400);
    const end = start + NIGHT.minutes * MIN;
    if (reveal < end || reveal > end + 48 * 60 * MIN) return no("bad_reveal", 400);
    if (!(await store.setHours(night.id, start, end, reveal))) return no("unavailable", 503);
    return ok({ ok: true });
  }
  if (body.do === "enter") {
    const phase = phaseOf(night, now);
    if (phase === "before") return no("not_yet", 425);
    if (phase !== "door" && phase !== "on") return no("over", 410);
    const ticket = ticketFor(night, 0, false, now);
    if (!ticket) return no("identity_unconfigured", 503);
    const res = ok({ path: worldPath(night) });
    res.cookies.set(NIGHT_COOKIE, cookieValue("host", ticket), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: new Date(night.end) });
    return res;
  }
  return no("bad_request", 400);
}
