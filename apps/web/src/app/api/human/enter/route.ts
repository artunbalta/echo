/**
 * Coming into a friend's game (DECISIONS C140): `POST /api/human/enter` `{ code, name }`. Whether there is such a game, and
 * whether there is room in it, is the room's to say when the page comes to it. The same browser is the same player again.
 */
import { NextResponse, type NextRequest } from "next/server";
import { normalizeRoomCode } from "@echo/shared";

import { HUMAN_COOKIE, TICKET_KEPT, guest, humanPath, nameOf, ticketFor } from "@/lib/human";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; code?: unknown } | null;
  const code = normalizeRoomCode(body?.code), now = Date.now();
  if (!code) return no("code", 400);
  const was = ticketFor(req.cookies.get(HUMAN_COOKIE)?.value, code, now), name = was?.name ?? nameOf(body?.name);
  if (!name) return no("name", 400);
  const ticket = guest(name, code, now, was);
  if (!ticket) return no("identity_unconfigured", 503);
  const res = NextResponse.json({ path: humanPath(code) }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(HUMAN_COOKIE, ticket, TICKET_KEPT());
  return res;
}
