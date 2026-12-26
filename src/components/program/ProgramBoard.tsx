"use client";

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Lock,
  Music,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  TriangleAlert,
  Undo2,
  UserPlus,
  Trash2,
  StickyNote,
} from "lucide-react";
import { AssignDialog } from "@/components/AssignDialog";
import { DragList, moved } from "@/components/DragList";
import { ErrorText, Facts, Mark, SectionTitle } from "@/components/kit";
import { PeopleNames } from "@/components/PersonName";
import { RowMenu } from "@/components/RowMenu";
import { PositionAssign } from "@/components/saturday/PositionAssign";
import { Sheet } from "@/components/Sheet";
import { SongPicker, type PickerTarget } from "@/components/SongPicker";
import { ProgramState } from "@/components/StateBar";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import {
  orderProgram,
  publishProgram,
  removeProgramItem,
  undoProgram,
  type ProgramActionResult,
} from "@/lib/actions/program";
import { flowTimes, insertionIndex, itemTimesOnDay, timesOutOfOrder, type TimeFlow } from "@/lib/domain/program";
import { dayPointLabel, type DayPoint } from "@/lib/domain/readiness";
import { formatTime } from "@/lib/domain/time";
import type {
  AssignOptions,
  DayTeam,
  EditorItem,
  PositionGroup,
} from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";
import { ProgramItemPanel, type SavedTimes } from "./ProgramItemPanel";
import { ProgramPreview, songLine, TeamNotes } from "./ProgramPreview";
import { TimesSheet } from "./TimesSheet";

const copy = t.board;
const day = t.saturday;
type View = "public" | "team" | "leaders";
const views: View[] = ["public", "team", "leaders"];

const answerOf = async (action: Promise<ProgramActionResult>) => {
  const answer = await action;
  return answer.status === "error" ? answer.message : null;
};

/**
 * "Montar programa": the items in order, dragged or moved from "⋯", each
 * opened in a panel. Who coordinates changes order, times and texts; Louvor
 * chooses songs; each ministry staffs its people and writes its own note.
 */
export function ProgramBoard({
  eventId,
  eventStartsAt,
  dayName,
  heading,
  previewTitle,
  previewLines,
  items: saved,
  teams,
  options,
  points,
  published,
  proposed,
  status,
  cancelReason,
  undo,
  editable,
  songsEditable,
  types,
  positions,
  facts,
  messages,
  canRegister,
  meId,
  songFor,
  coordination,
}: {
  eventId: string;
  eventStartsAt: Date;
  /** "sábado, 24 de outubro" */
  dayName: string;
  /** The page's head, drawn by the server; the buttons go under it. */
  heading: ReactNode;
  previewTitle: string;
  previewLines: string[];
  items: EditorItem[];
  teams: DayTeam[];
  options: AssignOptions;
  points: DayPoint[];
  published: boolean;
  proposed: boolean;
  status: string;
  cancelReason: string | null;
  undo: string | null;
  editable: boolean;
  songsEditable: boolean;
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  facts?: { label: string; value: string }[];
  messages: { id: string; body: string; fromName: string | null; toName: string | null }[];
  canRegister: boolean;
  meId: string;
  /** The item whose songs open at once (`?musica=`). */
  songFor: string | null;
  /** Who takes care of order and times, when it isn't me. */
  coordination: string;
}) {
  const [items, setOrder] = useOptimistic(saved, (now, ids: string[]) =>
    ids.flatMap((id) => now.find((item) => item.id === id) ?? []),
  );
  const [view, setView] = useState<View>("leaders");
  const [panel, setPanel] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerTarget | null>(() => {
    const item = songsEditable ? saved.find((one) => one.id === songFor) : undefined;
    return item ? addTo(item) : null;
  });
  const [assigning, setAssigning] = useState<string | null>(null);
  const [vacancy, setVacancy] = useState<{ ministryId: string; positionId: string } | null>(null);
  const [removing, setRemoving] = useState<EditorItem | null>(null);
  const [checking, setChecking] = useState(false);
  const [times, setTimes] = useState<{ sentence: string; flow: TimeFlow } | null>(null);
  const { pending, error, run, setError } = useAction();
  const [ordering, startOrder] = useTransition();

  const mine = teams.filter((team) => team.editable);
  const early = timesOutOfOrder(items.map((item, position) => ({ ...item, position })));
  const open = points.filter((point) => !point.ok);
  const timePoints = items
    .filter((item) => early.has(item.id))
    .map((item) => ({ id: item.id, label: day.points.timesOff(item.title) }));

  const move = (id: string, to: number) => {
    if (to < 0 || to >= items.length) return;
    const ids = moved(items.map((item) => item.id), id, to);
    const flow = flowTimes(items, ids);
    startOrder(async () => {
      setOrder(ids);
      const problem = await answerOf(orderProgram({ eventId, ids }));
      setError(problem);
      if (!problem && flow.changes) setTimes({ sentence: copy.times.order, flow });
    });
  };

  /** After an item was saved with other times: whether the others should follow. */
  const afterSave = (change: SavedTimes) => {
    setPanel(null);
    const at = change.touched ? itemTimesOnDay(eventStartsAt, change.start, change.end) : null;
    if (!at) return;
    const old = items.find((item) => item.id === change.id);
    if (old) {
      const endsAt =
        at.endsAt ??
        new Date(at.startsAt.getTime() + old.effectiveEndsAt.getTime() - old.startsAt.getTime());
      const flow = flowTimes(items, items.map((item) => item.id), {
        id: old.id,
        startsAt: at.startsAt,
        endsAt,
      });
      if (!flow.changes) return;
      const length = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 60_000);
      const now = length(at.startsAt, endsAt);
      const more = now - length(old.startsAt, old.effectiveEndsAt);
      setTimes({
        flow,
        sentence:
          more > 0
            ? copy.times.longer(old.title, now, more)
            : more < 0
              ? copy.times.shorter(old.title, now, -more)
              : copy.times.movedStart(old.title, change.start),
      });
      return;
    }
    // A new item with an end after the next one starts: the others may follow.
    const index = insertionIndex(
      items.map((item, position) => ({ position, startsAt: item.startsAt })),
      at.startsAt,
    );
    const next = items[index];
    if (!change.isNew || !change.id || !at.endsAt || !next || at.endsAt <= next.startsAt) return;
    const fresh = {
      id: change.id,
      title: "",
      startsAt: at.startsAt,
      endsAt: null,
      effectiveEndsAt: at.startsAt,
      fixedTime: false,
    };
    const all = [...items.slice(0, index), fresh, ...items.slice(index)];
    const flow = flowTimes(all, all.map((item) => item.id), {
      id: fresh.id,
      startsAt: at.startsAt,
      endsAt: at.endsAt,
    });
    if (flow.changes) {
      const rows = flow.rows.map((row) => (row.id === fresh.id ? { ...row, title: copy.form.newTitle } : row));
      setTimes({ flow: { ...flow, rows }, sentence: "" });
    }
  };

  const panelItem = items.find((item) => item.id === panel) ?? null;
  const assignItem = items.find((item) => item.id === assigning);
  const vacancyTeam = teams.find((team) => team.ministryId === vacancy?.ministryId);
  const last = items.at(-1);

  const row = (item: EditorItem, handle: ReactNode, index: number) => {
    const canOpen = editable || mine.length > 0;
    return (
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 py-3 sm:gap-x-4">
        <div className="flex items-start gap-1">
          {editable && <span className="-mt-2 -ml-1.5">{handle}</span>}
          <span className="tabular w-[52px] font-extrabold">{formatTime(item.startsAt)}</span>
        </div>
        <div className="min-w-0">
          {canOpen ? (
            <button
              type="button"
              onClick={() => setPanel(item.id)}
              className="text-left font-extrabold hover:underline hover:underline-offset-4"
            >
              {item.title}
            </button>
          ) : (
            <p className="font-extrabold">{item.title}</p>
          )}
          {item.endsAt && (
            <span className="ml-2 text-sm text-soft">{copy.until(formatTime(item.endsAt))}</span>
          )}
          {item.description && <p className="max-w-prose">{item.description}</p>}
          {item.songs.map((song) => (
            <p key={song.id} className="flex items-center gap-2">
              <Music aria-hidden className="size-5 shrink-0 text-primary" />
              {songsEditable ? (
                <button
                  type="button"
                  onClick={() => setPicker({ ...addTo(item), mode: "edit", use: song })}
                  aria-label={copy.editSong(song.title)}
                  className="min-h-9 text-left hover:underline hover:underline-offset-4"
                >
                  {songLine(song)}
                </button>
              ) : (
                songLine(song)
              )}
            </p>
          ))}
          {item.people.length > 0 && (
            <p className="text-soft">
              <PeopleNames people={item.people} meId={meId} />
            </p>
          )}
          <TeamNotes item={item} />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 empty:hidden [&>*]:mt-1.5">
            {item.visibility !== "public" && (
              <Mark tone="soft" icon={Lock}>
                {item.visibility === "members" ? day.onlyMembers : day.onlyTeam}
              </Mark>
            )}
            {item.fixedTime && (
              <Mark tone="soft" icon={Pin}>
                {day.fixedTime}
              </Mark>
            )}
            {item.files.length > 0 && (
              <Mark tone="soft" icon={Paperclip}>
                {item.files.length}
                <span className="sr-only"> {copy.files}</span>
              </Mark>
            )}
            {early.has(item.id) && <Mark tone="danger">{copy.outOfOrder}</Mark>}
            {item.openPosition && <Mark tone="danger">{copy.openPosition(item.openPosition)}</Mark>}
            {item.missingSong && <Mark tone="danger">{day.missingSong}</Mark>}
            {item.missingSong && songsEditable && (
              <Button type="button" variant="outline" size="sm" onClick={() => setPicker(addTo(item))}>
                <Plus aria-hidden />
                {day.chooseSong}
              </Button>
            )}
          </div>
        </div>
        <div className="-mt-2 -mr-2">
          <RowMenu
            of={item.title}
            actions={[
              editable && { label: copy.editItem, icon: Pencil, onSelect: () => setPanel(item.id) },
              !editable && mine.length > 0 && {
                label: copy.note,
                icon: StickyNote,
                onSelect: () => setPanel(item.id),
              },
              songsEditable && { label: copy.addSong, icon: Music, onSelect: () => setPicker(addTo(item)) },
              mine.length > 0 && {
                label: copy.assign,
                icon: UserPlus,
                onSelect: () => setAssigning(item.id),
              },
              editable && {
                label: t.kit.moveUp,
                icon: ArrowUp,
                disabled: index === 0,
                onSelect: () => move(item.id, index - 1),
              },
              editable && {
                label: t.kit.moveDown,
                icon: ArrowDown,
                disabled: index === items.length - 1,
                onSelect: () => move(item.id, index + 1),
              },
              editable && {
                label: copy.remove,
                icon: Trash2,
                danger: true,
                onSelect: () => setRemoving(item),
              },
            ]}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8">
        <div className="min-w-0">{heading}</div>
        {editable && (
          <div className="mb-6 flex flex-wrap gap-3">
            {undo && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                title={copy.undoOf(undo)}
                aria-label={copy.undoOf(undo)}
                onClick={() => run(() => answerOf(undoProgram({ eventId })))}
              >
                <Undo2 aria-hidden />
                {copy.undo}
              </Button>
            )}
            <Button type="button" onClick={() => setChecking(true)}>
              {published ? copy.reviewPublished : copy.review}
            </Button>
          </div>
        )}
      </div>

      <ProgramState
        event={{ status, cancelReason, proposed, published }}
        open={open.length + timePoints.length}
        mode={
          view !== "leaders"
            ? t.state.modes[view === "public" ? "asPublic" : "asTeam"]
            : editable
              ? t.state.modes.editing
              : songsEditable
                ? t.state.modes.songs
                : mine.length > 0
                  ? t.state.modes.part
                  : t.state.modes.reading
        }
        save={
          !editable && !songsEditable && mine.length === 0
            ? undefined
            : pending || ordering
              ? "saving"
              : error
                ? "failed"
                : "saved"
        }
      />

      <div className="mt-5 mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <span id="ver-como">{copy.seeAs}</span>
        <div
          role="group"
          aria-labelledby="ver-como"
          className="inline-flex overflow-hidden rounded-md border-[1.5px] border-primary"
        >
          {views.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={view === one}
              onClick={() => setView(one)}
              className={cn(
                "min-h-[45px] px-4 font-bold text-primary -outline-offset-2 sm:px-5",
                view === one ? "bg-primary text-on-primary" : "hover:bg-primary/8",
              )}
            >
              {copy.views[one]}
            </button>
          ))}
        </div>
        <p className="text-soft">
          {editable
            ? copy.youCoordinate
            : songsEditable
              ? copy.onlySongs
              : copy.readOnly(coordination)}
        </p>
      </div>
      {error && (
        <div className="mb-4">
          <ErrorText>{error}</ErrorText>
        </div>
      )}

      <div className="grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {view === "leaders" ? (
            <>
              {items.length > 0 ? (
                <DragList
                  items={items}
                  nameOf={(item) => item.title}
                  onMove={move}
                  render={row}
                  rowClassName="border-t border-line"
                />
              ) : (
                <p className="rounded-lg bg-sunken px-6 py-7">{day.emptyProgram}</p>
              )}
              {editable && (
                <div className="border-t border-line pt-5">
                  <Button type="button" variant="outline" onClick={() => setPanel("new")}>
                    <Plus aria-hidden />
                    {copy.addItem}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <ProgramPreview as={view} title={previewTitle} lines={previewLines} items={items} />
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-8">
          {facts && (
            <section aria-labelledby="contexto">
              <SectionTitle id="contexto" className="mb-2.5">
                {copy.context}
              </SectionTitle>
              <Facts items={facts} className="grid grid-cols-2 gap-x-5" />
            </section>
          )}
          <section aria-labelledby="antes">
            <SectionTitle id="antes" className="mb-1.5">
              {published ? copy.missing : copy.before}
            </SectionTitle>
            {open.length + timePoints.length === 0 ? (
              <Mark tone="ok">{copy.allSet}</Mark>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {[...open.map(dayPointLabel), ...timePoints.map((point) => point.label)].map((label) => (
                  <li key={label}>
                    <Mark tone="danger">{label}</Mark>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {messages.length > 0 && (
            <section aria-labelledby="recados">
              <SectionTitle id="recados" className="mb-2.5">
                {day.messages.title}
              </SectionTitle>
              <ul className="flex flex-col gap-2.5">
                {messages.map((message) => (
                  <li key={message.id} className="rounded-lg rounded-tl-none bg-papyrus px-5 py-4">
                    <p>{message.body}</p>
                    {message.fromName && message.toName && (
                      <p className="mt-1 text-sm text-soft">
                        {day.messages.line(message.fromName, message.toName)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {panel !== null && (panel === "new" || panelItem) && (
        <ProgramItemPanel
          key={panel}
          eventId={eventId}
          item={panelItem}
          editable={editable}
          mine={mine.map((team) => ({ id: team.ministryId, name: team.ministryName }))}
          types={types}
          positions={positions}
          start={formatTime(last?.startsAt ?? eventStartsAt)}
          onSaved={afterSave}
          onRemove={() => {
            setPanel(null);
            setRemoving(panelItem);
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {picker && (
        <SongPicker
          // The song as it is now: an upload refreshes the page under the dialog.
          target={
            picker.mode === "edit"
              ? {
                  ...picker,
                  use:
                    items
                      .find((item) => item.id === picker.itemId)
                      ?.songs.find((song) => song.id === picker.use.id) ?? picker.use,
                }
              : picker
          }
          onClose={() => setPicker(null)}
        />
      )}
      {assignItem && mine.length > 0 && (
        <AssignDialog
          eventId={eventId}
          target={{
            itemId: assignItem.id,
            title: assignItem.title,
            startsAt: assignItem.startsAt,
            endsAt: assignItem.effectiveEndsAt,
            neededPositionId: assignItem.neededPositionId,
            assignments: assignItem.assignments,
          }}
          positions={mine.map((team) => ({
            ministryId: team.ministryId,
            ministry: team.ministryName,
            positions: team.rows.map(({ position }) => ({ id: position.id, name: position.name })),
          }))}
          editableMinistryIds={mine.map((team) => team.ministryId)}
          options={options}
          canRegister={canRegister}
          meId={meId}
          facts={facts}
          onClose={() => setAssigning(null)}
        />
      )}
      {vacancy && vacancyTeam && (
        <PositionAssign
          eventId={eventId}
          team={vacancyTeam}
          positionId={vacancy.positionId}
          options={options}
          canRegister={canRegister}
          meId={meId}
          facts={facts}
          onClose={() => setVacancy(null)}
        />
      )}
      {times && (
        <TimesSheet
          eventId={eventId}
          sentence={times.sentence}
          flow={times.flow}
          onClose={() => setTimes(null)}
        />
      )}
      {removing && (
        <Sheet open side="ask" title={copy.removeTitle(removing.title)} onClose={() => setRemoving(null)}>
          <p className="mb-5">{copy.removeBody}</p>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() =>
                run(
                  () => answerOf(removeProgramItem({ eventId, itemId: removing.id })),
                  () => setRemoving(null),
                )
              }
            >
              {copy.remove}
            </Button>
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>
              {copy.keep}
            </Button>
          </div>
        </Sheet>
      )}
      {checking && (
        <Sheet
          open
          side="ask"
          title={copy.check.title(dayName)}
          onClose={() => setChecking(false)}
          className="w-[min(94vw,680px)]"
        >
          <p className="mb-4">
            {open.length + timePoints.length > 0
              ? copy.check.open(open.length + timePoints.length)
              : published
                ? copy.check.readyPublished
                : copy.check.ready}
          </p>
          <ul className="[&>li]:border-t [&>li]:border-line">
            {timePoints.length === 0 && items.length > 0 && <Point ok label={day.points.timesOk} />}
            {timePoints.map((point) => (
              <Point key={point.id} ok={false} label={point.label} />
            ))}
            {points.map((point) => (
              <Point key={dayPointLabel(point)} ok={point.ok} label={dayPointLabel(point)}>
                {point.kind === "song" && songsEditable && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const item = items.find((one) => one.id === point.itemId);
                      setChecking(false);
                      if (item) setPicker(addTo(item));
                    }}
                  >
                    {copy.check.choose}
                  </Button>
                )}
                {point.kind === "vacancy" && mine.some((m) => m.ministryId === point.ministryId) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setChecking(false);
                      setVacancy(point);
                    }}
                  >
                    {copy.check.assign}
                  </Button>
                )}
              </Point>
            ))}
          </ul>
          {!published && <p className="mt-4 text-sm text-soft">{copy.check.effect}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            {!published && (
              <Button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(
                    () => answerOf(publishProgram({ eventId })),
                    () => setChecking(false),
                  )
                }
              >
                {open.length + timePoints.length > 0 ? copy.check.publishAnyway : copy.check.publish}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setChecking(false);
                setView("public");
              }}
            >
              {copy.check.seePublic}
            </Button>
          </div>
          {error && (
            <div className="mt-4">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

const addTo = (item: EditorItem) =>
  ({
    mode: "add",
    itemId: item.id,
    itemTitle: item.title,
    itemVisibility: item.visibility,
  }) as const;

function Point({ ok, label, children }: { ok: boolean; label: string; children?: ReactNode }) {
  const Icon = ok ? Check : TriangleAlert;
  return (
    <li className="flex min-h-[60px] flex-wrap items-center gap-x-3 gap-y-2 py-1.5">
      <Icon aria-hidden className={cn("size-6 shrink-0", ok ? "text-ok" : "text-danger")} />
      <span className="min-w-0 flex-1 basis-48">{label}</span>
      {children}
    </li>
  );
}
