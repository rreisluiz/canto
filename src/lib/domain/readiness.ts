import { t } from "@/i18n/pt-BR";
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
