import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BackLink } from "@/components/BackLink";
import { CancelEventForm } from "@/components/CancelEventForm";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { Loading } from "@/components/Loading";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { selectScope } from "@/lib/domain/series";
import { formatDateLong, formatTimeRange } from "@/lib/domain/time";
import { loadEditableEvent } from "@/lib/queries/event-form";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.cancelEvent.title} · ${t.app.name}` };

// "Cancelar" on a calendar card (organizer and admin). The title shows at
// once; the session, the URL and the event stream in behind this page's own
// Suspense.
export default function CancelEventPage({ params }: PageProps<"/calendario/[id]/cancelar">) {
  return (
    <div className="flex flex-col gap-4">
      <BackLink fallbackHref="/calendario" />
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{t.cancelEvent.title}</h1>
      <Suspense fallback={<Loading />}>
        <CancelEvent params={params} />
      </Suspense>
    </div>
  );
}

async function CancelEvent({ params }: Pick<PageProps<"/calendario/[id]/cancelar">, "params">) {
  const [, access, { id }] = await Promise.all([requirePerson(), getAccess(), params]);
  if (!z.uuid().safeParse(id).success) notFound();
  const event = await loadEditableEvent(id);
  if (!event) notFound();
  if (!canEditEvent(access, event.organizerId, event.fixed)) {
    return <RestrictedNotice title={t.eventForm.errors.notAllowedEdit} />;
  }

  const { row } = event;
  const following = selectScope(
    event.series.map((r) => ({ ...r, seriesId: event.seriesId })),
    id,
    "following",
  ).filter((e) => e.status === "scheduled");
  return (
    <>
      <p className="-mt-2 text-[15px] leading-[22px] text-stone first-letter:uppercase">
        {row.title} · {formatDateLong(row.startsAt)} ·{" "}
        <span className="tabular">{formatTimeRange(row.startsAt, row.endsAt)}</span>
      </p>
      {row.status === "cancelled" ? (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.cancelEvent.alreadyCancelled}
        </p>
      ) : (
        <>
          {event.fixed && (
            <p className="flex flex-col gap-0.5 text-[15px] leading-[22px]">
              <strong className="font-semibold">{t.cancelEvent.noCelebration}</strong>
              <span className="text-stone">{t.cancelEvent.noCelebrationHint}</span>
            </p>
          )}
          <CancelEventForm
            eventId={id}
            followingCount={following.length}
            backHref="/calendario"
            reasonPlaceholder={event.fixed ? t.cancelEvent.noCelebrationPlaceholder : undefined}
          />
        </>
      )}
    </>
  );
}
