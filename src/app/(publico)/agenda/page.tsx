import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Pin } from "lucide-react";
import { dayParts, Empty, Notice, PageHead } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { PlaceSelect } from "@/components/public/PlaceSelect";
import { wrap } from "@/components/public/wrap";
import { highlightLines } from "@/lib/domain/highlights";
import { publicDays, publicTitle, type PublicDay } from "@/lib/domain/public-days";
import { atLocalDateTime, formatTime, toLocal } from "@/lib/domain/time";
import { loadPublicAgenda, type PublicEvent } from "@/lib/queries/agenda";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.agenda;
type Props = PageProps<"/agenda">;

export const metadata: Metadata = {
  title: `${copy.title} · ${t.app.name}`,
  description: copy.intro,
};

// The public Agenda: the next 8 weeks by day. Public events with their
// theme, the others only as "Reservado" (time and place), so anyone can see
// whether a space is free. ?local= filters by space.
export default function PublicAgendaPage({ searchParams }: Props) {
  return (
    <div className={cn(wrap, "py-10 lg:py-16")}>
      <Suspense
        fallback={
          <>
            <PageHead title={copy.title} />
            <Loading />
          </>
        }
      >
        <Agenda searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Agenda({ searchParams }: Pick<Props, "searchParams">) {
  // The dates below are built on `new Date()` (TZDate), which a prerender refuses.
  await connection();
  const [params, data] = await Promise.all([searchParams, loadPublicAgenda()]);
  const places = new Map<string, string>();
  for (const entry of [...data.events, ...data.slots]) {
    if (entry.locationId && entry.locationName) places.set(entry.locationId, entry.locationName);
  }
  const place = typeof params.local === "string" && places.has(params.local) ? params.local : null;
  const days = publicDays(data.events, data.slots, place);

  return (
    <>
      <PageHead title={copy.title} className="mb-2">
        {places.size > 1 && (
          <PlaceSelect
            places={[...places]
              .map(([id, name]) => ({ id, name }))
              .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))}
            value={place}
          />
        )}
      </PageHead>
      <p className="mb-8">{copy.intro}</p>
      <div className="max-w-[1000px]">
        {data.announcements.length > 0 && (
          <section aria-label={copy.avisos} className="mb-8 flex flex-col gap-3">
            {data.announcements.map((aviso) => (
              <Notice key={aviso.id} tone="papyrus" icon={aviso.pinned ? Pin : undefined}>
                <h2 className="font-extrabold">{aviso.title}</h2>
                {aviso.html && (
                  <div
                    className="markdown-lite"
                    // Safe: rendered by renderMarkdownLite, which escapes everything typed.
                    dangerouslySetInnerHTML={{ __html: aviso.html }}
                  />
                )}
              </Notice>
            ))}
          </section>
        )}
        {days.length === 0 ? (
          <Empty>{copy.empty}</Empty>
        ) : (
          <ol className="border-b border-line">
            {days.map((day) => (
              <Day key={`${day.first}-${day.last}`} day={day} />
            ))}
          </ol>
        )}
        <p className="mt-8 text-soft">{copy.reservedHint}</p>
      </div>
    </>
  );
}

function Day({ day }: { day: PublicDay<PublicEvent> }) {
  const first = atLocalDateTime(day.first, "12:00") ?? new Date();
  const last = atLocalDateTime(day.last, "12:00") ?? first;
  const several = day.first !== day.last;
  return (
    <li className="reveal grid gap-x-8 gap-y-3 border-t border-line py-5 sm:grid-cols-[150px_minmax(0,1fr)]">
      <p className="text-primary max-sm:flex max-sm:items-end max-sm:gap-3">
        <span className="dz block" style={{ "--s": 48, "--S": 53 } as React.CSSProperties}>
          {several
            ? copy.dayRange(toLocal(first).getDate(), toLocal(last).getDate())
            : toLocal(first).getDate()}
        </span>
        <span className="block text-sm font-bold text-ink sm:mt-1.5">
          {several
            ? copy.weekdayRange(dayParts.weekdayShort(first), dayParts.weekdayShort(last))
            : dayParts.weekdayShort(first)}
          , {dayParts.month(last)}
        </span>
      </p>
      <ul className="flex flex-col gap-2">
        {day.entries.map((entry, i) =>
          entry.kind === "reserved" ? (
            <li key={i} className={cn(space, "border-soft bg-reserved")}>
              <time className="tabular font-extrabold">
                {several ? "" : formatTime(entry.startsAt)}
              </time>
              <span>
                <b>{copy.reserved}</b>
                <span className="block">
                  {[entry.locationName, !several && copy.until(formatTime(entry.endsAt))]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
            </li>
          ) : (
            <Event key={entry.event.id} event={entry.event} several={several} />
          ),
        )}
      </ul>
    </li>
  );
}

const space =
  "relative grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 rounded-r-md border-l-[5px] px-4 py-3.5";

function Event({ event, several }: { event: PublicEvent; several: boolean }) {
  const cancelled = event.status === "cancelled";
  const details = [
    cancelled ? copy.cancelled(event.cancelReason) : highlightLinesShort(event),
    event.locationName,
  ].filter(Boolean);
  return (
    <li
      className={cn(
        space,
        cancelled ? "border-danger bg-danger-tint" : "border-space-line bg-space transition-[translate,filter] duration-200 ease-soft hover:translate-x-1 hover:brightness-[.98]",
      )}
    >
      <time className="tabular font-extrabold">{several ? "" : formatTime(event.startsAt)}</time>
      <span>
        <Link
          href={`/agenda/${event.id}`}
          className={cn("font-extrabold after:absolute after:inset-0", cancelled && "line-through")}
        >
          {event.isWorship ? publicTitle(event) : event.title}
        </Link>
        <span className="block">{details.join(". ")}</span>
      </span>
    </li>
  );
}

/** "Mensagem com Alexandre. Louvor com Ministério EON" (the theme is already the title). */
function highlightLinesShort(event: PublicEvent): string {
  const { message } = event.highlights;
  return highlightLines({
    ...event.highlights,
    message: message && message.preachers.length > 0 ? { ...message, theme: null } : null,
  }).join(". ");
}
