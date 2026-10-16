import { z } from "zod";
import type { SongLink } from "./types";

const songLink = z.object({
  label: z.string().trim().min(1),
  url: z.httpUrl(),
});

/**
 * The `songs.links` column (JSON) as a list of links. Entries without a label
 * or whose URL is not http(s) are dropped, so a `javascript:` link is never
 * rendered; anything that is not a list gives no links.
 */
export function parseSongLinks(json: unknown): SongLink[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((entry) => {
    const parsed = songLink.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

/** One song entry of a program item: a library song, or a free title like "(Instrumental)". */
export type ProgramSongUse = {
  freeTitle: string | null;
  /** The key for that day; null = the song's default key. */
  key: string | null;
  song: { title: string; defaultKey: string | null; links: readonly SongLink[] } | null;
};

/**
 * What a song entry shows on the day: its title (library song or free title),
 * the day's key or else the song's default key, and the library song's links
 * (referenced, never copied; a free title has none).
 */
export function songOfTheDay(use: ProgramSongUse): {
  title: string;
  key: string | null;
  links: readonly SongLink[];
} {
  return {
    title: use.song?.title ?? use.freeTitle ?? "",
    key: use.key ?? use.song?.defaultKey ?? null,
    links: use.song?.links ?? [],
  };
}

/**
 * The songs of one item for the program's detail line, in song order:
 * "Tu és (G) + Águas Purificadoras (A)". A song without a key shows its title only.
 */
export function songsLine(
  songs: readonly { position: number; title: string; key: string | null }[],
): string {
  return [...songs]
    .sort((a, b) => a.position - b.position)
    .map((song) => (song.key ? `${song.title} (${song.key})` : song.title))
    .join(" + ");
}
