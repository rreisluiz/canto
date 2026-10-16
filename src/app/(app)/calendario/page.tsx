import { Suspense } from "react";
import type { Metadata } from "next";
import { EventDayList } from "@/components/EventDayList";
import { requirePerson } from "@/lib/auth";
import { groupByDay } from "@/lib/domain/calendar";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.calendar.title} · ${t.app.name}` };

// The title shows at once; the session and the query stream in behind this
// page's own Suspense. My own escalas live in /minhas-escalas; the cards here
// still show my part ("Você: Louvor · Vocal").
export default function CalendarPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.calendar.title}</h1>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <CalendarEvents />
      </Suspense>
    </div>
  );
}

/** Events in the next 8 weeks, by day, with my part in each. */
async function CalendarEvents() {
  const person = await requirePerson();
  const { events, mine } = await loadUpcomingEvents(person, new Date());
  const days = groupByDay(events);

  if (days.length === 0) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.calendar.empty}
      </p>
    );
  }
  return <EventDayList days={days} mine={mine} />;
}
