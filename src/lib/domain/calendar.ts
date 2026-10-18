import { addWeeks, areIntervalsOverlapping, subMonths } from "date-fns";
import { localDayKey, startOfLocalDay, toLocal } from "./time";
import type { EventStatus } from "./types";

/**
 * The calendar's date range: from 00:00 today in São Paulo (so this morning's
 * events still show tonight) to the same time `weeks` weeks later.
 */
export function calendarWindow(now: Date, weeks = 8): { from: Date; to: Date } {
  const from = startOfLocalDay(now);
  // Add weeks in São Paulo time, so the range ends at local midnight.
  const to = new Date(addWeeks(toLocal(from), weeks).getTime());
  return { from, to };
}

/**
 * How far back "Anteriores" looks: 00:00 today in São Paulo, `months` months
 * ago.
 */
export function historyStart(now: Date, months = 3): Date {
  return new Date(subMonths(toLocal(startOfLocalDay(now)), months).getTime());
}

/** One day of the calendar: its São Paulo date and its events. */
export type DayGroup<T> = {
  /** São Paulo date, e.g. "2026-10-17" (a stable key). */
  day: string;
  /** Start of the day's first event: format it for the day heading. */
  date: Date;
  events: T[];
};

/**
 * Groups events by their São Paulo day (an event at 22:00 stays on its local
 * day, even though it is the next day in UTC). Days in order, each day's
 * events by start time.
 */
export function groupByDay<T extends { startsAt: Date }>(
  events: readonly T[],
): DayGroup<T>[] {
  const sorted = [...events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const groups: DayGroup<T>[] = [];
  for (const event of sorted) {
    const day = localDayKey(event.startsAt);
    const last = groups.at(-1);
    if (last?.day === day) last.events.push(event);
    else groups.push({ day, date: event.startsAt, events: [event] });
  }
  return groups;
}


/**
 * "Próximas" and "Anteriores": an event stays upcoming until it ends, so one
 * happening now can still be answered (the same rule as `canAnswer`).
 * Upcoming days come soonest first, past days latest first.
 */
export function splitUpcomingAndPast<T extends { startsAt: Date; endsAt: Date }>(
  events: readonly T[],
  now: Date,
): { upcoming: DayGroup<T>[]; past: DayGroup<T>[] } {
  const ended = (event: T) => event.endsAt.getTime() <= now.getTime();
  return {
    upcoming: groupByDay(events.filter((event) => !ended(event))),
    past: groupByDay(events.filter(ended)).reverse(),
  };
}

/**
 * The celebration for the "Celebração" tab: today's stays all day (also after
 * it ends, until midnight in São Paulo), otherwise the next one. With two
 * today, the one still to come wins once the first is over. Cancelled ones
 * count, so the tab says "Cancelado". Null when none is coming.
 */
export function currentOrNextCelebration<T extends { startsAt: Date; endsAt: Date }>(
  celebrations: readonly T[],
  now: Date,
): T | null {
  const today = localDayKey(now);
  const sorted = [...celebrations].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const next = sorted.find((c) => c.endsAt.getTime() > now.getTime());
  if (next && localDayKey(next.startsAt) === today) return next;
  const endedToday = sorted.findLast(
    (c) => c.endsAt.getTime() <= now.getTime() && localDayKey(c.startsAt) === today,
  );
  return endedToday ?? next ?? null;
}

/**
 * The next event for Início, of any category: the first one that has not
 * ended (one happening now counts). Cancelled ones are skipped, since they
 * won't happen (the calendar still shows them). Null when none is coming.
 */
export function nextEvent<T extends { startsAt: Date; endsAt: Date; status: EventStatus }>(
  events: readonly T[],
  now: Date,
): T | null {
  const sorted = [...events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return (
    sorted.find((e) => e.status === "scheduled" && e.endsAt.getTime() > now.getTime()) ?? null
  );
}

/** What the location rule needs from an event. */
export type LocationSlot = {
  /** Null for an event not saved yet. */
  id: string | null;
  locationId: string | null;
  startsAt: Date;
  endsAt: Date;
  status: EventStatus;
};

/**
 * The other events that use the same location at overlapping times, by start
 * (a warning, never a block). Touching times (12:00–14:00 and 14:00–16:00)
 * don't conflict; cancelled events never do, and a cancelled event frees its
 * location. The event itself, when it is in `others` (editing), is skipped.
 */
export function findLocationConflicts<T extends LocationSlot>(
  event: LocationSlot,
  others: readonly T[],
): T[] {
  if (event.locationId === null || event.status === "cancelled") return [];
  return others
    .filter(
      (other) =>
        (event.id === null || other.id !== event.id) &&
        other.locationId === event.locationId &&
        other.status === "scheduled" &&
        areIntervalsOverlapping(
          { start: event.startsAt, end: event.endsAt },
          { start: other.startsAt, end: other.endsAt },
        ),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
