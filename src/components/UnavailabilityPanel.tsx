"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CalendarOff, CircleAlert, X } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  markUnavailability,
  removeUnavailability,
  type UnavailabilityResult,
} from "@/lib/actions/unavailability";
import { formatLocalDateRange } from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";

const { unavailability: copy } = t;

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

export type MyUnavailability = {
  id: string;
  startsOn: LocalDate;
  endsOn: LocalDate;
  note: string | null;
};

/**
 * Minhas escalas · Indisponibilidade, an accordion (open when something is
 * marked): the days I can't serve, from today on, each with Remover, and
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
    <section aria-label={copy.title} className="rounded-[12px] border border-hairline bg-paper">
      <Disclosure
        defaultOpen={rows.length > 0}
        triggerClassName="px-4 py-2"
        summary={
          <>
            <CalendarOff aria-hidden className="size-4 shrink-0 text-stone" />
            <span className="font-display text-lg leading-6 font-medium">{copy.title}</span>
            {rows.length > 0 && (
              <span className="rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium">
                {copy.count(rows.length)}
              </span>
            )}
          </>
        }
      >
        <p className="px-4 pb-3 text-[15px] leading-[22px] text-stone">{copy.intro}</p>
        {rows.length === 0 ? (
          <p className="border-t border-hairline px-4 py-3 text-[15px] leading-[22px] text-stone">
            {copy.empty}
          </p>
        ) : (
          <ul className="stagger border-t border-hairline">
            {rows.map((row) => {
              const range = formatLocalDateRange(row.startsOn, row.endsOn);
              return (
                <li
                  key={row.id}
                  className="flex items-center gap-3 border-t border-hairline px-4 py-2 first:border-t-0"
                >
                  <CalendarOff aria-hidden className="size-4 shrink-0 text-stone" />
                  <span className="flex min-w-0 grow flex-col">
                    <span className="text-[15px] leading-[22px] font-medium">{range}</span>
                    {row.note && (
                      <span className="text-[13px] leading-[18px] text-stone">{row.note}</span>
                    )}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => remove(row.id)}
                    aria-label={copy.removeRange(range)}
                    className="h-11 shrink-0 px-2 text-sm text-wine hover:bg-wine-tint hover:text-wine"
                  >
                    <X aria-hidden />
                    <span className="max-sm:sr-only">{copy.remove}</span>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {open ? (
          <form
            onSubmit={submit}
            aria-label={copy.mark}
            className="flex animate-fade-down flex-col gap-4 border-t border-hairline bg-paper-sunk px-4 py-4"
          >
            <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${id}-from`} className="text-sm leading-5 font-medium">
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
                <label htmlFor={`${id}-to`} className="text-sm leading-5 font-medium">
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
              <label htmlFor={`${id}-note`} className="text-sm leading-5 font-medium">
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
              <p id={`${id}-note-hint`} className="text-sm leading-5 text-stone">
                {copy.noteHint}
              </p>
            </div>
            {message && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {message}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="submit"
                variant="outline"
                disabled={pending}
                className={`${secondary} font-semibold sm:min-w-32`}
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
                className="h-11 text-[15px]"
              >
                {copy.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <div className="border-t border-hairline px-2 py-1.5">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setStartsOn(today);
                setEndsOn(today);
                setOpen(true);
              }}
              className="h-11 text-[15px] font-medium text-ink hover:bg-paper-sunk"
            >
              <CalendarOff aria-hidden />
              {copy.mark}
            </Button>
          </div>
        )}
        {!open && message && (
          <p role="alert" className="flex items-start gap-1.5 px-4 pb-3 text-sm text-wine">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {message}
          </p>
        )}
      </Disclosure>
    </section>
  );
}
