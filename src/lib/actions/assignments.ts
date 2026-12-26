"use server";

import { z } from "zod";
import { getAccess, requirePerson } from "@/lib/auth";
import { canEditMinistry } from "@/lib/domain/access";
import { canAnswer } from "@/lib/domain/assignments";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

export type AnswerState = { status: "idle" } | { status: "error"; message: string };

const answerInput = z.object({
  eventId: z.uuid(),
  /** Only this assignment; without it, all of mine in the event. */
  assignmentId: z.uuid().optional(),
  answer: z.enum(["confirmed", "declined"]),
});

/**
 * Confirmar / Recusar: answers all my assignments in one event, or only one
 * of them when the form sends `assignmentId` (Minhas escalas). Checks again
 * what the page already checked (valid input, a logged-in person, the event
 * still takes answers); RLS and a trigger also allow only my rows' status.
 * On success the page re-renders with the new status (`refresh`).
 */
export async function answerMyAssignments(
  _previous: AnswerState,
  formData: FormData,
): Promise<AnswerState> {
  const failed: AnswerState = { status: "error", message: t.myAssignment.answerError };
  const input = answerInput.safeParse({
    eventId: formData.get("eventId"),
    assignmentId: formData.get("assignmentId") ?? undefined,
    answer: formData.get("answer"),
  });
  if (!input.success) return failed;
  const { eventId, assignmentId, answer } = input.data;

  const person = await requirePerson();
  const supabase = await createClient();
  const now = new Date();

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("status, ends_at")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError || !event) return failed;
  if (!canAnswer({ status: event.status, endsAt: new Date(event.ends_at) }, now)) {
    return { status: "error", message: t.myAssignment.answerClosed };
  }

  let update = supabase
    .from("assignments")
    .update({ status: answer, responded_at: now.toISOString() })
    .eq("event_id", eventId)
    .eq("person_id", person.id);
  if (assignmentId) update = update.eq("id", assignmentId);
  const { data: updated, error } = await update.select("id");
  if (error || updated.length === 0) return failed;

  refreshWithAgenda();
  return { status: "idle" };
}

/** What an "Escalar" change answers; on "ok" the page has already re-rendered. */
export type AssignResult = { status: "ok" } | { status: "error"; message: string };

const addInput = z.object({
  eventId: z.uuid(),
  /** Null = the whole event (Recepção, Epokids). */
  itemId: z.uuid().nullable(),
  positionId: z.uuid(),
  personId: z.uuid(),
});
const removeInput = z.object({ assignmentId: z.uuid() });

const assignError = (message: string): AssignResult => ({ status: "error", message });
const assignFailed = assignError(t.assign.errors.generic);
// unique (event, item, position, person)
const UNIQUE_VIOLATION = "23505";

/**
 * "Escalar": a person in a position, on one program item or the whole
 * event, as pending until they answer. Only that position's ministry
 * leaders and admin (`can_edit_ministry`; RLS too), and never on a
 * cancelled event. Warnings (same day, unavailable) never block: the
 * leader already saw them.
 */
export async function addAssignment(raw: {
  eventId: string;
  itemId: string | null;
  positionId: string;
  personId: string;
}): Promise<AssignResult> {
  const parsed = addInput.safeParse(raw);
  if (!parsed.success) return assignFailed;
  const { eventId, itemId, positionId, personId } = parsed.data;

  const supabase = await createClient();
  const [access, event, position, item] = await Promise.all([
    getAccess(),
    supabase.from("events").select("status").eq("id", eventId).maybeSingle(),
    supabase.from("positions").select("ministry_id").eq("id", positionId).maybeSingle(),
    itemId
      ? supabase
          .from("program_items")
          .select("id")
          .eq("id", itemId)
          .eq("event_id", eventId)
          .maybeSingle()
      : Promise.resolve({ data: { id: null }, error: null }),
  ]);
  if (event.error || position.error || item.error || !position.data || !item.data) {
    return assignFailed;
  }
  if (!canEditMinistry(access, position.data.ministry_id)) {
    return assignError(t.assign.errors.notAllowed);
  }
  // An event I can't see (another ministry's private one) can still get my
  // ministry's assignments; only a cancelled one refuses them.
  if (event.data?.status === "cancelled") return assignError(t.assign.errors.cancelled);

  const { error } = await supabase.from("assignments").insert({
    event_id: eventId,
    program_item_id: itemId,
    position_id: positionId,
    person_id: personId,
  });
  if (error?.code === UNIQUE_VIOLATION) return assignError(t.assign.errors.duplicate);
  if (error) return assignFailed;
  refreshWithAgenda();
  return { status: "ok" };
}

/** "Remover" in "Escalar" (asked first): same rights as adding. */
export async function removeAssignment(raw: { assignmentId: string }): Promise<AssignResult> {
  const parsed = removeInput.safeParse(raw);
  if (!parsed.success) return assignFailed;
  const { assignmentId } = parsed.data;

  const supabase = await createClient();
  const [access, assignment] = await Promise.all([
    getAccess(),
    supabase
      .from("assignments")
      .select("id, position:positions(ministry_id), event:events(status)")
      .eq("id", assignmentId)
      .maybeSingle(),
  ]);
  if (assignment.error || !assignment.data) return assignFailed;
  if (!canEditMinistry(access, assignment.data.position.ministry_id)) {
    return assignError(t.assign.errors.notAllowed);
  }
  if (assignment.data.event?.status === "cancelled") return assignError(t.assign.errors.cancelled);

  const { data: removed, error } = await supabase
    .from("assignments")
    .delete()
    .eq("id", assignmentId)
    .select("id");
  if (error || removed.length === 0) return assignFailed;
  refreshWithAgenda();
  return { status: "ok" };
}
