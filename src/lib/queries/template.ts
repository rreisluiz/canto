import "server-only";
import { splitForTemplateUpdate } from "@/lib/domain/celebrations";
import { loadFixedSchedule, type FixedScheduleData } from "@/lib/queries/celebrations";
import { toPositionGroups, type PositionGroup } from "@/lib/queries/programacao";
import { createClient } from "@/lib/supabase/server";

/** A future celebration of the schedule, for "Aplicar às próximas". */
export type ScheduleCelebration = { id: string; startsAt: Date; programEditedAt: Date | null };

export type TemplatePageData = {
  schedule: FixedScheduleData;
  locations: { id: string; name: string }[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  /** The future celebrations "Aplicar" would update, and the touched ones it skips. */
  toUpdate: ScheduleCelebration[];
  skipped: ScheduleCelebration[];
};

/**
 * The Modelo da Celebração page: the fixed schedule and its template, the
 * lists its forms pick from, and its future celebrations split into the
 * untouched ones and the touched ones (`splitForTemplateUpdate`). Null when
 * there is no fixed schedule. Admin only (the page checks).
 */
export async function loadTemplatePage(now: Date): Promise<TemplatePageData | null> {
  const supabase = await createClient();
  const schedule = await loadFixedSchedule(supabase);
  if (!schedule) return null;

  const [locations, types, ministries, celebrations] = await Promise.all([
    supabase.from("locations").select("id, name").order("sort_order").order("name"),
    supabase.from("program_item_types").select("id, name").order("sort_order").order("name"),
    supabase
      .from("ministries")
      .select("id, name, positions(id, name, sort_order)")
      .order("sort_order")
      .order("name"),
    supabase
      .from("events")
      .select("id, starts_at, program_edited_at")
      .eq("fixed_schedule_id", schedule.id)
      .gt("starts_at", now.toISOString())
      .order("starts_at"),
  ]);
  for (const result of [locations, types, ministries, celebrations]) {
    if (result.error) throw new Error(`Template page: ${result.error.message}`);
  }

  const { toUpdate, skipped } = splitForTemplateUpdate(
    (celebrations.data ?? []).map((row) => ({
      id: row.id,
      startsAt: new Date(row.starts_at),
      programEditedAt: row.program_edited_at ? new Date(row.program_edited_at) : null,
    })),
    now,
  );
  return {
    schedule,
    locations: locations.data ?? [],
    types: types.data ?? [],
    positions: toPositionGroups(ministries.data ?? []),
    toUpdate,
    skipped,
  };
}
