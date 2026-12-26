"use client";

import { AttachmentChips } from "@/components/AttachmentChips";
import { flowOf, Rail, useClock } from "@/components/LiveProgram";
import { minutesUntil } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import type { PublicItem } from "@/lib/queries/agenda";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/**
 * The public program on its line of dots: hours, items, songs. Never people.
 * On the day itself it follows the clock, like the members' page.
 */
export function PublicProgram({
  items,
  now: serverNow,
  detailed = false,
  max,
  className,
}: {
  items: readonly PublicItem[];
  now: Date;
  /** The celebration's own page: keys and files too. */
  detailed?: boolean;
  /** At most this many; while it happens, from the item before the running one. */
  max?: number;
  className?: string;
}) {
  const now = useClock(serverNow, true);
  const first = items[0];
  if (!first) return null;
  const rows = flowOf(
    items.map((item, position) => ({ ...item, position, effectiveEndsAt: item.endsAt })),
    now,
    first.startsAt,
  );
  const size = max ?? rows.length;
  const running = rows.findIndex((item) => item.moment === "now");
  const from = Math.min(Math.max(0, running - 1), Math.max(0, rows.length - size));
  const shown = rows.slice(from, from + size);
  return (
    <ol className={cn("program-draw", className)}>
      {shown.map((item, i) => {
        const current = item.moment === "now";
        return (
          <li
            key={item.id}
            aria-current={current ? "time" : undefined}
            style={{ "--i": i } as React.CSSProperties}
            className={cn(
              "grid grid-cols-[64px_18px_minmax(0,1fr)] gap-x-3.5 transition-colors duration-500",
              item.moment === "past" && "text-soft",
            )}
          >
            <time className="tabular font-extrabold">{formatTime(item.startsAt)}</time>
            <Rail moment={item.moment} passed={item.passed} last={i === shown.length - 1} />
            <div className={cn(i < shown.length - 1 && "pb-5")}>
              <b className="mr-2.5">{item.title}</b>
              {current && (
                <span className="inline-block animate-pop rounded-full bg-gold-tint px-3 text-sm font-bold text-gold-text">
                  {t.program.now}, {t.program.left(minutesUntil(item.endsAt, now))}
                </span>
              )}
              {item.songs.length > 0 && (
                <span className="block text-sm text-soft">
                  {item.songs
                    .map((song) =>
                      detailed && song.key ? t.publicPages.songKey(song.title, song.key) : song.title,
                    )
                    .join(", ")}
                </span>
              )}
              {detailed && <AttachmentChips items={item.files} className="mt-2" />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
