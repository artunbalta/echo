import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config, hasSupabase } from "./config";

let client: SupabaseClient | null = null;

/** Returns a browser Supabase client, or null when Supabase isn't configured, and at the table ten friends sit at (C127), where nothing is sent. */
export function getSupabase(): SupabaseClient | null {
  if (!hasSupabase || (typeof location !== "undefined" && location.hostname === "127.0.0.1")) return null;
  if (!client) {
    client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}
