"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { weekStartOf } from "@/lib/domain/calendar";
import {
  applyEventEdit,
  arrivalMinutes,
  buildNewEvents,
  cancelRows,
  fixedCelebrationChange,
  reactivateRows,
  type EventFields,
} from "@/lib/domain/events";
import { mayDelete } from "@/lib/domain/deletion";
import { internalPath, withStatus } from "@/lib/domain/navigation";
import { selectScope, seriesEndLimit } from "@/lib/domain/series";
import { formatLocalDate, isLocalDate, localDayKey } from "@/lib/domain/time";
import type { EditScope, LocalDate, RecurrenceRule } from "@/lib/domain/types";
import { notifyDeletedEvents, notifyEventChanges, prepareDeletedEvents } from "@/lib/email/notify";
import { loadDeletion } from "@/lib/queries/deletion";
import { loadEditableEvent, loadTemplateItems } from "@/lib/queries/event-form";
import {
  findConflicts,
  toChangeJson,
  toNewEventJson,
  type ConflictDay,
} from "@/lib/queries/event-writes";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";
import { refreshWithAgenda } from "@/lib/refresh";

export type { ConflictDay } from "@/lib/queries/event-writes";

/** What a save answers when it doesn't go on to the calendar. */
export type SaveEventResult =
  | { status: "error"; message: string }
  /** Not saved yet: the same input with `confirmConflicts` saves it anyway. */
  | { status: "conflicts"; days: ConflictDay[] };

export type EventFormInput = EventFields & {
  guestIds: string[];
  /** "Guardar mesmo assim": save even with location conflicts. */
  confirmConflicts: boolean;
};
export type CreateEventsInput = EventFormInput & {
  rule: RecurrenceRule;
  until: LocalDate | null;
  /** "Reunião": opens with a pauta, and goes to its page. */
  meeting?: boolean;
  /** Only the leaders see it until the agenda is published. */
  proposed?: boolean;
  /** "Responsável" of a proposal; null = me. */
  organizerId?: string | null;
  /** The decision of a meeting that became this event. */
  decisionId?: string | null;
};
export type UpdateEventsInput = EventFormInput & {
  eventId: string;
  scope: EditScope;
  /** Celebrations: when the program begins, after the team's arrival. */
  publicStart?: string | null;
};
export type CancelEventsInput = { eventId: string; scope: EditScope; reason: string };
export type DeleteEventsInput = { eventId: string; scope: EditScope; backHref: string | null };
export type ReactivateEventInput = {
  eventId: string;
  backHref: string | null;
  /** "Reativar mesmo assim": even when its place was taken meanwhile. */
  confirmConflicts: boolean;
};

const localDate = z.string().refine(isLocalDate);
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const formInput = z.object({
  title: z.string().trim().min(1).max(120),
  categoryId: z.uuid(),
  locationId: z.uuid().nullable(),
  date: localDate,
  endDate: localDate.nullable().optional(),
  startTime: localTime,
  endTime: localTime,
  visibility: z.enum(["public", "members", "team", "ministry"]),
  visibilityMinistryId: z.uuid().nullable(),
  guestIds: z.array(z.uuid()).max(200),
  confirmConflicts: z.boolean(),
});
const createInput = formInput.extend({
  rule: z.enum(["none", "weekly", "biweekly", "monthly_nth_weekday"]),
  until: localDate.nullable(),
  meeting: z.boolean().optional(),
  proposed: z.boolean().optional(),
  organizerId: z.uuid().nullable().optional(),
  decisionId: z.uuid().nullable().optional(),
});
const scope = z.enum(["this", "following"]);
const updateInput = formInput.extend({
  eventId: z.uuid(),
  scope,
  publicStart: localTime.nullable().optional(),
});
const deleteInput = z.object({ eventId: z.uuid(), scope, backHref: z.string().nullable() });
const reactivateInput = z.object({
  eventId: z.uuid(),
  backHref: z.string().nullable(),
  confirmConflicts: z.boolean(),
});
const cancelInput = z.object({
  eventId: z.uuid(),
  scope,
  reason: z.string().trim().min(1).max(200),
});

const error = (message: string): SaveEventResult => ({ status: "error", message });
const failed = error(t.eventForm.errors.generic);

/** Guests only exist at the private levels (Liderança, Ministério). */
const guestsFor = (input: EventFormInput) =>
  input.visibility === "team" || input.visibility === "ministry" ? [...new Set(input.guestIds)] : [];

/** After a save: the event's own page, so the person sees what changed. */
function goToEvent(id: string): never {
  refreshWithAgenda();
  redirect(`/calendario/${id}`);
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Whether a category is Celebração (`is_worship`); unknown ids count as no. */
async function isWorshipCategory(supabase: Supabase, categoryId: string): Promise<boolean> {
  const { data } = await supabase
    .from("event_categories")
    .select("is_worship")
    .eq("id", categoryId)
    .maybeSingle();
  return data?.is_worship ?? false;
}

/**
 * "Novo evento": the event, or one per date of its recurrence, each with the
 * category's template as a rascunho program, and its guests, in one
 * transaction (`create_events`). Leaders and admin only (RLS too). Warns
 * about location conflicts first, unless `confirmConflicts`. On success goes
 * to the calendar week of the first date.
 */
export async function createEvents(raw: CreateEventsInput): Promise<SaveEventResult> {
  const parsed = createInput.safeParse(raw);
  if (!parsed.success) return failed;
  const input = parsed.data;

  const access = await getAccess();
  if (!access.editsAgenda) return error(t.eventForm.errors.notAllowedCreate);
  if (input.visibility === "ministry" && !input.visibilityMinistryId) {
    return error(t.eventForm.errors.ministryRequired);
  }

  const supabase = await createClient();
  // The Saturdays come from the fixed schedule, the extra celebrations from
  // the Celebrações page (Slice 3).
  if (await isWorshipCategory(supabase, input.categoryId)) {
    return error(t.eventForm.errors.celebrationNotHere);
  }
  const rows = buildNewEvents(
    input,
    { rule: input.rule, until: input.rule === "none" ? null : input.until },
    await loadTemplateItems(input.categoryId),
  );
  if (!rows) {
    return error(
      input.rule !== "none" && input.endDate
        ? t.eventForm.errors.severalDaysRepeat
        : t.eventForm.errors.invalidTimes,
    );
  }
  if (input.rule !== "none") {
    const limit = seriesEndLimit(rows[0].startsAt);
    if (!input.until) return error(t.eventForm.errors.untilRequired);
    if (input.until < input.date) return error(t.eventForm.errors.untilBefore);
    if (input.until > limit) return error(t.eventForm.errors.untilTooLate(formatLocalDate(limit)));
  }

  if (!input.confirmConflicts) {
    const days = await findConflicts(supabase, rows);
    if (days.length > 0) return { status: "conflicts", days };
  }

  const { data: ids, error: saveError } = await supabase.rpc("create_events", {
    new_events: rows.map((row) => ({
      ...toNewEventJson(row),
      proposed: input.proposed ?? false,
      organizer_id: input.proposed ? (input.organizerId ?? null) : null,
      decision_id: input.decisionId ?? null,
    })) as Json,
    guest_ids: guestsFor(input),
  });
  if (saveError) return failed;
  if (input.meeting && ids.length > 0) {
    // Whoever calls the meeting writes its ata, until they choose someone else.
    const { error: meetingError } = await supabase
      .from("meeting_records")
      .insert(ids.map((id) => ({ event_id: id, secretary_id: access.personId })));
    // The event exists anyway: its page offers "Abrir pauta e ata".
    if (meetingError) console.error(`Meeting: ${meetingError.message}`);
  }
  goToEvent(ids[0]);
}

/** The events an edit or cancel of `eventId` reaches, if I may change them. */
async function scopeOf(eventId: string, scopeChoice: EditScope) {
  const [access, event] = await Promise.all([getAccess(), loadEditableEvent(eventId)]);
  if (!event || !canEditEvent(access, event.organizerId, event.fixed, event)) return null;
  const series = event.series.map((row) => ({ ...row, seriesId: event.seriesId }));
  return { event, scopeEvents: selectScope(series, eventId, scopeChoice) };
}

/**
 * "Editar": the fields that changed, on this event or on this and the
 * following ones of its series (`applyEventEdit`), plus the guest list when
 * it changed, in one transaction (`update_events`; program items move with
 * their event). Organizer and admin only (RLS too). Warns about location
 * conflicts of new times or places first, unless `confirmConflicts`.
 */
export async function updateEvents(raw: UpdateEventsInput): Promise<SaveEventResult> {
  const parsed = updateInput.safeParse(raw);
  if (!parsed.success) return failed;
  const input = parsed.data;
  if (input.visibility === "ministry" && !input.visibilityMinistryId) {
    return error(t.eventForm.errors.ministryRequired);
  }

  const found = await scopeOf(input.eventId, input.scope);
  if (!found) return error(t.eventForm.errors.notAllowedEdit);
  const { event, scopeEvents } = found;

  // A fixed celebration keeps its Saturday and its category: a Saturday
  // without celebration is cancelled, never moved.
  if (event.fixed) {
    const change = fixedCelebrationChange(event.row, input);
    if (change) return error(t.eventForm.errors.fixedKeeps);
  }

  const supabase = await createClient();
  // Nothing becomes a Celebração here; a celebration keeps its category.
  if (
    input.categoryId !== event.row.categoryId &&
    (await isWorshipCategory(supabase, input.categoryId))
  ) {
    return error(t.eventForm.errors.celebrationNotHere);
  }

  const rows = applyEventEdit(event.row, input, scopeEvents);
  if (!rows) {
    return error(
      input.date !== localDayKey(event.row.startsAt) && scopeEvents.length > 1
        ? t.eventForm.errors.dateNeedsThisOnly
        : t.eventForm.errors.invalidTimes,
    );
  }
  const arrival = input.publicStart
    ? arrivalMinutes(input.startTime, input.publicStart, input.endTime)
    : event.arrivalMinutes;
  if (arrival === null) return error(t.eventForm.errors.publicStart);
  const guests = guestsFor(input);
  const oldGuests = new Set(event.guests.map((g) => g.id));
  const guestsChanged = guests.length !== oldGuests.size || guests.some((id) => !oldGuests.has(id));

  if (!input.confirmConflicts) {
    const before = new Map(scopeEvents.map((e) => [e.id, e]));
    const moved = rows.filter((row) => {
      const old = before.get(row.id);
      return (
        !old ||
        old.locationId !== row.locationId ||
        old.startsAt.getTime() !== row.startsAt.getTime() ||
        old.endsAt.getTime() !== row.endsAt.getTime()
      );
    });
    const days = await findConflicts(supabase, moved);
    if (days.length > 0) return { status: "conflicts", days };
  }

  if (arrival !== event.arrivalMinutes) {
    const { data, error: arrivalError } = await supabase
      .from("events")
      .update({ arrival_minutes: arrival })
      .eq("id", event.row.id)
      .select("id");
    if (arrivalError || data.length === 0) return failed;
  }
  if (rows.length > 0 || guestsChanged) {
    const { error: saveError } = await supabase.rpc("update_events", {
      changes: rows.map(toChangeJson) as Json,
      ...(guestsChanged && {
        guest_event_ids: scopeEvents.map((e) => e.id),
        guest_ids: guests,
      }),
    });
    if (saveError) return failed;
    // New times or place within 72 h: the people serving get an email now.
    const before = new Map(scopeEvents.map((e) => [e.id, e]));
    await notifyEventChanges(
      rows.flatMap((row) => {
        const old = before.get(row.id);
        if (!old) return [];
        const timesChanged =
          old.startsAt.getTime() !== row.startsAt.getTime() ||
          old.endsAt.getTime() !== row.endsAt.getTime();
        if (!timesChanged && old.locationId === row.locationId) return [];
        return [
          {
            eventId: row.id,
            kind: timesChanged ? ("rescheduled" as const) : ("moved" as const),
            before: { startsAt: old.startsAt, endsAt: old.endsAt, locationId: old.locationId },
          },
        ];
      }),
    );
  }
  goToEvent(event.row.id);
}

/**
 * "Cancelar": this event, or this and the following ones, with a reason.
 * Cancelled events stay in the calendar, struck through, and free their
 * place; assignments stay for history. Organizer and admin only (RLS too).
 */
export async function cancelEvents(raw: CancelEventsInput): Promise<SaveEventResult> {
  const parsed = cancelInput.safeParse(raw);
  if (!parsed.success) return error(t.cancelEvent.reasonRequired);
  const input = parsed.data;

  const found = await scopeOf(input.eventId, input.scope);
  if (!found) return error(t.eventForm.errors.notAllowedEdit);

  const rows = cancelRows(found.scopeEvents, input.reason);
  if (rows.length > 0) {
    const supabase = await createClient();
    const { error: saveError } = await supabase.rpc("update_events", {
      changes: rows.map(toChangeJson) as Json,
    });
    if (saveError) return failed;
    await notifyEventChanges(rows.map((row) => ({ eventId: row.id, kind: "cancelled" as const })));
  }
  goToEvent(input.eventId);
}

/**
 * "Reativar": a cancelled event is scheduled again and its reason cleared,
 * with the same rights as cancelling (organizer and admin; any leader on a
 * fixed celebration; RLS too). Its escalas stayed, so they are as they
 * were. Its place may have been taken meanwhile: warns first, unless
 * `confirmConflicts`. Goes back to `backHref` (a page of this app; else the
 * event's calendar week) with "Evento reativado".
 */
export async function reactivateEvent(raw: ReactivateEventInput): Promise<SaveEventResult> {
  const parsed = reactivateInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, backHref, confirmConflicts } = parsed.data;

  const found = await scopeOf(eventId, "this");
  if (!found) return error(t.eventForm.errors.notAllowedEdit);

  const rows = reactivateRows(found.scopeEvents);
  if (rows.length > 0) {
    const supabase = await createClient();
    if (!confirmConflicts) {
      const days = await findConflicts(supabase, rows);
      if (days.length > 0) return { status: "conflicts", days };
    }
    const { error: saveError } = await supabase.rpc("update_events", {
      changes: rows.map(toChangeJson) as Json,
    });
    if (saveError) return failed;
    await notifyEventChanges(rows.map((row) => ({ eventId: row.id, kind: "reactivated" as const })));
  }
  refreshWithAgenda();
  const week = `/calendario?vista=semana&semana=${weekStartOf(localDayKey(found.event.row.startsAt))}`;
  redirect(withStatus(internalPath(backHref) ?? week, "reativado"));
}

/**
 * "Excluir definitivamente": this event, or this and the following ones of
 * its series, with everything under them (program, songs used, escalas,
 * guests), in one transaction (`delete_events`). Only where
 * `canDeleteEvent` allows each one (RLS too): never a fixed celebration;
 * the organizer before it starts and while nobody answered; the admin
 * always. Goes back to `backHref` (a page of this app that isn't one of the
 * deleted events; else the calendar) with "Evento excluído".
 */
export async function deleteEvents(raw: DeleteEventsInput): Promise<SaveEventResult> {
  const parsed = deleteInput.safeParse(raw);
  if (!parsed.success) return failed;
  const { eventId, scope: scopeChoice, backHref } = parsed.data;

  const access = await getAccess();
  const deletion = await loadDeletion(eventId, access, new Date());
  if (!deletion) return failed;
  const target =
    scopeChoice === "following" && deletion.following ? deletion.following : deletion.this;
  const { verdict } = target;
  if (verdict.kind === "fixed") return error(t.deleteEvent.fixed);
  if (verdict.kind === "not_allowed") return error(t.deleteEvent.refused[verdict.reason]);
  if (!mayDelete(verdict)) return failed;

  // Who serves in them, read while they still exist (the emails go after).
  const serving = await prepareDeletedEvents(target.ids);
  const supabase = await createClient();
  const { error: deleteError } = await supabase.rpc("delete_events", { ids: target.ids });
  if (deleteError) return failed;
  await notifyDeletedEvents(serving);
  refreshWithAgenda();
  const back = internalPath(backHref);
  const safe = back && !target.ids.some((id) => back.includes(id)) ? back : "/calendario";
  redirect(withStatus(safe, target.ids.length > 1 ? "excluidos" : "excluido"));
}
