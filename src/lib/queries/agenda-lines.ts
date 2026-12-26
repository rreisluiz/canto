import "server-only";
import { getAccess, requirePerson } from "@/lib/auth";
import { lastDayOf, type AgendaLine } from "@/lib/domain/agenda-lines";
import { atLocalDateTime, localDayKey } from "@/lib/domain/time";
import type { LocalDate } from "@/lib/domain/types";
import { HIGHLIGHT_COLUMNS, highlightsOf } from "@/lib/queries/highlights";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

export type Place = { id: string; name: string };
export type Booking = {
  id: string;
  kind: "use" | "restriction";
  reason: string;
  startsAt: Date;
  endsAt: Date;
  by: string | null;
  placeIds: string[];
  /** I may free or change it: a leader, or who booked it. */
  mine: boolean;
};
export type CalendarNote = {
  id: string;
  body: string;
  firstDay: LocalDate;
  lastDay: LocalDate;
  by: string | null;
  mine: boolean;
};

export type AgendaData = {
  lines: AgendaLine[];
  places: Place[];
  bookings: Booking[];
  notes: CalendarNote[];
  /** Event id → my part in it: "Vocal", "Convidado(a)". */
  myPart: Map<string, string>;
  /** Whether I plan the agenda, so I see proposals and notes. */
  planner: boolean;
};

const copy = t.agendaApp;

/**
 * Everything on the agenda between two São Paulo days, both included: the
 * events I may see (RLS), proposals and notes (only who plans gets them),
 * "Reservado" for the others, and the use of spaces. Things of several days
 * count from any day they touch.
 */
export async function loadAgenda(first: LocalDate, last: LocalDate): Promise<AgendaData> {
  const [person, access, supabase] = await Promise.all([
    requirePerson(),
    getAccess(),
    createClient(),
  ]);
  const from = (atLocalDateTime(first, "00:00") ?? new Date()).toISOString();
  const to = new Date(
    (atLocalDateTime(last, "00:00") ?? new Date()).getTime() + 86_400_000,
  ).toISOString();
  const [events, slots, bookings, notes, places, mine, guest] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, title, starts_at, ends_at, status, location_id, proposed_at, fixed_schedule_id, visibility, category:event_categories(is_worship), location:locations(name), organizer:people_public!events_organizer_id_fkey(name), ${HIGHLIGHT_COLUMNS}`,
      )
      .lt("starts_at", to)
      .gt("ends_at", from)
      .order("starts_at"),
    supabase
      .from("event_slots")
      .select("id, starts_at, ends_at, location_id")
      .lt("starts_at", to)
      .gt("ends_at", from),
    supabase
      .from("space_bookings")
      .select(
        "id, kind, reason, starts_at, ends_at, created_by, by:people_public(name), places:space_booking_locations(location_id)",
      )
      .lt("starts_at", to)
      .gt("ends_at", from),
    access.editsAgenda
      ? supabase
          .from("calendar_notes")
          .select("id, body, starts_on, ends_on, created_by, by:people_public(name)")
          .lte("starts_on", last)
          .gte("ends_on", first)
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("locations")
      .select("id, name, archived_at")
      .order("sort_order")
      .order("name"),
    supabase
      .from("assignments")
      .select("event_id, position:positions(name), event:events!inner(starts_at)")
      .eq("person_id", person.id)
      .neq("status", "declined")
      .gte("event.starts_at", from)
      .lt("event.starts_at", to),
    supabase.from("event_guests").select("event_id").eq("person_id", person.id),
  ]);
  for (const result of [events, slots, bookings, notes, places, mine, guest]) {
    if (result.error) throw new Error(`Agenda: ${result.error.message}`);
  }

  const placeName = new Map((places.data ?? []).map((p) => [p.id, p.name]));
  const active = (places.data ?? []).filter((p) => p.archived_at === null);
  const namesOf = (ids: readonly string[]) =>
    ids.length > 1 && active.every((p) => ids.includes(p.id))
      ? copy.allPlaces
      : ids.map((id) => placeName.get(id) ?? "").join(", ");
  const span = (startsAt: Date, endsAt: Date) => ({
    startsAt,
    endsAt,
    firstDay: localDayKey(startsAt),
    lastDay: lastDayOf(startsAt, endsAt),
  });

  const lines: AgendaLine[] = (events.data ?? []).map((row) => {
    const highlights = highlightsOf(row);
    const preachers = highlights.message?.preachers.map((p) => p.personName) ?? [];
    const proposed = row.proposed_at !== null;
    const worship = row.category.is_worship;
    return {
      key: `event-${row.id}`,
      kind: proposed ? "proposal" : "event",
      id: row.id,
      title: (worship && highlights.message?.theme) || row.title,
      detail:
        [
          row.location?.name,
          preachers.length > 0 && t.event.messageWith(preachers.join(", ")),
          proposed && row.organizer?.name && copy.responsible(row.organizer.name),
        ]
          .filter(Boolean)
          .join(". ") || null,
      label:
        row.status === "cancelled"
          ? t.event.cancelled
          : proposed
            ? copy.kinds.proposal
            : row.visibility === "team" || row.visibility === "ministry"
              ? copy.privateEvent
              : null,
      ...span(new Date(row.starts_at), new Date(row.ends_at)),
      allDay: false,
      placeIds: row.location_id ? [row.location_id] : [],
      cancelled: row.status === "cancelled",
      fixed: row.fixed_schedule_id !== null,
      href: worship
        ? access.canManage
          ? `/gestao/sabado/${row.id}`
          : `/celebracoes/${row.id}`
        : `/calendario/${row.id}`,
    };
  });
  const seen = new Set((events.data ?? []).map((row) => row.id));
  for (const slot of slots.data ?? []) {
    if (!slot.id || !slot.starts_at || !slot.ends_at || seen.has(slot.id)) continue;
    lines.push({
      key: `reserved-${slot.id}`,
      kind: "reserved",
      id: slot.id,
      title: t.calendar.reserved,
      detail: slot.location_id ? (placeName.get(slot.location_id) ?? null) : null,
      label: copy.privateEvent,
      ...span(new Date(slot.starts_at), new Date(slot.ends_at)),
      allDay: false,
      placeIds: slot.location_id ? [slot.location_id] : [],
      cancelled: false,
      fixed: false,
      href: null,
    });
  }
  const bookingList = (bookings.data ?? []).map(
    (row): Booking => ({
      id: row.id,
      kind: row.kind,
      reason: row.reason,
      startsAt: new Date(row.starts_at),
      endsAt: new Date(row.ends_at),
      by: row.by?.name ?? null,
      placeIds: row.places.map((p) => p.location_id),
      mine: access.canManage || row.created_by === person.id,
    }),
  );
  for (const booking of bookingList) {
    lines.push({
      key: `booking-${booking.id}`,
      kind: booking.kind,
      id: booking.id,
      title: booking.reason,
      detail:
        [
          booking.kind === "restriction"
            ? copy.restrictedPlaces(namesOf(booking.placeIds))
            : namesOf(booking.placeIds),
          booking.by && copy.markedBy(booking.by),
        ]
          .filter(Boolean)
          .join(". ") || null,
      label: copy.kinds[booking.kind],
      ...span(booking.startsAt, booking.endsAt),
      allDay: booking.kind === "restriction",
      placeIds: booking.placeIds,
      cancelled: false,
      fixed: false,
      href: null,
    });
  }
  const noteList = (notes.data ?? []).map(
    (row): CalendarNote => ({
      id: row.id,
      body: row.body,
      firstDay: row.starts_on,
      lastDay: row.ends_on,
      by: row.by?.name ?? null,
      mine: access.isAdmin || row.created_by === person.id,
    }),
  );
  for (const note of noteList) {
    lines.push({
      key: `note-${note.id}`,
      kind: "note",
      id: note.id,
      title: note.body,
      detail: note.by && copy.noteOf(note.by),
      label: copy.leadersOnly,
      startsAt: atLocalDateTime(note.firstDay, "00:00") ?? new Date(from),
      endsAt: atLocalDateTime(note.lastDay, "23:59") ?? new Date(to),
      firstDay: note.firstDay,
      lastDay: note.lastDay,
      allDay: true,
      placeIds: [],
      cancelled: false,
      fixed: false,
      href: null,
    });
  }

  const parts = Map.groupBy(mine.data ?? [], (a) => a.event_id);
  const myPart = new Map(
    [...parts].map(([id, own]) => [
      id,
      [...new Set(own.map((a) => a.position.name))].join(", "),
    ]),
  );
  for (const { event_id } of guest.data ?? []) {
    if (!myPart.has(event_id)) myPart.set(event_id, copy.guest);
  }
  return {
    planner: access.editsAgenda,
    lines,
    places: active.map(({ id, name }) => ({ id, name })),
    bookings: bookingList,
    notes: noteList,
    myPart,
  };
}

/** The places in use, in their order. */
export async function loadPlaces(): Promise<Place[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("locations")
    .select("id, name")
    .is("archived_at", null)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Places: ${error.message}`);
  return data;
}

/** Leaders, for "Responsável" of a proposal. */
export async function loadLeaders(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ministry_members")
    .select("person:people_public(id, name)")
    .eq("is_leader", true);
  if (error) throw new Error(`Leaders: ${error.message}`);
  const byId = new Map(
    data.flatMap(({ person }) => (person?.id && person.name ? [[person.id, person.name] as const] : [])),
  );
  return [...byId]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
