import { instantiateTemplate } from "./program";
import { generateSeries } from "./series";
import { addLocalDays, atLocalDateTime, formatTime, localDayKey, localDaysBetween } from "./time";
import type {
  EventStatus,
  LocalDate,
  LocalTime,
  NewProgramItem,
  RecurrenceRule,
  TemplateItem,
  VisibilityLevel,
} from "./types";

/** What the event form sends: the same fields to create and to edit. */
export type EventFields = {
  title: string;
  categoryId: string;
  locationId: string | null;
  date: LocalDate;
  /** The last day of an event of several days ("Dura vários dias"); null = the same day. */
  endDate?: LocalDate | null;
  startTime: LocalTime;
  endTime: LocalTime;
  visibility: VisibilityLevel;
  /** The ministry of a "Ministério" event; ignored at the other levels. */
  visibilityMinistryId: string | null;
};

/** An event as the edit rules see it: the columns the forms change. */
export type EventRow = {
  id: string;
  title: string;
  categoryId: string;
  locationId: string | null;
  startsAt: Date;
  endsAt: Date;
  visibility: VisibilityLevel;
  visibilityMinistryId: string | null;
  status: EventStatus;
  cancelReason: string | null;
};

/** One event to create, with its program (`create_events`). */
export type NewEventRow = Omit<EventRow, "id" | "status" | "cancelReason"> & {
  /** The program starts as rascunho: only events made from a template. */
  draft: boolean;
  items: NewProgramItem[];
};

/** An event lasts at most 31 days (a CHECK in the table too). */
const MAX_DAYS = 31;

/**
 * Start and end from the form's São Paulo day and times; `endDay` is the
 * last day of an event of several days. Null when a time is invalid, the end
 * is not after the start, or it lasts more than 31 days.
 */
export function eventTimesOnDay(
  day: LocalDate,
  startTime: LocalTime,
  endTime: LocalTime,
  endDay: LocalDate = day,
): { startsAt: Date; endsAt: Date } | null {
  const startsAt = atLocalDateTime(day, startTime);
  const endsAt = atLocalDateTime(endDay, endTime);
  if (!startsAt || !endsAt || endsAt.getTime() <= startsAt.getTime()) return null;
  if (endsAt.getTime() - startsAt.getTime() > MAX_DAYS * 86_400_000) return null;
  return { startsAt, endsAt };
}

const clockMinutes = (time: LocalTime) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * How long before the program begins the team arrives, from the times the
 * forms show; null when the program would begin before the team, or not
 * before the end.
 */
export function arrivalMinutes(start: LocalTime, publicStart: LocalTime, end: LocalTime): number | null {
  const arrival = clockMinutes(publicStart) - clockMinutes(start);
  return arrival >= 0 && clockMinutes(publicStart) < clockMinutes(end) ? arrival : null;
}

/** The other way: the clock time the program begins ("09:00" and 60 = "10:00"). */
export function publicStartTime(start: LocalTime, arrival: number): LocalTime {
  const total = clockMinutes(start) + arrival;
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(total / 60) % 24)}:${two(total % 60)}`;
}

/** Only "Ministério" names a ministry. */
const ministryOf = (fields: Pick<EventFields, "visibility" | "visibilityMinistryId">) =>
  fields.visibility === "ministry" ? fields.visibilityMinistryId : null;

/**
 * The events a "Novo evento" form creates: one per date of the recurrence
 * (`generateSeries`), each with the category's template copied at its own
 * times (`instantiateTemplate`). With a template the program starts as
 * rascunho; without one there is nothing to plan, so it is published. Null
 * when the times are invalid.
 */
export function buildNewEvents(
  fields: EventFields,
  recurrence: { rule: RecurrenceRule; until: LocalDate | null },
  templateItems: readonly TemplateItem[] | null,
): NewEventRow[] | null {
  const endDate = fields.endDate ?? fields.date;
  const times = eventTimesOnDay(fields.date, fields.startTime, fields.endTime, endDate);
  // Several days and a repetition together would overlap themselves.
  if (!times || (endDate !== fields.date && recurrence.rule !== "none")) return null;
  const draft = templateItems !== null && templateItems.length > 0;
  return generateSeries(times.startsAt, times.endsAt, recurrence.rule, recurrence.until).map(
    ({ startsAt, endsAt }) => ({
      title: fields.title.trim(),
      categoryId: fields.categoryId,
      locationId: fields.locationId,
      startsAt,
      endsAt,
      visibility: fields.visibility,
      visibilityMinistryId: ministryOf(fields),
      draft,
      items: draft ? instantiateTemplate(templateItems, startsAt) : [],
    }),
  );
}

const sameRow = (a: EventRow, b: EventRow) =>
  a.title === b.title &&
  a.categoryId === b.categoryId &&
  a.locationId === b.locationId &&
  a.startsAt.getTime() === b.startsAt.getTime() &&
  a.endsAt.getTime() === b.endsAt.getTime() &&
  a.visibility === b.visibility &&
  a.visibilityMinistryId === b.visibilityMinistryId;

/**
 * The new rows an edit makes ("Só este evento" or "Este e os seguintes").
 * Only the fields that differ from `original` (the event the form opened)
 * change, on every event in `scopeEvents`, so a date moved by hand or a
 * different place on one date stays as it was. A new start or end time goes
 * onto each event's own day; a new date moves only `original`, so it is
 * refused (null) when the scope holds other events. Also null when a new time
 * leaves some event ending before it starts. Returns only the events that
 * change, in the order given.
 */
export function applyEventEdit(
  original: EventRow,
  edit: EventFields,
  scopeEvents: readonly EventRow[],
): EventRow[] | null {
  const title = edit.title.trim();
  const ministry = ministryOf(edit);
  const changed = {
    title: title !== original.title,
    category: edit.categoryId !== original.categoryId,
    location: edit.locationId !== original.locationId,
    visibility:
      edit.visibility !== original.visibility || ministry !== original.visibilityMinistryId,
    date: edit.date !== localDayKey(original.startsAt),
    start: edit.startTime !== formatTime(original.startsAt),
    end: edit.endTime !== formatTime(original.endsAt),
    // The number of days it lasts, only when the form says it.
    days: false,
  };
  const daysOf = (event: EventRow) =>
    localDaysBetween(localDayKey(event.startsAt), localDayKey(event.endsAt));
  const newDays = edit.endDate ? localDaysBetween(edit.date, edit.endDate) : 0;
  changed.days = edit.endDate !== undefined && newDays !== daysOf(original);
  if (changed.days && newDays < 0) return null;
  if (changed.date && scopeEvents.some((event) => event.id !== original.id)) return null;

  const rows: EventRow[] = [];
  for (const event of scopeEvents) {
    let { startsAt, endsAt } = event;
    if (changed.date || changed.start || changed.end || changed.days) {
      const day =
        event.id === original.id && changed.date ? edit.date : localDayKey(event.startsAt);
      const times = eventTimesOnDay(
        day,
        changed.start ? edit.startTime : formatTime(event.startsAt),
        changed.end ? edit.endTime : formatTime(event.endsAt),
        addLocalDays(day, changed.days ? newDays : daysOf(event)),
      );
      if (!times) return null;
      ({ startsAt, endsAt } = times);
    }
    const next: EventRow = {
      ...event,
      title: changed.title ? title : event.title,
      categoryId: changed.category ? edit.categoryId : event.categoryId,
      locationId: changed.location ? edit.locationId : event.locationId,
      visibility: changed.visibility ? edit.visibility : event.visibility,
      visibilityMinistryId: changed.visibility ? ministry : event.visibilityMinistryId,
      startsAt,
      endsAt,
    };
    if (!sameRow(event, next)) rows.push(next);
  }
  return rows;
}

/**
 * What an edit of a fixed celebration may not change: its date (a Saturday
 * without celebration is cancelled, never moved, or the generator would
 * leave that Saturday empty) and its category. Null when the edit keeps
 * both; times, place and visibility may change.
 */
export function fixedCelebrationChange(
  original: Pick<EventRow, "startsAt" | "categoryId">,
  edit: Pick<EventFields, "date" | "categoryId">,
): "date" | "category" | null {
  if (edit.date !== localDayKey(original.startsAt)) return "date";
  if (edit.categoryId !== original.categoryId) return "category";
  return null;
}

/**
 * "Reativar": the rows that schedule a cancelled event again, its reason
 * cleared. Events already scheduled are left out.
 */
export function reactivateRows(scopeEvents: readonly EventRow[]): EventRow[] {
  return scopeEvents
    .filter((event) => event.status === "cancelled")
    .map((event) => ({ ...event, status: "scheduled", cancelReason: null }));
}

/**
 * The rows that cancel the events in scope, with the reason ("Cancelado —
 * motivo"). Events already cancelled keep their own reason.
 */
export function cancelRows(scopeEvents: readonly EventRow[], reason: string): EventRow[] {
  return scopeEvents
    .filter((event) => event.status === "scheduled")
    .map((event) => ({ ...event, status: "cancelled", cancelReason: reason.trim() }));
}
