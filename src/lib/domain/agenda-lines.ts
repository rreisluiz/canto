import { addLocalDays, localDayKey, weekdayAndDay } from "./time";
import { weekStartOf } from "./calendar";
import type { LocalDate } from "./types";

// The Agenda draws one kind of thing: a line. An event, a proposal, a place
// taken by something I can't see, the use of a space, a restricted period or
// a note of the leaders, all with the days they cover. List, week, month and
// year are ways to arrange the same lines.

export type AgendaKind = "event" | "proposal" | "reserved" | "use" | "restriction" | "note";

export type AgendaLine = {
  key: string;
  kind: AgendaKind;
  id: string;
  title: string;
  /** "Salão principal. Mensagem com Beatriz" */
  detail: string | null;
  /** What the kind says in words: "Uso do espaço", "Proposto"… Null for a plain event. */
  label: string | null;
  startsAt: Date;
  endsAt: Date;
  firstDay: LocalDate;
  lastDay: LocalDate;
  /** No hour to show: notes, restricted periods. */
  allDay: boolean;
  placeIds: string[];
  cancelled: boolean;
  /** A Saturday made from the fixed schedule: the year view only shows what changes. */
  fixed: boolean;
  href: string | null;
};

/** The last São Paulo day something covers: ending at 00:00 belongs to the day before. */
export const lastDayOf = (startsAt: Date, endsAt: Date): LocalDate =>
  localDayKey(new Date(Math.max(startsAt.getTime(), endsAt.getTime() - 1)));

const byTime = (a: AgendaLine, b: AgendaLine) =>
  Number(b.allDay) - Number(a.allDay) ||
  a.startsAt.getTime() - b.startsAt.getTime() ||
  a.title.localeCompare(b.title, "pt-BR");

/** Everything that covers a day, whole-day lines first. */
export function linesOnDay(lines: readonly AgendaLine[], day: LocalDate): AgendaLine[] {
  return lines.filter((line) => line.firstDay <= day && line.lastDay >= day).sort(byTime);
}

export type AgendaGroup = { firstDay: LocalDate; lastDay: LocalDate; lines: AgendaLine[] };

/**
 * The list: lines by the day they start (never before `from`), and one group
 * of its own for each thing of several days ("6 a 8").
 */
export function agendaList(lines: readonly AgendaLine[], from: LocalDate): AgendaGroup[] {
  const groups = new Map<string, AgendaGroup>();
  for (const line of [...lines].sort(byTime)) {
    if (line.lastDay < from) continue;
    const firstDay = line.firstDay < from ? from : line.firstDay;
    const key = `${firstDay}|${line.lastDay}`;
    const group = groups.get(key) ?? { firstDay, lastDay: line.lastDay, lines: [] };
    group.lines.push(line);
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) => a.firstDay.localeCompare(b.firstDay) || a.lastDay.localeCompare(b.lastDay),
  );
}

/** The weeks (Sunday to Saturday) that hold a month, "2026-10". */
export function monthWeeks(month: string): LocalDate[][] {
  const weeks: LocalDate[][] = [];
  let day = weekStartOf(`${month}-01`);
  do {
    weeks.push(Array.from({ length: 7 }, (_, i) => addLocalDays(day, i)));
    day = addLocalDays(day, 7);
  } while (day.slice(0, 7) === month);
  return weeks;
}

/** "24", or "6 a 8", or "30 a 2". */
export function dayRange(first: LocalDate, last: LocalDate): string {
  const number = (day: LocalDate) => String(Number(day.slice(8)));
  return first === last ? number(first) : `${number(first)} a ${number(last)}`;
}

/** "sáb" or "sex a dom" */
export function weekdayRange(first: LocalDate, last: LocalDate): string {
  const name = (day: LocalDate) => weekdayAndDay(day).weekday;
  return first === last ? name(first) : `${name(first)} a ${name(last)}`;
}

/** Whether two lines use a same place at the same time. Notes and cancelled ones never do. */
export function clash(a: AgendaLine, b: AgendaLine): boolean {
  return (
    a.key !== b.key &&
    !a.cancelled &&
    !b.cancelled &&
    a.kind !== "note" &&
    b.kind !== "note" &&
    a.startsAt < b.endsAt &&
    b.startsAt < a.endsAt &&
    a.placeIds.some((id) => b.placeIds.includes(id))
  );
}

/** The proposals, by date, each with what already takes its place then. */
export function proposalsWithConflicts(
  lines: readonly AgendaLine[],
): { line: AgendaLine; conflicts: AgendaLine[] }[] {
  return lines
    .filter((line) => line.kind === "proposal")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((line) => ({ line, conflicts: lines.filter((other) => clash(line, other)) }));
}
