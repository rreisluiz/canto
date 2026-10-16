import { format, isSaturday as isSaturdayIn, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { tz, TZDate } from "@date-fns/tz";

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
