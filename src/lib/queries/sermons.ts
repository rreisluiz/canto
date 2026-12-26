import "server-only";
import { atLocalDateTime } from "@/lib/domain/time";
import type { AssignmentStatus, EventStatus } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

/** One Saturday of the Mensagem page. */
export type SermonDay = {
  id: string;
  startsAt: Date;
  title: string;
  status: EventStatus;
  cancelReason: string | null;
  theme: string | null;
  passage: string | null;
  series: string | null;
  /** Who preaches, declined too (so the leader sees the "não pode"). */
  preachers: { personId: string; name: string; status: AssignmentStatus }[];
};

/** Every celebration of a year with its message. */
export async function loadSermons(year: number): Promise<SermonDay[]> {
  const supabase = await createClient();
  const from = atLocalDateTime(`${year}-01-01`, "00:00") ?? new Date(Number.NaN);
  const to = atLocalDateTime(`${year + 1}-01-01`, "00:00") ?? new Date(Number.NaN);
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, title, starts_at, status, cancel_reason, message_theme, passage, category:event_categories!inner(is_worship), series:sermon_series(name), assignments(person_id, status, created_at, person:people_public(name), position:positions(is_sermon))",
    )
    .eq("category.is_worship", true)
    .is("proposed_at", null)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (error) throw new Error(`Sermons: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    startsAt: new Date(row.starts_at),
    title: row.title,
    status: row.status,
    cancelReason: row.cancel_reason,
    theme: row.message_theme,
    passage: row.passage,
    series: row.series?.name ?? null,
    preachers: row.assignments
      .filter((a) => a.position.is_sermon)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((a) => ({ personId: a.person_id, name: a.person?.name ?? "", status: a.status })),
  }));
}

/** The ministry whose leaders edit the message: the one with the sermon position. */
export async function loadSermonMinistryId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("positions")
    .select("ministry_id")
    .eq("is_sermon", true)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Sermon ministry: ${error.message}`);
  return data?.ministry_id ?? null;
}
