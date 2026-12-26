import "server-only";
import type { EventRow } from "@/lib/domain/events";
import type { TemplateItem, VisibilityLevel } from "@/lib/domain/types";
import type { Viewer } from "@/lib/domain/visibility";
import { createClient } from "@/lib/supabase/server";

/** A category in the form: choosing it fills the visibility (and the title). */
export type FormCategory = {
  id: string;
  name: string;
  defaultVisibility: VisibilityLevel;
  /** Its program template's name; null when events of it start without a program. */
  templateName: string | null;
  /**
   * Celebração: never a choice of "+ Novo evento" (Slice 3). The Saturdays
   * come from the fixed schedule, the extra ones from the Celebrações page.
   */
  isWorship: boolean;
};

/** Someone the Convidados picker can add, with what `canSeeEvent` needs. */
export type PickerPerson = {
  id: string;
  name: string;
  hasLogin: boolean;
  photoPath: string | null;
  viewer: Viewer;
};

export type EventFormOptions = {
  categories: FormCategory[];
  locations: { id: string; name: string }[];
  /** Ministries and groups, for "Ministério". */
  ministries: { id: string; name: string }[];
  /** Active people, with or without login. */
  people: PickerPerson[];
};

/**
 * The choices of the event form. Only leaders and admin open it, and RLS lets
 * them read `people` (names, roles and whether there is a login). Archived
 * categories and places are left out (Step 7.6), except the ones in `keep`
 * (the event being edited still uses them).
 */
export async function loadEventFormOptions(keep: readonly (string | null)[] = []): Promise<EventFormOptions> {
  const kept = new Set(keep);
  const listed = (row: { id: string; archived_at: string | null }) => row.archived_at === null || kept.has(row.id);
  const supabase = await createClient();
  const [categories, locations, ministries, people, memberships, positions] = await Promise.all([
    supabase
      .from("event_categories")
      .select("id, name, default_visibility, is_worship, archived_at, template:program_templates(name)")
      .order("sort_order")
      .order("name"),
    supabase.from("locations").select("id, name, archived_at").order("sort_order").order("name"),
    supabase.from("ministries").select("id, name").order("sort_order").order("name"),
    supabase
      .from("people")
      .select("id, name, role, user_id, photo_path")
      .eq("active", true)
      .order("name"),
    supabase.from("ministry_members").select("person_id, ministry_id, is_leader"),
    supabase.from("person_positions").select("person_id, position:positions(ministry_id)"),
  ]);
  for (const result of [categories, locations, ministries, people, memberships, positions]) {
    if (result.error) throw new Error(`Event form: ${result.error.message}`);
  }

  const membershipsOf = Map.groupBy(memberships.data ?? [], (m) => m.person_id);
  const positionsOf = Map.groupBy(positions.data ?? [], (p) => p.person_id);
  return {
    categories: (categories.data ?? []).filter(listed).map((c) => ({
      id: c.id,
      name: c.name,
      defaultVisibility: c.default_visibility,
      templateName: c.template?.name ?? null,
      isWorship: c.is_worship,
    })),
    locations: (locations.data ?? []).filter(listed).map(({ id, name }) => ({ id, name })),
    ministries: ministries.data ?? [],
    people: (people.data ?? []).map((p) => {
      const own = membershipsOf.get(p.id) ?? [];
      return {
        id: p.id,
        name: p.name,
        hasLogin: p.user_id !== null,
        photoPath: p.photo_path,
        viewer: {
          personId: p.id,
          isAdmin: p.role === "admin" || p.role === "director",
          isLeader: own.some((m) => m.is_leader),
          memberOf: own.map((m) => m.ministry_id),
          servesIn: (positionsOf.get(p.id) ?? []).map((pp) => pp.position.ministry_id),
        },
      };
    }),
  };
}

/** The items of a category's program template, or null when it has none. */
export async function loadTemplateItems(categoryId: string): Promise<TemplateItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("event_categories")
    .select(
      "default_template_id, template:program_templates(items:program_template_items(position, offset_minutes, duration_minutes, title, type_id, visibility, description, needed_position_id, needs_song))",
    )
    .eq("id", categoryId)
    .maybeSingle();
  if (error) throw new Error(`Template: ${error.message}`);
  if (!data?.template) return null;
  return data.template.items.map((item) => ({
    position: item.position,
    offsetMinutes: item.offset_minutes,
    durationMinutes: item.duration_minutes,
    title: item.title,
    typeId: item.type_id,
    visibility: item.visibility,
    description: item.description,
    neededPositionId: item.needed_position_id,
    needsSong: item.needs_song,
  }));
}

const EVENT_ROW_COLUMNS =
  "id, title, category_id, location_id, starts_at, ends_at, visibility, visibility_ministry_id, status, cancel_reason";

type EventRowColumns = {
  id: string;
  title: string;
  category_id: string;
  location_id: string | null;
  starts_at: string;
  ends_at: string;
  visibility: VisibilityLevel;
  visibility_ministry_id: string | null;
  status: EventRow["status"];
  cancel_reason: string | null;
};

const toEventRow = (row: EventRowColumns): EventRow => ({
  id: row.id,
  title: row.title,
  categoryId: row.category_id,
  locationId: row.location_id,
  startsAt: new Date(row.starts_at),
  endsAt: new Date(row.ends_at),
  visibility: row.visibility,
  visibilityMinistryId: row.visibility_ministry_id,
  status: row.status,
  cancelReason: row.cancel_reason,
});

/** An event to edit or cancel, with its series and its guests. */
export type EditableEvent = {
  row: EventRow;
  organizerId: string | null;
  /** Made from the fixed Saturday schedule: any leader edits it; its date and category stay. */
  fixed: boolean;
  /** How long before the program begins the team arrives. */
  arrivalMinutes: number;
  coordinatorId: string | null;
  /** A proposal of the year's agenda: any planner edits it, members don't see it. */
  proposed: boolean;
  seriesId: string | null;
  /** Every event of its series that I see (itself included), for "Este e os seguintes". */
  series: EventRow[];
  guests: { id: string; name: string }[];
};

/** One event as the edit and cancel forms need it, or null when I can't see it. */
export async function loadEditableEvent(id: string): Promise<EditableEvent | null> {
  const supabase = await createClient();
  const [eventResult, guestsResult] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, category_id, location_id, starts_at, ends_at, visibility, visibility_ministry_id, status, cancel_reason, organizer_id, coordinator_id, proposed_at, series_id, fixed_schedule_id, arrival_minutes",
      )
      .eq("id", id)
      .maybeSingle(),
    // Two links to people (person_id, added_by): name the one meant.
    supabase
      .from("event_guests")
      .select("person:people_public!event_guests_person_id_fkey(id, name)")
      .eq("event_id", id),
  ]);
  if (eventResult.error) throw new Error(`Event: ${eventResult.error.message}`);
  if (guestsResult.error) throw new Error(`Guests: ${guestsResult.error.message}`);
  const event = eventResult.data;
  if (!event) return null;

  let series = [toEventRow(event)];
  if (event.series_id) {
    const { data, error } = await supabase
      .from("events")
      .select(EVENT_ROW_COLUMNS)
      .eq("series_id", event.series_id)
      .order("starts_at");
    if (error) throw new Error(`Series: ${error.message}`);
    series = data.map(toEventRow);
  }

  return {
    row: toEventRow(event),
    organizerId: event.organizer_id,
    fixed: event.fixed_schedule_id !== null,
    arrivalMinutes: event.arrival_minutes,
    coordinatorId: event.coordinator_id,
    proposed: event.proposed_at !== null,
    seriesId: event.series_id,
    series,
    guests: guestsResult.data.flatMap(({ person }) =>
      person?.id && person.name ? [{ id: person.id, name: person.name }] : [],
    ),
  };
}
