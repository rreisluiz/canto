import "server-only";
import type { Person } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** The line under my name in the menu: my role, what I lead, or where I serve. */
export async function loadPersonCaption(person: Person): Promise<string> {
  if (person.role === "admin") return t.nav.captions.admin;
  if (person.role === "director") return t.nav.captions.director;
  const supabase = await createClient();
  const { data } = await supabase
    .from("ministry_members")
    .select("is_leader, ministry:ministries(name)")
    .eq("person_id", person.id);
  const rows = data ?? [];
  const names = (list: typeof rows) => list.map((row) => row.ministry.name).join(", ");
  const led = rows.filter((row) => row.is_leader);
  if (led.length > 0) return t.nav.captions.leaderOf(names(led));
  if (person.role === "secretary") return t.nav.captions.secretary;
  return names(rows);
}
