import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { EventDayList } from "@/components/EventDayList";
import { eventHref, type EventCardActions } from "@/components/EventCard";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { StatusMessage } from "@/components/StatusMessage";
import { Button } from "@/components/ui/button";
import { WeekGrid } from "@/components/WeekGrid";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { canDeleteEvent, mayDelete } from "@/lib/domain/deletion";
import {
  calendarWindow,
  groupByDay,
  weekDays,
  weekRange,
  weekStartOf,
} from "@/lib/domain/calendar";
import { addLocalDays, formatWeekRange, isLocalDate, localDayKey } from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import { loadCalendar, type CalendarEvent } from "@/lib/queries/events";
import { t } from "@/i18n/pt-BR";
import { YearCalendar } from "./YearCalendar";

export const metadata: Metadata = { title: `${t.calendar.title} · ${t.app.name}` };

// The title shows at once; the session, the URL and the query stream in
// behind this page's own Suspense. One calendar for everyone: leaders and
// admin also create events here, and organizers edit and cancel theirs. My
// own escalas live in /minhas-escalas; the cards still show my part.
export default function CalendarPage({ searchParams }: PageProps<"/calendario">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-medium print:hidden">
        {t.calendar.title}
      </h1>
      <Suspense fallback={<Loading />}>
        <Calendar searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const secondaryLink =
  "h-11 border border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-brass";

/**
 * "Lista": the next 8 weeks by day. "Semana" (`?vista=semana&semana=…`, the
 * week's Sunday): the week grid. "Ano" (`?vista=ano&ano=…`): the whole year
 * (`YearCalendar`). All show "Reservado" for places taken by events I can't
 * see.
 */
async function Calendar({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const [person, access, params] = await Promise.all([requirePerson(), getAccess(), searchParams]);
  const now = new Date();
  const today = localDayKey(now);
  const week = params.vista === "semana";
  const year = params.vista === "ano";
  const toolbar = (
    <>
      <StatusMessage params={params} />
      <div className="no-print flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-72">
          <SegmentedLinks
            label={t.calendar.viewLabel}
            items={[
              { href: "/calendario", label: t.calendar.list, active: !week && !year },
              { href: "/calendario?vista=semana", label: t.calendar.week, active: week },
              { href: "/calendario?vista=ano", label: t.year.view, active: year },
            ]}
          />
        </div>
        {access.canManage && (
          <Button asChild className="h-11 w-full text-[15px] sm:ml-auto sm:w-auto">
            <Link href="/calendario/novo">
              <Plus aria-hidden />
              {t.calendar.newEvent}
            </Link>
          </Button>
        )}
      </div>
    </>
  );
  if (year) {
    return (
      <>
        {toolbar}
        <YearCalendar access={access} params={params} today={today} />
      </>
    );
  }

  const asked = typeof params.semana === "string" && isLocalDate(params.semana) ? params.semana : today;
  const sunday = weekStartOf(asked);

  // Where Reativar and Excluir come back to.
  const here = week ? `/calendario?vista=semana&semana=${sunday}` : "/calendario";

  const { lines, mine, guestOf } = await loadCalendar(
    person,
    week ? weekRange(sunday) : calendarWindow(now),
  );

  // Leaders and admin open any event's Programação; its organizer and admin
  // (any leader on a fixed celebration) also edit, cancel and reactivate it.
  const canEdit = (event: CalendarEvent) =>
    canEditEvent(access, event.organizerId, event.fixed);
  const programHref = (event: CalendarEvent) => `/gestao/programacao/${event.id}`;
  const editHref = (event: CalendarEvent) => `/calendario/${event.id}/editar`;
  const actionsFor = (event: CalendarEvent): EventCardActions | undefined =>
    access.canManage || canEdit(event)
      ? {
          programHref: access.canManage ? programHref(event) : null,
          editHref: canEdit(event) ? editHref(event) : null,
          cancelHref:
            canEdit(event) && event.status === "scheduled"
              ? `/calendario/${event.id}/cancelar`
              : null,
          reactivateHref:
            canEdit(event) && event.status === "cancelled"
              ? `/calendario/${event.id}/reativar?voltar=${encodeURIComponent(here)}`
              : null,
          deleteHref: mayDelete(canDeleteEvent(access, event, event.answeredCount, now))
            ? `/calendario/${event.id}/excluir?voltar=${encodeURIComponent(here)}`
            : null,
        }
      : undefined;

  const weekHref = (day: LocalDate) => `/calendario?vista=semana&semana=${day}`;
  const days = weekDays(sunday);

  return (
    <>
      {toolbar}

      {week ? (
        <section aria-labelledby="semana" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="semana"
              className="grow font-display text-[22px] leading-7 font-medium"
            >
              {formatWeekRange(days[0], days[6])}
            </h2>
            <nav aria-label={t.calendar.weekLabel} className="flex gap-1">
              <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
                <Link href={weekHref(addLocalDays(sunday, -7))} aria-label={t.calendar.previousWeek}>
                  <ChevronLeft aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="outline" className={secondaryLink}>
                <Link href="/calendario?vista=semana">{t.calendar.today}</Link>
              </Button>
              <Button asChild variant="outline" className={`${secondaryLink} w-11 px-0`}>
                <Link href={weekHref(addLocalDays(sunday, 7))} aria-label={t.calendar.nextWeek}>
                  <ChevronRight aria-hidden />
                </Link>
              </Button>
            </nav>
          </div>
          {lines.length === 0 && (
            <p className="text-[15px] leading-[22px] text-stone">{t.calendar.weekEmpty}</p>
          )}
          <WeekGrid
            days={days}
            lines={lines}
            today={today}
            hrefFor={(event) =>
              eventHref(event) ??
              (access.canManage ? programHref(event) : canEdit(event) ? editHref(event) : undefined)
            }
          />
        </section>
      ) : lines.length === 0 ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.calendar.empty}
        </p>
      ) : (
        <EventDayList
          days={groupByDay(lines)}
          mine={mine}
          guestOf={guestOf}
          actionsFor={actionsFor}
          meId={person.id}
        />
      )}
    </>
  );
}
