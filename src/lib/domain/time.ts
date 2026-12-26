import { format, isSaturday as isSaturdayIn, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { tz, TZDate } from "@date-fns/tz";
import type { LocalDate, LocalTime } from "./types";

/** The community's timezone: we store UTC and display in this zone. */
export const APP_TIMEZONE = "America/Sao_Paulo";

const inApp = tz(APP_TIMEZONE);

/** Returns the same instant as a date that reads its fields in São Paulo time. */
export function toLocal(utc: Date): TZDate {
  return new TZDate(utc, APP_TIMEZONE);
}

/** Long date in São Paulo time, e.g. "sábado, 17 de outubro". */
export function formatDateLong(utc: Date): string {
  return format(utc, "EEEE, d 'de' MMMM", { locale: ptBR, in: inApp });
}

/** Day and month in São Paulo time, without the weekday, e.g. "17 de outubro". */
export function formatDayMonth(utc: Date): string {
  return format(utc, "d 'de' MMMM", { locale: ptBR, in: inApp });
}

/**
 * Short day and month in São Paulo time, e.g. "12 set"; with the year when
 * it is not `now`'s year ("12 set 2025").
 */
export function formatShortDate(utc: Date, now: Date): string {
  const sameYear = localDayKey(utc).slice(0, 4) === localDayKey(now).slice(0, 4);
  return format(utc, sameYear ? "d MMM" : "d MMM yyyy", { locale: ptBR, in: inApp });
}

/** 24h time in São Paulo time, e.g. "10:03". */
export function formatTime(utc: Date): string {
  return format(utc, "HH:mm", { in: inApp });
}

/** Start and end in São Paulo time, e.g. "09:30–12:25". */
export function formatTimeRange(start: Date, end: Date): string {
  return `${formatTime(start)}–${formatTime(end)}`;
}

/** True when the instant falls on a Saturday in São Paulo time. */
export function isSaturday(utc: Date): boolean {
  return isSaturdayIn(utc, { in: inApp });
}

/** The instant the São Paulo day of `utc` starts (00:00 local). */
export function startOfLocalDay(utc: Date): Date {
  return new Date(startOfDay(utc, { in: inApp }).getTime());
}

/** The São Paulo date of an instant, e.g. "2026-10-17": a key to group by day. */
export function localDayKey(utc: Date): string {
  return format(utc, "yyyy-MM-dd", { in: inApp });
}

/**
 * The instant at `hhmm` ("10:05", 24h) São Paulo time on the São Paulo date of
 * `day`, e.g. to pretend it is 10:05 on the celebration's day. Null when
 * `hhmm` is not a valid time.
 */
export function atLocalTime(day: Date, hhmm: string): Date | null {
  return atLocalDateTime(localDayKey(day), hhmm);
}

/**
 * The instant at `hhmm` ("09:30", 24h) São Paulo time on the São Paulo date
 * `day` ("2026-10-31"), as the date and time inputs give them. Null when
 * either is not valid (also a date that doesn't exist, like 31 November).
 */
export function atLocalDateTime(day: LocalDate, hhmm: LocalTime): Date | null {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!date || !time) return null;
  const at = new TZDate(
    Number(date[1]),
    Number(date[2]) - 1,
    Number(date[3]),
    Number(time[1]),
    Number(time[2]),
    APP_TIMEZONE,
  );
  // new TZDate rolls 31 November over to 1 December: refuse it.
  if (localDayKey(at) !== day) return null;
  return new Date(at.getTime());
}

/** True for a São Paulo date that exists, written "2026-10-31". */
export function isLocalDate(text: string): text is LocalDate {
  return atLocalDateTime(text, "12:00") !== null;
}

/** The São Paulo date `days` days after `day` (negative goes back). */
export function addLocalDays(day: LocalDate, days: number): LocalDate {
  const [year, month, date] = day.split("-").map(Number);
  // Noon, so no change of offset can push it to another day.
  return localDayKey(new TZDate(year, month - 1, date + days, 12, 0, APP_TIMEZONE));
}

/** How many days from one São Paulo date to another: "2026-10-17" to "2026-10-19" = 2. */
export function localDaysBetween(first: LocalDate, last: LocalDate): number {
  return Math.round((Date.parse(`${last}T00:00Z`) - Date.parse(`${first}T00:00Z`)) / 86_400_000);
}

/** Short weekday and day of a São Paulo date, e.g. "sáb" and "17" (week grid). */
export function weekdayAndDay(day: LocalDate): { weekday: string; day: string } {
  const noon = atLocalDateTime(day, "12:00") ?? new Date(Number.NaN);
  // date-fns's short pt-BR names drop the accent ("sab"): cut the full name.
  return {
    weekday: format(noon, "EEEE", { locale: ptBR, in: inApp }).slice(0, 3),
    day: format(noon, "d", { in: inApp }),
  };
}

/** A São Paulo date with its year, e.g. "31 de outubro de 2027". */
export function formatLocalDate(day: LocalDate): string {
  const noon = atLocalDateTime(day, "12:00") ?? new Date(Number.NaN);
  return format(noon, "d 'de' MMMM 'de' yyyy", { locale: ptBR, in: inApp });
}

/**
 * Two São Paulo dates, short, both included: "20 a 27 out", "30 out a 2
 * nov", "20 out" for one day, and with the years when they differ.
 */
export function formatLocalDateRange(first: LocalDate, last: LocalDate): string {
  const [from, to] = [first, last].map(
    (day) => atLocalDateTime(day, "12:00") ?? new Date(Number.NaN),
  );
  const fmt = (date: Date, pattern: string) => format(date, pattern, { locale: ptBR, in: inApp });
  if (first === last) return fmt(from, "d MMM");
  if (first.slice(0, 4) !== last.slice(0, 4)) {
    return `${fmt(from, "d MMM yyyy")} a ${fmt(to, "d MMM yyyy")}`;
  }
  if (first.slice(0, 7) !== last.slice(0, 7)) return `${fmt(from, "d MMM")} a ${fmt(to, "d MMM")}`;
  return `${fmt(from, "d")} a ${fmt(to, "d MMM")}`;
}

/** The weekday of a São Paulo date, e.g. "sábado". */
export function weekdayName(day: LocalDate): string {
  const noon = atLocalDateTime(day, "12:00") ?? new Date(Number.NaN);
  return format(noon, "EEEE", { locale: ptBR, in: inApp });
}

/** The name of a month written "2027-01", e.g. "janeiro". */
export function formatMonthName(month: string): string {
  const noon = atLocalDateTime(`${month}-01`, "12:00") ?? new Date(Number.NaN);
  return format(noon, "MMMM", { locale: ptBR, in: inApp });
}

/** The 12 months of a year, written "2027-01" … "2027-12". */
export function monthsOf(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
}

/**
 * A week's heading from its first to its last São Paulo date:
 * "11 – 17 de outubro", "25 de outubro – 1 de novembro", and with the years
 * when they differ ("27 de dezembro de 2026 – 2 de janeiro de 2027").
 */
export function formatWeekRange(first: LocalDate, last: LocalDate): string {
  const [from, to] = [first, last].map(
    (day) => atLocalDateTime(day, "12:00") ?? new Date(Number.NaN),
  );
  const fmt = (date: Date, pattern: string) => format(date, pattern, { locale: ptBR, in: inApp });
  if (first.slice(0, 4) !== last.slice(0, 4)) {
    return `${fmt(from, "d 'de' MMMM 'de' yyyy")} – ${fmt(to, "d 'de' MMMM 'de' yyyy")}`;
  }
  if (first.slice(0, 7) !== last.slice(0, 7)) {
    return `${fmt(from, "d 'de' MMMM")} – ${fmt(to, "d 'de' MMMM")}`;
  }
  return `${fmt(from, "d")} – ${fmt(to, "d 'de' MMMM")}`;
}

/** Whether a text is a month written "2026-10" (the `?mes=` of the schedule pages). */
export function isMonth(text: unknown): text is string {
  return typeof text === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
}

/** A month moved by `delta` months, across years: "2026-12" + 1 → "2027-01". */
export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** A month with its year, e.g. "outubro de 2026". */
export function formatMonthYear(month: string): string {
  return `${formatMonthName(month)} de ${month.slice(0, 4)}`;
}
