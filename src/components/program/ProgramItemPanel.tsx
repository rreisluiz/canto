"use client";

import { useId, useState } from "react";
import { Globe, Lock, Plus, Trash2 } from "lucide-react";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { ErrorText, Field } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { saveItemNote, saveProgramItem } from "@/lib/actions/program";
import { formatTime } from "@/lib/domain/time";
import type { EditorItem, ItemNote, PositionGroup } from "@/lib/queries/programacao";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.board.form;

/** What changed in an item's times when it was saved: "10:16", "10:23". */
export type SavedTimes = { id: string; isNew: boolean; start: string; end: string | null; touched: boolean };

/**
 * One item, in a panel beside the program. Its three texts have three
 * grounds, so nobody writes to visitors by mistake: papyrus is read by
 * everyone, teal only by the team. Without `editable` I write only the note
 * of my own ministries.
 */
export function ProgramItemPanel({
  eventId,
  item,
  editable,
  mine,
  types,
  positions,
  start,
  onSaved,
  onRemove,
  onClose,
}: {
  eventId: string;
  /** Null for "Adicionar item". */
  item: EditorItem | null;
  editable: boolean;
  /** The ministries whose note I write. */
  mine: { id: string; name: string }[];
  types: { id: string; name: string }[];
  positions: PositionGroup[];
  /** Where a new item starts. */
  start: string;
  onSaved: (saved: SavedTimes) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const id = useId();
  const shownEnd =
    item && item.effectiveEndsAt > item.startsAt ? formatTime(item.effectiveEndsAt) : "";
  const [values, setValues] = useState({
    title: item?.title ?? "",
    typeId: item?.typeId ?? "",
    start: item ? formatTime(item.startsAt) : start,
    end: shownEnd,
    fixedTime: item?.fixedTime ?? false,
    description: item?.description ?? "",
    teamNote: item?.notes.find((note) => note.ministryId === null)?.body ?? "",
    visibility: (item?.visibility === "ministry" ? "team" : (item?.visibility ?? "public")) as
      | "public"
      | "members"
      | "team",
    neededPositionId: item?.neededPositionId ?? "",
    needsSong: item?.needsSong ?? false,
  });
  const { pending, error, run } = useAction();
  const set = (patch: Partial<typeof values>) => setValues((now) => ({ ...now, ...patch }));

  const save = async (): Promise<string | null> => {
    const touched = !item || values.start !== formatTime(item.startsAt) || values.end !== shownEnd;
    // An end nobody typed stays "until the next item".
    const end = !touched && !item?.endsAt ? null : values.end || null;
    const answer = await saveProgramItem({
      eventId,
      itemId: item?.id ?? null,
      title: values.title,
      typeId: values.typeId || null,
      start: values.start,
      end,
      fixedTime: values.fixedTime,
      description: values.description,
      teamNote: values.teamNote,
      visibility: values.visibility,
      neededPositionId: values.neededPositionId || null,
      needsSong: values.needsSong,
    });
    if (answer.status === "error") return answer.message;
    onSaved({
      id: item?.id ?? answer.id ?? "",
      isNew: !item,
      start: values.start,
      end: values.end || null,
      touched,
    });
    return null;
  };

  const areaNotes = (item?.notes ?? []).filter((note) => note.ministryId !== null);

  return (
    <Sheet open onClose={onClose} title={item?.title ?? copy.newTitle}>
      {editable && (
        <form
          id={`${id}-form`}
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(save);
          }}
        >
          <Field label={copy.title} htmlFor={`${id}-title`}>
            <Input
              id={`${id}-title`}
              required
              maxLength={120}
              value={values.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </Field>
          <Field label={copy.type} htmlFor={`${id}-type`}>
            <select
              id={`${id}-type`}
              value={values.typeId}
              onChange={(e) => set({ typeId: e.target.value })}
              className={fieldClass}
            >
              <option value="">{copy.noType}</option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={copy.start} htmlFor={`${id}-start`}>
              <Input
                id={`${id}-start`}
                type="time"
                required
                value={values.start}
                onChange={(e) => set({ start: e.target.value })}
                className="tabular"
              />
            </Field>
            <Field label={copy.end} htmlFor={`${id}-end`}>
              <Input
                id={`${id}-end`}
                type="time"
                value={values.end}
                onChange={(e) => set({ end: e.target.value })}
                className="tabular"
              />
            </Field>
          </div>
          <Check
            label={copy.fixed}
            hint={copy.fixedHint}
            checked={values.fixedTime}
            onChange={(fixedTime) => set({ fixedTime })}
          />
          <TextBox
            id={`${id}-public`}
            icon={Globe}
            ground="papyrus"
            label={copy.publicText}
            hint={copy.publicTextHint}
            value={values.description}
            onChange={(description) => set({ description })}
          />
          <TextBox
            id={`${id}-team`}
            icon={Lock}
            ground="space"
            label={copy.teamText}
            hint={copy.teamTextHint}
            value={values.teamNote}
            onChange={(teamNote) => set({ teamNote })}
          />
        </form>
      )}

      {item && (areaNotes.length > 0 || mine.length > 0) && (
        <section className={cn("rounded-lg bg-space px-4 py-4", editable && "mt-5")}>
          <h3 className="flex items-center gap-2 font-bold">
            <Lock aria-hidden className="size-5" />
            {copy.areaText}
          </h3>
          <AreaNotes key={areaNotes.map((n) => n.id + n.body).join()} itemId={item.id} notes={areaNotes} mine={mine} />
        </section>
      )}

      {editable && (
        <>
          <fieldset form={`${id}-form`} className="mt-5 flex flex-col gap-4">
            <Field label={copy.visibility} htmlFor={`${id}-visibility`}>
              <select
                id={`${id}-visibility`}
                value={values.visibility}
                onChange={(e) => set({ visibility: e.target.value as typeof values.visibility })}
                className={fieldClass}
              >
                {(["public", "members", "team"] as const).map((level) => (
                  <option key={level} value={level}>
                    {copy.visibilities[level]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={copy.position} htmlFor={`${id}-position`}>
              <select
                id={`${id}-position`}
                value={values.neededPositionId}
                onChange={(e) => set({ neededPositionId: e.target.value })}
                className={fieldClass}
              >
                <option value="">{copy.noPosition}</option>
                {positions.map((group) => (
                  <optgroup key={group.ministryId} label={group.ministry}>
                    {group.positions.map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Check
              label={copy.needsSong}
              checked={values.needsSong}
              onChange={(needsSong) => set({ needsSong })}
            />
          </fieldset>
          {item && (
            <section className="mt-5">
              <h3 className="mb-2 font-bold">{t.board.files}</h3>
              <AttachmentsPanel
                parent={{ kind: "item", id: item.id }}
                items={item.files}
                parentVisibility={item.visibility}
                editable
              />
            </section>
          )}
          {error && (
            <div className="mt-4">
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          <div className="sticky -bottom-5 -mx-5 mt-6 flex flex-wrap gap-3 border-t border-line bg-page px-5 py-4 lg:-bottom-7 lg:-mx-7 lg:px-7">
            <Button type="submit" form={`${id}-form`} disabled={pending}>
              {pending ? t.kit.saving : item ? copy.save : copy.add}
            </Button>
            {item && (
              <Button type="button" variant="outline" onClick={onRemove}>
                <Trash2 aria-hidden />
                {t.board.remove}
              </Button>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

export function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-6 shrink-0 accent-primary"
      />
      <span>
        {label}
        {hint && <span className="block text-sm text-soft">{hint}</span>}
      </span>
    </label>
  );
}

function TextBox({
  id,
  icon: Icon,
  ground,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  icon: typeof Globe;
  ground: "papyrus" | "space";
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={cn("rounded-lg px-4 py-4", ground === "papyrus" ? "bg-papyrus" : "bg-space")}>
      <label htmlFor={id} className="mb-2 flex items-center gap-2 font-bold">
        <Icon aria-hidden className="size-5" />
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-hint`}
        className={cn(fieldClass, "field-sizing-content py-2.5")}
      />
      <p id={`${id}-hint`} className="mt-1.5 text-sm">
        {hint}
      </p>
    </div>
  );
}

/** Each ministry's own note: I write mine, and read who wrote the others. */
function AreaNotes({
  itemId,
  notes,
  mine,
}: {
  itemId: string;
  notes: ItemNote[];
  mine: { id: string; name: string }[];
}) {
  const id = useId();
  const [writing, setWriting] = useState<{ ministryId: string; body: string } | null>(null);
  const [asked, setAsked] = useState("");
  const { pending, error, run } = useAction();
  const canWrite = (ministryId: string | null) => mine.some((m) => m.id === ministryId);
  const without = mine.filter((m) => !notes.some((note) => note.ministryId === m.id));
  const area = mine.find((m) => m.id === writing?.ministryId);
  const chosen = without.find((m) => m.id === asked) ?? without[0];

  return (
    <div className="mt-2 flex flex-col gap-3">
      {notes.length === 0 && !writing && <p className="text-sm">{copy.noAreaNotes}</p>}
      {notes
        .filter((note) => note.ministryId !== writing?.ministryId)
        .map((note) => (
          <div key={note.id}>
            <p>
              <b>{note.ministryName}:</b> {note.body}
            </p>
            {canWrite(note.ministryId) ? (
              <button
                type="button"
                onClick={() => setWriting({ ministryId: note.ministryId ?? "", body: note.body })}
                className="min-h-11 font-bold text-primary underline decoration-1 underline-offset-4"
              >
                {t.board.form.edit}
              </button>
            ) : (
              <p className="text-sm">
                {note.authorName
                  ? copy.areaBy(note.authorName, note.ministryName ?? "")
                  : copy.areaOnly(note.ministryName ?? "")}
              </p>
            )}
          </div>
        ))}
      {writing && area ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            run(async () => {
              const answer = await saveItemNote({ itemId, ...writing });
              return answer.status === "error" ? answer.message : null;
            }, () => setWriting(null));
          }}
        >
          <label htmlFor={`${id}-note`} className="font-bold">
            {copy.writeFor(area.name)}
          </label>
          <textarea
            id={`${id}-note`}
            rows={2}
            maxLength={500}
            autoFocus
            value={writing.body}
            onChange={(e) => setWriting({ ...writing, body: e.target.value })}
            className={cn(fieldClass, "field-sizing-content py-2.5")}
          />
          {error && <ErrorText>{error}</ErrorText>}
          <div className="flex gap-3">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? t.kit.saving : t.kit.save}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setWriting(null)}>
              {t.kit.cancel}
            </Button>
          </div>
        </form>
      ) : (
        chosen && (
          <div className="flex flex-wrap items-center gap-3">
            {without.length > 1 && (
              <select
                aria-label={copy.areaText}
                value={chosen.id}
                onChange={(e) => setAsked(e.target.value)}
                className={cn(fieldClass, "w-auto")}
              >
                {without.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => setWriting({ ministryId: chosen.id, body: "" })}
            >
              <Plus aria-hidden />
              {copy.writeFor(chosen.name)}
            </Button>
          </div>
        )
      )}
    </div>
  );
}
