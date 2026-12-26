"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle, Maximize, Minus, Play, Plus, RotateCcw, SkipForward, Tv, Undo2, WifiOff, X } from "lucide-react";
import { ErrorText, goldButton } from "@/components/kit";
import { LiveDot } from "@/components/LiveProgram";
import { EpopeiaMark } from "@/components/Logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAction } from "@/components/useAction";
import { adjustItem, startItem, undoStart } from "@/lib/actions/live";
import { countdown, minutesToday, minutesToRecover, plannedMinutes, type Adjustment, type LiveState } from "@/lib/domain/live";
import { passedPart } from "@/lib/domain/program";
import { formatDateLong, formatTime } from "@/lib/domain/time";
import type { LiveDay, LiveItem } from "@/lib/queries/live";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { toggleFullscreen, useAwake, useLive } from "./useLive";

const copy = t.live;
type State = LiveState<LiveItem>;
type Changes = ReadonlyMap<string, Adjustment>;
/** Another length for an item (null = as planned), or left out of today. */
type Adjust = (item: LiveItem, minutes: number | null, skipped?: boolean) => void;

/**
 * The live screen of Mídia and of who leads, on a computer or a tablet: what
 * is on and how long it still has, the whole program, the taps that keep every
 * screen at the real time, and quick changes when the time runs short.
 */
export function LiveConsole({ day, now: serverNow }: { day: LiveDay; now: Date }) {
  const { now, state, changes, offline, tapped, ask } = useLive(day, serverNow);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const { pending, error, run } = useAction();
  useAwake();
  const { next } = state;
  // Each tap names its item, so two people tapping at once start the same one.
  const act = (action: () => Promise<string | null>) =>
    run(action, () => {
      setChosenId(null);
      void ask();
    });

  // The chosen item stays open: a length is often tapped more than once.
  const adjust: Adjust = (item, minutes, skipped = false) =>
    run(
      () =>
        adjustItem({
          itemId: item.id,
          minutes: minutes === plannedMinutes(item) ? null : minutes,
          skipped,
        }),
      () => void ask(),
    );
  const start = (item: LiveItem) => act(() => startItem(item.id));
  const may = day.canRun ? { adjust, start, pending } : null;

  return (
    <div data-theme="dark" className="flex min-h-dvh flex-col bg-page text-ink lg:h-dvh lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b-[3px] border-gold bg-night px-4 py-3 text-on-night sm:px-8">
        <EpopeiaMark className="h-10 w-9 text-white max-sm:hidden" dots="fill-gold-night" />
        <div className="min-w-0 grow basis-40">
          <h1 className="truncate font-display text-2xl leading-tight">{day.title}</h1>
          <p className="text-sm text-on-night-soft first-letter:uppercase">{formatDateLong(day.startsAt)}</p>
        </div>
        {offline ? (
          <p role="status" className="flex items-center gap-2 rounded-full bg-danger-tint px-4 py-1.5 font-bold text-danger">
            <WifiOff aria-hidden className="size-5" />
            {copy.offline}
          </p>
        ) : (
          <Pace state={state} tapped={tapped} />
        )}
        <Clock now={now} />
        <div className="flex gap-2">
          <Link
            href={`/ao-vivo/${day.id}/apoio`}
            target="_blank"
            className={cn(buttonVariants({ variant: "outline" }), "max-sm:hidden")}
          >
            <Tv aria-hidden />
            {copy.openStage}
          </Link>
          <Button type="button" variant="outline" size="icon" className="size-12" onClick={toggleFullscreen} aria-label={copy.fullscreen}>
            <Maximize aria-hidden />
          </Button>
          <Link
            href={`/celebracoes/${day.id}`}
            aria-label={copy.exitTo}
            className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-12")}
          >
            <X aria-hidden />
          </Link>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 content-start lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:content-stretch">
        <Now day={day} state={state} now={now} changes={changes} may={may} />
        <Program day={day} state={state} changes={changes} chosenId={chosenId} choose={setChosenId} may={may} />
      </main>

      <footer className="sticky bottom-0 bg-night px-4 pt-4 pb-5 text-on-night sm:px-8">
        <Strip items={day.items} state={state} now={now} changes={changes} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 grow basis-56">
            {state.next && (
              <>
                <p className="text-sm text-on-night-soft">
                  {copy.nextAt(formatTime(state.nextAt ?? state.next.startsAt))}
                </p>
                <p className="truncate text-2xl font-extrabold sm:text-3xl">{state.next.title}</p>
                {state.next.people && <p className="truncate text-sm text-on-night-soft">{state.next.people}</p>}
              </>
            )}
          </div>
          {day.canRun ? (
            <div className="flex max-w-full items-center gap-3 max-sm:w-full">
              <Button
                type="button"
                variant="outline"
                className="min-h-14 px-4 sm:min-h-16 sm:px-6 sm:text-lg"
                disabled={pending || !tapped}
                onClick={() => act(() => undoStart(day.id))}
              >
                <Undo2 aria-hidden />
                {copy.back}
              </Button>
              <Button
                type="button"
                className={cn(goldButton, "min-h-14 max-w-[24rem] min-w-0 shrink px-4 max-sm:flex-1 sm:min-h-16 sm:px-7 sm:text-lg")}
                disabled={pending || !next}
                aria-busy={pending}
                onClick={() => next && act(() => startItem(next.id))}
              >
                {pending && <LoaderCircle aria-hidden className="animate-spin" />}
                {copy.startNext}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-on-night-soft">{copy.watchOnly}</p>
          )}
        </div>
        {error && (
          <div className="mt-3">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
      </footer>
    </div>
  );
}

function Clock({ now }: { now: Date }) {
  return (
    <p className="tabular text-4xl leading-none font-extrabold sm:text-5xl">
      {formatTime(now)}
      <span className="text-2xl text-on-night-soft">:{String(now.getSeconds()).padStart(2, "0")}</span>
    </p>
  );
}

/** How far from the plan; before the first tap, that it is the plan. */
function Pace({ state, tapped }: { state: State; tapped: boolean }) {
  if (state.phase !== "on") return null;
  const pill = "rounded-full px-4 py-1.5 font-bold";
  if (state.delay === null)
    return tapped ? null : <p className={cn(pill, "bg-white/10 text-on-night-soft")}>{copy.byPlan}</p>;
  if (state.delay > 0) return <p className={cn(pill, "bg-warn-tint text-warn")}>{copy.delay(state.delay)}</p>;
  return (
    <p className={cn(pill, "bg-ok-tint text-ok")}>
      {state.delay < 0 ? copy.ahead(-state.delay) : copy.onTime}
    </p>
  );
}

const countdownSize = "tabular text-[clamp(5rem,24vw,9rem)] leading-none font-extrabold lg:text-[min(13vw,26vh)]";

type May = { adjust: Adjust; start: (item: LiveItem) => void; pending: boolean } | null;

/** "−1 min", "+1 min", "+5 min": the new length goes up or down from today's. */
function Lengths({ item, minutes, may }: { item: LiveItem; minutes: number; may: NonNullable<May> }) {
  return [-5, -1, 1, 5].map((step) => (
    <Button
      key={step}
      type="button"
      variant="outline"
      className="tabular min-h-12 px-4 text-base"
      disabled={may.pending || minutes + step < 1 || minutes + step > 300}
      aria-label={copy.changeBy(step, item.title)}
      onClick={() => may.adjust(item, minutes + step)}
    >
      {step < 0 ? <Minus aria-hidden /> : <Plus aria-hidden />}
      {Math.abs(step)}
    </Button>
  ));
}

function Now({
  day,
  state,
  now,
  changes,
  may,
}: {
  day: LiveDay;
  state: State;
  now: Date;
  changes: Changes;
  may: May;
}) {
  const { current, next, to, phase } = state;
  const box = "flex min-w-0 flex-col gap-3 px-5 py-6 sm:px-10 lg:overflow-y-auto lg:py-8";
  const big = "text-[clamp(2.4rem,7vw,4.6rem)] leading-[1.05] font-extrabold text-balance lg:text-[min(5vw,9vh)]";
  if (day.items.length === 0 || phase === "over")
    return (
      <section className={cn(box, "justify-center")}>
        <h2 className={big}>{day.items.length === 0 ? copy.empty : copy.ended}</h2>
      </section>
    );
  if (phase === "other-day")
    return (
      <section className={cn(box, "justify-center")}>
        <h2 className={big}>{copy.otherDay(formatDateLong(day.startsAt))}</h2>
        {day.canRun && <p className="max-w-prose text-lg text-soft">{copy.otherDayHint}</p>}
      </section>
    );
  const time = to && countdown(to, now);
  if (!current)
    return (
      <section className={cn(box, "justify-center")}>
        <p className="text-2xl font-extrabold text-gold-text">{copy.startsIn}</p>
        <p role="timer" className={cn(countdownSize, "text-gold")}>{time?.text}</p>
        <h2 className={big}>{next?.title}</h2>
      </section>
    );
  const late = time?.urgency === "late";
  return (
    <section className={box}>
      <p className="flex items-center gap-3 text-2xl font-extrabold text-gold-text">
        <LiveDot />
        {copy.now}
      </p>
      <div>
        {/* Said once when it changes; the countdown isn't read every second. */}
        <h2 aria-live="polite" className={big}>
          {current.title}
        </h2>
        {current.people && <p className="mt-1 text-2xl text-soft">{current.people}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-7 gap-y-1">
        <p
          role="timer"
          className={cn(countdownSize, "transition-colors duration-500", {
            "text-gold": time?.urgency === "calm",
            "text-warn": time?.urgency === "ending",
            "text-danger": late,
          })}
        >
          {time?.text}
        </p>
        <p className="text-xl leading-snug sm:text-2xl">
          {late ? copy.over : copy.left}
          <br />
          {to && (late ? copy.endedAt(formatTime(to)) : copy.endsAt(formatTime(to)))}
        </p>
      </div>
      {may && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-lg text-soft max-sm:basis-full">{copy.minutesOfThis}</span>
          <Lengths item={current} minutes={minutesToday(current, changes.get(current.id))} may={may} />
          {changes.get(current.id)?.minutes != null && (
            <span className="text-soft">{copy.plannedLength(plannedMinutes(current))}</span>
          )}
        </div>
      )}
      {current.songs.length > 0 && (
        <ul className="flex flex-wrap gap-x-7 gap-y-1 text-xl sm:text-2xl">
          {current.songs.map((song) => (
            <li key={song.id}>
              {song.title} {song.key && <b className="text-gold-text">{song.key}</b>}
            </li>
          ))}
        </ul>
      )}
      {current.notes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {current.notes.map((note) => (
            <li key={note.id} className="rounded-lg bg-note px-5 py-3 text-lg">
              <b className="block text-base text-gold-text">{note.from ?? copy.teamNote}</b>
              {note.body}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** When it should end at the present pace, and how far that is from the plan. */
function End({ end }: { end: State["end"] }) {
  if (!end) return null;
  return (
    <p aria-live="polite" className="text-base">
      {copy.willEnd(formatTime(end.at))}
      {end.delay !== 0 && (
        <b className={end.delay > 0 ? "text-warn" : "text-ok"}>
          , {end.delay > 0 ? copy.minutesOver(end.delay) : copy.minutesUnder(-end.delay)}
        </b>
      )}
    </p>
  );
}

function Program({
  day,
  state,
  changes,
  chosenId,
  choose,
  may,
}: {
  day: LiveDay;
  state: State;
  changes: Changes;
  chosenId: string | null;
  choose: (id: string | null) => void;
  may: May;
}) {
  const list = useRef<HTMLOListElement>(null);
  const currentId = state.current?.id;
  // The list follows the program: what is on stays in sight.
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[aria-current]");
    const box = list.current?.parentElement;
    if (!row || !box || box.scrollHeight <= box.clientHeight) return;
    box.scrollTo({ top: row.offsetTop - box.clientHeight / 3, behavior: "smooth" });
  }, [currentId]);
  const at = day.items.findIndex((item) => item.id === currentId);
  const nextAt = day.items.findIndex((item) => item.id === state.next?.id);
  const done = state.phase === "over" ? day.items.length : at >= 0 ? at : Math.max(0, nextAt);
  return (
    <section aria-labelledby="programa" className="relative min-h-0 bg-surface px-3 py-5 sm:px-6 lg:overflow-y-auto">
      <div className="z-10 mb-2 flex flex-wrap items-baseline justify-between gap-x-4 bg-surface px-3 pb-1 lg:sticky lg:-top-5 lg:-mt-5 lg:pt-5">
        <h2 id="programa" className="text-xl font-extrabold">
          {copy.program}
        </h2>
        <End end={state.end} />
      </div>
      <ol ref={list}>
        {day.items.map((item, i) => {
          const current = item.id === currentId;
          const past = i < done;
          const change = changes.get(item.id);
          const skipped = !!change?.skipped && !current;
          const planned = plannedMinutes(item);
          const minutes = minutesToday(item, change);
          const expected = state.times.get(item.id);
          const moved = !!expected && formatTime(expected) !== formatTime(item.startsAt);
          const chosen = item.id === chosenId;
          return (
            <li
              key={item.id}
              aria-current={current ? "time" : undefined}
              className={cn("rounded-lg border-2 border-transparent", chosen && "border-gold")}
            >
              <button
                type="button"
                disabled={!may || current}
                aria-expanded={may && !current ? chosen : undefined}
                onClick={() => choose(chosen ? null : item.id)}
                className={cn(
                  "grid min-h-12 w-full grid-cols-[3.6rem_1rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2.5 py-1.5 text-left leading-tight transition-colors duration-300",
                  may && !current && "cursor-pointer hover:bg-white/5",
                  current && "bg-mine",
                  (past || skipped) && "text-soft",
                )}
              >
                <span className="tabular font-extrabold">
                  {formatTime(expected ?? item.startsAt)}
                  {moved && (
                    <span className="block text-sm font-medium text-soft">
                      <span className="sr-only">{copy.plannedAt} </span>
                      <s>{formatTime(item.startsAt)}</s>
                    </span>
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn("size-3 rounded-full bg-primary", past && "bg-gold/60", skipped && "bg-white/25", current && "size-4 bg-gold")}
                />
                <span className="min-w-0">
                  <span className={cn("block", past || skipped ? "font-medium" : "font-bold", skipped && "line-through")}>{item.title}</span>
                  {item.people && <span className="block truncate text-sm text-soft">{item.people}</span>}
                </span>
                {skipped ? (
                  <b className="text-sm">{copy.skipped}</b>
                ) : (
                  minutes > 0 && (
                    <span className={cn("text-sm", minutes === planned ? "text-soft" : "font-bold text-gold-text")}>
                      {copy.minutes(minutes)}
                    </span>
                  )
                )}
              </button>
              {may && chosen && !current && (
                <div className="flex flex-wrap items-center gap-2 px-2.5 pt-1 pb-3">
                  {!past && !skipped && minutes > 0 && (
                    <>
                      <Lengths item={item} minutes={minutes} may={may} />
                      <Recover item={item} minutes={minutes} late={state.end?.delay ?? 0} may={may} />
                    </>
                  )}
                  {!past && !skipped && (
                    <Button type="button" variant="outline" className="min-h-12" disabled={may.pending} onClick={() => may.adjust(item, null, true)}>
                      <SkipForward aria-hidden />
                      {copy.skip}
                    </Button>
                  )}
                  {!past && change && (
                    <Button type="button" variant="outline" className="min-h-12" disabled={may.pending} onClick={() => may.adjust(item, null)}>
                      <RotateCcw aria-hidden />
                      {skipped ? copy.unskip : copy.asPlanned(planned)}
                    </Button>
                  )}
                  <Button type="button" variant="outline" className="min-h-12" disabled={may.pending} onClick={() => may.start(item)}>
                    <Play aria-hidden />
                    {past ? copy.startAgain : copy.startNow}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One tap that takes the whole delay, or what fits of it, out of this item. */
function Recover({
  item,
  minutes,
  late,
  may,
}: {
  item: LiveItem;
  minutes: number;
  late: number;
  may: NonNullable<May>;
}) {
  const shorter = minutesToRecover(minutes, late);
  if (minutes - shorter < 2) return null;
  return (
    <Button type="button" className="min-h-12" disabled={may.pending} onClick={() => may.adjust(item, shorter)}>
      {copy.recover(minutes - shorter)}
    </Button>
  );
}

/** The program as one line: done, running, to come. */
function Strip({
  items: all,
  state,
  now,
  changes,
}: {
  items: readonly LiveItem[];
  state: State;
  now: Date;
  changes: Changes;
}) {
  const items = all.filter((item) => item.id === state.current?.id || !changes.get(item.id)?.skipped);
  const at = items.findIndex((item) => item.id === state.current?.id);
  const next = items.findIndex((item) => item.id === state.next?.id);
  const done = state.phase === "over" ? items.length : at >= 0 ? at : Math.max(0, next);
  return (
    <div aria-hidden className="flex h-2.5 gap-1">
      {items.map((item, i) => {
        const part =
          i < done ? 1 : i === at && state.from && state.to ? passedPart(state.from, state.to, now) : 0;
        const length = minutesToday(item, changes.get(item.id));
        return (
          <span
            key={item.id}
            className="min-w-1.5 overflow-hidden rounded-full bg-white/15"
            style={{ flex: `${Math.max(1, length)} 1 0` }}
          >
            <span className="block h-full origin-left bg-gold-night" style={{ transform: `scaleX(${part})` }} />
          </span>
        );
      })}
    </div>
  );
}
