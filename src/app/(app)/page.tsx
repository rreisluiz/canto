import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, LayoutDashboard } from "lucide-react";
import { EventCard, eventHref } from "@/components/EventCard";
import { Welcome } from "@/components/Welcome";
import { getAccess, requirePerson } from "@/lib/auth";
import { eventsAwaitingAnswer, groupTeamByMinistry } from "@/lib/domain/assignments";
import { nextEvent } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { loadMyMinistries } from "@/lib/queries/my-ministries";
import { loadMySchedule } from "@/lib/queries/my-schedule";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.home.title} · ${t.app.name}` };

// Início: who I am and what waits for me, the next event, then Avisos. The
// greeting is the h1 and needs the session, so it streams in with the next
// event behind this page's Suspense. Avisos has no data until Slice 4, so it
// shows at once.
export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <WelcomeAndNextEvent />
      </Suspense>
      <section aria-labelledby="avisos" className="flex flex-col gap-2">
        <h2 id="avisos" className="font-display text-lg leading-6 font-medium">
          {t.home.announcements}
        </h2>
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.home.announcementsEmpty}
        </p>
      </section>
    </div>
  );
}

async function WelcomeAndNextEvent() {
  const person = await requirePerson();
  const now = new Date();
  const [{ events, mine }, schedule, ministries, access] = await Promise.all([
    loadUpcomingEvents(person, now),
    loadMySchedule(person, now),
    loadMyMinistries(person),
    getAccess(),
  ]);
  const next = nextEvent(events, now);
  const awaiting = eventsAwaitingAnswer(
    schedule.upcoming.flatMap((day) => day.events),
    now,
  );

  // A fragment: each part is an item of the page's flex column.
  return (
    <>
      <Welcome person={person} ministries={ministries} awaiting={awaiting} />
      {access.canManage && <GestaoCard />}
      <section aria-labelledby="proximo-evento" className="flex flex-col gap-2">
        <h2 id="proximo-evento" className="font-display text-lg leading-6 font-medium">
          {t.home.nextEvent}
        </h2>
        {next ? (
          <>
            <p className="text-sm font-medium text-stone first-letter:uppercase">
              {formatDateLong(next.startsAt)}
            </p>
            <EventCard
              event={next}
              href={eventHref(next)}
              mine={groupTeamByMinistry(mine.filter((a) => a.eventId === next.id))}
            />
          </>
        ) : (
          <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
            {t.calendar.empty}
          </p>
        )}
      </section>
    </>
  );
}

/** The way into Gestão, for leaders and admin. */
function GestaoCard() {
  return (
    <Link
      href="/gestao"
      className="flex min-h-11 items-center gap-3 rounded-[12px] border border-hairline bg-paper p-4 hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass"
    >
      <LayoutDashboard aria-hidden className="size-5 shrink-0 text-stone" />
      <span className="flex flex-col">
        <span className="font-display text-lg leading-6 font-medium">{t.gestao.title}</span>
        <span className="text-sm text-stone">{t.gestao.homeCardHint}</span>
      </span>
      <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-stone" />
    </Link>
  );
}
