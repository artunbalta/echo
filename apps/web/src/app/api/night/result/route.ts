/**
 * What a guest is shown at noon the next day (DECISIONS C131): `POST /api/night/result` `{ key }`.
 *
 * Before then, the same answer for everyone: nothing yet. After, only the yeses that were mutual, each with
 * what that person left to be given; a no, no answer and someone who stopped seeing you are absent alike,
 * so the answer is byte for byte the same whichever it was.
 */
import { NOT_YET_BODY, guestOfKey, nightData, phaseOf, resultBody, shownTo } from "@/lib/night";
import { nightStore } from "@/lib/nightStore";
import { NIGHT } from "@echo/shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const send = (body: string, status: number) => new Response(body, { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export async function POST(req: Request) {
  let body: { key?: unknown };
  try {
    body = await req.json();
  } catch {
    return send(JSON.stringify({ error: "bad_request" }), 400);
  }
  const store = nightStore();
  if (!store) return send(JSON.stringify({ error: "no_store" }), 503);
  const found = await guestOfKey(store, body.key);
  if (found === "unavailable") return send(JSON.stringify({ error: "unavailable" }), 503);
  if (found === "not_found") return send(JSON.stringify({ error: "not_found" }), 404);
  const { guest, night } = found;
  const now = Date.now();
  if (phaseOf(night, now) !== "shown") return send(NOT_YET_BODY, 425);
  await store.purgeContacts(now, NIGHT.contactDays);
  const data = await nightData(store, night.id);
  if (!data) return send(JSON.stringify({ error: "unavailable" }), 503);
  return send(resultBody(shownTo(night, guest.n, data.guests, data.pairs, data.votes, now)), 200);
}
