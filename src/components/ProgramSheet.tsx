import { preacherLine } from "@/components/EventRow";
import { EpopeiaMark } from "@/components/Logo";
import type { Day } from "@/components/saturday/loadDay";
import { formatTime, formatTimeRange, toLocal } from "@/lib/domain/time";
import { dayParts } from "@/components/kit";
import { t } from "@/i18n/pt-BR";

const copy = t.sheet;

/**
 * One A4 page: the day and the theme, then the program. On screen it is the
 * same page, always white, so what you see is what prints.
 */
export function ProgramSheet({
  day,
  forTeam,
  showOpen,
}: {
  day: Day;
  forTeam: boolean;
  /** Who plans also reads what is still "Em aberto". */
  showOpen: boolean;
}) {
  const { event, items, lines } = day.data;
  const shown = forTeam ? items : items.filter((item) => item.visibility === "public");
  const under = [preacherLine({ ...event, highlights: lines.highlights }), lines.passage].filter(Boolean);
  const duties = day.teams.flatMap((team) =>
    team.rows.flatMap(({ position, cell, assignments }) => {
      const names = assignments.filter((a) => a.status !== "declined").map((a) => a.personName);
      if (names.length === 0 && !(showOpen && cell.missing > 0)) return [];
      // "Responsável" alone doesn't say of what.
      const repeated = day.teams.some(
        (other) => other !== team && other.rows.some((row) => row.position.name === position.name),
      );
      const name = repeated ? `${team.ministryName}, ${position.name.toLowerCase()}` : position.name;
      return [{ id: position.id, name, names: [...new Set(names)].join(", ") }];
    }),
  );

  return (
    <article
      className="paper-sheet flex w-full max-w-[210mm] flex-col bg-white p-6 text-ink shadow-sm sm:min-h-[297mm] sm:p-[16mm] print:min-h-0 print:max-w-none print:p-0 print:shadow-none"
    >
      <header className="flex items-start gap-6 border-b-2 border-ink pb-5">
        <p className="shrink-0 font-extrabold">
          <span className="dz block" style={{ "--s": 62, "--S": 74 } as React.CSSProperties}>
            {toLocal(event.startsAt).getDate()}
          </span>
          <span className="mt-2 block text-sm leading-tight">
            {dayParts.weekday(event.startsAt)}
            <br />
            {dayParts.monthLong(event.startsAt)}
          </span>
        </p>
        <div className="min-w-0 flex-1">
          <h2 className="nm" style={{ "--s": 38, "--S": 52 } as React.CSSProperties}>
            {lines.theme ?? event.title}
          </h2>
          {under.length > 0 && <p className="mt-2">{under.join(". ")}</p>}
        </div>
        <EpopeiaMark className="h-14 w-11 max-sm:hidden" dots="fill-current" />
      </header>

      <div className={forTeam ? "grid flex-1 gap-x-8 gap-y-6 pt-2 sm:grid-cols-[minmax(0,1fr)_170px] print:grid-cols-[minmax(0,1fr)_170px]" : "flex-1 pt-2"}>
        <ol>
          {shown.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[62px_minmax(0,1fr)] gap-x-4 border-b border-line py-2 break-inside-avoid print:py-[5px] print:leading-snug"
            >
              <span className="tabular font-extrabold">{formatTime(item.startsAt)}</span>
              <div className="min-w-0">
                <p className="font-bold">{item.title}</p>
                {item.description && <p className="text-sm">{item.description}</p>}
                {item.songs.map((song) => (
                  <p key={song.id} className="text-sm">
                    {song.key ? t.publicPages.songKey(song.title, song.key) : song.title}
                  </p>
                ))}
                {forTeam &&
                  item.notes.map((note) => (
                    <p key={note.id} className="mt-1 border-l-[3px] border-ink pl-2.5 text-sm">
                      {note.ministryName ? `${note.ministryName}: ${note.body}` : note.body}
                    </p>
                  ))}
              </div>
            </li>
          ))}
        </ol>
        {forTeam && duties.length > 0 && (
          <section className="pt-2">
            <h3 className="mb-2 text-lg font-extrabold">{copy.team}</h3>
            <dl>
              {duties.map((duty) => (
                <div key={duty.id} className="mb-2 leading-snug print:mb-1.5 print:leading-tight break-inside-avoid">
                  <dt className="text-xs">{duty.name}</dt>
                  <dd className="text-sm font-bold">{duty.names || copy.vacant}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      <footer className="pt-6 text-xs">
        {forTeam
          ? copy.teamFooter
          : copy.publicFooter(event.locationName, formatTimeRange(event.startsAt, event.endsAt))}
      </footer>
    </article>
  );
}
