import { addWeeks, areIntervalsOverlapping, subMonths } from "date-fns";
import { nthWeekdayOf } from "./series";
import { addLocalDays, atLocalDateTime, localDayKey, startOfLocalDay, toLocal } from "./time";
import type { EventStatus, LocalDate, Slot } from "./types";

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

/** One date of an event being saved, and the slots it overlaps in its place. */
export type DateConflicts<S> = { startsAt: Date; endsAt: Date; conflicts: S[] };

/**
 * The location warning for every date of a new or edited event (or series):
 * for each date, the slots (`event_slots`, private events too) that use
 * `locationId` at overlapping times, by `findLocationConflicts`. Only dates
 * with a conflict, in date order. A date with an `id` (an edit) never
 * conflicts with its own old slot.
 */
export function seriesConflicts<S extends Slot>(
  dates: readonly { id?: string | null; startsAt: Date; endsAt: Date }[],
  locationId: string | null,
  slots: readonly S[],
): DateConflicts<S>[] {
  const others = slots.map((slot) => ({ ...slot, status: "scheduled" as const, slot }));
  return [...dates]
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((date) => ({
      startsAt: date.startsAt,
      endsAt: date.endsAt,
      conflicts: findLocationConflicts(
        { id: date.id ?? null, locationId, startsAt: date.startsAt, endsAt: date.endsAt, status: "scheduled" },
        others,
      ).map((other) => other.slot),
    }))
    .filter((date) => date.conflicts.length > 0);
}

/** A line of the calendar: an event I can see, or a "Reservado" slot (with the slot's own fields). */
export type CalendarEntry<E, S extends Slot = Slot> =
  | { kind: "event"; id: string; startsAt: Date; endsAt: Date; event: E }
  | ({ kind: "reserved" } & S);

/**
 * The calendar: the events I can see (cancelled ones too, struck through),
 * plus a "Reservado" entry for each slot of an event I can't see (time and
 * place only). A slot of an event I see is not repeated. In time order.
 */
export function calendarEntries<
  E extends { id: string; startsAt: Date; endsAt: Date },
  S extends Slot = Slot,
>(events: readonly E[], slots: readonly S[]): CalendarEntry<E, S>[] {
  const visible = new Set(events.map((event) => event.id));
  const entries: CalendarEntry<E, S>[] = [
    ...events.map((event) => ({
      kind: "event" as const,
      id: event.id,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      event,
    })),
    ...slots
      .filter((slot) => !visible.has(slot.id))
      .map((slot) => ({ kind: "reserved" as const, ...slot })),
  ];
  return entries.sort(
    (a, b) =>
      a.startsAt.getTime() - b.startsAt.getTime() || a.endsAt.getTime() - b.endsAt.getTime(),
  );
}

// ============================================================================
// Week view
// ============================================================================

/** The Sunday that starts the week of a São Paulo date (weeks run Sunday to Saturday). */
export function weekStartOf(day: LocalDate): LocalDate {
  const { weekday } = nthWeekdayOf(day);
  return addLocalDays(day, -weekday);
}

/** The 7 São Paulo dates of the week that starts on `sunday`. */
export function weekDays(sunday: LocalDate): LocalDate[] {
  return Array.from({ length: 7 }, (_, i) => addLocalDays(sunday, i));
}

/** The instants a week covers: 00:00 on its Sunday to 00:00 on the next Sunday (São Paulo). */
export function weekRange(sunday: LocalDate): { from: Date; to: Date } {
  const midnight = (day: LocalDate) => atLocalDateTime(day, "00:00") ?? new Date(Number.NaN);
  return { from: midnight(sunday), to: midnight(addLocalDays(sunday, 7)) };
}

/** Blocks shorter than this are drawn this tall, and placed as if they lasted it. */
export const MIN_BLOCK_MINUTES = 30;

const MINUTES_IN_DAY = 24 * 60;

/** One block of the week grid: minutes from local midnight, and its lane among overlapping blocks. */
export type DayBlock<T> = {
  item: T;
  startMinute: number;
  endMinute: number;
  /** 0-based column inside its group of overlapping blocks. */
  lane: number;
  /** How many columns that group needs. */
  lanes: number;
};

/**
 * The blocks of one São Paulo day for the week grid. Times are minutes from
 * the day's local midnight, cut to the day (an event past midnight stops at
 * 24:00) and at least `MIN_BLOCK_MINUTES` long. Blocks that overlap sit side
 * by side: each takes the first free lane, and a group of blocks linked by
 * overlaps shares one lane count. Touching blocks (12:00–14:00 and
 * 14:00–16:00) don't overlap. In start order.
 */
export function layoutDay<T extends { startsAt: Date; endsAt: Date }>(
  items: readonly T[],
  day: LocalDate,
): DayBlock<T>[] {
  const midnight = (atLocalDateTime(day, "00:00") ?? new Date(Number.NaN)).getTime();
  const minuteOf = (date: Date) =>
    Math.min(MINUTES_IN_DAY, Math.max(0, Math.round((date.getTime() - midnight) / 60_000)));
  const blocks = items
    .map((item) => {
      const startMinute = Math.min(minuteOf(item.startsAt), MINUTES_IN_DAY - MIN_BLOCK_MINUTES);
      return {
        item,
        startMinute,
        endMinute: Math.max(minuteOf(item.endsAt), startMinute + MIN_BLOCK_MINUTES),
        lane: 0,
        lanes: 1,
      };
    })
    .sort((a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute);

  let group: typeof blocks = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;
  const closeGroup = () => {
    for (const block of group) block.lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const block of blocks) {
    if (block.startMinute >= groupEnd) closeGroup();
    const free = laneEnds.findIndex((end) => end <= block.startMinute);
    block.lane = free === -1 ? laneEnds.length : free;
    laneEnds[block.lane] = block.endMinute;
    group.push(block);
    groupEnd = Math.max(groupEnd, block.endMinute);
  }
  closeGroup();
  return blocks;
}

/**
 * The hours the week grid shows: 08:00 to 20:00, widened to fit every block
 * (whole hours, from 0 to 24).
 */
export function gridHours(
  blocks: readonly { startMinute: number; endMinute: number }[],
): { from: number; to: number } {
  return {
    from: Math.min(8, ...blocks.map((block) => Math.floor(block.startMinute / 60))),
    to: Math.max(20, ...blocks.map((block) => Math.ceil(block.endMinute / 60))),
  };
}
