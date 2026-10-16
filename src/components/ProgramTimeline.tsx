"use client";

import { useEffect, useState } from "react";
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
  /** Songs + keys, explicit end, people: "Tu és (G) + Águas Purificadoras (A) · Victor". */
  detail: string;
};

const REFRESH_MS = 30_000;

/**
 * The time to mark "Agora" with. It starts at the server's time, so the first
 * render in the browser matches the server's HTML; when `live`, it then
 * follows the device clock every 30 s and when the screen wakes up.
 */
function useClock(serverNow: Date, live: boolean): Date {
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
}: {
  items: TimelineItem[];
  eventStartsAt: Date;
  now: Date;
  live: boolean;
  highlight: boolean;
}) {
  const now = useClock(serverNow, live && highlight);
  const rows = highlight
    ? programMoments(items, now, eventStartsAt)
    : items.map((item) => ({ ...item, moment: null }));

  return (
    <ol className="rounded-[12px] border border-hairline bg-paper">
      {rows.map((item) => {
        const current = item.moment === "now";
        const past = item.moment === "past";
        return (
          <li
            key={item.id}
            aria-current={current ? "time" : undefined}
            className={cn(
              "grid grid-cols-[52px_1fr] gap-3 border-t border-hairline px-4 py-3 break-inside-avoid first:border-t-0 print:py-1.5",
              current &&
                "bg-brass-tint shadow-[inset_3px_0_0_var(--brass)] first:rounded-t-[11px] last:rounded-b-[11px] print:shadow-none",
            )}
          >
            <span
              className={cn(
                "tabular text-[15px] leading-5 font-medium",
                current && "text-brass-text print:text-ink",
                past && "text-stone print:text-ink",
              )}
            >
              {formatTime(item.startsAt)}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span
                  className={cn("text-sm leading-5 font-medium", past && "text-stone print:text-ink")}
                >
                  {item.title}
                </span>
                {current && (
                  <span className="no-print text-xs leading-4 font-medium text-brass-text">
                    {t.program.now}
                  </span>
                )}
                {item.moment === "next" && (
                  <span className="no-print text-xs leading-4 font-medium text-stone">
                    {t.program.next}
                  </span>
                )}
                {item.visibility !== "public" && <VisibilityTag level={item.visibility} />}
              </p>
              {item.detail && (
                <p className="text-[13px] leading-[18px] text-stone">{item.detail}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
