"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, Music, Plus } from "lucide-react";
import { SongPicker, type PickerTarget } from "@/components/SongPicker";
import { CelebrationBadge, StatusBadge } from "@/components/StatusBadge";
import { formatDateLong, formatTime } from "@/lib/domain/time";
import type { CelebrationSongs } from "@/lib/queries/schedule";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const { louvor } = t;
// Looks like a chip; ::after grows the touch area to 44 px.
const chip =
  "relative inline-flex max-w-full items-center gap-1 rounded-[6px] border border-hairline px-2 py-0.5 text-[13px] leading-[18px] font-medium text-ink after:absolute after:inset-x-0 after:-inset-y-3";

/**
 * "Músicas por sábado" (and the Dia view): each celebration with its Louvor
 * items and their songs with the day's key. With `editable` (Louvor
 * leaders and admin), a song opens the picker to change its key or note,
 * and "Escolher música" adds one (the Slice 2 picker: repertoire, new
 * song or avulsa). An item that needs a song and has none says so.
 */
export function SongsByCelebration({
  celebrations,
  editable,
}: {
  celebrations: CelebrationSongs[];
  editable: boolean;
}) {
  const [picker, setPicker] = useState<PickerTarget | null>(null);

  return (
    <>
      <ul className="stagger grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {celebrations.map((celebration) => {
          const cancelled = celebration.status === "cancelled";
          return (
            <li key={celebration.id}>
              <article className="flex h-full flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4">
                <header className="flex flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] leading-[18px] text-stone first-letter:uppercase">
                    <CelebrationBadge startsAt={celebration.startsAt} />
                    {formatDateLong(celebration.startsAt)}
                  </p>
                  <h3
                    className={cn(
                      "font-display text-lg leading-6 font-medium",
                      cancelled && "text-stone line-through",
                    )}
                  >
                    <Link
                      href={`/gestao/programacao/${celebration.id}`}
                      className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
                    >
                      {celebration.title}
                    </Link>
                  </h3>
                  {cancelled && <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>}
                </header>
                {celebration.items.length === 0 ? (
                  <p className="text-sm leading-5 text-stone">{louvor.noSongItems}</p>
                ) : (
                  <ul className="flex flex-col">
                    {celebration.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col gap-1.5 border-t border-hairline py-2.5 first:border-t-0"
                      >
                        <p className="flex items-baseline gap-2 text-sm leading-5">
                          <span className="tabular text-stone">{formatTime(item.startsAt)}</span>
                          <span className="font-medium">{item.title}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pl-12">
                          {item.songs.map((song) =>
                            editable && !cancelled ? (
                              <button
                                key={song.id}
                                type="button"
                                onClick={() =>
                                  setPicker({
                                    mode: "edit",
                                    itemId: item.id,
                                    itemTitle: item.title,
                                    itemVisibility: item.visibility,
                                    use: song,
                                  })
                                }
                                className={cn(
                                  chip,
                                  "hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass",
                                )}
                              >
                                <Music aria-hidden className="size-3.5 shrink-0 text-stone" />
                                <span className="truncate">{song.title}</span>
                                {song.key && <span className="tabular text-stone">({song.key})</span>}
                              </button>
                            ) : (
                              <span key={song.id} className={chip}>
                                <Music aria-hidden className="size-3.5 shrink-0 text-stone" />
                                <span className="truncate">{song.title}</span>
                                {song.key && <span className="tabular text-stone">({song.key})</span>}
                              </span>
                            ),
                          )}
                          {item.songs.length === 0 && item.needsSong && (
                            <span className="inline-flex items-center gap-1 rounded-[6px] bg-amber-tint px-2 py-0.5 text-xs leading-4 font-medium text-amber">
                              <Clock aria-hidden className="size-3.5" />
                              {louvor.noSongYet}
                            </span>
                          )}
                          {editable && !cancelled && (
                            <button
                              type="button"
                              onClick={() =>
                                setPicker({ mode: "add", itemId: item.id, itemTitle: item.title })
                              }
                              className={cn(
                                chip,
                                "border-dashed text-stone hover:bg-paper-sunk hover:text-ink focus-visible:outline-2 focus-visible:outline-brass",
                              )}
                            >
                              <Plus aria-hidden className="size-3.5 shrink-0" />
                              {louvor.chooseSong}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </li>
          );
        })}
      </ul>
      {picker && (
        <SongPicker
          // The song as it is now (an upload refreshes the page under the dialog).
          target={
            picker.mode === "edit"
              ? {
                  ...picker,
                  use:
                    celebrations
                      .flatMap((celebration) => celebration.items)
                      .find((item) => item.id === picker.itemId)
                      ?.songs.find((song) => song.id === picker.use.id) ?? picker.use,
                }
              : picker
          }
          onClose={() => setPicker(null)}
        />
      )}
    </>
  );
}
