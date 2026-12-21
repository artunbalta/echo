/**
 * "Delete this night" (DECISIONS C131): `POST /api/night/erase` `{ key }`. The guest's row goes, and with it
 * everything of theirs on both sides: whom they met, what they said and what was said of them, their walk.
 * From then on they are in nobody's list, and the link opens nothing.
 */
import { NextResponse } from "next/server";

import { NIGHT_COOKIE, guestOfKey } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { key?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const store = nightStore();
  if (!store) return NextResponse.json({ error: "no_store" }, { status: 503 });
  const found = await guestOfKey(store, body.key);
  if (found === "unavailable") return NextResponse.json({ error: "unavailable" }, { status: 503 });
  // Already gone, or never there: nothing to delete, and nothing to say about which.
  if (found === "not_found") return NextResponse.json({ ok: true });
  if (!(await store.erase(found.night.id, found.guest.n))) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(NIGHT_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
