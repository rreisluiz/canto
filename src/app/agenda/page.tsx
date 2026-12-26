import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight, Lock, MapPin, Pin } from "lucide-react";
import { HighlightLines } from "@/components/HighlightLines";
import { Loading } from "@/components/Loading";
import { CelebrationBadge } from "@/components/StatusBadge";
import { publicAgenda, type AgendaEntry } from "@/lib/domain/agenda";
import { formatDateLong, formatTimeRange, formatWeekRange, atLocalDateTime } from "@/lib/domain/time";
import { loadPublicAgenda, type PublicAnnouncement, type PublicEvent } from "@/lib/queries/agenda";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.agenda.title} · ${t.app.name}` };

const { agenda } = t;

// The public agenda (Step 5.7, mockup "Agenda pública (sem login)"): the
// next 8 weeks by day, public events with time, title, place and the
// Mensagem / Louvor lines, the others as "Reservado" (time and place only),
// public avisos on top, a filter by place. Nobody's name but the Mensagem
// line, no photos, no contacts. The data is cached for 5 minutes; only
// ?local= is read per request.
export default function PublicAgendaPage({ searchParams }: PageProps<"/agenda">) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="text-title font-extrabold tracking-tight">{agenda.title}</h1>
        <p className="text-base text-soft">{agenda.intro}</p>
      </div>
      <Suspense fallback={<Loading />}>
        <Agenda searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Agenda({ searchParams }: Pick<PageProps<"/agenda">, "searchParams">) {
  // Request time: with no session, ?local= alone doesn't stop Next from
  // prerendering what follows, and the dates below are built on `new Date()`
  // (TZDate), which a prerender refuses. The data stays cached for 5 minutes.
  await connection();
  const [params, data] = await Promise.all([searchParams, loadPublicAgenda()]);
  const places = new Map<string, string>();
  for (const entry of [...data.events, ...data.slots]) {
    if (entry.locationId && entry.locationName) places.set(entry.locationId, entry.locationName);
  }
  const locations = [...places].sort(([, a], [, b]) => a.localeCompare(b, "pt-BR"));
  const locationId =
    typeof params.local === "string" && places.has(params.local) ? params.local : null;
  const weeks = publicAgenda(data.events, data.slots, data.from, data.to, locationId);

  return (
    <>
      {locations.length > 1 && (
        <nav aria-label={agenda.locations} className="flex flex-wrap gap-2">
          {[[null, agenda.allLocations] as const, ...locations].map(([id, name]) => (
            <Link
              key={id ?? "all"}
              href={id ? `/agenda?local=${id}` : "/agenda"}
              aria-current={id === locationId ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-3 focus-visible:outline-gold",
                id === locationId
                  ? "border-ink bg-sunken text-ink"
                  : "border-line bg-surface text-soft hover:text-ink",
              )}
            >
              {name}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-start lg:gap-8">
        {data.announcements.length > 0 && (
          <section
            aria-labelledby="agenda-avisos"
            className="flex flex-col gap-3 lg:sticky lg:top-20 lg:order-2"
          >
            <h2 id="agenda-avisos" className="text-section font-extrabold tracking-tight">
              {agenda.avisos}
            </h2>
            <ul className="stagger flex flex-col gap-3">
              {data.announcements.map((aviso) => (
                <li key={aviso.id}>
                  <PublicAnnouncementCard aviso={aviso} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-col gap-8 lg:order-1">
          {weeks.map((week) => (
            <section key={week.start} aria-labelledby={`semana-${week.start}`} className="flex flex-col gap-3">
              <h2
                id={`semana-${week.start}`}
                className="text-xs font-semibold tracking-[0.06em] text-soft uppercase"
              >
                {agenda.week(formatWeekRange(week.start, week.end))}
              </h2>
              {week.days.length === 0 ? (
                <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-soft">
                  {agenda.emptyWeek}
                </p>
              ) : (
                week.days.map((day) => (
                  <div key={day.day} className="flex flex-col gap-2">
                    <h3 className="text-base font-semibold first-letter:uppercase">
                      {formatDateLong(atLocalDateTime(day.day, "12:00") ?? new Date(Number.NaN))}
                    </h3>
                    <ul className="stagger overflow-hidden rounded-lg border border-line bg-surface">
                      {day.entries.map((entry, i) => (
                        <li key={i} className="border-line not-first:border-t">
                          <AgendaRow entry={entry} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </section>
          ))}
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-x-2 text-sm text-soft">
        {agenda.member}
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          {agenda.signIn}
        </Link>
      </p>
    </>
  );
}

const row = "grid grid-cols-[96px_minmax(0,1fr)] gap-3 px-4 py-3";

/** One line of a day: a public event (a link to its page) or "Reservado". */
function AgendaRow({ entry }: { entry: AgendaEntry<PublicEvent> }) {
  const time = (
    <span className="tabular text-sm font-medium">
      {formatTimeRange(entry.startsAt, entry.endsAt)}
    </span>
  );
  if (entry.kind === "reserved") {
    return (
      <div className={cn(row, "bg-sunken/60")}>
        {time}
        <div className="flex flex-col">
          <span className="flex items-center gap-1.5 text-base font-medium text-soft">
            <Lock aria-hidden className="size-4 shrink-0" />
            {agenda.reserved}
            <span className="sr-only">. {agenda.reservedHint}</span>
          </span>
          {entry.locationName && <span className="text-sm text-soft">{entry.locationName}</span>}
        </div>
      </div>
    );
  }
  const { event } = entry;
  const cancelled = event.status === "cancelled";
  return (
    <Link
      href={`/agenda/${event.id}`}
      aria-label={agenda.seeProgram(event.title)}
      className={cn(row, "group hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold")}
    >
      {time}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn("text-base font-medium", cancelled && "text-soft line-through")}>
            {event.title}
          </span>
          {event.isWorship && !cancelled && <CelebrationBadge startsAt={event.startsAt} />}
          <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-soft" />
        </span>
        {event.locationName && (
          <span className="flex items-center gap-1 text-sm text-soft">
            <MapPin aria-hidden className="size-4 shrink-0" />
            {event.locationName}
          </span>
        )}
        {cancelled ? (
          <span className="text-sm font-medium text-danger">{agenda.cancelled(event.cancelReason)}</span>
        ) : (
          <HighlightLines highlights={event.highlights} />
        )}
      </div>
    </Link>
  );
}

/** A public aviso: title and text; never who posted it. */
function PublicAnnouncementCard({ aviso }: { aviso: PublicAnnouncement }) {
  return (
    <article className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface p-4">
      <h3 className="flex items-start gap-2 text-base font-semibold">
        {aviso.pinned && <Pin aria-hidden className="mt-[3px] size-4 shrink-0 text-soft" />}
        <span>
          {aviso.pinned && <span className="sr-only">{t.announcements.pinned}: </span>}
          {aviso.title}
        </span>
      </h3>
      {aviso.html && (
        <div
          className="markdown-lite text-sm"
          // Safe: renderMarkdownLite escapes everything typed.
          dangerouslySetInnerHTML={{ __html: aviso.html }}
        />
      )}
    </article>
  );
}
