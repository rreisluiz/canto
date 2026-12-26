"use client";

import { useId, useState } from "react";
import { Pencil } from "lucide-react";
import { ErrorText, Field } from "@/components/kit";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { addWorshipGroup, saveEventLines } from "@/lib/actions/highlights";
import { setCoordinator } from "@/lib/actions/saturday";
import type { EditorLines } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.saturday;
const NEW = "__new";

/** "Dados do dia": theme, passage, series, worship and who coordinates, each by who may. */
export function DayDetails({
  eventId,
  lines,
  coordinatorId,
  leaders,
  can,
}: {
  eventId: string;
  lines: EditorLines;
  coordinatorId: string | null;
  /** Who can coordinate; empty when I can't choose. */
  leaders: { id: string; name: string }[];
  can: { message: boolean; worship: boolean; coordinator: boolean; addGroup: boolean };
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(lines.theme ?? "");
  const [passage, setPassage] = useState(lines.passage ?? "");
  const [seriesId, setSeriesId] = useState(lines.seriesId ?? "");
  const [groupId, setGroupId] = useState(lines.groupId ?? "");
  const [newGroup, setNewGroup] = useState("");
  const [formatId, setFormatId] = useState(lines.formatId ?? "");
  const [coordinator, setCoordinatorId] = useState(coordinatorId ?? "");
  const { pending, error, run } = useAction();

  const save = async (): Promise<string | null> => {
    let group: string | null = groupId || null;
    if (can.worship && groupId === NEW) {
      if (!newGroup.trim()) return t.highlightsForm.newGroup;
      const made = await addWorshipGroup({ name: newGroup });
      if (made.status === "error") return made.message;
      group = made.id;
    }
    if (can.message || can.worship) {
      const answer = await saveEventLines({
        eventId,
        ...(can.message && { theme, passage, seriesId: seriesId || null }),
        ...(can.worship && { groupId: group, formatId: formatId || null }),
      });
      if (answer.status === "error") return answer.message;
    }
    if (can.coordinator && coordinator !== (coordinatorId ?? "")) {
      return setCoordinator(eventId, coordinator || null);
    }
    return null;
  };

  const select = (
    field: string,
    value: string,
    set: (value: string) => void,
    none: string,
    options: { id: string; name: string }[],
  ) => (
    <select id={`${id}-${field}`} value={value} onChange={(e) => set(e.target.value)} className={fieldClass}>
      <option value="">{none}</option>
      {options.map((one) => (
        <option key={one.id} value={one.id}>
          {one.name}
        </option>
      ))}
      {field === "group" && can.addGroup && <option value={NEW}>{t.highlightsForm.otherGroup}</option>}
    </select>
  );

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        {copy.details}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.details}>
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            run(save, () => setOpen(false));
          }}
        >
          {can.message && (
            <>
              <Field label={copy.theme} htmlFor={`${id}-theme`}>
                <Input id={`${id}-theme`} value={theme} maxLength={120} onChange={(e) => setTheme(e.target.value)} />
              </Field>
              <Field label={copy.passage} htmlFor={`${id}-passage`} hint={copy.passageHint}>
                <Input id={`${id}-passage`} value={passage} maxLength={80} onChange={(e) => setPassage(e.target.value)} />
              </Field>
              <Field label={copy.series} htmlFor={`${id}-series`}>
                {select("series", seriesId, setSeriesId, copy.noSeries, lines.series)}
              </Field>
            </>
          )}
          {can.worship && (
            <>
              <Field label={copy.group} htmlFor={`${id}-group`}>
                {select("group", groupId, setGroupId, copy.none, lines.groups)}
              </Field>
              {groupId === NEW && (
                <Field label={t.highlightsForm.newGroup} htmlFor={`${id}-new`} hint={t.highlightsForm.newGroupHint}>
                  <Input id={`${id}-new`} value={newGroup} maxLength={80} onChange={(e) => setNewGroup(e.target.value)} />
                </Field>
              )}
              <Field label={copy.format} htmlFor={`${id}-format`}>
                {select("format", formatId, setFormatId, copy.none, lines.formats)}
              </Field>
            </>
          )}
          {can.coordinator && (
            <Field label={copy.coordinator} htmlFor={`${id}-coordinator`} hint={copy.coordinatorHint}>
              {select("coordinator", coordinator, setCoordinatorId, copy.noCoordinator, leaders)}
            </Field>
          )}
          {error && <ErrorText>{error}</ErrorText>}
          <div className="flex gap-3 border-t border-line pt-5">
            <Button type="submit" disabled={pending}>
              {pending ? t.kit.saving : t.kit.save}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t.kit.cancel}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
