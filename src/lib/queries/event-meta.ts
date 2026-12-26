import "server-only";
import type { MeetingPerson } from "@/lib/queries/meeting";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What the event page shows around the program and the team. */
export type EventMeta = {
  organizer: string | null;
  notes: string | null;
  proposed: boolean;
  isPrivate: boolean;
  /** Who sees it, in words; null for a plain members' event. */
  privacy: string | null;
  guests: MeetingPerson[];
};

export async function loadEventMeta(id: string): Promise<EventMeta | null> {
  const supabase = await createClient();
  const [event, guests] = await Promise.all([
    supabase
      .from("events")
      .select(
        "notes, proposed_at, visibility, organizer:people_public!events_organizer_id_fkey(name), ministry:ministries!visibility_ministry_id(name)",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("event_guests")
      .select("person:people_public!event_guests_person_id_fkey(id, name, photo_path)")
      .eq("event_id", id),
  ]);
  if (event.error) throw new Error(`Event: ${event.error.message}`);
  if (guests.error) throw new Error(`Guests: ${guests.error.message}`);
  const row = event.data;
  if (!row) return null;
  const isPrivate = row.visibility === "team" || row.visibility === "ministry";
  return {
    organizer: row.organizer?.name ?? null,
    notes: row.notes,
    proposed: row.proposed_at !== null,
    isPrivate,
    privacy: isPrivate
      ? t.agendaApp.seenBy(row.visibility === "ministry" ? (row.ministry?.name ?? "") : null)
      : row.visibility === "public"
        ? t.agendaApp.seenByAll
        : null,
    guests: guests.data
      .flatMap(({ person }) =>
        person?.id && person.name
          ? [{ id: person.id, name: person.name, photoPath: person.photo_path }]
          : [],
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}
