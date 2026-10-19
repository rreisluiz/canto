import { currentOrNextCelebration } from "./calendar";
import type { ReadinessIssue } from "./readiness";
import { nthWeekdayOf } from "./series";
import { addLocalDays, localDayKey } from "./time";
import type { EventStatus, LocalDate } from "./types";

// ============================================================================
// Fixed schedules ("Celebração de sábado")
// ============================================================================

/**
 * The São Paulo dates on `weekday` (0 = Sunday … 6 = Saturday) from `from`
 * to `until`, both included: the dates a fixed schedule has, as
 * `ensure_fixed_events` creates them. Empty when `until` is before `from`.
 */
export function fixedDates(weekday: number, from: LocalDate, until: LocalDate): LocalDate[] {
  const dates: LocalDate[] = [];
  const first = addLocalDays(from, (weekday - nthWeekdayOf(from).weekday + 7) % 7);
  for (let day = first; day <= until; day = addLocalDays(day, 7)) dates.push(day);
  return dates;
}

/** The last date the generator fills from `today`: 31 Dec of next year. */
export function fixedScheduleEnd(today: LocalDate): LocalDate {
  return `${Number(today.slice(0, 4)) + 1}-12-31`;
}

/** What the template rules need from an event of a fixed schedule. */
export type TouchedTimes = { startsAt: Date; programEditedAt: Date | null };

/**
 * Whether someone changed this celebration's program: an item, a song or an
 * escala (`events.program_edited_at`, set by triggers). "Aplicar às
 * próximas" never overwrites a touched one.
 */
export function isProgramTouched(event: Pick<TouchedTimes, "programEditedAt">): boolean {
  return event.programEditedAt !== null;
}

/**
 * "Aplicar às próximas celebrações": of the events that haven't started
 * (`startsAt` after `now`), the untouched ones get the template again
 * (`toUpdate`), the touched ones stay as they are (`skipped`, listed by
 * date). Past ones are in neither. Both in date order, like
 * `apply_template_to_untouched`.
 */
export function splitForTemplateUpdate<T extends TouchedTimes>(
  events: readonly T[],
  now: Date,
): { toUpdate: T[]; skipped: T[] } {
  const future = events
    .filter((event) => event.startsAt.getTime() > now.getTime())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return {
    toUpdate: future.filter((event) => !isProgramTouched(event)),
    skipped: future.filter(isProgramTouched),
  };
}

// ============================================================================
// A celebration's state (leaders)
// ============================================================================

/** One word for where a celebration stands, for leaders (Celebrações, year view). */
export type CelebrationState =
  | "published"
  | "draft"
  | "missing_people"
  | "missing_songs"
  | "cancelled";

/**
 * A celebration's state from its readiness (`programReadiness`), in the
 * order a leader works: Cancelada; else Falta gente (a needed position
 * nobody fills); else Falta música; else Rascunho (ready, not published
 * yet); else Publicada. Pending answers don't count: someone is there.
 */
export function celebrationState(
  event: { status: EventStatus },
  issues: readonly ReadinessIssue[],
): CelebrationState {
  if (event.status === "cancelled") return "cancelled";
  const kinds = new Set(issues.map((issue) => issue.kind));
  if (kinds.has("open_position")) return "missing_people";
  if (kinds.has("missing_song")) return "missing_songs";
  if (kinds.has("unpublished")) return "draft";
  return "published";
}

// ============================================================================
// The Celebrações page
// ============================================================================

/** The past celebrations of one month ("2026-10"), newest first. */
export type MonthGroup<T> = { month: string; events: T[] };

/** The past celebrations of one year, newest month first. */
export type YearGroup<T> = { year: number; months: MonthGroup<T>[] };

/**
 * The Celebrações list: `current` is today's (all day, also after it ends)
 * or else the next one (`currentOrNextCelebration`), a scheduled one before
 * a cancelled one of the same day (a cancelled Saturday alone stays on top:
 * "Cancelado"); `upcoming` the later ones from today on, soonest first;
 * `pastByYear` the ones of earlier days, newest first, by year and month.
 * `current` is in neither list.
 */
export function celebrationList<T extends { startsAt: Date; endsAt: Date; status?: EventStatus }>(
  celebrations: readonly T[],
  now: Date,
): { current: T | null; upcoming: T[]; pastByYear: YearGroup<T>[] } {
  const today = localDayKey(now);
  const first = currentOrNextCelebration(celebrations, now);
  const scheduled = currentOrNextCelebration(
    celebrations.filter((c) => c.status !== "cancelled"),
    now,
  );
  const current =
    first?.status === "cancelled" &&
    scheduled &&
    localDayKey(scheduled.startsAt) === localDayKey(first.startsAt)
      ? scheduled
      : first;
  const others = [...celebrations]
    .filter((c) => c !== current)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const pastByYear: YearGroup<T>[] = [];
  for (const event of others.filter((c) => localDayKey(c.startsAt) < today).reverse()) {
    const month = localDayKey(event.startsAt).slice(0, 7);
    const year = Number(month.slice(0, 4));
    let group = pastByYear.at(-1);
    if (group?.year !== year) pastByYear.push((group = { year, months: [] }));
    const last = group.months.at(-1);
    if (last?.month === month) last.events.push(event);
    else group.months.push({ month, events: [event] });
  }

  return {
    current,
    upcoming: others.filter((c) => localDayKey(c.startsAt) >= today),
    pastByYear,
  };
}
