"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { buildNewEvents } from "@/lib/domain/events";
import { isLocalDate } from "@/lib/domain/time";
import type { SaveEventResult } from "@/lib/actions/events";
import { loadFixedSchedule } from "@/lib/queries/celebrations";
import { findConflicts, toNewEventJson } from "@/lib/queries/event-writes";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

export type ExtraCelebrationInput = {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  /** "Guardar mesmo assim": create it even with a location conflict. */
  confirmConflicts: boolean;
};

const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const extraInput = z.object({
  title: z.string().trim().min(1).max(120),
  date: z.string().refine(isLocalDate),
  startTime: localTime,
  endTime: localTime,
  confirmConflicts: z.boolean(),
});

const error = (message: string): SaveEventResult => ({ status: "error", message });

/**
 * "+ Celebração extra" (admin): a celebration on another day, with the
 * fixed schedule's category, place and visibility, and its template as a
 * rascunho program; the admin is its organizer. It is an ordinary event
 * (not fixed): organizer and admin edit it, and it can be deleted. Warns
 * about the place first, unless `confirmConflicts`. On success opens its
 * Programação.
 */
export async function createExtraCelebration(raw: ExtraCelebrationInput): Promise<SaveEventResult> {
  const parsed = extraInput.safeParse(raw);
  if (!parsed.success) return error(t.eventForm.errors.generic);
  const input = parsed.data;

  const access = await getAccess();
  if (!access.isAdmin) return error(t.celebrations.extraErrors.notAllowed);

  const supabase = await createClient();
  const schedule = await loadFixedSchedule(supabase);
  if (!schedule) return error(t.celebrations.extraNoSchedule);

  const rows = buildNewEvents(
    {
      title: input.title,
      categoryId: schedule.categoryId,
      locationId: schedule.locationId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      visibility: schedule.visibility,
      visibilityMinistryId: null,
    },
    { rule: "none", until: null },
    schedule.templateItems,
  );
  if (!rows) return error(t.eventForm.errors.invalidTimes);

  if (!input.confirmConflicts) {
    const days = await findConflicts(supabase, rows);
    if (days.length > 0) return { status: "conflicts", days };
  }

  const { data, error: saveError } = await supabase.rpc("create_events", {
    new_events: rows.map(toNewEventJson) as Json,
  });
  if (saveError || !data?.[0]) return error(t.eventForm.errors.generic);
  // Its program is the Saturday's model, so the team arrives as much earlier.
  const { error: arrivalError } = await supabase
    .from("events")
    .update({ arrival_minutes: schedule.arrivalMinutes })
    .eq("id", data[0]);
  if (arrivalError) console.error(`Extra celebration: ${arrivalError.message}`);
  refreshWithAgenda();
  redirect(`/gestao/programacao/${data[0]}`);
}
