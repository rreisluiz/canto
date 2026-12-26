"use client";

import { createContext, useContext, useId, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  FileText,
  Lock,
  Pencil,
  Pin,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ConflictWarning } from "@/components/ConflictWarning";
import { ErrorText, Field, Mark, Notice } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { ActionButton, useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  createProposal,
  deleteNote,
  freeSpace,
  publishProposals,
  saveBooking,
  saveNote,
  type PanelResult,
} from "@/lib/actions/agenda";
import type { AgendaLine } from "@/lib/domain/agenda-lines";
import {
  formatDateLong,
  formatLocalDateRange,
  formatTime,
  localDayKey,
} from "@/lib/domain/time";
import type { Booking, CalendarNote, Place } from "@/lib/queries/agenda-lines";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.agendaApp;

type Panel =
  | { kind: "add" }
  | { kind: "use"; booking?: Booking; placeId?: string }
  | { kind: "restriction"; booking?: Booking; decisionId?: string }
  | { kind: "note"; note?: CalendarNote }
  | { kind: "proposal" }
  | { kind: "publish" }
  | { kind: "booking"; id: string };

const PanelContext = createContext<(panel: Panel) => void>(() => {});
/** Opens one of the Agenda's panels from anywhere inside `AgendaPanels`. */
export const useAgendaPanel = () => useContext(PanelContext);

export type PanelData = {
  /** The day the forms start on. */
  day: string;
  places: Place[];
  bookings: Booking[];
  notes: CalendarNote[];
  leaders: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  proposals: { line: AgendaLine; conflicts: AgendaLine[] }[];
  meId: string;
  /** Leaders restrict periods; who only has the area Agenda books hours. */
  canRestrict: boolean;
};

/**
 * The Agenda's panels: "O que você quer adicionar?", use of a space,
 * restricted period, note, proposal and "Publicar agenda". One at a time, on
 * the right on computers and from the bottom on phones.
 */
export function AgendaPanels({ data, children }: { data: PanelData; children: React.ReactNode }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => setPanel(null);
  const booking =
    panel?.kind === "booking" ? data.bookings.find((b) => b.id === panel.id) : undefined;
  const title = !panel
    ? ""
    : panel.kind === "booking"
      ? (booking?.reason ?? "")
      : copy.panelTitles[panel.kind];
  return (
    <PanelContext.Provider value={setPanel}>
      {children}
      <Sheet
        open={panel !== null && (panel.kind !== "booking" || booking !== undefined)}
        onClose={close}
        title={title}
        side={panel?.kind === "publish" ? "ask" : "panel"}
        className={panel?.kind === "publish" ? "w-[min(94vw,640px)]" : undefined}
      >
        {panel?.kind === "add" && <AddMenu data={data} open={setPanel} />}
        {(panel?.kind === "use" || panel?.kind === "restriction") && (
          <BookingForm
            kind={panel.kind}
            booking={panel.booking}
            placeId={panel.kind === "use" ? panel.placeId : undefined}
            decisionId={panel.kind === "restriction" ? panel.decisionId : undefined}
            data={data}
            done={close}
          />
        )}
        {panel?.kind === "note" && <NoteForm note={panel.note} day={data.day} done={close} />}
        {panel?.kind === "proposal" && <ProposalForm data={data} />}
        {panel?.kind === "publish" && <PublishForm data={data} done={close} />}
        {booking && <BookingDetail booking={booking} data={data} open={setPanel} done={close} />}
      </Sheet>
    </PanelContext.Provider>
  );
}

/** A button that opens a panel. */
export function PanelButton({
  panel,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "type"> & { panel: Panel }) {
  const open = useAgendaPanel();
  return <Button type="button" onClick={() => open(panel)} {...props} />;
}

function AddMenu({ data, open }: { data: PanelData; open: (panel: Panel) => void }) {
  const row =
    "flex w-full items-center gap-4 border-t border-line py-3.5 text-left hover:bg-sunken -outline-offset-2";
  const inside = (Icon: LucideIcon, words: { title: string; hint: string }) => (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-md bg-saturday text-primary">
        <Icon aria-hidden className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{words.title}</span>
        <span className="block text-sm text-soft">{words.hint}</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0" />
    </>
  );
  return (
    <div className="border-b border-line">
      <Link href={`/calendario/novo?data=${data.day}`} className={row}>
        {inside(CalendarDays, copy.add.event)}
      </Link>
      <Link href={`/calendario/novo?data=${data.day}&tipo=reuniao`} className={row}>
        {inside(Users, copy.add.meeting)}
      </Link>
      <button type="button" className={row} onClick={() => open({ kind: "use" })}>
        {inside(Pin, copy.add.use)}
      </button>
      {data.canRestrict && (
        <button type="button" className={row} onClick={() => open({ kind: "restriction" })}>
          {inside(Lock, copy.add.restriction)}
        </button>
      )}
      <button type="button" className={row} onClick={() => open({ kind: "note" })}>
        {inside(FileText, copy.add.note)}
      </button>
    </div>
  );
}

/** Runs a panel's save: `days` = what already takes the place, until a field changes. */
function usePanelSave(done: () => void) {
  const { pending, error, setError, run } = useAction();
  const [conflicts, setConflicts] = useState<Extract<PanelResult, { status: "conflicts" }>["days"] | null>(null);
  const save = (action: () => Promise<PanelResult>) =>
    run(async () => {
      const result = await action();
      if (result.status === "conflicts") {
        setConflicts(result.days);
        return null;
      }
      if (result.status === "error") return result.message;
      done();
      return null;
    });
  const touched = () => {
    setConflicts(null);
    setError(null);
  };
  return { pending, error, conflicts, save, touched };
}

function BookingForm({
  kind,
  booking,
  placeId,
  decisionId,
  data,
  done,
}: {
  kind: "use" | "restriction";
  booking?: Booking;
  placeId?: string;
  decisionId?: string;
  data: PanelData;
  done: () => void;
}) {
  const id = useId();
  const restriction = kind === "restriction";
  const [firstDay, setFirst] = useState(booking ? localDayKey(booking.startsAt) : data.day);
  const [lastDay, setLast] = useState(booking ? localDayKey(booking.endsAt) : data.day);
  const [startTime, setStart] = useState(booking ? formatTime(booking.startsAt) : "19:00");
  const [endTime, setEnd] = useState(booking ? formatTime(booking.endsAt) : "20:00");
  const [placeIds, setPlaces] = useState<string[]>(
    booking?.placeIds ??
      (restriction ? data.places.map((p) => p.id) : [placeId ?? data.places[0]?.id ?? ""]),
  );
  const presets = copy.reasons as readonly string[];
  const [reason, setReason] = useState(booking?.reason ?? (restriction ? "" : presets[0]));
  const [other, setOther] = useState(Boolean(booking && !presets.includes(booking.reason)));
  const { pending, error, conflicts, save, touched } = usePanelSave(done);
  const last = restriction ? lastDay : firstDay;
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      touched();
    };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save(() =>
          saveBooking({
            id: booking?.id ?? null,
            kind,
            reason,
            firstDay,
            lastDay: last < firstDay ? firstDay : last,
            startTime,
            endTime,
            placeIds: placeIds.filter(Boolean),
            decisionId: decisionId ?? null,
            confirmed: conflicts !== null,
          }),
        );
      }}
    >
      {restriction ? (
        <Field label={copy.reason} htmlFor={`${id}-reason`}>
          <Input
            id={`${id}-reason`}
            required
            maxLength={120}
            placeholder={copy.reasonExample}
            value={reason}
            onChange={(e) => change(setReason)(e.target.value)}
          />
        </Field>
      ) : (
        <Field label={copy.place} htmlFor={`${id}-place`}>
          <select
            id={`${id}-place`}
            required
            value={placeIds[0]}
            onChange={(e) => change(setPlaces)([e.target.value])}
            className={fieldClass}
          >
            {data.places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className={cn("grid gap-3", restriction && "grid-cols-2")}>
        <Field label={restriction ? copy.fromDay : copy.day} htmlFor={`${id}-first`}>
          <Input
            id={`${id}-first`}
            type="date"
            required
            value={firstDay}
            onChange={(e) => {
              change(setFirst)(e.target.value);
              if (lastDay < e.target.value) setLast(e.target.value);
            }}
          />
        </Field>
        {restriction && (
          <Field label={copy.toDay} htmlFor={`${id}-last`}>
            <Input
              id={`${id}-last`}
              type="date"
              required
              min={firstDay}
              value={lastDay}
              onChange={(e) => change(setLast)(e.target.value)}
            />
          </Field>
        )}
      </div>
      {restriction ? (
        <fieldset>
          <legend className="mb-1.5 font-bold">{copy.places}</legend>
          {data.places.map((p) => (
            <label key={p.id} className="flex min-h-12 items-center gap-3">
              <input
                type="checkbox"
                checked={placeIds.includes(p.id)}
                onChange={(e) =>
                  change(setPlaces)(
                    e.target.checked
                      ? [...placeIds, p.id]
                      : placeIds.filter((one) => one !== p.id),
                  )
                }
                className="size-6 accent-primary"
              />
              {p.name}
            </label>
          ))}
        </fieldset>
      ) : (
        <>
          <Times id={id} start={startTime} end={endTime} setStart={change(setStart)} setEnd={change(setEnd)} />
          <fieldset>
            <legend className="mb-1.5 font-bold">{copy.reason}</legend>
            <div className="flex flex-wrap gap-2">
              {[...presets, copy.otherReason].map((word) => {
                const on = other ? word === copy.otherReason : word === reason;
                return (
                  <Button
                    key={word}
                    type="button"
                    size="sm"
                    variant={on ? "default" : "outline"}
                    aria-pressed={on}
                    onClick={() => {
                      setOther(word === copy.otherReason);
                      change(setReason)(word === copy.otherReason ? "" : word);
                    }}
                  >
                    {word}
                  </Button>
                );
              })}
            </div>
            {other && (
              <Input
                aria-label={copy.otherReason}
                required
                maxLength={120}
                value={reason}
                onChange={(e) => change(setReason)(e.target.value)}
                className="mt-3"
              />
            )}
          </fieldset>
        </>
      )}
      {conflicts && <ConflictWarning days={conflicts} title={copy.alreadyThere} intro={null} />}
      <p className="text-sm text-soft">
        {restriction ? copy.restrictionHint : copy.useHint}
      </p>
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending
          ? t.kit.saving
          : conflicts
            ? copy.markAnyway
            : booking
              ? t.kit.save
              : restriction
                ? copy.restrict(formatLocalDateRange(firstDay, last < firstDay ? firstDay : last))
                : copy.mark}
      </Button>
    </form>
  );
}

function Times({
  id,
  start,
  end,
  setStart,
  setEnd,
}: {
  id: string;
  start: string;
  end: string;
  setStart: (value: string) => void;
  setEnd: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={copy.fromTime} htmlFor={`${id}-start`}>
        <Input
          id={`${id}-start`}
          type="time"
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
      </Field>
      <Field label={copy.toTime} htmlFor={`${id}-end`}>
        <Input
          id={`${id}-end`}
          type="time"
          required
          value={end}
          onChange={(e) => setEnd(e.target.value)}
        />
      </Field>
    </div>
  );
}

function BookingDetail({
  booking,
  data,
  open,
  done,
}: {
  booking: Booking;
  data: PanelData;
  open: (panel: Panel) => void;
  done: () => void;
}) {
  const places = booking.placeIds
    .map((id) => data.places.find((p) => p.id === id)?.name)
    .filter(Boolean)
    .join(", ");
  const when =
    booking.kind === "restriction"
      ? formatLocalDateRange(localDayKey(booking.startsAt), localDayKey(booking.endsAt))
      : copy.whenAt(
          formatDateLong(booking.startsAt),
          formatTime(booking.startsAt),
          formatTime(booking.endsAt),
        );
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
        <dt className="text-soft">{copy.place}</dt>
        <dd className="font-semibold">{places}</dd>
        <dt className="text-soft">{copy.when}</dt>
        <dd className="font-semibold first-letter:uppercase">{when}</dd>
        {booking.by && (
          <>
            <dt className="text-soft">{copy.markedByLabel}</dt>
            <dd className="font-semibold">{booking.by}</dd>
          </>
        )}
      </dl>
      {booking.mine && (
        <>
          <p className="text-sm text-soft">
            {booking.by ? copy.freeHint(booking.by) : copy.freeHintNobody}
          </p>
          <div className="flex flex-col gap-3 [&>span]:items-stretch">
            <ActionButton action={() => freeSpace(booking.id)} done={done}>
              {copy.free}
            </ActionButton>
            <Button
              type="button"
              variant="outline"
              onClick={() => open({ kind: booking.kind, booking })}
            >
              <Pencil aria-hidden />
              {t.calendar.edit}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function NoteForm({ note, day, done }: { note?: CalendarNote; day: string; done: () => void }) {
  const id = useId();
  const [body, setBody] = useState(note?.body ?? "");
  const [firstDay, setFirst] = useState(note?.firstDay ?? day);
  const [lastDay, setLast] = useState(note?.lastDay ?? day);
  const { pending, error, run } = useAction();
  if (note && !note.mine) {
    return (
      <div className="flex flex-col gap-3">
        <p>{note.body}</p>
        <p className="text-sm text-soft">
          {[note.by && copy.noteOf(note.by), formatLocalDateRange(note.firstDay, note.lastDay)]
            .filter(Boolean)
            .join(", ")}
        </p>
      </div>
    );
  }
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveNote({ id: note?.id ?? null, body, firstDay, lastDay }), done);
      }}
    >
      <Field label={copy.noteLabel} htmlFor={`${id}-body`}>
        <textarea
          id={`${id}-body`}
          required
          rows={3}
          maxLength={500}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={fieldClass}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={copy.fromDay} htmlFor={`${id}-first`}>
          <Input
            id={`${id}-first`}
            type="date"
            required
            value={firstDay}
            onChange={(e) => {
              setFirst(e.target.value);
              if (lastDay < e.target.value) setLast(e.target.value);
            }}
          />
        </Field>
        <Field label={copy.toDay} htmlFor={`${id}-last`}>
          <Input
            id={`${id}-last`}
            type="date"
            required
            min={firstDay}
            value={lastDay}
            onChange={(e) => setLast(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-sm text-soft">{copy.noteHint}</p>
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.kit.saving : copy.saveNote}
      </Button>
      {note && (
        <ActionButton variant="ghost" className="text-danger" action={() => deleteNote(note.id)} done={done}>
          {copy.deleteNote}
        </ActionButton>
      )}
    </form>
  );
}

/** "Nova proposta": stays open after each one, because a planning meeting has many. */
function ProposalForm({ data }: { data: PanelData }) {
  const id = useId();
  const [title, setTitle] = useState("");
  const [firstDay, setFirst] = useState(data.day);
  const [lastDay, setLast] = useState(data.day);
  const [several, setSeveral] = useState(false);
  const [startTime, setStart] = useState("19:00");
  const [endTime, setEnd] = useState("21:00");
  const [locationId, setPlace] = useState(data.places[0]?.id ?? "");
  const [organizerId, setOrganizer] = useState(
    data.leaders.some((l) => l.id === data.meId) ? data.meId : "",
  );
  const [categoryId, setCategory] = useState(data.categories[0]?.id ?? "");
  const [saved, setSaved] = useState<string | null>(null);
  const { pending, error, save, touched } = usePanelSave(() => {
    setSaved(copy.proposalSaved(title, formatLocalDateRange(firstDay, several ? lastDay : firstDay)));
    setTitle("");
  });
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        save(() =>
          createProposal({
            title,
            firstDay,
            lastDay: several && lastDay > firstDay ? lastDay : firstDay,
            startTime,
            endTime,
            locationId: locationId || null,
            organizerId: organizerId || null,
            categoryId,
          }),
        );
      }}
    >
      {saved && (
        <p role="status">
          <Mark tone="ok">{saved}</Mark>
        </p>
      )}
      <Field label={copy.name} htmlFor={`${id}-title`}>
        <Input
          id={`${id}-title`}
          required
          maxLength={120}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            touched();
          }}
        />
      </Field>
      <div className={cn("grid gap-3", several && "grid-cols-2")}>
        <Field label={several ? copy.fromDay : copy.day} htmlFor={`${id}-first`}>
          <Input
            id={`${id}-first`}
            type="date"
            required
            value={firstDay}
            onChange={(e) => {
              setFirst(e.target.value);
              if (lastDay < e.target.value) setLast(e.target.value);
            }}
          />
        </Field>
        {several && (
          <Field label={copy.toDay} htmlFor={`${id}-last`}>
            <Input
              id={`${id}-last`}
              type="date"
              required
              min={firstDay}
              value={lastDay}
              onChange={(e) => setLast(e.target.value)}
            />
          </Field>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          checked={several}
          onChange={(e) => setSeveral(e.target.checked)}
          className="size-6 accent-primary"
        />
        {copy.severalDays}
      </label>
      <Times id={id} start={startTime} end={endTime} setStart={setStart} setEnd={setEnd} />
      <Field label={copy.place} htmlFor={`${id}-place`}>
        <select
          id={`${id}-place`}
          value={locationId}
          onChange={(e) => setPlace(e.target.value)}
          className={fieldClass}
        >
          <option value="">{t.eventForm.noLocation}</option>
          {data.places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={copy.category} htmlFor={`${id}-category`}>
        <select
          id={`${id}-category`}
          required
          value={categoryId}
          onChange={(e) => setCategory(e.target.value)}
          className={fieldClass}
        >
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={copy.responsibleLabel} htmlFor={`${id}-who`}>
        <select
          id={`${id}-who`}
          value={organizerId}
          onChange={(e) => setOrganizer(e.target.value)}
          className={fieldClass}
        >
          <option value="">{t.eventForm.me}</option>
          {data.leaders.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      {error && <ErrorText>{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending ? t.kit.saving : copy.saveAndGoOn}
      </Button>
      <p className="text-sm text-soft">{copy.proposalHint}</p>
    </form>
  );
}

function PublishForm({ data, done }: { data: PanelData; done: () => void }) {
  const [chosen, setChosen] = useState(() => new Set(data.proposals.map((p) => p.line.id)));
  const { pending, error, run } = useAction();
  const clashes = data.proposals.filter((p) => p.conflicts.length > 0 && chosen.has(p.line.id));
  return (
    <div className="flex flex-col gap-5">
      <p>{copy.publishHint}</p>
      {clashes.map(({ line, conflicts }) => (
        <Notice key={line.id} tone="warn" icon={TriangleAlert}>
          <p className="font-bold">
            {line.title}, {formatLocalDateRange(line.firstDay, line.lastDay)}
          </p>
          <p>{copy.clash(conflicts.map((c) => c.title).join(", "))}</p>
        </Notice>
      ))}
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {data.proposals.map(({ line }) => (
          <li key={line.id}>
            <label className="flex min-h-14 items-start gap-3 py-1.5">
              <input
                type="checkbox"
                checked={chosen.has(line.id)}
                onChange={(e) => {
                  const next = new Set(chosen);
                  if (e.target.checked) next.add(line.id);
                  else next.delete(line.id);
                  setChosen(next);
                }}
                className="mt-1 size-6 accent-primary"
              />
              <span>
                <span className="block font-bold">{line.title}</span>
                <span className="block text-sm text-soft">
                  {formatLocalDateRange(line.firstDay, line.lastDay)}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && <ErrorText>{error}</ErrorText>}
      <Button
        type="button"
        className="self-start"
        disabled={pending || chosen.size === 0}
        onClick={() => run(() => publishProposals([...chosen]), done)}
      >
        {pending ? t.kit.saving : copy.publishCount(chosen.size)}
      </Button>
    </div>
  );
}

/** Where a line goes when pressed: its page, or its panel. */
export function LineAction({
  line,
  data,
  children,
  className,
}: {
  line: Pick<AgendaLine, "kind" | "id" | "href">;
  data?: { notes: CalendarNote[] };
  children: React.ReactNode;
  className?: string;
}) {
  const open = useAgendaPanel();
  if (line.href) {
    return (
      <Link href={line.href} className={className}>
        {children}
      </Link>
    );
  }
  if (line.kind === "use" || line.kind === "restriction") {
    return (
      <button
        type="button"
        className={cn("text-left", className)}
        onClick={() => open({ kind: "booking", id: line.id })}
      >
        {children}
      </button>
    );
  }
  const note = line.kind === "note" ? data?.notes.find((n) => n.id === line.id) : undefined;
  if (note) {
    return (
      <button
        type="button"
        className={cn("text-left", className)}
        onClick={() => open({ kind: "note", note })}
      >
        {children}
      </button>
    );
  }
  return <span className={className}>{children}</span>;
}

