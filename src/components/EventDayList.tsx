import { EventCard, eventHref, type EventCardActions } from "@/components/EventCard";
import { ReservedCard } from "@/components/ReservedCard";
import { groupTeamByMinistry, type TeamGroup } from "@/lib/domain/assignments";
import type { DayGroup } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import type { TeamAssignment } from "@/lib/domain/types";
import type { CalendarEvent, CalendarLine, MyTeamAssignment } from "@/lib/queries/events";

/**
 * The calendar's lines grouped by day: a date heading, then one `EventCard`
 * per event I see (my part in it, "Convidado(a)", Editar · Cancelar from
 * `actionsFor`) or a `ReservedCard` for a place taken by one I can't see.
 * Celebration cards link to `/celebracoes/[id]`.
 */
export function EventDayList({
  days,
  mine,
  guestOf,
  actionsFor,
  meId,
}: {
  days: DayGroup<CalendarLine>[];
  mine: MyTeamAssignment[];
  guestOf: Set<string>;
  actionsFor: (event: CalendarEvent) => EventCardActions | undefined;
  /** The logged-in person: their name is highlighted (e.g. as the preacher). */
  meId: string;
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
          {day.events.map((line) => (
            <li key={`${line.kind}-${line.id}`}>
              {line.kind === "event" ? (
                <EventCard
                  event={line.event}
                  href={eventHref(line.event)}
                  meId={meId}
                  mine={myPart.get(line.id)}
                  guest={guestOf.has(line.id)}
                  actions={actionsFor(line.event)}
                />
              ) : (
                <ReservedCard
                  startsAt={line.startsAt}
                  endsAt={line.endsAt}
                  locationName={line.locationName}
                />
              )}
            </li>
          ))}
        </DaySection>
      ))}
    </>
  );
}

/**
 * One day of a list: its date heading ("sábado, 17 de outubro"), then its
 * `<li>`s. Phones: the date above the cards. Wider: the cards in 2 columns
 * (3 on very wide screens), and from `lg` an agenda, the date in its own
 * column on the left, staying in view while the day's cards scroll. Cards
 * on one row take the same height; they rise in one after another.
 */
export function DaySection({
  day,
  children,
}: {
  day: Pick<DayGroup<unknown>, "day" | "date">;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`dia-${day.day}`}
      className="flex flex-col gap-2 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-x-6"
    >
      <h2
        id={`dia-${day.day}`}
        className="text-sm font-medium text-stone first-letter:uppercase lg:sticky lg:top-20 lg:self-start lg:pt-4 lg:text-[15px] lg:leading-[22px]"
      >
        {formatDateLong(day.date)}
      </h2>
      <ul className="stagger grid gap-3 md:grid-cols-2 2xl:grid-cols-3 [&>li]:grid">{children}</ul>
    </section>
  );
}
