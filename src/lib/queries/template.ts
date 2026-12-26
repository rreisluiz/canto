import "server-only";
import { splitForTemplateUpdate } from "@/lib/domain/celebrations";
import { OTHER_TEMPLATE_START } from "@/lib/domain/template";
import type { TemplateItem } from "@/lib/domain/types";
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
    supabase.from("locations").select("id, name, archived_at").order("sort_order").order("name"),
    supabase.from("program_item_types").select("id, name, archived_at").order("sort_order").order("name"),
    supabase
      .from("ministries")
      .select("id, name, positions(id, name, sort_order)")
      .is("archived_at", null)
      .is("positions.archived_at", null)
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
    locations: unarchived(locations.data, new Set([schedule.locationId])),
    types: unarchived(types.data, new Set(schedule.templateItems.map((item) => item.typeId))),
    positions: toPositionGroups(ministries.data ?? []),
    toUpdate,
    skipped,
  };
}

/** A picker's list: the items not archived, plus the archived ones still in use. */
function unarchived(
  rows: { id: string; name: string; archived_at: string | null }[] | null,
  inUse: ReadonlySet<string | null>,
): { id: string; name: string }[] {
  return (rows ?? [])
    .filter((row) => row.archived_at === null || inUse.has(row.id))
    .map(({ id, name }) => ({ id, name }));
}

export type OtherTemplateData = {
  id: string;
  name: string;
  archived: boolean;
  /** True for the Modelo da Celebração's template, edited on its own page. */
  fixed: boolean;
  /** Where the editor counts from (`OTHER_TEMPLATE_START`). */
  startTime: string;
  items: (TemplateItem & { id: string })[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
};

/**
 * Configurações › Modelos › one template (Step 7.6): its items and what
 * its forms pick from. Null when it doesn't exist. Admin only (the page
 * checks; RLS lets members read templates).
 */
export async function loadOtherTemplate(id: string): Promise<OtherTemplateData | null> {
  const supabase = await createClient();
  const [template, schedules, types, ministries] = await Promise.all([
    supabase
      .from("program_templates")
      .select(
        "id, name, archived_at, items:program_template_items(id, position, offset_minutes, duration_minutes, title, type_id, visibility, description, needed_position_id, needs_song, fixed_time)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("fixed_schedules").select("id").eq("template_id", id).limit(1),
    supabase.from("program_item_types").select("id, name, archived_at").order("sort_order").order("name"),
    supabase
      .from("ministries")
      .select("id, name, positions(id, name, sort_order)")
      .is("archived_at", null)
      .is("positions.archived_at", null)
      .order("sort_order")
      .order("name"),
  ]);
  for (const result of [template, schedules, types, ministries]) {
    if (result.error) throw new Error(`Template: ${result.error.message}`);
  }
  const row = template.data;
  if (!row) return null;
  const items = [...row.items]
    .sort((a, b) => a.position - b.position)
    .map((item) => ({
      id: item.id,
      position: item.position,
      offsetMinutes: item.offset_minutes,
      durationMinutes: item.duration_minutes,
      title: item.title,
      typeId: item.type_id,
      visibility: item.visibility,
      description: item.description,
      neededPositionId: item.needed_position_id,
      needsSong: item.needs_song,
      fixedTime: item.fixed_time,
    }));
  return {
    id: row.id,
    name: row.name,
    archived: row.archived_at !== null,
    fixed: (schedules.data ?? []).length > 0,
    startTime: OTHER_TEMPLATE_START,
    items,
    types: unarchived(types.data, new Set(items.map((item) => item.typeId))),
    positions: toPositionGroups(ministries.data ?? []),
  };
}
