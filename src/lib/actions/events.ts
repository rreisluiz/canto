"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { canEditEvent } from "@/lib/domain/access";
import { seriesConflicts, weekStartOf } from "@/lib/domain/calendar";
import {
  applyEventEdit,
  buildNewEvents,
  cancelRows,
  type EventFields,
  type EventRow,
  type NewEventRow,
} from "@/lib/domain/events";
import { selectScope, seriesEndLimit } from "@/lib/domain/series";
import {
  formatDateLong,
  formatLocalDate,
  formatTimeRange,
  isLocalDate,
  localDayKey,
} from "@/lib/domain/time";
import type { EditScope, LocalDate, RecurrenceRule, Slot } from "@/lib/domain/types";
import { loadEditableEvent, loadTemplateItems } from "@/lib/queries/event-form";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** One day of the location warning: the new event's time and what is already there. */
export type ConflictDay = {
  /** "sábado, 31 de outubro" */
  day: string;
  location: string;
  /** The new event's time that day, "14:30–16:00". */
  time: string;
  /** What uses the place then: a title I can see, or null for "Reservado". */
  taken: { title: string | null; time: string }[];
};

/** What a save answers when it doesn't go on to the calendar. */
export type SaveEventResult =
  | { status: "error"; message: string }
  /** Not saved yet: the same input with `confirmConflicts` saves it anyway. */
  | { status: "conflicts"; days: ConflictDay[] };

export type EventFormInput = EventFields & {
  guestIds: string[];
  /** "Salvar mesmo assim": save even with location conflicts. */
  confirmConflicts: boolean;
};
export type CreateEventsInput = EventFormInput & { rule: RecurrenceRule; until: LocalDate | null };
export type UpdateEventsInput = EventFormInput & { eventId: string; scope: EditScope };
export type CancelEventsInput = { eventId: string; scope: EditScope; reason: string };

const localDate = z.string().refine(isLocalDate);
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const formInput = z.object({
  title: z.string().trim().min(1).max(120),
  categoryId: z.uuid(),
  locationId: z.uuid().nullable(),
  date: localDate,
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
});
const scope = z.enum(["this", "following"]);
const updateInput = formInput.extend({ eventId: z.uuid(), scope });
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

/** After a save: the week of the (first) event, so the person sees what changed. */
function goToWeek(startsAt: Date): never {
  refresh();
  redirect(`/calendario?vista=semana&semana=${weekStartOf(localDayKey(startsAt))}`);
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
 * The location warning for the dates being saved: the slots (`event_slots`,
 * private events too) each one overlaps in its place, with the titles of the
 * events I can see (the others are "Reservado").
 */
async function findConflicts(
  supabase: Supabase,
  dates: readonly { id?: string; locationId: string | null; startsAt: Date; endsAt: Date }[],
): Promise<ConflictDay[]> {
  const byLocation = Map.groupBy(
    dates.filter((date) => date.locationId !== null),
    (date) => date.locationId as string,
  );
  if (byLocation.size === 0) return [];

  const from = new Date(Math.min(...dates.map((d) => d.startsAt.getTime())));
  const to = new Date(Math.max(...dates.map((d) => d.endsAt.getTime())));
  const [slotsResult, locationsResult] = await Promise.all([
    supabase
      .from("event_slots")
      .select("id, starts_at, ends_at, location_id")
      .in("location_id", [...byLocation.keys()])
      .lt("starts_at", to.toISOString())
      .gt("ends_at", from.toISOString()),
    supabase.from("locations").select("id, name").in("id", [...byLocation.keys()]),
  ]);
  if (slotsResult.error || locationsResult.error) throw new Error("Conflicts: slots");
  const slots: Slot[] = slotsResult.data.flatMap((row) =>
    row.id && row.starts_at && row.ends_at
      ? [{ id: row.id, startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at), locationId: row.location_id }]
      : [],
  );

  const found = [...byLocation].flatMap(([locationId, group]) =>
    seriesConflicts(group, locationId, slots).map((date) => ({ ...date, locationId })),
  );
  if (found.length === 0) return [];

  // Titles of the events I can see (RLS hides the others: "Reservado").
  const ids = [...new Set(found.flatMap((date) => date.conflicts.map((slot) => slot.id)))];
  const { data: visible, error: titlesError } = await supabase
    .from("events")
    .select("id, title")
    .in("id", ids);
  if (titlesError) throw new Error(`Conflicts: ${titlesError.message}`);
  const titles = new Map(visible.map((event) => [event.id, event.title]));
  const places = new Map(locationsResult.data.map((l) => [l.id, l.name]));

  return found
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map((date) => ({
      day: formatDateLong(date.startsAt),
      location: places.get(date.locationId) ?? "",
      time: formatTimeRange(date.startsAt, date.endsAt),
      taken: date.conflicts.map((slot) => ({
        title: titles.get(slot.id) ?? null,
        time: formatTimeRange(slot.startsAt, slot.endsAt),
      })),
    }));
}

/** The snake_case rows `create_events` reads. */
const toNewEventJson = (row: NewEventRow) => ({
  title: row.title,
  category_id: row.categoryId,
  location_id: row.locationId,
  starts_at: row.startsAt.toISOString(),
  ends_at: row.endsAt.toISOString(),
  visibility: row.visibility,
  visibility_ministry_id: row.visibilityMinistryId,
  draft: row.draft,
  items: row.items.map((item) => ({
    position: item.position,
    title: item.title,
    type_id: item.typeId,
    starts_at: item.startsAt.toISOString(),
    ends_at: item.endsAt?.toISOString() ?? null,
    visibility: item.visibility,
    description: item.description,
    needed_position_id: item.neededPositionId,
    needs_song: item.needsSong,
  })),
});

/** The snake_case rows `update_events` reads. */
const toChangeJson = (row: EventRow) => ({
  id: row.id,
  title: row.title,
  category_id: row.categoryId,
  location_id: row.locationId,
  starts_at: row.startsAt.toISOString(),
  ends_at: row.endsAt.toISOString(),
  visibility: row.visibility,
  visibility_ministry_id: row.visibilityMinistryId,
  status: row.status,
  cancel_reason: row.cancelReason,
});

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
  if (!access.canManage) return error(t.eventForm.errors.notAllowedCreate);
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
  if (!rows) return error(t.eventForm.errors.invalidTimes);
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

  const { error: saveError } = await supabase.rpc("create_events", {
    new_events: rows.map(toNewEventJson) as Json,
    guest_ids: guestsFor(input),
  });
  if (saveError) return failed;
  goToWeek(rows[0].startsAt);
}

/** The events an edit or cancel of `eventId` reaches, if I may change them. */
async function scopeOf(eventId: string, scopeChoice: EditScope) {
  const [access, event] = await Promise.all([getAccess(), loadEditableEvent(eventId)]);
  if (!event || !canEditEvent(access, event.organizerId)) return null;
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

  if (rows.length > 0 || guestsChanged) {
    const { error: saveError } = await supabase.rpc("update_events", {
      changes: rows.map(toChangeJson) as Json,
      ...(guestsChanged && {
        guest_event_ids: scopeEvents.map((e) => e.id),
        guest_ids: guests,
      }),
    });
    if (saveError) return failed;
  }
  goToWeek(rows.find((row) => row.id === event.row.id)?.startsAt ?? event.row.startsAt);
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
  }
  goToWeek(found.event.row.startsAt);
}
