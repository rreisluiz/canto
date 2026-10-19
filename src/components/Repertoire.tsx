"use client";

import { useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { SongForm } from "@/components/SongForm";
import { SongLinkChips } from "@/components/SongLinkChips";
import { SongKey } from "@/components/SongRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SongFormValues } from "@/lib/domain/songs";
import type { RepertoireSong } from "@/lib/queries/repertoire";
import { t } from "@/i18n/pt-BR";

const { repertoire } = t;

const valuesOf = (song: RepertoireSong): SongFormValues => ({
  title: song.title,
  artist: song.artist ?? "",
  hymnalNumber: song.hymnalNumber?.toString() ?? "",
  defaultKey: song.defaultKey ?? "",
  links: song.links.map((link) => ({ ...link })),
  notes: song.notes ?? "",
});

const blank: SongFormValues = {
  title: "",
  artist: "",
  hymnalNumber: "",
  defaultKey: "",
  links: [],
  notes: "",
};

/**
 * The Repertório: a search (`?q=`, run on the server by `search_songs`)
 * and the songs, each with its detail line, links and key. With `editable`
 * (Louvor leaders and admin), "Nova música" and each song's Editar open
 * the song form in place; one form at a time. `editId` opens one song's
 * form at once (the picker's "Editar no repertório").
 */
export function Repertoire({
  songs,
  q,
  editable,
  editId,
}: {
  songs: RepertoireSong[];
  q: string;
  editable: boolean;
  editId: string | null;
}) {
  // A song's id, "new" for "Nova música", or null: no form open.
  const [open, setOpen] = useState<string | null>(
    editable && editId && songs.some((song) => song.id === editId) ? editId : null,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Form action="/gestao/louvor" className="flex grow flex-col gap-1.5" role="search">
          <label htmlFor="repertoire-q" className="text-sm leading-5 font-medium">
            {repertoire.searchLabel}
          </label>
          <div className="flex gap-2">
            <Input
              id="repertoire-q"
              name="q"
              type="search"
              defaultValue={q}
              maxLength={120}
              placeholder={repertoire.searchPlaceholder}
              className="min-h-11 grow rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass sm:max-w-md"
            />
            <Button
              type="submit"
              variant="outline"
              className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
            >
              <Search aria-hidden />
              {repertoire.search}
            </Button>
          </div>
        </Form>
        {editable && open !== "new" && (
          <Button type="button" onClick={() => setOpen("new")} className="h-11 text-[15px]">
            <Plus aria-hidden />
            {repertoire.newSong}
          </Button>
        )}
      </div>

      <p
        className="flex flex-wrap items-center gap-x-3 text-sm leading-5 text-stone"
        aria-live="polite"
      >
        {q ? repertoire.countFor(songs.length, q) : repertoire.count(songs.length)}
        {q && (
          <Link
            href="/gestao/louvor"
            className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
          >
            {repertoire.clear}
          </Link>
        )}
      </p>

      <section className="rounded-[12px] border border-hairline bg-paper">
        {open === "new" && (
          <div className="border-b border-hairline">
            <SongForm songId={null} initial={blank} onDone={() => setOpen(null)} />
          </div>
        )}

        {songs.length === 0 && (
          <p className="px-4 py-3 text-[15px] leading-[22px] text-stone">
            {q ? repertoire.noMatch(q) : editable ? repertoire.emptyEditor : repertoire.empty}
          </p>
        )}

        <ul className="stagger">
          {songs.map((song) => (
            <li
              key={song.id}
              id={`musica-${song.id}`}
              className="border-t border-hairline first:border-t-0"
            >
              {open === song.id ? (
                <SongForm
                  songId={song.id}
                  songTitle={song.title}
                  initial={valuesOf(song)}
                  onDone={() => setOpen(null)}
                />
              ) : (
                // Desktop: a row of columns (song, links, key, Editar), so
                // the list uses the width; phones: the links under the song.
                <div className="flex items-start gap-3 px-4 py-3 hover:bg-paper-sunk/50 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_3rem_auto] lg:items-center lg:gap-6">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-sm leading-5 font-medium">{song.title}</p>
                    <p className="text-[13px] leading-[18px] text-stone">{song.meta}</p>
                    {song.notes && (
                      <p className="line-clamp-2 text-[13px] leading-[18px] text-stone">
                        {song.notes}
                      </p>
                    )}
                    <SongLinkChips links={song.links} className="mt-1.5 lg:hidden" />
                  </div>
                  <div className="hidden lg:block">
                    <SongLinkChips links={song.links} />
                  </div>
                  <div className="shrink-0 lg:justify-self-center">
                    {song.defaultKey && <SongKey songKey={song.defaultKey} />}
                  </div>
                  {editable && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setOpen(song.id)}
                      aria-label={repertoire.editSong(song.title)}
                      className="-my-1.5 h-11 shrink-0 px-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-paper-sunk"
                    >
                      <Pencil aria-hidden />
                      <span className="max-sm:sr-only">{repertoire.edit}</span>
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
