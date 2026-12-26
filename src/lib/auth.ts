import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { accessOf, type Access } from "@/lib/domain/access";
import { parseTheme, type ThemePref } from "@/lib/domain/theme";
import type { AppRole } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

export type Person = {
  id: string;
  name: string;
  role: AppRole;
  /** In the "fotos" bucket; null = initials. */
  photoPath: string | null;
  /** Claro · Escuro · Sistema (Slice 7); the cookie follows it on each device. */
  theme: ThemePref;
};

export type CurrentUser =
  | { kind: "signed-out" }
  /** Logged in, but the login is not linked to a person yet, or the person was deactivated. */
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
  const { data: row } = await supabase
    .from("people")
    .select("id, name, role, active, photo_path, theme")
    .eq("user_id", claims.sub)
    .maybeSingle();

  // A deactivated person is a stranger to RLS too (current_person_id).
  if (!row?.active) return { kind: "no-access", email: claims.email ?? null };
  return {
    kind: "person",
    person: {
      id: row.id,
      name: row.name,
      role: row.role,
      photoPath: row.photo_path,
      theme: parseTheme(row.theme),
    },
  };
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

/**
 * What I may manage (admin, ministries I lead, the Louvor / Mídia areas),
 * read once per request. It decides what the UI offers; RLS still guards
 * every write. Redirects like requirePerson(), so call it only for a person.
 */
export const getAccess = cache(async (): Promise<Access> => {
  const person = await requirePerson();
  const supabase = await createClient();
  // RLS lets members read ministry_members and positions.
  const [{ data, error }, sermon, grants] = await Promise.all([
    supabase
      .from("ministry_members")
      .select("ministry_id, ministry:ministries(area)")
      .eq("person_id", person.id)
      .eq("is_leader", true),
    supabase.from("positions").select("ministry_id").eq("is_sermon", true).maybeSingle(),
    supabase.from("access_grants").select("area, level, ministry_id").eq("person_id", person.id),
  ]);
  if (error) throw new Error(`Access: ${error.message}`);
  if (sermon.error) throw new Error(`Access: ${sermon.error.message}`);
  if (grants.error) throw new Error(`Access: ${grants.error.message}`);
  return accessOf(
    person,
    data.map((row) => ({ ministryId: row.ministry_id, area: row.ministry.area })),
    sermon.data?.ministry_id ?? null,
    grants.data.map((g) => ({ area: g.area, level: g.level, ministryId: g.ministry_id })),
  );
});
