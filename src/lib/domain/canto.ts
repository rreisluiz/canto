import { addLocalDays, localDayKey } from "./time";
import type { LocalDate } from "./types";

const ROMAN: readonly [number, string][] = [
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

/** 43 → "XLIII". For the order of a Saturday in the year (1 to 53). */
export function roman(n: number): string {
  let left = n;
  let text = "";
  for (const [value, letters] of ROMAN) {
    while (left >= value) {
      text += letters;
      left -= value;
    }
  }
  return text;
}

/**
 * Which Saturday of its year a day is (1 = the first), or null on another
 * weekday. "Cada sábado é um canto da mesma epopeia": it names the
 * celebration "Canto XLIII", always small, after the date and the theme.
 */
export function saturdayOfYear(day: LocalDate): number | null {
  const date = new Date(`${day}T12:00:00Z`);
  if (date.getUTCDay() !== 6) return null;
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - start) / 86_400_000);
  return Math.floor(dayOfYear / 7) + 1;
}

/** "XLIII" for a celebration on a Saturday, else null (an extra celebration). */
export function cantoOf(startsAt: Date): string | null {
  const n = saturdayOfYear(localDayKey(startsAt));
  return n === null ? null : roman(n);
}

/** An event over several days: every local day it touches, first to last. */
export function daysOf(event: { startsAt: Date; endsAt: Date }): LocalDate[] {
  const first = localDayKey(event.startsAt);
  // Ending at midnight is the evening before.
  const last = localDayKey(new Date(Math.max(event.endsAt.getTime() - 1, event.startsAt.getTime())));
  const days: LocalDate[] = [];
  for (let day = first; day <= last && days.length < 62; day = addLocalDays(day, 1)) days.push(day);
  return days;
}
