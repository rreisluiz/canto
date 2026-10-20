"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Check, CircleAlert, Music, PenLine, Plus, TriangleAlert, X } from "lucide-react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { sheetContent } from "@/components/sheet";
import { SongLinkChips } from "@/components/SongLinkChips";
import { SongKey } from "@/components/SongRow";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  addSongToItem,
  removeSongUse,
  saveFreeSongToLibrary,
  searchSongs,
  updateSongUse,
  type SongActionResult,
  type SongChoice,
} from "@/lib/actions/songs";
import type { AttachmentView } from "@/lib/domain/attachments";
import { hasSongTitled } from "@/lib/domain/songs";
import type { SongLink, VisibilityLevel } from "@/lib/domain/types";
import type { EditorSong } from "@/lib/queries/programacao";
import type { RepertoireSong } from "@/lib/queries/repertoire";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { songPicker } = t;

/** How long the search waits after the last key press. */
const SEARCH_DELAY_MS = 250;

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const labelText = "text-sm leading-5 font-medium";
const hint = "text-sm leading-5 text-stone";
const caption = "text-xs leading-4 font-semibold tracking-wide text-stone uppercase";
const row =
  "flex min-h-14 cursor-pointer items-center gap-3 rounded-none border-t border-hairline px-4 py-2 text-[15px] first:border-t-0";

/** The library song a choice points to, with what "Do repertório" shows. */
type LibrarySong = {
  id: string;
  title: string;
  notes: string | null;
  links: readonly SongLink[];
  /** Its files in the repertoire (Slice 7). */
  files: readonly AttachmentView[];
};

/**
 * What the dialog is about: adding to an item, or one song already in it.
 * `itemVisibility`: the item's level, the most open a day's file may be.
 */
export type PickerTarget =
  | { mode: "add"; itemId: string; itemTitle: string; itemVisibility?: VisibilityLevel }
  | {
      mode: "edit";
      itemId: string;
      itemTitle: string;
      itemVisibility?: VisibilityLevel;
      use: EditorSong;
    };

/**
 * The song picker (mockup "Seletor de música"), a bottom sheet on phones.
 * Adding: search the repertoire (accents ignored, on the server), choose a
 * song, or add what was typed to the repertoire (title only) or as an
 * avulsa for this day; then the day's key (starts as the song's key), the
 * song's own references ("Do repertório", by link, never copied) and a
 * note only for this day. Editing a song already in the item: its key and
 * note, or Remover. Closes once saved.
 */
export function SongPicker({ target, onClose }: { target: PickerTarget; onClose: () => void }) {
  const id = useId();
  const editing = target.mode === "edit" ? target.use : null;

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RepertoireSong[] | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const [choice, setChoice] = useState<
    | { kind: "library"; song: RepertoireSong }
    | { kind: "new"; title: string }
    | { kind: "free"; title: string }
    | null
  >(null);
  const [key, setKey] = useState(editing ? (editing.dayKey ?? editing.song?.defaultKey ?? "") : "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [result, setResult] = useState<SongActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const latestSearch = useRef(0);
  const detailsRef = useRef<HTMLDivElement>(null);
  const keyRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Searches on the server a moment after typing stops; an answer to an
  // older search is ignored. The empty search lists the whole repertoire.
  useEffect(() => {
    if (editing) return;
    const searchId = ++latestSearch.current;
    const timer = setTimeout(
      async () => {
        const found = await searchSongs(query.trim());
        if (searchId !== latestSearch.current) return;
        setSearchFailed(found === null);
        if (found) setResults(found);
      },
      query.trim() === "" ? 0 : SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [query, editing]);

  const typed = query.trim();
  const library: LibrarySong | null = editing
    ? editing.song
    : choice?.kind === "library"
      ? choice.song
      : null;

  function choose(next: NonNullable<typeof choice>) {
    setChoice(next);
    setKey(next.kind === "library" ? (next.song.defaultKey ?? "") : "");
    setResult(null);
    // The details are under the list: bring them into view, ready to type the key.
    requestAnimationFrame(() => {
      detailsRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      keyRef.current?.focus({ preventScroll: true });
    });
  }

  const run = (action: () => Promise<SongActionResult>) =>
    startTransition(async () => {
      const answer = await action();
      if (answer.status === "ok") onClose();
      else setResult(answer);
    });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing) {
      run(() => updateSongUse({ itemId: target.itemId, useId: editing.id, key, notes }));
      return;
    }
    if (!choice) return;
    const picked: SongChoice =
      choice.kind === "library" ? { kind: "library", songId: choice.song.id } : choice;
    run(() => addSongToItem({ itemId: target.itemId, choice: picked, key, notes }));
  }

  const title = editing
    ? songPicker.editTitle(editing.title, target.itemTitle)
    : songPicker.addTitle(target.itemTitle);
  const showDetails = editing !== null || choice !== null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        // Start where the work is: the search, or the key of a song being edited.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (editing ? keyRef : searchRef).current?.focus();
        }}
        className={sheetContent}
      >
        <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
          <DialogTitle className="font-display text-lg leading-6 font-medium">{title}</DialogTitle>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={songPicker.close}
              className="size-11 shrink-0 text-ink hover:bg-paper-sunk"
            >
              <X aria-hidden />
            </Button>
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          {editing ? songPicker.onlyToday : songPicker.searchHint}
        </DialogDescription>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!editing && (
            <Command
              label={songPicker.searchLabel}
              shouldFilter={false}
              className="h-auto shrink-0 overflow-visible rounded-none bg-paper"
            >
              <div className="flex flex-col gap-1.5 px-4 pb-3">
                <label htmlFor={`${id}-search`} className="text-[13px] leading-[18px] text-stone">
                  {songPicker.searchLabel}
                </label>
                <div className="rounded-[8px] border border-hairline has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass [&_[data-slot=command-input-wrapper]]:h-11 [&_[data-slot=command-input-wrapper]]:border-b-0">
                  <CommandInput
                    ref={searchRef}
                    id={`${id}-search`}
                    value={query}
                    onValueChange={setQuery}
                    className="h-11 text-[15px]"
                  />
                </div>
                <p className="text-xs leading-4 text-stone">{songPicker.searchHint}</p>
              </div>

              <CommandList className="max-h-none border-t border-hairline">
                {results === null && !searchFailed && (
                  <p className="px-4 py-3 text-sm text-stone">{songPicker.searching}</p>
                )}
                {searchFailed && (
                  <p role="alert" className="flex items-start gap-1.5 px-4 py-3 text-sm text-wine">
                    <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                    {songPicker.searchError}
                  </p>
                )}
                {results?.length === 0 && typed === "" && (
                  <p className="px-4 py-3 text-sm text-stone">{t.repertoire.empty}</p>
                )}
                {results?.length === 0 && typed !== "" && (
                  <p className="px-4 py-3 text-sm text-stone">{songPicker.noResults}</p>
                )}
                {results?.map((song) => {
                  const chosen = choice?.kind === "library" && choice.song.id === song.id;
                  return (
                    <CommandItem
                      key={song.id}
                      value={song.id}
                      onSelect={() => choose({ kind: "library", song })}
                      className={cn(row, chosen && "bg-paper-sunk")}
                    >
                      {chosen ? (
                        <Check aria-hidden className="size-[18px] text-ink" />
                      ) : (
                        <Music aria-hidden className="size-[18px] text-stone" />
                      )}
                      <span className="flex min-w-0 grow flex-col">
                        <span className="text-sm leading-5 font-medium">
                          {song.title}
                          {chosen && <span className="sr-only"> ({songPicker.chosen})</span>}
                        </span>
                        <span className="text-[13px] leading-[18px] text-stone">{song.meta}</span>
                      </span>
                      {song.defaultKey && <SongKey songKey={song.defaultKey} />}
                    </CommandItem>
                  );
                })}
                {typed !== "" && results !== null && !hasSongTitled(results, typed) && (
                  <CommandItem
                    value="__new"
                    onSelect={() => choose({ kind: "new", title: typed })}
                    className={cn(row, "font-medium", choice?.kind === "new" && "bg-paper-sunk")}
                  >
                    <Plus aria-hidden className="size-[18px] text-ink" />
                    {songPicker.createNew(typed)}
                  </CommandItem>
                )}
                {typed !== "" && results !== null && (
                  <CommandItem
                    value="__free"
                    onSelect={() => choose({ kind: "free", title: typed })}
                    className={cn(
                      row,
                      "text-stone",
                      choice?.kind === "free" && "bg-paper-sunk text-ink",
                    )}
                  >
                    <PenLine aria-hidden className="size-[18px] text-stone" />
                    {songPicker.useFree(typed)}
                  </CommandItem>
                )}
              </CommandList>
            </Command>
          )}

          {showDetails && (
            <div
              ref={detailsRef}
              className="flex flex-col gap-3 border-t border-hairline px-4 pt-3 pb-5"
            >
              {choice?.kind === "new" && <p className={hint}>{songPicker.newHint(choice.title)}</p>}
              {choice?.kind === "free" && (
                <p className={hint}>{songPicker.freeHint(choice.title)}</p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label htmlFor={`${id}-key`} className={`${labelText} grow`}>
                  {songPicker.dayKey}
                </label>
                <Input
                  ref={keyRef}
                  id={`${id}-key`}
                  maxLength={12}
                  value={key}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setResult(null);
                  }}
                  aria-describedby={`${id}-key-hint`}
                  className={cn(control, "w-28 font-medium")}
                />
                <p id={`${id}-key-hint`} className={`${hint} w-full text-right`}>
                  {songPicker.dayKeyHint}
                </p>
              </div>

              {library && (
                <section
                  aria-labelledby={`${id}-library`}
                  className="flex flex-col gap-2 rounded-[8px] border border-hairline px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <h3 id={`${id}-library`} className={caption}>
                      {songPicker.fromLibrary}
                    </h3>
                    <Link
                      href={`/gestao/louvor?aba=repertorio&q=${encodeURIComponent(library.title)}&editar=${library.id}`}
                      className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
                    >
                      {songPicker.editInLibrary}
                    </Link>
                  </div>
                  <AttachmentChips items={library.files} />
                  <SongLinkChips links={library.links} />
                  {library.notes && (
                    <p className="text-[13px] leading-[18px] whitespace-pre-line text-stone">
                      {library.notes}
                    </p>
                  )}
                  {library.links.length === 0 && library.files.length === 0 && !library.notes && (
                    <p className="text-[13px] leading-[18px] text-stone">
                      {songPicker.noReferences}
                    </p>
                  )}
                  <p className="flex items-start gap-1.5 text-xs leading-4 text-stone">
                    <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                    {songPicker.editInLibraryWarning}
                  </p>
                </section>
              )}

              <div className="flex flex-col gap-1.5 rounded-[8px] border border-dashed border-hairline bg-paper-sunk px-3 py-2.5">
                <label htmlFor={`${id}-notes`} className={caption}>
                  {songPicker.onlyToday}
                </label>
                <textarea
                  id={`${id}-notes`}
                  rows={2}
                  maxLength={300}
                  value={notes}
                  placeholder={songPicker.dayNoteHint}
                  aria-label={songPicker.dayNote}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setResult(null);
                  }}
                  className={`${control} py-2`}
                />
                {/* This day's own files and links: before the repertoire's on the day. */}
                {editing ? (
                  <AttachmentsPanel
                    parent={{ kind: "use", id: editing.id }}
                    items={editing.files}
                    parentVisibility={target.itemVisibility ?? "public"}
                    editable
                    hint={t.attachments.dayFilesHint}
                  />
                ) : (
                  <p className={hint}>{t.attachments.afterAdding}</p>
                )}
              </div>

              {result?.status === "error" && (
                <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {result.message}
                </p>
              )}

              <Button type="submit" disabled={pending} className="h-11 w-full text-[15px]">
                {editing
                  ? pending
                    ? songPicker.saving
                    : songPicker.save
                  : pending
                    ? songPicker.adding
                    : songPicker.submit}
              </Button>
              {editing && editing.song === null && (
                <div className="flex flex-col gap-1.5 rounded-[8px] border border-hairline px-3 py-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      run(() => saveFreeSongToLibrary({ itemId: target.itemId, useId: editing.id }))
                    }
                    className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
                  >
                    <Plus aria-hidden />
                    {songPicker.saveToLibrary}
                  </Button>
                  <p className={hint}>{songPicker.saveToLibraryHint(editing.title)}</p>
                </div>
              )}
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    run(() => removeSongUse({ itemId: target.itemId, useId: editing.id }))
                  }
                  className="h-11 text-[15px] text-wine hover:bg-wine-tint hover:text-wine"
                >
                  {songPicker.remove}
                </Button>
              )}
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
