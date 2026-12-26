"use client";

import { useId, useState } from "react";
import { CircleCheck } from "lucide-react";
import { ErrorText, Field, Mark, SectionTitle } from "@/components/kit";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { saveFixedSchedule, type FixedScheduleInput } from "@/lib/actions/template";
import { t } from "@/i18n/pt-BR";

const copy = t.template;
type Values = Omit<FixedScheduleInput, "scheduleId">;
const LEVELS = ["public", "members", "team"] as const;

/** "Todo sábado": hours, space and who sees it, for the celebrations to come. */
export function FixedScheduleForm({
  scheduleId,
  initial,
  locations,
}: {
  scheduleId: string;
  initial: Values;
  locations: { id: string; name: string }[];
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(false);
  const { pending, error, run } = useAction();
  const set = (patch: Partial<Values>) => {
    setValues((now) => ({ ...now, ...patch }));
    setSaved(false);
  };
  const changed = JSON.stringify(values) !== JSON.stringify(initial);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          async () => {
            const answer = await saveFixedSchedule({ ...values, scheduleId });
            return answer.status === "error" ? answer.message : null;
          },
          () => setSaved(true),
        );
      }}
    >
      <SectionTitle className="mb-3">{copy.schedule}</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Field label={copy.start} htmlFor={`${id}-start`}>
          <Input id={`${id}-start`} type="time" required value={values.startTime} onChange={(e) => set({ startTime: e.target.value })} />
        </Field>
        <Field label={copy.end} htmlFor={`${id}-end`}>
          <Input id={`${id}-end`} type="time" required value={values.endTime} onChange={(e) => set({ endTime: e.target.value })} />
        </Field>
      </div>
      <Field label={copy.publicStart} htmlFor={`${id}-public`} hint={copy.publicStartHint}>
        <Input id={`${id}-public`} type="time" required value={values.publicStart} onChange={(e) => set({ publicStart: e.target.value })} />
      </Field>
      <Field label={copy.location} htmlFor={`${id}-location`}>
        <select
          id={`${id}-location`}
          value={values.locationId ?? ""}
          onChange={(e) => set({ locationId: e.target.value || null })}
          className={fieldClass}
        >
          <option value="">{copy.noLocation}</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={copy.visibility} htmlFor={`${id}-visibility`}>
        <select
          id={`${id}-visibility`}
          value={values.visibility}
          onChange={(e) => set({ visibility: e.target.value as Values["visibility"] })}
          className={fieldClass}
        >
          {LEVELS.map((level) => (
            <option key={level} value={level}>
              {t.eventVisibility[level]}
            </option>
          ))}
        </select>
      </Field>
      {error && <ErrorText>{error}</ErrorText>}
      <div role="status" className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending || !changed}>
          {pending ? t.kit.saving : copy.saveSchedule}
        </Button>
        {saved && !changed && (
          <Mark tone="ok" icon={CircleCheck}>
            {copy.saved}
          </Mark>
        )}
      </div>
    </form>
  );
}
