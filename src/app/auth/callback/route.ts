import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Login links land here; a valid one sets the session cookie.
// - ?code=… : Supabase's default templates (dev). PKCE exchange, so it only
//   works in the browser that asked for the link.
// - ?token_hash=…&type=… : the production templates (magic link and invite).
//   Works in whichever browser opens it. An invite needs this: it is not a
//   PKCE login, so the default template would put the tokens after `#`,
//   which the server never sees.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", origin));
  } else if (tokenHash && (type === "email" || type === "invite")) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL("/", origin));
  }

  // No code or token, or an expired / already used link.
  return NextResponse.redirect(new URL("/entrar?erro=link", origin));
}
