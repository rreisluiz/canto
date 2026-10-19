import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";

// Daily Vercel cron (vercel.json). Its database request keeps the free
// Supabase project from pausing after 7 idle days, and it is the one that
// keeps a celebration on every Saturday through 31 Dec of next year
// (`ensure_fixed_events`, Slice 3): on 1 January a whole new year appears.
// Vercel sends `Authorization: Bearer ${CRON_SECRET}` by itself when the
// env var is set.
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
  // No secret key needed: the function is security definer, idempotent
  // and capped at next year, so anyone calling it only creates what the
  // schedule would anyway. The CRON_SECRET check above is what guards it.
  const { data: created, error } = await supabase.rpc("ensure_fixed_events");
  if (error) {
    console.error("health check failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true, created });
}
