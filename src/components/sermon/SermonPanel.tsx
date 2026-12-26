"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FilePen, UserPlus } from "lucide-react";
import { AnswerMark, ErrorText, Field, textLink } from "@/components/kit";
import { PositionAssign } from "@/components/saturday/PositionAssign";
import { TeamMessages } from "@/components/saturday/TeamMessages";
import { Sheet } from "@/components/Sheet";
import { useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import { saveEventLines } from "@/lib/actions/highlights";
import { createText } from "@/lib/actions/texts";
import type { AssignOptions, DayTeam, EditorLines, TeamMessage } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

const copy = t.sermonPage;

/** One Saturday's message in a panel: who preaches, theme, passage, series, summary. */
export function SermonPanel({
  eventId,
  title,
  backHref,
  lines,
  team,
  options,
  messages,
  ministries,
  editable,
  writesTexts,
  canRegister,
  isAdmin,
  meId,
  choosing,
}: {
  eventId: string;
  /** "Mensagem de sábado, 24 de outubro" */
  title: string;
  backHref: string;
  lines: EditorLines;
  /** The ministry of the sermon position; null when none is set. */
  team: DayTeam | null;
  options: AssignOptions;
  messages: TeamMessage[];
  ministries: { id: string; name: string }[];
  editable: boolean;
  writesTexts: boolean;
  canRegister: boolean;
  isAdmin: boolean;
  meId: string;
  /** Opens on "Escolher pregador". */
  choosing: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const [values, setValues] = useState({
    theme: lines.theme ?? "",
    passage: lines.passage ?? "",
    seriesId: lines.seriesId ?? "",
    summary: lines.summary ?? "",
  });
  const [assigning, setAssigning] = useState(choosing && team?.editable === true);
  const { pending, error, run } = useAction();
  const set = (patch: Partial<typeof values>) => setValues((now) => ({ ...now, ...patch }));
  const close = () => router.push(backHref, { scroll: false });
  const preachers =
    team?.rows.find((row) => row.position.id === lines.sermonPositionId)?.cell.people ?? [];

  return (
    <>
      <Sheet open={!assigning} onClose={() => !assigning && close()} title={title}>
        <div className="mb-5 rounded-lg bg-papyrus px-5 py-4">
          <p className="text-sm">{copy.preacher}</p>
          {preachers.length > 0 ? (
            preachers.map((person) => (
              <p key={person.personId} className="flex flex-wrap items-center gap-x-3">
                <b>{person.personName}</b>
                <AnswerMark status={person.status} />
              </p>
            ))
          ) : (
            <p className="font-bold">{copy.nobody}</p>
          )}
          <p className="mt-1 text-sm">{copy.fromSchedule}</p>
          {team?.editable && lines.sermonPositionId && (
            <Button type="button" variant="outline" className="mt-3" onClick={() => setAssigning(true)}>
              <UserPlus aria-hidden />
              {preachers.length > 0 ? copy.change : copy.choose}
            </Button>
          )}
        </div>
        {editable ? (
          <form
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              run(async () => {
                const answer = await saveEventLines({
                  eventId,
                  ...values,
                  seriesId: values.seriesId || null,
                });
                return answer.status === "error" ? answer.message : null;
              }, close);
            }}
          >
            <Field label={t.saturday.theme} htmlFor={`${id}-theme`}>
              <Input id={`${id}-theme`} value={values.theme} maxLength={120} onChange={(e) => set({ theme: e.target.value })} />
            </Field>
            <Field label={t.saturday.passage} htmlFor={`${id}-passage`} hint={t.saturday.passageHint}>
              <Input id={`${id}-passage`} value={values.passage} maxLength={80} onChange={(e) => set({ passage: e.target.value })} />
            </Field>
            <Field label={t.saturday.series} htmlFor={`${id}-series`}>
              <select
                id={`${id}-series`}
                value={values.seriesId}
                onChange={(e) => set({ seriesId: e.target.value })}
                className={fieldClass}
              >
                <option value="">{t.saturday.noSeries}</option>
                {lines.series.map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={copy.summary} htmlFor={`${id}-summary`} hint={copy.summaryHint}>
              <textarea
                id={`${id}-summary`}
                rows={3}
                maxLength={400}
                value={values.summary}
                onChange={(e) => set({ summary: e.target.value })}
                className={fieldClass}
              />
            </Field>
            {error && <ErrorText>{error}</ErrorText>}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? t.kit.saving : t.kit.save}
              </Button>
              <Button type="button" variant="outline" onClick={close}>
                {t.kit.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-soft">{copy.readOnly}</p>
        )}
        {team && (
          <div className="mt-8 border-t border-line pt-6">
            <TeamMessages
              eventId={eventId}
              messages={messages}
              from={team.editable ? [{ id: team.ministryId, name: team.ministryName }] : []}
              to={ministries}
              meId={meId}
              isAdmin={isAdmin}
            />
          </div>
        )}
        <div className="mt-8 border-t border-line pt-4">
          {writesTexts && (
            <div className="mb-2">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => run(() => createText(eventId))}
              >
                <FilePen aria-hidden />
                {copy.write}
              </Button>
              <p className="mt-1.5 text-sm text-soft">{copy.writeHint}</p>
            </div>
          )}
          <Link href={`/gestao/sabado/${eventId}`} className={textLink}>
            {copy.openDay}
          </Link>
        </div>
      </Sheet>
      {assigning && team && lines.sermonPositionId && (
        <PositionAssign
          eventId={eventId}
          team={team}
          positionId={lines.sermonPositionId}
          options={options}
          canRegister={canRegister}
          meId={meId}
          onClose={() => setAssigning(false)}
        />
      )}
    </>
  );
}
