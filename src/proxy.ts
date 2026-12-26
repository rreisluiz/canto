import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/supabase/env";

// Refreshes the Supabase session cookie and sends visitors from "/" to the
// public page. Authorization is checked again
// in every Server Component / Server Action (and by RLS), never only here.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = supabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Do not run code between createServerClient and getClaims():
  // getClaims() validates the token and triggers the refresh when needed.
  const { data } = await supabase.auth.getClaims();

  // The address people type: a visitor gets the community's page, not a login.
  if (request.nextUrl.pathname === "/" && !data?.claims) {
    return NextResponse.redirect(new URL("/epopeia", request.url));
  }

  return response;
}

export const config = {
  // Skip static files, images and the web manifest.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
