"use client";

import { Fragment, useEffect, useState } from "react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { PeopleNames } from "@/components/PersonName";
import type { AttachmentView } from "@/lib/domain/attachments";
import { VisibilityTag } from "@/components/VisibilityTag";
import { programMoments } from "@/lib/domain/program";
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

const REFRESH_MS = 30_000;

/**
 * The time to mark "Agora" with. It starts at the server's time, so the first
 * render in the browser matches the server's HTML; when `live`, it then
 * follows the device clock every 30 s and when the screen wakes up.
 */
export function useClock(serverNow: Date, live: boolean): Date {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live]);
  return now;
}

/**
 * The program minute by minute. With `highlight`, on the event's day the
 * running item is "Agora" (brass), the next is "A seguir" and ended items are
 * stone. `live: false` freezes the clock at `now` (dev `?agora=HH:MM`).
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
    ? programMoments(items, now, eventStartsAt)
    : items.map((item) => ({ ...item, moment: null }));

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
              "relative grid grid-cols-[62px_18px_minmax(0,1fr)] gap-x-4 rounded-lg px-1 py-3 break-inside-avoid print:py-1",
              current && "-mx-3 bg-papyrus px-4 print:mx-0 print:bg-transparent print:px-1",
              past && "text-soft print:text-ink",
            )}
          >
            <span className={cn("tabular font-bold", past && "font-medium print:font-bold")}>
              {formatTime(item.startsAt)}
            </span>
            {/* The rail: one dot per item, gold and bigger on "Agora". */}
            <span aria-hidden className="relative flex justify-center">
              {i < rows.length - 1 && (
                <span className="absolute top-4 -bottom-7 w-0.5 bg-line print:hidden" />
              )}
              <span
                className={cn(
                  "relative mt-[9px] size-3 rounded-full bg-primary",
                  past && "bg-line",
                  current && "mt-[6px] size-[18px] bg-gold",
                )}
              />
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3">
                <span className={cn(current ? "font-extrabold" : "font-bold", past && "font-medium print:font-bold")}>
                  {item.title}
                </span>
                {current && <span className="sr-only">({t.program.now})</span>}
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
