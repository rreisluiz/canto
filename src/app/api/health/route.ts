import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

// Daily Vercel cron (vercel.json). One real database request keeps the free
// Supabase project from pausing after 7 idle days. Vercel sends
// `Authorization: Bearer ${CRON_SECRET}` by itself when the env var is set.
export async function GET(request: NextRequest) {
  // Read the request before anything else: with cacheComponents, a GET
  // handler that never touches the request is prerendered at build time,
  // and a 401 saved then would be served forever.
  const authorization = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  // No secret means nobody passes (otherwise "Bearer undefined" would).
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { url, publishableKey } = supabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Anon gets 0 rows here (RLS). That's fine: only an error fails the check.
  const { error } = await supabase.from("locations").select("id").limit(1);
  if (error) {
    console.error("health check failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
