/**
 * What a guest says of those they met (DECISIONS C131): `POST /api/night/answers`
 * `{ key, votes: { "<n>": true | false | null }, again: true | false | null, contact }`.
 *
 * Only of guests they met, and only until the answers are shown; changed as often as they like until then.
 * Nobody else reads any of it: what each is shown at noon is only the yeses that were mutual.
 */
import { NextResponse } from "next/server";

import { cleanContact, guestOfKey, metBy, nightData, phaseOf } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  let body: { key?: unknown; votes?: unknown; again?: unknown; contact?: unknown };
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
  const now = Date.now();
  const phase = phaseOf(night, now);
  if (phase === "before" || phase === "door") return no("not_yet", 425);
  if (phase === "shown") return no("closed", 410);
  const data = await nightData(store, night.id);
  if (!data) return no("unavailable", 503);
  const met = new Set(metBy(night, guest.n, data.guests, data.pairs, data.votes).map((m) => m.n));
  const votes = body.votes && typeof body.votes === "object" ? (body.votes as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(votes)) {
    const n = Number(k);
    // Only of someone they met: anyone else is not theirs to say anything of.
    if (!met.has(n) || (v !== true && v !== false && v !== null)) continue;
    if (!(await store.vote(night.id, guest.n, n, v, now))) return no("unavailable", 503);
  }
  const again = body.again === true || body.again === false ? body.again : null;
  if (!(await store.answer(night.id, guest.n, again, cleanContact(body.contact), now))) return no("unavailable", 503);
  return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
