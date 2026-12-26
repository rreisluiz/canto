import { Music, Users } from "lucide-react";
import { formatTime } from "@/lib/domain/time";
import type { EditorItem } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.board.preview;

/** "Sede, tom E" */
export const songLine = (song: { title: string; key: string | null }) =>
  [song.title, song.key && t.saturday.songKey(song.key)].filter(Boolean).join(", ");

/** What only the team reads, on teal, with the ministry's name in bold. */
export function TeamNotes({ item }: { item: Pick<EditorItem, "notes"> }) {
  if (item.notes.length === 0) return null;
  return (
    <div className="mt-2 flex max-w-prose gap-2.5 rounded-md bg-space px-3.5 py-2.5">
      <Users aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
      <p>
        {item.notes.map((note, i) => (
          <span key={note.id}>
            {i > 0 && " "}
            {note.ministryName && <b>{note.ministryName}: </b>}
            {note.body}
          </span>
        ))}
      </p>
    </div>
  );
}

/** "Ver como Público" and "Ver como Equipe": the program as each one reads it. */
export function ProgramPreview({
  as,
  title,
  lines,
  items,
}: {
  as: "public" | "team";
  title: string;
  /** "Mensagem com Beatriz." */
  lines: string[];
  items: EditorItem[];
}) {
  const seen = as === "team" ? items : items.filter((item) => item.visibility === "public");
  const notes = items.reduce((sum, item) => sum + item.notes.length, 0);
  return (
    <div>
      <div className="rounded-xl bg-papyrus px-5 py-6 sm:px-8 sm:py-8">
        <h2 className="font-display text-[2rem] leading-tight">{title}</h2>
        {lines.length > 0 && <p className="mt-1.5">{lines.join(". ")}.</p>}
        <ol className="mt-5">
          {seen.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[62px_minmax(0,1fr)] gap-x-4 border-t border-ink/15 py-3"
            >
              <span className="tabular font-extrabold">{formatTime(item.startsAt)}</span>
              <div>
                <p className="font-bold">{item.title}</p>
                {item.description && <p>{item.description}</p>}
                {item.songs.map((song) => (
                  <p key={song.id} className="flex items-center gap-2">
                    <Music aria-hidden className="size-5 text-primary" />
                    {songLine(song)}
                  </p>
                ))}
                {as === "team" && item.people.length > 0 && (
                  <p>{item.people.map((p) => p.personName).join(", ")}</p>
                )}
                {as === "team" && <TeamNotes item={item} />}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-4 text-soft">
        {as === "team" ? copy.teamFoot : copy.publicFoot(items.length - seen.length, notes)}
      </p>
    </div>
  );
}
