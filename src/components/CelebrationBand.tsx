"use client";

import { DayLine, LiveDot, ProgramStrip, useClock } from "@/components/LiveProgram";
import type { TimelineItem } from "@/components/ProgramTimeline";
import { BigLambda } from "@/components/Logo";
import { minutesUntil, programMoments } from "@/lib/domain/program";
import { formatTime } from "@/lib/domain/time";
import { t } from "@/i18n/pt-BR";

const copy = t.celebrations;

/**
 * The petróleo band on top of a celebration. While it happens: the hour of
 * what is on now, huge, with its songs, and "A seguir" beside it. Any other
 * time: `children` (the day, the theme, my part).
 */
export function CelebrationBand({
  items,
  startsAt,
  endsAt,
  now: serverNow,
  live,
  active,
  heading,
  children,
}: {
  items: TimelineItem[];
  startsAt: Date;
  endsAt: Date;
  now: Date;
  /** false freezes the clock (`?agora=`). */
  live: boolean;
  /** Not cancelled, and I may see the program. */
  active: boolean;
  /** The theme and the date, small, over "Agora". */
  heading: React.ReactNode;
  children: React.ReactNode;
}) {
  const now = useClock(serverNow, live && active);
  const rows = active ? programMoments(items, now, startsAt) : [];
  const current = rows.find((row) => row.moment === "now");
  const following = current
    ? rows.filter((row) => row.startsAt > current.startsAt && row.moment !== "past").slice(0, 3)
    : [];
  return (
    <div className="no-print relative -mx-4 -mt-5 overflow-hidden bg-band px-4 py-9 text-on-band sm:-mx-6 sm:px-6 lg:-mx-10 lg:-mt-8 lg:px-10 lg:py-11 min-[1900px]:mx-0 min-[1900px]:mt-0 min-[1900px]:rounded-xl">
      {current && <span aria-hidden className="band-flow pointer-events-none absolute inset-0" />}
      <BigLambda className="-top-[12%] right-[-90px] h-[130%] text-white/7" />
      <div className="relative">
        {current ? (
          <>
            {heading}
            <div className="mt-6">
              <ProgramStrip items={rows} now={now} onBand />
            </div>
            <div className="mt-6 grid items-end gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              {/* A new item takes the stage: the key makes it come in again. */}
              <div key={current.id} aria-live="polite" className="hero-in">
                <p className="flex flex-wrap items-center gap-x-3 font-bold text-band-label">
                  <LiveDot />
                  {copy.nowLabel}, {t.program.left(minutesUntil(current.effectiveEndsAt, now))}
                </p>
                <p className="dz tabular my-5" style={{ "--s": 116, "--S": 167 } as React.CSSProperties}>
                  {formatTime(current.startsAt)}
                </p>
                <h2 className="text-[2.25rem] leading-tight font-extrabold">{current.title}</h2>
                {(current.songList ?? []).length > 0 ? (
                  <ul className="mt-3">
                    {current.songList?.map((song, i) => (
                      <li key={i} className="flex justify-between gap-4 border-t border-white/25 py-2.5">
                        <span>{song.title}</span>
                        {song.key && <span className="font-bold text-band-label">{copy.key(song.key)}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  current.people.length > 0 && (
                    <p className="mt-1">{current.people.map((p) => p.personName).join(", ")}</p>
                  )
                )}
              </div>
              {following.length > 0 && (
                <div>
                  <p className="mb-2 font-bold text-band-label">{copy.nextLabel}</p>
                  <ol key={current.id} className="hero-in">
                    {following.map((item) => (
                      <li key={item.id} className="grid grid-cols-[72px_1fr] gap-4 border-t border-white/25 py-3.5">
                        <span className="tabular font-bold">{formatTime(item.startsAt)}</span>
                        <span>
                          <span className="block font-bold">{item.title}</span>
                          {(item.songs || item.people.length > 0) && (
                            <span className="block text-sm text-white/85">
                              {item.songs || item.people.map((p) => p.personName).join(", ")}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {active && <DayLine startsAt={startsAt} endsAt={endsAt} now={now} />}
            {children}
          </>
        )}
      </div>
    </div>
  );
}
