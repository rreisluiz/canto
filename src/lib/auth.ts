import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type Person = {
  id: string;
  name: string;
  role: "admin" | "member";
};

export type CurrentUser =
  | { kind: "signed-out" }
  /** Logged in, but the login is not linked to a person yet. */
  | { kind: "no-access"; email: string | null }
  | { kind: "person"; person: Person };

/**
 * Who is using the app, read once per request (React `cache`).
 * Reads the session cookie, so call it only inside a <Suspense> boundary.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  // Request time only: Supabase checks token expiry with Date.now(), which
  // Next.js refuses while prerendering the per-session App Shell.
  await connection();
  const supabase = await createClient();
  // getClaims() validates the token, unlike getSession().
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return { kind: "signed-out" };

  // RLS lets a user read their own people row.
  const { data: person } = await supabase
    .from("people")
    .select("id, name, role")
    .eq("user_id", claims.sub)
    .maybeSingle<Person>();

  if (!person) return { kind: "no-access", email: claims.email ?? null };
  return { kind: "person", person };
});

/**
 * The logged-in person, or a redirect: signed-out users go to /entrar,
 * logins without a person go to /sem-acesso. Call it in every app page.
 */
export async function requirePerson(): Promise<Person> {
  const user = await getCurrentUser();
  if (user.kind === "signed-out") redirect("/entrar");
  if (user.kind === "no-access") redirect("/sem-acesso");
  return user.person;
}
