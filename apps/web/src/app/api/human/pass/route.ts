/**
 * A pass, opened from its link (DECISIONS C140): `GET /api/human/pass?p=<pass>` on another computer, or one that was given
 * (`npm run human:pass`). Signed by us or nothing.
 */
import { NextResponse } from "next/server";

import { HUMAN_PASS_COOKIE, passFrom, passKept } from "@/lib/human";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("p"), pass = passFrom(token), now = Date.now();
  const good = !!pass && (pass.exp > now || !!pass.sub);
  const res = new NextResponse(null, { status: 303, headers: { location: good ? "/human?paid=yes#passes" : "/human?paid=no#passes", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" } });
  if (good) res.cookies.set(HUMAN_PASS_COOKIE, token!, passKept(pass, now));
  return res;
}
