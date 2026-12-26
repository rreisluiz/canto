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
      <p className="text-xs font-medium text-soft sm:hidden">{t.calendar.weekGridHint}</p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <div className="grid min-w-[720px] grid-cols-[48px_repeat(7,minmax(0,1fr))]">
          {/* Day headings */}
          <span className="border-b border-line" />
          {columns.map(({ day }) => {
            const { weekday, day: date } = weekdayAndDay(day);
            const saturday = days.indexOf(day) === 6;
            return (
              <span
                key={day}
                className={cn(
                  "border-b border-l border-line px-2 py-2 text-sm ",
                  saturday
                    ? "bg-papyrus font-semibold text-gold-text"
                    : day === today
                      ? "bg-sunken text-ink"
                      : "text-soft",
                )}
              >
                {weekday} <strong className="text-base">{date}</strong>
              </span>
            );
          })}

          {/* Hours */}
          <div className="tabular flex flex-col text-xs text-soft">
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
                "relative border-l border-line bg-[repeating-linear-gradient(to_bottom,var(--line)_0_1px,transparent_1px_48px)]",
                days.indexOf(day) === 6 && "bg-papyrus",
                day === today && days.indexOf(day) !== 6 && "bg-sunken",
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
    "flex h-full flex-col overflow-hidden rounded-sm px-1.5 py-1 text-xs ";

  if (line.kind === "reserved") {
    return (
      <div className={cn(box, "border border-line bg-sunken text-ink")}>
        <strong className="flex items-center gap-1 text-sm font-semibold">
          <Lock aria-hidden className="size-3 shrink-0 text-soft" />
          {t.calendar.reserved}
        </strong>
        <span className="tabular">{time}</span>
        {line.locationName && <span className="text-soft">{line.locationName}</span>}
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
          "text-sm font-semibold",
          event.isWorship && !cancelled && "font-extrabold",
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
    ? "bg-danger-tint text-danger"
    : event.isWorship
      ? "bg-primary text-on-primary"
      : "border border-line bg-surface text-ink";

  return href ? (
    <Link
      href={href}
      className={cn(
        box,
        look,
        "hover:outline-2 hover:outline-line focus-visible:outline-2 focus-visible:outline-gold",
      )}
    >
      {content}
    </Link>
  ) : (
    <div className={cn(box, look)}>{content}</div>
  );
}
