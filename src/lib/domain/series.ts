import { addMonths, addWeeks, getDaysInMonth } from "date-fns";
import { TZDate } from "@date-fns/tz";
import { APP_TIMEZONE, localDayKey, toLocal } from "./time";
import type { EditScope, LocalDate, RecurrenceRule } from "./types";

/** A series never runs longer than this after its first date. */
export const MAX_SERIES_MONTHS = 12;

/**
 * The last São Paulo date a series starting at `startsAt` may reach: the same
 * day `MAX_SERIES_MONTHS` later (the form's "até" can't go past it).
 */
export function seriesEndLimit(startsAt: Date): LocalDate {
  return localDayKey(addMonths(toLocal(startsAt), MAX_SERIES_MONTHS));
}

/**
 * Which weekday of its month a São Paulo date is, for "Mensal (5º sábado)":
 * `n` 1–5 and `weekday` 0 (Sunday) to 6 (Saturday).
 */
export function nthWeekdayOf(day: LocalDate): { n: number; weekday: number } {
  const [year, month, date] = day.split("-").map(Number);
  const local = new TZDate(year, month - 1, date, 12, 0, APP_TIMEZONE);
  return { n: Math.ceil(date / 7), weekday: local.getDay() };
}

/** One date of a series: start and end as UTC instants. */
export type SeriesDate = { startsAt: Date; endsAt: Date };

/**
 * The nth `weekday` (0 = Sunday) of a São Paulo month, at the local time of
 * `time`. Null when the month doesn't have it (a 5th Saturday, often).
 */
function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  n: number,
  time: TZDate,
): TZDate | null {
  const first = new TZDate(year, month, 1, APP_TIMEZONE);
  const day = 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7;
  if (day > getDaysInMonth(first)) return null;
  return new TZDate(year, month, day, time.getHours(), time.getMinutes(), APP_TIMEZONE);
}

/**
 * The dates of an event and its repetitions, computed in São Paulo time so
 * every date keeps the same local start (09:30) and duration. Weekly and
 * biweekly add 1 or 2 weeks; monthly takes the same nth weekday of each month
 * ("1º sábado"), skipping months without it. The first date is always
 * included; `until` (a São Paulo day) counts; the series stops
 * `MAX_SERIES_MONTHS` after the first date, also when `until` is later or null.
 */
export function generateSeries(
  startsAt: Date,
  endsAt: Date,
  rule: RecurrenceRule,
  until: LocalDate | null,
): SeriesDate[] {
  const duration = endsAt.getTime() - startsAt.getTime();
  const at = (start: Date): SeriesDate => ({
    startsAt: new Date(start.getTime()),
    endsAt: new Date(start.getTime() + duration),
  });
  if (rule === "none") return [at(startsAt)];

  const first = toLocal(startsAt);
  const limit = seriesEndLimit(startsAt);
  const last = until !== null && until < limit ? until : limit;

  const dates = [at(startsAt)];
  for (let k = 1; ; k++) {
    if (rule === "monthly_nth_weekday" && k > MAX_SERIES_MONTHS) break;
    const next = repetition(first, rule, k);
    if (next === null) continue;
    if (localDayKey(next) > last) break;
    dates.push(at(next));
  }
  return dates;
}

/** The kth repetition after `first`; null when that month lacks the weekday. */
function repetition(
  first: TZDate,
  rule: Exclude<RecurrenceRule, "none">,
  k: number,
): Date | null {
  if (rule === "weekly") return addWeeks(first, k);
  if (rule === "biweekly") return addWeeks(first, 2 * k);
  const month = addMonths(new TZDate(first.getFullYear(), first.getMonth(), 1, APP_TIMEZONE), k);
  const n = Math.ceil(first.getDate() / 7); // 31 Oct → the 5th Saturday
  return nthWeekdayOfMonth(month.getFullYear(), month.getMonth(), first.getDay(), n, first);
}

/**
 * The events an edit or cancel reaches: "this" = only that event;
 * "following" = it and the later events of the same series, in start order.
 * An event without a series is only itself; an unknown id reaches nothing.
 * Cancelled events are included (the caller decides what to do with them).
 */
export function selectScope<T extends { id: string; seriesId: string | null; startsAt: Date }>(
  seriesEvents: readonly T[],
  fromEventId: string,
  scope: EditScope,
): T[] {
  const from = seriesEvents.find((event) => event.id === fromEventId);
  if (!from) return [];
  if (scope === "this" || from.seriesId === null) return [from];
  return seriesEvents
    .filter(
      (event) =>
        event.seriesId === from.seriesId && event.startsAt.getTime() >= from.startsAt.getTime(),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
