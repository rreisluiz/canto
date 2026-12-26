"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { buildNewEvents } from "@/lib/domain/events";
import { atLocalDateTime, isLocalDate } from "@/lib/domain/time";
import { loadTemplateItems } from "@/lib/queries/event-form";
import { findConflicts, toNewEventJson, type ConflictDay } from "@/lib/queries/event-writes";
import { PUBLIC_AGENDA_TAG } from "@/lib/queries/tags";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// The Agenda's panels: use of a space, restricted periods, notes, proposals
// and "Publicar agenda". RLS is the guard; the answers here only say it well.
type Answer = Promise<string | null>;
const failed = t.kit.failed;
const denied = t.kit.notAllowed;

/** What a panel answers: saved, a problem, or what already takes the place. */
export type PanelResult =
  | { status: "ok" }
  | { status: "error"; message: string }
  | { status: "conflicts"; days: ConflictDay[] };
const no = (message: string): PanelResult => ({ status: "error", message });

const day = z.string().refine(isLocalDate);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const booking = z.object({
  id: z.uuid().nullable(),
  kind: z.enum(["use", "restriction"]),
  reason: z.string().trim().min(1).max(120),
  firstDay: day,
  lastDay: day,
  startTime: time,
  endTime: time,
  placeIds: z.array(z.uuid()).min(1).max(50),
  decisionId: z.uuid().nullable(),
  confirmed: z.boolean(),
});
export type BookingInput = z.input<typeof booking>;

/**
 * "Marcar" and "Restringir": a place for some hours, or places for whole
 * days. Shows first what is already there; nothing is ever blocked. Leaders,
 * and who was given the area Agenda (only uses).
 */
export async function saveBooking(raw: BookingInput): Promise<PanelResult> {
  const parsed = booking.safeParse(raw);
  if (!parsed.success) return no(t.agendaApp.fillAll);
  const input = parsed.data;
  const access = await getAccess();
  if (!access.editsAgenda || (input.kind === "restriction" && !access.canManage)) return no(denied);
  const whole = input.kind === "restriction";
  const startsAt = atLocalDateTime(input.firstDay, whole ? "00:00" : input.startTime);
  const endsAt = atLocalDateTime(input.lastDay, whole ? "23:59" : input.endTime);
  if (!startsAt || !endsAt || endsAt <= startsAt) return no(t.agendaApp.badTimes);
  if (endsAt.getTime() - startsAt.getTime() > 31 * 86_400_000) return no(t.agendaApp.tooLong);
  const supabase = await createClient();
  if (!input.confirmed) {
    const days = await findConflicts(
      supabase,
      input.placeIds.map((locationId) => ({ locationId, startsAt, endsAt })),
      input.id,
    );
    if (days.length > 0) return { status: "conflicts", days };
  }
  if (input.id) {
    const { data, error } = await supabase
      .from("space_bookings")
      .update({
        reason: input.reason,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
      })
      .eq("id", input.id)
      .select("id");
    if (error) return no(failed);
    if (data.length === 0) return no(denied);
    const rows = input.placeIds.map((location_id) => ({ booking_id: raw.id as string, location_id }));
    const added = await supabase
      .from("space_booking_locations")
      .upsert(rows, { ignoreDuplicates: true });
    const removed = await supabase
      .from("space_booking_locations")
      .delete()
      .eq("booking_id", input.id)
      .not("location_id", "in", `(${input.placeIds.join(",")})`);
    if (added.error || removed.error) return no(failed);
  } else {
    const { error } = await supabase.rpc("book_space", {
      booking_kind: input.kind,
      why: input.reason,
      from_at: startsAt.toISOString(),
      to_at: endsAt.toISOString(),
      places: input.placeIds,
      ...(input.decisionId && { decision: input.decisionId }),
    });
    if (error) return no(failed);
  }
  updateTag(PUBLIC_AGENDA_TAG);
  refresh();
  return { status: "ok" };
}

/** "Liberar o espaço": who had booked it gets an aviso (a trigger writes it). */
export async function freeSpace(id: string): Answer {
  if (!z.uuid().safeParse(id).success) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase.from("space_bookings").delete().eq("id", id).select("id");
  if (error) return failed;
  if (data.length === 0) return denied;
  updateTag(PUBLIC_AGENDA_TAG);
  refresh();
  return null;
}

const note = z.object({
  id: z.uuid().nullable(),
  body: z.string().trim().min(1).max(500),
  firstDay: day,
  lastDay: day,
});

/** "Guardar apontamento": a reminder on the calendar, only for who plans. */
export async function saveNote(raw: z.input<typeof note>): Answer {
  const parsed = note.safeParse(raw);
  if (!parsed.success) return t.agendaApp.fillAll;
  const { id, body, firstDay, lastDay } = parsed.data;
  if (lastDay < firstDay) return t.agendaApp.badTimes;
  const supabase = await createClient();
  const row = { body, starts_on: firstDay, ends_on: lastDay };
  if (id) {
    const { data, error } = await supabase
      .from("calendar_notes")
      .update(row)
      .eq("id", id)
      .select("id");
    if (error) return failed;
    if (data.length === 0) return denied;
  } else {
    const { error } = await supabase.from("calendar_notes").insert(row);
    if (error) return error.code === "23514" ? t.agendaApp.tooLong : denied;
  }
  refresh();
  return null;
}

export async function deleteNote(id: string): Answer {
  if (!z.uuid().safeParse(id).success) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase.from("calendar_notes").delete().eq("id", id).select("id");
  if (error) return failed;
  if (data.length === 0) return denied;
  refresh();
  return null;
}

const proposal = z.object({
  title: z.string().trim().min(1).max(120),
  firstDay: day,
  lastDay: day,
  startTime: time,
  endTime: time,
  locationId: z.uuid().nullable(),
  organizerId: z.uuid().nullable(),
  categoryId: z.uuid(),
});

/**
 * "Guardar e continuar" in the planning meeting: an event only the leaders
 * see until the agenda is published. Conflicts don't stop it here; they show
 * in "Publicar agenda".
 */
export async function createProposal(raw: z.input<typeof proposal>): Promise<PanelResult> {
  const parsed = proposal.safeParse(raw);
  if (!parsed.success) return no(t.agendaApp.fillAll);
  const input = parsed.data;
  const access = await getAccess();
  if (!access.editsAgenda) return no(denied);
  const supabase = await createClient();
  const category = await supabase
    .from("event_categories")
    .select("is_worship, default_visibility")
    .eq("id", input.categoryId)
    .maybeSingle();
  if (!category.data) return no(failed);
  if (category.data.is_worship) return no(t.eventForm.errors.celebrationNotHere);
  const visibility = category.data.default_visibility;
  const rows = buildNewEvents(
    {
      title: input.title,
      categoryId: input.categoryId,
      locationId: input.locationId,
      date: input.firstDay,
      endDate: input.lastDay,
      startTime: input.startTime,
      endTime: input.endTime,
      visibility: visibility === "ministry" ? "team" : visibility,
      visibilityMinistryId: null,
    },
    { rule: "none", until: null },
    await loadTemplateItems(input.categoryId),
  );
  if (!rows) return no(t.agendaApp.badTimes);
  const { error } = await supabase.rpc("create_events", {
    new_events: rows.map((row) => ({
      ...toNewEventJson(row),
      proposed: true,
      organizer_id: input.organizerId,
    })) as Json,
  });
  if (error) return no(failed);
  refresh();
  return { status: "ok" };
}

/** "Publicar N eventos": all or none; sends no aviso and no email. */
export async function publishProposals(ids: string[]): Answer {
  const parsed = z.array(z.uuid()).min(1).max(200).safeParse(ids);
  if (!parsed.success) return t.agendaApp.chooseOne;
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_proposals", { ids: parsed.data });
  if (error) return error.code === "42501" ? denied : failed;
  updateTag(PUBLIC_AGENDA_TAG);
  refresh();
  return null;
}
