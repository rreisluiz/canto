import { currentAndNext } from "./program";
import { localDayKey } from "./time";
import type { TimedProgramItem } from "./types";

// The celebration as it really goes. The plan says when each item should
// start; `starts` says when somebody tapped "Começar o próximo". From the first
// tap on, the taps decide what is on now, and the plan only gives the lengths.

const MINUTE = 60_000;

type LiveItem = TimedProgramItem & { id: string };

export type LiveState<T> = {
  /**
   * `other-day`: nothing to follow yet. `before`: the first item, or one after
   * a pause, is still to come. `on`: an item is running. `over`: all done.
   */
  phase: "other-day" | "before" | "on" | "over";
  current: T | null;
  next: T | null;
  /** When what runs now started; null while nothing runs. */
  from: Date | null;
  /** What the countdown counts to: the end of what runs, or the next start. */
  to: Date | null;
  /** When the next item should really start, at the present pace. */
  nextAt: Date | null;
  /** Whole minutes behind the plan (negative = ahead); null when nobody taps. */
  delay: number | null;
};

/**
 * Where the program is at `now`. Taps of another day don't count: a rehearsal
 * on Thursday works, and doesn't disturb the Saturday. Expects items from
 * `itemEndTimes`.
 */
export function liveState<T extends LiveItem>(
  items: readonly T[],
  starts: ReadonlyMap<string, Date>,
  now: Date,
): LiveState<T> {
  const ordered = [...items].sort((a, b) => a.position - b.position);
  const nothing = { current: null, next: null, from: null, to: null, nextAt: null, delay: null };
  const first = ordered[0];
  if (!first) return { phase: "over", ...nothing };
  const today = localDayKey(now);

  let at = -1;
  let from = new Date(0);
  ordered.forEach((item, i) => {
    const start = starts.get(item.id);
    if (start && localDayKey(start) === today && start >= from) {
      at = i;
      from = start;
    }
  });

  if (at >= 0) {
    const current = ordered[at];
    const next = ordered[at + 1] ?? null;
    const length = Math.max(0, current.effectiveEndsAt.getTime() - current.startsAt.getTime());
    // "Fim da celebração" and the like: a last item that is only a moment.
    if (!next && length === 0) return { phase: "over", ...nothing };
    const to = new Date(from.getTime() + length);
    const slot = next ? Math.max(0, next.startsAt.getTime() - current.startsAt.getTime()) : length;
    const ready = new Date(Math.max(now.getTime(), from.getTime() + slot));
    const planned = next?.startsAt ?? current.effectiveEndsAt;
    return {
      phase: "on",
      current,
      next,
      from,
      to,
      nextAt: next && ready,
      delay:
        localDayKey(first.startsAt) === today
          ? Math.trunc((ready.getTime() - planned.getTime()) / MINUTE) + 0
          : null,
    };
  }

  if (localDayKey(first.startsAt) !== today) return { phase: "other-day", ...nothing, next: first, nextAt: first.startsAt };
  const { current, next } = currentAndNext(ordered, now);
  const nextAt = next?.startsAt ?? null;
  if (current)
    return { phase: "on", current, next, from: current.startsAt, to: current.effectiveEndsAt, nextAt, delay: null };
  if (next) return { phase: "before", ...nothing, next, to: nextAt, nextAt };
  return { phase: "over", ...nothing };
}

/** How near the end is: what the countdown's color says. */
export type Urgency = "calm" | "ending" | "late";

/** "06:16" until `to`; past it, "+01:20" and `late`. The last minute is `ending`. */
export function countdown(to: Date, now: Date): { text: string; urgency: Urgency } {
  const left = to.getTime() - now.getTime();
  const late = left <= -1000;
  // Rounded so that 00:00 shows only when the time is really up.
  const seconds = late ? Math.floor(-left / 1000) : Math.max(0, Math.ceil(left / 1000));
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    text: `${late ? "+" : ""}${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`,
    urgency: late ? "late" : seconds <= 60 ? "ending" : "calm",
  };
}
