"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { ConflictWarning } from "@/components/ConflictWarning";
import { Button } from "@/components/ui/button";
import { reactivateEvent, type SaveEventResult } from "@/lib/actions/events";
import { t } from "@/i18n/pt-BR";

/**
 * "Reativar evento": one button; when its place was taken meanwhile, the
 * warning and "Reativar mesmo assim". On success the action goes back to
 * `backHref` with "Evento reativado".
 */
export function ReactivateEventForm({
  eventId,
  backHref,
}: {
  eventId: string;
  backHref: string;
}) {
  const [result, setResult] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();
  const conflicts = result?.status === "conflicts" ? result.days : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const confirmConflicts = conflicts !== null;
        startTransition(async () => {
          // Only returns when it didn't save: on success the action redirects.
          const answer = await reactivateEvent({ eventId, backHref, confirmConflicts });
          if (answer) setResult(answer);
        });
      }}
      className="flex max-w-2xl flex-col gap-5 rounded-lg border border-line bg-surface p-4 lg:p-6"
    >
      <p className="text-base text-soft">{t.reactivateEvent.intro}</p>
      {conflicts && <ConflictWarning days={conflicts} />}
      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" disabled={pending} className="sm:min-w-40">
          {pending
            ? t.reactivateEvent.reactivating
            : conflicts
              ? t.reactivateEvent.confirmAnyway
              : t.reactivateEvent.confirm}
        </Button>
        <Button
          asChild
          variant="outline"
          className="border-line"
        >
          <Link href={backHref}>{t.eventForm.back}</Link>
        </Button>
      </div>
    </form>
  );
}
