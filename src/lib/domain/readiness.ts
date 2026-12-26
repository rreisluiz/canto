import { t } from "@/i18n/pt-BR";
import { joinNames } from "./people";
import type { AssignmentStatus, EventStatus } from "./types";

/** What readiness needs from a program item. */
export type ReadinessItem = {
  id: string;
  position: number;
  title: string;
  needsSong: boolean;
  neededPositionId: string | null;
};

/** What readiness needs from an assignment; `itemId` null = event-wide. */
export type ReadinessAssignment = {
  itemId: string | null;
  positionId: string;
  personId: string;
  personName: string;
  status: AssignmentStatus;
};

/** One line of "Falta para sábado". */
export type ReadinessIssue =
  | { kind: "missing_song"; itemId: string; itemTitle: string }
  | { kind: "open_position"; itemId: string; itemTitle: string; positionId: string }
  | { kind: "pending_answer"; personId: string; personName: string }
  | { kind: "unpublished" };

/**
 * What is still missing before the event ("Falta para sábado"). In program
 * order: an item that needs a song and has none (a free-title song counts),
 * and an item whose needed position has nobody who hasn't declined, on the
 * item or event-wide. Then each person with a pending answer, once, by name.
 * Last, a program not published yet. A cancelled event needs nothing.
 */
export function programReadiness(
  event: { status: EventStatus; programPublishedAt: Date | null },
  items: readonly ReadinessItem[],
  songs: readonly { itemId: string }[],
  assignments: readonly ReadinessAssignment[],
): ReadinessIssue[] {
  if (event.status === "cancelled") return [];

  const itemsWithSongs = new Set(songs.map((song) => song.itemId));
  const isFilled = (item: ReadinessItem, positionId: string) =>
    assignments.some(
      (a) =>
        a.positionId === positionId &&
        a.status !== "declined" &&
        (a.itemId === null || a.itemId === item.id),
    );

  const issues: ReadinessIssue[] = [];
  for (const item of [...items].sort((a, b) => a.position - b.position)) {
    if (item.needsSong && !itemsWithSongs.has(item.id)) {
      issues.push({ kind: "missing_song", itemId: item.id, itemTitle: item.title });
    }
    if (item.neededPositionId !== null && !isFilled(item, item.neededPositionId)) {
      issues.push({
        kind: "open_position",
        itemId: item.id,
        itemTitle: item.title,
        positionId: item.neededPositionId,
      });
    }
  }

  const pending = new Map<string, string>(); // person id → name, once each
  for (const a of assignments) if (a.status === "pending") pending.set(a.personId, a.personName);
  const byName = [...pending].sort(([, a], [, b]) => a.localeCompare(b, "pt-BR"));
  for (const [personId, personName] of byName) {
    issues.push({ kind: "pending_answer", personId, personName });
  }

  if (event.programPublishedAt === null) issues.push({ kind: "unpublished" });
  return issues;
}

/** A readiness line in pt-BR: "Louvor 3 sem música", "Rennan ainda não confirmou"… */
export function readinessLabel(issue: ReadinessIssue): string {
  switch (issue.kind) {
    case "missing_song":
      return t.readiness.missingSong(issue.itemTitle);
    case "open_position":
      return t.readiness.openPosition(issue.itemTitle);
    case "pending_answer":
      return t.readiness.pendingAnswer(issue.personName);
    case "unpublished":
      return t.readiness.unpublished;
  }
}

/** A badge of the Programação list. */
export type ReadinessBadge = "draft" | "missing_song" | "open_position";

/**
 * The Programação list's badges for an event's readiness issues, each once,
 * in this order: Rascunho, Falta música, Vaga aberta. Pending answers have
 * no badge there (they show in the editor).
 */
export function readinessBadges(issues: readonly ReadinessIssue[]): ReadinessBadge[] {
  const kinds = new Set(issues.map((issue) => issue.kind));
  const badges: ReadinessBadge[] = [];
  if (kinds.has("unpublished")) badges.push("draft");
  if (kinds.has("missing_song")) badges.push("missing_song");
  if (kinds.has("open_position")) badges.push("open_position");
  return badges;
}

/** One line of "Conferência do sábado" and of "Antes de publicar". */
export type DayPoint =
  | { kind: "song"; ok: false; itemId: string; itemTitle: string }
  | { kind: "songs"; ok: true }
  | {
      kind: "vacancy";
      ok: false;
      ministryId: string;
      ministryName: string;
      /** The first one, to open Escalar on. */
      positionId: string;
      positions: string[];
    }
  | { kind: "teams"; ok: true }
  | { kind: "theme"; ok: boolean; theme: string | null };

/**
 * What a leader checks before publishing: an item that needs a song and has
 * none, a position with nobody (its slots, or an item that needs it), and on
 * a celebration the theme. Points, never a block: publishing stays allowed.
 */
export function dayPoints(
  isWorship: boolean,
  items: readonly { id: string; title: string; missingSong: boolean; needsSong: boolean }[],
  vacancies: readonly { positionId: string; positionName: string; ministryId: string; ministryName: string; missing: number }[],
  theme: string | null,
): DayPoint[] {
  const songs = items.filter((item) => item.missingSong);
  const open = vacancies.filter((v) => v.missing > 0);
  return [
    ...songs.map((item): DayPoint => ({ kind: "song", ok: false, itemId: item.id, itemTitle: item.title })),
    // One point per ministry: it is one leader who solves it.
    ...[...Map.groupBy(open, (v) => v.ministryId).values()].map(
      (own): DayPoint => ({
        kind: "vacancy",
        ok: false,
        ministryId: own[0].ministryId,
        ministryName: own[0].ministryName,
        positionId: own[0].positionId,
        positions: own.map((v) => v.positionName),
      }),
    ),
    ...(isWorship && !theme ? [{ kind: "theme", ok: false, theme } satisfies DayPoint] : []),
    ...(songs.length === 0 && items.some((item) => item.needsSong) ? [{ kind: "songs", ok: true } satisfies DayPoint] : []),
    ...(open.length === 0 && vacancies.length > 0 ? [{ kind: "teams", ok: true } satisfies DayPoint] : []),
    ...(isWorship && theme ? [{ kind: "theme", ok: true, theme } satisfies DayPoint] : []),
  ];
}

export function dayPointLabel(point: DayPoint): string {
  const { points } = t.saturday;
  switch (point.kind) {
    case "song":
      return points.song(point.itemTitle);
    case "songs":
      return points.songsOk;
    case "vacancy":
      return points.vacancy(point.ministryName, joinNames(point.positions.map((name) => name.toLowerCase())));
    case "teams":
      return points.teamsOk;
    case "theme":
      return point.theme ? points.themeOk(point.theme) : points.themeOpen;
  }
}
