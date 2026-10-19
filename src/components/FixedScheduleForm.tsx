"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, CircleCheck, Globe, Lock, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveFixedSchedule, type FixedScheduleInput } from "@/lib/actions/template";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

type Values = Omit<FixedScheduleInput, "scheduleId">;

const levels: { value: Values["visibility"]; icon: LucideIcon }[] = [
  { value: "public", icon: Globe },
  { value: "members", icon: Users },
  { value: "team", icon: Lock },
];

const field = "flex flex-col gap-1.5";
const labelText = "text-sm leading-5 font-medium";
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";

/**
 * "Horário fixo" of the Modelo da Celebração: start and end, place and who
 * sees it; the weekday shows as "Todo sábado" and doesn't change here. New
 * celebrations use it at once; the existing ones through "Aplicar".
 */
export function FixedScheduleForm({
  scheduleId,
  weekday,
  initial,
  locations,
}: {
  scheduleId: string;
  /** "Todo sábado" */
  weekday: string;
  initial: Values;
  locations: { id: string; name: string }[];
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const change = (patch: Partial<Values>) => {
    setValues((current) => ({ ...current, ...patch }));
    setMessage(null);
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const answer = await saveFixedSchedule({ ...values, scheduleId });
      setMessage(
        answer.status === "error"
          ? { ok: false, text: answer.message }
          : { ok: true, text: t.template.saved },
      );
    });
  }

  return (
    <form
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-[12px] border border-hairline bg-paper p-4"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id={`${id}-title`} className="font-display text-lg leading-6 font-medium">
          {t.template.schedule}
        </h2>
        <p className="text-sm leading-5 text-stone">{weekday}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={field}>
          <label htmlFor={`${id}-start`} className={labelText}>
            {t.template.start}
          </label>
          <Input
            id={`${id}-start`}
            type="time"
            required
            value={values.startTime}
            onChange={(e) => change({ startTime: e.target.value })}
            className={`${control} tabular`}
          />
        </div>
        <div className={field}>
          <label htmlFor={`${id}-end`} className={labelText}>
            {t.template.end}
          </label>
          <Input
            id={`${id}-end`}
            type="time"
            required
            value={values.endTime}
            onChange={(e) => change({ endTime: e.target.value })}
            className={`${control} tabular`}
          />
        </div>
      </div>

      <div className={field}>
        <label htmlFor={`${id}-location`} className={labelText}>
          {t.template.location}
        </label>
        <select
          id={`${id}-location`}
          value={values.locationId ?? ""}
          onChange={(e) => change({ locationId: e.target.value || null })}
          className={control}
        >
          <option value="">{t.template.noLocation}</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={cn(labelText, "mb-1.5")}>{t.template.visibility}</legend>
        {levels.map(({ value, icon: Icon }) => (
          <label
            key={value}
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-[8px] border px-3 py-2.5",
              values.visibility === value ? "border-ink bg-paper-sunk" : "border-hairline",
              "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass",
            )}
          >
            <input
              type="radio"
              name={`${id}-visibility`}
              value={value}
              checked={values.visibility === value}
              onChange={() => change({ visibility: value })}
              className="mt-0.5 size-5 shrink-0 accent-[var(--ink)]"
            />
            <span className="flex flex-col">
              <span className="flex items-center gap-1.5 text-[15px] font-medium">
                <Icon aria-hidden className="size-4 text-stone" />
                {t.eventVisibility[value]}
              </span>
              <span className="text-sm leading-5 text-stone">
                {t.eventForm.visibilityHints[value]}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn("flex items-start gap-1.5 text-sm", message.ok ? "text-olive" : "text-wine")}
        >
          {message.ok ? (
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 animate-pop" />
          ) : (
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          {message.text}
        </p>
      )}

      <Button
        type="submit"
        variant="outline"
        disabled={pending}
        className="h-11 self-start border-hairline bg-paper text-[15px] font-semibold text-ink shadow-none hover:bg-paper-sunk"
      >
        {pending ? t.template.saving : t.template.saveSchedule}
      </Button>
    </form>
  );
}
