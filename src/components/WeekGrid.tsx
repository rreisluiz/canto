import Link from "next/link";
import { Lock } from "lucide-react";
import { gridHours, layoutDay, type DayBlock } from "@/lib/domain/calendar";
import { formatTimeRange, localDayKey, weekdayAndDay } from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import type { CalendarEvent, CalendarLine } from "@/lib/queries/events";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** Pixels per hour of the grid (the mockup's 48 px). */
const HOUR = 48;

/**
 * The week view (mockup "Gestão · Calendário"): 7 day columns, Sunday to
 * Saturday, with each line as a block at its time; overlapping blocks sit side
 * by side (`layoutDay`). Saturday is the brass column, today a sunk one.
 * Celebrations are ink blocks, cancelled events wine and struck through,
 * "Reservado" a quiet sunk block. On phones the grid scrolls inside its own
 * box, never the page. `hrefFor` says where an event's block links (none: not
 * a link).
 */
export function WeekGrid({
  days,
  lines,
  today,
  hrefFor,
}: {
  days: LocalDate[];
  lines: CalendarLine[];
  today: LocalDate;
  hrefFor: (event: CalendarEvent) => string | undefined;
}) {
  const byDay = Map.groupBy(lines, (line) => localDayKey(line.startsAt));
  const columns = days.map((day) => ({ day, blocks: layoutDay(byDay.get(day) ?? [], day) }));
  const { from, to } = gridHours(columns.flatMap((column) => column.blocks));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs leading-4 font-medium text-stone sm:hidden">{t.calendar.weekGridHint}</p>
      <div className="overflow-x-auto rounded-[12px] border border-hairline bg-paper">
        <div className="grid min-w-[720px] grid-cols-[48px_repeat(7,minmax(0,1fr))]">
          {/* Day headings */}
          <span className="border-b border-hairline" />
          {columns.map(({ day }) => {
            const { weekday, day: date } = weekdayAndDay(day);
            const saturday = days.indexOf(day) === 6;
            return (
              <span
                key={day}
                className={cn(
                  "border-b border-l border-hairline px-2 py-2 text-[13px] leading-[18px]",
                  saturday
                    ? "bg-brass-tint font-semibold text-brass-text"
                    : day === today
                      ? "bg-paper-sunk text-ink"
                      : "text-stone",
                )}
              >
                {weekday} <strong className="text-base">{date}</strong>
              </span>
            );
          })}

          {/* Hours */}
          <div className="tabular flex flex-col text-[11px] leading-4 text-stone">
            {hours.map((hour) => (
              <span key={hour} className="px-1.5 pt-0.5" style={{ height: HOUR }}>
                {String(hour).padStart(2, "0")}:00
              </span>
            ))}
          </div>

          {/* Day columns: one hairline per hour, then the blocks */}
          {columns.map(({ day, blocks }) => (
            <div
              key={day}
              className={cn(
                "relative border-l border-hairline bg-[repeating-linear-gradient(to_bottom,var(--hairline)_0_1px,transparent_1px_48px)]",
                days.indexOf(day) === 6 && "bg-brass-tint",
                day === today && days.indexOf(day) !== 6 && "bg-paper-sunk",
              )}
              style={{ height: hours.length * HOUR }}
            >
              <ul className="contents">
                {blocks.map((block) => (
                  <li
                    key={`${block.item.kind}-${block.item.id}`}
                    className="absolute px-0.5"
                    style={{
                      top: ((block.startMinute - from * 60) * HOUR) / 60,
                      height: ((block.endMinute - block.startMinute) * HOUR) / 60,
                      left: `${(block.lane / block.lanes) * 100}%`,
                      width: `${100 / block.lanes}%`,
                    }}
                  >
                    <Block block={block} hrefFor={hrefFor} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Block({
  block: { item: line },
  hrefFor,
}: {
  block: DayBlock<CalendarLine>;
  hrefFor: (event: CalendarEvent) => string | undefined;
}) {
  const time = formatTimeRange(line.startsAt, line.endsAt);
  const box =
    "flex h-full flex-col overflow-hidden rounded-[6px] px-1.5 py-1 text-[12px] leading-4";

  if (line.kind === "reserved") {
    return (
      <div className={cn(box, "border border-hairline bg-paper-sunk text-ink")}>
        <strong className="flex items-center gap-1 text-[13px] font-semibold">
          <Lock aria-hidden className="size-3 shrink-0 text-stone" />
          {t.calendar.reserved}
        </strong>
        <span className="tabular">{time}</span>
        {line.locationName && <span className="text-stone">{line.locationName}</span>}
      </div>
    );
  }

  const { event } = line;
  const cancelled = event.status === "cancelled";
  const href = hrefFor(event);
  const content = (
    <>
      <strong
        className={cn(
          "text-[13px] font-semibold",
          event.isWorship && !cancelled && "font-display font-medium",
          cancelled && "line-through",
        )}
      >
        {event.title}
      </strong>
      <span className="tabular">{time}</span>
      {cancelled ? (
        <span>{t.event.cancelled}</span>
      ) : (
        event.locationName && <span className="opacity-85">{event.locationName}</span>
      )}
    </>
  );
  const look = cancelled
    ? "bg-wine-tint text-wine"
    : event.isWorship
      ? "bg-primary text-on-primary"
      : "border border-hairline bg-paper text-ink";

  return href ? (
    <Link
      href={href}
      className={cn(
        box,
        look,
        "hover:outline-2 hover:outline-hairline focus-visible:outline-2 focus-visible:outline-brass",
      )}
    >
      {content}
    </Link>
  ) : (
    <div className={cn(box, look)}>{content}</div>
  );
}
