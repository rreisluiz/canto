import { flowTimes, itemEndTimes } from "./program";
import type { LocalTime, TemplateItem } from "./types";

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Where the editor of a template with no fixed schedule counts from (Step
 * 7.6): its items show as if the event started at 19:00. Only minutes from
 * the start are stored, so an event at 15:00 gets the same items, shifted.
 */
export const OTHER_TEMPLATE_START: LocalTime = "19:00";
const MINUTES_IN_DAY = 24 * 60;

/** Minutes since midnight of "10:03", or null when it isn't a 24h time. */
function minutesOf(time: LocalTime): number | null {
  const match = TIME.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const asTime = (minutes: number): LocalTime =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/**
 * The clock time of a template item: `offsetMinutes` after the schedule's
 * `start` ("09:30" + 33 → "10:03"). Null past midnight or for a bad start.
 */
export function timeAtOffset(start: LocalTime, offsetMinutes: number): LocalTime | null {
  const base = minutesOf(start);
  if (base === null) return null;
  const minutes = base + offsetMinutes;
  return minutes >= 0 && minutes < MINUTES_IN_DAY ? asTime(minutes) : null;
}

/**
 * A template item's times as the form shows them, from the schedule's
 * `start`: its start, and its end when it has a duration ("" = until the
 * next item).
 */
export function templateItemTimes(
  start: LocalTime,
  item: { offsetMinutes: number; durationMinutes: number | null },
): { start: LocalTime; end: LocalTime } {
  return {
    start: timeAtOffset(start, item.offsetMinutes) ?? start,
    end:
      item.durationMinutes === null
        ? ""
        : (timeAtOffset(start, item.offsetMinutes + item.durationMinutes) ?? ""),
  };
}

/**
 * What the template stores from the form's clock times: minutes from the
 * schedule's `start` and, with an end, the duration. Null when a time is
 * invalid, the item starts before the celebration, or the end is not after
 * its start.
 */
export function templateOffsets(
  start: LocalTime,
  times: { start: LocalTime; end: LocalTime | null },
): { offsetMinutes: number; durationMinutes: number | null } | null {
  const base = minutesOf(start);
  const from = minutesOf(times.start);
  if (base === null || from === null || from < base) return null;
  if (times.end === null) return { offsetMinutes: from - base, durationMinutes: null };
  const to = minutesOf(times.end);
  if (to === null || to <= from) return null;
  return { offsetMinutes: from - base, durationMinutes: to - from };
}

/**
 * A model's items in a new order, following each other again like a
 * program (`flowTimes`): each keeps the minutes it had until the next one,
 * and an item with a fixed time stays where it is.
 */
export function reorderTemplate(
  items: readonly (TemplateItem & { id: string })[],
  order: readonly string[],
): { id: string; offsetMinutes: number; durationMinutes: number | null }[] {
  const at = (minutes: number) => new Date(minutes * 60_000);
  const minutes = (date: Date) => Math.round(date.getTime() / 60_000);
  const timed = items.map((item) => ({
    ...item,
    fixedTime: item.fixedTime ?? false,
    startsAt: at(item.offsetMinutes),
    endsAt: item.durationMinutes === null ? null : at(item.offsetMinutes + item.durationMinutes),
  }));
  const end = Math.max(0, ...items.map((item) => item.offsetMinutes + (item.durationMinutes ?? 0)));
  return flowTimes(itemEndTimes(timed, at(end)), order).rows.map((row) => ({
    id: row.id,
    offsetMinutes: minutes(row.startsAt),
    durationMinutes: row.endsAt ? minutes(row.endsAt) - minutes(row.startsAt) : null,
  }));
}
