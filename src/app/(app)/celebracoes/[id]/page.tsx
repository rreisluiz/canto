import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MapPin } from "lucide-react";
import { z } from "zod";
import { AnswerButtons } from "@/components/AnswerButtons";
import { MyAssignmentCard } from "@/components/MyAssignmentCard";
import { PrintButton } from "@/components/PrintButton";
import { ProgramTimeline } from "@/components/ProgramTimeline";
import { SongRow } from "@/components/SongRow";
import { StatusBadge } from "@/components/StatusBadge";
import { TeamList } from "@/components/TeamList";
import { requirePerson } from "@/lib/auth";
import { answerOptions, canAnswer } from "@/lib/domain/assignments";
import { atLocalTime, formatDayMonth, formatTimeRange } from "@/lib/domain/time";
import { loadCelebration } from "@/lib/queries/celebration";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.celebrations.detailTitle} · ${t.app.name}` };

// The back link shows at once; the session, the URL and the queries stream in
// behind this page's own Suspense.
export default function CelebrationPage({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  return (
    <div className="flex flex-col gap-6 print:gap-4">
      <Link
        href="/celebracoes"
        className="no-print -my-3 inline-flex min-h-11 items-center gap-1 self-start text-sm text-stone hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {t.celebrations.title}
      </Link>
      <Suspense fallback={<p className="text-sm text-stone">{t.common.loading}</p>}>
        <Celebration params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const emptyCard =
  "rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone";
const sectionTitle = "font-display text-lg leading-6 font-medium break-after-avoid";

async function Celebration({ params, searchParams }: PageProps<"/celebracoes/[id]">) {
  const person = await requirePerson();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const celebration = await loadCelebration(id, person);
  if (!celebration) notFound();
  const { event, items, team, setlist, mine } = celebration;
  const cancelled = event.status === "cancelled";

  // Dev only: ?agora=10:05 pretends it is 10:05 on the celebration's day.
  const { agora } = await searchParams;
  const pretendNow =
    process.env.NODE_ENV !== "production" && typeof agora === "string"
      ? atLocalTime(event.startsAt, agora)
      : null;
  const now = pretendNow ?? new Date();

  // A fragment: its parts are items of the page's flex column.
  return (
    <>
      <header className="flex flex-col gap-1.5">
        <p className="flex items-center gap-2">
          <StatusBadge variant="sabado">{t.event.saturday}</StatusBadge>
          <span className="tabular text-[13px] leading-[18px] text-stone">
            {formatDayMonth(event.startsAt)} · {formatTimeRange(event.startsAt, event.endsAt)}
          </span>
        </p>
        <h1
          className={cn(
            "font-display text-[32px] leading-[38px] font-medium",
            cancelled && "text-stone line-through",
          )}
        >
          {event.title}
        </h1>
        {event.locationName && (
          <p className="flex items-center gap-1 text-sm text-stone">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {event.locationName}
          </p>
        )}
        {cancelled && (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone">
            <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>
            {event.cancelReason}
          </p>
        )}
        <div className="mt-2 flex">
          <PrintButton />
        </div>
      </header>

      {mine.length > 0 && (
        <MyAssignmentCard mine={mine}>
          {/* The real time, not ?agora: answering closes when the event ends. */}
          {canAnswer(event, new Date()) && (
            <AnswerButtons eventId={event.id} {...answerOptions(mine.map((a) => a.status))} />
          )}
        </MyAssignmentCard>
      )}

      <section aria-labelledby="cronograma" className="flex flex-col gap-3">
        <h2 id="cronograma" className={sectionTitle}>
          {t.program.title}
        </h2>
        {items.length > 0 ? (
          <ProgramTimeline
            // A new ?agora=… starts a new clock instead of keeping the old one.
            key={pretendNow?.toISOString() ?? "live"}
            items={items}
            eventStartsAt={event.startsAt}
            now={now}
            live={!pretendNow}
            highlight={!cancelled}
            meId={person.id}
          />
        ) : (
          <p className={emptyCard}>{t.program.empty}</p>
        )}
      </section>

      <section aria-labelledby="equipe" className="flex flex-col gap-3">
        <h2 id="equipe" className={sectionTitle}>
          {t.team.title}
        </h2>
        {team.length > 0 ? (
          <TeamList groups={team} meId={person.id} />
        ) : (
          <p className={emptyCard}>{t.team.empty}</p>
        )}
      </section>

      <section aria-labelledby="musicas" className="flex flex-col gap-3">
        <h2 id="musicas" className={sectionTitle}>
          {t.songs.title}
        </h2>
        {setlist.length > 0 ? (
          <ol className="rounded-[12px] border border-hairline bg-paper">
            {setlist.map((entry) => (
              <SongRow
                key={entry.number}
                number={entry.number}
                title={entry.title}
                meta={entry.meta}
                links={entry.links}
                songKey={entry.key}
              />
            ))}
          </ol>
        ) : (
          <p className={emptyCard}>{t.songs.empty}</p>
        )}
      </section>
    </>
  );
}
