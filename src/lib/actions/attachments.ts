"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { normalizeUrl, safeFileName, validateUpload } from "@/lib/domain/attachments";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** Where an attachment goes: an event, a program item, a library song or one day's use of a song. */
export type AttachmentParent = { kind: "event" | "item" | "song" | "use"; id: string };

export type AttachmentResult =
  | { status: "ok" }
  | { status: "error"; message: string };

const { attachments: copy } = t;
const fail = (message: string): { status: "error"; message: string } => ({ status: "error", message });

const parentInput = z.object({ kind: z.enum(["event", "item", "song", "use"]), id: z.uuid() });
const visibilityInput = z.enum(["public", "members", "team"]);

/** The row's parent column for a parent; a library song's files are always Membros. */
function parentColumns(parent: AttachmentParent) {
  return {
    event_id: parent.kind === "event" ? parent.id : null,
    program_item_id: parent.kind === "item" ? parent.id : null,
    song_id: parent.kind === "song" ? parent.id : null,
    program_item_song_id: parent.kind === "use" ? parent.id : null,
  };
}

/**
 * The first half of "Adicionar arquivo": the attachment's row, with the
 * place its file will have ("<id>/<name>"), checked like the bucket checks
 * it (10 MB, the types). The browser then uploads the file there with the
 * person's own session (the storage policy needs this row, made by them on
 * a parent they may attach to; RLS decides who: Louvor leaders for songs,
 * the event's editors for events and items). Returns where to upload.
 */
export async function createFileAttachment(raw: {
  parent: AttachmentParent;
  label: string;
  visibility: "public" | "members" | "team";
  file: { name: string; size: number; type: string };
}): Promise<{ status: "ok"; id: string; path: string; contentType: string } | { status: "error"; message: string }> {
  const parsed = z
    .object({
      parent: parentInput,
      label: z.string().max(200),
      visibility: visibilityInput,
      file: z.object({ name: z.string().min(1).max(300), size: z.number().int(), type: z.string().max(120) }),
    })
    .safeParse(raw);
  if (!parsed.success) return fail(copy.errors.generic);
  const { parent, visibility, file } = parsed.data;
  const label = parsed.data.label.trim();
  if (label === "") return fail(copy.problems.label);
  const check = validateUpload(file);
  if (!check.ok) return fail(check.reason);

  await requirePerson();
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const path = `${id}/${safeFileName(file.name)}`;
  const { error } = await supabase.from("attachments").insert({
    id,
    ...parentColumns(parent),
    kind: "file",
    label: label.slice(0, 120),
    storage_path: path,
    size_bytes: file.size,
    mime_type: check.mimeType,
    visibility: parent.kind === "song" ? "members" : visibility,
  });
  if (error) return fail(error.code === "42501" ? copy.errors.notAllowed : copy.errors.generic);
  return { status: "ok", id, path, contentType: check.mimeType };
}

/** After the browser's upload: show the new file (or, `failed`, take its row back). */
export async function finishFileAttachment(raw: { id: string; failed: boolean }): Promise<AttachmentResult> {
  const parsed = z.object({ id: z.uuid(), failed: z.boolean() }).safeParse(raw);
  if (!parsed.success) return fail(copy.errors.generic);
  await requirePerson();
  if (parsed.data.failed) {
    const supabase = await createClient();
    await supabase.from("attachments").delete().eq("id", parsed.data.id);
  }
  refresh();
  return { status: "ok" };
}

/** "Adicionar link": a label and an address ("https://" added; only http and https). */
export async function createLinkAttachment(raw: {
  parent: AttachmentParent;
  label: string;
  url: string;
  visibility: "public" | "members" | "team";
}): Promise<AttachmentResult> {
  const parsed = z
    .object({ parent: parentInput, label: z.string().max(200), url: z.string().max(2000), visibility: visibilityInput })
    .safeParse(raw);
  if (!parsed.success) return fail(copy.errors.generic);
  const { parent, visibility } = parsed.data;
  const label = parsed.data.label.trim();
  const url = normalizeUrl(parsed.data.url);
  if (label === "") return fail(copy.problems.label);
  if (!url) return fail(copy.problems.url);

  await requirePerson();
  const supabase = await createClient();
  const { error } = await supabase.from("attachments").insert({
    ...parentColumns(parent),
    kind: "link",
    label: label.slice(0, 120),
    url,
    visibility: parent.kind === "song" ? "members" : visibility,
  });
  if (error) return fail(error.code === "42501" ? copy.errors.notAllowed : copy.errors.generic);
  refresh();
  return { status: "ok" };
}

/**
 * "Remover": the file first (the storage policy reads its row), then the
 * row. The uploader or the parent's editors (RLS).
 */
export async function removeAttachment(raw: { id: string }): Promise<AttachmentResult> {
  const parsed = z.object({ id: z.uuid() }).safeParse(raw);
  if (!parsed.success) return fail(copy.errors.generic);
  await requirePerson();
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("attachments")
    .select("storage_path")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (error || !row) return fail(copy.errors.generic);
  if (row.storage_path) {
    const removed = await supabase.storage.from("anexos").remove([row.storage_path]);
    if (removed.error) return fail(copy.errors.notAllowed);
  }
  const { data, error: deleteError } = await supabase
    .from("attachments")
    .delete()
    .eq("id", parsed.data.id)
    .select("id");
  if (deleteError || data.length === 0) return fail(copy.errors.notAllowed);
  refresh();
  return { status: "ok" };
}
