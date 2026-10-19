import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { AssignmentStatusBadge, CelebrationBadge, StatusBadge } from "@/components/StatusBadge";
import { VisibilityTag } from "@/components/VisibilityTag";
import { HighlightLines } from "@/components/HighlightLines";
import type { TeamGroup } from "@/lib/domain/assignments";
import type { EventHighlights } from "@/lib/domain/highlights";
import { formatTimeRange } from "@/lib/domain/time";
import type { EventStatus, TeamAssignment, VisibilityLevel } from "@/lib/domain/types";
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
  /** Who sees it: private events (Liderança, Ministério) show a lock chip. */
  visibility?: VisibilityLevel;
  /** The ministry of a Ministério event, by its short name ("Louvor"). */
  ministryName?: string | null;
  /** "Mensagem com …" and "Louvor com …" (Step 2.8); none when not set. */
  highlights?: EventHighlights;
};

/**
 * Links on the card: Programação (leaders and admin), Editar · Cancelar (the
 * event's organizer and admin).
 */
export type EventCardActions = {
  programHref: string | null;
  /** "Editar programação" instead of "Programação" (who edits it). */
  programLabel?: string;
  editHref: string | null;
  cancelHref: string | null;
  /** "Reativar" on a cancelled event (who could cancel it). */
  reactivateHref?: string | null;
  /** "Excluir" where `canDeleteEvent` lets me. */
  deleteHref?: string | null;
};

/** Where an event's card links: a celebration opens its page; other events have none yet. */
export function eventHref(event: Pick<EventCardData, "id" | "isWorship">): string | undefined {
  return event.isWorship ? `/celebracoes/${event.id}` : undefined;
}

/** "Vocal, Violão": each position once, in position order. */
const positionNames = (assignments: readonly TeamAssignment[]) =>
  [...new Set(assignments.map((a) => a.position.name))].join(", ");

/**
 * One event in a list: Sábado badge + time, a lock chip when it is private,
 * title, location, "Cancelado" with its reason, and my part in it (`mine`: my
 * own assignments grouped by ministry; `guest`: "Você: Convidado(a)"). With
 * `href`, the whole card is a link. `actions` (Programação, Editar ·
 * Cancelar) sit above that link. `badges` (e.g. "Rascunho") go under the
 * location. `children` go at the bottom; only without `href`, since the link
 * covers the card and its buttons. "Mensagem com …" and "Louvor com …" go
 * under the location; `meId` highlights my name among the preachers.
 * `dateLabel` ("sábado, 31 de outubro") goes before the time, for lists not
 * grouped by day; `size="large"` makes the title bigger (the next
 * celebration on top of Celebrações).
 */
export function EventCard({
  event,
  href,
  meId,
  mine = [],
  guest = false,
  actions,
  badges,
  dateLabel,
  size = "default",
  children,
}: {
  event: EventCardData;
  href?: string;
  meId?: string;
  mine?: TeamGroup<TeamAssignment>[];
  guest?: boolean;
  actions?: EventCardActions;
  badges?: React.ReactNode;
  dateLabel?: string;
  size?: "default" | "large";
  children?: React.ReactNode;
}) {
  const cancelled = event.status === "cancelled";
  const isPrivate = event.visibility === "team" || event.visibility === "ministry";

  return (
    <article
      className={cn(
        "relative flex flex-col gap-1 rounded-[12px] border border-hairline bg-paper p-4",
        href &&
          "pr-11 transition-[background-color,border-color,translate] duration-200 ease-soft hover:-translate-y-0.5 hover:border-stone/40 hover:bg-paper-sunk has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brass",
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {event.isWorship && <CelebrationBadge startsAt={event.startsAt} />}
        <span className="text-[13px] leading-[18px] text-stone">
          {dateLabel && <span className="first-letter:uppercase">{dateLabel} · </span>}
          <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span>
        </span>
        {isPrivate && event.visibility && (
          <VisibilityTag level={event.visibility} on="event" ministryName={event.ministryName} />
        )}
      </p>

      <h3
        className={cn(
          "font-display font-medium",
          size === "large" ? "text-[22px] leading-7" : "text-lg leading-6",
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

      {event.highlights && (
        <HighlightLines highlights={event.highlights} meId={meId} className="mt-0.5" />
      )}

      {cancelled && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone">
          <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>
          {event.cancelReason}
        </p>
      )}

      {badges && <p className="mt-1 flex flex-wrap gap-1.5">{badges}</p>}

      {(mine.length > 0 || guest) && (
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
          {guest && (
            <li className="text-sm">
              {t.event.you}: <strong className="font-semibold">{t.event.guest}</strong>
            </li>
          )}
        </ul>
      )}

      {actions && (
        // relative z-10: above the card's link, so each action keeps its own target.
        <p className="relative z-10 mt-1 flex flex-wrap gap-x-1 self-start">
          {actions.programHref && (
            <ActionLink
              href={actions.programHref}
              label={
                actions.programLabel
                  ? `${actions.programLabel} · ${event.title}`
                  : t.calendar.programOf(event.title)
              }
            >
              {actions.programLabel ?? t.calendar.program}
            </ActionLink>
          )}
          {actions.editHref && (
            <ActionLink href={actions.editHref} label={t.calendar.editEvent(event.title)}>
              {t.calendar.edit}
            </ActionLink>
          )}
          {actions.cancelHref && (
            <ActionLink href={actions.cancelHref} label={t.calendar.cancelEvent(event.title)}>
              {t.calendar.cancel}
            </ActionLink>
          )}
          {actions.reactivateHref && (
            <ActionLink
              href={actions.reactivateHref}
              label={t.calendar.reactivateEvent(event.title)}
            >
              {t.calendar.reactivate}
            </ActionLink>
          )}
          {actions.deleteHref && (
            <ActionLink href={actions.deleteHref} label={t.calendar.deleteEvent(event.title)}>
              {t.calendar.delete}
            </ActionLink>
          )}
        </p>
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

function ActionLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-flex min-h-11 items-center rounded-[8px] px-2 first:-ml-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass"
    >
      {children}
    </Link>
  );
}
