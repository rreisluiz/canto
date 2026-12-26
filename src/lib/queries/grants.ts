import "server-only";
import type { AccessArea, AccessLevel } from "@/lib/domain/access";
import { createClient } from "@/lib/supabase/server";

/** One access given to a person ("Kadu também edita o Repertório"). */
export type GivenAccess = {
  id: string;
  personId: string;
  area: AccessArea;
  level: AccessLevel;
  ministryId: string | null;
  grantedBy: string | null;
  grantedAt: Date;
};

/** Every access given (RLS: leaders read all, others only their own). */
export async function loadGrants(): Promise<GivenAccess[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("access_grants")
    .select("id, person_id, area, level, ministry_id, granted_by, granted_at")
    .order("granted_at");
  if (error) throw new Error(`Grants: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    personId: row.person_id,
    area: row.area,
    level: row.level,
    ministryId: row.ministry_id,
    grantedBy: row.granted_by,
    grantedAt: new Date(row.granted_at),
  }));
}
