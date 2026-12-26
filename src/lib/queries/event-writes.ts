import "server-only";
import { seriesConflicts } from "@/lib/domain/calendar";
import type { EventRow, NewEventRow } from "@/lib/domain/events";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import type { Slot } from "@/lib/domain/types";
import type { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// Shared by the Server Actions that create and change events (events.ts,
// celebrations.ts). Not a "use server" file, so none of this can be called
// from the browser.

/** One day of the location warning: the new event's time and what is already there. */
export type ConflictDay = {
  /** "sábado, 31 de outubro" */
  day: string;
  location: string;
  /** The new event's time that day, "14:30–16:00". */
  time: string;
  /** What uses the place then: a title I can see, or null for "Reservado". */
  taken: { title: string | null; time: string }[];
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The location warning for the dates being saved: the slots (`event_slots`,
 * private events too) each one overlaps in its place, with the titles of the
 * events I can see (the others are "Reservado").
 */
export async function findConflicts(
  supabase: Supabase,
  dates: readonly { id?: string; locationId: string | null; startsAt: Date; endsAt: Date }[],
  /** The booking being changed: it doesn't clash with itself. */
  exceptBooking: string | null = null,
): Promise<ConflictDay[]> {
  const byLocation = Map.groupBy(
    dates.filter((date) => date.locationId !== null),
    (date) => date.locationId as string,
  );
  if (byLocation.size === 0) return [];

  const from = new Date(Math.min(...dates.map((d) => d.startsAt.getTime())));
  const to = new Date(Math.max(...dates.map((d) => d.endsAt.getTime())));
  const [slotsResult, locationsResult, bookingsResult] = await Promise.all([
    supabase
      .from("event_slots")
      .select("id, starts_at, ends_at, location_id")
      .in("location_id", [...byLocation.keys()])
      .lt("starts_at", to.toISOString())
      .gt("ends_at", from.toISOString()),
    supabase.from("locations").select("id, name").in("id", [...byLocation.keys()]),
    // Cleaning, preparing, restricted periods: everyone sees who and why.
    supabase
      .from("space_bookings")
      .select(
        "id, kind, reason, starts_at, ends_at, by:people_public(name), places:space_booking_locations(location_id)",
      )
      .lt("starts_at", to.toISOString())
      .gt("ends_at", from.toISOString()),
  ]);
  if (slotsResult.error || locationsResult.error || bookingsResult.error) {
    throw new Error("Conflicts: slots");
  }
  const slots: Slot[] = slotsResult.data.flatMap((row) =>
    row.id && row.starts_at && row.ends_at
      ? [{ id: row.id, startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at), locationId: row.location_id }]
      : [],
  );
  const bookingTitles = new Map<string, string>();
  for (const booking of bookingsResult.data) {
    if (booking.id === exceptBooking) continue;
    bookingTitles.set(
      booking.id,
      booking.kind === "restriction"
        ? t.agendaApp.restrictedBy(booking.reason, booking.by?.name ?? null)
        : t.agendaApp.usedBy(booking.reason, booking.by?.name ?? null),
    );
    for (const place of booking.places) {
      slots.push({
        id: booking.id,
        startsAt: new Date(booking.starts_at),
        endsAt: new Date(booking.ends_at),
        locationId: place.location_id,
      });
    }
  }

  const found = [...byLocation].flatMap(([locationId, group]) =>
    seriesConflicts(group, locationId, slots).map((date) => ({ ...date, locationId })),
  );
  if (found.length === 0) return [];

  // Titles of the events I can see (RLS hides the others: "Reservado").
  const ids = [...new Set(found.flatMap((date) => date.conflicts.map((slot) => slot.id)))];
  const { data: visible, error: titlesError } = await supabase
    .from("events")
    .select("id, title")
    .in("id", ids);
  if (titlesError) throw new Error(`Conflicts: ${titlesError.message}`);
  const titles = new Map([
    ...bookingTitles,
    ...visible.map((event) => [event.id, event.title] as const),
  ]);
  const places = new Map(locationsResult.data.map((l) => [l.id, l.name]));

  return found
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((date) => ({
      day: formatDateLong(date.startsAt),
      location: places.get(date.locationId) ?? "",
      time: formatTimeRange(date.startsAt, date.endsAt),
      taken: date.conflicts.map((slot) => ({
        title: titles.get(slot.id) ?? null,
        time: formatTimeRange(slot.startsAt, slot.endsAt),
      })),
    }));
}

/** The snake_case rows `create_events` reads. */
export const toNewEventJson = (row: NewEventRow) => ({
  title: row.title,
  category_id: row.categoryId,
  location_id: row.locationId,
  starts_at: row.startsAt.toISOString(),
  ends_at: row.endsAt.toISOString(),
  visibility: row.visibility,
  visibility_ministry_id: row.visibilityMinistryId,
  draft: row.draft,
  items: row.items.map((item) => ({
    position: item.position,
    title: item.title,
    type_id: item.typeId,
    starts_at: item.startsAt.toISOString(),
    ends_at: item.endsAt?.toISOString() ?? null,
    visibility: item.visibility,
    description: item.description,
    needed_position_id: item.neededPositionId,
    needs_song: item.needsSong,
    fixed_time: item.fixedTime ?? false,
  })),
});

/** The snake_case rows `update_events` reads. */
export const toChangeJson = (row: EventRow) => ({
  id: row.id,
  title: row.title,
  category_id: row.categoryId,
  location_id: row.locationId,
  starts_at: row.startsAt.toISOString(),
  ends_at: row.endsAt.toISOString(),
  visibility: row.visibility,
  visibility_ministry_id: row.visibilityMinistryId,
  status: row.status,
  cancel_reason: row.cancelReason,
});
