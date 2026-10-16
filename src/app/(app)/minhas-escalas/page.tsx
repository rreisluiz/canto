import { Suspense } from "react";
import type { Metadata } from "next";
import { DaySection } from "@/components/EventDayList";
import { MyScheduleCard } from "@/components/MyScheduleCard";
import { requirePerson } from "@/lib/auth";
import { loadMySchedule } from "@/lib/queries/my-schedule";
import { t } from "@/i18n/pt-BR";
import { PeriodTabs, PeriodTabsFallback } from "./PeriodTabs";

export const metadata: Metadata = { title: `${t.mySchedules.title} · ${t.app.name}` };

// The title and tabs show at once; the session, ?anteriores=1 and the query
// stream in behind this page's own Suspense (as in /calendario).
export default function MySchedulesPage({ searchParams }: PageProps<"/minhas-escalas">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">
        {t.mySchedules.title}
      </h1>
      <Suspense fallback={<PeriodTabsFallback />}>
        <PeriodTabs />
      </Suspense>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <MySchedule searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MySchedule({ searchParams }: Pick<PageProps<"/minhas-escalas">, "searchParams">) {
  const person = await requirePerson();
  const showPast = (await searchParams).anteriores === "1";
  const now = new Date();
  const { upcoming, past } = await loadMySchedule(person, now);
  const days = showPast ? past : upcoming;

  if (days.length === 0) {
    return (
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {showPast ? t.mySchedules.emptyPast : t.mySchedules.empty}
      </p>
    );
  }

  // A fragment: each day is an item of the page's flex column.
  return (
    <>
      {days.map((day) => (
        <DaySection key={day.day} day={day}>
          {day.events.map((event) => (
            <li key={event.id}>
              <MyScheduleCard event={event} now={now} />
            </li>
          ))}
        </DaySection>
      ))}
    </>
  );
}
