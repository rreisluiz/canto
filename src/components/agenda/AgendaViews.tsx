import Link from "next/link";
import { Check, Clock, FileText, Lock, Pin, type LucideIcon } from "lucide-react";
import { LineAction } from "@/components/agenda/AgendaPanels";
import { MyPart, Notice } from "@/components/kit";
import {
  agendaList,
  dayRange,
  linesOnDay,
  monthWeeks,
  weekdayRange,
  type AgendaKind,
  type AgendaLine,
} from "@/lib/domain/agenda-lines";
import {
  formatMonthName,
  formatTime,
  monthsOf,
  weekdayAndDay,
  weekdayName,
} from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import type { AgendaData } from "@/lib/queries/agenda-lines";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// List, week, month and year: the same lines, arranged four ways. Each kind
// has its ground, its line and its words, never color alone.

const copy = t.agendaApp;

/** Ground and edge of each kind. */
const ground: Record<AgendaKind, string> = {
  event: "border-l-4 border-primary bg-event",
  proposal: "border-2 border-dashed border-gold bg-surface",
  reserved: "border-l-4 border-soft bg-reserved",
  use: "border-l-4 border-space-line bg-space",
  restriction: "border-l-4 border-danger bg-danger-tint",
  note: "border-l-4 border-gold bg-note",
};
const icons: Record<AgendaKind, { icon: LucideIcon; tone: string }> = {
  event: { icon: Check, tone: "text-ok" },
  proposal: { icon: Clock, tone: "text-gold-text" },
  reserved: { icon: Lock, tone: "text-soft" },
  use: { icon: Pin, tone: "text-space-line" },
  restriction: { icon: Lock, tone: "text-danger" },
  note: { icon: FileText, tone: "text-gold-text" },
};
const shortMonth = (day: LocalDate) => formatMonthName(day.slice(0, 7)).slice(0, 3);
const times = (line: AgendaLine) =>
  line.allDay ? null : copy.fromTo(formatTime(line.startsAt), formatTime(line.endsAt));

/** What the marks mean, for the month and the year. Only who plans gets proposals and notes. */
export function AgendaLegend({ kinds, planner }: { kinds: AgendaKind[]; planner: boolean }) {
  const mine = planner ? kinds : kinds.filter((kind) => kind !== "proposal" && kind !== "note");
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold">
      {mine.map((kind) => {
        const { icon: Icon, tone } = icons[kind];
        return (
          <li key={kind} className="flex items-center gap-1.5">
            <Icon aria-hidden className={cn("size-[18px]", tone)} />
            {copy.legend[kind]}
          </li>
        );
      })}
    </ul>
  );
}

function LineBox({ line, data }: { line: AgendaLine; data: AgendaData }) {
  const part = data.myPart.get(line.id);
  return (
    <LineAction
      line={line}
      data={{ notes: data.notes }}
      className={cn(
        "flex w-full gap-4 rounded-md px-4 py-3.5",
        ground[line.kind],
        (line.href || line.kind !== "reserved") && "hover:brightness-[.97] dark:hover:brightness-110",
      )}
    >
      <span className="w-[62px] shrink-0 font-bold">
        {!line.allDay && formatTime(line.startsAt)}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block font-bold", line.cancelled && "text-soft line-through")}>
          {line.title}
        </span>
        {line.detail && <span className="block text-sm">{line.detail}</span>}
        {line.label && <span className="mt-0.5 block text-xs font-bold">{line.label}</span>}
        {part && (
          <span className="mt-1.5 block">
            <MyPart>{t.event.youAre(part)}</MyPart>
          </span>
        )}
      </span>
    </LineAction>
  );
}

/** Lista: day by day, the number big; things of several days as "6 a 8". */
export function AgendaListView({ data, from }: { data: AgendaData; from: LocalDate }) {
  const groups = agendaList(data.lines, from);
  if (groups.length === 0) return <p className="border-t border-line py-6">{copy.emptyMonth}</p>;
  return (
    <ol className="max-w-[1000px]">
      {groups.map((group) => (
        <li
          key={`${group.firstDay}-${group.lastDay}`}
          className="grid gap-x-8 gap-y-2 border-t border-line py-5 sm:grid-cols-[130px_minmax(0,1fr)]"
        >
          <h3 className="flex items-baseline gap-2 text-primary sm:block">
            <span className="dz block whitespace-nowrap" style={{ "--s": 46, "--S": 53 } as React.CSSProperties}>
              {dayRange(group.firstDay, group.lastDay)}
            </span>
            <span className="text-sm font-semibold whitespace-nowrap text-ink sm:mt-1.5 sm:block">
              {weekdayRange(group.firstDay, group.lastDay)}, {shortMonth(group.lastDay)}
            </span>
          </h3>
          <div className="flex min-w-0 flex-col gap-2">
            {group.lines.map((line) => (
              <LineBox key={line.key} line={line} data={data} />
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * Semana: one row per place and one column per day on computers, so a free
 * place is an empty cell; on phones, day by day.
 */
export function AgendaWeekView({
  data,
  days,
  today,
}: {
  data: AgendaData;
  days: LocalDate[];
  today: LocalDate;
}) {
  const notes = data.lines.filter((line) => line.kind === "note");
  const lines = data.lines.filter((line) => line.kind !== "note");
  const rows = [
    ...data.places.map((place) => ({
      id: place.id,
      name: place.name,
      lines: lines.filter((line) => line.placeIds.includes(place.id)),
    })),
    {
      id: "none",
      name: t.eventForm.noLocation,
      lines: lines.filter((line) => line.placeIds.length === 0),
    },
  ].filter((row) => row.id !== "none" || row.lines.length > 0);
  return (
    <>
      {notes.map((note) => (
        <LineAction
          key={note.key}
          line={note}
          data={{ notes: data.notes }}
          className="mb-3 block w-full"
        >
          <Notice icon={FileText}>
            <strong className="font-bold">{copy.weekNote}</strong> {note.title}
          </Notice>
        </LineAction>
      ))}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] table-fixed border-collapse">
          <thead>
            <tr>
              <th scope="col" className="w-[130px] py-3 text-left text-sm font-semibold">
                {copy.place}
              </th>
              {days.map((day) => {
                const { weekday, day: number } = weekdayAndDay(day);
                return (
                  <th
                    key={day}
                    scope="col"
                    className={cn("px-2 py-2 text-left", weekday === "sáb" && "text-primary")}
                  >
                    <span
                      className={cn(
                        "text-[28px] leading-none font-extrabold",
                        day === today && "inline-grid min-w-11 place-items-center rounded-full bg-gold px-1.5 py-1 text-[#12282A]",
                      )}
                    >
                      {number}
                    </span>
                    <span className="block text-sm font-semibold">{weekday}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <th scope="row" className="py-3 pr-3 text-left align-top text-sm font-bold">
                  {row.name}
                </th>
                {days.map((day) => (
                  <td key={day} className="h-24 border-l border-line p-1.5 align-top">
                    <div className="flex flex-col gap-1.5">
                      {linesOnDay(row.lines, day).map((line) => (
                        <LineAction
                          key={line.key}
                          line={line}
                          className={cn("block w-full rounded-sm px-2 py-1.5 text-xs", ground[line.kind])}
                        >
                          <span
                            className={cn("block font-bold", line.cancelled && "text-soft line-through")}
                          >
                            {line.title}
                          </span>
                          {times(line) && <span className="block">{times(line)}</span>}
                          {line.label && line.kind !== "reserved" && (
                            <span className="block font-semibold">{line.label}</span>
                          )}
                        </LineAction>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="lg:hidden">
        {days.map((day) => {
          const own = linesOnDay(lines, day);
          return (
            <li key={day} className="border-t border-line py-4">
              <h3 className="mb-2 font-extrabold first-letter:uppercase">
                {weekdayName(day).replace("-feira", "")}, {Number(day.slice(8))}
                {day === today && <span className="font-semibold text-gold-text"> ({copy.today})</span>}
              </h3>
              {own.length === 0 ? (
                <p className="text-sm text-soft">{copy.freeDay}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {own.map((line) => (
                    <LineBox key={line.key} line={line} data={data} />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MOST = 3;

/** Mês: the usual calendar on computers; on phones, dots and the chosen day under them. */
export function AgendaMonthView({
  data,
  month,
  today,
  chosen,
}: {
  data: AgendaData;
  month: string;
  today: LocalDate;
  chosen: LocalDate;
}) {
  const weeks = monthWeeks(month);
  const dayLines = linesOnDay(data.lines, chosen);
  const dot: Record<AgendaKind, string> = {
    event: "rounded-full bg-primary",
    proposal: "rounded-full border-2 border-gold",
    reserved: "rounded-[2px] bg-soft",
    use: "rounded-[2px] bg-space-line",
    restriction: "rounded-[2px] bg-danger",
    note: "rotate-45 bg-gold",
  };
  return (
    <>
      <div className="mb-5 hidden lg:block">
        <AgendaLegend kinds={["event", "proposal", "use", "restriction", "note"]} planner={data.planner} />
      </div>
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full table-fixed border-collapse">
          <thead className="bg-papyrus">
            <tr>
              {WEEKDAYS.map((name) => (
                <th key={name} scope="col" className="py-2 text-center text-xs font-bold lg:px-3 lg:text-left">
                  <span className="lg:hidden">{name.slice(0, 3)}</span>
                  <span className="hidden lg:inline">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]} className="border-t border-line">
                {week.map((day, i) => {
                  const own = linesOnDay(data.lines, day);
                  const inside = day.slice(0, 7) === month;
                  const number = (
                    <span
                      className={cn(
                        "inline-grid min-w-9 place-items-center rounded-full py-0.5 text-[22px] leading-tight font-extrabold",
                        !inside && "font-semibold text-soft",
                        day === today && "bg-gold text-[#12282A]",
                      )}
                    >
                      {Number(day.slice(8))}
                    </span>
                  );
                  return (
                    <td
                      key={day}
                      className={cn("p-0 align-top lg:h-[118px] lg:border-l lg:border-line lg:p-1.5", i === 0 && "lg:border-l-0", i === 6 && "bg-saturday text-primary")}
                    >
                      <Link
                        href={`/calendario?vista=mes&mes=${month}&dia=${day}#dia`}
                        scroll={false}
                        aria-label={`${Number(day.slice(8))} ${formatMonthName(day.slice(0, 7))}, ${copy.count(own.length)}`}
                        aria-current={day === chosen ? "date" : undefined}
                        className={cn(
                          "flex min-h-[62px] flex-col items-center gap-1 rounded-md py-1.5 lg:hidden",
                          day === chosen && "ring-2 ring-primary ring-inset",
                        )}
                      >
                        {number}
                        <span aria-hidden className="flex gap-1">
                          {own.slice(0, 4).map((line) => (
                            <span key={line.key} className={cn("size-2", dot[line.kind])} />
                          ))}
                        </span>
                      </Link>
                      <div className="hidden flex-col gap-1 lg:flex">
                        <span className="px-1">{number}</span>
                        {own.slice(0, own.length > MOST ? MOST - 1 : MOST).map((line) => {
                          const { icon: Icon } = icons[line.kind];
                          return (
                            <LineAction
                              key={line.key}
                              line={line}
                              data={{ notes: data.notes }}
                              className={cn(
                                "block w-full truncate rounded-[6px] px-1.5 py-0.5 text-[15px] leading-snug text-ink",
                                line.kind === "event" && !line.cancelled
                                  ? "bg-primary text-on-primary"
                                  : ground[line.kind].replace("border-l-4", "border-0").replace("border-2", "border"),
                                line.cancelled && "bg-sunken text-soft line-through",
                              )}
                            >
                              {line.kind !== "event" && (
                                <Icon aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
                              )}
                              {!line.allDay && (
                                <strong className="font-bold">{formatTime(line.startsAt)} </strong>
                              )}
                              {line.title}
                            </LineAction>
                          );
                        })}
                        {own.length > MOST && (
                          <Link
                            href={`/calendario?mes=${month}&desde=${day}`}
                            className="px-1.5 text-[15px] font-bold text-primary hover:underline"
                          >
                            {copy.more(own.length - MOST + 1)}
                          </Link>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section id="dia" className="mt-5 grid grid-cols-[88px_minmax(0,1fr)] gap-3 lg:hidden">
        <h3 className="text-primary">
          <span className="dz block" style={{ "--s": 46, "--S": 53 } as React.CSSProperties}>
            {Number(chosen.slice(8))}
          </span>
          <span className="mt-1 block text-sm font-semibold text-ink">
            {weekdayName(chosen).replace("-feira", "")}
          </span>
        </h3>
        <div className="flex min-w-0 flex-col gap-2">
          {dayLines.length === 0 && <p className="py-2 text-soft">{copy.freeDay}</p>}
          {dayLines.map((line) => (
            <LineBox key={line.key} line={line} data={data} />
          ))}
        </div>
      </section>
    </>
  );
}

const covers = (lines: readonly AgendaLine[], day: LocalDate, kind: AgendaKind) =>
  lines.some((line) => line.kind === kind && !line.cancelled && line.firstDay <= day && line.lastDay >= day);

/**
 * Ano: twelve small months and, under each, only what changes: the fixed
 * Saturdays stay out (they are on every week), unless one is cancelled.
 */
export function AgendaYearView({
  data,
  year,
  today,
}: {
  data: AgendaData;
  year: number;
  today: LocalDate;
}) {
  const lines = data.lines
    .filter((line) => (!line.fixed || line.cancelled) && line.kind !== "use" && line.kind !== "reserved")
    .sort((a, b) => a.firstDay.localeCompare(b.firstDay));
  return (
    <>
      <AgendaLegend kinds={["event", "proposal", "restriction", "note"]} planner={data.planner} />
      <div className="mt-5 grid gap-x-12 gap-y-9 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-3 print:gap-x-6 print:gap-y-5">
        {monthsOf(year).map((month) => {
          const own = lines.filter((line) => line.firstDay.slice(0, 7) === month);
          return (
            <section key={month} className={cn(
                "break-inside-avoid border-t-2 border-primary pt-3",
                own.length === 0 && "max-sm:hidden",
              )}>
              <h3 className="mb-2 text-[24px] font-extrabold first-letter:uppercase">
                <Link href={`/calendario?vista=mes&mes=${month}`} className="hover:underline">
                  {formatMonthName(month)}
                </Link>
              </h3>
              <table aria-hidden className="mb-3 w-full table-fixed text-center max-sm:hidden">
                <thead>
                  <tr>
                    {WEEKDAYS.map((name) => (
                      <th key={name} className="pb-1 text-[14px] font-medium text-soft">
                        {name[0]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {monthWeeks(month).map((week) => (
                    <tr key={week[0]}>
                      {week.map((day, i) => {
                        const inside = day.slice(0, 7) === month;
                        return (
                          <td key={day} className="p-px">
                            {inside && (
                              <span
                                className={cn(
                                  "relative block py-1 text-[17px] leading-tight",
                                  i === 6 && "font-bold text-primary",
                                  covers(lines, day, "restriction") && "bg-danger-tint",
                                  covers(lines, day, "proposal") &&
                                    "rounded-sm outline-2 -outline-offset-2 outline-gold outline-dashed",
                                  covers(lines, day, "event") && "rounded-sm bg-primary font-bold text-on-primary",
                                  day === today && "rounded-full ring-2 ring-gold",
                                )}
                              >
                                {Number(day.slice(8))}
                                {covers(lines, day, "note") && (
                                  <span className="absolute top-0.5 right-1 border-t-8 border-l-8 border-t-gold border-l-transparent" />
                                )}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="flex flex-col gap-0.5">
                {own.map((line) => {
                  const { icon: Icon, tone } = icons[line.kind];
                  return (
                    <li key={line.key}>
                      <LineAction
                        line={line}
                        data={{ notes: data.notes }}
                        className="flex min-h-9 items-start gap-2 text-sm hover:underline"
                      >
                        <Icon aria-hidden className={cn("mt-1 size-[18px] shrink-0", tone)} />
                        <span>
                          <span className="sr-only">{copy.legend[line.kind]}: </span>
                          <strong className="font-extrabold">{dayRange(line.firstDay, line.lastDay)}</strong>{" "}
                          <span className={cn(line.cancelled && "text-soft line-through")}>{line.title}</span>
                        </span>
                      </LineAction>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-8 text-soft">{copy.yearHint}</p>
    </>
  );
}
