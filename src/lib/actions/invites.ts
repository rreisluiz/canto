"use server";

import { refresh } from "next/cache";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What "Convidar para o app" answers. */
export type InviteResult = { status: "sent"; email: string } | { status: "error"; message: string };

const { invite } = t.people;
const fail = (message: string): InviteResult => ({ status: "error", message });

/**
 * "Convidar para o app" / "Reenviar convite": admin, or a leader of a
 * ministry or group the person belongs to, checked with the caller's own
 * session (`can_invite`) before the secret key is touched. A first invite
 * creates the login (`inviteUserByEmail`: the invite email with its code;
 * the database links it to the person by email). A login that never
 * signed in gets a new login code instead (Supabase can't invite the same
 * email twice). Then `invited_at` is set, and the chip turns "Convidado".
 */
export async function invitePerson(raw: { personId: string }): Promise<InviteResult> {
  const parsed = z.object({ personId: z.uuid() }).safeParse(raw);
  if (!parsed.success) return fail(invite.errors.generic);
  const { personId } = parsed.data;

  await getAccess(); // a person, or the redirect to /entrar
  const supabase = await createClient();
  const [{ data: allowed }, { data: person }] = await Promise.all([
    supabase.rpc("can_invite", { p: personId }),
    supabase.from("people").select("email, user_id, active").eq("id", personId).maybeSingle(),
  ]);
  if (!allowed || !person?.active) return fail(invite.errors.notAllowed);
  if (!person.email) return fail(invite.errors.noEmail);

  const admin = createAdminClient();
  if (!admin) return fail(invite.notConfigured);

  if (person.user_id) {
    const { data: user, error } = await admin.auth.admin.getUserById(person.user_id);
    if (error) return fail(invite.errors.generic);
    if (user.user.last_sign_in_at) return fail(invite.errors.alreadyActive);
    // A new login code by email, like "Enviar código" on /entrar; no
    // session is kept on the server.
    const { url, publishableKey } = supabaseEnv();
    const stateless = createStatelessClient<Database>(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const sent = await stateless.auth.signInWithOtp({
      email: person.email,
      options: { shouldCreateUser: false },
    });
    if (sent.error) return fail(invite.errors.generic);
  } else {
    const { error } = await admin.auth.admin.inviteUserByEmail(person.email);
    if (error) return fail(invite.errors.generic);
  }

  // Set with the secret key: only the admin may write invited_at through
  // the API (people_guard), and a leader may invite too.
  const { error } = await admin
    .from("people")
    .update({ invited_at: new Date().toISOString() })
    .eq("id", personId);
  if (error) return fail(invite.errors.generic);
  refresh();
  return { status: "sent", email: person.email };
}
