"use client";

import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  Music,
  Pencil,
  Plus,
  TriangleAlert,
  UserRoundPlus,
  UserRoundX,
} from "lucide-react";
import { AssignDialog } from "@/components/AssignDialog";
import { PersonChip } from "@/components/PersonName";
import { AttachmentChips } from "@/components/AttachmentChips";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { ItemSongs } from "@/components/ItemSongs";
import { ProgramItemForm, type ProgramItemValues } from "@/components/ProgramItemForm";
import { SongPicker, type PickerTarget } from "@/components/SongPicker";
import { VisibilityTag } from "@/components/VisibilityTag";
import { Button } from "@/components/ui/button";
import { moveProgramItem, type ProgramActionResult } from "@/lib/actions/program";
import { timesOutOfOrder } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import type { AssignOptions, EditorItem, PositionGroup } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

// Desktop columns: Início, Item e músicas, Tipo, Visível, Responsável, actions.
const columns = "md:grid-cols-[56px_minmax(0,1fr)_120px_96px_160px_148px]";
const iconButton =
  "size-11 text-ink hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";
// Looks like a chip; ::after grows the touch area to 44 px.
const songButton =
  "relative inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-hairline px-2 py-0.5 text-xs leading-4 font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-3 hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";
const amberChip =
  "inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-amber-tint px-2 py-0.5 text-xs leading-4 font-medium text-amber";

/** What "Escalar" needs; null when I lead no ministry with positions here. */
export type AssignContext = {
  /** Positions of the ministries I may staff (all of them for the admin). */
  positions: PositionGroup[];
  editableMinistryIds: string[];
  options: AssignOptions;
  /** Secretaria or admin: "Cadastrar em Pessoas" when the search finds nobody. */
  canRegister: boolean;
};

const valuesOf = (item: EditorItem): ProgramItemValues => ({
  start: formatTime(item.startsAt),
  end: item.endsAt ? formatTime(item.endsAt) : "",
  title: item.title,
  description: item.description ?? "",
  typeId: item.typeId,
  visibility: item.visibility === "ministry" ? "team" : item.visibility,
  neededPositionId: item.neededPositionId,
  needsSong: item.needsSong,
});

/**
 * The program as a table: time, title + description + songs, type,
 * visibility, who does it (or "Vaga aberta"). With `editable` (organizer and
 * admin), ↑ ↓ change the order (not the times; an item now earlier than the
 * one above says so), Editar opens the item's form in its row, and "Adicionar
 * item" adds one at its time. With `songsEditable` (Louvor leaders and
 * admin), each item offers "Escolher música" (the picker) or, once it has
 * songs, "Músicas" (its songs under the row). With `assign` (leaders of a
 * ministry with positions, and admin), "+ Pessoa" opens "Escalar" for the
 * item. One form open at a time.
 */
export function ProgramEditor({
  eventId,
  eventStartsAt,
  items,
  editable,
  songsEditable,
  assign,
  types,
  positions,
  meId,
}: {
  eventId: string;
  eventStartsAt: Date;
  items: EditorItem[];
  editable: boolean;
  songsEditable: boolean;
  assign: AssignContext | null;
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  meId: string;
}) {
  // An item's id, "new" for "Adicionar item", "songs:" + an item's id for
  // its songs, or null: nothing open.
  const [open, setOpen] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  // The item whose "Escalar" is open; read from the props on each render, so
  // the dialog shows each new assignment as soon as the page refreshes.
  const [assigning, setAssigning] = useState<string | null>(null);
  const assigningItem = items.find((item) => item.id === assigning);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const outOfOrder = timesOutOfOrder(items);

  const move = (item: EditorItem, direction: "up" | "down") =>
    startTransition(async () => {
      setError(null);
      const answer: ProgramActionResult = await moveProgramItem({
        eventId,
        itemId: item.id,
        direction,
      });
      if (answer.status === "error") setError(answer.message);
    });

  const last = items.at(-1);
  const newItem: ProgramItemValues = {
    start: formatTime(last?.startsAt ?? eventStartsAt),
    end: "",
    title: "",
    description: "",
    typeId: null,
    visibility: "public",
    neededPositionId: null,
    needsSong: false,
  };

  return (
    // When the desktop columns don't fit, the table scrolls inside its box,
    // never the page.
    <section className="overflow-x-auto rounded-[12px] border border-hairline bg-paper">
      {error && (
        <p role="alert" className="flex items-start gap-1.5 px-4 pt-3 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div
        aria-hidden
        className={cn(
          "hidden gap-3 border-b border-hairline px-4 py-2.5 text-xs leading-4 font-semibold text-stone md:grid",
          columns,
        )}
      >
        <span>{t.programEditor.columns.start}</span>
        <span>{t.programEditor.columns.item}</span>
        <span>{t.programEditor.columns.type}</span>
        <span>{t.programEditor.columns.visibility}</span>
        <span>{t.programEditor.columns.people}</span>
      </div>

      {items.length === 0 && (
        <p className="px-4 py-3 text-[15px] leading-[22px] text-stone">{t.programEditor.empty}</p>
      )}

      <ol className="stagger">
        {items.map((item, i) => (
          <li key={item.id} className="border-t border-hairline first:border-t-0">
            {open === item.id ? (
              <>
                <ProgramItemForm
                  target={{ kind: "event", eventId }}
                  itemId={item.id}
                  itemTitle={item.title}
                  initial={valuesOf(item)}
                  types={types}
                  positions={positions}
                  onDone={() => setOpen(null)}
                />
                <section
                  aria-label={`${t.attachments.title} · ${item.title}`}
                  className="flex flex-col gap-2 border-t border-dashed border-hairline px-4 py-4"
                >
                  <h3 className="text-sm leading-5 font-medium">{t.attachments.title}</h3>
                  <AttachmentsPanel
                    parent={{ kind: "item", id: item.id }}
                    items={item.files}
                    parentVisibility={item.visibility}
                    editable
                  />
                </section>
              </>
            ) : (
              <div
                className={cn(
                  "grid grid-cols-[52px_minmax(0,1fr)] gap-x-3 gap-y-1.5 px-4 py-3 md:items-center",
                  columns,
                )}
              >
                <span className="tabular text-[15px] leading-5 font-medium">
                  {formatTime(item.startsAt)}
                </span>

                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm leading-5 font-medium">{item.title}</span>
                  <AttachmentChips items={item.files} />
                  {(item.description || item.endsAt) && (
                    <span className="text-[13px] leading-[18px] text-stone">
                      {[item.description, item.endsAt && t.program.until(formatTime(item.endsAt))]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                  {(item.songs.length > 0 || item.missingSong || songsEditable) && (
                    <span className="flex flex-wrap gap-1.5">
                      {item.songs.map((song) => (
                        <span
                          key={song.id}
                          className="rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink"
                        >
                          {song.key ? `${song.title} · ${song.key}` : song.title}
                        </span>
                      ))}
                      {item.missingSong && (
                        <span className={amberChip}>
                          <Music aria-hidden className="size-3.5" />
                          {t.programEditor.noSong}
                        </span>
                      )}
                      {songsEditable && (
                        <button
                          type="button"
                          onClick={() =>
                            item.songs.length === 0
                              ? setPicker({ mode: "add", itemId: item.id, itemTitle: item.title })
                              : setOpen(open === `songs:${item.id}` ? null : `songs:${item.id}`)
                          }
                          aria-expanded={item.songs.length > 0 ? open === `songs:${item.id}` : undefined}
                          aria-label={
                            item.songs.length === 0
                              ? t.songPicker.chooseFor(item.title)
                              : t.songPicker.manageItem(item.title)
                          }
                          className={songButton}
                        >
                          {item.songs.length === 0 ? (
                            <Plus aria-hidden className="size-3.5" />
                          ) : (
                            <Music aria-hidden className="size-3.5" />
                          )}
                          {item.songs.length === 0 ? t.songPicker.choose : t.songPicker.manage}
                        </button>
                      )}
                    </span>
                  )}
                  {outOfOrder.has(item.id) && (
                    <span className="flex items-center gap-1 text-[13px] leading-[18px] text-amber">
                      <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                      {t.programEditor.outOfOrder}
                    </span>
                  )}
                </div>

                <span className="col-start-2 text-sm leading-5 text-stone md:col-start-auto">
                  {item.typeName}
                </span>

                <span className="col-start-2 md:col-start-auto">
                  <VisibilityTag level={item.visibility} />
                </span>

                <div className="col-start-2 flex flex-col items-start gap-1 text-sm leading-5 md:col-start-auto">
                  {item.people.length > 0 && (
                    <ul className="flex flex-wrap gap-1">
                      {item.people.map((person) => (
                        <li key={person.personId} className="inline-flex max-w-full">
                          <PersonChip
                            name={person.personName}
                            photoPath={person.personPhoto}
                            isMe={person.personId === meId}
                            size="xs"
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.openPosition !== null && (
                    <>
                      <span className={amberChip}>
                        <UserRoundX aria-hidden className="size-3.5" />
                        {t.programEditor.openPosition}
                      </span>
                      <span className="text-xs leading-4 text-stone">{item.openPosition}</span>
                    </>
                  )}
                  {assign && (
                    <button
                      type="button"
                      onClick={() => setAssigning(item.id)}
                      aria-label={t.assign.addPersonTo(item.title)}
                      className={cn(songButton, "mt-1")}
                    >
                      <UserRoundPlus aria-hidden className="size-3.5" />
                      {t.assign.addPerson}
                    </button>
                  )}
                </div>

                {editable && (
                  <div className="col-span-2 -mb-1.5 flex items-center justify-end gap-1 md:col-span-1 md:-my-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      onClick={() => move(item, "up")}
                      aria-label={t.programEditor.moveUp(item.title)}
                      className={cn(iconButton, i === 0 && "invisible")}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pending}
                      onClick={() => move(item, "down")}
                      aria-label={t.programEditor.moveDown(item.title)}
                      className={cn(iconButton, i === items.length - 1 && "invisible")}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setOpen(item.id)}
                      aria-label={t.programEditor.editItem(item.title)}
                      className="h-11 px-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-paper-sunk"
                    >
                      <Pencil aria-hidden />
                      {t.programEditor.edit}
                    </Button>
                  </div>
                )}
              </div>
            )}
            {open === `songs:${item.id}` && (
              <ItemSongs
                itemId={item.id}
                itemTitle={item.title}
                songs={item.songs}
                onAdd={() => setPicker({ mode: "add", itemId: item.id, itemTitle: item.title })}
                onEdit={(song) =>
                  setPicker({
                    mode: "edit",
                    itemId: item.id,
                    itemTitle: item.title,
                    itemVisibility: item.visibility,
                    use: song,
                  })
                }
                onClose={() => setOpen(null)}
              />
            )}
          </li>
        ))}
      </ol>

      {editable && (
        <div className="border-t border-hairline">
          {open === "new" ? (
            <ProgramItemForm
              target={{ kind: "event", eventId }}
              itemId={null}
              initial={newItem}
              types={types}
              positions={positions}
              onDone={() => setOpen(null)}
            />
          ) : (
            <div className="px-2 py-1.5">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen("new")}
                className="h-11 text-[15px] font-medium text-ink hover:bg-paper-sunk"
              >
                <Plus aria-hidden />
                {t.programEditor.addItem}
              </Button>
            </div>
          )}
        </div>
      )}

      {picker && (
        <SongPicker
          // The song as it is now (an upload refreshes the page under the dialog).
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
      {assign && assigningItem && (
        <AssignDialog
          eventId={eventId}
          target={{
            itemId: assigningItem.id,
            title: assigningItem.title,
            startsAt: assigningItem.startsAt,
            endsAt: assigningItem.effectiveEndsAt,
            neededPositionId: assigningItem.neededPositionId,
            assignments: assigningItem.assignments,
          }}
          positions={assign.positions}
          editableMinistryIds={assign.editableMinistryIds}
          options={assign.options}
          canRegister={assign.canRegister}
          meId={meId}
          onClose={() => setAssigning(null)}
        />
      )}
    </section>
  );
}
