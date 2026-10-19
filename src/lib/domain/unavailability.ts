import { isLocalDate } from "./time";
import type { LocalDate } from "./types";

/** "Marcar indisponibilidade" as typed: two dates ("2026-10-20") and an optional note. */
export type UnavailabilityInput = { startsOn: string; endsOn: string; note: string };

/** Why a "Marcar indisponibilidade" form can't be saved. */
export type UnavailabilityProblem = "dates" | "order" | "past" | "tooLong";

/** The most days one row may cover, both ends included (a leap year). */
const MAX_DAYS = 366;
const DAY_MS = 86_400_000;

const daysBetween = (first: LocalDate, last: LocalDate) =>
  Math.round((Date.parse(`${last}T12:00:00Z`) - Date.parse(`${first}T12:00:00Z`)) / DAY_MS);

/**
 * Checks a "Marcar indisponibilidade" form: real dates, the last day not
 * before the first (one day is fine), not entirely past (`today` still
 * counts), at most a year long. The note is trimmed; empty = none.
 */
export function parseUnavailability(
  input: UnavailabilityInput,
  today: LocalDate,
):
  | { status: "ok"; value: { startsOn: LocalDate; endsOn: LocalDate; note: string | null } }
  | { status: "invalid"; problem: UnavailabilityProblem } {
  const { startsOn, endsOn } = input;
  if (!isLocalDate(startsOn) || !isLocalDate(endsOn))
    return { status: "invalid", problem: "dates" };
  if (endsOn < startsOn) return { status: "invalid", problem: "order" };
  if (endsOn < today) return { status: "invalid", problem: "past" };
  if (daysBetween(startsOn, endsOn) + 1 > MAX_DAYS)
    return { status: "invalid", problem: "tooLong" };
  return { status: "ok", value: { startsOn, endsOn, note: input.note.trim() || null } };
}

/** My unavailability still to come or going on (ends today or later), first ones first. */
export function upcomingUnavailability<U extends { startsOn: LocalDate; endsOn: LocalDate }>(
  rows: readonly U[],
  today: LocalDate,
): U[] {
  return rows
    .filter((row) => row.endsOn >= today)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || a.endsOn.localeCompare(b.endsOn));
}
