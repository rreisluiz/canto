import "server-only";
import { celebrationState, type CelebrationState } from "@/lib/domain/celebrations";
import { programReadiness } from "@/lib/domain/readiness";
import { atLocalDateTime } from "@/lib/domain/time";
import type { Slot, VisibilityLevel } from "@/lib/domain/types";
import type { YearEvent } from "@/lib/domain/year";
import { createClient } from "@/lib/supabase/server";

/** An event of the year view, as I may see it. */
export type YearViewEvent = YearEvent & {
  title: string;
  categoryName: string;
  locationName: string | null;
  visibility: VisibilityLevel;
  organizerId: string | null;
  /** A fixed celebration's state (leaders see it); null for other events. */
  state: CelebrationState | null;
};

export type YearViewData = {
  events: YearViewEvent[];
  /** "Reservado": the places taken by events I can't see. */
  slots: (Slot & { locationName: string | null })[];
  categories: { id: string; name: string }[];
  ministries: { id: string; name: string }[];
};

/**
 * One year of the calendar (São Paulo dates): the events I may see (RLS),
 * each with its category, the ministries serving at it and, for a fixed
 * celebration, its state (`celebrationState`, from what I see: complete for
 * leaders and admin); the "Reservado" slots; and the categories and
 * ministries the filters pick from.
 */
export async function loadYear(year: number): Promise<YearViewData> {
  const supabase = await createClient();
  const from = atLocalDateTime(`${year}-01-01`, "00:00") ?? new Date(Number.NaN);
  const to = atLocalDateTime(`${year + 1}-01-01`, "00:00") ?? new Date(Number.NaN);

  const [eventsResult, slotsResult, locations, categories, ministries] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, starts_at, ends_at, status, visibility, visibility_ministry_id, organizer_id, fixed_schedule_id, program_published_at, category_id, category:event_categories(name, is_worship), location:locations(name), items:program_items(id, position, title, needs_song, needed_position_id, songs:program_item_songs(id)), assignments(program_item_id, position_id, person_id, status, position:positions(ministry_id))",
      )
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString())
      .order("starts_at"),
    supabase
      .from("event_slots")
      .select("id, starts_at, ends_at, location_id")
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString()),
    supabase.from("locations").select("id, name"),
    supabase.from("event_categories").select("id, name").order("name"),
    supabase.from("ministries").select("id, name").order("sort_order").order("name"),
  ]);
  for (const result of [eventsResult, slotsResult, locations, categories, ministries]) {
    if (result.error) throw new Error(`Year: ${result.error.message}`);
  }

  const events = (eventsResult.data ?? []).map((row): YearViewEvent => {
    const fixed = row.fixed_schedule_id !== null;
    return {
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      categoryId: row.category_id,
      categoryName: row.category.name,
      isWorship: row.category.is_worship,
      fixed,
      visibility: row.visibility,
      visibilityMinistryId: row.visibility_ministry_id,
      organizerId: row.organizer_id,
      locationName: row.location?.name ?? null,
      ministryIds: [...new Set(row.assignments.map((a) => a.position.ministry_id))],
      state: fixed
        ? celebrationState(
            row,
            programReadiness(
              {
                status: row.status,
                programPublishedAt: row.program_published_at
                  ? new Date(row.program_published_at)
                  : null,
              },
              row.items.map((item) => ({
                id: item.id,
                position: item.position,
                title: item.title,
                needsSong: item.needs_song,
                neededPositionId: item.needed_position_id,
              })),
              row.items.flatMap((item) => item.songs.map(() => ({ itemId: item.id }))),
              row.assignments.map((a) => ({
                itemId: a.program_item_id,
                positionId: a.position_id,
                personId: a.person_id,
                personName: "",
                status: a.status,
              })),
            ),
          )
        : null,
    };
  });

  const placeNames = new Map((locations.data ?? []).map((l) => [l.id, l.name]));
  // The view's columns are nullable in the generated types; its rows never are.
  const slots = (slotsResult.data ?? []).flatMap((row) =>
    row.id && row.starts_at && row.ends_at
      ? [
          {
            id: row.id,
            startsAt: new Date(row.starts_at),
            endsAt: new Date(row.ends_at),
            locationId: row.location_id,
            locationName: row.location_id ? (placeNames.get(row.location_id) ?? null) : null,
          },
        ]
      : [],
  );
  return {
    events,
    slots,
    categories: categories.data ?? [],
    ministries: ministries.data ?? [],
  };
}
