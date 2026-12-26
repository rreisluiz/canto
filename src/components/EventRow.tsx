import Link from "next/link";
import { Lock } from "lucide-react";
import { MyPart, RowDay } from "@/components/kit";
import type { EventCardData } from "@/components/EventCard";
import { formatTime } from "@/lib/domain/time";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** "Mensagem com Alexandre" for a row, or null. */
export function preacherLine(event: Pick<EventCardData, "highlights">): string | null {
  const names = event.highlights?.message?.preachers.map((p) => p.personName) ?? [];
  return names.length > 0 ? t.event.messageWith(names.join(", ")) : null;
}

/** The name of a celebration is its theme; until there is one, "Celebração". */
export const themeOf = (event: Pick<EventCardData, "highlights">) =>
  event.highlights?.message?.theme ?? null;

/**
 * One event in a list: the day, what it is, when and where, and my part on
 * gold. The whole row is the link when there is a page to open.
 */
export function EventRow({
  event,
  href,
  mine = [],
  under = "weekday",
  aside,
}: {
  event: EventCardData;
  href?: string;
  /** My positions in it: "Vocal", "Filmagem". */
  mine?: string[];
  under?: "month" | "weekday" | "both";
  aside?: React.ReactNode;
}) {
  const cancelled = event.status === "cancelled";
  const title = event.title;
  return (
    <div
      className={cn(
        "relative flex flex-wrap items-center gap-x-3 gap-y-2 py-4",
        href && "rounded-md hover:bg-sunken/70",
      )}
    >
      <RowDay date={event.startsAt} under={under} muted={cancelled} />
      <div className="min-w-0 flex-1 basis-48">
        <h3 className={cn("font-bold", cancelled && "text-soft line-through")}>
          {href ? (
            <Link href={href} className="after:absolute after:inset-0">
              {title}
            </Link>
          ) : (
            title
          )}
          {(event.visibility === "team" || event.visibility === "ministry") && (
            <Lock aria-label={t.event.private} className="ml-2 inline size-4 text-soft" />
          )}
        </h3>
        <p className="text-sm text-soft">
          {cancelled
            ? [t.event.cancelled, event.cancelReason].filter(Boolean).join(": ")
            : [formatTime(event.startsAt), event.locationName && t.event.inPlace(event.locationName)]
                .filter(Boolean)
                .join(", ")}
        </p>
      </div>
      {mine.length > 0 && <MyPart>{t.event.youAre(mine.join(", "))}</MyPart>}
      {aside}
    </div>
  );
}
