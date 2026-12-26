import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { GeneralReminders } from "@/components/GeneralReminders";
import { Empty, Mark, PageHead, Rows, SectionTitle, textLink } from "@/components/kit";
import { MinistryGuidelines } from "@/components/MinistryGuidelines";
import { MyScheduleCard } from "@/components/MyScheduleCard";
import { UnavailabilityPanel } from "@/components/UnavailabilityPanel";
import { Loading } from "@/components/Loading";
import { requirePerson } from "@/lib/auth";
import { combinedStatus, groupTeamByMinistry } from "@/lib/domain/assignments";
import { localDayKey } from "@/lib/domain/time";
import { upcomingUnavailability } from "@/lib/domain/unavailability";
import { loadMySchedule } from "@/lib/queries/my-schedule";
import { loadGeneralReminders } from "@/lib/queries/settings";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.mySchedules.title} · ${t.app.name}` };

// My escalas: how many wait for an answer, then each day with its buttons.
// "Quando não posso", my ministries' Orientações and the general reminders
// stay beside them (below, on phones).
export default function MySchedulesPage({ searchParams }: PageProps<"/minhas-escalas">) {
  return (
    <>
      <PageHead title={t.mySchedules.title} className="mb-3" />
      <Suspense fallback={<Loading />}>
        <MySchedule searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function MySchedule({ searchParams }: Pick<PageProps<"/minhas-escalas">, "searchParams">) {
  const person = await requirePerson();
  const showPast = (await searchParams).anteriores === "1";
  const now = new Date();
  const [{ upcoming, past }, reminders] = await Promise.all([
    loadMySchedule(person, now),
    loadGeneralReminders(),
  ]);
  const events = (showPast ? past : upcoming).flatMap((day) => day.events);
  const coming = upcoming.flatMap((day) => day.events).filter((e) => e.status === "scheduled");
  const statusOf = (e: (typeof coming)[number]) => combinedStatus(e.mine.map((a) => a.status));
  const waiting = coming.filter((e) => e.mine.some((a) => a.status === "pending")).length;
  const confirmed = coming.filter((e) => statusOf(e) === "confirmed").length;
  const ministries = [
    ...new Map(
      coming.flatMap((e) => groupTeamByMinistry(e.mine).map((g) => [g.ministry.id, g.ministry])),
    ).values(),
  ];

  return (
    <>
      {!showPast && (waiting > 0 || confirmed > 0) && (
        <p className="mb-6 flex flex-wrap gap-x-10 gap-y-3">
          {waiting > 0 && (
            <Count n={waiting} tone="warn">
              {t.mySchedules.waiting(waiting)}
            </Count>
          )}
          {confirmed > 0 && (
            <Count n={confirmed} tone="ok">
              {t.mySchedules.confirmed(confirmed)}
            </Count>
          )}
        </p>
      )}
      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-label={showPast ? t.mySchedules.pastTitle : t.mySchedules.title}>
          {showPast && <SectionTitle className="pb-4">{t.mySchedules.pastTitle}</SectionTitle>}
          {events.length === 0 ? (
            <Empty>{showPast ? t.mySchedules.emptyPast : t.mySchedules.empty}</Empty>
          ) : (
            <Rows>
              {events.map((event) => (
                <li key={event.id}>
                  <MyScheduleCard event={event} now={now} />
                </li>
              ))}
            </Rows>
          )}
          <Link
            href={showPast ? "/minhas-escalas" : "/minhas-escalas?anteriores=1"}
            className={cn(textLink, "mt-4")}
          >
            {showPast ? t.mySchedules.seeNext : t.mySchedules.seePast}
          </Link>
        </section>
        <aside className="flex flex-col gap-11">
          <MyUnavailability />
          {ministries.some((m) => m.guidelines?.trim()) && (
            <section aria-labelledby="orientacoes">
              <SectionTitle id="orientacoes" className="pb-3">
                {t.mySchedules.guidelines}
              </SectionTitle>
              <div className="border-y border-line [&>*+*]:border-t [&>*+*]:border-line">
                <MinistryGuidelines ministries={ministries} />
              </div>
            </section>
          )}
          <GeneralReminders reminders={reminders} />
        </aside>
      </div>
    </>
  );
}

function Count({ n, tone, children }: { n: number; tone: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", tone === "ok" ? "text-ok" : "text-warn")}>
      <span className="dz" style={{ "--s": 60, "--S": 66 } as React.CSSProperties}>
        {n}
      </span>
      <Mark tone={tone}>{children}</Mark>
    </span>
  );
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
