"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { freeSlug, slugify, TEXT_KINDS, textChecks } from "@/lib/domain/texts";
import { atLocalDateTime } from "@/lib/domain/time";
import { PUBLIC_TEXTS_TAG } from "@/lib/queries/tags";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// Canto Diário's Server Actions. RLS is the guard (writers change their own
// text until it is published; publishers, any); these checks only give a
// clear answer. null = it worked.
type Answer = Promise<string | null>;
const failed = t.kit.failed;
const denied = t.kit.notAllowed;
const uuid = z.uuid();
const LIST = "/gestao/comunicacao";

/** The visitors' pages show it at once, and the app's own cache is cleared. */
function changed(published: boolean) {
  if (published) updateTag(PUBLIC_TEXTS_TAG);
  refresh();
}

/**
 * "Escrever texto": a draft of mine, opened at once. From a Saturday
 * (`eventId`) it starts with what Mensagem already knows: theme, summary,
 * who preaches and the series.
 */
export async function createText(eventId: string | null): Answer {
  const access = await getAccess();
  if (!access.writesTexts) return denied;
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const base = {
    id,
    slug: `rascunho-${id.slice(0, 8)}`,
    author_id: access.personId as string | null,
    created_by: access.personId,
  };
  let from = {};
  if (eventId && uuid.safeParse(eventId).success) {
    const { data: event } = await supabase
      .from("events")
      .select(
        "id, message_theme, sermon_summary, series:sermon_series(name), assignments(person_id, status, position:positions(is_sermon))",
      )
      .eq("id", eventId)
      .maybeSingle();
    if (event) {
      const series = event.series
        ? await supabase.from("text_series").select("id").ilike("name", event.series.name).maybeSingle()
        : { data: null };
      from = {
        kind: "sermon" as const,
        event_id: event.id,
        title: event.message_theme ?? "",
        summary: (event.sermon_summary ?? "").slice(0, 240),
        series_id: series.data?.id ?? null,
        author_id:
          event.assignments.find((a) => a.position.is_sermon && a.status !== "declined")?.person_id ??
          access.personId,
      };
    }
  }
  const { error } = await supabase.from("texts").insert({ ...base, ...from });
  if (error) return failed;
  refresh();
  redirect(`${LIST}/textos/${id}`);
}

const draft = z.object({
  id: uuid,
  kind: z.enum(TEXT_KINDS as [string, ...string[]]).transform((k) => k as (typeof TEXT_KINDS)[number]),
  title: z.string().max(120),
  summary: z.string().max(240),
  body: z.string().max(40000),
  quote: z.string().max(180),
  authorId: uuid.nullable(),
  seriesId: uuid.nullable(),
  eventId: uuid.nullable(),
  imageAlt: z.string().max(200),
});
export type DraftInput = z.input<typeof draft>;

/** The editor saves by itself, a moment after the last key. */
export async function saveText(raw: DraftInput): Answer {
  const parsed = draft.safeParse(raw);
  if (!parsed.success) return t.texts.tooLong;
  const { id, ...text } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("texts")
    .update({
      kind: text.kind,
      title: text.title,
      summary: text.summary,
      body: text.body,
      quote: text.quote,
      author_id: text.authorId,
      series_id: text.seriesId,
      event_id: text.eventId,
      image_alt: text.imageAlt,
    })
    .eq("id", id)
    .select("status");
  // A published text can't lose its title, summary or body (CHECK).
  if (error) return error.code === "23514" ? t.texts.publishedNeeds : failed;
  if (data.length === 0) return denied;
  changed(data[0].status === "published");
  return null;
}

/** The image's path after the browser uploaded it (bucket `publico`), or null to take it off. */
export async function setTextImage(id: string, path: string | null): Answer {
  if (!uuid.safeParse(id).success) return failed;
  if (path !== null && !new RegExp(`^textos/${id}/[a-z0-9-]+\\.(webp|jpg|png)$`).test(path)) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("texts")
    .update({ image_path: path })
    .eq("id", id)
    .select("status");
  if (error) return error.code === "23514" ? t.texts.imageNeedsAlt : failed;
  if (data.length === 0) return denied;
  changed(data[0].status === "published");
  return null;
}

/** "Enviar para revisão" and "Devolver": only the status moves. */
export async function moveText(id: string, status: "draft" | "review"): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("texts")
    .update({ status, featured: false })
    .eq("id", id)
    .select("id");
  if (error) return failed;
  if (data.length === 0) return denied;
  changed(true);
  redirect(`${LIST}?ok=${status === "review" ? "texto_enviado" : "texto_devolvido"}`);
}

/**
 * "Publicar": today (at once) or on a coming date, at 06:00. The address is
 * made from the title the first time and never changes after, so a shared
 * link keeps working.
 */
export async function publishText(id: string, date: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const access = await getAccess();
  if (!access.publishesTexts) return denied;
  const at = atLocalDateTime(date, "06:00");
  if (!at) return t.texts.pickDate;
  const supabase = await createClient();
  const { data: text } = await supabase
    .from("texts")
    .select("slug, title, summary, body, image_path, image_alt, publish_at")
    .eq("id", id)
    .maybeSingle();
  if (!text) return failed;
  const missing = textChecks({
    ...text,
    imagePath: text.image_path,
    imageAlt: text.image_alt,
    authorAllows: true,
  }).some((check) => check.blocks && !check.ok);
  if (missing) return t.texts.publishedNeeds;
  let slug = text.slug;
  if (slug.startsWith("rascunho-")) {
    const base = slugify(text.title);
    const taken = await supabase.from("texts").select("slug").like("slug", `${base}%`);
    slug = freeSlug(base, (taken.data ?? []).map((row) => row.slug));
  }
  const now = new Date();
  const publishAt = at > now ? at : (text.publish_at && new Date(text.publish_at) <= now ? new Date(text.publish_at) : now);
  const { error } = await supabase
    .from("texts")
    .update({ status: "published", slug, publish_at: publishAt.toISOString() })
    .eq("id", id);
  if (error) return failed;
  changed(true);
  redirect(`${LIST}?ok=${publishAt > now ? "texto_agendado" : "texto_publicado"}`);
}

/** "Pôr em destaque": one text at a time, on top of the Canto Diário. */
export async function featureText(id: string, featured: boolean): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const access = await getAccess();
  if (!access.publishesTexts) return denied;
  const supabase = await createClient();
  const off = await supabase.from("texts").update({ featured: false }).eq("featured", true);
  if (off.error) return failed;
  if (featured) {
    const { error } = await supabase.from("texts").update({ featured: true }).eq("id", id);
    if (error) return failed;
  }
  changed(true);
  return null;
}

export async function deleteText(id: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase.from("texts").delete().eq("id", id).select("id");
  if (error) return failed;
  if (data.length === 0) return denied;
  changed(true);
  redirect(`${LIST}?ok=texto_excluido`);
}

/** "Anotar": from the reviewer to the writer, over a passage or the whole text. */
export async function addTextNote(id: string, quote: string, body: string): Answer {
  if (!uuid.safeParse(id).success || body.trim() === "") return failed;
  const supabase = await createClient();
  const { error } = await supabase
    .from("text_notes")
    .insert({ text_id: id, quote: quote.trim().slice(0, 400), body: body.trim().slice(0, 600) });
  if (error) return failed;
  refresh();
  return null;
}

export async function deleteTextNote(id: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.from("text_notes").delete().eq("id", id);
  if (error) return failed;
  refresh();
  return null;
}

/** A new series, chosen at once in the editor. Answers its id, or null. */
export async function createTextSeries(name: string): Promise<string | null> {
  const clean = name.trim().slice(0, 80);
  if (clean === "") return null;
  const supabase = await createClient();
  const base = slugify(clean);
  const taken = await supabase.from("text_series").select("slug").like("slug", `${base}%`);
  const { data, error } = await supabase
    .from("text_series")
    .insert({ name: clean, slug: freeSlug(base, (taken.data ?? []).map((r) => r.slug)) })
    .select("id")
    .single();
  if (error) return null;
  refresh();
  return data.id;
}

/** Readers: mark a private message as answered, approve or remove a comment. */
export async function setMessageDone(id: string, done: boolean): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase
    .from("reader_messages")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return failed;
  refresh();
  return null;
}

export async function deleteMessage(id: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.from("reader_messages").delete().eq("id", id);
  if (error) return failed;
  refresh();
  return null;
}

export async function approveComment(id: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase
    .from("reader_comments")
    .update({ approved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return failed;
  changed(true);
  return null;
}

export async function deleteComment(id: string): Answer {
  if (!uuid.safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.from("reader_comments").delete().eq("id", id);
  if (error) return failed;
  changed(true);
  return null;
}
