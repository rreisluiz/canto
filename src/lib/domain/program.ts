import { atLocalDateTime, localDayKey } from "./time";
import type {
  ItemMoment,
  LocalTime,
  NewProgramItem,
  ProgramItemTimes,
  TemplateItem,
  TimedProgramItem,
} from "./types";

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

const MINUTE = 60_000;

/**
 * A new event's program from its template: each item starts its offset
 * after the event start and ends after its duration (none = until the next
 * item). Positions become 1…n in template order; title, type, visibility,
 * description, needed position and needs-song are copied.
 */
export function instantiateTemplate(
  templateItems: readonly TemplateItem[],
  eventStartsAt: Date,
): NewProgramItem[] {
  return [...templateItems].sort(byPosition).map((item, i) => {
    const startsAt = new Date(eventStartsAt.getTime() + item.offsetMinutes * MINUTE);
    return {
      position: i + 1,
      startsAt,
      endsAt:
        item.durationMinutes === null
          ? null
          : new Date(startsAt.getTime() + item.durationMinutes * MINUTE),
      title: item.title,
      typeId: item.typeId,
      visibility: item.visibility,
      description: item.description,
      neededPositionId: item.neededPositionId,
      needsSong: item.needsSong,
    };
  });
}

/**
 * An item's times from the editor's "Início" and optional "Fim" ("10:20",
 * 24h), on the São Paulo day of its event. Null when a time is not valid or
 * the end is not after the start.
 */
export function itemTimesOnDay(
  eventStartsAt: Date,
  start: LocalTime,
  end: LocalTime | null,
): { startsAt: Date; endsAt: Date | null } | null {
  const day = localDayKey(eventStartsAt);
  const startsAt = atLocalDateTime(day, start);
  const endsAt = end === null ? null : atLocalDateTime(day, end);
  if (!startsAt || (end !== null && (!endsAt || endsAt <= startsAt))) return null;
  return { startsAt, endsAt };
}

/**
 * Where a new item goes in the program (0 = first): right after the last
 * item, in program order, that starts at or before it. An item at the same
 * time as another goes after it.
 */
export function insertionIndex(
  items: readonly { position: number; startsAt: Date }[],
  startsAt: Date,
): number {
  const ordered = [...items].sort(byPosition);
  return ordered.findLastIndex((item) => item.startsAt <= startsAt) + 1;
}

/**
 * The program's order after ↑ (`up`) or ↓ (`down`) on one item: it swaps
 * places with its neighbour; times don't change. Null when it is already
 * first (up) or last (down), or not in the list.
 */
export function moveInOrder(
  ids: readonly string[],
  id: string,
  direction: "up" | "down",
): string[] | null {
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return null;
  const order = [...ids];
  [order[from], order[to]] = [order[to], order[from]];
  return order;
}

/**
 * Items that start before the item above them, in program order: after ↑ ↓
 * or a new time the order and the times can disagree, and the editor says
 * so ("Horário antes do item anterior"). The same time is fine.
 */
export function timesOutOfOrder<T extends { id: string; position: number; startsAt: Date }>(
  items: readonly T[],
): Set<string> {
  const ordered = [...items].sort(byPosition);
  return new Set(
    ordered.filter((item, i) => i > 0 && item.startsAt < ordered[i - 1].startsAt).map((item) => item.id),
  );
}
