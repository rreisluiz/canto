"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { EMAIL_PREF_KEYS, type EmailPrefs } from "@/lib/domain/notifications";
import { createClient } from "@/lib/supabase/server";

const prefsInput = z.object(
  Object.fromEntries(EMAIL_PREF_KEYS.map((key) => [key, z.boolean()])) as Record<
    keyof EmailPrefs,
    z.ZodBoolean
  >,
);

/**
 * Meu perfil › Notificações: my own preferences, all kinds at once (each
 * toggle saves on change). Only my row (RLS and `people_guard`). Null when
 * it worked.
 */
export async function saveEmailPrefs(raw: EmailPrefs): Promise<"error" | null> {
  const parsed = prefsInput.safeParse(raw);
  if (!parsed.success) return "error";
  const person = await requirePerson();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .update({ email_prefs: parsed.data })
    .eq("id", person.id)
    .select("id");
  if (error || data.length === 0) return "error";
  refresh();
  return null;
}
