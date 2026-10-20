import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft, MapPin } from "lucide-react";
import { z } from "zod";
import { AttachmentChips } from "@/components/AttachmentChips";
import { HighlightLines } from "@/components/HighlightLines";
import { Loading } from "@/components/Loading";
import { CelebrationBadge } from "@/components/StatusBadge";
import { songsLine } from "@/lib/domain/songs";
import { formatDateLong, formatTime, formatTimeRange } from "@/lib/domain/time";
import { loadPublicEvent } from "@/lib/queries/agenda";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.agenda.title} · ${t.app.name}` };

const { agenda } = t;

// A public event for visitors (Step 5.7): its header, the Mensagem /
// Louvor lines, and its public program items (time, title, songs with
// keys) once published; "Programação em preparação" while it is a draft;
// 404 for anything that isn't public. No team names, photos or contacts.
export default function PublicEventPage({ params }: PageProps<"/agenda/[id]">) {
  return (
    <>
      <Link
        href="/agenda"
        className="-my-3 inline-flex min-h-11 items-center gap-1 self-start text-sm text-stone hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {agenda.back}
      </Link>
      <Suspense fallback={<Loading />}>
        <PublicEvent params={params} />
      </Suspense>
    </>
  );
}

async function PublicEvent({ params }: Pick<PageProps<"/agenda/[id]">, "params">) {
  // Request time, as on /agenda: the dates are TZDates, built on `new Date()`.
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const found = await loadPublicEvent(id);
  if (!found) notFound();
  const { event, items, files } = found;
  const cancelled = event.status === "cancelled";

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8">
      <header className="flex flex-col gap-2 rounded-[12px] border border-hairline bg-paper p-4 lg:sticky lg:top-20">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-stone">
          {event.isWorship && !cancelled && <CelebrationBadge startsAt={event.startsAt} />}
          <span className="first-letter:uppercase">{formatDateLong(event.startsAt)}</span>
          <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span>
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
          <p className="flex items-center gap-1 text-[15px] text-stone">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {event.locationName}
          </p>
        )}
        {cancelled ? (
          <p className="text-[15px] font-medium text-wine">{agenda.cancelled(event.cancelReason)}</p>
        ) : (
          <HighlightLines highlights={event.highlights} className="text-[15px] leading-[22px]" />
        )}
        <AttachmentChips items={files} className="mt-1" />
      </header>

      {!cancelled && (
        <section aria-labelledby="programacao" className="flex flex-col gap-3">
          <h2 id="programacao" className="font-display text-lg leading-6 font-medium">
            {agenda.program}
          </h2>
          {!event.published ? (
            <div className="flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4">
              <p className="text-[15px] leading-[22px] font-medium">{agenda.inPreparation}</p>
              <p className="text-[15px] leading-[22px] text-stone">{agenda.inPreparationHint}</p>
            </div>
          ) : items.length === 0 ? (
            <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] text-stone">
              {agenda.noProgram}
            </p>
          ) : (
            <ol className="stagger overflow-hidden rounded-[12px] border border-hairline bg-paper">
              {items.map((item) => {
                const songs = songsLine(item.songs.map((song, position) => ({ ...song, position })));
                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 border-hairline px-4 py-3 not-first:border-t"
                  >
                    <span className="tabular text-sm leading-5 font-medium">{formatTime(item.startsAt)}</span>
                    <span className="flex flex-col">
                      <span className="text-[15px] leading-5 font-medium">{item.title}</span>
                      {songs && <span className="text-sm leading-5 text-stone">{songs}</span>}
                      <AttachmentChips items={item.files} className="mt-1.5" />
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}
