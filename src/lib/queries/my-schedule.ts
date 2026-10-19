import "server-only";
import type { EventCardData } from "@/components/EventCard";
import type { Person } from "@/lib/auth";
import { historyStart, splitUpcomingAndPast, type DayGroup } from "@/lib/domain/calendar";
import type { TeamAssignment } from "@/lib/domain/types";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";

/** One of my assignments in "Minhas escalas". */
export type MyScheduleAssignment = TeamAssignment & {
  id: string;
  /** The linked program item's title; null when event-wide. */
  itemTitle: string | null;
  ministry: TeamAssignment["ministry"] & { guidelines: string | null };
};

/** An event where I have at least one assignment, with all of mine in it. */
export type MyScheduleEvent = EventCardData & { mine: MyScheduleAssignment[] };

/**
 * My assignments by event, split into "Próximas" and "Anteriores" (back to
 * `historyStart`). One query: events with my assignments inside; `!inner`
 * keeps only events where I have one. Being assigned makes an event visible
 * to me (RLS `is_assigned_to`), team-only ones included.
 */
export async function loadMySchedule(
  person: Person,
  now: Date,
): Promise<{ upcoming: DayGroup<MyScheduleEvent>[]; past: DayGroup<MyScheduleEvent>[] }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, title, starts_at, ends_at, status, cancel_reason, category:event_categories(is_worship), location:locations(name), assignments!inner(id, status, item:program_items(title), position:positions(name, sort_order, ministry:ministries(id, name, sort_order, guidelines))), ${HIGHLIGHT_COLUMNS}` as const,
    )
    .eq("assignments.person_id", person.id)
    .gte("ends_at", historyStart(now).toISOString())
    .order("starts_at");
  if (error) throw new Error(`My schedule: ${error.message}`);

  const events = data.map(
    (row): MyScheduleEvent => ({
      id: row.id,
      title: row.title,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      status: row.status,
      cancelReason: row.cancel_reason,
      isWorship: row.category.is_worship,
      locationName: row.location?.name ?? null,
      highlights: highlightsOf(row),
      mine: row.assignments.map(
        (a): MyScheduleAssignment => ({
          id: a.id,
          personId: person.id,
          personName: person.name,
          status: a.status,
          itemTitle: a.item?.title ?? null,
          position: { name: a.position.name, sortOrder: a.position.sort_order },
          ministry: {
            id: a.position.ministry.id,
            name: a.position.ministry.name,
            sortOrder: a.position.ministry.sort_order,
            guidelines: a.position.ministry.guidelines,
          },
        }),
      ),
    }),
  );
  return splitUpcomingAndPast(events, now);
}
