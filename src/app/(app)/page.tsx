import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AnswerButtons } from "@/components/AnswerButtons";
import type { EventCardData } from "@/components/EventCard";
import { EventRow, preacherLine, themeOf } from "@/components/EventRow";
import { BigLambda } from "@/components/Logo";
import {
  atTime,
  BigDay,
  dayParts,
  Empty,
  MyPart,
  PageHead,
  Rows,
  SectionTitle,
  textLink,
} from "@/components/kit";
import { Loading } from "@/components/Loading";
import { StatusMessage } from "@/components/StatusMessage";
import { requirePerson } from "@/lib/auth";
import { isUnread } from "@/lib/domain/announcements";
import { canAnswer } from "@/lib/domain/assignments";
import { firstName, joinNames } from "@/lib/domain/people";
import { addLocalDays, formatDateLong, localDayKey } from "@/lib/domain/time";
import { loadAnnouncementFeed, type AnnouncementFeed } from "@/lib/queries/announcements";
import { loadCalendar } from "@/lib/queries/events";
import { loadMySchedule, type MyScheduleEvent } from "@/lib/queries/my-schedule";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.home.title} · ${t.app.name}` };

const DAY = 86_400_000;

// Início of Meu canto: the question that waits for me on the petróleo band,
// the next celebration, my week, the latest avisos. The greeting is the h1
// and needs the session, so everything streams in behind this Suspense.
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const person = await requirePerson();
  const now = new Date();
  const [{ lines, mine, guestOf }, schedule, feed, params] = await Promise.all([
    loadCalendar(person, { from: new Date(now.getTime() - DAY), to: new Date(now.getTime() + 28 * DAY) }),
    loadMySchedule(person, now),
    loadAnnouncementFeed(person.id),
    searchParams,
  ]);
  const waiting =
    schedule.upcoming
      .flatMap((day) => day.events)
      .find((e) => canAnswer(e, now) && e.mine.some((a) => a.status === "pending")) ?? null;
  const parts = Map.groupBy(mine, (a) => a.eventId);
  const partOf = (id: string) => [
    ...new Set((parts.get(id) ?? []).filter((a) => a.status !== "declined").map((a) => a.position.name)),
    ...(guestOf.has(id) ? [t.event.guest] : []),
  ];
  const coming = lines.filter((line) =>
    line.kind === "event" ? line.event.endsAt > now : line.endsAt > now,
  );
  const next = coming.find(
    (line) => line.kind === "event" && line.event.isWorship && line.event.status === "scheduled",
  );
  const weekEnd = now.getTime() + 7 * DAY;
  const week = coming.filter((line) => {
    if (line.kind === "event" && line === next) return false;
    return (line.kind === "event" ? line.event.startsAt : line.startsAt).getTime() < weekEnd;
  });

  return (
    <>
      <StatusMessage params={params} />
      <PageHead
        above={<span className="block first-letter:uppercase">{formatDateLong(now)}</span>}
        title={t.home.greeting(firstName(person.name))}
        className="mb-5"
      />
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-10">
          {waiting && <Question event={waiting} />}
          <section aria-labelledby="proxima" className="flex flex-col gap-3">
            <SectionTitle id="proxima">{t.home.nextCelebration}</SectionTitle>
            {next?.kind === "event" ? (
              <NextCelebration event={next.event} mine={partOf(next.event.id)} now={now} />
            ) : (
              <Empty>{t.home.noCelebration}</Empty>
            )}
          </section>
        </div>
        <div className="flex flex-col gap-10">
          <section aria-labelledby="semana">
            <SectionTitle id="semana" className="pb-3">
              {t.home.week}
            </SectionTitle>
            {week.length === 0 ? (
              <p className="border-t border-line py-4 text-soft">{t.home.weekEmpty}</p>
            ) : (
              <Rows>
                {week.slice(0, 6).map((line) =>
                  line.kind === "event" ? (
                    <li key={line.event.id}>
                      <EventRow
                        event={line.event}
                        href={line.event.isWorship ? `/celebracoes/${line.event.id}` : `/calendario/${line.event.id}`}
                        mine={partOf(line.event.id)}
                      />
                    </li>
                  ) : (
                    <li key={line.id}>
                      <EventRow
                        event={{
                          id: line.id,
                          title: t.calendar.reserved,
                          startsAt: line.startsAt,
                          endsAt: line.endsAt,
                          status: "scheduled",
                          cancelReason: null,
                          isWorship: false,
                          locationName: line.locationName,
                        }}
                      />
                    </li>
                  ),
                )}
              </Rows>
            )}
          </section>
          <LatestAnnouncements feed={feed} meId={person.id} />
        </div>
      </div>
    </>
  );
}

/** "Você pode servir?": the first escala waiting for my answer. */
function Question({ event }: { event: MyScheduleEvent }) {
  const pending = event.mine.filter((a) => a.status === "pending");
  const jobs = joinNames([...new Set(pending.map((a) => a.position.name))]);
  return (
    <section
      aria-labelledby="pergunta"
      className="relative overflow-hidden rounded-xl bg-band px-6 py-8 text-on-band sm:px-9"
    >
      <BigLambda className="pointer-events-none absolute -right-8 -bottom-10 h-[150%] text-white/7" />
      <div className="relative flex flex-wrap items-start gap-x-10 gap-y-6">
        <BigDay
          date={event.startsAt}
          s={105}
          S={128}
          className="text-white"
          captionClassName="text-band-label"
        />
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="pergunta" className="text-[2rem] leading-tight font-extrabold">
            {t.home.canYouServe}
          </h2>
          <p id="pergunta-detalhe" className="mt-1.5 mb-5">
            {t.home.serveIn(jobs, event.isWorship ? t.event.celebration : event.title)},{" "}
            {atTime(event.startsAt)}.
          </p>
          <AnswerButtons eventId={event.id} confirm decline onBand describedBy="pergunta-detalhe" />
        </div>
      </div>
    </section>
  );
}

function NextCelebration({ event, mine, now }: { event: EventCardData; mine: string[]; now: Date }) {
  const day = localDayKey(event.startsAt);
  const caption =
    day === localDayKey(now)
      ? t.home.dayToday(dayParts.weekday(event.startsAt))
      : day === addLocalDays(localDayKey(now), 1)
        ? t.home.dayTomorrow(dayParts.weekday(event.startsAt))
        : undefined;
  const theme = themeOf(event);
  return (
    <article className="relative flex flex-wrap items-start gap-x-10 gap-y-4 rounded-xl bg-papyrus px-6 py-7 sm:px-9">
      <BigDay
        date={event.startsAt}
        s={78}
        S={95}
        caption={caption}
        className="max-sm:flex max-sm:items-end max-sm:gap-3"
        captionClassName="text-ink max-sm:mb-2"
      />
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="nm" style={{ "--s": 36, "--S": 46 } as React.CSSProperties}>
          <Link href={`/celebracoes/${event.id}`} className="after:absolute after:inset-0 after:rounded-xl">
            {theme ?? event.title}
          </Link>
        </h3>
        <p className="mt-2 mb-3">
          {[preacherLine(event), atTime(event.startsAt)].filter(Boolean).join(", ")}
        </p>
        {mine.length > 0 && <MyPart>{t.event.youAre(joinNames(mine))}</MyPart>}
      </div>
    </article>
  );
}

function LatestAnnouncements({ feed, meId }: { feed: AnnouncementFeed; meId: string }) {
  return (
    <section aria-labelledby="avisos">
      <SectionTitle
        id="avisos"
        className="pb-1"
        aside={
          feed.items.length > 0 && (
            <Link href="/avisos" className={textLink}>
              {t.announcements.seeAll}
            </Link>
          )
        }
      >
        {t.home.announcements}
      </SectionTitle>
      {feed.items.length === 0 ? (
        <p className="border-t border-line py-4 text-soft">{t.home.announcementsEmpty}</p>
      ) : (
        <Rows>
          {feed.items.slice(0, 3).map((item) => (
            <li key={item.id} className="relative py-4 hover:bg-sunken/70">
              <h3 className="font-bold">
                <Link href="/avisos" className="after:absolute after:inset-0">
                  {isUnread(item, feed.seenAt, meId) && (
                    <span className="mr-2 inline-block size-2.5 rounded-full bg-gold" aria-hidden />
                  )}
                  {item.display.title}
                </Link>
              </h3>
              <div
                className="markdown-lite line-clamp-2 text-sm text-soft"
                // Safe: renderMarkdownLite escapes everything typed.
                dangerouslySetInnerHTML={{ __html: item.display.html }}
              />
            </li>
          ))}
        </Rows>
      )}
    </section>
  );
}
