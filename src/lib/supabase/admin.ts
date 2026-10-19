import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

// The only place that reads the Supabase SECRET key (server-only env var
// SUPABASE_SECRET_KEY; never NEXT_PUBLIC_*, never logged, never sent to the
// browser). It bypasses RLS, so it is used by one action only, "Convidar
// para o app" (src/lib/actions/invites.ts), after that action checked the
// caller's rights with their own session (`can_invite`).

/** A client with the secret key, or null when the key isn't set (invites "não configurados"). */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) return null;
  const { url } = supabaseEnv();
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
