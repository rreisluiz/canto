"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// The taps of the live screen. The database checks who may
// (`can_run_program`) and writes its own clock's time.

/** "Começar o próximo": this item is what is happening now. */
export async function startItem(itemId: string): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_program_item", { item: z.uuid().parse(itemId) });
  if (error) return error.code === "42501" ? t.kit.notAllowed : t.kit.failed;
  refresh();
  return null;
}

/** "Voltar": the item before is on again. */
export async function undoStart(eventId: string): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_program_start", { e: z.uuid().parse(eventId) });
  if (error) return error.code === "42501" ? t.kit.notAllowed : t.kit.failed;
  refresh();
  return null;
}

const adjustment = z.object({
  itemId: z.uuid(),
  minutes: z.number().int().min(1).max(300).nullable(),
  skipped: z.boolean(),
});

/** Another length for today, or left out; neither = as planned. */
export async function adjustItem(input: z.input<typeof adjustment>): Promise<string | null> {
  const { itemId, minutes, skipped } = adjustment.parse(input);
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_program_item", {
    item: itemId,
    skip: skipped,
    new_minutes: minutes ?? undefined,
  });
  if (error) return error.code === "42501" ? t.kit.notAllowed : t.kit.failed;
  refresh();
  return null;
}
