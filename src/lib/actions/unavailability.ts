"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requirePerson } from "@/lib/auth";
import { localDayKey } from "@/lib/domain/time";
import {
  parseUnavailability,
  type UnavailabilityInput,
  type UnavailabilityProblem,
} from "@/lib/domain/unavailability";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What "Marcar indisponibilidade" and its Remover answer. */
export type UnavailabilityResult =
  | { status: "ok" }
  | { status: "invalid"; problem: UnavailabilityProblem }
  | { status: "error"; message: string };

const markInput = z.object({
  startsOn: z.string().max(10),
  endsOn: z.string().max(10),
  note: z.string().max(200),
});
const removeInput = z.object({ id: z.uuid() });
const failed: UnavailabilityResult = { status: "error", message: t.unavailability.error };

/**
 * "Marcar indisponibilidade" in Minhas escalas: days I can't serve, from
 * today on, with an optional note. Always my own row (RLS too); leaders see
 * only the dates, as a warning when assigning me.
 */
export async function markUnavailability(raw: UnavailabilityInput): Promise<UnavailabilityResult> {
  const input = markInput.safeParse(raw);
  if (!input.success) return failed;
  const person = await requirePerson();

  const parsed = parseUnavailability(input.data, localDayKey(new Date()));
  if (parsed.status === "invalid") return parsed;
  const { startsOn, endsOn, note } = parsed.value;

  const supabase = await createClient();
  const { error } = await supabase.from("unavailability").insert({
    person_id: person.id,
    starts_on: startsOn,
    ends_on: endsOn,
    note,
  });
  if (error) return failed;
  refresh();
  return { status: "ok" };
}

/** Remover one of my unavailability rows. */
export async function removeUnavailability(raw: { id: string }): Promise<UnavailabilityResult> {
  const input = removeInput.safeParse(raw);
  if (!input.success) return failed;
  const person = await requirePerson();

  const supabase = await createClient();
  const { data: removed, error } = await supabase
    .from("unavailability")
    .delete()
    .eq("id", input.data.id)
    .eq("person_id", person.id)
    .select("id");
  if (error || removed.length === 0) return failed;
  refresh();
  return { status: "ok" };
}
