"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createExtraCelebration, type ExtraCelebrationInput } from "@/lib/actions/celebrations";
import type { SaveEventResult } from "@/lib/actions/events";
import { t } from "@/i18n/pt-BR";

const field = "flex flex-col gap-1.5";
const labelText = "text-sm leading-5 font-medium";

type Values = Omit<ExtraCelebrationInput, "confirmConflicts">;

/**
 * "+ Celebração extra" (admin): title, date and times; the place, who sees
 * it and the program come from the Modelo da Celebração (`from` says which).
 * Warns about a place already taken ("Salvar mesmo assim"); on success the
 * action opens the new celebration's Programação.
 */
export function ExtraCelebrationForm({
  initial,
  from,
}: {
  initial: Values;
  /** "Salão principal · Público" */
  from: string;
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<SaveEventResult | null>(null);
  const [pending, startTransition] = useTransition();
  const change = (patch: Partial<Values>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const confirmConflicts = submitter?.getAttribute("value") === "confirm";
    startTransition(async () => {
      // Only returns when it didn't save: on success the action redirects.
      const answer = await createExtraCelebration({ ...values, confirmConflicts });
      if (answer) setResult(answer);
    });
  }

  const conflicts = result?.status === "conflicts" ? result.days : null;
  return (
    <form
      onSubmit={submit}
      className="flex max-w-2xl flex-col gap-5 rounded-[12px] border border-hairline bg-paper p-4 lg:p-6"
    >
      <p className="text-[15px] leading-[22px] text-stone">{t.celebrations.extraIntro}</p>
      <p className="text-sm leading-5 font-medium">{from}</p>

      <div className={field}>
        <label htmlFor={`${id}-title`} className={labelText}>
          {t.eventForm.title}
        </label>
        <Input
          id={`${id}-title`}
          required
          maxLength={120}
          value={values.title}
          onChange={(e) => change({ title: e.target.value })}
          className="h-11 bg-paper text-[15px]"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className={`${field} col-span-2 sm:col-span-1`}>
          <label htmlFor={`${id}-date`} className={labelText}>
            {t.eventForm.date}
          </label>
          <Input
            id={`${id}-date`}
            type="date"
            required
            value={values.date}
            onChange={(e) => change({ date: e.target.value })}
            className="tabular h-11 bg-paper text-[15px]"
          />
        </div>
        <div className={field}>
          <label htmlFor={`${id}-start`} className={labelText}>
            {t.eventForm.start}
          </label>
          <Input
            id={`${id}-start`}
            type="time"
            required
            value={values.startTime}
            onChange={(e) => change({ startTime: e.target.value })}
            className="tabular h-11 bg-paper text-[15px]"
          />
        </div>
        <div className={field}>
          <label htmlFor={`${id}-end`} className={labelText}>
            {t.eventForm.end}
          </label>
          <Input
            id={`${id}-end`}
            type="time"
            required
            value={values.endTime}
            onChange={(e) => change({ endTime: e.target.value })}
            className="tabular h-11 bg-paper text-[15px]"
          />
        </div>
      </div>

      {conflicts && (
        <div role="alert" className="flex flex-col gap-2 rounded-[8px] bg-amber-tint px-3 py-2.5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            {t.eventForm.conflictTitle}
          </p>
          <p className="text-sm text-ink">{t.eventForm.conflictIntro}</p>
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {conflicts.map((day) => (
              <li key={`${day.day}-${day.time}-${day.location}`}>
                <span className="font-medium first-letter:uppercase">{day.day}</span>,{" "}
                <span className="tabular">{day.time}</span> · {day.location}:{" "}
                {day.taken
                  .map((taken) => `${taken.title ?? t.calendar.reserved} (${taken.time})`)
                  .join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button
          type="submit"
          value={conflicts ? "confirm" : "save"}
          disabled={pending}
          className="h-11 text-[15px] sm:min-w-40"
        >
          {pending
            ? t.eventForm.saving
            : conflicts
              ? t.eventForm.saveAnyway
              : t.celebrations.extraCreate}
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-11 border-hairline bg-paper text-[15px] shadow-none"
        >
          <Link href="/celebracoes">{t.eventForm.back}</Link>
        </Button>
      </div>
    </form>
  );
}
