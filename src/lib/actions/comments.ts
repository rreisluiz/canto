"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { commentBody } from "@/lib/domain/comments";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** Null when it worked, else what to say. */
type CommentAction = Promise<string | null>;

const { errors } = t.comments;

/** "Comentar": a members-only comment on an event I see (RLS). */
export async function addComment(raw: { eventId: string; body: string }): CommentAction {
  const parsed = z.object({ eventId: z.uuid(), body: z.string().max(4000) }).safeParse(raw);
  if (!parsed.success) return errors.generic;
  const body = commentBody(parsed.data.body);
  if (!body) return errors.empty;
  await requirePerson();
  const supabase = await createClient();
  const { error } = await supabase.from("comments").insert({ event_id: parsed.data.eventId, body });
  if (error) return errors.generic;
  refresh();
  return null;
}

/** "Editar": my own comment, within 15 minutes (the guard trigger checks it too). */
export async function editComment(raw: { id: string; body: string }): CommentAction {
  const parsed = z.object({ id: z.uuid(), body: z.string().max(4000) }).safeParse(raw);
  if (!parsed.success) return errors.generic;
  const body = commentBody(parsed.data.body);
  if (!body) return errors.empty;
  await requirePerson();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .update({ body })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return error.code === "42501" ? errors.tooLate : errors.generic;
  if (data.length === 0) return errors.generic;
  refresh();
  return null;
}

/** "Excluir": mine any time, anyone's for the admin; "Comentário removido" stays. */
export async function deleteComment(raw: { id: string }): CommentAction {
  const parsed = z.object({ id: z.uuid() }).safeParse(raw);
  if (!parsed.success) return errors.generic;
  await requirePerson();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || data.length === 0) return errors.generic;
  refresh();
  return null;
}
