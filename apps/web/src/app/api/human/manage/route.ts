/** A team's card, bills and the end of it, on Stripe's own page (DECISIONS C140): `GET /api/human/manage`, for whoever has the pass. */
import { NextResponse, type NextRequest } from "next/server";

import { HUMAN_PASS_COOKIE, passFrom, till } from "@/lib/human";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pass = passFrom(req.cookies.get(HUMAN_PASS_COOKIE)?.value), app = req.nextUrl.origin;
  let url = `${app}/human#passes`;
  if (pass?.sub && process.env.STRIPE_SECRET_KEY)
    try {
      url = await till().manage(pass.sub, app);
    } catch (e) {
      console.error("[human] the page for the card did not open", e instanceof Error ? e.message : e);
    }
  return NextResponse.redirect(url, { status: 303, headers: { "cache-control": "no-store" } });
}
