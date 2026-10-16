import { addWeeks, subMonths } from "date-fns";
import { localDayKey, startOfLocalDay, toLocal } from "./time";
import type { MyAssignment } from "./types";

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
 * "Só os meus": the events where I serve, i.e. where at least one of my
 * assignments is not declined. Events where I declined everything are left
 * out (they stay in "Todos"); `hiddenDeclined` counts them for a hint.
 */
export function filterMine<T extends { id: string }>(
  events: readonly T[],
  mine: readonly MyAssignment[],
): { events: T[]; hiddenDeclined: number } {
  const assigned = new Set(mine.map((a) => a.eventId));
  const serving = new Set(mine.filter((a) => a.status !== "declined").map((a) => a.eventId));
  return {
    events: events.filter((e) => serving.has(e.id)),
    hiddenDeclined: events.filter((e) => assigned.has(e.id) && !serving.has(e.id)).length,
  };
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
