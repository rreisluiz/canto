import "server-only";
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { localDayKey, toLocal, weekdayName } from "@/lib/domain/time";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const loadTitle = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("title, starts_at, category:event_categories(is_worship)")
    .eq("id", id)
    .maybeSingle();
  return data;
});

/**
 * The tab's name for a page of one event, so two open Saturdays don't look
 * the same: "Sábado, 24", "Programa, 24", "Reunião de liderança".
 */
export async function eventTitle(
  id: string,
  kind: "day" | "program",
  fallback: string,
): Promise<Metadata> {
  await connection();
  const event = await loadTitle(id);
  let title = fallback;
  if (event) {
    const at = new Date(event.starts_at);
    const weekday = weekdayName(localDayKey(at));
    title =
      kind === "program"
        ? t.board.tab(String(toLocal(at).getDate()))
        : event.category.is_worship
          ? t.board.dayTab(weekday[0].toUpperCase() + weekday.slice(1), toLocal(at).getDate())
          : event.title;
  }
  return { title: `${title} · ${t.app.name}` };
}
