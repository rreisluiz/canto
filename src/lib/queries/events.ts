import "server-only";
import type { EventCardData } from "@/components/EventCard";
import type { Person } from "@/lib/auth";
import { calendarEntries, calendarWindow, type CalendarEntry } from "@/lib/domain/calendar";
import type { MyAssignment, TeamAssignment, VisibilityLevel } from "@/lib/domain/types";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";

/** One of my assignments: what the card's "Você:" line needs. */
export type MyTeamAssignment = TeamAssignment & MyAssignment;

/** An event of the calendar, with who sees it and who manages it. */
export type CalendarEvent = EventCardData & {
  visibility: VisibilityLevel;
  ministryName: string | null;
  organizerId: string | null;
  /** Made from the fixed Saturday schedule: any leader edits it, nobody deletes it. */
  fixed: boolean;
  categoryId: string;
  visibilityMinistryId: string | null;
  /** Escalas already confirmed or declined: deleting is then the admin's. */
  answeredCount: number;
};

/** A line of the calendar: an event I see, or "Reservado" with its place's name. */
export type CalendarLine =
  | Extract<CalendarEntry<CalendarEvent>, { kind: "event" }>
  | (Extract<CalendarEntry<CalendarEvent>, { kind: "reserved" }> & { locationName: string | null });

// !inner changes nothing for the full list (every event has a category);
// it lets the worship filter on the category drop the other events.
const EVENT_COLUMNS =
  `id, title, starts_at, ends_at, status, cancel_reason, visibility, visibility_ministry_id, organizer_id, fixed_schedule_id, category_id, category:event_categories!inner(is_worship), location:locations(name), ministry:ministries!visibility_ministry_id(name), answers:assignments(status), ${HIGHLIGHT_COLUMNS}` as const;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Events on in [from, to) that I may see (RLS filters by visibility); no proposals. */
async function loadEvents(
  supabase: Supabase,
  { from, to }: { from: Date; to: Date },
  worshipOnly: boolean,
): Promise<CalendarEvent[]> {
  let query = supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .is("proposed_at", null)
    // By its end: an event of several days stays until its last one.
    .gt("ends_at", from.toISOString())
    .lt("starts_at", to.toISOString());
  if (worshipOnly) query = query.eq("category.is_worship", true);

  const { data, error } = await query.order("starts_at");
  if (error) throw new Error(`Events: ${error.message}`);
  return data.map(
    (row): CalendarEvent => ({
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      locationName: row.location?.name ?? null,
      visibility: row.visibility,
      ministryName: row.ministry?.name ?? null,
      organizerId: row.organizer_id,
      fixed: row.fixed_schedule_id !== null,
      categoryId: row.category_id,
      visibilityMinistryId: row.visibility_ministry_id,
      answeredCount: row.answers.filter((a) => a.status !== "pending").length,
      highlights: highlightsOf(row),
    }),
  );
}

/** My own assignments on these events, for the cards' "Você:" lines. */
async function loadMine(
  supabase: Supabase,
  person: Person,
  eventIds: string[],
): Promise<MyTeamAssignment[]> {
  if (eventIds.length === 0) return [];
  const { data, error } = await supabase
    .from("assignments")
    .select(
      "event_id, status, position:positions(name, sort_order, ministry:ministries(id, name, sort_order))",
    )
    .eq("person_id", person.id)
    .in("event_id", eventIds);
  if (error) throw new Error(`My assignments: ${error.message}`);

  return data.map(
    ({ event_id, status, position }): MyTeamAssignment => ({
      eventId: event_id,
      personId: person.id,
      personName: person.name,
      status,
      position: { name: position.name, sortOrder: position.sort_order },
      ministry: {
        id: position.ministry.id,
        name: position.ministry.name,
        sortOrder: position.ministry.sort_order,
      },
    }),
  );
}

/** My own assignments on these events, for the cards' "Você:" lines. */
export async function loadMyAssignments(
  person: Person,
  eventIds: string[],
): Promise<MyTeamAssignment[]> {
  return loadMine(await createClient(), person, eventIds);
}

/**
 * Events in the calendar window (`calendarWindow`) that I may see, and my own
 * assignments on them. `worshipOnly` keeps only celebrations (categories with
 * `is_worship`).
 */
export async function loadUpcomingEvents(
  person: Person,
  now: Date,
  { worshipOnly = false }: { worshipOnly?: boolean } = {},
): Promise<{ events: CalendarEvent[]; mine: MyTeamAssignment[] }> {
  const supabase = await createClient();
  const events = await loadEvents(supabase, calendarWindow(now), worshipOnly);
  const mine = await loadMine(
    supabase,
    person,
    events.map((e) => e.id),
  );
  return { events, mine };
}

/**
 * The calendar from `from` to `to`: the events I may see plus "Reservado" for
 * the places taken by events I can't see (`event_slots`), my assignments, and
 * the events where I'm a guest ("Você: Convidado(a)").
 */
export async function loadCalendar(
  person: Person,
  range: { from: Date; to: Date },
): Promise<{ lines: CalendarLine[]; mine: MyTeamAssignment[]; guestOf: Set<string> }> {
  const supabase = await createClient();
  const [events, slotsResult, locationsResult] = await Promise.all([
    loadEvents(supabase, range, false),
    supabase
      .from("event_slots")
      .select("id, starts_at, ends_at, location_id")
      .gte("starts_at", range.from.toISOString())
      .lt("starts_at", range.to.toISOString()),
    supabase.from("locations").select("id, name"),
  ]);
  if (slotsResult.error) throw new Error(`Slots: ${slotsResult.error.message}`);
  if (locationsResult.error) throw new Error(`Locations: ${locationsResult.error.message}`);

  const eventIds = events.map((e) => e.id);
  const [mine, guestResult] = await Promise.all([
    loadMine(supabase, person, eventIds),
    eventIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("event_guests")
          .select("event_id")
          .eq("person_id", person.id)
          .in("event_id", eventIds),
  ]);
  if (guestResult.error) throw new Error(`Guests: ${guestResult.error.message}`);

  // The view's columns are nullable in the generated types; its rows never are.
  const slots = slotsResult.data.flatMap((row) =>
    row.id && row.starts_at && row.ends_at
      ? [
          {
            id: row.id,
            startsAt: new Date(row.starts_at),
            endsAt: new Date(row.ends_at),
            locationId: row.location_id,
          },
        ]
      : [],
  );
  const placeNames = new Map(locationsResult.data.map((l) => [l.id, l.name]));
  const lines = calendarEntries(events, slots).map(
    (entry): CalendarLine =>
      entry.kind === "event"
        ? entry
        : { ...entry, locationName: entry.locationId ? (placeNames.get(entry.locationId) ?? null) : null },
  );
  return { lines, mine, guestOf: new Set(guestResult.data.map((g) => g.event_id)) };
}
