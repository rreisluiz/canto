import "server-only";
import { z } from "zod";
import { loadDay } from "@/components/saturday/loadDay";
import { getAccess, requirePerson } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** One item as the live screens show it. */
export type LiveItem = {
  id: string;
  position: number;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  effectiveEndsAt: Date;
  people: string;
  songs: { id: string; title: string; key: string | null }[];
  notes: { id: string; from: string | null; body: string }[];
};

/** When items really started: [item id, ISO time]. */
export type LiveStarts = [string, string][];

export type LiveDay = {
  id: string;
  title: string;
  startsAt: Date;
  items: LiveItem[];
  starts: LiveStarts;
  /** I may tap "Começar o próximo". */
  canRun: boolean;
};

/**
 * A database without the migration yet answers "no such table / function":
 * the screens then follow the planned times only.
 */
const notThereYet = (code: string | undefined) =>
  ["PGRST202", "PGRST205", "42P01", "42883"].includes(code ?? "");

/** The taps of one event. RLS: only its team reads them. */
export async function loadStarts(eventId: string): Promise<LiveStarts> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("program_item_starts")
    .select("program_item_id, started_at, item:program_items!inner(event_id)")
    .eq("item.event_id", eventId);
  if (error) {
    if (notThereYet(error.code)) return [];
    throw new Error(`Program starts: ${error.message}`);
  }
  return data.map((row) => [row.program_item_id, row.started_at]);
}

/** The day for the live screens; null when it isn't mine to follow. */
export async function loadLiveDay(id: string): Promise<LiveDay | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [person, access] = await Promise.all([requirePerson(), getAccess()]);
  const supabase = await createClient();
  const [day, starts, run] = await Promise.all([
    loadDay(id, access),
    loadStarts(id),
    supabase.rpc("can_run_program", { e: id }),
  ]);
  if (!day || day.data.event.status === "cancelled") return null;
  if (run.error && !notThereYet(run.error.code)) throw new Error(`Live: ${run.error.message}`);
  const serves = day.teams.some((team) =>
    team.rows.some((row) =>
      row.assignments.some((a) => a.personId === person.id && a.status !== "declined"),
    ),
  );
  if (!access.canManage && !serves) return null;
  const { event, items, lines } = day.data;
  return {
    id,
    title: lines.theme ?? event.title,
    startsAt: event.startsAt,
    items: items.map((item) => ({
      id: item.id,
      position: item.position,
      title: item.title,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      effectiveEndsAt: item.effectiveEndsAt,
      people: [...new Set(item.people.map((p) => p.personName))].join(", "),
      songs: item.songs.map(({ id: songId, title, key }) => ({ id: songId, title, key })),
      notes: item.notes.map((note) => ({ id: note.id, from: note.ministryName, body: note.body })),
    })),
    starts,
    canRun: run.data === true,
  };
}
