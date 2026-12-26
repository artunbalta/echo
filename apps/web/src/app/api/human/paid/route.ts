/**
 * Back from the till (DECISIONS C140): `GET /api/human/paid?session=…`. Stripe is asked what that till sold, and what it says
 * is signed into a pass. Asked twice it is the same pass, with the same hours. `?practice=evening` hands one over for
 * nothing, on somebody's own computer only.
 */
import { NextResponse } from "next/server";

import { HUMAN_PASS_COOKIE, passKept, passOf, passToken, practicePass, sales, till } from "@/lib/human";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, how = sales(), now = Date.now();
  const to = (path: string) => {
    // on whichever of our names they came by, since the cookie is that name's
    return new NextResponse(null, { status: 303, headers: { location: path, "cache-control": "no-store" } });
  };
  const practice = q.get("practice"), session = q.get("session");
  let pass = null;
  if (how === "practice" && (practice === "evening" || practice === "team")) pass = practicePass(practice, now);
  else if (process.env.STRIPE_SECRET_KEY && session && /^cs_\w{8,120}$/.test(session)) {
    try {
      const sold = await till().sold(session);
      pass = sold && passOf(sold);
    } catch (e) {
      console.error("[human] what was sold could not be asked", e instanceof Error ? e.message : e);
      return to("/human?paid=later#passes");
    }
  }
  const token = pass && pass.exp > now ? passToken(pass) : null;
  if (!pass || !token) return to("/human?paid=no#passes");
  const res = to("/human?paid=yes#passes");
  res.cookies.set(HUMAN_PASS_COOKIE, token, passKept(pass, now));
  return res;
}
