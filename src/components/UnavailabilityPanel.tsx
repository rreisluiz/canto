"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, Plus } from "lucide-react";
import { ErrorText, Rows, SectionTitle, textLink } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  markUnavailability,
  removeUnavailability,
  type UnavailabilityResult,
} from "@/lib/actions/unavailability";
import { formatLocalDateRange } from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const { unavailability: copy } = t;

const control = fieldClass;

export type MyUnavailability = {
  id: string;
  startsOn: LocalDate;
  endsOn: LocalDate;
  note: string | null;
};

/**
 * Minhas escalas · "Quando não posso": the days I can't serve, from today on, each with Remover, and
 * "Marcar indisponibilidade" (two dates + an optional note only the admin
 * and I see). Leaders get the dates as a warning when
 * they assign me; it never blocks them.
 */
export function UnavailabilityPanel({
  rows,
  today,
}: {
  rows: MyUnavailability[];
  today: LocalDate;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [startsOn, setStartsOn] = useState(today);
  const [endsOn, setEndsOn] = useState(today);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<UnavailabilityResult | null>(null);
  const [pending, startTransition] = useTransition();

  const message =
    result?.status === "invalid"
      ? copy.problems[result.problem]
      : result?.status === "error"
        ? result.message
        : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const answer = await markUnavailability({ startsOn, endsOn, note });
      if (answer.status === "ok") {
        setOpen(false);
        setNote("");
        setResult(null);
      } else setResult(answer);
    });
  }

  const remove = (rowId: string) =>
    startTransition(async () => {
      const answer = await removeUnavailability({ id: rowId });
      setResult(answer.status === "ok" ? null : answer);
    });

  return (
    <section aria-labelledby="quando-nao-posso">
      <SectionTitle id="quando-nao-posso">{copy.title}</SectionTitle>
      <p className="mt-1.5 mb-4 text-soft">{copy.intro}</p>
      {rows.length > 0 && (
        <Rows>
          {rows.map((row) => {
            const range = formatLocalDateRange(row.startsOn, row.endsOn);
            return (
              <li key={row.id} className="flex items-center gap-4 py-3">
                <span className="min-w-0 grow">
                  <span className="block font-bold">{range}</span>
                  {row.note && <span className="block text-sm text-soft">{row.note}</span>}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => remove(row.id)}
                  aria-label={copy.removeRange(range)}
                  className={textLink}
                >
                  {copy.remove}
                </button>
              </li>
            );
          })}
        </Rows>
      )}
        {open ? (
          <form
            onSubmit={submit}
            aria-label={copy.mark}
            className="flex animate-fade-down flex-col gap-4 rounded-lg bg-sunken px-5 py-5 mt-4"
          >
            <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-from`} className="font-bold">
                  {copy.from}
                </label>
                <Input
                  id={`${id}-from`}
                  type="date"
                  required
                  min={today}
                  value={startsOn}
                  onChange={(e) => {
                    setStartsOn(e.target.value);
                    if (endsOn < e.target.value) setEndsOn(e.target.value);
                    setResult(null);
                  }}
                  className={`${control} tabular`}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-to`} className="font-bold">
                  {copy.to}
                </label>
                <Input
                  id={`${id}-to`}
                  type="date"
                  required
                  min={startsOn || today}
                  value={endsOn}
                  onChange={(e) => {
                    setEndsOn(e.target.value);
                    setResult(null);
                  }}
                  className={`${control} tabular`}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-note`} className="font-bold">
                {copy.note}
              </label>
              <Input
                id={`${id}-note`}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                aria-describedby={`${id}-note-hint`}
                className={control}
              />
              <p id={`${id}-note-hint`} className="text-sm text-soft">
                {copy.noteHint}
              </p>
            </div>
            {message && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {message}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="submit"
                disabled={pending}
              >
                {pending ? copy.saving : copy.save}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setOpen(false);
                  setResult(null);
                }}
               
              >
                {copy.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => {
              setStartsOn(today);
              setEndsOn(today);
              setOpen(true);
            }}
          >
            <Plus aria-hidden />
            {copy.mark}
          </Button>
        )}
        {!open && message && <ErrorText>{message}</ErrorText>}
    </section>
  );
}
