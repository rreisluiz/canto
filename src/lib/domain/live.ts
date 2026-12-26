import { currentAndNext } from "./program";
import { localDayKey } from "./time";
import type { TimedProgramItem } from "./types";

// The celebration as it really goes. The plan says when each item should
// start; `starts` says when somebody tapped "Começar o próximo". From the first
// tap on, the taps decide what is on now, and the plan only gives the lengths.

const MINUTE = 60_000;

type LiveItem = TimedProgramItem & { id: string };

/** A quick change made on the live screen; the plan itself stays as it is. */
export type Adjustment = {
  /** The item's length for today; null = as planned. */
  minutes: number | null;
  skipped: boolean;
  at: Date;
};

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
  /** When what runs, and each item still to come, should start. */
  times: ReadonlyMap<string, Date>;
  /** When the program should end at the present pace, and how far from the plan. */
  end: { at: Date; delay: number } | null;
};

/** Changes of another day don't count, as the taps don't. */
export function adjustmentsOfToday(
  adjustments: ReadonlyMap<string, Adjustment>,
  now: Date,
): ReadonlyMap<string, Adjustment> {
  const today = localDayKey(now);
  return new Map([...adjustments].filter(([, change]) => localDayKey(change.at) === today));
}

export const plannedMinutes = (item: LiveItem) =>
  Math.max(0, Math.round((item.effectiveEndsAt.getTime() - item.startsAt.getTime()) / MINUTE));

/** How long an item takes today, in minutes. */
export const minutesToday = (item: LiveItem, change: Adjustment | undefined) =>
  change?.minutes ?? plannedMinutes(item);

/** The length that brings the end back to the plan, never under a minute. */
export const minutesToRecover = (minutes: number, late: number) =>
  Math.max(1, minutes - Math.max(0, late));

/**
 * Where the program is at `now`. Taps and changes of another day don't count: a
 * rehearsal on Thursday works, and doesn't disturb the Saturday. Expects items
 * from `itemEndTimes`.
 */
export function liveState<T extends LiveItem>(
  items: readonly T[],
  starts: ReadonlyMap<string, Date>,
  now: Date,
  adjustments: ReadonlyMap<string, Adjustment> = new Map(),
): LiveState<T> {
  const planned = [...items].sort((a, b) => a.position - b.position);
  const nothing = {
    current: null,
    next: null,
    from: null,
    to: null,
    nextAt: null,
    delay: null,
    times: new Map<string, Date>(),
    end: null,
  };
  const first = planned[0];
  if (!first) return { phase: "over", ...nothing };
  const today = localDayKey(now);
  const itsDay = localDayKey(first.startsAt) === today;
  const changes = adjustmentsOfToday(adjustments, now);

  let tapped: T | null = null;
  let from = new Date(0);
  for (const item of planned) {
    const start = starts.get(item.id);
    if (start && localDayKey(start) === today && start >= from) {
      tapped = item;
      from = start;
    }
  }

  // What was planned to follow each item, with the pause between them.
  const pauseAfter = new Map(
    planned.map((item, i) => [
      item.id,
      (planned[i + 1]?.startsAt.getTime() ?? item.effectiveEndsAt.getTime()) - item.effectiveEndsAt.getTime(),
    ]),
  );
  const length = (item: T) => {
    const minutes = changes.get(item.id)?.minutes;
    return minutes == null
      ? Math.max(0, item.effectiveEndsAt.getTime() - item.startsAt.getTime())
      : minutes * MINUTE;
  };
  const slot = (item: T) => Math.max(0, length(item) + (pauseAfter.get(item.id) ?? 0));
  // What was already started is not left out, whatever was said before.
  const ordered = planned.filter((item) => item === tapped || !changes.get(item.id)?.skipped);
  if (ordered.length === 0) return { phase: "over", ...nothing };

  const planEnd = planned[planned.length - 1].effectiveEndsAt;
  /** The items from `index` on, one after the other, the first of them at `start`. */
  const follow = (index: number, start: Date) => {
    const times = new Map<string, Date>();
    let at = start.getTime();
    let end = at;
    for (const item of ordered.slice(index)) {
      times.set(item.id, new Date(at));
      end = at + length(item);
      at += slot(item);
    }
    return { times, end: new Date(end) };
  };
  // Counted between the two clock times, as they are read on the screen.
  const clockMinute = (date: Date) => Math.floor(date.getTime() / MINUTE);
  const endOf = (at: Date) => (itsDay ? { at, delay: clockMinute(at) - clockMinute(planEnd) } : null);

  if (tapped) {
    const at = ordered.indexOf(tapped);
    const next = ordered[at + 1] ?? null;
    // "Fim da celebração" and the like: a last item that is only a moment.
    if (!next && length(tapped) === 0) return { phase: "over", ...nothing };
    const ready = new Date(Math.max(now.getTime(), from.getTime() + slot(tapped)));
    const rest = next ? follow(at + 1, ready) : { times: new Map<string, Date>(), end: ready };
    return {
      phase: "on",
      current: tapped,
      next,
      from,
      to: new Date(from.getTime() + length(tapped)),
      nextAt: next && ready,
      delay: itsDay
        ? Math.trunc((ready.getTime() - (next?.startsAt ?? tapped.effectiveEndsAt).getTime()) / MINUTE) + 0
        : null,
      times: new Map([[tapped.id, from], ...rest.times]),
      end: endOf(rest.end),
    };
  }

  if (!itsDay)
    return { phase: "other-day", ...nothing, next: ordered[0], nextAt: ordered[0].startsAt };
  const { times, end } = follow(0, first.startsAt);
  const timed = ordered.map((item, position) => {
    const startsAt = times.get(item.id) ?? item.startsAt;
    const effectiveEndsAt = new Date(startsAt.getTime() + length(item));
    return { item, position, startsAt, endsAt: effectiveEndsAt, effectiveEndsAt };
  });
  const { current, next } = currentAndNext(timed, now);
  const shared = { next: next?.item ?? null, nextAt: next?.startsAt ?? null, delay: null, times, end: endOf(end) };
  if (current)
    return { phase: "on", current: current.item, from: current.startsAt, to: current.effectiveEndsAt, ...shared };
  if (next) return { phase: "before", current: null, from: null, to: next.startsAt, ...shared };
  return { phase: "over", ...nothing };
}

/**
 * What the stage's TV shows: until the program begins, only how long is left,
 * because who comes early sees that screen and the team's preparation isn't for
 * them. A moment of the program started before its time shows, since it began.
 */
export function stageState<T extends LiveItem>(
  state: LiveState<T>,
  items: readonly T[],
  programStartsAt: Date,
  now: Date,
): LiveState<T> {
  const waiting =
    now < programStartsAt &&
    localDayKey(now) === localDayKey(programStartsAt) &&
    (state.phase === "before" || state.phase === "on") &&
    !(state.current && state.current.startsAt >= programStartsAt);
  if (!waiting) return state;
  const opening = [...items]
    .sort((a, b) => a.position - b.position)
    .find((item) => item.startsAt >= programStartsAt && state.times.has(item.id));
  return {
    ...state,
    phase: "before",
    current: null,
    next: opening ?? null,
    from: null,
    to: programStartsAt,
    nextAt: programStartsAt,
  };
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
