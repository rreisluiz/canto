import { calendarEntries } from "./calendar";
import { localDayKey, monthsOf } from "./time";
import type { EventStatus, LocalDate, Slot } from "./types";

/** What the year view needs from an event I can see. */
export type YearEvent = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: EventStatus;
  categoryId: string;
  /** Its category is a celebration (`is_worship`). */
  isWorship: boolean;
  /** Made from a fixed schedule: a mark in the celebrations row, not a line. */
  fixed: boolean;
  /** The ministry of a "Ministério" event. */
  visibilityMinistryId: string | null;
  /** Ministries with someone assigned to it. */
  ministryIds: readonly string[];
};

/** Who the year view is filtered for (leaders and admin). */
export type YearFilters = {
  categoryId: string | null;
  ministryId: string | null;
  /** "Ocultar celebrações": no celebrations row, no celebration lines. */
  hideCelebrations: boolean;
};

export const NO_YEAR_FILTERS: YearFilters = {
  categoryId: null,
  ministryId: null,
  hideCelebrations: false,
};

/** A line of a month: an event I see, or "Reservado" (time and place, the slot's fields). */
export type YearLine<E, S extends Slot = Slot> =
  | { kind: "event"; id: string; startsAt: Date; endsAt: Date; event: E }
  | ({ kind: "reserved" } & S);

/** One month of the year view. */
export type YearMonth<E, S extends Slot = Slot> = {
  /** "2027-01" */
  month: string;
  /** One mark per fixed celebration, by date. */
  celebrations: { day: LocalDate; event: E }[];
  /** The other events by date, each day's in time order. */
  days: { day: LocalDate; lines: YearLine<E, S>[] }[];
};

/**
 * The year view: 12 months, each with its row of fixed celebrations (one
 * mark per date) and the other events by day, plus "Reservado" for the
 * places taken by events I can't see (`calendarEntries`). Only what falls in
 * `year` (São Paulo dates). Filters: a category keeps only its events (the
 * celebrations row only when it is the celebrations' category); a ministry
 * keeps the events of that ministry's visibility or with someone of it
 * assigned; "Ocultar celebrações" drops the row and any celebration line.
 * "Reservado" has no category or ministry, so either filter drops it.
 */
export function yearAgenda<E extends YearEvent, S extends Slot = Slot>(
  events: readonly E[],
  slots: readonly S[],
  year: number,
  filters: YearFilters = NO_YEAR_FILTERS,
): YearMonth<E, S>[] {
  const keeps = (event: E) =>
    (filters.categoryId === null || event.categoryId === filters.categoryId) &&
    (filters.ministryId === null ||
      event.visibilityMinistryId === filters.ministryId ||
      event.ministryIds.includes(filters.ministryId)) &&
    !(filters.hideCelebrations && (event.fixed || event.isWorship));
  const filtered = filters.categoryId !== null || filters.ministryId !== null;

  const months = new Map(
    monthsOf(year).map((month): [string, YearMonth<E, S>] => [
      month,
      { month, celebrations: [], days: [] },
    ]),
  );
  // calendarEntries leaves out the slots of events I see, also filtered-out ones.
  for (const line of calendarEntries(events, slots)) {
    const day = localDayKey(line.startsAt);
    const month = months.get(day.slice(0, 7));
    if (!month) continue;
    if (line.kind === "event") {
      if (!keeps(line.event)) continue;
      if (line.event.fixed) {
        month.celebrations.push({ day, event: line.event });
        continue;
      }
    } else if (filtered) {
      continue;
    }
    const last = month.days.at(-1);
    if (last?.day === day) last.lines.push(line);
    else month.days.push({ day, lines: [line] });
  }
  return [...months.values()];
}
