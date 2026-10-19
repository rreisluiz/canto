import "server-only";
import { createClient } from "@/lib/supabase/server";

/** One comment as the list shows it; a removed one keeps its place, without its text. */
export type EventComment = {
  id: string;
  personId: string;
  personName: string;
  photoPath: string | null;
  body: string;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
};

/** An event's comments, oldest first (newest last). RLS: members who see the event. */
export async function loadComments(eventId: string): Promise<EventComment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("id, person_id, body, created_at, edited_at, deleted_at, person:people_public(name, photo_path)")
    .eq("event_id", eventId)
    .order("created_at");
  if (error) throw new Error(`Comments: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    personId: row.person_id,
    personName: row.person?.name ?? "",
    photoPath: row.person?.photo_path ?? null,
    body: row.body,
    createdAt: new Date(row.created_at),
    editedAt: row.edited_at ? new Date(row.edited_at) : null,
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
  }));
}
