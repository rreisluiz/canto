import { t } from "@/i18n/pt-BR";
import { combinedStatus } from "./assignments";
import { fixedDates } from "./celebrations";
import { formatDateLong, localDayKey, monthsOf } from "./time";
import type {
  AssignmentStatus,
  BusyAssignment,
  EventStatus,
  LocalDate,
  Unavailability,
} from "./types";
import { assignmentWarnings, type AssignmentWarning } from "./warnings";

// The month schedule grids (Louvor · Escalas, Escalas gerais): rows are
// positions, columns are events, each cell who serves there.

/** A program item as the grid needs it; `endsAt` is when it really ends (`itemEndTimes`). */
export type GridItem = {
  id: string;
  position: number;
  title: string;
  startsAt: Date;
  endsAt: Date;
  neededPositionId: string | null;
  needsSong: boolean;
  /** Songs chosen for it (avulsas too). */
  songCount: number;
};

/** A column: one event of the month. */
export type GridEvent = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: EventStatus;
  cancelReason: string | null;
  isWorship: boolean;
  publishedAt: Date | null;
  items: readonly GridItem[];
  /** Its category, for the ministries that serve only in some kinds. */
  categoryId?: string;
};

/** A row: one position ("Vocal"), with its ministry. */
export type GridPosition = {
  id: string;
  name: string;
  ministryId: string;
  ministryName: string;
  /** How many people it needs each time ("Vagas"); 0 or none = only when chosen. */
  slots?: number;
  /** Where its ministry serves; none = nowhere by itself. */
  serves?: MinistryServes;
};

/** An assignment of a grid event; `itemId` null = the whole event. */
export type GridAssignment = {
  id: string;
  eventId: string;
  itemId: string | null;
  positionId: string;
  personId: string;
  personName: string;
  personPhoto: string | null;
  status: AssignmentStatus;
};

/** One person in a cell, once even with several assignments there (two Orações). */
export type GridPerson = {
  personId: string;
  personName: string;
  personPhoto: string | null;
  /** "Least settled wins" (`combinedStatus`). */
  status: AssignmentStatus;
  assignmentIds: string[];
  /** Same day, overlapping times, unavailable: never for a declined person. */
  warnings: AssignmentWarning[];
};

/** Where a ministry serves (`ministries.serves`, "Serve em"). */
export type MinistryServes =
  | { kind: "every_celebration" | "none" }
  | { kind: "categories"; categoryIds: readonly string[] }
  | { kind: "one_event"; eventId: string | null };

/** Whether a ministry's positions open by themselves in this event's escala. */
export function servesIn(
  serves: MinistryServes | undefined,
  event: Pick<GridEvent, "id" | "isWorship" | "categoryId">,
): boolean {
  switch (serves?.kind) {
    case "every_celebration":
      return event.isWorship;
    case "categories":
      return event.categoryId !== undefined && serves.categoryIds.includes(event.categoryId);
    case "one_event":
      return serves.eventId === event.id;
    default:
      return false;
  }
}

/** Where "+ Escalar" puts someone: an item that needs this position, or the whole event. */
export type CellTarget = { itemId: string | null; title: string; startsAt: Date; endsAt: Date };

export type GridCell = {
  eventId: string;
  positionId: string;
  people: GridPerson[];
  /** "Vaga aberta": an item needs this position and nobody (not declined) fills it. */
  open: boolean;
  /** How many people are still missing for the position's slots. */
  missing: number;
  /** Where to assign, in program order, the whole event last; empty on a cancelled event. */
  targets: CellTarget[];
  /** The target chosen first: the first open item, else the first item, else the event. */
  defaultTarget: number;
};

export type ScheduleGrid = {
  columns: GridEvent[];
  rows: { position: GridPosition; cells: GridCell[] }[];
};

/** When an assignment keeps the person busy: its item's times, or the whole event. */
function slotOf(event: GridEvent, itemId: string | null): { startsAt: Date; endsAt: Date } {
  const item = itemId ? event.items.find((i) => i.id === itemId) : undefined;
  return item ?? event;
}

/** Several warnings of one person, each kind once: overlapping wins over same day for a label. */
function mergeWarnings(lists: readonly AssignmentWarning[][]): AssignmentWarning[] {
  const overlapping = new Set<string>();
  const sameDay = new Set<string>();
  let unavailable: AssignmentWarning | null = null;
  for (const warning of lists.flat()) {
    if (warning.kind === "overlapping") warning.labels.forEach((l) => overlapping.add(l));
    else if (warning.kind === "same_day") warning.labels.forEach((l) => sameDay.add(l));
    else unavailable ??= warning;
  }
  const merged: AssignmentWarning[] = [];
  if (overlapping.size > 0) merged.push({ kind: "overlapping", labels: [...overlapping] });
  const onlySameDay = [...sameDay].filter((label) => !overlapping.has(label));
  if (onlySameDay.length > 0) merged.push({ kind: "same_day", labels: onlySameDay });
  if (unavailable) merged.push(unavailable);
  return merged;
}

/**
 * The month grid: one row per position (in the given order), one column per
 * event (by start), and in each cell the people assigned to that position
 * on that event, on any item or event-wide, each once with their combined
 * status, in name order. Declined people stay listed (with their status) but
 * get no warnings and don't fill the position. Warnings come from
 * `assignmentWarnings` with everyone's assignments of those days (`busy`)
 * and the unavailability. "Vaga aberta" when an item needs the position and
 * nobody fills it there (`programReadiness`'s rule). A cancelled event
 * shows who was there, with no warnings, open positions or targets.
 */
export function buildScheduleGrid(
  events: readonly GridEvent[],
  positions: readonly GridPosition[],
  assignments: readonly GridAssignment[],
  unavailability: readonly Unavailability[],
  busy: readonly (BusyAssignment & { label: string })[],
): ScheduleGrid {
  const columns = [...events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const byCell = Map.groupBy(assignments, (a) => `${a.eventId}|${a.positionId}`);

  const cell = (event: GridEvent, position: GridPosition): GridCell => {
    const here = byCell.get(`${event.id}|${position.id}`) ?? [];
    const cancelled = event.status === "cancelled";
    const serving = here.filter((a) => a.status !== "declined");

    const people = [...Map.groupBy(here, (a) => a.personId).values()]
      .map((own): GridPerson => {
        const first = own[0];
        const status = combinedStatus(own.map((a) => a.status));
        const warnings = cancelled
          ? []
          : mergeWarnings(
              own
                .filter((a) => a.status !== "declined")
                .map((a) =>
                  assignmentWarnings(
                    a.personId,
                    { eventId: event.id, positionId: position.id, ...slotOf(event, a.itemId) },
                    busy,
                    unavailability,
                  ),
                ),
            );
        return {
          personId: first.personId,
          personName: first.personName,
          personPhoto: first.personPhoto,
          status,
          assignmentIds: own.map((a) => a.id),
          warnings,
        };
      })
      .sort((a, b) => a.personName.localeCompare(b.personName, "pt-BR"));

    const needing = [...event.items]
      .filter((item) => item.neededPositionId === position.id)
      .sort((a, b) => a.position - b.position);
    const filled = (itemId: string) =>
      serving.some((a) => a.itemId === null || a.itemId === itemId);
    const firstOpen = needing.findIndex((item) => !filled(item.id));

    // The slots count people, whatever item they serve in.
    const slots = servesIn(position.serves, event) ? (position.slots ?? 0) : 0;
    const missing = cancelled
      ? 0
      : Math.max(
          slots - new Set(serving.map((a) => a.personId)).size,
          needing.filter((item) => !filled(item.id)).length,
          0,
        );

    return {
      eventId: event.id,
      positionId: position.id,
      people,
      open: missing > 0,
      missing,
      targets: cancelled
        ? []
        : [
            ...needing.map((item) => ({
              itemId: item.id,
              title: item.title,
              startsAt: item.startsAt,
              endsAt: item.endsAt,
            })),
            { itemId: null, title: t.assign.eventWide, startsAt: event.startsAt, endsAt: event.endsAt },
          ],
      defaultTarget: Math.max(firstOpen, 0),
    };
  };

  return {
    columns,
    rows: positions.map((position) => ({
      position,
      cells: columns.map((event) => cell(event, position)),
    })),
  };
}

/** The "Músicas" row of the Louvor grid, for one event. */
export type SongsStatus =
  | { kind: "cancelled" }
  /** No program items at all: "— sem programação". */
  | { kind: "no_program" }
  /** Nothing needs a song and none was chosen: "— nenhuma". */
  | { kind: "none" }
  /** Items that need a song and have none, in program order: "◷ falta Louvor 3". */
  | { kind: "missing"; titles: string[] }
  /** Every item that needs a song has one: "✓ 6 músicas". */
  | { kind: "ok"; count: number };

/** Where an event's songs stand, for the Louvor grid's "Músicas" row. */
export function songsStatus(event: Pick<GridEvent, "status" | "items">): SongsStatus {
  if (event.status === "cancelled") return { kind: "cancelled" };
  if (event.items.length === 0) return { kind: "no_program" };
  const items = [...event.items].sort((a, b) => a.position - b.position);
  const missing = items.filter((item) => item.needsSong && item.songCount === 0);
  if (missing.length > 0) return { kind: "missing", titles: missing.map((item) => item.title) };
  const count = items.reduce((sum, item) => sum + item.songCount, 0);
  return count === 0 ? { kind: "none" } : { kind: "ok", count };
}

/** "3 de 4": the items that need a song and already have one, or null when none needs. */
export function songsProgress(
  event: Pick<GridEvent, "status" | "items">,
): { done: number; total: number } | null {
  if (event.status === "cancelled") return null;
  const needing = event.items.filter((item) => item.needsSong);
  return needing.length === 0
    ? null
    : { done: needing.filter((item) => item.songCount > 0).length, total: needing.length };
}

/** The "Músicas" cell in pt-BR: "6 músicas", "falta Louvor 3", "faltam 2 itens"… */
export function songsStatusLabel(status: SongsStatus): string {
  const { songsRow } = t.schedule;
  switch (status.kind) {
    case "cancelled":
      return songsRow.cancelled;
    case "no_program":
      return songsRow.noProgram;
    case "none":
      return songsRow.none;
    case "missing":
      return status.titles.length === 1
        ? songsRow.missingOne(status.titles[0])
        : songsRow.missingMany(status.titles.length);
    case "ok":
      return songsRow.ok(status.count);
  }
}

/** A Saturday's mark in the Louvor year: Completa · Falta gente · Falta música · Rascunho · Cancelada · Sem celebração. */
export type WorshipMark =
  | "complete"
  | "missing_people"
  | "missing_songs"
  | "draft"
  | "cancelled"
  | "none";

/**
 * A celebration's mark for the Louvor area, in the order a Louvor leader
 * works: Cancelada; else Falta gente (nobody of Louvor serving, declined
 * left out); else Falta música (`songsStatus` missing); else Rascunho (not
 * published); else Completa.
 */
export function worshipMark(
  event: Pick<GridEvent, "status" | "items" | "publishedAt">,
  worshipTeamSize: number,
): WorshipMark {
  if (event.status === "cancelled") return "cancelled";
  if (worshipTeamSize === 0) return "missing_people";
  if (songsStatus(event).kind === "missing") return "missing_songs";
  if (event.publishedAt === null) return "draft";
  return "complete";
}

/** The marks a Mídia e Comunicação year uses (it has no songs and no draft of its own). */
export type MediaMark = Extract<WorshipMark, "complete" | "missing_people" | "cancelled" | "none">;

/**
 * An event's mark for the Mídia e Comunicação year: Cancelada; else Falta
 * gente when nobody of Mídia serves (declined left out); else Completa.
 */
export function mediaMark(event: Pick<GridEvent, "status">, mediaTeamSize: number): MediaMark {
  if (event.status === "cancelled") return "cancelled";
  return mediaTeamSize === 0 ? "missing_people" : "complete";
}

/** One month of the Louvor year overview. */
export type OverviewMonth<E> = {
  /** "2026-10" */
  month: string;
  /** Every Saturday, plus any other day with a celebration, by date. */
  days: { day: LocalDate; event: E | null; mark: WorshipMark }[];
};

/**
 * The Louvor year (Ano): 12 months, each with one mark per Saturday (its
 * celebration's mark, or "none" when that Saturday has none) and one per
 * celebration on another day, by date; two celebrations on one day are two
 * marks. Only what falls in `year` (São Paulo dates).
 */
export function yearOverview<E extends { startsAt: Date }>(
  year: number,
  celebrations: readonly E[],
  markOf: (event: E) => WorshipMark,
): OverviewMonth<E>[] {
  const byDay = Map.groupBy(celebrations, (event) => localDayKey(event.startsAt));
  const saturdays = fixedDates(6, `${year}-01-01`, `${year}-12-31`);
  const days = [...new Set([...saturdays, ...byDay.keys()])]
    .filter((day) => day.startsWith(`${year}-`))
    .sort();

  const months = new Map(
    monthsOf(year).map((month): [string, OverviewMonth<E>] => [month, { month, days: [] }]),
  );
  for (const day of days) {
    const month = months.get(day.slice(0, 7));
    if (!month) continue;
    const events = [...(byDay.get(day) ?? [])].sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    );
    if (events.length === 0) month.days.push({ day, event: null, mark: "none" });
    for (const event of events) month.days.push({ day, event, mark: markOf(event) });
  }
  return [...months.values()];
}

/**
 * The month's schedule as a WhatsApp message (`*text*` shows bold): the
 * heading, then each event by date (its title after the date when it isn't
 * a celebration), one line per position with the people serving (declined
 * left out, "a definir" when nobody), "Cancelada" for a cancelled one, and
 * the link to confirm.
 */
export function buildMonthWhatsAppText(
  heading: string,
  grid: ScheduleGrid,
  confirmUrl: string,
): string {
  const { whatsappMonth } = t.schedule;
  const lines = [`*${heading}*`];
  grid.columns.forEach((event, column) => {
    const date = formatDateLong(event.startsAt);
    lines.push("", `*${event.isWorship ? date : `${date} · ${event.title}`}*`);
    if (event.status === "cancelled") {
      lines.push(whatsappMonth.cancelled(event.cancelReason));
      return;
    }
    for (const { position, cells } of grid.rows) {
      const names = cells[column].people
        .filter((person) => person.status !== "declined")
        .map((person) => person.personName);
      lines.push(`${position.name}: ${names.length > 0 ? names.join(", ") : whatsappMonth.toDecide}`);
    }
  });
  lines.push("", t.whatsapp.confirmInApp(confirmUrl));
  return lines.join("\n");
}
