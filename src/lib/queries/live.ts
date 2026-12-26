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

/** What was tapped on the live screen, as it travels: ids and ISO times. */
export type LiveTaps = {
  starts: [id: string, at: string][];
  adjustments: [id: string, change: { minutes: number | null; skipped: boolean; at: string }][];
};

export type LiveDay = {
  id: string;
  title: string;
  startsAt: Date;
  /** When the program begins for everybody; before it the team is arriving. */
  programStartsAt: Date;
  items: LiveItem[];
  taps: LiveTaps;
  /** I may tap "Começar o próximo" and adjust the times. */
  canRun: boolean;
};

/**
 * A database without the migration yet answers "no such table / function":
 * the screens then follow the planned times only.
 */
const notThereYet = (code: string | undefined) =>
  ["PGRST202", "PGRST205", "42P01", "42883"].includes(code ?? "");

/** The taps of one event. RLS: only its team reads them. */
export async function loadTaps(eventId: string): Promise<LiveTaps> {
  const supabase = await createClient();
  const [starts, adjustments] = await Promise.all([
    supabase
      .from("program_item_starts")
      .select("program_item_id, started_at, item:program_items!inner(event_id)")
      .eq("item.event_id", eventId),
    supabase
      .from("program_item_adjustments")
      .select("program_item_id, minutes, skipped, adjusted_at, item:program_items!inner(event_id)")
      .eq("item.event_id", eventId),
  ]);
  const error = starts.error ?? adjustments.error;
  if (error && !notThereYet(error.code)) throw new Error(`Live taps: ${error.message}`);
  return {
    starts: (starts.data ?? []).map((row) => [row.program_item_id, row.started_at]),
    adjustments: (adjustments.data ?? []).map((row) => [
      row.program_item_id,
      { minutes: row.minutes, skipped: row.skipped, at: row.adjusted_at },
    ]),
  };
}

/** The day for the live screens; null when it isn't mine to follow. */
export async function loadLiveDay(id: string): Promise<LiveDay | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [person, access] = await Promise.all([requirePerson(), getAccess()]);
  const supabase = await createClient();
  const [day, taps, run] = await Promise.all([
    loadDay(id, access),
    loadTaps(id),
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
    programStartsAt: event.programStartsAt,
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
    taps,
    canRun: run.data === true,
  };
}
