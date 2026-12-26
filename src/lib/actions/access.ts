"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionAnswer } from "@/components/useAction";
import { getAccess } from "@/lib/auth";
import { ACCESS_AREAS, ACCESS_LEVELS, canConfigure } from "@/lib/domain/access";
import { AREA_LEVELS } from "@/lib/domain/grants";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const { errors } = t.accessPage;

const form = z.object({
  personId: z.uuid(),
  area: z.enum(ACCESS_AREAS as [string, ...string[]]),
  level: z.enum(ACCESS_LEVELS as [string, ...string[]]),
  ministryId: z.uuid().nullable(),
});

/**
 * "Dar acesso" (technical admin): one area to one person, besides their
 * role. Giving the same area again changes its level.
 */
export async function giveAccess(raw: {
  personId: string;
  area: string;
  level: string;
  ministryId: string | null;
}): Promise<ActionAnswer> {
  const parsed = form.safeParse(raw);
  if (!parsed.success) return errors.pick;
  const { personId } = parsed.data;
  const area = ACCESS_AREAS.find((one) => one === parsed.data.area);
  const level = ACCESS_LEVELS.find((one) => one === parsed.data.level);
  if (!area || !level || !AREA_LEVELS[area].includes(level)) return errors.pick;
  const ministryId = area === "schedules" ? parsed.data.ministryId : null;
  if (area === "schedules" && !ministryId) return errors.ministry;
  if (!canConfigure(await getAccess(), "access")) return errors.notAllowed;

  const supabase = await createClient();
  const { error } = await supabase
    .from("access_grants")
    .upsert(
      { person_id: personId, area, level, ministry_id: ministryId },
      { onConflict: "person_id,area,ministry_id" },
    );
  if (error) return t.kit.failed;
  refresh();
  return null;
}

/** "Retirar": the person keeps what their role gives. */
export async function removeAccess(id: string): Promise<ActionAnswer> {
  if (!z.uuid().safeParse(id).success) return t.kit.failed;
  if (!canConfigure(await getAccess(), "access")) return errors.notAllowed;
  const supabase = await createClient();
  const { error } = await supabase.from("access_grants").delete().eq("id", id);
  if (error) return t.kit.failed;
  refresh();
  return null;
}
