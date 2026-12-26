"use server";

import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { arrivalMinutes } from "@/lib/domain/events";
import { canConfigure } from "@/lib/domain/access";
import { insertionIndex } from "@/lib/domain/program";
import { OTHER_TEMPLATE_START, reorderTemplate, templateOffsets } from "@/lib/domain/template";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

// The Modelo da Celebração (Step 3.6, admin only; RLS too). Saving the
// schedule or the template never changes the celebrations that exist: only
// "Aplicar às próximas celebrações" does, and only on the untouched ones.

/** What a template change answers; on "ok" the page has already re-rendered. */
export type TemplateActionResult =
  | { status: "ok" }
  | { status: "applied"; updated: number; skipped: number }
  | { status: "error"; message: string };

export type FixedScheduleInput = {
  scheduleId: string;
  /** The team arrives; `publicStart` is when the program begins. */
  startTime: string;
  publicStart: string;
  endTime: string;
  locationId: string | null;
  visibility: "public" | "members" | "team";
};

export type TemplateItemInput = {
  templateId: string;
  /** Null for "Adicionar item". */
  itemId: string | null;
  /** Clock times, from the schedule's start ("10:03"). */
  start: string;
  end: string | null;
  title: string;
  description: string;
  typeId: string | null;
  visibility: "public" | "members" | "team";
  neededPositionId: string | null;
  needsSong: boolean;
  fixedTime: boolean;
};

const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const level = z.enum(["public", "members", "team"]);
const scheduleInput = z.object({
  scheduleId: z.uuid(),
  startTime: localTime,
  publicStart: localTime,
  endTime: localTime,
  locationId: z.uuid().nullable(),
  visibility: level,
});
const itemInput = z.object({
  templateId: z.uuid(),
  itemId: z.uuid().nullable(),
  start: localTime,
  end: localTime.nullable(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  typeId: z.uuid().nullable(),
  visibility: level,
  neededPositionId: z.uuid().nullable(),
  needsSong: z.boolean(),
  fixedTime: z.boolean(),
});
const moveInput = z.object({
  templateId: z.uuid(),
  order: z.array(z.uuid()).min(1).max(100),
});
const itemRef = z.object({ templateId: z.uuid(), itemId: z.uuid() });
const scheduleRef = z.object({ scheduleId: z.uuid() });

const error = (message: string): TemplateActionResult => ({ status: "error", message });
const failed = error(t.template.errors.generic);
const ok = (): TemplateActionResult => {
  refreshWithAgenda();
  return { status: "ok" };
};

type Supabase = Awaited<ReturnType<typeof createClient>>;
type TemplateItemRow = { id: string; position: number; startsAt: Date };

/**
 * The template I'm changing, with the start time of its schedule (items
 * store minutes from it; a template with no fixed schedule counts from
 * `OTHER_TEMPLATE_START`) and its items in order, or the error to show:
 * only the admin edits it.
 */
async function editableTemplate(
  templateId: string,
): Promise<
  | { supabase: Supabase; startTime: string; items: TemplateItemRow[] }
  | { error: TemplateActionResult }
> {
  const access = await getAccess();
  if (!canConfigure(access, "templates")) return { error: error(t.template.errors.notAllowed) };
  const supabase = await createClient();
  const [{ data: template }, { data: schedule }, { data: items, error: itemsError }] = await Promise.all([
    supabase.from("program_templates").select("id").eq("id", templateId).maybeSingle(),
    supabase
      .from("fixed_schedules")
      .select("start_time")
      .eq("template_id", templateId)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("program_template_items")
      .select("id, position, offset_minutes")
      .eq("template_id", templateId)
      .order("position"),
  ]);
  if (!template || itemsError) return { error: failed };
  return {
    supabase,
    startTime: schedule?.start_time.slice(0, 5) ?? OTHER_TEMPLATE_START,
    // Minutes from the start as instants, for the same ordering rules as a program.
    items: items.map((item) => ({
      id: item.id,
      position: item.position,
      startsAt: new Date(item.offset_minutes * 60_000),
    })),
  };
}

/**
 * "Horário fixo": start and end, place and who sees it. New celebrations
 * use it at once; the existing ones only through "Aplicar às próximas"
 * (times and place). The weekday (Saturday) stays.
 */
export async function saveFixedSchedule(raw: FixedScheduleInput): Promise<TemplateActionResult> {
  const parsed = scheduleInput.safeParse(raw);
  if (!parsed.success) return failed;
  const input = parsed.data;
  if (input.endTime <= input.startTime) return error(t.template.errors.scheduleTimes);
  const arrival = arrivalMinutes(input.startTime, input.publicStart, input.endTime);
  if (arrival === null) return error(t.template.errors.publicStart);

  const access = await getAccess();
  if (!canConfigure(access, "templates")) return error(t.template.errors.notAllowed);
  const supabase = await createClient();
  const { data, error: saveError } = await supabase
    .from("fixed_schedules")
    .update({
      start_time: input.startTime,
      arrival_minutes: arrival,
      end_time: input.endTime,
      location_id: input.locationId,
      visibility: input.visibility,
    })
    .eq("id", input.scheduleId)
    .select("id");
  if (saveError || data.length === 0) return failed;
  return ok();
}

/**
 * A template item's "Guardar" or "Adicionar item": clock times become
 * minutes from the schedule's start (`templateOffsets`); a new item goes in
 * at its time, an edited one keeps its place.
 */
export async function saveTemplateItem(raw: TemplateItemInput): Promise<TemplateActionResult> {
  const parsed = itemInput.safeParse(raw);
  if (!parsed.success) return failed;
  const input = parsed.data;

  const template = await editableTemplate(input.templateId);
  if ("error" in template) return template.error;
  const { supabase, items } = template;

  const offsets = templateOffsets(template.startTime, { start: input.start, end: input.end });
  if (!offsets) return error(t.template.errors.itemTimes(template.startTime));
  const fields = {
    title: input.title,
    description: input.description || null,
    type_id: input.typeId,
    offset_minutes: offsets.offsetMinutes,
    duration_minutes: offsets.durationMinutes,
    visibility: input.visibility,
    needed_position_id: input.neededPositionId,
    needs_song: input.needsSong,
    fixed_time: input.fixedTime,
  };

  if (input.itemId) {
    const { data: updated, error: saveError } = await supabase
      .from("program_template_items")
      .update(fields)
      .eq("id", input.itemId)
      .eq("template_id", input.templateId)
      .select("id");
    if (saveError || updated.length === 0) return failed;
    return ok();
  }

  // The id is made here, so the insert needs no RETURNING; it goes in last,
  // then moves to its time's place.
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase.from("program_template_items").insert({
    ...fields,
    id,
    template_id: input.templateId,
    position: (items.at(-1)?.position ?? 0) + 1,
  });
  if (insertError) return failed;

  const index = insertionIndex(items, new Date(offsets.offsetMinutes * 60_000));
  if (index < items.length) {
    const order = items.map((item) => item.id);
    order.splice(index, 0, id);
    const { error: orderError } = await supabase.rpc("set_template_order", {
      template: input.templateId,
      ids: order,
    });
    if (orderError) return failed;
  }
  return ok();
}

/**
 * Dragging (or ↑ ↓) an item: the items follow each other again in the new
 * order (`reorderTemplate`), saved in one step (`set_template_times`).
 */
export async function orderTemplate(raw: {
  templateId: string;
  order: string[];
}): Promise<TemplateActionResult> {
  const parsed = moveInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { templateId, order } = parsed.data;

  const template = await editableTemplate(templateId);
  if ("error" in template) return template.error;
  const { data, error: readError } = await template.supabase
    .from("program_template_items")
    .select("id, position, offset_minutes, duration_minutes, fixed_time")
    .eq("template_id", templateId)
    .order("position");
  // Somebody else added or removed an item meanwhile: say so, change nothing.
  if (readError || data.length !== order.length || !data.every((item) => order.includes(item.id))) {
    return failed;
  }
  const times = reorderTemplate(
    data.map((item) => ({
      id: item.id,
      position: item.position,
      offsetMinutes: item.offset_minutes,
      durationMinutes: item.duration_minutes,
      fixedTime: item.fixed_time,
      title: "",
      typeId: null,
      visibility: "public" as const,
      description: null,
      neededPositionId: null,
      needsSong: false,
    })),
    order,
  );
  const { error: orderError } = await template.supabase.rpc("set_template_times", {
    template: templateId,
    ids: times.map((item) => item.id),
    offsets: times.map((item) => item.offsetMinutes),
    durations: times.map((item) => item.durationMinutes) as number[],
  });
  if (orderError) return failed;
  return ok();
}

/** "Remover" a template item: the celebrations that exist keep theirs. */
export async function removeTemplateItem(raw: {
  templateId: string;
  itemId: string;
}): Promise<TemplateActionResult> {
  const parsed = itemRef.safeParse(raw);
  if (!parsed.success) return failed;
  const { templateId, itemId } = parsed.data;

  const template = await editableTemplate(templateId);
  if ("error" in template) return template.error;
  const { data: removed, error: removeError } = await template.supabase
    .from("program_template_items")
    .delete()
    .eq("id", itemId)
    .eq("template_id", templateId)
    .select("id");
  if (removeError || removed.length === 0) return failed;
  return ok();
}

/**
 * "Aplicar às próximas celebrações": the future celebrations nobody touched
 * get the template's program and the schedule's times and place again
 * (`apply_template_to_untouched`); the touched ones stay as they are.
 */
export async function applyTemplate(raw: { scheduleId: string }): Promise<TemplateActionResult> {
  const parsed = scheduleRef.safeParse(raw);
  if (!parsed.success) return failed;
  const access = await getAccess();
  if (!canConfigure(access, "templates")) return error(t.template.errors.notAllowed);

  const supabase = await createClient();
  const { data, error: applyError } = await supabase.rpc("apply_template_to_untouched", {
    schedule: parsed.data.scheduleId,
  });
  const counts = data?.[0];
  if (applyError || !counts) return failed;
  refreshWithAgenda();
  return { status: "applied", updated: counts.updated, skipped: counts.skipped };
}
