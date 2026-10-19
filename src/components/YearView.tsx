import Link from "next/link";
import { Lock, MapPin, Plus } from "lucide-react";
import { celebrationStates } from "@/components/CelebrationStateChip";
import { ScrollToMonth } from "@/components/ScrollToMonth";
import { formatDateLong, formatMonthName, formatTime, weekdayAndDay } from "@/lib/domain/time";
import type { YearLine, YearMonth } from "@/lib/domain/year";
import type { YearViewData, YearViewEvent } from "@/lib/queries/year";

type YearSlot = YearViewData["slots"][number];
type Month = YearMonth<YearViewEvent, YearSlot>;
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** Phones and print fit the marks: a mark is a 44 px target on screen. */
const mark =
  "group relative inline-flex size-11 items-center justify-center gap-0.5 rounded-[8px] text-sm font-semibold tabular focus-visible:outline-2 focus-visible:outline-brass print:size-6 print:text-[9px]";

/**
 * The year view (Step 3.8): 12 month blocks (1 column on phones, scrolled
 * to this month; 2–4 on wider screens), each with its row of Saturday
 * marks (`showState`: leaders see each celebration's state as icon + word on
 * hover, focus and for screen readers; others "Celebração") and the other
 * events by day, "Reservado" for private ones. `hrefFor` says where an
 * event links; `newEventHref` (leaders) adds "+" on each day and month.
 * Print: A4 landscape, 6 months a page, no buttons.
 */
export function YearView({
  year,
  months,
  today,
  showState,
  hrefFor,
  newEventHref,
}: {
  year: number;
  months: Month[];
  today: string;
  showState: boolean;
  hrefFor: (event: YearViewEvent) => string | undefined;
  newEventHref: ((day: string) => string) | null;
}) {
  const thisMonth = today.slice(0, 7);
  const halves = [months.slice(0, 6), months.slice(6)];
  return (
    <section aria-label={t.year.printTitle(year)} className="flex flex-col gap-4">
      {/* Only while this view is on the page: the year prints in landscape. */}
      <style>{"@media print { @page { size: A4 landscape; margin: 8mm; } }"}</style>
      <h2 className="hidden font-display text-lg font-medium print:block">
        {t.year.printTitle(year)}
      </h2>
      {thisMonth.startsWith(String(year)) && <ScrollToMonth id={`mes-${thisMonth}`} />}
      <div className="stagger grid gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 print:block">
        {halves.map((half, i) => (
          <div
            key={i}
            className={cn(
              "contents print:grid print:grid-cols-3 print:gap-2",
              i === 0 && "print:break-after-page",
            )}
          >
            {half.map((month) => (
              <MonthBlock
                key={month.month}
                month={month}
                today={today}
                current={month.month === thisMonth}
                showState={showState}
                hrefFor={hrefFor}
                newEventHref={newEventHref}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function MonthBlock({
  month,
  today,
  current,
  showState,
  hrefFor,
  newEventHref,
}: {
  month: Month;
  today: string;
  current: boolean;
  showState: boolean;
  hrefFor: (event: YearViewEvent) => string | undefined;
  newEventHref: ((day: string) => string) | null;
}) {
  const name = formatMonthName(month.month);
  const ended = `${month.month}-31` < today;
  const firstDay = current ? today : `${month.month}-01`;
  return (
    <article
      id={`mes-${month.month}`}
      aria-labelledby={`titulo-${month.month}`}
      className={cn(
        "flex scroll-mt-20 flex-col gap-3 rounded-[12px] border bg-paper p-4 print:break-inside-avoid print:gap-1 print:rounded-[6px] print:p-2",
        current ? "border-ink" : "border-hairline",
      )}
    >
      <header className="flex min-h-11 items-center gap-2 print:min-h-0">
        <h3
          id={`titulo-${month.month}`}
          className="grow font-display text-lg leading-6 font-medium first-letter:uppercase print:text-xs print:leading-4"
        >
          {name}
        </h3>
        {current && (
          <span className="no-print rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
            {t.year.thisMonth}
          </span>
        )}
        {newEventHref && !ended && (
          <Link
            href={newEventHref(firstDay)}
            aria-label={t.year.newEventInMonth(name)}
            className="no-print inline-flex size-11 items-center justify-center rounded-[8px] text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass"
          >
            <Plus aria-hidden className="size-5" />
          </Link>
        )}
      </header>

      {month.celebrations.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs leading-4 font-medium text-stone print:text-[8px]">
            {t.year.celebrations}
          </p>
          <ul className="flex flex-wrap gap-1.5 print:gap-1">
            {month.celebrations.map(({ day, event }) => (
              <li key={event.id}>
                <CelebrationMark day={day} event={event} showState={showState} href={hrefFor(event)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {month.days.length > 0 ? (
        <ul className="flex flex-col gap-2 print:gap-0.5">
          {month.days.map(({ day, lines }) => {
            const { weekday, day: date } = weekdayAndDay(day);
            return (
              <li key={day} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-x-2 print:grid-cols-[28px_minmax(0,1fr)]">
                <span className="pt-0.5 text-xs leading-5 font-medium text-stone print:text-[8px] print:leading-3">
                  {weekday} <strong className="tabular text-ink">{date}</strong>
                </span>
                <ul className="flex min-w-0 flex-col gap-1 print:gap-0">
                  {lines.map((line) => (
                    <li key={`${line.kind}-${line.id}`}>
                      <Line line={line} hrefFor={hrefFor} />
                    </li>
                  ))}
                </ul>
                {newEventHref && day >= today && (
                  <Link
                    href={newEventHref(day)}
                    aria-label={t.year.newEventOn(formatDateLong(lines[0].startsAt))}
                    className="no-print -my-2 inline-flex size-11 items-center justify-center rounded-[8px] text-stone hover:bg-paper-sunk hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    <Plus aria-hidden className="size-4" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        month.celebrations.length === 0 && (
          <p className="text-sm leading-5 text-stone print:text-[8px]">{t.year.emptyMonth}</p>
        )
      )}
    </article>
  );
}

/**
 * One Saturday: its day number on a quiet mark that opens the celebration.
 * Leaders see its state's icon, and the word on hover and focus (a small
 * tip) and for screen readers; cancelled ones are struck through.
 */
function CelebrationMark({
  day,
  event,
  showState,
  href,
}: {
  day: string;
  event: YearViewEvent;
  showState: boolean;
  href: string | undefined;
}) {
  const cancelled = event.status === "cancelled";
  const state = showState ? event.state : cancelled ? "cancelled" : null;
  const look = state ? celebrationStates[state] : null;
  const word = state ? t.celebrations.states[state] : t.year.celebration;
  const Icon = look?.icon;
  const content = (
    <>
      {Icon && <Icon aria-hidden className="size-3.5 shrink-0 print:size-2" />}
      <span className={cn(cancelled && "line-through")}>{Number(day.slice(8))}</span>
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 rounded-[6px] bg-chrome px-2 py-1 text-xs font-medium whitespace-nowrap text-on-chrome opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 print:hidden"
      >
        {word}
      </span>
    </>
  );
  const className = cn(mark, look ? look.className : "bg-brass-tint text-brass-text");
  const label = t.year.mark(formatDateLong(event.startsAt), word);
  return href ? (
    <Link href={href} aria-label={label} className={className}>
      {content}
    </Link>
  ) : (
    <span role="img" aria-label={label} className={className}>
      {content}
    </span>
  );
}

/** One line of a day: time, title (struck through when cancelled), category, place; or "Reservado". */
function Line({
  line,
  hrefFor,
}: {
  line: YearLine<YearViewEvent, YearSlot>;
  hrefFor: (event: YearViewEvent) => string | undefined;
}) {
  const text = "text-sm leading-5 print:text-[8px] print:leading-3";
  if (line.kind === "reserved") {
    return (
      <p className={cn(text, "flex flex-wrap items-center gap-x-1.5 text-stone")}>
        <span className="tabular">{formatTime(line.startsAt)}</span>
        <Lock aria-hidden className="size-3.5 shrink-0 print:size-2" />
        <span className="font-medium text-ink">{t.calendar.reserved}</span>
        {line.locationName && <span>· {line.locationName}</span>}
      </p>
    );
  }
  const { event } = line;
  const cancelled = event.status === "cancelled";
  const href = hrefFor(event);
  return (
    <p className={cn(text, "flex flex-wrap items-baseline gap-x-1.5")}>
      <span className="tabular text-stone">{formatTime(event.startsAt)}</span>
      {href ? (
        <Link
          href={href}
          className={cn(
            "font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass",
            cancelled && "text-stone line-through",
          )}
        >
          {event.title}
        </Link>
      ) : (
        <span className={cn("font-medium", cancelled && "text-stone line-through")}>
          {event.title}
        </span>
      )}
      <span className="rounded-[6px] bg-paper-sunk px-1.5 text-xs leading-4 font-medium text-ink print:border print:border-hairline print:px-0.5 print:text-[7px]">
        {event.categoryName}
      </span>
      {cancelled && <span className="text-xs text-wine">{t.event.cancelled}</span>}
      {event.locationName && (
        <span className="inline-flex items-center gap-0.5 text-stone">
          <MapPin aria-hidden className="size-3.5 shrink-0 print:hidden" />
          {event.locationName}
        </span>
      )}
    </p>
  );
}
