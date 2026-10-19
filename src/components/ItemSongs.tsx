"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CircleAlert, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moveSongUse, type SongActionResult } from "@/lib/actions/songs";
import type { EditorSong } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { songPicker } = t;

const iconButton =
  "size-11 text-ink hover:bg-paper focus-visible:outline-2 focus-visible:outline-brass";

/**
 * One program item's songs, under its row in the editor (Louvor leaders and
 * admin): in order, each with its key, ↑ ↓ for a medley's order and Editar
 * (the picker, for the day's key and note); "Adicionar música" opens the
 * picker.
 */
export function ItemSongs({
  itemId,
  itemTitle,
  songs,
  onAdd,
  onEdit,
  onClose,
}: {
  itemId: string;
  itemTitle: string;
  songs: EditorSong[];
  onAdd: () => void;
  onEdit: (song: EditorSong) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const move = (song: EditorSong, direction: "up" | "down") =>
    startTransition(async () => {
      setError(null);
      const answer: SongActionResult = await moveSongUse({ itemId, useId: song.id, direction });
      if (answer.status === "error") setError(answer.message);
    });

  return (
    <section
      aria-label={songPicker.panelTitle(itemTitle)}
      className="flex animate-fade-down flex-col gap-2 border-t border-dashed border-hairline bg-paper-sunk px-4 py-3"
    >
      <h3 className="text-sm leading-5 font-semibold">{songPicker.panelTitle(itemTitle)}</h3>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      {songs.length === 0 ? (
        <p className="text-sm leading-5 text-stone">{songPicker.panelEmpty}</p>
      ) : (
        <ol className="stagger flex flex-col">
          {songs.map((song, i) => (
            <li
              key={song.id}
              className="flex items-center gap-2 border-t border-hairline py-1 first:border-t-0"
            >
              <span className="tabular w-5 shrink-0 text-sm leading-5 text-stone">{i + 1}</span>
              <span className="flex min-w-0 grow flex-col">
                <span className="text-sm leading-5 font-medium">
                  {song.title}
                  {song.key && <span className="font-normal text-stone"> · {song.key}</span>}
                </span>
                {(song.song === null || song.notes) && (
                  <span className="text-[13px] leading-[18px] text-stone">
                    {[song.song === null && songPicker.free, song.notes]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending}
                onClick={() => move(song, "up")}
                aria-label={songPicker.moveUp(song.title)}
                className={cn(iconButton, i === 0 && "invisible")}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending}
                onClick={() => move(song, "down")}
                aria-label={songPicker.moveDown(song.title)}
                className={cn(iconButton, i === songs.length - 1 && "invisible")}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onEdit(song)}
                aria-label={songPicker.editSong(song.title)}
                className="h-11 px-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-paper"
              >
                <Pencil aria-hidden />
                <span className="max-sm:sr-only">{songPicker.edit}</span>
              </Button>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onAdd}
          className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
        >
          <Plus aria-hidden />
          {songPicker.add}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          className="h-11 text-[15px] hover:bg-paper"
        >
          {songPicker.close}
        </Button>
      </div>
    </section>
  );
}
