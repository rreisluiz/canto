"use client";

import { Fragment } from "react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { flowOf, Rail, useClock } from "@/components/LiveProgram";
import { PeopleNames } from "@/components/PersonName";
import type { AttachmentView } from "@/lib/domain/attachments";
import { VisibilityTag } from "@/components/VisibilityTag";
import { minutesUntil } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import type { TimedProgramItem, VisibilityLevel } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** One row of the Cronograma, ready to show. */
export type TimelineItem = TimedProgramItem & {
  id: string;
  title: string;
  visibility: VisibilityLevel;
  /** Songs + keys: "Tu és (G) + Águas Purificadoras (A)"; "" without songs. */
  songs: string;
  /** The same songs one by one, for the "Agora" band. */
  songList?: { title: string; key: string | null }[];
  /** "até 11:35" for an explicit end; null = until the next item. */
  until: string | null;
  /** Who does it, in team order (declined left out). */
  people: { personId: string; personName: string }[];
  /** The item's own files and links (Slice 7). */
  files?: readonly AttachmentView[];
};

/** The stone line under the title: songs · until · people, my name highlighted. */
function DetailLine({ item, meId }: { item: TimelineItem; meId: string }) {
  const parts = [
    item.songs,
    item.until,
    item.people.length > 0 && <PeopleNames people={item.people} meId={meId} />,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <p className="text-sm text-soft">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && ", "}
          {part}
        </Fragment>
      ))}
    </p>
  );
}

/**
 * The program minute by minute. With `highlight`, on the event's day the
 * running item is "Agora" (brass), the next is "A seguir" and ended items are
 * stone; the line between them fills as time passes. `live: false` freezes the clock at `now` (dev `?agora=HH:MM`).
 */
export function ProgramTimeline({
  items,
  eventStartsAt,
  now: serverNow,
  live,
  highlight,
  meId,
}: {
  items: TimelineItem[];
  eventStartsAt: Date;
  now: Date;
  live: boolean;
  highlight: boolean;
  /** The logged-in person: their name is highlighted. */
  meId: string;
}) {
  const now = useClock(serverNow, live && highlight);
  const rows = highlight
    ? flowOf(items, now, eventStartsAt)
    : items.map((item) => ({ ...item, moment: null, passed: 0 }));

  return (
    <ol className="relative">
      {rows.map((item, i) => {
        const current = item.moment === "now";
        const past = item.moment === "past";
        return (
          <li
            key={item.id}
            aria-current={current ? "time" : undefined}
            className={cn(
              "relative grid grid-cols-[62px_18px_minmax(0,1fr)] gap-x-4 rounded-lg px-1 py-3 transition-[background-color,color,margin,padding] duration-500 ease-soft break-inside-avoid print:py-1",
              current && "-mx-3 bg-papyrus px-4 print:mx-0 print:bg-transparent print:px-1",
              past && "text-soft print:text-ink",
            )}
          >
            <span className={cn("tabular font-bold", past && "font-medium print:font-bold")}>
              {formatTime(item.startsAt)}
            </span>
            <Rail moment={item.moment} passed={item.passed} last={i === rows.length - 1} />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3">
                <span className={cn(current ? "font-extrabold" : "font-bold", past && "font-medium print:font-bold")}>
                  {item.title}
                </span>
                {current && (
                  <span className="inline-flex animate-pop items-center gap-2 rounded-full bg-gold-tint px-3 py-0.5 text-xs font-bold text-gold-text print:hidden">
                    {t.program.now}, {t.program.left(minutesUntil(item.effectiveEndsAt, now))}
                  </span>
                )}
                {item.visibility !== "public" && <VisibilityTag level={item.visibility} />}
              </p>
              <DetailLine item={item} meId={meId} />
              {item.files && item.files.length > 0 && (
                <AttachmentChips items={item.files} className="mt-1.5" />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
