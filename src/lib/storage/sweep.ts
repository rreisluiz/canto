import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Files whose attachment row is gone (Slice 7). Removing a song from a
// program, an item or an event deletes its attachment rows with it
// (cascade), but the database can't delete a file in Storage: those are
// left behind. The daily job removes them, with the secret key. A folder
// in the bucket "anexos" is named after its attachment's id. The other way
// round too: a file row whose upload never arrived (the page was closed
// while sending) is removed after an hour, so no chip opens nothing.

/** An upload still under way is younger than this. */
const UPLOAD_GRACE_MS = 60 * 60 * 1000;

/**
 * Removes the files of the bucket "anexos" that no attachment points to,
 * and the file attachments whose file never arrived; how many of both.
 */
export async function removeOrphanFiles(now: Date = new Date()): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const bucket = admin.storage.from("anexos");
  const folders: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list("", { limit: 1000, offset });
    if (error) throw new Error(`Orphan files: ${error.message}`);
    folders.push(...data.map((entry) => entry.name));
    if (data.length < 1000) break;
  }

  // Rows without their file: kind "file", older than the grace time, no folder.
  const { data: fileRows, error: rowsError } = await admin
    .from("attachments")
    .select("id")
    .eq("kind", "file")
    .lt("created_at", new Date(now.getTime() - UPLOAD_GRACE_MS).toISOString());
  if (rowsError) throw new Error(`Orphan files: ${rowsError.message}`);
  const present = new Set(folders);
  const missing = fileRows.map((row) => row.id).filter((id) => !present.has(id));
  if (missing.length > 0) {
    const { error: deleteError } = await admin.from("attachments").delete().in("id", missing);
    if (deleteError) throw new Error(`Orphan files: ${deleteError.message}`);
  }
  if (folders.length === 0) return missing.length;

  const { data: rows, error } = await admin.from("attachments").select("id").in("id", folders);
  if (error) throw new Error(`Orphan files: ${error.message}`);
  const used = new Set(rows.map((row) => row.id));
  // Only folders named like an attachment: never anything else that may be there.
  const orphans = folders.filter(
    (name) => !used.has(name) && /^[0-9a-f-]{36}$/.test(name),
  );

  const paths: string[] = [];
  for (const folder of orphans) {
    const { data, error: listError } = await bucket.list(folder);
    if (listError) throw new Error(`Orphan files: ${listError.message}`);
    paths.push(...data.map((file) => `${folder}/${file.name}`));
  }
  if (paths.length === 0) return missing.length;
  const { error: removeError } = await bucket.remove(paths);
  if (removeError) throw new Error(`Orphan files: ${removeError.message}`);
  return paths.length + missing.length;
}
