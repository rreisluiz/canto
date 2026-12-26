"use client";

import { useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { dayPhase, minutesUntil, passedPart, programMoments } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import type { TimedProgramItem } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// The celebration while it happens. The clock moves everything here: what has
// passed fills with gold, what is on now flows, and the next item takes over
// by itself (docs/DESIGN.md, "The celebration in motion").

const REFRESH_MS = 30_000;

/**
 * The time to mark "Agora" with. It starts at the server's time, so the first
 * render in the browser matches the server's HTML; when `live`, it then
 * follows the device clock every 30 s and when the screen wakes up.
 */
export function useClock(serverNow: Date, live: boolean): Date {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [live]);
  return now;
}

type Moment = "past" | "now" | "next" | null;

/**
 * The line and the dot of one item. The line to the next item fills with gold
 * as the item passes; the running one carries a light that keeps flowing.
 */
export function Rail({
  moment,
  passed,
  last,
}: {
  moment: Moment;
  /** 0 to 1: how much of the way to the next item has gone. */
  passed: number;
  last: boolean;
}) {
  const current = moment === "now";
  return (
    <span aria-hidden className="relative flex justify-center">
      {!last && (
        <span className="absolute top-4 -bottom-7 w-[3px] overflow-hidden rounded-full bg-line print:hidden">
          <span
            className="rail-fill absolute inset-0 origin-top bg-gold"
            style={{ transform: `scaleY(${passed})` }}
          />
          {current && <span className="rail-flow absolute inset-x-0 top-0 h-1/3" />}
        </span>
      )}
      <span
        className={cn(
          "relative mt-[9px] size-3 rounded-full bg-primary transition-[background-color,width,height,margin] duration-500 ease-soft",
          moment === "past" && "bg-gold",
          current && "mt-[6px] size-[18px] animate-soft-pulse bg-gold",
        )}
      />
    </span>
  );
}

/** Each item's moment and how far its line has filled. */
export function flowOf<T extends TimedProgramItem>(items: readonly T[], now: Date, startsAt: Date) {
  const rows = programMoments(items, now, startsAt);
  const today = dayPhase({ startsAt, endsAt: startsAt }, now) !== null;
  return rows.map((item, i) => ({
    ...item,
    passed: today ? passedPart(item.startsAt, rows[i + 1]?.startsAt ?? item.effectiveEndsAt, now) : 0,
  }));
}

/** The whole program in one line, a piece per item, as wide as it is long. */
export function ProgramStrip({
  items,
  now,
  onBand = false,
}: {
  items: readonly (TimedProgramItem & { id: string })[];
  now: Date;
  onBand?: boolean;
}) {
  const first = items[0];
  const end = items.reduce((max, item) => Math.max(max, item.effectiveEndsAt.getTime()), 0);
  if (!first) return null;
  const whole = Math.round(passedPart(first.startsAt, new Date(end), now) * 100);
  return (
    <div role="img" aria-label={t.program.progress(whole)} className="flex h-2 gap-[3px]">
      {items.map((item, i) => {
        const to = items[i + 1]?.startsAt ?? item.effectiveEndsAt;
        const passed = passedPart(item.startsAt, to, now);
        const running = now >= item.startsAt && now < to;
        return (
          <span
            key={item.id}
            className={cn(
              "relative min-w-1 overflow-hidden rounded-full",
              onBand ? "bg-white/25" : "bg-line",
            )}
            style={{ flex: `${Math.max(1, to.getTime() - item.startsAt.getTime())} 1 0` }}
          >
            <span
              className={cn(
                "strip-fill absolute inset-0 origin-left rounded-full",
                onBand ? "bg-gold-night" : "bg-gold",
              )}
              style={{ transform: `scaleX(${passed})` }}
            />
            {running && <span className="strip-flow absolute inset-y-0 left-0 w-1/3" />}
          </span>
        );
      })}
    </div>
  );
}

/** A dot that breathes: something is happening. */
export function LiveDot() {
  return (
    <span
      aria-hidden
      className="inline-block size-3 shrink-0 animate-soft-pulse rounded-full bg-gold"
    />
  );
}

/** "Começa em 25 min", counted down on the day itself, and "terminou" after it. */
export function DayLine({
  startsAt,
  endsAt,
  now,
}: {
  startsAt: Date;
  endsAt: Date;
  now: Date;
}) {
  const phase = dayPhase({ startsAt, endsAt }, now);
  if (phase === null) return null;
  return (
    <p className="mb-5 inline-flex items-center gap-2.5 rounded-full bg-white/12 px-4 py-1.5 font-bold">
      {phase === "after" ? <CircleCheck aria-hidden className="size-5" /> : <LiveDot />}
      {phase === "before"
        ? t.program.startsIn(minutesUntil(startsAt, now))
        : phase === "now"
          ? t.program.happening
          : t.program.ended}
    </p>
  );
}

/**
 * For who leads, one quiet line on the day itself: what is on now, how long it
 * still takes, and what comes next. Nothing on other days.
 */
export function LiveStrip({
  items,
  startsAt,
  endsAt,
  now: serverNow,
}: {
  items: readonly (TimedProgramItem & { id: string; title: string })[];
  startsAt: Date;
  endsAt: Date;
  now: Date;
}) {
  const now = useClock(serverNow, true);
  const phase = dayPhase({ startsAt, endsAt }, now);
  if (items.length === 0 || (phase !== "before" && phase !== "now")) return null;
  const rows = programMoments(items, now, startsAt);
  const current = rows.find((row) => row.moment === "now");
  const next = rows.find((row) => row.moment === "next");
  return (
    <section aria-label={t.program.now} className="no-print mt-4 flex flex-col gap-2.5 rounded-lg border border-line px-4 py-3 sm:px-5">
      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <LiveDot />
        {current ? (
          <span>
            <b>
              {t.program.now}: {current.title}
            </b>
            , {t.program.left(minutesUntil(current.effectiveEndsAt, now))}
          </span>
        ) : (
          <b>{phase === "before" ? t.program.startsIn(minutesUntil(startsAt, now)) : t.program.happening}</b>
        )}
        {next && (
          <span className="text-soft sm:ml-auto">
            {t.program.next}: {formatTime(next.startsAt)}, {next.title}
          </span>
        )}
      </p>
      <ProgramStrip items={rows} now={now} />
    </section>
  );
}
