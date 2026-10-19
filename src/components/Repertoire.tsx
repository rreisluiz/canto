"use client";

import { useState, useTransition } from "react";
import Form from "next/form";
import Link from "next/link";
import { Archive, ArchiveRestore, CircleAlert, Pencil, Plus, Search } from "lucide-react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { SongForm } from "@/components/SongForm";
import { SongLinkChips } from "@/components/SongLinkChips";
import { SongKey } from "@/components/SongRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setSongArchived } from "@/lib/actions/songs";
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
 * form at once (the picker's "Editar no repertório"). `archived` lists the
 * archived songs instead ("Mostrar arquivadas"); editors archive a song
 * (it leaves the picker, stays in old programs) and bring it back.
 */
export function Repertoire({
  songs,
  q,
  archived = false,
  editable,
  editId,
}: {
  songs: RepertoireSong[];
  q: string;
  archived?: boolean;
  editable: boolean;
  editId: string | null;
}) {
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiving, startArchiving] = useTransition();
  const archive = (songId: string, value: boolean) =>
    startArchiving(async () => {
      setArchiveError(null);
      const answer = await setSongArchived({ songId, archived: value });
      if (answer.status === "error") setArchiveError(answer.message);
    });
  const listHref = `/gestao/louvor?aba=repertorio${archived ? "&arquivadas=1" : ""}`;
  // A song's id, "new" for "Nova música", or null: no form open.
  const [open, setOpen] = useState<string | null>(
    editable && editId && songs.some((song) => song.id === editId) ? editId : null,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Form action="/gestao/louvor" className="flex grow flex-col gap-1.5" role="search">
          <input type="hidden" name="aba" value="repertorio" />
          {archived && <input type="hidden" name="arquivadas" value="1" />}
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
        {editable && open !== "new" && !archived && (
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
        {archived && <span>· {repertoire.archivedList}</span>}
        {q && (
          <Link
            href={listHref}
            className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
          >
            {repertoire.clear}
          </Link>
        )}
        <Link
          href={archived ? "/gestao/louvor?aba=repertorio" : "/gestao/louvor?aba=repertorio&arquivadas=1"}
          className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
        >
          {archived ? repertoire.showActive : repertoire.showArchived}
        </Link>
      </p>
      {archiveError && (
        <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {archiveError}
        </p>
      )}

      <section className="rounded-[12px] border border-hairline bg-paper">
        {open === "new" && (
          <div className="border-b border-hairline">
            <SongForm songId={null} initial={blank} onDone={() => setOpen(null)} />
          </div>
        )}

        {songs.length === 0 && (
          <p className="px-4 py-3 text-[15px] leading-[22px] text-stone">
            {q
              ? repertoire.noMatch(q)
              : archived
                ? repertoire.emptyArchived
                : editable
                  ? repertoire.emptyEditor
                  : repertoire.empty}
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
                <>
                  <SongForm
                    songId={song.id}
                    songTitle={song.title}
                    initial={valuesOf(song)}
                    onDone={() => setOpen(null)}
                  />
                  {/* Outside the song's form: the panel has its own small forms. */}
                  <section
                    aria-label={t.attachments.title}
                    className="flex flex-col gap-2 border-t border-dashed border-hairline px-4 py-4"
                  >
                    <h3 className="text-sm leading-5 font-medium">{t.attachments.title}</h3>
                    <AttachmentsPanel
                      parent={{ kind: "song", id: song.id }}
                      items={song.files}
                      parentVisibility="members"
                      editable
                      allowLinks={false}
                      hint={t.attachments.songFilesHint}
                    />
                  </section>
                </>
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
                    <AttachmentChips items={song.files} className="mt-1.5 lg:hidden" />
                  </div>
                  <div className="hidden flex-col gap-2 lg:flex">
                    <SongLinkChips links={song.links} />
                    <AttachmentChips items={song.files} />
                  </div>
                  <div className="shrink-0 lg:justify-self-center">
                    {song.defaultKey && <SongKey songKey={song.defaultKey} />}
                  </div>
                  {editable && (
                    <div className="flex shrink-0 items-center">
                    {!archived && (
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
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={archiving}
                      onClick={() => archive(song.id, !archived)}
                      aria-label={
                        archived ? repertoire.unarchiveSong(song.title) : repertoire.archiveSong(song.title)
                      }
                      className="-my-1.5 h-11 shrink-0 px-2 text-sm font-medium text-stone hover:bg-paper-sunk hover:text-ink"
                    >
                      {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                      <span className="max-sm:sr-only">
                        {archived ? repertoire.unarchive : repertoire.archive}
                      </span>
                    </Button>
                    </div>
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
