import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { Loading } from "@/components/Loading";
import { ReactivateEventForm } from "@/components/ReactivateEventForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { StatusBadge } from "@/components/StatusBadge";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { internalPath } from "@/lib/domain/navigation";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import { loadEditableEvent } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.reactivateEvent.title} · ${t.app.name}` };

// "Reativar" on a cancelled event (Slice 3): the same people who could
// cancel it (organizer and admin; any leader on a fixed celebration).
// `?voltar=` is the page to go back to. The title shows at once; the
// session, the URL and the event stream in behind this page's own Suspense.
export default function ReactivateEventPage({
  params,
  searchParams,
}: PageProps<"/calendario/[id]/reativar">) {
  return (
    <div className="flex flex-col gap-5">
      <BackLink fallbackHref="/calendario" />
      <h1 className="text-title font-extrabold tracking-tight">
        {t.reactivateEvent.title}
      </h1>
      <Suspense fallback={<Loading />}>
        <ReactivateEvent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReactivateEvent({ params, searchParams }: PageProps<"/calendario/[id]/reativar">) {
  const [, access, { id }, query] = await Promise.all([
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
  const backHref = internalPath(query.voltar) ?? "/calendario";
  return (
    <>
      <p className="-mt-2 text-base text-soft first-letter:uppercase">
        {row.title}, {formatDateLong(row.startsAt)},{" "}
        <span className="tabular">{formatTimeRange(row.startsAt, row.endsAt)}</span>
      </p>
      {row.status === "cancelled" ? (
        <>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-soft">
            <StatusBadge variant="no">{t.event.cancelled}</StatusBadge>
            {row.cancelReason}
          </p>
          <ReactivateEventForm eventId={id} backHref={backHref} />
        </>
      ) : (
        <p className="rounded-lg border border-line bg-surface p-4 text-base text-soft">
          {t.reactivateEvent.notCancelled}
        </p>
      )}
    </>
  );
}
