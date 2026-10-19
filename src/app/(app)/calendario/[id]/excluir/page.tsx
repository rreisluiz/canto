import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { DeleteEventForm, type DeleteScopeView } from "@/components/DeleteEventForm";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { deletionSummaryParts } from "@/lib/domain/deletion";
import { internalPath } from "@/lib/domain/navigation";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import { loadDeletion, type DeletionScope } from "@/lib/queries/deletion";
import { loadEditableEvent } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.deleteEvent.title} · ${t.app.name}` };

// "Excluir" for an event created by mistake (Step 3.7): only where
// `canDeleteEvent` allows (organizer before it starts and while nobody
// answered; admin always; never a fixed celebration). `?voltar=` is the
// page to go back to. The title shows at once; the session, the URL and
// the counts stream in behind this page's own Suspense.
export default function DeleteEventPage({
  params,
  searchParams,
}: PageProps<"/calendario/[id]/excluir">) {
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallbackHref="/calendario" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.deleteEvent.title}</h1>
      <Suspense fallback={<Loading />}>
        <DeleteEvent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const view = (scope: DeletionScope): DeleteScopeView => ({
  count: scope.ids.length,
  verdict: scope.verdict,
  summary: deletionSummaryParts(scope.counts),
});

async function DeleteEvent({ params, searchParams }: PageProps<"/calendario/[id]/excluir">) {
  const [, access, { id }, query] = await Promise.all([
    requirePerson(),
    getAccess(),
    params,
    searchParams,
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [deletion, editable] = await Promise.all([
    loadDeletion(id, access, new Date()),
    loadEditableEvent(id),
  ]);
  if (!deletion || !editable) notFound();

  const { event } = deletion;
  const backHref = internalPath(query.voltar) ?? "/calendario";
  const cancelHref =
    editable.row.status === "scheduled" && canEditEvent(access, editable.organizerId, event.fixed)
      ? `/calendario/${id}/cancelar`
      : null;
  return (
    <>
      <p className="-mt-2 text-[15px] leading-[22px] text-stone first-letter:uppercase">
        {event.title} · {formatDateLong(event.startsAt)} ·{" "}
        <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span>
      </p>
      <DeleteEventForm
        eventId={id}
        title={event.title}
        dateLabel={formatDateLong(event.startsAt)}
        backHref={backHref}
        cancelHref={cancelHref}
        cancelLabel={event.fixed ? t.cancelEvent.noCelebration : undefined}
        scopes={{
          this: view(deletion.this),
          following: deletion.following && view(deletion.following),
        }}
      />
    </>
  );
}
