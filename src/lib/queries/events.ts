import "server-only";
import type { EventCardData } from "@/components/EventCard";
import type { Person } from "@/lib/auth";
import { calendarWindow } from "@/lib/domain/calendar";
import type { MyAssignment, TeamAssignment } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

/** One of my assignments: what "Só os meus" and the card's "Você:" line need. */
export type MyTeamAssignment = TeamAssignment & MyAssignment;

/**
 * Events in the calendar window (`calendarWindow`) that I may see (RLS filters
 * by visibility), and my own assignments on them. `worshipOnly` keeps only
 * celebrations (categories with `is_worship`).
 */
export async function loadUpcomingEvents(
  person: Person,
  now: Date,
  { worshipOnly = false }: { worshipOnly?: boolean } = {},
): Promise<{ events: EventCardData[]; mine: MyTeamAssignment[] }> {
  const supabase = await createClient();
  const { from, to } = calendarWindow(now);

  // !inner changes nothing for the full list (every event has a category);
  // it lets the worship filter on the category drop the other events.
  let query = supabase
    .from("events")
    .select(
      "id, title, starts_at, ends_at, status, cancel_reason, category:event_categories!inner(is_worship), location:locations(name)",
    )
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString());
  if (worshipOnly) query = query.eq("category.is_worship", true);

  const { data: eventRows, error: eventsError } = await query.order("starts_at");
  if (eventsError) throw new Error(`Upcoming events: ${eventsError.message}`);

  const events = eventRows.map(
    (row): EventCardData => ({
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      locationName: row.location?.name ?? null,
    }),
  );
  if (events.length === 0) return { events, mine: [] };

  const { data: assignmentRows, error: assignmentsError } = await supabase
    .from("assignments")
    .select(
      "event_id, status, position:positions(name, sort_order, ministry:ministries(id, name, sort_order))",
    )
    .eq("person_id", person.id)
    .in(
      "event_id",
      events.map((e) => e.id),
    );
  if (assignmentsError) throw new Error(`My assignments: ${assignmentsError.message}`);

  const mine = assignmentRows.map(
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
  return { events, mine };
}
