"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Star, TriangleAlert, X } from "lucide-react";
import { ErrorText, Field, LinkButton, textLink } from "@/components/kit";
import { StateBar } from "@/components/StateBar";
import { TextBody } from "@/components/TextBody";
import { DeleteText, TextNoteCard, textStateLine } from "@/components/TextEditor";
import { ActionButton, useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  addTextNote,
  deleteTextNote,
  featureText,
  moveText,
  publishText,
} from "@/lib/actions/texts";
import { textChecks } from "@/lib/domain/texts";
import { formatDayMonth, localDayKey } from "@/lib/domain/time";
import { firstName } from "@/lib/domain/people";
import type { TextDetail } from "@/lib/queries/texts";
import { t } from "@/i18n/pt-BR";

const copy = t.texts;

/**
 * The review: the text as visitors will read it, notes over a chosen
 * passage, "Antes de publicar", and the two ways out: back to who wrote it
 * or published (today or on a coming day).
 */
export function TextReview({
  text,
  imageUrl,
  now,
  meId,
}: {
  text: TextDetail;
  imageUrl: string | null;
  now: Date;
  meId: string;
}) {
  const id = useId();
  const article = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");
  const [quote, setQuote] = useState("");
  const today = localDayKey(now);
  const [date, setDate] = useState(
    text.publishAt && text.publishAt > now ? localDayKey(text.publishAt) : today,
  );
  const noting = useAction();
  const moving = useAction();
  const checks = textChecks(text);
  const blocked = checks.some((c) => c.blocks && !c.ok);
  const live = text.status === "published";
  const writer = text.author ? firstName(text.author) : copy.theWriter;

  /** The passage selected in the text goes with the note. */
  function takeSelection() {
    const selection = window.getSelection();
    if (!selection || !article.current || selection.isCollapsed) return;
    if (article.current.contains(selection.anchorNode)) {
      setQuote(selection.toString().replace(/\s+/g, " ").trim().slice(0, 400));
    }
  }

  return (
    <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <StateBar
        className="lg:col-span-2"
        state={text.state}
        detail={textStateLine(text)}
        mode={t.state.modes.reviewing}
      />
      <article>
        <p className="text-sm font-bold text-gold-text">
          {[copy.kinds[text.kind], text.author && copy.by(text.author)].filter(Boolean).join(", ")}
        </p>
        <h2 className="font-display mt-1 text-[34px] leading-tight lg:text-[44px]">
          {text.title || copy.noTitle}
        </h2>
        <div className="mt-3 mb-6 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={`/gestao/comunicacao/textos/${text.id}?editar=1`} className={textLink}>
            {copy.edit}
          </Link>
          {text.state === "published" && (
            <Link href={`/canto-diario/${text.slug}`} className={textLink}>
              {copy.seePublic}
            </Link>
          )}
        </div>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- a public file already small
          <img
            src={imageUrl}
            alt={text.imageAlt}
            className="mb-6 max-h-96 w-full max-w-[700px] rounded-lg object-cover"
          />
        )}
        <div ref={article} onMouseUp={takeSelection} onTouchEnd={takeSelection} className="max-w-[700px]">
          <TextBody body={text.body} />
        </div>
      </article>

      <div className="flex flex-col gap-7">
        <section aria-labelledby={`${id}-notes`} className="flex flex-col gap-3">
          <h2 id={`${id}-notes`} className="text-section font-extrabold">
            {copy.notesFor(writer)}
          </h2>
          {text.notes.map((one) => (
            <div key={one.id} className="relative">
              <TextNoteCard note={one} />
              {one.authorId === meId && (
                <button
                  type="button"
                  aria-label={copy.deleteNote}
                  onClick={() => noting.run(() => deleteTextNote(one.id))}
                  className="absolute top-1 right-1 grid size-11 place-items-center rounded-md hover:bg-sunken"
                >
                  <X aria-hidden className="size-5" />
                </button>
              )}
            </div>
          ))}
          <Field label={copy.newNote} hint={quote ? undefined : copy.selectHint} htmlFor={`${id}-note`}>
            {quote && (
              <p className="flex items-start gap-2 rounded-md bg-mine px-3 py-2 text-sm">
                <span className="flex-1">{quote}</span>
                <button type="button" aria-label={copy.dropPassage} onClick={() => setQuote("")}>
                  <X aria-hidden className="size-5" />
                </button>
              </p>
            )}
            <textarea
              id={`${id}-note`}
              rows={2}
              maxLength={600}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={fieldClass}
            />
          </Field>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={noting.pending || note.trim() === ""}
            onClick={() =>
              noting.run(
                () => addTextNote(text.id, quote, note),
                () => {
                  setNote("");
                  setQuote("");
                },
              )
            }
          >
            {copy.addNote}
          </Button>
          {noting.error && <ErrorText>{noting.error}</ErrorText>}
        </section>

        <section aria-labelledby={`${id}-checks`} className="flex flex-col gap-2">
          <h2 id={`${id}-checks`} className="text-section font-extrabold">
            {copy.beforePublishing}
          </h2>
          <ul className="flex flex-col gap-2">
            {checks.map(({ check, ok }) => (
              <li key={check} className="flex items-start gap-2.5">
                {ok ? (
                  <CircleCheck aria-hidden className="mt-1 size-5 shrink-0 text-ok" />
                ) : (
                  <TriangleAlert aria-hidden className="mt-1 size-5 shrink-0 text-warn" />
                )}
                <span>{ok ? copy.checks[check].ok(writer) : copy.checks[check].missing(writer)}</span>
              </li>
            ))}
          </ul>
        </section>

        <Field label={copy.publishOn} hint={copy.publishHint} htmlFor={`${id}-date`}>
          <Input
            id={`${id}-date`}
            type="date"
            min={live ? undefined : today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        {live && (
          <ActionButton
            variant="outline"
            className="self-start"
            action={() => featureText(text.id, !text.featured)}
          >
            <Star aria-hidden />
            {text.featured ? copy.unfeature : copy.feature}
          </ActionButton>
        )}
        <DeleteText id={text.id} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-papyrus px-5 py-4 lg:col-span-2">
        <p className="min-w-0 flex-1 basis-64">{copy.anyoneCanRead}</p>
        <Button
          type="button"
          variant="outline"
          disabled={moving.pending}
          onClick={() => moving.run(() => moveText(text.id, "draft"))}
        >
          {live ? copy.unpublish : copy.sendBack(writer)}
        </Button>
        {live && date === today && text.state === "published" ? (
          <LinkButton href="/gestao/comunicacao" variant="default">
            {copy.done}
          </LinkButton>
        ) : (
          <Button
            type="button"
            disabled={moving.pending || blocked || !date}
            onClick={() => moving.run(() => publishText(text.id, date))}
          >
            {date > today ? copy.publishAt(formatDayMonth(new Date(`${date}T12:00:00Z`))) : copy.publishNow}
          </Button>
        )}
        {moving.error && (
          <div className="basis-full">
            <ErrorText>{moving.error}</ErrorText>
          </div>
        )}
      </div>
    </div>
  );
}
