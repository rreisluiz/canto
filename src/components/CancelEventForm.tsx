"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cancelEvents, type SaveEventResult } from "@/lib/actions/events";
import type { EditScope } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

/**
 * "Cancelar evento": the reason (required, shown next to "Cancelado") and, on
 * a series, "Só este evento" or "Este e os seguintes". `followingCount`: the
 * scheduled events "Este e os seguintes" cancels, this one included.
 */
export function CancelEventForm({
  eventId,
  followingCount,
  backHref,
  reasonPlaceholder,
}: {
  eventId: string;
  followingCount: number;
  backHref: string;
  /** "Ex.: Sem celebração: acampamento" on a fixed celebration. */
  reasonPlaceholder?: string;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [scope, setScope] = useState<EditScope>("this");
  const [result, setResult] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();
  const count = scope === "following" ? followingCount : 1;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      // Only returns when it didn't save: on success the action redirects.
      const answer = await cancelEvents({ eventId, scope, reason });
      if (answer) setResult(answer);
    });
  }

  return (
    <form
      onSubmit={submit}
      className="flex max-w-2xl flex-col gap-5 rounded-[12px] border border-hairline bg-paper p-4 lg:p-6"
    >
      <p className="text-[15px] leading-[22px] text-stone">{t.cancelEvent.keepsHistory}</p>

      {followingCount > 1 && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm leading-5 font-medium">{t.eventForm.scope}</legend>
          {(["this", "following"] as const).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-[15px]">
              <input
                type="radio"
                name={`${id}-scope`}
                value={value}
                checked={scope === value}
                onChange={() => setScope(value)}
                className="size-5 accent-[var(--ink)]"
              />
              {value === "this"
                ? t.eventForm.scopeThis
                : t.eventForm.scopeFollowing(followingCount)}
            </label>
          ))}
        </fieldset>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-reason`} className="text-sm leading-5 font-medium">
          {t.cancelEvent.reason}
        </label>
        <textarea
          id={`${id}-reason`}
          required
          maxLength={200}
          rows={2}
          placeholder={reasonPlaceholder}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setResult(null);
          }}
          aria-describedby={`${id}-reason-hint`}
          className="min-h-11 rounded-[8px] border border-hairline bg-paper px-3 py-2 text-[15px] focus-visible:outline-2 focus-visible:outline-brass"
        />
        <p id={`${id}-reason-hint`} className="text-sm leading-5 text-stone">
          {t.cancelEvent.reasonHint}
        </p>
      </div>

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" disabled={pending} className="h-11 text-[15px] sm:min-w-40">
          {pending
            ? t.cancelEvent.cancelling
            : count > 1
              ? t.cancelEvent.confirmMany(count)
              : t.cancelEvent.confirm}
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-11 border-hairline bg-paper text-[15px] shadow-none"
        >
          <Link href={backHref}>{t.eventForm.back}</Link>
        </Button>
      </div>
    </form>
  );
}
