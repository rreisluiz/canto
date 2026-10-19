import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { EventCard, eventHref } from "@/components/EventCard";
import { Greeting, MyMinistries } from "@/components/Welcome";
import { Loading } from "@/components/Loading";
import { requirePerson } from "@/lib/auth";
import { isUnread } from "@/lib/domain/announcements";
import { eventsAwaitingAnswer, groupTeamByMinistry } from "@/lib/domain/assignments";
import { nextEvent } from "@/lib/domain/calendar";
import { formatDateLong } from "@/lib/domain/time";
import { loadAnnouncementFeed, type AnnouncementFeed } from "@/lib/queries/announcements";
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

/**
 * The latest 3 avisos ("Para você" and pinned ones first, as on /avisos),
 * with the dot on the new ones, and "Ver todos". Seeing them here doesn't
 * mark them as seen: opening Avisos does.
 */
function Announcements({
  feed,
  meId,
  now,
  className,
}: {
  feed: AnnouncementFeed;
  meId: string;
  now: Date;
  className?: string;
}) {
  return (
    <section aria-labelledby="avisos" className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="avisos" className="font-display text-lg leading-6 font-medium">
          {t.home.announcements}
          {feed.unread > 0 && (
            <span className="ml-2 font-sans text-sm font-medium text-stone">
              · {t.announcements.newCount(feed.unread)}
            </span>
          )}
        </h2>
        {feed.items.length > 0 && (
          <Link
            href="/avisos"
            className="inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
          >
            {t.announcements.seeAll}
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      {feed.items.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.home.announcementsEmpty}
        </p>
      ) : (
        <ul className="stagger flex flex-col gap-3">
          {feed.items.slice(0, 3).map((item) => (
            <li key={item.id}>
              <AnnouncementCard
                item={item}
                unread={isUnread(item, feed.seenAt, meId)}
                meId={meId}
                now={now}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function WelcomeAndNextEvent() {
  const person = await requirePerson();
  const now = new Date();
  const [{ events, mine }, schedule, ministries, feed] = await Promise.all([
    loadUpcomingEvents(person, now),
    loadMySchedule(person, now),
    loadMyMinistries(person),
    loadAnnouncementFeed(person.id),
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
          <Announcements
            feed={feed}
            meId={person.id}
            now={now}
            className="order-3 lg:order-none"
          />
        </div>
      </div>
    </>
  );
}
