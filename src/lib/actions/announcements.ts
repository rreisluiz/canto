"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccess, requirePerson } from "@/lib/auth";
import {
  announcementProblem,
  defaultExpiry,
  type AnnouncementTarget,
} from "@/lib/domain/announcements";
import { withStatus } from "@/lib/domain/navigation";
import { notifyAnnouncement } from "@/lib/email/notify";
import { atLocalDateTime } from "@/lib/domain/time";
import type { Audience } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

/**
 * Opening Avisos: everything published until now counts as seen, so the
 * dot on Início and on the navbar's Avisos goes away. Only my own row
 * (RLS and `people_guard`).
 */
export async function markAnnouncementsSeen(): Promise<void> {
  const person = await requirePerson();
  const supabase = await createClient();
  const { error } = await supabase
    .from("people")
    .update({ announcements_seen_at: new Date().toISOString() })
    .eq("id", person.id);
  if (error) return;
  refreshWithAgenda();
}

export type SaveAnnouncementInput = {
  /** Null: a new aviso. */
  id: string | null;
  title: string;
  body: string;
  audience: Audience;
  targets: AnnouncementTarget[];
  eventId: string | null;
  /** Now; as it was (editing a published aviso); or at a São Paulo date and time. */
  publish: { mode: "now" } | { mode: "keep" } | { mode: "at"; date: string; time: string };
  /** Null: the linked event's end, or none. */
  expires: { date: string; time: string } | null;
  pinned: boolean;
  /** "Também enviar por e-mail" (Membros and Direcionado only). */
  sendEmail: boolean;
};

/** What a save answers when it doesn't go back to the list. */
export type SaveAnnouncementResult = { status: "error"; message: string };

const target = z.object({ kind: z.enum(["ministry", "event", "person"]), id: z.uuid() });
const localDateTime = z.object({ date: z.string().max(10), time: z.string().max(5) });
const saveInput = z.object({
  id: z.uuid().nullable(),
  title: z.string().max(200),
  body: z.string().max(4000),
  audience: z.enum(["public", "members", "targeted"]),
  targets: z.array(target).max(200),
  eventId: z.uuid().nullable(),
  publish: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("now") }),
    z.object({ mode: z.literal("keep") }),
    localDateTime.extend({ mode: z.literal("at") }),
  ]),
  expires: localDateTime.nullable(),
  pinned: z.boolean(),
  sendEmail: z.boolean(),
});

const { form } = t.avisosEditor;
const fail = (message: string): SaveAnnouncementResult => ({ status: "error", message });
const AVISOS = "/gestao/comunicacao?ver=avisos";

/**
 * "Publicar" / "Agendar" / "Guardar" (Mídia › Avisos): a manual aviso with
 * its audience and, for Direcionado, its targets (replaced as a whole). The
 * expiry defaults to the linked event's end. Mídia e Comunicação leaders
 * and admin only (RLS too); automatic avisos are never edited here. Goes
 * back to the list with "Aviso publicado / agendado / guardado".
 */
export async function saveAnnouncement(raw: SaveAnnouncementInput): Promise<SaveAnnouncementResult> {
  const parsed = saveInput.safeParse(raw);
  if (!parsed.success) return fail(form.errors.generic);
  const input = parsed.data;

  const access = await getAccess();
  if (!access.editsCommunication) return fail(form.errors.notAllowed);
  const supabase = await createClient();

  const [existing, event] = await Promise.all([
    input.id
      ? supabase.from("announcements").select("source, publish_at").eq("id", input.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    input.eventId
      ? supabase.from("events").select("ends_at").eq("id", input.eventId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (existing.error || event.error) return fail(form.errors.generic);
  if (input.id && !existing.data) return fail(form.errors.generic);
  if (existing.data?.source === "system") return fail(form.errors.automatic);
  if (input.eventId && !event.data) return fail(form.errors.generic);

  const now = new Date();
  const publishAt =
    input.publish.mode === "now"
      ? now
      : input.publish.mode === "keep"
        ? existing.data
          ? new Date(existing.data.publish_at)
          : now
        : atLocalDateTime(input.publish.date, input.publish.time);
  const expiresAt = input.expires
    ? (atLocalDateTime(input.expires.date, input.expires.time) ?? new Date(0))
    : defaultExpiry(event.data ? { endsAt: new Date(event.data.ends_at) } : null);
  const targets =
    input.audience === "targeted"
      ? [...new Map(input.targets.map((x) => [`${x.kind}:${x.id}`, x])).values()]
      : [];
  const problem = announcementProblem({
    title: input.title,
    body: input.body,
    audience: input.audience,
    targets,
    publishAt,
    expiresAt,
  });
  if (problem || !publishAt) return fail(form.problems[problem ?? "publishAt"]);

  const fields = {
    title: input.title.trim(),
    body: input.body.trim(),
    audience: input.audience,
    event_id: input.eventId,
    publish_at: publishAt.toISOString(),
    expires_at: expiresAt?.toISOString() ?? null,
    pinned: input.pinned,
    // Público has no address list (a CHECK in the table too).
    send_email: input.sendEmail && input.audience !== "public",
  };
  const id = input.id ?? crypto.randomUUID();
  if (input.id) {
    const { data, error } = await supabase
      .from("announcements")
      .update(fields)
      .eq("id", id)
      .select("id");
    if (error || data.length === 0) return fail(form.errors.generic);
    const cleared = await supabase.from("announcement_targets").delete().eq("announcement_id", id);
    if (cleared.error) return fail(form.errors.generic);
  } else {
    const { error } = await supabase.from("announcements").insert({ id, ...fields });
    if (error) return fail(form.errors.generic);
  }
  if (targets.length > 0) {
    const { error } = await supabase.from("announcement_targets").insert(
      targets.map((x) => ({
        announcement_id: id,
        ministry_id: x.kind === "ministry" ? x.id : null,
        event_id: x.kind === "event" ? x.id : null,
        person_id: x.kind === "person" ? x.id : null,
      })),
    );
    if (error) return fail(form.errors.generic);
  }

  // Published now and marked to send: each person once, after the response
  // (emailed_at keeps an edit from sending it again). A scheduled one goes
  // with the daily job.
  if (fields.send_email && publishAt <= now) await notifyAnnouncement(id);

  refreshWithAgenda();
  redirect(
    withStatus(
      AVISOS,
      input.id ? "aviso_salvo" : publishAt > now ? "aviso_agendado" : "aviso_publicado",
    ),
  );
}

const idInput = z.uuid();

/** A change on the list (Ocultar, Fixar, Excluir): null when it worked, else what to say. */
type ListAction = Promise<string | null>;

async function updateAnnouncement(
  id: string,
  fields: { hidden_at?: string | null; pinned?: boolean },
): ListAction {
  if (!idInput.safeParse(id).success) return t.avisosEditor.actionError;
  const access = await getAccess();
  if (!access.editsCommunication) return form.errors.notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .update(fields)
    .eq("id", id)
    .select("id");
  if (error || data.length === 0) return t.avisosEditor.actionError;
  refreshWithAgenda();
  return null;
}

/** "Ocultar" / "Mostrar de novo": also an automatic aviso (a cancel that was undone). */
export async function setAnnouncementHidden(id: string, hidden: boolean): ListAction {
  return updateAnnouncement(id, { hidden_at: hidden ? new Date().toISOString() : null });
}

/** "Fixar" / "Desafixar": pinned avisos come first. */
export async function setAnnouncementPinned(id: string, pinned: boolean): ListAction {
  return updateAnnouncement(id, { pinned });
}

/** "Excluir": manual avisos only (an automatic one is hidden instead); its targets go with it. */
export async function deleteAnnouncement(id: string): ListAction {
  if (!idInput.safeParse(id).success) return t.avisosEditor.actionError;
  const access = await getAccess();
  if (!access.editsCommunication) return form.errors.notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", id)
    .eq("source", "manual")
    .select("id");
  if (error || data.length === 0) return t.avisosEditor.actionError;
  refreshWithAgenda();
  redirect(withStatus(AVISOS, "aviso_excluido"));
}
