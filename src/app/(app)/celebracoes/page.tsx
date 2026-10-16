import { Suspense } from "react";
import type { Metadata } from "next";
import { EventDayList } from "@/components/EventDayList";
import { requirePerson } from "@/lib/auth";
import { groupByDay } from "@/lib/domain/calendar";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.celebrations.title} · ${t.app.name}` };

// The title shows at once; the session and the query stream in behind this
// page's own Suspense.
export default function CelebrationsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.celebrations.title}
      </h1>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <UpcomingCelebrations />
      </Suspense>
    </div>
  );
}

/** Celebrations in the next 8 weeks, by day, with my part in each. */
async function UpcomingCelebrations() {
  const person = await requirePerson();
  const { events, mine } = await loadUpcomingEvents(person, new Date(), { worshipOnly: true });
  const days = groupByDay(events);

  if (days.length === 0) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.celebrations.empty}
      </p>
    );
  }
  return <EventDayList days={days} mine={mine} />;
}
