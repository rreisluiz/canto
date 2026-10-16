import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { AssignmentStatusBadge, StatusBadge } from "@/components/StatusBadge";
import type { TeamGroup } from "@/lib/domain/assignments";
import { formatTimeRange } from "@/lib/domain/time";
import type { EventStatus, TeamAssignment } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export type EventCardData = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: EventStatus;
  cancelReason: string | null;
  isWorship: boolean;
  locationName: string | null;
};

/** Where an event's card links: a celebration opens its page; other events have none yet. */
export function eventHref(event: Pick<EventCardData, "id" | "isWorship">): string | undefined {
  return event.isWorship ? `/celebracoes/${event.id}` : undefined;
}

/** "Vocal, Violão": each position once, in position order. */
const positionNames = (assignments: readonly TeamAssignment[]) =>
  [...new Set(assignments.map((a) => a.position.name))].join(", ");

/**
 * One event in a list: Sábado badge + time, title, location, "Cancelado" with
 * its reason, and my part in it (`mine`: my own assignments grouped by
 * ministry). With `href`, the whole card is a link. `children` go at the
 * bottom; only without `href`, since the link covers the card and its buttons.
 */
export function EventCard({
  event,
  href,
  mine = [],
  children,
}: {
  event: EventCardData;
  href?: string;
  mine?: TeamGroup<TeamAssignment>[];
  children?: React.ReactNode;
}) {
  const cancelled = event.status === "cancelled";

  return (
    <article
      className={cn(
        "relative flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4",
        href &&
          "pr-11 hover:bg-paper-sunk has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brass",
      )}
    >
      <p className="flex items-center gap-2">
        {event.isWorship && <StatusBadge variant="sabado">{t.event.saturday}</StatusBadge>}
        <span className="tabular text-[13px] leading-[18px] text-stone">
          {formatTimeRange(event.startsAt, event.endsAt)}
        </span>
      </p>

      <h3
        className={cn(
          "font-display text-lg leading-6 font-medium",
          cancelled && "text-stone line-through",
        )}
      >
        {href ? (
          // The link's ::after covers the card, so the whole card is clickable.
          <Link href={href} className="outline-none after:absolute after:inset-0">
            {event.title}
          </Link>
        ) : (
          event.title
        )}
      </h3>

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

      {mine.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2 border-t border-hairline pt-3">
          {mine.map(({ ministry, people: [me] }) => (
            <li key={ministry.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {t.event.you}: {ministry.name} ·{" "}
                <strong className="font-semibold">{positionNames(me.assignments)}</strong>
              </span>
              <AssignmentStatusBadge status={me.status} />
            </li>
          ))}
        </ul>
      )}

      {children}

      {href && (
        <ChevronRight
          aria-hidden
          className="absolute top-1/2 right-4 size-5 -translate-y-1/2 text-stone"
        />
      )}
    </article>
  );
}
