import "server-only";
import type { Person } from "@/lib/auth";
import { myMinistries, type MyMinistry } from "@/lib/domain/ministries";
import { createClient } from "@/lib/supabase/server";

/**
 * My ministries and groups with my positions in each, for the welcome card.
 * Members may read `ministry_members` and `person_positions` (RLS).
 */
export async function loadMyMinistries(person: Person): Promise<MyMinistry[]> {
  const supabase = await createClient();
  const [memberships, positions] = await Promise.all([
    supabase
      .from("ministry_members")
      .select("is_leader, ministry:ministries(id, name, sort_order)")
      .eq("person_id", person.id),
    supabase
      .from("person_positions")
      .select("position:positions(name, sort_order, ministry:ministries(id, name, sort_order))")
      .eq("person_id", person.id),
  ]);
  if (memberships.error) throw new Error(`My ministries: ${memberships.error.message}`);
  if (positions.error) throw new Error(`My positions: ${positions.error.message}`);

  const ministry = (row: { id: string; name: string; sort_order: number }) => ({
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
  });
  return myMinistries(
    memberships.data.map((row) => ({ ministry: ministry(row.ministry), isLeader: row.is_leader })),
    positions.data.map(({ position }) => ({
      name: position.name,
      sortOrder: position.sort_order,
      ministry: ministry(position.ministry),
    })),
  );
}
