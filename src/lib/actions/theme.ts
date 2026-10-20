"use server";

import { refresh } from "next/cache";
import { requirePerson } from "@/lib/auth";
import { THEME_PREFS, type ThemePref } from "@/lib/domain/theme";
import { createClient } from "@/lib/supabase/server";

/** My theme (Claro · Escuro · Sistema) on my own row, so my other devices follow it. */
export async function saveTheme(pref: ThemePref): Promise<boolean> {
  if (!THEME_PREFS.includes(pref)) return false;
  const person = await requirePerson();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .update({ theme: pref })
    .eq("id", person.id)
    .select("id");
  if (error || data.length === 0) return false;
  refresh();
  return true;
}
