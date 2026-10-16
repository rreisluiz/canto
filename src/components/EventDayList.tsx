import { EventCard, type EventCardData } from "@/components/EventCard";
import { groupTeamByMinistry, type TeamGroup } from "@/lib/domain/assignments";
import type { DayGroup } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import type { TeamAssignment } from "@/lib/domain/types";
import type { MyTeamAssignment } from "@/lib/queries/events";

/**
 * Events grouped by day: a date heading, then one `EventCard` per event with
 * my part in it. Celebration cards link to `/celebracoes/[id]`.
 */
export function EventDayList({
  days,
  mine,
}: {
  days: DayGroup<EventCardData>[];
  mine: MyTeamAssignment[];
}) {
  // event id → my part in it, one group per ministry
  const myPart = new Map(
    [...Map.groupBy(mine, (a) => a.eventId)].map(
      ([eventId, own]): [string, TeamGroup<TeamAssignment>[]] => [
        eventId,
        groupTeamByMinistry(own),
      ],
    ),
  );

  // A fragment: each day is an item of the page's flex column.
  return (
    <>
      {days.map((day) => (
        <DaySection key={day.day} day={day}>
          {day.events.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                href={event.isWorship ? `/celebracoes/${event.id}` : undefined}
                mine={myPart.get(event.id)}
              />
            </li>
          ))}
        </DaySection>
      ))}
    </>
  );
}

/** One day of a list: its date heading ("sábado, 17 de outubro"), then its `<li>`s. */
export function DaySection({
  day,
  children,
}: {
  day: Pick<DayGroup<unknown>, "day" | "date">;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`dia-${day.day}`} className="flex flex-col gap-2">
      <h2 id={`dia-${day.day}`} className="text-sm font-medium text-stone first-letter:uppercase">
        {formatDateLong(day.date)}
      </h2>
      <ul className="flex flex-col gap-3">{children}</ul>
    </section>
  );
}
