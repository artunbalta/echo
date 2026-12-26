/**
 * Opening a game of "Who's human?" (DECISIONS C140): `POST /api/human/open` `{ name }`, or `{ code }` for one this browser
 * opened, to make it as large as the pass it has by now. The answer is the way in; the ticket goes in a cookie. No account.
 */
import { NextResponse, type NextRequest } from "next/server";
import { normalizeRoomCode } from "@echo/shared";

import { HUMAN_COOKIE, HUMAN_PASS_COOKIE, TICKET_KEPT, humanPath, nameOf, opened, passKept, passNow, ticketFor } from "@/lib/human";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { name?: unknown; code?: unknown } | null;
  const jar = req.cookies, now = Date.now(), code = normalizeRoomCode(body?.code);
  const was = code ? ticketFor(jar.get(HUMAN_COOKIE)?.value, code, now) : null;
  if (body?.code !== undefined && !was?.host) return no("not_yours", 403);
  const name = was?.name ?? nameOf(body?.name);
  if (!name) return no("name", 400);
  const have = await passNow(jar.get(HUMAN_PASS_COOKIE)?.value, now), game = opened(name, have?.pass ?? null, now, was);
  if (!game) return no("identity_unconfigured", 503);
  const res = NextResponse.json({ path: humanPath(game.code) }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(HUMAN_COOKIE, game.ticket, TICKET_KEPT());
  if (have?.token) res.cookies.set(HUMAN_PASS_COOKIE, have.token, passKept(have.pass, now));
  return res;
}
