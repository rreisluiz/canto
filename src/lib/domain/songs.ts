import { z } from "zod";
import { searchKey } from "./people";
import { formatShortDate } from "./time";
import type { SongLink } from "./types";
import { t } from "@/i18n/pt-BR";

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

/** What lists show about a library song, besides its title (`search_songs`). */
export type SongSummary = {
  artist: string | null;
  hymnalNumber: number | null;
  /** The last scheduled event that already started with this song; null = never. */
  lastSungAt: Date | null;
  timesSung: number;
};

/**
 * How much a song is used: "última vez 12 set · 6×", with the year when it
 * was another year, or "nunca cantada".
 */
export function songUsage(song: Pick<SongSummary, "lastSungAt" | "timesSung">, now: Date): string {
  if (!song.lastSungAt || song.timesSung === 0) return t.songs.neverSung;
  return t.songs.usage(formatShortDate(song.lastSungAt, now), song.timesSung);
}

/**
 * A song's detail line in the Repertório and the picker, skipping what is
 * not set: "Diante do Trono · Hinário nº 234 · última vez 12 set · 6×".
 */
export function songMeta(song: SongSummary, now: Date): string {
  return [
    song.artist,
    song.hymnalNumber !== null && t.songs.hymnal(song.hymnalNumber),
    songUsage(song, now),
  ]
    .filter(Boolean)
    .join(" · ");
}

const titleKey = (title: string) => searchKey(title).replace(/\s+/g, " ");

/**
 * Whether one of these songs already has this exact title, ignoring
 * accents, case and spaces ("aguas  purificadoras" = "Águas Purificadoras"):
 * then the picker doesn't offer to add it to the repertoire again.
 */
export function hasSongTitled(songs: readonly { title: string }[], title: string): boolean {
  const key = titleKey(title);
  return key !== "" && songs.some((song) => titleKey(song.title) === key);
}

/** The song form as typed (Repertório: "Nova música" and "Editar"). */
export type SongFormValues = {
  title: string;
  artist: string;
  hymnalNumber: string;
  defaultKey: string;
  links: { label: string; url: string }[];
  notes: string;
};

/** A library song ready to save into `songs`. */
export type SongFields = {
  title: string;
  artist: string | null;
  hymnalNumber: number | null;
  defaultKey: string | null;
  links: SongLink[];
  notes: string | null;
};

/** What is wrong with a song form, field by field (a link by its row). */
export type SongFormProblem =
  | { field: "title" }
  | { field: "hymnalNumber" }
  | { field: "link"; index: number; problem: "missingLabel" | "missingUrl" | "badUrl" };

const httpUrl = z.httpUrl();
const orNull = (text: string) => text.trim() || null;

/**
 * Checks and cleans a song form: the title is required; empty fields become
 * null; the hymnal number is a whole number from 1; a link row needs both a
 * label and an http(s) URL ("https://" is added when no scheme is typed),
 * and an empty row is dropped.
 */
export function parseSongForm(
  values: SongFormValues,
): { status: "ok"; song: SongFields } | { status: "invalid"; problems: SongFormProblem[] } {
  const problems: SongFormProblem[] = [];

  const title = values.title.trim();
  if (!title) problems.push({ field: "title" });

  const number = values.hymnalNumber.trim();
  const hymnalNumber = number === "" ? null : /^\d{1,4}$/.test(number) ? Number(number) : NaN;
  if (hymnalNumber !== null && !(hymnalNumber >= 1)) problems.push({ field: "hymnalNumber" });

  const links: SongLink[] = [];
  for (const [index, row] of values.links.entries()) {
    const label = row.label.trim();
    const typed = row.url.trim();
    const url = typed.includes("://") ? typed : `https://${typed}`;
    if (!label && !typed) continue;
    if (!label) problems.push({ field: "link", index, problem: "missingLabel" });
    else if (!typed) problems.push({ field: "link", index, problem: "missingUrl" });
    else if (!httpUrl.safeParse(url).success) problems.push({ field: "link", index, problem: "badUrl" });
    else links.push({ label, url });
  }

  if (problems.length > 0) return { status: "invalid", problems };
  return {
    status: "ok",
    song: {
      title,
      artist: orNull(values.artist),
      hymnalNumber,
      defaultKey: orNull(values.defaultKey),
      links,
      notes: orNull(values.notes),
    },
  };
}
