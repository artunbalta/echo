import type { NextRequest } from "next/server";
import { authorized, failure, respond } from "@/lib/live/server";
import { adminClient } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Waitlist addresses stay out of research manifests and exports.
// Only send contact details when the owner explicitly opens the list.
export async function GET(req: NextRequest) {
  try {
    if (!authorized(req)) return failure(401);
    const db = adminClient();
    if (!db) return failure();
    const page = req.nextUrl.searchParams.get("page");
    if (page === null) {
      const { count, error } = await db
        .from("waitlist")
        .select("seat", { count: "exact", head: true })
        .eq("status", "confirmed");
      return error || count === null ? failure() : respond({ total: count });
    }
    if (!/^(0|[1-9]\d{0,5})$/.test(page)) return failure(400);
    const size = 25,
      offset = Number(page) * size;
    const { data, count, error } = await db
      .from("waitlist")
      .select("name,email,created_at,seat", { count: "exact" })
      .eq("status", "confirmed")
      .order("created_at", { ascending: false })
      .order("seat", { ascending: false })
      .range(offset, offset + size - 1);
    if (error || !data || count === null) return failure();
    return respond({ total: count, rows: data, more: offset + size < count });
  } catch {
    return failure();
  }
}
