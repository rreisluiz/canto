import { weekStartOf } from "./calendar";
import { addLocalDays, localDayKey } from "./time";
import type { LocalDate } from "./types";

// The public agenda (/agenda, no login): public events and "Reservado" for
// the places taken by the others, week by week.

/** "Reservado" for a visitor: when and where, nothing else (`public_slots`). */
export type AgendaSlot = {
  startsAt: Date;
  endsAt: Date;
  locationId: string | null;
  locationName: string | null;
};

/** A line of the agenda: a public event, or a place taken by one that isn't. */
export type AgendaEntry<E> =
  | { kind: "event"; startsAt: Date; endsAt: Date; event: E }
  | ({ kind: "reserved" } & AgendaSlot);

export type AgendaDay<E> = { day: LocalDate; entries: AgendaEntry<E>[] };

/** A week (Sunday to Saturday); `days` empty = "Nada marcado". */
export type AgendaWeek<E> = { start: LocalDate; end: LocalDate; days: AgendaDay<E>[] };

/**
 * The agenda from `from` to `to`, by week: every week that starts before
 * `to` (from the week of `from`), each with only the days that have
 * something, in time order: public events (cancelled ones too: the page
 * strikes them through) and "Reservado" slots. With `locationId`, only that
 * place (events without a place leave). Nothing outside [from, to).
 */
export function publicAgenda<E extends { startsAt: Date; endsAt: Date; locationId: string | null }>(
  events: readonly E[],
  slots: readonly AgendaSlot[],
  from: Date,
  to: Date,
  locationId: string | null = null,
): AgendaWeek<E>[] {
  const inRange = (entry: { startsAt: Date }) => entry.startsAt >= from && entry.startsAt < to;
  const here = (entry: { locationId: string | null }) =>
    locationId === null || entry.locationId === locationId;

  const entries: AgendaEntry<E>[] = [
    ...events
      .filter((event) => inRange(event) && here(event))
      .map((event) => ({
        kind: "event" as const,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        event,
      })),
    ...slots.filter((slot) => inRange(slot) && here(slot)).map((slot) => ({ kind: "reserved" as const, ...slot })),
  ].sort(
    (a, b) =>
      a.startsAt.getTime() - b.startsAt.getTime() ||
      a.endsAt.getTime() - b.endsAt.getTime() ||
      (a.kind === b.kind ? 0 : a.kind === "event" ? -1 : 1),
  );

  const byDay = Map.groupBy(entries, (entry) => localDayKey(entry.startsAt));
  const weeks: AgendaWeek<E>[] = [];
  const lastDay = localDayKey(new Date(to.getTime() - 1));
  for (let start = weekStartOf(localDayKey(from)); start <= lastDay; start = addLocalDays(start, 7)) {
    const end = addLocalDays(start, 6);
    const days: AgendaDay<E>[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addLocalDays(start, i);
      const dayEntries = byDay.get(day);
      if (dayEntries) days.push({ day, entries: dayEntries });
    }
    weeks.push({ start, end, days });
  }
  return weeks;
}
