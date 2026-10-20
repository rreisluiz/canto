import { Suspense } from "react";
import type { Metadata } from "next";
import { DaySection } from "@/components/EventDayList";
import { GeneralReminders } from "@/components/GeneralReminders";
import { MyScheduleCard } from "@/components/MyScheduleCard";
import { UnavailabilityPanel } from "@/components/UnavailabilityPanel";
import { Loading } from "@/components/Loading";
import { requirePerson } from "@/lib/auth";
import { localDayKey } from "@/lib/domain/time";
import { upcomingUnavailability } from "@/lib/domain/unavailability";
import { loadMySchedule } from "@/lib/queries/my-schedule";
import { loadGeneralReminders } from "@/lib/queries/settings";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { PeriodTabs, PeriodTabsFallback } from "./PeriodTabs";

export const metadata: Metadata = { title: `${t.mySchedules.title} · ${t.app.name}` };

// The title and tabs show at once; the session, ?anteriores=1 and the
// queries stream in behind this page's own Suspense (as in /calendario).
// The Lembretes gerais (Step 7.6) and "Indisponibilidade" close the page
// on phones, in both tabs; on wide screens they stay in a column on the right.
export default function MySchedulesPage({ searchParams }: PageProps<"/minhas-escalas">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.mySchedules.title}</h1>
      <div className="sm:max-w-sm">
        <Suspense fallback={<PeriodTabsFallback />}>
          <PeriodTabs />
        </Suspense>
      </div>
      <div className="flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-8">
        <div className="flex flex-col gap-4">
          <Suspense fallback={<Loading />}>
            <MySchedule searchParams={searchParams} />
          </Suspense>
        </div>
        <aside className="flex flex-col gap-4 xl:sticky xl:top-20">
          <Suspense fallback={null}>
            <Reminders />
          </Suspense>
          <Suspense fallback={null}>
            <MyUnavailability />
          </Suspense>
        </aside>
      </div>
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

async function Reminders() {
  await requirePerson();
  return <GeneralReminders reminders={await loadGeneralReminders()} />;
}

async function MyUnavailability() {
  const person = await requirePerson();
  const supabase = await createClient();
  // RLS: only my own rows (and the admin's view of everyone).
  const { data, error } = await supabase
    .from("unavailability")
    .select("id, starts_on, ends_on, note")
    .eq("person_id", person.id);
  if (error) throw new Error(`Unavailability: ${error.message}`);
  const today = localDayKey(new Date());
  const rows = upcomingUnavailability(
    data.map((row) => ({
      id: row.id,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      note: row.note,
    })),
    today,
  );
  return <UnavailabilityPanel rows={rows} today={today} />;
}
