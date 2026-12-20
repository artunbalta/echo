/**
 * Hold a parcel for whoever is asking (DECISIONS C115). The answer is the cell, when it lapses, and the key
 * that lets this browser keep it when an email is left (`/api/waitlist`). Nothing is said of who.
 *
 * 503 means nothing was held, and the page then promises nothing.
 */
import { NextResponse } from "next/server";

import { fromHere } from "@/lib/fromHere";
import { holdParcel } from "@/lib/parcelHold";
import { rateLimit, rateLimitRejection } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

export async function POST(req: Request) {
  if (!fromHere(req)) return NextResponse.json({ error: "not_from_here" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { cell?: unknown } | null;

  // Generous, because a phone network puts many people behind one address; there at all because a hold
  // takes a parcel off the planet for two days. It spends nothing, so an unreadable counter lets it by.
  const rate = await rateLimit(req, { bucket: "hold", windowMs: 3_600_000, max: 60, onUnavailable: "allow" });
  if (!rate.ok) {
    const { body: error, status } = rateLimitRejection(rate);
    return NextResponse.json(error, { status, headers: noStore });
  }

  const hold = await holdParcel(typeof body?.cell === "string" ? body.cell : undefined).catch((err: Error) => {
    console.error(`[parcel] hold threw: ${err.message}`);
    return null;
  });
  return hold ? NextResponse.json(hold, { headers: noStore }) : NextResponse.json({ error: "not_held" }, { status: 503, headers: noStore });
}
