"use server";

import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

/** What saving "Mensagem e louvor" answers; on "ok" the page has re-rendered. */
export type LinesResult = { status: "ok" } | { status: "error"; message: string };

const linesInput = z.object({
  eventId: z.uuid(),
  /** Left out = not mine to change. */
  theme: z.string().trim().max(120).optional(),
  groupId: z.uuid().nullable().optional(),
  formatId: z.uuid().nullable().optional(),
  passage: z.string().trim().max(80).optional(),
  summary: z.string().trim().max(400).optional(),
  seriesId: z.uuid().nullable().optional(),
});
const groupInput = z.object({ name: z.string().trim().min(1).max(80) });

const error = (message: string) => ({ status: "error", message }) as const;
const failed = error(t.highlightsForm.errors.generic);
// unique (lower(name)) on worship_groups
const UNIQUE_VIOLATION = "23505";

/**
 * "Guardar" of "Mensagem e louvor": the theme (organizer, admin, the sermon
 * ministry's leaders) and the worship group and format (organizer, admin,
 * Louvor leaders). Only the fields sent change; RLS and a trigger keep each
 * leader to their own columns too. The preacher is never saved here: it is
 * read from the escala.
 */
export async function saveEventLines(raw: {
  eventId: string;
  theme?: string;
  groupId?: string | null;
  formatId?: string | null;
  passage?: string;
  summary?: string;
  seriesId?: string | null;
}): Promise<LinesResult> {
  const parsed = linesInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, theme, groupId, formatId, passage, summary, seriesId } = parsed.data;

  const supabase = await createClient();
  const [access, { data: event, error: loadError }] = await Promise.all([
    getAccess(),
    supabase
      .from("events")
      .select("organizer_id, coordinator_id, proposed_at, fixed_schedule_id, status")
      .eq("id", eventId)
      .maybeSingle(),
  ]);
  if (loadError || !event) return failed;
  if (event.status === "cancelled") return error(t.programEditor.errors.cancelled);

  const organizer = canEditEvent(access, event.organizer_id, event.fixed_schedule_id !== null, {
    coordinatorId: event.coordinator_id,
    proposed: event.proposed_at !== null,
  });
  const changes: {
    message_theme?: string | null;
    worship_group_id?: string | null;
    worship_format_id?: string | null;
    passage?: string | null;
    sermon_summary?: string | null;
    sermon_series_id?: string | null;
  } = {};
  if ([theme, passage, summary, seriesId].some((value) => value !== undefined)) {
    if (!organizer && !access.editsSermon) return error(t.highlightsForm.errors.notAllowed);
    if (theme !== undefined) changes.message_theme = theme || null;
    if (passage !== undefined) changes.passage = passage || null;
    if (summary !== undefined) changes.sermon_summary = summary || null;
    if (seriesId !== undefined) changes.sermon_series_id = seriesId;
  }
  if (groupId !== undefined || formatId !== undefined) {
    if (!organizer && !access.editsWorship) return error(t.highlightsForm.errors.notAllowed);
    if (groupId !== undefined) changes.worship_group_id = groupId;
    if (formatId !== undefined) changes.worship_format_id = formatId;
  }
  if (Object.keys(changes).length === 0) return { status: "ok" };

  const { data: updated, error: saveError } = await supabase
    .from("events")
    .update(changes)
    .eq("id", eventId)
    .select("id");
  if (saveError || updated.length === 0) return failed;
  refreshWithAgenda();
  return { status: "ok" };
}

/**
 * "Adicionar '…'" in Grupo de louvor: a new group (e.g. an invited one like
 * Vocal Livre), by Louvor leaders and admin (RLS too). Its id comes back so
 * the form can choose it.
 */
export async function addWorshipGroup(raw: {
  name: string;
}): Promise<{ status: "ok"; id: string } | { status: "error"; message: string }> {
  const parsed = groupInput.safeParse(raw);
  if (!parsed.success) return failed;
  const access = await getAccess();
  if (!access.editsWorship) return error(t.highlightsForm.errors.notAllowed);

  const supabase = await createClient();
  // The id is made here, so the insert needs no RETURNING.
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase
    .from("worship_groups")
    .insert({ id, name: parsed.data.name, sort_order: 100 });
  if (insertError?.code === UNIQUE_VIOLATION) return error(t.highlightsForm.errors.duplicateGroup);
  if (insertError) return failed;
  refreshWithAgenda();
  return { status: "ok", id };
}

/** "Nova série": a name (and a sentence) the messages of several Saturdays share. */
export async function addSermonSeries(raw: {
  name: string;
  description?: string;
}): Promise<{ status: "ok"; id: string } | { status: "error"; message: string }> {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(400).default(""),
    })
    .safeParse(raw);
  if (!parsed.success) return failed;
  const access = await getAccess();
  if (!access.editsSermon) return error(t.highlightsForm.errors.notAllowed);
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase.from("sermon_series").insert({ id, ...parsed.data });
  if (insertError) return failed;
  refreshWithAgenda();
  return { status: "ok", id };
}
