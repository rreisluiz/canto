import "server-only";
import type { Access } from "@/lib/domain/access";
import {
  canDeleteEvent,
  scopeDeleteVerdict,
  type DeleteVerdict,
  type DeletionCounts,
} from "@/lib/domain/deletion";
import { selectScope } from "@/lib/domain/series";
import type { EditScope } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

/** What "Excluir" asks for one scope: who may, and what goes with it. */
export type DeletionScope = {
  ids: string[];
  verdict: DeleteVerdict;
  counts: DeletionCounts;
};

export type DeletionData = {
  event: { id: string; title: string; startsAt: Date; endsAt: Date; fixed: boolean };
  this: DeletionScope;
  /** "Este e os seguintes" when the event is in a series with later events; else null. */
  following: DeletionScope | null;
};

const answered = (statuses: readonly { status: string }[]) =>
  statuses.filter((a) => a.status !== "pending").length;

/**
 * An event's delete question for me, or null when I can't see it: for "Só
 * este evento" and, in a series, "Este e os seguintes", the events it
 * reaches, my verdict (`canDeleteEvent` on each, `scopeDeleteVerdict`) and
 * what goes with them (program items, songs used, escalas, answered ones,
 * guests). RLS shows leaders and admin every item and escala.
 */
export async function loadDeletion(
  eventId: string,
  access: Pick<Access, "personId" | "isAdmin">,
  now: Date,
): Promise<DeletionData | null> {
  const supabase = await createClient();
  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, starts_at, ends_at, series_id, fixed_schedule_id")
    .eq("id", eventId)
    .maybeSingle();
  if (error) throw new Error(`Deletion: ${error.message}`);
  if (!event) return null;

  const { data: rows, error: rowsError } = await supabase
    .from("events")
    .select(
      "id, starts_at, series_id, organizer_id, fixed_schedule_id, items:program_items(id, songs:program_item_songs(id)), assignments(status), guests:event_guests(person_id)",
    )
    .or(event.series_id ? `id.eq.${event.id},series_id.eq.${event.series_id}` : `id.eq.${event.id}`)
    .order("starts_at");
  if (rowsError) throw new Error(`Deletion: ${rowsError.message}`);
  const series = rows.map((row) => ({
    id: row.id,
    seriesId: row.series_id,
    startsAt: new Date(row.starts_at),
    verdict: canDeleteEvent(
      access,
      {
        organizerId: row.organizer_id,
        startsAt: new Date(row.starts_at),
        fixed: row.fixed_schedule_id !== null,
      },
      answered(row.assignments),
      now,
    ),
    counts: {
      events: 1,
      items: row.items.length,
      songs: row.items.reduce((sum, item) => sum + item.songs.length, 0),
      assignments: row.assignments.length,
      answered: answered(row.assignments),
      guests: row.guests.length,
    },
  }));

  const scopeOf = (scope: EditScope): DeletionScope => {
    const events = selectScope(series, eventId, scope);
    return {
      ids: events.map((e) => e.id),
      verdict: scopeDeleteVerdict(events.map((e) => e.verdict)),
      counts: events.reduce(
        (sum, e) => ({
          events: sum.events + 1,
          items: sum.items + e.counts.items,
          songs: sum.songs + e.counts.songs,
          assignments: sum.assignments + e.counts.assignments,
          answered: sum.answered + e.counts.answered,
          guests: sum.guests + e.counts.guests,
        }),
        { events: 0, items: 0, songs: 0, assignments: 0, answered: 0, guests: 0 },
      ),
    };
  };
  const following = scopeOf("following");
  return {
    event: {
      id: event.id,
      title: event.title,
      startsAt: new Date(event.starts_at),
      endsAt: new Date(event.ends_at),
      fixed: event.fixed_schedule_id !== null,
    },
    this: scopeOf("this"),
    following: following.ids.length > 1 ? following : null,
  };
}
