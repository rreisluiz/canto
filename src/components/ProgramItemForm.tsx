"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { fieldClass, Input } from "@/components/ui/input";
import { removeProgramItem, saveProgramItem, type ProgramItemInput } from "@/lib/actions/program";
import { removeTemplateItem, saveTemplateItem } from "@/lib/actions/template";
import type { PositionGroup } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

/** The form's fields; times are "10:20" (24h), "" = no end. */
export type ProgramItemValues = Omit<ProgramItemInput, "eventId" | "itemId" | "end"> & {
  end: string;
};

/** Whose item it is: an event's program, or the Modelo da Celebração's (Step 3.6). */
export type ItemFormTarget = { kind: "event"; eventId: string } | { kind: "template"; templateId: string };

type Answer = { status: string; message?: string };

const levels = ["public", "members", "team"] as const;

const control = fieldClass;
const field = "flex flex-col gap-1.5";
const labelText = "font-bold";
const hint = "text-sm  text-soft";
const secondary =
  "h-11 border-line bg-surface text-base text-ink shadow-none hover:bg-sunken";

/**
 * One program item's form, inside the editor: "Adicionar item" (no
 * `itemId`) or an item's Editar, with Remover (asks first: on an event the
 * item's songs and linked assignments go with it; on the template the
 * celebrations that exist keep theirs). Closes with `onDone` once saved.
 */
export function ProgramItemForm({
  target,
  itemId,
  itemTitle,
  initial,
  types,
  positions,
  onDone,
}: {
  target: ItemFormTarget;
  itemId: string | null;
  /** The saved title, for Remover's question. */
  itemTitle?: string;
  initial: ProgramItemValues;
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  onDone: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<Answer | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (patch: Partial<ProgramItemValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
  };

  const run = (action: () => Promise<Answer>) =>
    startTransition(async () => {
      const answer = await action();
      if (answer.status === "error") setResult(answer);
      else onDone();
    });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = { ...values, itemId, end: values.end || null };
    run(() =>
      target.kind === "event"
        ? saveProgramItem({ ...fields, eventId: target.eventId })
        : saveTemplateItem({ ...fields, templateId: target.templateId }),
    );
  }
  const remove = (id: string) =>
    run(() =>
      target.kind === "event"
        ? removeProgramItem({ eventId: target.eventId, itemId: id })
        : removeTemplateItem({ templateId: target.templateId, itemId: id }),
    );

  return (
    <form
      onSubmit={submit}
      aria-label={itemId ? t.programEditor.editItem(itemTitle ?? "") : t.programEditor.newItem}
      className="flex animate-fade-down flex-col gap-4 bg-sunken px-4 py-4"
    >
      <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
        <div className={field}>
          <label htmlFor={`${id}-start`} className={labelText}>
            {t.programEditor.form.start}
          </label>
          <Input
            id={`${id}-start`}
            type="time"
            required
            value={values.start}
            onChange={(e) => change({ start: e.target.value })}
            className={`${control} tabular`}
          />
        </div>
        <div className={field}>
          <label htmlFor={`${id}-end`} className={labelText}>
            {t.programEditor.form.end}
          </label>
          <Input
            id={`${id}-end`}
            type="time"
            value={values.end}
            onChange={(e) => change({ end: e.target.value })}
            aria-describedby={`${id}-end-hint`}
            className={`${control} tabular`}
          />
        </div>
        <p id={`${id}-end-hint`} className={`${hint} col-span-2`}>
          {t.programEditor.form.endHint}
        </p>
      </div>

      <div className={field}>
        <label htmlFor={`${id}-title`} className={labelText}>
          {t.programEditor.form.title}
        </label>
        <Input
          id={`${id}-title`}
          required
          maxLength={120}
          value={values.title}
          onChange={(e) => change({ title: e.target.value })}
          className={control}
        />
      </div>

      <div className={field}>
        <label htmlFor={`${id}-description`} className={labelText}>
          {t.programEditor.form.description}
        </label>
        <textarea
          id={`${id}-description`}
          rows={2}
          maxLength={500}
          value={values.description}
          onChange={(e) => change({ description: e.target.value })}
          className={`${control} py-2`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={field}>
          <label htmlFor={`${id}-type`} className={labelText}>
            {t.programEditor.form.type}
          </label>
          <select
            id={`${id}-type`}
            value={values.typeId ?? ""}
            onChange={(e) => change({ typeId: e.target.value || null })}
            className={control}
          >
            <option value="">{t.programEditor.form.noType}</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

        <div className={field}>
          <label htmlFor={`${id}-visibility`} className={labelText}>
            {t.programEditor.form.visibility}
          </label>
          <select
            id={`${id}-visibility`}
            value={values.visibility}
            onChange={(e) =>
              change({ visibility: e.target.value as ProgramItemValues["visibility"] })
            }
            aria-describedby={`${id}-visibility-hint`}
            className={control}
          >
            {levels.map((level) => (
              <option key={level} value={level}>
                {t.visibility[level]}
              </option>
            ))}
          </select>
          <p id={`${id}-visibility-hint`} className={hint}>
            {t.programEditor.form.visibilityHints[values.visibility]}
          </p>
        </div>

        <div className={field}>
          <label htmlFor={`${id}-position`} className={labelText}>
            {t.programEditor.form.neededPosition}
          </label>
          <select
            id={`${id}-position`}
            value={values.neededPositionId ?? ""}
            onChange={(e) => change({ neededPositionId: e.target.value || null })}
            aria-describedby={`${id}-position-hint`}
            className={control}
          >
            <option value="">{t.programEditor.form.noPosition}</option>
            {positions.map((group) => (
              <optgroup key={group.ministry} label={group.ministry}>
                {group.positions.map((position) => (
                  <option key={position.id} value={position.id}>
                    {group.ministry} · {position.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p id={`${id}-position-hint`} className={hint}>
            {t.programEditor.form.neededPositionHint}
          </p>
        </div>

        <div className={field}>
          <label className="flex min-h-11 items-center gap-3 text-base sm:mt-6">
            <input
              type="checkbox"
              checked={values.needsSong}
              onChange={(e) => change({ needsSong: e.target.checked })}
              aria-describedby={`${id}-song-hint`}
              className="size-6 accent-primary"
            />
            {t.programEditor.form.needsSong}
          </label>
          <p id={`${id}-song-hint`} className={hint}>
            {t.programEditor.form.needsSongHint}
          </p>
        </div>
      </div>

      {!itemId && <p className={hint}>{t.programEditor.form.placedByTime}</p>}

      {result?.status === "error" && !confirmRemove && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {result.message}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="submit"
          variant="outline"
          disabled={pending}
          className={`${secondary} font-semibold sm:min-w-32`}
        >
          {pending
            ? t.programEditor.form.saving
            : itemId
              ? t.programEditor.form.save
              : t.programEditor.form.add}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t.programEditor.form.cancel}
        </Button>
        {itemId && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setResult(null);
              setConfirmRemove(true);
            }}
            className="text-danger hover:bg-danger-tint hover:text-danger sm:ml-auto"
          >
            <Trash2 aria-hidden />
            {t.programEditor.remove}
          </Button>
        )}
      </div>

      {itemId && (
        <Dialog open={confirmRemove} onOpenChange={setConfirmRemove}>
          <DialogContent
            showCloseButton={false}
            className="rounded-lg border-line bg-surface text-ink shadow-none"
          >
            <DialogTitle className="text-section font-extrabold tracking-tight">
              {t.programEditor.removeTitle(itemTitle ?? values.title)}
            </DialogTitle>
            <DialogDescription className="text-base text-soft">
              {target.kind === "event" ? t.programEditor.removeBody : t.template.removeBody}
            </DialogDescription>
            {result?.status === "error" && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
                <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {result.message}
              </p>
            )}
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmRemove(false)}
                className={secondary}
              >
                {t.programEditor.keep}
              </Button>
              <Button
                type="button"
                disabled={pending}
                onClick={() => remove(itemId)}
                className="bg-danger text-surface hover:bg-danger/90"
              >
                {pending ? t.programEditor.removing : t.programEditor.removeConfirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </form>
  );
}
