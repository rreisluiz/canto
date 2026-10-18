import { areIntervalsOverlapping } from "date-fns";
import { localDayKey } from "./time";
import type { BusyAssignment, Unavailability } from "./types";

/** "Já escalado neste dia" (same_day) or, stronger, "Horários coincidem" (overlapping). */
export type OverloadLevel = "none" | "same_day" | "overlapping";

/** Where someone would serve: the event, the position and when they are busy. */
export type AssignmentSlot = Pick<BusyAssignment, "eventId" | "positionId" | "startsAt" | "endsAt">;

/**
 * The overload warning (it never blocks): the person's other assignments on
 * the same São Paulo day, by start, each marked when its time overlaps the
 * slot (touching times don't). "overlapping" when any overlaps, else
 * "same_day" when there is any. Ignores declined assignments, cancelled
 * events, and the same position on the same event: that is one job (e.g.
 * Teclado for the whole event and on Ambientação), and it also skips the
 * slot's own assignment.
 */
export function checkOverload<A extends BusyAssignment>(
  personId: string,
  slot: AssignmentSlot,
  assignments: readonly A[],
): { level: OverloadLevel; clashes: (A & { overlaps: boolean })[] } {
  const day = localDayKey(slot.startsAt);
  const clashes = assignments
    .filter(
      (a) =>
        a.personId === personId &&
        a.status !== "declined" &&
        a.eventStatus === "scheduled" &&
        !(a.eventId === slot.eventId && a.positionId === slot.positionId) &&
        localDayKey(a.startsAt) === day,
    )
    .map((a) => ({
      ...a,
      overlaps: areIntervalsOverlapping(
        { start: slot.startsAt, end: slot.endsAt },
        { start: a.startsAt, end: a.endsAt },
      ),
    }))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  let level: OverloadLevel = "none";
  if (clashes.some((clash) => clash.overlaps)) level = "overlapping";
  else if (clashes.length > 0) level = "same_day";
  return { level, clashes };
}

/**
 * The person's unavailability that covers the São Paulo day of the event
 * (first and last days count), for "Indisponível de 20 a 27 out"; null when
 * they are free. A warning only, like overload.
 */
export function checkUnavailable<U extends Unavailability>(
  personId: string,
  eventStartsAt: Date,
  rows: readonly U[],
): U | null {
  const day = localDayKey(eventStartsAt);
  return (
    rows.find((row) => row.personId === personId && row.startsOn <= day && day <= row.endsOn) ??
    null
  );
}
