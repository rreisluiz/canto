import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

// A client with no session, for what anyone may read without a login: the
// public agenda (cached for everyone, so it must never carry a person's
// cookies) and the daily cron. RLS treats it as `anon`.
export function createPublicClient() {
  const { url, publishableKey } = supabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
