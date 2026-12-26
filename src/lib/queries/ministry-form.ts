import "server-only";
import type { MinistryServes } from "@/lib/queries/people";
import { createClient } from "@/lib/supabase/server";

export type MinistryFormData = {
  /** The ministry as it is; null for a new one. */
  ministry: {
    id: string;
    name: string;
    fullName: string;
    serves: MinistryServes;
    categoryIds: string[];
    eventId: string | null;
    positions: { id: string; name: string; slots: number }[];
  } | null;
  people: { id: string; name: string }[];
  /** Kinds of event other than the celebration ("Todo sábado" covers it). */
  categories: { id: string; name: string }[];
  events: { id: string; title: string; startsAt: Date }[];
  /** The celebration's model, for "Lugar na programação". */
  model: { id: string; title: string; offset: number; ministryId: string | null }[];
  /** The next celebration, whose escala the preview draws. */
  next: Date | null;
  startTime: string;
};

export async function loadMinistryForm(id: string | null, now: Date): Promise<MinistryFormData | null> {
  const supabase = await createClient();
  const [ministry, people, categories, events, schedule] = await Promise.all([
    id
      ? supabase
          .from("ministries")
          .select(
            "id, name, full_name, serves, serves_event_id, categories:ministry_categories(category_id), positions(id, name, slots, sort_order, archived_at)",
          )
          .eq("id", id)
          .maybeSingle()
      : null,
    supabase.from("people").select("id, name").eq("active", true).order("name"),
    supabase
      .from("event_categories")
      .select("id, name, is_worship, archived_at")
      .eq("is_worship", false)
      .order("sort_order"),
    supabase
      .from("events")
      .select("id, title, starts_at, fixed_schedule_id")
      .eq("status", "scheduled")
      .is("proposed_at", null)
      .is("fixed_schedule_id", null)
      .gte("starts_at", now.toISOString())
      .order("starts_at")
      .limit(60),
    supabase
      .from("fixed_schedules")
      .select(
        "start_time, template:program_templates(items:program_template_items(id, title, position, offset_minutes, ministry_id))",
      )
      .limit(1)
      .maybeSingle(),
  ]);
  const next = await supabase
    .from("events")
    .select("starts_at")
    .not("fixed_schedule_id", "is", null)
    .eq("status", "scheduled")
    .gte("starts_at", now.toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  for (const result of [ministry, people, categories, events, schedule, next]) {
    if (result?.error) throw new Error(`Ministry form: ${result.error.message}`);
  }
  if (id && !ministry?.data) return null;
  const row = ministry?.data;
  return {
    ministry: row
      ? {
          id: row.id,
          name: row.name,
          fullName: row.full_name ?? "",
          serves: row.serves,
          categoryIds: row.categories.map((c) => c.category_id),
          eventId: row.serves_event_id,
          positions: row.positions
            .filter((p) => p.archived_at === null)
            .sort((a, b) => a.sort_order - b.sort_order)
            .map(({ id: positionId, name, slots }) => ({ id: positionId, name, slots })),
        }
      : null,
    people: people.data ?? [],
    categories: (categories.data ?? [])
      .filter((c) => c.archived_at === null || row?.categories.some((x) => x.category_id === c.id))
      .map(({ id: categoryId, name }) => ({ id: categoryId, name })),
    events: (events.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      startsAt: new Date(e.starts_at),
    })),
    model: [...(schedule.data?.template?.items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        id: item.id,
        title: item.title,
        offset: item.offset_minutes,
        ministryId: item.ministry_id,
      })),
    next: next.data ? new Date(next.data.starts_at) : null,
    startTime: schedule.data?.start_time.slice(0, 5) ?? "09:30",
  };
}
