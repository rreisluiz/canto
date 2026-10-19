import type { Access } from "./access";
import { t } from "@/i18n/pt-BR";

/**
 * Whether I may delete an event ("Excluir") and how to ask:
 * - `allowed`: the plain question;
 * - `admin_only`: I'm the admin and the event started or has answered
 *   escalas, so the question says so (the answered count in bold);
 * - `fixed`: a fixed celebration, never deleted (offer Cancelar);
 * - `not_allowed`: no Excluir for me, and why.
 */
export type DeleteVerdict =
  | { kind: "allowed" }
  | { kind: "admin_only"; started: boolean; answered: number }
  | { kind: "fixed" }
  | { kind: "not_allowed"; reason: "not_organizer" | "started" | "answered" };

/** What the delete rule needs from an event. */
export type DeletableEvent = {
  organizerId: string | null;
  startsAt: Date;
  /** Made from a fixed schedule (`events.fixed_schedule_id`). */
  fixed: boolean;
};

/**
 * The delete rule, the same as RLS on `events`: never a fixed celebration;
 * its organizer while it hasn't started (`startsAt` after `now`) and nobody
 * confirmed or declined an escala (`answeredCount`); the admin always.
 */
export function canDeleteEvent(
  viewer: Pick<Access, "personId" | "isAdmin">,
  event: DeletableEvent,
  answeredCount: number,
  now: Date,
): DeleteVerdict {
  if (event.fixed) return { kind: "fixed" };
  const organizer = event.organizerId !== null && event.organizerId === viewer.personId;
  if (!viewer.isAdmin && !organizer) return { kind: "not_allowed", reason: "not_organizer" };

  const started = event.startsAt.getTime() <= now.getTime();
  if (!started && answeredCount === 0) return { kind: "allowed" };
  if (viewer.isAdmin) return { kind: "admin_only", started, answered: answeredCount };
  return { kind: "not_allowed", reason: started ? "started" : "answered" };
}

/** True when the verdict lets me delete (with the plain or the admin's question). */
export function mayDelete(verdict: DeleteVerdict): boolean {
  return verdict.kind === "allowed" || verdict.kind === "admin_only";
}

/**
 * The verdict for several events at once ("Este e os seguintes"): the worst
 * one wins, in this order: fixed, not allowed (the first reason), admin
 * only (started if any started, the answers added up), allowed. No events:
 * not allowed.
 */
export function scopeDeleteVerdict(verdicts: readonly DeleteVerdict[]): DeleteVerdict {
  if (verdicts.length === 0) return { kind: "not_allowed", reason: "not_organizer" };
  const fixed = verdicts.find((v) => v.kind === "fixed");
  if (fixed) return fixed;
  const refused = verdicts.find((v) => v.kind === "not_allowed");
  if (refused) return refused;
  const adminOnly = verdicts.filter((v) => v.kind === "admin_only");
  if (adminOnly.length === 0) return { kind: "allowed" };
  return {
    kind: "admin_only",
    started: adminOnly.some((v) => v.started),
    answered: adminOnly.reduce((sum, v) => sum + v.answered, 0),
  };
}

/** What a delete takes with it, over every event in scope. */
export type DeletionCounts = {
  events: number;
  items: number;
  songs: number;
  assignments: number;
  /** Escalas confirmed or declined, part of `assignments`. */
  answered: number;
  guests: number;
};

/** A piece of the summary; `strong` is the answered count (bold for the admin). */
export type SummaryPart = { text: string; strong?: boolean };

/**
 * The loss of a delete, in pieces: "Serão excluídos: ", "16 itens da
 * programação", ", ", "4 músicas", " e ", "7 escalas", " (", "2 já
 * respondidas" (strong), ")", ".". One event names no "1 evento" (the
 * question names it); zero counts are left out; the verb agrees ("Será
 * excluído: 1 item…", "Serão excluídas: 4 músicas…"). Nothing under it:
 * "Só o evento é excluído."
 */
export function deletionSummaryParts(counts: DeletionCounts): SummaryPart[] {
  const words = t.deleteEvent.summary;
  const entries = [
    { key: "events", count: counts.events > 1 ? counts.events : 0, noun: words.events, masculine: true },
    { key: "items", count: counts.items, noun: words.items, masculine: true },
    { key: "songs", count: counts.songs, noun: words.songs, masculine: false },
    { key: "assignments", count: counts.assignments, noun: words.assignments, masculine: false },
    { key: "guests", count: counts.guests, noun: words.guests, masculine: true },
  ].filter((entry) => entry.count > 0);
  if (entries.length === 0) return [{ text: words.nothingElse }];

  const plural = entries.length > 1 || entries[0].count > 1;
  const masculine = entries.some((entry) => entry.masculine);
  const parts: SummaryPart[] = [{ text: words.intro(plural, masculine) }];
  entries.forEach((entry, i) => {
    if (i > 0) parts.push({ text: i === entries.length - 1 ? ` ${words.and} ` : ", " });
    parts.push({ text: entry.noun(entry.count) });
    if (entry.key === "assignments" && counts.answered > 0) {
      parts.push(
        { text: " (" },
        { text: words.answered(counts.answered, counts.answered === entry.count), strong: true },
        { text: ")" },
      );
    }
  });
  parts.push({ text: "." });
  return parts;
}

/**
 * The loss of a delete as one line: "Serão excluídos: 16 itens da
 * programação, 4 músicas e 7 escalas (2 já respondidas)."
 */
export function deletionSummary(counts: DeletionCounts): string {
  return deletionSummaryParts(counts)
    .map((part) => part.text)
    .join("");
}
