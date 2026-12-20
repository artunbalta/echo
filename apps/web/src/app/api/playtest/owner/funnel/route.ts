import type { NextRequest } from "next/server";
import { authorized, failure, respond } from "@/lib/live/server";
import { funnelRows, type Count } from "@/lib/launchFunnel";
import { adminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * How many started the game, made the fourth choice, saw the village and left an email, by the link they
 * came with (DECISIONS C115). Counts only. `counting: false` is a database without migration 0044.
 */
export async function GET(req: NextRequest) {
  try {
    if (!authorized(req)) return failure(401);
    const db = adminClient();
    if (!db) return failure();
    const days = Number(req.nextUrl.searchParams.get("days") ?? 7);
    if (![1, 7, 30].includes(days)) return failure(400);
    const { data, error } = await db.rpc("step_funnel", { p_days: days });
    if (error) return error.code === "PGRST202" ? respond({ counting: false, rows: [] }) : failure();
    return respond({ counting: true, rows: funnelRows((data ?? []) as Count[]) });
  } catch {
    return failure();
  }
}
