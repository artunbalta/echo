import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  authorized,
  body,
  failure,
  fetchRows,
  headers,
  json,
  manifest,
  windowPlans,
  startWindow,
  respond,
  setOwner,
  validKey,
  withdraw,
} from "@/lib/live/server";
import { fromHere } from "@/lib/fromHere";
import { rateLimit } from "@/lib/rateLimit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
export async function GET(req: NextRequest) {
  try {
    if (!authorized(req)) return failure(401);
    const [files, plans] = await Promise.all([manifest(), windowPlans()]);
    return respond({ files, plans, now: Date.now() });
  } catch {
    return failure();
  }
}
export async function POST(req: NextRequest) {
  try {
    const localForm =
      req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") &&
      req.headers.get("origin") === "null";
    if (!localForm && !fromHere(req)) return failure(403);
    const content = localForm
      ? { key: new URLSearchParams((await body(req, 256)) ?? "").get("key") }
      : await json(req, 2048);
    if (!content) return failure(400);
    if ("key" in Object(content)) {
      const rate = await rateLimit(req, {
        bucket: "research-login",
        windowMs: 60000,
        max: 15,
        onUnavailable: "deny",
      });
      if (!rate.ok) return failure(rate.reason === "limit" ? 429 : 503);
      if (!(await validKey(content.key))) return failure(401);
      return setOwner(
        localForm
          ? NextResponse.redirect(new URL("/playtest/dashboard", req.url), { status: 303, headers })
          : respond({ ok: true }),
        true,
      );
    }
    if (!authorized(req)) return failure(401);
    if (content.startWindow === true) return respond({ plan: await startWindow() });
    if (content.logout === true) return setOwner(respond({ ok: true }), false);
    if (typeof content.remove === "string" && /^[0-9a-f]{32}$/.test(content.remove)) {
      await withdraw(content.remove);
      return respond({ ok: true });
    }
    if (!Array.isArray(content.ids) || content.ids.length > 24) return failure(400);
    return respond({ rows: await fetchRows(content.ids) });
  } catch {
    return failure();
  }
}
