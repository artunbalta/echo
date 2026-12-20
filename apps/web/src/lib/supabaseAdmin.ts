import "server-only";
import WebSocketTransport from "ws";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { sealed } from "@/lib/sealed";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

// Supabase resolves a WebSocket constructor even for a REST-only RPC.
// On Node 20 the platform implementation is behind a runtime flag.
const realtime = typeof globalThis.WebSocket === "undefined" ? { transport: WebSocketTransport as unknown as typeof WebSocket } : {};

/** Whether there is a database to ask. At the table there is none (`lib/sealed.ts`). */
export const hasAdmin = (): boolean => Boolean(url && serviceKey) && !sealed();

/** Service-role client — bypasses RLS. Server-only; never import from a client file. */
export function adminClient(): SupabaseClient | null {
  if (!hasAdmin()) return null;
  return createClient(url, serviceKey, {
    realtime,
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Anon client used server-side only to verify a user's access token. */
export function anonServer(): SupabaseClient | null {
  if (!url || !anonKey || sealed()) return null;
  return createClient(url, anonKey, {
    realtime,
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
