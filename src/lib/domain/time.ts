import { format, isSaturday as isSaturdayIn } from "date-fns";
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

/** True when the instant falls on a Saturday in São Paulo time. */
export function isSaturday(utc: Date): boolean {
  return isSaturdayIn(utc, { in: inApp });
}
