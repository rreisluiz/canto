"use client";

import { useId, useState } from "react";
import { Trash2 } from "lucide-react";
import { ErrorText, Field } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { removeTemplateItem, saveTemplateItem, type TemplateItemInput } from "@/lib/actions/template";
import type { PositionGroup } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const { form } = t.board;
const LEVELS = ["public", "members", "team"] as const;

/** The form's fields; `end` "" = until the next item. */
export type TemplateItemValues = Omit<TemplateItemInput, "templateId" | "itemId" | "end"> & {
  end: string;
};

function Check({
  checked,
  onChange,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  hint?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 accent-primary"
      />
      <span>
        {title}
        {hint && <span className="block text-sm text-soft">{hint}</span>}
      </span>
    </label>
  );
}

/** One item of a model: what it says, when, who sees it and what it needs. */
export function TemplateItemPanel({
  templateId,
  itemId,
  initial,
  types,
  positions,
  onClose,
}: {
  templateId: string;
  /** Null for a new item. */
  itemId: string | null;
  initial: TemplateItemValues;
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  onClose: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [removing, setRemoving] = useState(false);
  const { pending, error, run } = useAction();
  const set = (patch: Partial<TemplateItemValues>) => setValues((now) => ({ ...now, ...patch }));
  const message = (answer: { status: string; message?: string }) =>
    answer.status === "error" ? (answer.message ?? t.kit.failed) : null;

  return (
    <Sheet open onClose={onClose} title={itemId ? t.board.editItem : form.newTitle}>
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          run(
            async () =>
              message(
                await saveTemplateItem({ ...values, templateId, itemId, end: values.end || null }),
              ),
            onClose,
          );
        }}
      >
        <Field label={form.title} htmlFor={`${id}-title`}>
          <Input id={`${id}-title`} required maxLength={120} value={values.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={form.start} htmlFor={`${id}-start`}>
            <Input id={`${id}-start`} type="time" required value={values.start} onChange={(e) => set({ start: e.target.value })} />
          </Field>
          <Field label={form.end} htmlFor={`${id}-end`}>
            <Input id={`${id}-end`} type="time" value={values.end} onChange={(e) => set({ end: e.target.value })} />
          </Field>
        </div>
        <p className="-mt-3 text-sm text-soft">{t.template.endHint}</p>
        <Check
          checked={values.fixedTime}
          onChange={(fixedTime) => set({ fixedTime })}
          title={form.fixed}
          hint={form.fixedHint}
        />
        <Field label={form.type} htmlFor={`${id}-type`}>
          <select
            id={`${id}-type`}
            value={values.typeId ?? ""}
            onChange={(e) => set({ typeId: e.target.value || null })}
            className={fieldClass}
          >
            <option value="">{form.noType}</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={form.publicText} htmlFor={`${id}-text`}>
          <textarea
            id={`${id}-text`}
            rows={2}
            maxLength={500}
            value={values.description}
            onChange={(e) => set({ description: e.target.value })}
            className={fieldClass}
          />
        </Field>
        <Field label={form.visibility} htmlFor={`${id}-visibility`}>
          <select
            id={`${id}-visibility`}
            value={values.visibility}
            onChange={(e) => set({ visibility: e.target.value as TemplateItemValues["visibility"] })}
            className={fieldClass}
          >
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {form.visibilities[level]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={form.position} htmlFor={`${id}-position`} hint={t.template.positionHint}>
          <select
            id={`${id}-position`}
            value={values.neededPositionId ?? ""}
            onChange={(e) => set({ neededPositionId: e.target.value || null })}
            className={fieldClass}
          >
            <option value="">{form.noPosition}</option>
            {positions.map((group) => (
              <optgroup key={group.ministry} label={group.ministry}>
                {group.positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {group.ministry}, {position.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Check
          checked={values.needsSong}
          onChange={(needsSong) => set({ needsSong })}
          title={form.needsSong}
        />
        {error && <ErrorText>{error}</ErrorText>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? t.kit.saving : itemId ? form.save : form.add}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {t.kit.cancel}
          </Button>
        </div>
        {itemId &&
          (removing ? (
            <div className="rounded-lg bg-danger-tint px-5 py-4">
              <p className="font-extrabold">{t.board.removeTitle(initial.title)}</p>
              <p>{t.template.removeBody}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="destructive"
                  disabled={pending}
                  onClick={() =>
                    run(async () => message(await removeTemplateItem({ templateId, itemId })), onClose)
                  }
                >
                  {t.board.remove}
                </Button>
                <Button type="button" variant="outline" onClick={() => setRemoving(false)}>
                  {t.board.keep}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="self-start text-danger"
              onClick={() => setRemoving(true)}
            >
              <Trash2 aria-hidden />
              {t.board.remove}
            </Button>
          ))}
      </form>
    </Sheet>
  );
}
