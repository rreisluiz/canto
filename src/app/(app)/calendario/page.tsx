import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventDayList } from "@/components/EventDayList";
import { requirePerson } from "@/lib/auth";
import { filterMine, groupByDay } from "@/lib/domain/calendar";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";
import { CalendarFilter, CalendarFilterFallback } from "./CalendarFilter";

export const metadata: Metadata = { title: `${t.calendar.title} · ${t.app.name}` };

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
  const { events, mine } = await loadUpcomingEvents(person, new Date());

  const shown = onlyMine ? filterMine(events, mine) : { events, hiddenDeclined: 0 };
  const days = groupByDay(shown.events);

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

      <EventDayList days={days} mine={mine} />
    </>
  );
}
