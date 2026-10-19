"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Clock, Lock, Minus, Plus, TriangleAlert, UserRoundX } from "lucide-react";
import { AssignDialog } from "@/components/AssignDialog";
import { PersonChip } from "@/components/PersonName";
import { AssignmentStatusIcon } from "@/components/StatusBadge";
import type { GridAssignment, GridCell, GridEvent, GridPosition, SongsStatus } from "@/lib/domain/schedule";
import { songsStatusLabel } from "@/lib/domain/schedule";
import { formatDateLong, formatShortDate, localDayKey, weekdayAndDay } from "@/lib/domain/time";
import { warningText } from "@/lib/domain/warnings";
import { positionLabel } from "@/lib/domain/whatsapp";
import type { AssignOptions, EditorAssignment } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { schedule } = t;

/** One ministry's rows; `editable` = its leaders and admin. */
export type GridSection = {
  ministryId: string;
  ministryName: string;
  editable: boolean;
  /** Shown above its rows when the grid has several ministries. */
  heading: boolean;
  rows: { position: GridPosition; cells: GridCell[] }[];
};

/** A read-only summary row for an area (Louvor, Mídia): a link and a word per column. */
export type SummaryRow = { label: string; href: string; cells: string[] };

const songsIcon: Record<SongsStatus["kind"], React.ReactNode> = {
  ok: <CircleCheck aria-hidden className="size-4 shrink-0 text-olive" />,
  missing: <Clock aria-hidden className="size-4 shrink-0 text-amber" />,
  none: <Minus aria-hidden className="size-4 shrink-0 text-stone" />,
  no_program: <Minus aria-hidden className="size-4 shrink-0 text-stone" />,
  cancelled: <Minus aria-hidden className="size-4 shrink-0 text-stone" />,
};

function ColumnHeading({ event, now, href }: { event: GridEvent; now: Date; href: string }) {
  const { weekday } = weekdayAndDay(localDayKey(event.startsAt));
  const cancelled = event.status === "cancelled";
  return (
    <Link
      href={href}
      className="flex min-h-11 flex-col justify-center rounded-[6px] px-1 focus-visible:outline-2 focus-visible:outline-brass hover:underline hover:underline-offset-4"
    >
      <span className={cn("text-sm leading-5 font-semibold", cancelled && "line-through")}>
        {weekday} {formatShortDate(event.startsAt, now)}
      </span>
      {(cancelled || !event.isWorship || event.title !== t.event.celebration) && (
        <span className="truncate text-xs leading-4 font-medium text-stone">
          {cancelled ? schedule.cancelled : event.title}
        </span>
      )}
    </Link>
  );
}

/**
 * A month's schedule (Louvor · Escalas, Escalas gerais; mockups "Gestão ·
 * Louvor" and "Escalas gerais"): one row per position, one column per
 * event, sticky first column and header, scrolling inside its own box on
 * narrow screens. Each cell: the people (photo labels with status, mine
 * highlighted), "Vaga aberta", and the warnings in amber (icon + words).
 * Where I may staff, the cell opens Escalar for that event and position
 * (the item that needs it first; "Em" for the others), and an empty one
 * says "+ Escalar". `accentId` is the column of today or the next
 * celebration (`bg-brass-tint`, the view's one accent). Never blocks,
 * never suggests.
 */
export function ScheduleGrid({
  columns,
  sections,
  summaries = [],
  songs = null,
  assignments,
  accentId,
  options,
  canRegister,
  meId,
  now,
  eventHrefPrefix,
}: {
  columns: GridEvent[];
  sections: GridSection[];
  /** Read-only rows of other areas (Escalas gerais), before the sections. */
  summaries?: SummaryRow[];
  /** The Louvor grid's "Músicas" row, one status per column. */
  songs?: SongsStatus[] | null;
  /** Every assignment of the columns, for Escalar's "Escalados aqui". */
  assignments: readonly (GridAssignment & { ministryId: string })[];
  accentId: string | null;
  options: AssignOptions;
  canRegister: boolean;
  meId: string;
  now: Date;
  /** Where a column's heading links, before the event's id (the program editor). */
  eventHrefPrefix: string;
}) {
  // The open cell; read from the props on each render, so the dialog shows
  // each new assignment as soon as the page refreshes.
  const [open, setOpen] = useState<{ eventId: string; positionId: string } | null>(null);
  const openSection = sections.find((s) => s.rows.some((r) => r.position.id === open?.positionId));
  const openRow = openSection?.rows.find((r) => r.position.id === open?.positionId);
  const openCell = openRow?.cells.find((c) => c.eventId === open?.eventId);
  const accent = (eventId: string) => eventId === accentId && "bg-brass-tint";

  const cellAssignments = (eventId: string, position: GridPosition): EditorAssignment[] =>
    assignments
      .filter((a) => a.eventId === eventId && a.positionId === position.id)
      .map((a) => ({
        id: a.id,
        personId: a.personId,
        personName: a.personName,
        personPhoto: a.personPhoto,
        positionId: a.positionId,
        ministryId: a.ministryId,
        label: positionLabel({
          ministry: { id: position.ministryId, name: position.ministryName, sortOrder: 0 },
          position: { name: position.name, sortOrder: 0 },
        }),
        status: a.status,
      }));

  const columnCount = columns.length + 1;

  return (
    <div className="max-h-[75vh] overflow-auto rounded-[12px] border border-hairline bg-paper">
      <table className="w-full min-w-max border-separate border-spacing-0 text-sm leading-5">
        <thead>
          <tr>
            <th
              scope="col"
              className="sticky top-0 left-0 z-20 w-36 border-b border-hairline bg-paper px-3 py-2 text-left text-xs leading-4 font-semibold text-stone"
            >
              {schedule.position}
            </th>
            {columns.map((event) => (
              <th
                key={event.id}
                scope="col"
                className={cn(
                  "sticky top-0 z-10 min-w-40 border-b border-l border-hairline bg-paper px-2 py-1 text-left",
                  accent(event.id),
                )}
              >
                <ColumnHeading event={event} now={now} href={`${eventHrefPrefix}${event.id}`} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {summaries.map((summary) => (
            <tr key={summary.label}>
              <th
                scope="row"
                className="sticky left-0 z-[5] border-b border-hairline bg-paper px-3 py-2 text-left font-medium"
              >
                <Link
                  href={summary.href}
                  className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
                >
                  <Lock aria-hidden className="size-3.5 shrink-0 text-stone" />
                  {summary.label} ›
                </Link>
              </th>
              {summary.cells.map((word, i) => (
                <td
                  key={columns[i].id}
                  className={cn(
                    "border-b border-l border-hairline px-3 py-2 text-stone",
                    accent(columns[i].id),
                  )}
                >
                  {word}
                </td>
              ))}
            </tr>
          ))}

          {sections.map((section) => [
            section.heading && (
              <tr key={`${section.ministryId}-heading`}>
                <th
                  scope="colgroup"
                  colSpan={columnCount}
                  className="border-b border-hairline bg-paper-sunk px-3 py-1.5 text-left text-xs leading-4 font-semibold tracking-wide text-stone uppercase"
                >
                  <span className="sticky left-3 inline-flex items-center gap-1.5">
                    {!section.editable && <Lock aria-hidden className="size-3.5" />}
                    {section.ministryName}
                    {!section.editable && (
                      <span className="font-medium normal-case">· {schedule.readOnly}</span>
                    )}
                  </span>
                </th>
              </tr>
            ),
            ...section.rows.map(({ position, cells }) => (
              <tr key={position.id}>
                <th
                  scope="row"
                  className="sticky left-0 z-[5] border-b border-hairline bg-paper px-3 py-2 text-left align-top font-medium"
                >
                  {position.name}
                </th>
                {cells.map((cell, i) => {
                  const event = columns[i];
                  const editable =
                    section.editable && event.status !== "cancelled" && cell.targets.length > 0;
                  const warned = cell.people.some((p) => p.warnings.length > 0);
                  const content = (
                    <>
                      {cell.people.length > 0 && (
                        <ul className="flex flex-col items-start gap-1">
                          {cell.people.map((person) => (
                            <li key={person.personId} className="flex max-w-full flex-col gap-0.5">
                              <PersonChip
                                name={person.personName}
                                photoPath={person.personPhoto}
                                isMe={person.personId === meId}
                                size="xs"
                                before={<AssignmentStatusIcon status={person.status} />}
                                className={cn(person.status === "declined" && "text-stone")}
                              />
                              {person.warnings.map((warning) => (
                                <span
                                  key={warning.kind}
                                  className="flex items-start gap-1 text-xs leading-4 font-medium text-amber"
                                >
                                  <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />
                                  {warningText(warning)}
                                </span>
                              ))}
                            </li>
                          ))}
                        </ul>
                      )}
                      {cell.open && (
                        <span className="inline-flex items-center gap-1 rounded-[6px] bg-amber-tint px-2 py-0.5 text-xs leading-4 font-medium text-amber">
                          <UserRoundX aria-hidden className="size-3.5" />
                          {t.programEditor.openPosition}
                        </span>
                      )}
                      {editable && cell.people.length === 0 && (
                        <span className="inline-flex min-h-9 w-full items-center justify-center gap-1 rounded-[8px] border border-dashed border-hairline bg-paper-sunk text-xs font-medium text-stone">
                          <Plus aria-hidden className="size-3.5" />
                          {schedule.assign}
                        </span>
                      )}
                    </>
                  );
                  return (
                    <td
                      key={cell.eventId}
                      className={cn(
                        "border-b border-l border-hairline align-top",
                        warned ? "bg-amber-tint/50" : accent(cell.eventId),
                        event.status === "cancelled" && "opacity-60",
                      )}
                    >
                      {editable ? (
                        <button
                          type="button"
                          onClick={() => setOpen({ eventId: cell.eventId, positionId: position.id })}
                          className="flex min-h-11 w-full flex-col items-start gap-1 px-2 py-1.5 text-left hover:bg-paper-sunk/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass"
                        >
                          <span className="sr-only">
                            {schedule.assignIn(position.name, formatDateLong(event.startsAt))}
                          </span>
                          {content}
                        </button>
                      ) : (
                        <div className="flex min-h-11 flex-col items-start gap-1 px-2 py-1.5">
                          {cell.people.length === 0 && !cell.open ? (
                            <span className="text-stone">—</span>
                          ) : (
                            content
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            )),
          ])}

          {songs && (
            <tr>
              <th
                scope="row"
                className="sticky left-0 z-[5] bg-paper px-3 py-2 text-left align-top font-medium"
              >
                {schedule.songs}
              </th>
              {songs.map((status, i) => (
                <td
                  key={columns[i].id}
                  className={cn("border-l border-hairline px-3 py-2 align-top", accent(columns[i].id))}
                >
                  <span
                    className={cn(
                      "inline-flex items-start gap-1 text-[13px] leading-[18px] font-medium",
                      status.kind === "ok" && "text-olive",
                      status.kind === "missing" && "text-amber",
                      !["ok", "missing"].includes(status.kind) && "text-stone",
                    )}
                  >
                    {songsIcon[status.kind]}
                    {songsStatusLabel(status)}
                  </span>
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>

      {open && openRow && openCell && openSection && openCell.targets.length > 0 && (
        <AssignDialog
          key={`${open.eventId}|${open.positionId}`}
          eventId={open.eventId}
          target={{
            ...openCell.targets[openCell.defaultTarget],
            neededPositionId: openRow.position.id,
            assignments: cellAssignments(open.eventId, openRow.position),
          }}
          places={openCell.targets.map((target) => ({
            ...target,
            neededPositionId: openRow.position.id,
            assignments: cellAssignments(open.eventId, openRow.position),
          }))}
          positions={[
            {
              ministryId: openSection.ministryId,
              ministry: openSection.ministryName,
              positions: [{ id: openRow.position.id, name: openRow.position.name }],
            },
          ]}
          editableMinistryIds={[openSection.ministryId]}
          options={options}
          canRegister={canRegister}
          meId={meId}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
