"use client";

import { useMemo, useState, useTransition } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, TriangleAlert } from "lucide-react";
import { AttachmentChips } from "@/components/AttachmentChips";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Empty, ErrorText, Field, Notice, Rows } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { SongForm } from "@/components/SongForm";
import { SongLinkChips } from "@/components/SongLinkChips";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { setSongArchived } from "@/lib/actions/songs";
import { matchesSearch } from "@/lib/domain/people";
import type { SongFormValues } from "@/lib/domain/songs";
import { formatDayMonth } from "@/lib/domain/time";
import type { RepertoireSong } from "@/lib/queries/repertoire";
import { t } from "@/i18n/pt-BR";

const { repertoire, songbook: copy } = t;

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

type Order = keyof typeof copy.orders;
const time = (song: RepertoireSong) => song.lastSungAt?.getTime() ?? 0;
const byTitle = (a: RepertoireSong, b: RepertoireSong) => a.title.localeCompare(b.title, "pt-BR");
const compare: Record<Order, (a: RepertoireSong, b: RepertoireSong) => number> = {
  title: byTitle,
  recent: (a, b) => time(b) - time(a) || byTitle(a, b),
  rested: (a, b) => time(a) - time(b) || byTitle(a, b),
  most: (a, b) => b.timesSung - a.timesSung || byTitle(a, b),
};

/**
 * Repertório: the songs library. The list is small, so the search, the key
 * and the order work here, at once. A song opens on the side with its
 * references and notes; Louvor's editors change or archive it there.
 * `archived` lists the archived ones instead.
 */
export function Repertoire({
  songs,
  archived = false,
  editable,
  openId,
}: {
  songs: RepertoireSong[];
  archived?: boolean;
  editable: boolean;
  openId: string | null;
}) {
  const [query, setQuery] = useState("");
  const [key, setKey] = useState("");
  const [order, setOrder] = useState<Order>("title");
  /** A song's id, "new", or null. */
  const [open, setOpen] = useState<string | null>(openId);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const keys = useMemo(
    () => [...new Set(songs.flatMap((s) => s.defaultKey ?? []))].sort(),
    [songs],
  );
  const shown = songs
    .filter((s) => key === "" || s.defaultKey === key)
    .filter(
      (s) =>
        query.trim() === "" ||
        matchesSearch(`${s.title} ${s.artist ?? ""} ${s.hymnalNumber ?? ""}`, query),
    )
    .sort(compare[order]);
  const song = songs.find((s) => s.id === open) ?? null;
  const close = () => {
    setOpen(null);
    setEditing(false);
    setError(null);
  };
  const archive = (songId: string) =>
    startTransition(async () => {
      const answer = await setSongArchived({ songId, archived: !archived });
      if (answer.status === "error") setError(answer.message);
      else close();
    });

  return (
    <>
      <div className="grid grid-cols-2 items-end gap-4 xl:grid-cols-[minmax(0,1fr)_8rem_15rem_auto]">
        <Field label={copy.search} htmlFor="busca" className="min-w-0 max-xl:col-span-2">
          <Input
            id="busca"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
          />
        </Field>
        <Field label={copy.key} htmlFor="tom" className="min-w-0">
          <select id="tom" value={key} onChange={(e) => setKey(e.target.value)} className={fieldClass}>
            <option value="">{copy.allKeys}</option>
            {keys.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        <Field label={copy.order} htmlFor="ordem" className="min-w-0">
          <select
            id="ordem"
            value={order}
            onChange={(e) => setOrder(e.target.value as Order)}
            className={fieldClass}
          >
            {(Object.keys(copy.orders) as Order[]).map((o) => (
              <option key={o} value={o}>
                {copy.orders[o]}
              </option>
            ))}
          </select>
        </Field>
        {editable && !archived && (
          <Button type="button" onClick={() => setOpen("new")} className="max-xl:order-first max-xl:col-span-2 max-xl:justify-self-start">
            <Plus aria-hidden />
            {repertoire.newSong}
          </Button>
        )}
      </div>
      <p className="mt-6 mb-3" aria-live="polite">
        {query || key ? repertoire.count(shown.length) : copy.caption}
      </p>
      {shown.length === 0 ? (
        <Empty>
          {query || key
            ? repertoire.noMatch(query || key)
            : archived
              ? repertoire.emptyArchived
              : editable
                ? repertoire.emptyEditor
                : repertoire.empty}
        </Empty>
      ) : (
        <Rows>
          {shown.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setOpen(s.id)}
                aria-label={copy.open(s.title)}
                className="grid w-full grid-cols-[48px_minmax(0,1fr)] items-center gap-x-3 px-1 py-4 text-left hover:bg-sunken/70 sm:grid-cols-[56px_minmax(0,1fr)_200px]"
              >
                <span className="text-[1.75rem] font-extrabold text-primary">{s.defaultKey ?? "–"}</span>
                <span className="min-w-0">
                  <span className="block font-bold">{s.title}</span>
                  <span className="block text-sm text-soft">
                    {[s.artist, s.hymnalNumber && copy.hymn(s.hymnalNumber)].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="col-start-2 text-sm sm:col-start-3">
                  {s.lastSungAt ? (
                    <>
                      {formatDayMonth(s.lastSungAt)}
                      <span className="text-soft max-sm:before:content-[',_'] sm:block">
                        {copy.times(s.timesSung)}
                      </span>
                    </>
                  ) : (
                    <span className="text-soft">{copy.never}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </Rows>
      )}

      <Sheet
        open={open === "new" || song !== null}
        onClose={close}
        title={song?.title ?? repertoire.newSong}
      >
        {open === "new" && <SongForm songId={null} initial={blank} onDone={close} />}
        {song && editing && (
          <div className="flex flex-col gap-8">
            <SongForm
              songId={song.id}
              songTitle={song.title}
              initial={valuesOf(song)}
              onDone={() => setEditing(false)}
            />
            {/* Outside the song's form: the panel has its own small forms. */}
            <section aria-label={copy.files} className="flex flex-col gap-2 border-t border-line pt-5">
              <h3 className="font-bold">{copy.files}</h3>
              <AttachmentsPanel
                parent={{ kind: "song", id: song.id }}
                items={song.files}
                parentVisibility="members"
                editable
                allowLinks={false}
                hint={t.attachments.songFilesHint}
              />
            </section>
          </div>
        )}
        {song && !editing && (
          <div className="flex flex-col gap-7">
            <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-y-2">
              <dt className="text-soft">{copy.defaultKey}</dt>
              <dd className="font-bold">{song.defaultKey ?? copy.noKey}</dd>
              <dt className="text-soft">{copy.lastTime}</dt>
              <dd className="font-bold">
                {song.lastSungAt ? formatDayMonth(song.lastSungAt) : copy.never}
              </dd>
              <dt className="text-soft">{copy.sung}</dt>
              <dd className="font-bold">{copy.times(song.timesSung)}</dd>
            </dl>
            <section>
              <h3 className="mb-2 font-bold">{copy.references}</h3>
              {song.links.length + song.files.length === 0 ? (
                <p className="text-soft">{copy.noReferences}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  <SongLinkChips links={song.links} />
                  <AttachmentChips items={song.files} />
                </div>
              )}
            </section>
            {song.notes && (
              <section>
                <h3 className="mb-1 font-bold">{copy.notes}</h3>
                <p className="whitespace-pre-line">{song.notes}</p>
              </section>
            )}
            {error && <ErrorText>{error}</ErrorText>}
            {editable && (
              <>
                {!archived && (
                  <Notice icon={TriangleAlert}>
                    <p>{copy.warning}</p>
                  </Notice>
                )}
                <div className="flex flex-wrap gap-3">
                  {!archived && (
                    <Button type="button" onClick={() => setEditing(true)}>
                      <Pencil aria-hidden />
                      {copy.edit}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => archive(song.id)}
                  >
                    {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                    {archived ? repertoire.unarchive : repertoire.archive}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}

