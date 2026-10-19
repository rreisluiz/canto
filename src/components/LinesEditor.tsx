"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, CircleCheck, Plus, UserRoundPlus } from "lucide-react";
import { AssignDialog, type AssignTarget } from "@/components/AssignDialog";
import { Disclosure } from "@/components/Disclosure";
import { HighlightLines } from "@/components/HighlightLines";
import { PeopleNames } from "@/components/PersonName";
import type { AssignContext } from "@/components/ProgramEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addWorshipGroup, saveEventLines, type LinesResult } from "@/lib/actions/highlights";
import { highlightLines } from "@/lib/domain/highlights";
import type { EditorLines } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.highlightsForm;
const NEW_GROUP = "__new";

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const labelText = "text-sm leading-5 font-medium";
const hint = "text-sm leading-5 text-stone";
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

/**
 * "Mensagem e louvor" in the program editor: who brings the message (read
 * from the escala; "Escalar" opens the sermon item's Escalar when I may
 * staff it), the theme, and the worship group and format. Each person edits
 * only their part: the theme (organizer, admin, the sermon ministry's
 * leaders), group and format (organizer, admin, Louvor leaders; a new group
 * only by Louvor leaders and admin). Without any part, it shows the lines.
 */
export function LinesEditor({
  eventId,
  lines,
  canEditTheme,
  canEditWorship,
  canAddGroup,
  sermonTarget,
  assign,
  meId,
}: {
  eventId: string;
  lines: EditorLines;
  canEditTheme: boolean;
  canEditWorship: boolean;
  canAddGroup: boolean;
  /** Where "Escalar" assigns the preacher; null when I can't. */
  sermonTarget: AssignTarget | null;
  assign: AssignContext | null;
  meId: string;
}) {
  const id = useId();
  const [theme, setTheme] = useState(lines.theme ?? "");
  const [groupId, setGroupId] = useState(lines.groupId ?? "");
  const [formatId, setFormatId] = useState(lines.formatId ?? "");
  const [newGroup, setNewGroup] = useState("");
  const [result, setResult] = useState<LinesResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [pending, startTransition] = useTransition();

  const preachers = lines.highlights.message?.preachers ?? [];
  const editable = canEditTheme || canEditWorship;
  const changed = () => {
    setResult(null);
    setSaved(false);
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // While a new group is being named, the group stays as saved.
    const group = groupId === NEW_GROUP ? lines.groupId : groupId || null;
    startTransition(async () => {
      const answer = await saveEventLines({
        eventId,
        ...(canEditTheme && { theme }),
        ...(canEditWorship && { groupId: group, formatId: formatId || null }),
      });
      setResult(answer);
      setSaved(answer.status === "ok");
    });
  }

  function createGroup() {
    startTransition(async () => {
      const answer = await addWorshipGroup({ name: newGroup });
      if (answer.status === "ok") {
        setGroupId(answer.id);
        setNewGroup("");
        setResult(null);
      } else setResult(answer);
    });
  }

  const preview = highlightLines(lines.highlights).join(" · ");

  if (!editable) {
    return (
      <section
        aria-labelledby={`${id}-title`}
        className="flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4"
      >
        <h2 id={`${id}-title`} className="font-display text-lg leading-6 font-medium">
          {copy.title}
        </h2>
        {preview ? (
          <HighlightLines
            highlights={lines.highlights}
            meId={meId}
            className="text-[15px] leading-[22px]"
          />
        ) : (
          <p className="text-[15px] leading-[22px] text-stone">{copy.readOnlyEmpty}</p>
        )}
      </section>
    );
  }

  // An accordion: open while nothing is set, so the leader sees what to
  // fill; once set, closed, with the lines as its summary.
  return (
    <section aria-label={copy.title} className="rounded-[12px] border border-hairline bg-paper">
      <Disclosure
        defaultOpen={!preview}
        triggerClassName="px-4 py-2.5"
        summary={
          <span className="flex min-w-0 flex-col">
            <span className="font-display text-lg leading-6 font-medium">{copy.title}</span>
            <span className="truncate text-sm leading-5 font-normal text-stone">
              {preview || copy.intro}
            </span>
          </span>
        }
      >
        <form onSubmit={submit} className="flex flex-col gap-4 px-4 pt-1 pb-4">
          <div className="flex flex-col gap-1">
            <span className={labelText}>{copy.preacher}</span>
            {preachers.length > 0 ? (
              <p className="text-[15px] leading-[22px]">
                <PeopleNames people={preachers} meId={meId} />
              </p>
            ) : (
              <p className="flex flex-wrap items-center gap-x-3 text-[15px] leading-[22px] text-stone">
                {copy.noPreacher}
                {sermonTarget && assign && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setAssigning(true)}
                    className="h-11 px-2 text-[15px] font-medium text-ink underline underline-offset-4 hover:bg-paper-sunk"
                  >
                    <UserRoundPlus aria-hidden />
                    {copy.assignPreacher}
                  </Button>
                )}
              </p>
            )}
            <p className={hint}>{copy.preacherFromTeam}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-theme`} className={labelText}>
              {copy.theme}
            </label>
            {canEditTheme ? (
              <Input
                id={`${id}-theme`}
                maxLength={120}
                value={theme}
                placeholder={copy.themePlaceholder}
                onChange={(e) => {
                  setTheme(e.target.value);
                  changed();
                }}
                className={control}
              />
            ) : (
              <p id={`${id}-theme`} className="text-[15px] leading-[22px]">
                {lines.theme ?? "—"}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-group`} className={labelText}>
                {copy.group}
              </label>
              {canEditWorship ? (
                <select
                  id={`${id}-group`}
                  value={groupId}
                  onChange={(e) => {
                    setGroupId(e.target.value);
                    changed();
                  }}
                  className={control}
                >
                  <option value="">{copy.noGroup}</option>
                  {lines.groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                  {canAddGroup && <option value={NEW_GROUP}>{copy.otherGroup}</option>}
                </select>
              ) : (
                <p id={`${id}-group`} className="text-[15px] leading-[22px]">
                  {lines.groups.find((g) => g.id === lines.groupId)?.name ?? "—"}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-format`} className={labelText}>
                {copy.format}
              </label>
              {canEditWorship ? (
                <select
                  id={`${id}-format`}
                  value={formatId}
                  onChange={(e) => {
                    setFormatId(e.target.value);
                    changed();
                  }}
                  className={control}
                >
                  <option value="">{copy.noFormat}</option>
                  {lines.formats.map((format) => (
                    <option key={format.id} value={format.id}>
                      {format.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p id={`${id}-format`} className="text-[15px] leading-[22px]">
                  {lines.formats.find((f) => f.id === lines.formatId)?.name ?? "—"}
                </p>
              )}
            </div>
          </div>

          {groupId === NEW_GROUP && (
            <div className="flex flex-col gap-1.5 rounded-[8px] bg-paper-sunk p-3">
              <label htmlFor={`${id}-new-group`} className={labelText}>
                {copy.newGroup}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id={`${id}-new-group`}
                  maxLength={80}
                  value={newGroup}
                  onChange={(e) => {
                    setNewGroup(e.target.value);
                    setResult(null);
                  }}
                  aria-describedby={`${id}-new-group-hint`}
                  className={control}
                />
                {newGroup.trim() && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={createGroup}
                    className={`${secondary} shrink-0`}
                  >
                    <Plus aria-hidden />
                    {copy.addGroup(newGroup.trim())}
                  </Button>
                )}
              </div>
              <p id={`${id}-new-group-hint`} className={hint}>
                {copy.newGroupHint}
              </p>
            </div>
          )}

          {result?.status === "error" && (
            <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {result.message}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="outline"
              disabled={pending}
              className={`${secondary} font-semibold sm:min-w-32`}
            >
              {pending ? copy.saving : copy.save}
            </Button>
            {saved && (
              <span role="status" className="flex items-center gap-1.5 text-sm text-olive">
                <CircleCheck aria-hidden className="size-4 animate-pop" />
                {copy.saved}
              </span>
            )}
          </div>
        </form>
      </Disclosure>

      {assigning && sermonTarget && assign && (
        <AssignDialog
          eventId={eventId}
          target={sermonTarget}
          positions={assign.positions}
          editableMinistryIds={assign.editableMinistryIds}
          options={assign.options}
          canRegister={assign.canRegister}
          meId={meId}
          onClose={() => setAssigning(false)}
        />
      )}
    </section>
  );
}
