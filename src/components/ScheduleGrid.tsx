"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Plus, TriangleAlert } from "lucide-react";
import { AssignDialog } from "@/components/AssignDialog";
import { AnswerMark, dayParts, EditedBy } from "@/components/kit";
import { PersonName } from "@/components/PersonName";
import { dayContext, type EventHighlights } from "@/lib/domain/highlights";
import { joinNames } from "@/lib/domain/people";
import type { GridAssignment, GridCell, GridEvent, GridPosition } from "@/lib/domain/schedule";
import { songsProgress } from "@/lib/domain/schedule";
import { formatDateLong, toLocal } from "@/lib/domain/time";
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
  /** "Outras equipes": folded until somebody opens them. */
  folded: boolean;
  /** Louvor shows how many songs are chosen, under its positions. */
  songs: boolean;
  rows: { position: GridPosition; cells: GridCell[] }[];
};

export type GridColumn = GridEvent & { highlights: EventHighlights };

/** The day over a column: number, month, theme, preacher and group, on papyrus. */
function ColumnHead({ event, href }: { event: GridColumn; href: string }) {
  const cancelled = event.status === "cancelled";
  const { message, worship } = event.highlights;
  return (
    <Link
      href={href}
      className={cn(
        "flex h-full flex-col rounded-lg bg-papyrus px-4 py-4 text-left hover:bg-gold-tint",
        cancelled && "bg-sunken text-soft",
      )}
    >
      <span className="flex items-baseline gap-1.5">
        <span className="dz text-primary" style={{ "--s": 53, "--S": 53 } as React.CSSProperties}>
          {toLocal(event.startsAt).getDate()}
        </span>
        <span className="font-bold">{dayParts.month(event.startsAt)}</span>
      </span>
      <span
        className={cn(
          "mt-1.5",
          event.isWorship && !cancelled ? "font-display text-[1.375rem] leading-tight" : "font-bold",
          cancelled && "line-through",
        )}
      >
        {event.isWorship && !cancelled ? (message?.theme ?? schedule.themeOpen) : event.title}
      </span>
      <span className="mt-2 text-xs">
        {cancelled
          ? schedule.cancelled
          : event.isWorship && (
              <>
                <span className="block">
                  {message && message.preachers.length > 0
                    ? joinNames(message.preachers.map((p) => p.personName))
                    : schedule.noPreacher}
                </span>
                <span className="block">
                  {worship
                    ? [worship.group, worship.format].filter(Boolean).join(", ")
                    : schedule.noGroup}
                </span>
              </>
            )}
      </span>
    </Link>
  );
}

/**
 * Escalas: every team on one screen, so whoever plans sees the whole day.
 * Computers get a table (a day per column, a position per row); phones one
 * day at a time. Mine comes first and opens Escalar; the others show a lock
 * and who edits them. "+ Escalar" while the position has open slots.
 * Warnings are words and an icon, and never block or suggest anyone.
 */
export function ScheduleGrid({
  columns,
  sections,
  assignments,
  firstId,
  options,
  canRegister,
  meId,
  eventHrefPrefix,
}: {
  columns: GridColumn[];
  sections: GridSection[];
  /** Every assignment of the columns, for Escalar's "Escalados aqui". */
  assignments: readonly (GridAssignment & { ministryId: string })[];
  /** The day phones open first: today's or the next celebration. */
  firstId: string | null;
  options: AssignOptions;
  canRegister: boolean;
  meId: string;
  /** Where a column's heading links, before the event's id. */
  eventHrefPrefix: string;
}) {
  // The open cell; read from the props on each render, so the panel shows
  // each new assignment as soon as the page refreshes.
  const [open, setOpen] = useState<{ eventId: string; positionId: string } | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const [day, setDay] = useState(() =>
    Math.max(
      columns.findIndex((c) => c.id === firstId),
      0,
    ),
  );
  const folded = sections.filter((s) => s.folded);
  const shown = sections.filter((s) => !s.folded || unfolded);

  const openSection = sections.find((s) => s.rows.some((r) => r.position.id === open?.positionId));
  const openRow = openSection?.rows.find((r) => r.position.id === open?.positionId);
  const openCell = openRow?.cells.find((c) => c.eventId === open?.eventId);
  const openEvent = columns.find((c) => c.id === open?.eventId);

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

  const cellOf = (section: GridSection, position: GridPosition, cell: GridCell) => {
    const event = columns.find((c) => c.id === cell.eventId);
    if (!event) return null;
    return (
      <Cell
        cell={cell}
        editable={section.editable && event.status !== "cancelled" && cell.targets.length > 0}
        cancelled={event.status === "cancelled"}
        meId={meId}
        label={schedule.assignIn(position.name, formatDateLong(event.startsAt))}
        onOpen={() => setOpen({ eventId: cell.eventId, positionId: position.id })}
      />
    );
  };
  const current = columns[Math.min(day, columns.length - 1)];

  return (
    <>
      {/* Computers: the table. */}
      <div className="max-lg:hidden overflow-x-auto pb-2">
        <table
          className="w-full table-fixed border-separate border-spacing-x-2 border-spacing-y-0"
          style={{ minWidth: 150 + columns.length * 200 }}
        >
          <thead>
            <tr>
              <th scope="col" className="w-[150px]">
                <span className="sr-only">{schedule.position}</span>
              </th>
              {columns.map((event) => (
                <th key={event.id} scope="col" className="h-px p-0 align-top font-medium">
                  <ColumnHead event={event} href={`${eventHrefPrefix}${event.id}`} />
                </th>
              ))}
            </tr>
          </thead>
          {shown.map((section) => (
            <tbody key={section.ministryId}>
              <tr>
                <th scope="rowgroup" colSpan={columns.length + 1} className="pt-9 pb-3 text-left">
                  <SectionHead section={section} />
                </th>
              </tr>
              {section.rows.map(({ position, cells }) => (
                <tr key={position.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-[5] border-t border-line bg-page py-3.5 pr-2 text-left align-top font-medium"
                  >
                    {position.name}
                  </th>
                  {cells.map((cell) => (
                    <td key={cell.eventId} className="border-t border-line p-0 align-top">
                      {cellOf(section, position, cell)}
                    </td>
                  ))}
                </tr>
              ))}
              {section.songs && (
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-[5] border-t border-line bg-page py-3.5 pr-2 text-left font-medium"
                  >
                    {schedule.songs}
                  </th>
                  {columns.map((event) => (
                    <td key={event.id} className="border-t border-line px-2 py-3.5">
                      <Songs event={event} />
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          ))}
        </table>
      </div>

      {/* Phones: one day. */}
      <div className="lg:hidden">
        <div className="mb-4 flex items-center justify-between gap-2">
          <DayStep label={schedule.previousDay} disabled={day === 0} onClick={() => setDay(day - 1)}>
            <ChevronLeft aria-hidden />
          </DayStep>
          <h2 aria-live="polite" className="text-center font-extrabold first-letter:uppercase">
            {formatDateLong(current.startsAt)}
          </h2>
          <DayStep
            label={schedule.nextDay}
            disabled={day >= columns.length - 1}
            onClick={() => setDay(day + 1)}
          >
            <ChevronRight aria-hidden />
          </DayStep>
        </div>
        <ColumnHead event={current} href={`${eventHrefPrefix}${current.id}`} />
        {shown.map((section) => (
          <section key={section.ministryId} className="mt-6 border-t border-line pt-4">
            <h3 className="mb-1">
              <SectionHead section={section} />
            </h3>
            <dl className="grid grid-cols-[minmax(96px,120px)_minmax(0,1fr)] items-start gap-x-3">
              {section.rows.map(({ position, cells }) => {
                const cell = cells.find((c) => c.eventId === current.id);
                return (
                  <div key={position.id} className="contents">
                    <dt className="py-3 text-soft">{position.name}</dt>
                    <dd>{cell && cellOf(section, position, cell)}</dd>
                  </div>
                );
              })}
              {section.songs && (
                <div className="contents">
                  <dt className="py-3 text-soft">{schedule.songs}</dt>
                  <dd className="px-2 py-3">
                    <Songs event={current} />
                  </dd>
                </div>
              )}
            </dl>
          </section>
        ))}
      </div>

      {folded.length > 0 && (
        <button
          type="button"
          onClick={() => setUnfolded(!unfolded)}
          aria-expanded={unfolded}
          className="mt-8 flex min-h-14 w-full items-center justify-between gap-3 border-y border-line text-left font-bold hover:bg-sunken/70"
        >
          {schedule.otherTeams(folded.map((s) => s.ministryName).join(", "))}
          <ChevronDown aria-hidden className={cn("size-5 shrink-0", unfolded && "rotate-180")} />
        </button>
      )}

      {open && openRow && openCell && openSection && openEvent && openCell.targets.length > 0 && (
        <AssignDialog
          key={`${open.eventId}|${open.positionId}`}
          eventId={open.eventId}
          target={{
            ...openCell.targets[openCell.defaultTarget],
            title: `${openRow.position.name}, ${formatDateLong(openEvent.startsAt)}`,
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
          facts={openEvent.isWorship ? dayContext(openEvent.highlights) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function SectionHead({ section }: { section: GridSection }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4">
      <span className="text-section font-extrabold">{section.ministryName}</span>
      <EditedBy mine={section.editable} name={section.ministryName} />
    </span>
  );
}

function Songs({ event }: { event: GridEvent }) {
  const progress = songsProgress(event);
  return (
    <span className="font-bold">
      {progress ? schedule.songsOf(progress.done, progress.total) : "—"}
    </span>
  );
}

function DayStep({
  label,
  ...props
}: { label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid size-12 place-items-center rounded-md hover:bg-sunken disabled:opacity-30"
      {...props}
    />
  );
}

/** Who serves in one position on one day, each with their answer, and the open slots. */
function Cell({
  cell,
  editable,
  cancelled,
  meId,
  label,
  onOpen,
}: {
  cell: GridCell;
  editable: boolean;
  cancelled: boolean;
  meId: string;
  label: string;
  onOpen: () => void;
}) {
  const groups = [...Map.groupBy(cell.people, (p) => (p.warnings.length > 0 ? p.personId : p.status))];
  const people = groups.map(([key, rows]) => (
    <span key={key} className="flex flex-col items-start gap-0.5">
      <span className="font-bold">
        {rows.map((p, i) => (
          <span key={p.personId}>
            {i > 0 && ", "}
            <PersonName name={p.personName} isMe={p.personId === meId} />
          </span>
        ))}
      </span>
      <AnswerMark status={rows[0].status} />
      {rows[0].warnings.map((warning) => (
        <span key={warning.kind} className="flex items-start gap-1.5 text-xs font-bold text-warn">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {warningText(warning)}
        </span>
      ))}
    </span>
  ));
  const vacancy =
    cell.open &&
    (editable ? (
      <span className="flex min-h-12 w-full items-center gap-2 rounded-md border-2 border-dashed border-gold px-3 font-bold">
        <Plus aria-hidden className="size-5" />
        {schedule.assign}
        {cell.missing > 1 && <span className="text-xs text-soft">({cell.missing})</span>}
      </span>
    ) : (
      <span className="font-bold">{t.programEditor.openPosition}</span>
    ));
  const content = (
    <>
      {people}
      {vacancy}
      {!vacancy && cell.people.length === 0 && (
        <span className={cn("text-soft", editable && "inline-flex items-center gap-1.5")}>
          {editable ? (
            <>
              <Plus aria-hidden className="size-4" />
              {schedule.assign}
            </>
          ) : (
            "—"
          )}
        </span>
      )}
    </>
  );
  const box = "flex min-h-12 w-full flex-col items-start gap-2 rounded-md px-2 py-3";
  return editable ? (
    <button type="button" onClick={onOpen} className={cn(box, "text-left hover:bg-sunken")}>
      <span className="sr-only">{label}</span>
      {content}
    </button>
  ) : (
    <div className={cn(box, cancelled && "opacity-60")}>{content}</div>
  );
}
