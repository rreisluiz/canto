import "server-only";
import { parseSongLinks, songMeta } from "@/lib/domain/songs";
import type { SongLink } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

/** A library song as the Repertório and the song picker list it. */
export type RepertoireSong = {
  id: string;
  title: string;
  artist: string | null;
  hymnalNumber: number | null;
  defaultKey: string | null;
  notes: string | null;
  links: SongLink[];
  /** "Diante do Trono · Hinário nº 234 · última vez 12 set · 6×" (`songMeta`). */
  meta: string;
};

/**
 * The songs matching a search (`search_songs`: title or artist without
 * accents, or the hymnal number), alphabetical; a blank search lists them
 * all. Archived songs only with `archived` ("Mostrar arquivadas"), and then
 * only them. RLS: members read the repertoire.
 */
export async function searchRepertoire(
  q: string,
  now: Date,
  archived = false,
): Promise<RepertoireSong[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_songs", { q, archived });
  if (error) throw new Error(`Songs: ${error.message}`);
  // The generated types call every column of a SQL function non-null.
  return data.map((row): RepertoireSong => {
    const artist: string | null = row.artist ?? null;
    const hymnalNumber: number | null = row.hymnal_number ?? null;
    const lastSungAt: string | null = row.last_sung_at ?? null;
    return {
      id: row.id,
      title: row.title,
      artist,
      hymnalNumber,
      defaultKey: row.default_key ?? null,
      notes: row.notes ?? null,
      links: parseSongLinks(row.links),
      meta: songMeta(
        {
          artist,
          hymnalNumber,
          lastSungAt: lastSungAt ? new Date(lastSungAt) : null,
          timesSung: Number(row.times_sung),
        },
        now,
      ),
    };
  });
}
