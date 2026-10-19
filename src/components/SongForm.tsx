"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CircleAlert, Plus, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveSong, type SaveSongResult } from "@/lib/actions/songs";
import type { SongFormProblem, SongFormValues } from "@/lib/domain/songs";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass aria-invalid:border-wine";
const field = "flex flex-col gap-1.5";
const labelText = "text-sm leading-5 font-medium";
const hint = "text-sm leading-5 text-stone";
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

const { form } = t.repertoire;

function Problem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 text-sm leading-5 text-wine">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  );
}

/**
 * A library song's form in the Repertório: "Nova música" (no `songId`) or a
 * song's Editar, which warns that the change reaches every program using
 * it. Only the title is required. Closes with `onDone` once saved.
 */
export function SongForm({
  songId,
  songTitle,
  initial,
  onDone,
}: {
  songId: string | null;
  /** The saved title, for the form's name. */
  songTitle?: string;
  initial: SongFormValues;
  onDone: () => void;
}) {
  const id = useId();
  const [values, setValues] = useState<SongFormValues>(
    initial.links.length > 0 ? initial : { ...initial, links: [{ label: "", url: "" }] },
  );
  const [result, setResult] = useState<SaveSongResult | null>(null);
  const [pending, startTransition] = useTransition();

  const problems: SongFormProblem[] = result?.status === "invalid" ? result.problems : [];
  const has = (fieldName: "title" | "hymnalNumber") => problems.some((p) => p.field === fieldName);
  const linkProblem = (index: number) =>
    problems.find((p) => p.field === "link" && p.index === index) as
      | Extract<SongFormProblem, { field: "link" }>
      | undefined;

  const change = (patch: Partial<SongFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setResult(null);
  };
  const changeLink = (index: number, patch: Partial<SongFormValues["links"][number]>) =>
    change({ links: values.links.map((link, i) => (i === index ? { ...link, ...patch } : link)) });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const answer = await saveSong({ ...values, songId });
      if (answer.status === "ok") onDone();
      else setResult(answer);
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={songId ? t.repertoire.editSong(songTitle ?? "") : t.repertoire.newSong}
      className="flex flex-col gap-4 bg-paper-sunk px-4 py-4"
    >
      {songId && (
        <p className="flex items-start gap-1.5 text-sm leading-5 text-amber">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {form.editWarning}
        </p>
      )}

      <div className={field}>
        <label htmlFor={`${id}-title`} className={labelText}>
          {form.title}
        </label>
        <Input
          id={`${id}-title`}
          required
          maxLength={120}
          value={values.title}
          onChange={(e) => change({ title: e.target.value })}
          aria-invalid={has("title") || undefined}
          aria-describedby={has("title") ? `${id}-title-problem` : undefined}
          className={control}
        />
        {has("title") && <Problem id={`${id}-title-problem`} text={form.problems.title} />}
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px_120px]">
        <div className={field}>
          <label htmlFor={`${id}-artist`} className={labelText}>
            {form.artist}
          </label>
          <Input
            id={`${id}-artist`}
            maxLength={120}
            value={values.artist}
            onChange={(e) => change({ artist: e.target.value })}
            className={control}
          />
        </div>
        <div className={field}>
          <label htmlFor={`${id}-hymnal`} className={labelText}>
            {form.hymnalNumber}
          </label>
          <Input
            id={`${id}-hymnal`}
            inputMode="numeric"
            maxLength={4}
            value={values.hymnalNumber}
            onChange={(e) => change({ hymnalNumber: e.target.value })}
            aria-invalid={has("hymnalNumber") || undefined}
            aria-describedby={`${id}-hymnal-hint`}
            className={`${control} tabular`}
          />
          {has("hymnalNumber") ? (
            <Problem id={`${id}-hymnal-hint`} text={form.problems.hymnalNumber} />
          ) : (
            <p id={`${id}-hymnal-hint`} className={hint}>
              {form.hymnalHint}
            </p>
          )}
        </div>
        <div className={field}>
          <label htmlFor={`${id}-key`} className={labelText}>
            {form.defaultKey}
          </label>
          <Input
            id={`${id}-key`}
            maxLength={12}
            value={values.defaultKey}
            onChange={(e) => change({ defaultKey: e.target.value })}
            aria-describedby={`${id}-key-hint`}
            className={control}
          />
        </div>
        <p id={`${id}-key-hint`} className={`${hint} sm:col-span-3`}>
          {form.defaultKeyHint}
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={`${labelText} mb-1.5`}>{form.links}</legend>
        <p className={hint}>{form.linksHint}</p>
        <ul className="flex flex-col gap-2">
          {values.links.map((link, index) => {
            const problem = linkProblem(index);
            const problemId = `${id}-link-${index}-problem`;
            const n = index + 1;
            return (
              <li key={index} className="flex flex-col gap-1.5">
                <div className="grid grid-cols-[minmax(0,1fr)_44px] gap-2 sm:grid-cols-[160px_minmax(0,1fr)_44px]">
                  <Input
                    aria-label={form.linkLabel(n)}
                    placeholder={form.linkLabelPlaceholder}
                    maxLength={40}
                    value={link.label}
                    onChange={(e) => changeLink(index, { label: e.target.value })}
                    aria-invalid={problem?.problem === "missingLabel" || undefined}
                    aria-describedby={problem ? problemId : undefined}
                    className={control}
                  />
                  <Input
                    aria-label={form.linkUrl(n)}
                    placeholder={form.linkUrlPlaceholder}
                    type="url"
                    inputMode="url"
                    maxLength={500}
                    value={link.url}
                    onChange={(e) => changeLink(index, { url: e.target.value })}
                    aria-invalid={
                      (problem && problem.problem !== "missingLabel") || undefined
                    }
                    aria-describedby={problem ? problemId : undefined}
                    className={cn(control, "row-start-2 sm:row-start-auto")}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={form.removeLink(n)}
                    onClick={() => change({ links: values.links.filter((_, i) => i !== index) })}
                    className="col-start-2 row-start-1 size-11 text-stone hover:bg-paper hover:text-ink sm:col-start-auto"
                  >
                    <X aria-hidden />
                  </Button>
                </div>
                {problem && <Problem id={problemId} text={form.problems[problem.problem]} />}
              </li>
            );
          })}
        </ul>
        {values.links.length < 10 && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => change({ links: [...values.links, { label: "", url: "" }] })}
            className="h-11 self-start text-[15px] font-medium text-ink hover:bg-paper"
          >
            <Plus aria-hidden />
            {form.addLink}
          </Button>
        )}
      </fieldset>

      <div className={field}>
        <label htmlFor={`${id}-notes`} className={labelText}>
          {form.notes}
        </label>
        <textarea
          id={`${id}-notes`}
          rows={3}
          maxLength={1000}
          value={values.notes}
          onChange={(e) => change({ notes: e.target.value })}
          aria-describedby={`${id}-notes-hint`}
          className={`${control} py-2`}
        />
        <p id={`${id}-notes-hint`} className={hint}>
          {form.notesHint}
        </p>
      </div>

      {result?.status === "error" && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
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
          {pending ? form.saving : songId ? form.save : form.add}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} className="h-11 text-[15px]">
          {form.cancel}
        </Button>
      </div>
    </form>
  );
}
