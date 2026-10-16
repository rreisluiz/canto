import { localDayKey } from "./time";
import type { ItemMoment, ProgramItemTimes, TimedProgramItem } from "./types";

const byPosition = (a: { position: number }, b: { position: number }) =>
  a.position - b.position;

/**
 * Adds each item's effective end: its own `endsAt`, else the next item's start.
 * The last item without an end lasts until the event ends; with no event end
 * it is only a moment (ends at its start). Returns the items in program order.
 */
export function itemEndTimes<T extends ProgramItemTimes>(
  items: readonly T[],
  eventEndsAt?: Date | null,
): (T & { effectiveEndsAt: Date })[] {
  const ordered = [...items].sort(byPosition);
  return ordered.map((item, i) => ({
    ...item,
    effectiveEndsAt:
      item.endsAt ?? ordered[i + 1]?.startsAt ?? eventEndsAt ?? item.startsAt,
  }));
}

/**
 * "Agora" is the item running at `now` (its start counts, its end does not);
 * when items overlap, the one that started last wins. "A seguir" is the first
 * item that starts after `now`. Expects items from `itemEndTimes`.
 */
export function currentAndNext<T extends TimedProgramItem>(
  items: readonly T[],
  now: Date,
): { current: T | null; next: T | null } {
  const ordered = [...items].sort(byPosition);
  const time = now.getTime();
  const current =
    ordered.findLast(
      (item) =>
        item.startsAt.getTime() <= time && time < item.effectiveEndsAt.getTime(),
    ) ?? null;
  const next = ordered.find((item) => item.startsAt.getTime() > time) ?? null;
  return { current, next };
}

/**
 * Marks the program for the timeline. On the event's own day (São Paulo date)
 * the running item is "now", the next one "next" and items that already ended
 * "past"; the others have no moment. On any other day no item has a moment,
 * so a celebration next week doesn't show "A seguir". Expects items from
 * `itemEndTimes`; returns them in program order.
 */
export function programMoments<T extends TimedProgramItem>(
  items: readonly T[],
  now: Date,
  eventStartsAt: Date,
): (T & { moment: ItemMoment | null })[] {
  const ordered = [...items].sort(byPosition);
  if (localDayKey(now) !== localDayKey(eventStartsAt)) {
    return ordered.map((item) => ({ ...item, moment: null }));
  }
  const { current, next } = currentAndNext(ordered, now);
  const momentOf = (item: T): ItemMoment | null => {
    if (item === current) return "now";
    if (item === next) return "next";
    return item.effectiveEndsAt.getTime() <= now.getTime() ? "past" : null;
  };
  return ordered.map((item) => ({ ...item, moment: momentOf(item) }));
}

/**
 * The day's setlist: every song of the program (free-title entries included),
 * in program order and then song order inside each item, numbered from 1.
 */
export function deriveSetlist<
  I extends { position: number; songs: readonly { position: number }[] },
>(items: readonly I[]): { number: number; item: I; song: I["songs"][number] }[] {
  return [...items]
    .sort(byPosition)
    .flatMap((item) => [...item.songs].sort(byPosition).map((song) => ({ item, song })))
    .map((entry, i) => ({ number: i + 1, ...entry }));
}
