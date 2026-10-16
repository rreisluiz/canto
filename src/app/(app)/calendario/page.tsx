import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventCard, type EventCardData } from "@/components/EventCard";
import { requirePerson, type Person } from "@/lib/auth";
import { groupTeamByMinistry, type TeamGroup } from "@/lib/domain/assignments";
import { calendarWindow, filterMine, groupByDay } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import type { MyAssignment, TeamAssignment } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { CalendarFilter, CalendarFilterFallback } from "./CalendarFilter";

export const metadata: Metadata = { title: `${t.calendar.title} · ${t.app.name}` };

/** One of my assignments: what "Só os meus" and the card's "Você:" line need. */
type MyTeamAssignment = TeamAssignment & MyAssignment;

// The title and filter show at once; everything that reads the request (the
// session, ?meus=1, the queries) streams in behind this page's own Suspense.
// (app)/loading.tsx doesn't cover navigations inside this page, like the
// "Todos | Só os meus" toggle.
export default function CalendarPage({ searchParams }: PageProps<"/calendario">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.calendar.title}</h1>
      <Suspense fallback={<CalendarFilterFallback />}>
        <CalendarFilter />
      </Suspense>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <CalendarEvents searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CalendarEvents({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const person = await requirePerson();
  const onlyMine = (await searchParams).meus === "1";
  const { events, mine } = await loadCalendar(person, new Date());

  const shown = onlyMine ? filterMine(events, mine) : { events, hiddenDeclined: 0 };
  const days = groupByDay(shown.events);
  // event id → my part in it, one group per ministry
  const myPart = new Map(
    [...Map.groupBy(mine, (a) => a.eventId)].map(
      ([eventId, own]): [string, TeamGroup<TeamAssignment>[]] => [
        eventId,
        groupTeamByMinistry(own),
      ],
    ),
  );

  // A fragment: its parts are items of the page's flex column.
  return (
    <>
      {shown.hiddenDeclined > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-stone">
          {t.calendar.hiddenDeclined(shown.hiddenDeclined)}
          <Link
            href="/calendario"
            className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
          >
            {t.calendar.showAll}
          </Link>
        </p>
      )}

      {days.length === 0 && (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {onlyMine ? t.calendar.emptyMine : t.calendar.empty}
        </p>
      )}

      {days.map((day) => (
        <section key={day.day} aria-labelledby={`dia-${day.day}`} className="flex flex-col gap-2">
          <h2 id={`dia-${day.day}`} className="text-sm font-medium text-stone first-letter:uppercase">
            {formatDateLong(day.date)}
          </h2>
          <ul className="flex flex-col gap-3">
            {day.events.map((event) => (
              <li key={event.id}>
                <EventCard
                  event={event}
                  href={event.isWorship ? `/celebracoes/${event.id}` : undefined}
                  mine={myPart.get(event.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/**
 * Events in the calendar window that I may see (RLS filters by visibility),
 * and my own assignments on them.
 */
async function loadCalendar(
  person: Person,
  now: Date,
): Promise<{ events: EventCardData[]; mine: MyTeamAssignment[] }> {
  const supabase = await createClient();
  const { from, to } = calendarWindow(now);

  const { data: eventRows, error: eventsError } = await supabase
    .from("events")
    .select(
      "id, title, starts_at, ends_at, status, cancel_reason, category:event_categories(is_worship), location:locations(name)",
    )
    .gte("starts_at", from.toISOString())
    .lt("starts_at", to.toISOString())
    .order("starts_at");
  if (eventsError) throw new Error(`Calendar events: ${eventsError.message}`);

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
