import { Suspense } from "react";
import type { Metadata } from "next";
import { EventCard, eventHref } from "@/components/EventCard";
import { Greeting, MyMinistries } from "@/components/Welcome";
import { Loading } from "@/components/Loading";
import { requirePerson } from "@/lib/auth";
import { eventsAwaitingAnswer, groupTeamByMinistry } from "@/lib/domain/assignments";
import { nextEvent } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import { loadUpcomingEvents } from "@/lib/queries/events";
import { loadMyMinistries } from "@/lib/queries/my-ministries";
import { loadMySchedule } from "@/lib/queries/my-schedule";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.home.title} · ${t.app.name}` };

// Início: who I am and what waits for me, the next event, then Avisos. The
// greeting is the h1 and needs the session, so everything streams in
// behind this page's Suspense. Phones: one column (greeting, my ministries,
// next event, Avisos). Desktop: the next event on the left, my ministries
// and Avisos on the right.
export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<Loading />}>
        <WelcomeAndNextEvent />
      </Suspense>
    </div>
  );
}

/** Avisos has no data until Slice 4. */
function Announcements({ className }: { className?: string }) {
  return (
    <section aria-labelledby="avisos" className={cn("flex flex-col gap-2", className)}>
      <h2 id="avisos" className="font-display text-lg leading-6 font-medium">
        {t.home.announcements}
      </h2>
      <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
        {t.home.announcementsEmpty}
      </p>
    </section>
  );
}

async function WelcomeAndNextEvent() {
  const person = await requirePerson();
  const now = new Date();
  const [{ events, mine }, schedule, ministries] = await Promise.all([
    loadUpcomingEvents(person, now),
    loadMySchedule(person, now),
    loadMyMinistries(person),
  ]);
  const next = nextEvent(events, now);
  const awaiting = eventsAwaitingAnswer(
    schedule.upcoming.flatMap((day) => day.events),
    now,
  );

  // A fragment: each part is an item of the page's flex column. The side
  // column is `contents` on phones, so its parts take their place by
  // `order` around the next event.
  return (
    <>
      <Greeting person={person} />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
        <section
          aria-labelledby="proximo-evento"
          className="order-2 flex flex-col gap-2 lg:order-none lg:col-span-7"
        >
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
                meId={person.id}
                mine={groupTeamByMinistry(mine.filter((a) => a.eventId === next.id))}
              />
            </>
          ) : (
            <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
              {t.calendar.empty}
            </p>
          )}
        </section>
        <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-6">
          <MyMinistries
            ministries={ministries}
            awaiting={awaiting}
            className="order-1 lg:order-none"
          />
          <Announcements className="order-3 lg:order-none" />
        </div>
      </div>
    </>
  );
}
