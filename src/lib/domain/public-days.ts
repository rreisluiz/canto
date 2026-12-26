import type { AgendaSlot } from "./agenda";
import { joinNames } from "./people";
import { addLocalDays, localDayKey, toLocal } from "./time";
import type { LocalDate } from "./types";
import type { EventHighlights } from "./highlights";
import { t } from "@/i18n/pt-BR";

// What the public pages say about a celebration, and the Agenda by day.

type Celebration = {
  startsAt: Date;
  endsAt: Date;
  isWorship: boolean;
  status: "scheduled" | "cancelled";
};

/** The celebrations still to end, in order: the first is the page's big day. */
export function nextCelebrations<E extends Celebration>(events: readonly E[], now: Date): E[] {
  return events
    .filter((e) => e.isWorship && e.status === "scheduled" && e.endsAt > now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** The name in big letters: the theme, or the event's title when it says something, or "Tema a definir". */
export function publicTitle(event: {
  title: string;
  isWorship: boolean;
  highlights: EventHighlights;
}): string {
  const theme = event.highlights.message?.theme;
  if (theme) return theme;
  if (event.isWorship && /^celebração$/i.test(event.title.trim())) return t.publicPages.openTheme;
  return event.title;
}

/** "Mensagem com Beatriz", or null while nobody is set. */
export function messageLine(highlights: EventHighlights): string | null {
  const names = highlights.message?.preachers.map((p) => p.personName) ?? [];
  return names.length > 0 ? t.publicPages.messageWith(joinNames(names)) : null;
}

/** "Louvor com Ministério EON, Acústico" */
export function worshipLine(highlights: EventHighlights): string | null {
  const worship = highlights.worship;
  if (!worship) return null;
  return worship.group
    ? t.publicPages.worshipWith([worship.group, worship.format].filter(Boolean).join(", "))
    : t.publicPages.worshipFormat(worship.format ?? "");
}

export type PublicDayEntry<E> =
  | { kind: "event"; startsAt: Date; endsAt: Date; event: E }
  | ({ kind: "reserved" } & AgendaSlot);

/** A row of the public Agenda: one day, or "6 a 8" for an event of several days. */
export type PublicDay<E> = { first: LocalDate; last: LocalDate; entries: PublicDayEntry<E>[] };

/** The last day an event really uses: one that ends at 00:00 ended the day before. */
export function lastDayOf(event: { startsAt: Date; endsAt: Date }): LocalDate {
  const first = localDayKey(event.startsAt);
  const last = localDayKey(event.endsAt);
  const local = toLocal(event.endsAt);
  const atMidnight = local.getHours() === 0 && local.getMinutes() === 0;
  return atMidnight && last > first ? addLocalDays(last, -1) : last;
}

/** Events and "Reservado" by day, in order. An event of several days has a row of its own. */
export function publicDays<E extends { startsAt: Date; endsAt: Date; locationId: string | null }>(
  events: readonly E[],
  slots: readonly AgendaSlot[],
  locationId: string | null = null,
): PublicDay<E>[] {
  const here = (entry: { locationId: string | null }) =>
    locationId === null || entry.locationId === locationId;
  const entries: PublicDayEntry<E>[] = [
    ...events.filter(here).map((event) => ({
      kind: "event" as const,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      event,
    })),
    ...slots.filter(here).map((slot) => ({ kind: "reserved" as const, ...slot })),
  ].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const days: PublicDay<E>[] = [];
  for (const entry of entries) {
    const first = localDayKey(entry.startsAt);
    const last = lastDayOf(entry);
    const day = days.find((d) => d.first === first && d.last === last);
    if (day) day.entries.push(entry);
    else days.push({ first, last, entries: [entry] });
  }
  return days;
}
