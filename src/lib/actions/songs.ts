"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAccess } from "@/lib/auth";
import { moveInOrder } from "@/lib/domain/program";
import { parseSongForm, type SongFormProblem, type SongFormValues } from "@/lib/domain/songs";
import { searchRepertoire, type RepertoireSong } from "@/lib/queries/repertoire";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/i18n/pt-BR";

/** What a song change answers; on "ok" the page has already re-rendered. */
export type SongActionResult = { status: "ok" } | { status: "error"; message: string };

/** "Guardar" of the Repertório's song form. */
export type SaveSongResult =
  | { status: "ok"; id: string }
  | { status: "invalid"; problems: SongFormProblem[] }
  | { status: "error"; message: string };

/** What the picker adds: a library song, a new one (title only) or an avulsa. */
export type SongChoice =
  | { kind: "library"; songId: string }
  | { kind: "new"; title: string }
  | { kind: "free"; title: string };

const title = z.string().trim().min(1).max(120);
const dayKey = z.string().trim().max(12);
const dayNotes = z.string().trim().max(300);
const songForm = z.object({
  songId: z.uuid().nullable(),
  title: z.string().max(120),
  artist: z.string().max(120),
  hymnalNumber: z.string().max(8),
  defaultKey: z.string().max(12),
  links: z.array(z.object({ label: z.string().max(40), url: z.string().max(500) })).max(10),
  notes: z.string().max(1000),
});
const addInput = z.object({
  itemId: z.uuid(),
  choice: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("library"), songId: z.uuid() }),
    z.object({ kind: z.literal("new"), title }),
    z.object({ kind: z.literal("free"), title }),
  ]),
  key: dayKey,
  notes: dayNotes,
});
const useInput = z.object({ itemId: z.uuid(), useId: z.uuid(), key: dayKey, notes: dayNotes });
const useRef = z.object({ itemId: z.uuid(), useId: z.uuid() });
const moveInput = useRef.extend({ direction: z.enum(["up", "down"]) });

const error = (message: string) => ({ status: "error", message }) as const;
const failed = error(t.songPicker.errors.generic);
const ok = (): SongActionResult => {
  refresh();
  return { status: "ok" };
};
const orNull = (text: string) => text || null;

/**
 * The picker's search: the matching songs with "última vez" and "×N"
 * (`search_songs`, accents ignored). Null when the search failed. Reads
 * only, so no refresh.
 */
export async function searchSongs(q: string): Promise<RepertoireSong[] | null> {
  const parsed = z.string().max(120).safeParse(q);
  if (!parsed.success) return null;
  await getAccess(); // a person, or the redirect to /entrar
  try {
    return await searchRepertoire(parsed.data, new Date());
  } catch {
    return null;
  }
}

/**
 * "Nova música" and "Editar" in the Repertório: Louvor leaders and admin
 * (`can_edit_worship`; RLS too). An edit changes the song in every program
 * that uses it, since programs link to it.
 */
export async function saveSong(
  raw: { songId: string | null } & SongFormValues,
): Promise<SaveSongResult> {
  const input = songForm.safeParse(raw);
  if (!input.success) return error(t.repertoire.errors.generic);
  const access = await getAccess();
  if (!access.editsWorship) return error(t.repertoire.errors.notAllowed);

  const parsed = parseSongForm(input.data);
  if (parsed.status === "invalid") return parsed;
  const { song } = parsed;
  const fields = {
    title: song.title,
    artist: song.artist,
    hymnal_number: song.hymnalNumber,
    default_key: song.defaultKey,
    links: song.links,
    notes: song.notes,
  };

  const supabase = await createClient();
  const { songId } = input.data;
  if (songId) {
    const { data: updated, error: saveError } = await supabase
      .from("songs")
      .update(fields)
      .eq("id", songId)
      .select("id");
    if (saveError || updated.length === 0) return error(t.repertoire.errors.generic);
    refresh();
    return { status: "ok", id: songId };
  }
  // The id is made here, so the insert needs no RETURNING.
  const id = crypto.randomUUID();
  const { error: insertError } = await supabase.from("songs").insert({ ...fields, id });
  if (insertError) return error(t.repertoire.errors.generic);
  refresh();
  return { status: "ok", id };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * The program item whose songs I'm changing, with its songs' ids in order,
 * or the error to show: Louvor leaders and admin pick the songs of any
 * program (`can_edit_worship`; RLS too), and a cancelled event's songs stay.
 */
async function editableSongs(
  itemId: string,
): Promise<{ supabase: Supabase; useIds: string[] } | { error: SongActionResult }> {
  const supabase = await createClient();
  const [access, { data: item, error: loadError }] = await Promise.all([
    getAccess(),
    supabase
      .from("program_items")
      .select("id, event:events(status), songs:program_item_songs(id, position, created_at)")
      .eq("id", itemId)
      .maybeSingle(),
  ]);
  if (!access.editsWorship) return { error: error(t.songPicker.errors.notAllowed) };
  if (loadError || !item) return { error: failed };
  if (item.event.status === "cancelled") return { error: error(t.songPicker.errors.cancelled) };
  const useIds = [...item.songs]
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
    .map((use) => use.id);
  return { supabase, useIds };
}

/**
 * "Adicionar ao …": one song at the end of the item's songs (a medley grows
 * in the order they are added), with the day's key and note. A new song is
 * created in the repertoire first, title only; an avulsa stays only on
 * this day.
 */
export async function addSongToItem(raw: {
  itemId: string;
  choice: SongChoice;
  key: string;
  notes: string;
}): Promise<SongActionResult> {
  const input = addInput.safeParse(raw);
  if (!input.success) return failed;
  const { itemId, choice, key, notes } = input.data;

  const editable = await editableSongs(itemId);
  if ("error" in editable) return editable.error;
  const { supabase, useIds } = editable;

  let songId: string | null = null;
  if (choice.kind === "library") songId = choice.songId;
  if (choice.kind === "new") {
    songId = crypto.randomUUID();
    const { error: songError } = await supabase
      .from("songs")
      .insert({ id: songId, title: choice.title });
    if (songError) return failed;
  }

  const { error: insertError } = await supabase.from("program_item_songs").insert({
    program_item_id: itemId,
    song_id: songId,
    free_title: choice.kind === "free" ? choice.title : null,
    position: useIds.length + 1,
    key: orNull(key),
    notes: orNull(notes),
  });
  if (insertError) return failed;
  return ok();
}

/** "Guardar" on a song already in the item: the day's key and note. */
export async function updateSongUse(raw: {
  itemId: string;
  useId: string;
  key: string;
  notes: string;
}): Promise<SongActionResult> {
  const input = useInput.safeParse(raw);
  if (!input.success) return failed;
  const { itemId, useId, key, notes } = input.data;

  const editable = await editableSongs(itemId);
  if ("error" in editable) return editable.error;
  const { data: updated, error: saveError } = await editable.supabase
    .from("program_item_songs")
    .update({ key: orNull(key), notes: orNull(notes) })
    .eq("id", useId)
    .eq("program_item_id", itemId)
    .select("id");
  if (saveError || updated.length === 0) return failed;
  return ok();
}

/** "Remover desta programação": the song leaves this item; the repertoire keeps it. */
export async function removeSongUse(raw: {
  itemId: string;
  useId: string;
}): Promise<SongActionResult> {
  const input = useRef.safeParse(raw);
  if (!input.success) return failed;
  const { itemId, useId } = input.data;

  const editable = await editableSongs(itemId);
  if ("error" in editable) return editable.error;
  const { data: removed, error: removeError } = await editable.supabase
    .from("program_item_songs")
    .delete()
    .eq("id", useId)
    .eq("program_item_id", itemId)
    .select("id");
  if (removeError || removed.length === 0) return failed;
  return ok();
}

/** ↑ ↓ in a medley: swaps a song with its neighbour (`set_song_order`). */
export async function moveSongUse(raw: {
  itemId: string;
  useId: string;
  direction: "up" | "down";
}): Promise<SongActionResult> {
  const input = moveInput.safeParse(raw);
  if (!input.success) return failed;
  const { itemId, useId, direction } = input.data;

  const editable = await editableSongs(itemId);
  if ("error" in editable) return editable.error;
  const order = moveInOrder(editable.useIds, useId, direction);
  if (!order) return ok(); // already first or last
  const { error: orderError } = await editable.supabase.rpc("set_song_order", {
    item: itemId,
    ids: order,
  });
  if (orderError) return failed;
  return ok();
}

/**
 * "Guardar no repertório" on an avulsa (Slice 2 leftover, Step 4.6): the
 * song is created in the repertoire with that title and this use points to
 * it from now on (the day's key and note stay). Louvor leaders and admin.
 */
export async function saveFreeSongToLibrary(raw: {
  itemId: string;
  useId: string;
}): Promise<SongActionResult> {
  const input = useRef.safeParse(raw);
  if (!input.success) return failed;
  const { itemId, useId } = input.data;

  const editable = await editableSongs(itemId);
  if ("error" in editable) return editable.error;
  const { supabase } = editable;
  const { data: use, error: readError } = await supabase
    .from("program_item_songs")
    .select("free_title, song_id")
    .eq("id", useId)
    .eq("program_item_id", itemId)
    .maybeSingle();
  if (readError || !use?.free_title || use.song_id) return failed;

  const songId = crypto.randomUUID();
  const { error: songError } = await supabase
    .from("songs")
    .insert({ id: songId, title: use.free_title });
  if (songError) return failed;
  const { data: moved, error: moveError } = await supabase
    .from("program_item_songs")
    .update({ song_id: songId, free_title: null })
    .eq("id", useId)
    .select("id");
  if (moveError || moved.length === 0) return failed;
  // Its files move with it (CLAUDE.md): from this day to the new song,
  // where every program will see them (members, like the repertoire).
  const { error: filesError } = await supabase
    .from("attachments")
    .update({ song_id: songId, program_item_song_id: null, visibility: "members" })
    .eq("program_item_song_id", useId);
  if (filesError) return failed;
  return ok();
}

/**
 * "Arquivar música" / "Desarquivar" (Step 4.6): an archived song leaves the
 * picker and the search, and stays in the programs that used it. Louvor
 * leaders and admin (RLS too).
 */
export async function setSongArchived(raw: {
  songId: string;
  archived: boolean;
}): Promise<SongActionResult> {
  const input = z.object({ songId: z.uuid(), archived: z.boolean() }).safeParse(raw);
  if (!input.success) return failed;
  const access = await getAccess();
  if (!access.editsWorship) return error(t.repertoire.errors.notAllowed);

  const supabase = await createClient();
  const { data: updated, error: saveError } = await supabase
    .from("songs")
    .update({ archived_at: input.data.archived ? new Date().toISOString() : null })
    .eq("id", input.data.songId)
    .select("id");
  if (saveError || updated.length === 0) return error(t.repertoire.errors.generic);
  return ok();
}
