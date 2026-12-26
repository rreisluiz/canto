import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { EventForm } from "@/components/EventForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { StatusMessage } from "@/components/StatusMessage";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { publicStartTime } from "@/lib/domain/events";
import { selectScope } from "@/lib/domain/series";
import { formatDateLong, formatTime, localDayKey } from "@/lib/domain/time";
import { loadEditableEvent, loadEventFormOptions } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.eventForm.editTitle} · ${t.app.name}` };

// "Editar" on a calendar card (organizer and admin). The title shows at once;
// the session, the URL and the queries stream in behind this page's own
// Suspense.
export default function EditEventPage({ params, searchParams }: PageProps<"/calendario/[id]/editar">) {
  return (
    <div className="flex flex-col gap-5">
      <BackLink fallbackHref="/calendario" />
      <h1 className="text-title font-extrabold tracking-tight">
        {t.eventForm.editTitle}
      </h1>
      <Suspense fallback={<Loading />}>
        <EditEvent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EditEvent({ params, searchParams }: PageProps<"/calendario/[id]/editar">) {
  const [person, access, { id }, query] = await Promise.all([
    requirePerson(),
    getAccess(),
    params,
    searchParams,
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  const event = await loadEditableEvent(id);
  if (!event) notFound();
  if (!canEditEvent(access, event.organizerId, event.fixed, event)) {
    return <RestrictedNotice title={t.eventForm.errors.notAllowedEdit} />;
  }

  const { row } = event;
  const options = await loadEventFormOptions([row.categoryId, row.locationId]);
  const following = selectScope(
    event.series.map((r) => ({ ...r, seriesId: event.seriesId })),
    id,
    "following",
  );
  return (
    <>
      <StatusMessage params={query} />
      <p className="-mt-2 text-base text-soft first-letter:uppercase">
        {row.title}, {formatDateLong(row.startsAt)}
      </p>
      <EventForm
        options={options}
        meId={person.id}
        backHref={`/calendario/${id}`}
        edit={{
          eventId: id,
          followingCount: following.length,
          organizerId: event.organizerId,
          fixed: event.fixed,
          publicStart: publicStartTime(formatTime(row.startsAt), event.arrivalMinutes),
          state: row.status === "cancelled" ? "cancelled" : event.proposed ? "proposal" : "published",
        }}
        initial={{
          title: row.title,
          categoryId: row.categoryId,
          locationId: row.locationId,
          date: localDayKey(row.startsAt),
          endDate: localDayKey(row.endsAt),
          startTime: formatTime(row.startsAt),
          endTime: formatTime(row.endsAt),
          visibility: row.visibility,
          visibilityMinistryId: row.visibilityMinistryId,
          guestIds: event.guests.map((g) => g.id),
        }}
      />
      {row.status === "scheduled" ? (
        <Link
          href={`/calendario/${id}/cancelar`}
          className="inline-flex min-h-11 items-center self-start text-base font-bold text-danger underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          {event.fixed ? t.cancelEvent.noCelebration : t.cancelEvent.title}
        </Link>
      ) : (
        <Link
          href={`/calendario/${id}/reativar?voltar=${encodeURIComponent(`/calendario/${id}/editar`)}`}
          className="inline-flex min-h-11 items-center self-start text-base font-bold text-primary underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          {t.reactivateEvent.title}
        </Link>
      )}
    </>
  );
}
