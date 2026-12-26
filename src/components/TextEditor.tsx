"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bold, ImagePlus, Italic, Quote, Trash2 } from "lucide-react";
import { ErrorText, Field, Notice } from "@/components/kit";
import { StateBar } from "@/components/StateBar";
import { TextBody } from "@/components/TextBody";
import { ActionButton, useAction } from "@/components/useAction";
import { Button } from "@/components/ui/button";
import { fieldClass, Input } from "@/components/ui/input";
import {
  createTextSeries,
  deleteText,
  moveText,
  saveText,
  setTextImage,
  type DraftInput,
} from "@/lib/actions/texts";
import { TEXT_KINDS, type TextKind } from "@/lib/domain/texts";
import { formatDayMonth } from "@/lib/domain/time";
import type { TextDetail, TextOptions } from "@/lib/queries/texts";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.texts;
const MAX_WIDTH = 1600;

/** The picture at most 1600 px wide, as WebP (JPEG on older Safari). */
async function smaller(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await encode("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg");
  if (!blob) throw new Error("encode");
  return blob;
}

/**
 * "Escrever texto": title, body with a small toolbar, and on the right what
 * the text is (type, Saturday, who signs, series, summary). It saves by
 * itself a second after the last key; "Ver como fica" shows it as visitors
 * will read it. Who can publish goes on to the review page.
 */
export function TextEditor({
  text,
  options,
  imageUrl,
  canPublish,
}: {
  text: TextDetail;
  options: TextOptions;
  imageUrl: string | null;
  canPublish: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<DraftInput>({
    id: text.id,
    kind: text.kind,
    title: text.title,
    summary: text.summary,
    body: text.body,
    quote: text.quote,
    authorId: text.authorId,
    seriesId: text.seriesId,
    eventId: text.eventId,
    imageAlt: text.imageAlt,
  });
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [newSeries, setNewSeries] = useState<string | null>(null);
  const save = useAction();
  const move = useAction();
  const image = useAction();
  const { run } = save;

  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      setDirty(false);
      run(() => saveText(draft));
    }, 1200);
    return () => clearTimeout(timer);
  }, [dirty, draft, run]);
  // Leaving with unsaved words (or when the last save failed): the browser asks first.
  const unsaved = dirty || save.error !== null;
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);

  const change = (patch: Partial<DraftInput>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
  };

  /** Puts marks around the selection, or a new highlighted paragraph. */
  function mark(kind: "bold" | "italic" | "quote") {
    const field = area.current;
    if (!field) return;
    const { selectionStart: from, selectionEnd: to, value } = field;
    const chosen = value.slice(from, to).trim() || copy.sample[kind];
    const made =
      kind === "bold" ? `**${chosen}**` : kind === "italic" ? `*${chosen}*` : `\n\n> ${chosen.replace(/\s*\n\s*/g, " ")}\n\n`;
    change({ body: `${value.slice(0, from)}${made}${value.slice(to)}`.replace(/\n{3,}/g, "\n\n") });
    field.focus();
  }

  const upload = (picked: File) =>
    image.run(async () => {
      try {
        const blob = await smaller(picked);
        const path = `textos/${text.id}/${crypto.randomUUID()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
        const { error } = await createClient()
          .storage.from("publico")
          .upload(path, blob, { contentType: blob.type });
        return error ? copy.imageFailed : await setTextImage(text.id, path);
      } catch {
        return copy.imageFailed;
      }
    });

  const saveThen = (next: () => Promise<string | null>) =>
    move.run(async () => (await saveText(draft)) ?? (await next()));
  const live = text.state === "published";
  const tool = "h-11 gap-2 px-3 text-sm";

  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <h1 className="sr-only">{draft.title || copy.noTitle}</h1>
      <StateBar
        className="lg:col-span-2"
        state={text.state}
        detail={live ? t.state.text.publishedEditing : textStateLine(text)}
        mode={preview ? t.state.modes.preview : t.state.modes.editing}
        save={save.error ? "failed" : save.pending || dirty ? "saving" : "saved"}
      />
      <div className="flex flex-wrap items-center gap-3 sm:justify-end lg:col-span-2">
        <Button type="button" variant="outline" onClick={() => setPreview(!preview)}>
          {preview ? copy.backToWriting : copy.seeResult}
        </Button>
        {text.status === "draft" && !canPublish && (
          <Button
            type="button"
            disabled={move.pending}
            onClick={() => saveThen(() => moveText(text.id, "review"))}
          >
            {copy.sendToReview}
          </Button>
        )}
        {canPublish && (
          <Button
            type="button"
            disabled={move.pending || save.pending}
            onClick={() =>
              move.run(
                () => saveText(draft),
                () => router.push(`/gestao/comunicacao/textos/${text.id}?rever=1`),
              )
            }
          >
            {copy.reviewAndPublish}
          </Button>
        )}
      </div>
      {(save.error ?? move.error) && (
        <div className="lg:col-span-2">
          <ErrorText>{save.error ?? move.error}</ErrorText>
        </div>
      )}

      {preview ? (
        <article className="max-w-[660px]">
          <p className="text-sm font-bold text-gold-text">{copy.kinds[draft.kind as TextKind]}</p>
          <h2 className="font-display mt-1 text-[38px] leading-tight">
            {draft.title || copy.noTitle}
          </h2>
          <p className="mt-2 mb-6 text-soft">{draft.summary}</p>
          <TextBody body={draft.body} />
        </article>
      ) : (
        <div className="flex min-w-0 flex-col gap-4">
          <input
            aria-label={copy.title}
            placeholder={copy.title}
            maxLength={120}
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
            className="font-display w-full border-b border-line bg-transparent pb-3 text-[32px] leading-tight placeholder:text-soft focus-visible:border-primary focus-visible:outline-none lg:text-[40px]"
          />
          <div role="toolbar" aria-label={copy.format} className="flex flex-wrap gap-1">
            <Button type="button" variant="ghost" className={tool} onClick={() => mark("bold")}>
              <Bold aria-hidden />
              {copy.bold}
            </Button>
            <Button type="button" variant="ghost" className={tool} onClick={() => mark("italic")}>
              <Italic aria-hidden />
              {copy.italic}
            </Button>
            <Button type="button" variant="ghost" className={tool} onClick={() => mark("quote")}>
              <Quote aria-hidden />
              {copy.highlight}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={tool}
              disabled={image.pending}
              onClick={() => file.current?.click()}
            >
              <ImagePlus aria-hidden />
              {image.pending ? t.kit.saving : copy.image}
            </Button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (picked) upload(picked);
              }}
            />
          </div>
          {image.error && <ErrorText>{image.error}</ErrorText>}
          {imageUrl && (
            <div className="flex flex-col gap-3 rounded-lg bg-sunken p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- a public file already small */}
              <img src={imageUrl} alt={draft.imageAlt} className="max-h-72 w-full rounded-md object-cover" />
              <Field label={copy.imageAlt} hint={copy.imageAltHint} htmlFor={`${id}-alt`}>
                <Input
                  id={`${id}-alt`}
                  maxLength={200}
                  value={draft.imageAlt}
                  onChange={(e) => change({ imageAlt: e.target.value })}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                className={cn(tool, "self-start")}
                onClick={() => image.run(() => setTextImage(text.id, null))}
              >
                <Trash2 aria-hidden />
                {copy.removeImage}
              </Button>
            </div>
          )}
          <textarea
            ref={area}
            aria-label={copy.body}
            placeholder={copy.bodyPlaceholder}
            maxLength={40000}
            value={draft.body}
            onChange={(e) => change({ body: e.target.value })}
            className={cn(fieldClass, "field-sizing-content min-h-[420px] px-5 py-4 text-[21px] leading-[1.65]")}
          />
        </div>
      )}

      <div className="flex flex-col gap-5">
        <Field label={copy.kind} htmlFor={`${id}-kind`}>
          <select
            id={`${id}-kind`}
            value={draft.kind}
            onChange={(e) => change({ kind: e.target.value })}
            className={fieldClass}
          >
            {TEXT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {copy.kinds[kind]}
              </option>
            ))}
          </select>
        </Field>
        {draft.kind === "sermon" && (
          <Field label={copy.saturday} htmlFor={`${id}-event`}>
            <select
              id={`${id}-event`}
              value={draft.eventId ?? ""}
              onChange={(e) => change({ eventId: e.target.value || null })}
              className={fieldClass}
            >
              <option value="">{copy.noSaturday}</option>
              {options.saturdays.map((s) => (
                <option key={s.id} value={s.id}>
                  {[formatDayMonth(s.startsAt), s.theme].filter(Boolean).join(", ")}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={copy.author} hint={copy.authorHint} htmlFor={`${id}-author`}>
          <select
            id={`${id}-author`}
            value={draft.authorId ?? ""}
            onChange={(e) => change({ authorId: e.target.value || null })}
            className={fieldClass}
          >
            <option value="">{copy.unsigned}</option>
            {options.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={copy.series} htmlFor={`${id}-series`}>
          {newSeries === null ? (
            <select
              id={`${id}-series`}
              value={draft.seriesId ?? ""}
              onChange={(e) =>
                e.target.value === "new"
                  ? setNewSeries("")
                  : change({ seriesId: e.target.value || null })
              }
              className={fieldClass}
            >
              <option value="">{copy.noSeries}</option>
              {options.series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value="new">{copy.newSeries}</option>
            </select>
          ) : (
            <div className="flex gap-2">
              <Input
                id={`${id}-series`}
                autoFocus
                maxLength={80}
                placeholder={copy.seriesName}
                value={newSeries}
                onChange={(e) => setNewSeries(e.target.value)}
              />
              <Button
                type="button"
                onClick={async () => {
                  const made = await createTextSeries(newSeries);
                  if (made) change({ seriesId: made });
                  setNewSeries(null);
                }}
              >
                {t.kit.save}
              </Button>
            </div>
          )}
        </Field>
        <Field label={copy.summary} hint={copy.summaryHint} htmlFor={`${id}-summary`}>
          <textarea
            id={`${id}-summary`}
            rows={3}
            maxLength={240}
            value={draft.summary}
            onChange={(e) => change({ summary: e.target.value })}
            className={fieldClass}
          />
        </Field>
        <Field label={copy.quote} hint={copy.quoteHint} htmlFor={`${id}-quote`} optional>
          <textarea
            id={`${id}-quote`}
            rows={2}
            maxLength={180}
            value={draft.quote}
            onChange={(e) => change({ quote: e.target.value })}
            className={fieldClass}
          />
        </Field>
        {draft.eventId && draft.kind === "sermon" && <Notice>{copy.fromSermon}</Notice>}
        {text.notes.length > 0 && (
          <section aria-labelledby={`${id}-notes`} className="flex flex-col gap-3">
            <h2 id={`${id}-notes`} className="font-extrabold">
              {copy.notesForYou}
            </h2>
            {text.notes.map((note) => (
              <TextNoteCard key={note.id} note={note} />
            ))}
          </section>
        )}
        {(text.status !== "published" || canPublish) && (
          <DeleteText id={text.id} />
        )}
      </div>
    </div>
  );
}

/** Who can read it now, or when they will. */
export function textStateLine(text: Pick<TextDetail, "state" | "publishAt">): string {
  if (text.state !== "scheduled") return t.state.text[text.state];
  return t.state.text.scheduled(text.publishAt ? formatDayMonth(text.publishAt) : "");
}

/** One "Anotação": the passage it is about, and what was said. */
export function TextNoteCard({ note }: { note: TextDetail["notes"][number] }) {
  return (
    <div className="rounded-lg bg-note px-4 py-3">
      {note.quote && <p className="font-display mb-1.5 text-[17px] text-primary">{note.quote}</p>}
      <p>{note.body}</p>
      <p className="mt-1 text-xs text-soft">
        {[note.author, formatDayMonth(note.createdAt)].filter(Boolean).join(", ")}
      </p>
    </div>
  );
}

export function DeleteText({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button
        type="button"
        variant="ghost"
        className="self-start text-danger"
        onClick={() => setAsking(true)}
      >
        <Trash2 aria-hidden />
        {copy.delete}
      </Button>
    );
  return (
    <Notice tone="danger">
      <p className="font-bold">{copy.deleteAsk}</p>
      <p className="mb-3 text-sm">{copy.deleteHint}</p>
      <span className="flex flex-wrap gap-2">
        <ActionButton variant="destructive" action={() => deleteText(id)}>
          {copy.delete}
        </ActionButton>
        <Button type="button" variant="outline" onClick={() => setAsking(false)}>
          {t.kit.cancel}
        </Button>
      </span>
    </Notice>
  );
}
