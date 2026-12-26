/**
 * Paying for a larger game (DECISIONS C140): `POST /api/human/buy` `{ kind: "evening" | "team" }` answers with where to go:
 * Stripe's till; or, on somebody's own computer with no key, straight to a pass for practice. Where nothing is sold yet it
 * says so, and the page shows an address to write to instead of a button.
 */
import { NextResponse, type NextRequest } from "next/server";
import { HUMAN } from "@echo/shared";

import { PRICE, sales, till } from "@/lib/human";
import { pick, sayIn } from "@/lib/say";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { kind?: unknown } | null;
  const kind = body?.kind;
  if (kind !== "evening" && kind !== "team") return no("kind", 400);
  const how = sales();
  if (how === "closed") return no("closed", 503);
  if (how === "practice") return NextResponse.json({ url: `/api/human/paid?practice=${kind}` });
  const lang = pick(req.cookies.get("lang")?.value ?? req.cookies.get("echo.lang")?.value), t = sayIn(lang);
  const name = kind === "evening" ? t("Who's human? An evening for up to 12", "Kim insan? 12 kişiye kadar bir akşam") : t("Who's human? Team, up to 16 in a game", "Kim insan? Takım, oyun başına 16 kişiye kadar");
  try {
    return NextResponse.json({ url: await till().sell({ kind, cents: PRICE[kind], name, hours: HUMAN.eveningH, app: req.nextUrl.origin, lang }) });
  } catch (e) {
    console.error("[human] the till did not open", e instanceof Error ? e.message : e);
    return no("till", 502);
  }
}
