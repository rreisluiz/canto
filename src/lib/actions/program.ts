"use server";

import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { insertionIndex, itemTimesOnDay } from "@/lib/domain/program";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

/** What a program change answers; on "ok" the page has already re-rendered. */
export type ProgramActionResult = { status: "ok"; id?: string } | { status: "error"; message: string };

export type ProgramItemInput = {
  eventId: string;
  /** Null for "Adicionar item". */
  itemId: string | null;
  /** "10:20", 24h, São Paulo, on the event's day. */
  start: string;
  /** Null = until the next item. */
  end: string | null;
  title: string;
  description: string;
  typeId: string | null;
  visibility: "public" | "members" | "team";
  neededPositionId: string | null;
  needsSong: boolean;
  /** "Hora fixa". */
  fixedTime?: boolean;
  /** "Apontamento da equipe"; left out = not touched, "" = removed. */
  teamNote?: string;
};

const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const itemInput = z.object({
  eventId: z.uuid(),
  itemId: z.uuid().nullable(),
  start: localTime,
  end: localTime.nullable(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500),
  typeId: z.uuid().nullable(),
  // "ministry" is for events only (a CHECK refuses it on items).
  visibility: z.enum(["public", "members", "team"]),
  neededPositionId: z.uuid().nullable(),
  needsSong: z.boolean(),
  fixedTime: z.boolean().default(false),
  teamNote: z.string().trim().max(500).optional(),
});
const orderInput = z.object({ eventId: z.uuid(), ids: z.array(z.uuid()).min(1).max(100) });
const timesInput = z.object({
  eventId: z.uuid(),
  times: z
    .array(z.object({ id: z.uuid(), startsAt: z.date(), endsAt: z.date().nullable() }))
    .min(1)
    .max(100),
});
const noteInput = z.object({
  itemId: z.uuid(),
  ministryId: z.uuid(),
  body: z.string().trim().max(500),
});
const itemRef = z.object({ eventId: z.uuid(), itemId: z.uuid() });
const eventRef = z.object({ eventId: z.uuid() });

const error = (message: string): ProgramActionResult => ({ status: "error", message });
const failed = error(t.programEditor.errors.generic);
const ok = (): ProgramActionResult => {
  refreshWithAgenda();
  return { status: "ok" };
};

type Supabase = Awaited<ReturnType<typeof createClient>>;
type ProgramItemRow = { id: string; position: number; title: string; startsAt: Date };

/**
 * The event whose program I'm changing, with its items in program order, or
 * the error to show: only its organizer and admin change the structure, and
 * any leader on a fixed celebration (`can_edit_event`; RLS too); a cancelled
 * event's program stays as it was.
 */
async function editableProgram(
  eventId: string,
): Promise<
  | { supabase: Supabase; startsAt: Date; items: ProgramItemRow[] }
  | { error: ProgramActionResult }
> {
  const supabase = await createClient();
  const [access, { data: event, error: loadError }] = await Promise.all([
    getAccess(),
    supabase
      .from("events")
      .select(
        "organizer_id, coordinator_id, proposed_at, fixed_schedule_id, status, starts_at, items:program_items(id, position, title, starts_at)",
      )
      .eq("id", eventId)
      .maybeSingle(),
  ]);
  if (loadError || !event) return { error: failed };
  if (
    !canEditEvent(access, event.organizer_id, event.fixed_schedule_id !== null, {
      coordinatorId: event.coordinator_id,
      proposed: event.proposed_at !== null,
    })
  ) {
    return { error: error(t.programEditor.errors.notAllowed) };
  }
  if (event.status === "cancelled") return { error: error(t.programEditor.errors.cancelled) };

  const items = event.items
    .map((item) => ({ id: item.id, position: item.position, title: item.title, startsAt: new Date(item.starts_at) }))
    .sort((a, b) => a.position - b.position || a.startsAt.getTime() - b.startsAt.getTime());
  return { supabase, startsAt: new Date(event.starts_at), items };
}

/**
 * "Adicionar item" and an item's "Guardar": title, times on the event's day,
 * description, type, visibility, needed position and "Precisa de música". A
 * new item goes in at its time (`insertionIndex`); an edited one keeps its
 * place, and the other items keep their times ("Mudar os horários?" asks).
 */
export async function saveProgramItem(raw: ProgramItemInput): Promise<ProgramActionResult> {
  const parsed = itemInput.safeParse(raw);
  if (!parsed.success) return failed;
  const input = parsed.data;

  const program = await editableProgram(input.eventId);
  if ("error" in program) return program.error;
  const { supabase, items } = program;

  const times = itemTimesOnDay(program.startsAt, input.start, input.end);
  if (!times) return error(t.programEditor.errors.invalidTimes);
  const fields = {
    title: input.title,
    description: input.description || null,
    type_id: input.typeId,
    starts_at: times.startsAt.toISOString(),
    ends_at: times.endsAt?.toISOString() ?? null,
    visibility: input.visibility,
    needed_position_id: input.neededPositionId,
    needs_song: input.needsSong,
    fixed_time: input.fixedTime,
  };
  const copy = t.saturday.undoLabels;
  await supabase.rpc("remember_program", {
    e: input.eventId,
    what: input.itemId ? copy.edited(input.title) : copy.added(input.title),
  });

  if (input.itemId) {
    const { data: updated, error: saveError } = await supabase
      .from("program_items")
      .update(fields)
      .eq("id", input.itemId)
      .eq("event_id", input.eventId)
      .select("id");
    if (saveError || updated.length === 0) return failed;
    if (input.teamNote !== undefined && !(await writeNote(supabase, input.itemId, null, input.teamNote)))
      return failed;
    return ok();
  }

  // The id is made here, so the insert needs no RETURNING; it goes in last,
  // then moves to its time's place.
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase.from("program_items").insert({
    ...fields,
    id,
    event_id: input.eventId,
    position: (items.at(-1)?.position ?? 0) + 1,
  });
  if (insertError) return failed;
  if (input.teamNote && !(await writeNote(supabase, id, null, input.teamNote))) return failed;

  const index = insertionIndex(items, times.startsAt);
  if (index < items.length) {
    const order = items.map((item) => item.id);
    order.splice(index, 0, id);
    const { error: orderError } = await supabase.rpc("set_program_order", {
      e: input.eventId,
      ids: order,
    });
    // Saved, at the end of the program: ↑ still moves it.
    if (orderError) return failed;
  }
  refreshWithAgenda();
  return { status: "ok", id };
}

/** Writes, changes or (empty) removes one note; a unique key holds one per ministry. */
async function writeNote(
  supabase: Supabase,
  itemId: string,
  ministryId: string | null,
  body: string,
): Promise<boolean> {
  const mine = supabase.from("program_item_notes");
  if (body === "") {
    const gone = mine.delete().eq("program_item_id", itemId);
    const { error: goneError } = await (ministryId
      ? gone.eq("ministry_id", ministryId)
      : gone.is("ministry_id", null));
    return !goneError;
  }
  const found = supabase.from("program_item_notes").select("id, body").eq("program_item_id", itemId);
  const { data } = await (ministryId
    ? found.eq("ministry_id", ministryId)
    : found.is("ministry_id", null)
  ).maybeSingle();
  if (data?.body === body) return true; // keeps who wrote it
  const { personId } = await getAccess();
  const { data: saved, error: saveError } = data
    ? await mine
        .update({ body, author_id: personId, updated_at: new Date().toISOString() })
        .eq("id", data.id)
        .select("id")
    : await mine
        .insert({ program_item_id: itemId, ministry_id: ministryId, body, author_id: personId })
        .select("id");
  return !saveError && saved.length > 0;
}

/** "Apontamento de uma área": only that ministry's leaders write it (RLS). */
export async function saveItemNote(raw: {
  itemId: string;
  ministryId: string;
  body: string;
}): Promise<ProgramActionResult> {
  const parsed = noteInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { itemId, ministryId, body } = parsed.data;
  return (await writeNote(await createClient(), itemId, ministryId, body)) ? ok() : failed;
}

/** A new order (drag, or Subir / Descer); times don't change here. */
export async function orderProgram(raw: {
  eventId: string;
  ids: string[];
}): Promise<ProgramActionResult> {
  const parsed = orderInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, ids } = parsed.data;
  const program = await editableProgram(eventId);
  if ("error" in program) return program.error;
  await program.supabase.rpc("remember_program", { e: eventId, what: t.saturday.undoLabels.order });
  const { error: orderError } = await program.supabase.rpc("set_program_order", { e: eventId, ids });
  if (orderError) return failed;
  return ok();
}

/** "Mudar os horários": several items' times at once, all or none. */
export async function setProgramTimes(raw: {
  eventId: string;
  times: { id: string; startsAt: Date; endsAt: Date | null }[];
}): Promise<ProgramActionResult> {
  const parsed = timesInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, times } = parsed.data;
  const program = await editableProgram(eventId);
  if ("error" in program) return program.error;
  await program.supabase.rpc("remember_program", { e: eventId, what: t.saturday.undoLabels.times });
  const { error: timesError } = await program.supabase.rpc("set_program_times", {
    e: eventId,
    times: times.map((time) => ({
      id: time.id,
      starts_at: time.startsAt.toISOString(),
      ends_at: time.endsAt?.toISOString() ?? null,
    })),
  });
  if (timesError) return failed;
  return ok();
}

/** "Desfazer": the program as it was before my last change. */
export async function undoProgram(raw: { eventId: string }): Promise<ProgramActionResult> {
  const parsed = eventRef.safeParse(raw);
  if (!parsed.success) return failed;
  const program = await editableProgram(parsed.data.eventId);
  if ("error" in program) return program.error;
  const { error: undoError } = await program.supabase.rpc("undo_program", {
    e: parsed.data.eventId,
  });
  if (undoError) return failed;
  return ok();
}

/** "Remover": the item, with its songs and the assignments linked to it. */
export async function removeProgramItem(raw: {
  eventId: string;
  itemId: string;
}): Promise<ProgramActionResult> {
  const parsed = itemRef.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, itemId } = parsed.data;

  const program = await editableProgram(eventId);
  if ("error" in program) return program.error;

  const title = program.items.find((item) => item.id === itemId)?.title ?? "";
  await program.supabase.rpc("remember_program", {
    e: eventId,
    what: t.saturday.undoLabels.removed(title),
  });
  const { data: removed, error: removeError } = await program.supabase
    .from("program_items")
    .delete()
    .eq("id", itemId)
    .eq("event_id", eventId)
    .select("id");
  if (removeError || removed.length === 0) return failed;
  return ok();
}

/**
 * "Publicar programação": everyone who sees the event now sees its program.
 * Later changes show at once; there is no re-publish.
 */
export async function publishProgram(raw: { eventId: string }): Promise<ProgramActionResult> {
  const parsed = eventRef.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId } = parsed.data;

  const program = await editableProgram(eventId);
  if ("error" in program) return program.error;

  const { error: publishError } = await program.supabase
    .from("events")
    .update({ program_published_at: new Date().toISOString() })
    .eq("id", eventId)
    .is("program_published_at", null);
  if (publishError) return failed;
  return ok();
}
