"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { canAnswer } from "@/lib/domain/assignments";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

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

  refresh();
  return { status: "idle" };
}
