"use server";

import { refresh } from "next/cache";
import { requirePerson } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Opening Avisos: everything published until now counts as seen, so the
 * dot on Início and on the navbar's Avisos goes away. Only my own row
 * (RLS and `people_guard`).
 */
export async function markAnnouncementsSeen(): Promise<void> {
  const person = await requirePerson();
  const supabase = await createClient();
  const { error } = await supabase
    .from("people")
    .update({ announcements_seen_at: new Date().toISOString() })
    .eq("id", person.id);
  if (error) return;
  refresh();
}
