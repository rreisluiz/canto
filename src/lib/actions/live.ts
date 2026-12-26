"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

// The two taps of the live screen. The database checks who may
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
