"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { CircleAlert, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteEvents } from "@/lib/actions/events";
import type { DeleteVerdict, SummaryPart } from "@/lib/domain/deletion";
import type { EditScope } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

/** One scope's question, prepared by the page. */
export type DeleteScopeView = {
  /** How many events it deletes. */
  count: number;
  verdict: DeleteVerdict;
  /** `deletionSummaryParts`: what goes with them. */
  summary: SummaryPart[];
};

/**
 * "Excluir evento": on a series, "Só este evento" or "Este e os seguintes";
 * then the question that names the event and the loss, and the danger
 * button "Excluir definitivamente" (the second click). The admin deleting a
 * past event or one with answers sees why it is only theirs, the answered
 * count in bold. Where I may not delete, it says why instead.
 */
export function DeleteEventForm({
  eventId,
  title,
  dateLabel,
  backHref,
  cancelHref,
  cancelLabel = t.deleteEvent.cancelInstead,
  scopes,
}: {
  eventId: string;
  title: string;
  /** "quarta, 28 de outubro" */
  dateLabel: string;
  backHref: string;
  /** "Cancelar evento", when it is scheduled and I may cancel it. */
  cancelHref: string | null;
  /** The cancel link's words ("Sem celebração neste sábado" on a fixed celebration). */
  cancelLabel?: string;
  scopes: { this: DeleteScopeView; following: DeleteScopeView | null };
}) {
  const id = useId();
  const [scope, setScope] = useState<EditScope>("this");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const view = scope === "following" && scopes.following ? scopes.following : scopes.this;
  const { verdict } = view;
  const allowed = verdict.kind === "allowed" || verdict.kind === "admin_only";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          setError(null);
          // Only returns when it didn't delete: on success the action redirects.
          const answer = await deleteEvents({ eventId, scope, backHref });
          if (answer?.status === "error") setError(answer.message);
        });
      }}
      className="flex max-w-2xl flex-col gap-5 rounded-lg border border-line bg-surface p-4 lg:p-6"
    >
      <p className="text-base text-soft">{t.deleteEvent.intro}</p>

      {scopes.following && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">{t.eventForm.scope}</legend>
          {(["this", "following"] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-base">
              <input
                type="radio"
                name={`${id}-scope`}
                value={value}
                checked={scope === value}
                onChange={() => {
                  setScope(value);
                  setError(null);
                }}
                className="size-5 accent-[var(--ink)]"
              />
              {value === "this"
                ? t.eventForm.scopeThis
                : t.eventForm.scopeFollowing(scopes.following?.count ?? 0)}
            </label>
          ))}
        </fieldset>
      )}

      {allowed ? (
        <section aria-labelledby={`${id}-question`} className="flex flex-col gap-2">
          <h2 id={`${id}-question`} className="font-extrabold text-lg ">
            {view.count > 1
              ? t.deleteEvent.questionMany(title, view.count)
              : t.deleteEvent.question(title, dateLabel)}
          </h2>
          <p className="text-base ">
            {view.summary.map((part, i) =>
              part.strong && verdict.kind === "admin_only" ? (
                <strong key={i} className="font-semibold">
                  {part.text}
                </strong>
              ) : (
                <span key={i}>{part.text}</span>
              ),
            )}
          </p>
          {verdict.kind === "admin_only" && (
            <p className="flex items-start gap-2 rounded-md bg-sunken px-3 py-2.5 text-sm ">
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-soft" />
              <span>
                {t.deleteEvent.adminOnly} {verdict.started && `${t.deleteEvent.started} `}
                {verdict.answered > 0 && (
                  <strong className="font-semibold">{t.deleteEvent.answered(verdict.answered)}</strong>
                )}
              </span>
            </p>
          )}
        </section>
      ) : (
        <p className="flex items-start gap-2 text-base ">
          <Lock aria-hidden className="mt-1 size-4 shrink-0 text-soft" />
          {verdict.kind === "fixed"
            ? t.deleteEvent.fixed
            : verdict.kind === "not_allowed"
              ? t.deleteEvent.refused[verdict.reason]
              : null}
        </p>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        {allowed && (
          <Button
            type="submit"
            disabled={pending}
            className="bg-danger text-surface hover:bg-danger/90 sm:min-w-40"
          >
            {pending ? t.deleteEvent.deleting : t.deleteEvent.confirm}
          </Button>
        )}
        <Button
          asChild
          variant="outline"
          className="border-line"
        >
          <Link href={backHref}>{t.eventForm.back}</Link>
        </Button>
        {cancelHref && (
          <Link
            href={cancelHref}
            className="inline-flex min-h-11 items-center self-start text-base font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-gold sm:mr-auto sm:self-center"
          >
            {cancelLabel}
          </Link>
        )}
      </div>
    </form>
  );
}
