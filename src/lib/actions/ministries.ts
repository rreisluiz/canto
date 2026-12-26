"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canConfigure } from "@/lib/domain/access";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

const { errors } = t.ministryForm;

const form = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(80),
  fullName: z.string().trim().max(120),
  leaderId: z.uuid().nullable(),
  serves: z.enum(["every_celebration", "categories", "one_event", "none"]),
  categoryIds: z.array(z.uuid()).max(50),
  eventId: z.uuid().nullable(),
  positions: z
    .array(
      z.object({
        id: z.uuid().nullable(),
        name: z.string().trim().min(1).max(80),
        slots: z.number().int().min(0).max(20),
      }),
    )
    .max(30),
  moment: z
    .object({
      title: z.string().trim().min(1).max(120),
      minutes: z.number().int().min(1).max(180),
      afterId: z.uuid(),
    })
    .nullable(),
});

export type MinistryFormValues = z.input<typeof form>;
export type SaveMinistryResult = { status: "ok"; id: string } | { status: "error"; message: string };

/**
 * "Criar ministério" and "Guardar": the whole form in one transaction
 * (`save_ministry`): name, who leads, positions with their vagas, where it
 * serves and, for a new one, its moment in the celebration's model.
 */
export async function saveMinistry(raw: MinistryFormValues): Promise<SaveMinistryResult> {
  const fail = (message: string) => ({ status: "error", message }) as const;
  if (raw.name.trim() === "") return fail(errors.name);
  if (raw.positions.some((one) => one.name.trim() === "")) return fail(errors.position);
  const parsed = form.safeParse(raw);
  if (!parsed.success) return fail(t.kit.failed);
  const values = parsed.data;
  if (values.serves !== "none" && values.positions.length === 0) return fail(errors.noPositions);
  if (values.serves === "categories" && values.categoryIds.length === 0) {
    return fail(errors.categories);
  }
  if (values.serves === "one_event" && !values.eventId) return fail(errors.event);
  if (!canConfigure(await getAccess(), "ministries")) return fail(errors.notAllowed);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_ministry", {
    form: {
      id: values.id,
      name: values.name,
      full_name: values.fullName,
      leader_id: values.leaderId,
      serves: values.serves,
      event_id: values.serves === "one_event" ? values.eventId : null,
      category_ids: values.serves === "categories" ? values.categoryIds : [],
      positions: values.positions,
      moment: values.moment && {
        title: values.moment.title,
        minutes: values.moment.minutes,
        after_id: values.moment.afterId,
      },
    },
  });
  if (error?.code === "P0002") return fail(errors.momentGone);
  if (error || !data) return fail(t.kit.failed);
  refresh();
  return { status: "ok", id: data };
}

/** "Arquivar" and "Restaurar": out of new escalas, kept in the past ones. */
export async function archiveMinistry(id: string, archived: boolean): Promise<string | null> {
  if (!z.uuid().safeParse(id).success) return t.kit.failed;
  if (!canConfigure(await getAccess(), "ministries")) return errors.notAllowed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ministries")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .is("area", null)
    .select("id");
  if (error) return t.kit.failed;
  if (data.length === 0) return errors.areaStays;
  refresh();
  return null;
}
