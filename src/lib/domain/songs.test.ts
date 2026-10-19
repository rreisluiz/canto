import { describe, it, expect } from "vitest";
import {
  hasSongTitled,
  parseSongForm,
  parseSongLinks,
  songMeta,
  songOfTheDay,
  songsLine,
  songUsage,
  type SongFormValues,
} from "./songs";

describe("parseSongLinks", () => {
  it("reads the links of a seeded song", () => {
    expect(
      parseSongLinks([
        { label: "Cifra", url: "https://example.com/cifra/sede" },
        { label: "YouTube", url: "https://example.com/youtube/sede" },
      ]),
    ).toEqual([
      { label: "Cifra", url: "https://example.com/cifra/sede" },
      { label: "YouTube", url: "https://example.com/youtube/sede" },
    ]);
  });

  it("drops links that are not http(s), so they can never run code", () => {
    expect(
      parseSongLinks([
        { label: "Cifra", url: "javascript:alert(1)" },
        { label: "Drive", url: "ftp://example.com/file" },
        { label: "Spotify", url: "http://example.com/spotify" },
      ]),
    ).toEqual([{ label: "Spotify", url: "http://example.com/spotify" }]);
  });

  it("drops entries without a label or a valid URL", () => {
    expect(
      parseSongLinks([
        { label: "  ", url: "https://example.com" },
        { label: "Cifra", url: "not a url" },
        { url: "https://example.com" },
        "https://example.com",
        null,
      ]),
    ).toEqual([]);
  });

  it("gives no links for anything that is not a list", () => {
    expect(parseSongLinks(null)).toEqual([]);
    expect(parseSongLinks({ label: "Cifra", url: "https://example.com" })).toEqual([]);
    expect(parseSongLinks("[]")).toEqual([]);
  });

  it("gives no links for an empty list", () => {
    expect(parseSongLinks([])).toEqual([]);
  });
});

describe("songOfTheDay", () => {
  const sede = {
    title: "Sede",
    defaultKey: "D",
    links: [{ label: "Cifra", url: "https://example.com/cifra/sede" }],
  };

  it("uses the day's key when there is one", () => {
    // 24 Oct: Sede in C, the library key is D
    expect(songOfTheDay({ freeTitle: null, key: "C", song: sede })).toEqual({
      title: "Sede",
      key: "C",
      links: sede.links,
    });
  });

  it("falls back to the song's default key", () => {
    expect(songOfTheDay({ freeTitle: null, key: null, song: sede }).key).toBe("D");
  });

  it("shows a free title with no links", () => {
    expect(songOfTheDay({ freeTitle: "(Instrumental)", key: null, song: null })).toEqual({
      title: "(Instrumental)",
      key: null,
      links: [],
    });
  });

  it("keeps a key set for a free title", () => {
    expect(songOfTheDay({ freeTitle: "Música do convidado", key: "F", song: null }).key).toBe("F");
  });
});

describe("songsLine", () => {
  it("shows one song with its key", () => {
    expect(songsLine([{ position: 1, title: "Sede", key: "D" }])).toBe("Sede (D)");
  });

  it("joins a medley of 2 songs in song order, each with its own key", () => {
    expect(
      songsLine([
        { position: 2, title: "Águas Purificadoras", key: "A" },
        { position: 1, title: "Tu és", key: "G" },
      ]),
    ).toBe("Tu és (G) + Águas Purificadoras (A)");
  });

  it("shows a song without a key by its title only", () => {
    expect(songsLine([{ position: 1, title: "(Instrumental)", key: null }])).toBe("(Instrumental)");
  });

  it("gives an empty string for an item without songs", () => {
    expect(songsLine([])).toBe("");
  });
});

// 18 Oct 2026, a Sunday afternoon in São Paulo.
const now = new Date("2026-10-18T15:00:00-03:00");

describe("songUsage", () => {
  it("says when it was last sung and how many times", () => {
    const lastSungAt = new Date("2026-09-12T10:09:00-03:00");
    expect(songUsage({ lastSungAt, timesSung: 6 }, now)).toBe("última vez 12 set · 6×");
  });

  it("adds the year when it was last sung in another year", () => {
    const lastSungAt = new Date("2025-12-27T10:09:00-03:00");
    expect(songUsage({ lastSungAt, timesSung: 1 }, now)).toBe("última vez 27 dez 2025 · 1×");
  });

  it("uses the São Paulo day: Saturday 21:30 is still Saturday", () => {
    // 21:30 in São Paulo is already Sunday 00:30 in UTC.
    const lastSungAt = new Date("2026-10-17T21:30:00-03:00");
    expect(songUsage({ lastSungAt, timesSung: 2 }, now)).toBe("última vez 17 out · 2×");
  });

  it("says a song never sung is new", () => {
    expect(songUsage({ lastSungAt: null, timesSung: 0 }, now)).toBe("nunca cantada");
  });
});

describe("songMeta", () => {
  it("joins artist, hymnal number and usage", () => {
    expect(
      songMeta(
        {
          artist: "Diante do Trono",
          hymnalNumber: 234,
          lastSungAt: new Date("2026-09-12T10:09:00-03:00"),
          timesSung: 6,
        },
        now,
      ),
    ).toBe("Diante do Trono · Hinário nº 234 · última vez 12 set · 6×");
  });

  it("skips what is not set", () => {
    expect(songMeta({ artist: null, hymnalNumber: 234, lastSungAt: null, timesSung: 0 }, now)).toBe(
      "Hinário nº 234 · nunca cantada",
    );
    expect(songMeta({ artist: null, hymnalNumber: null, lastSungAt: null, timesSung: 0 }, now)).toBe(
      "nunca cantada",
    );
  });
});

describe("hasSongTitled", () => {
  const songs = [{ title: "Águas Purificadoras" }, { title: "Tu és" }];

  it("finds the same title without accents, case or extra spaces", () => {
    expect(hasSongTitled(songs, "aguas  purificadoras ")).toBe(true);
    expect(hasSongTitled(songs, "TU ES")).toBe(true);
  });

  it("does not count a title that only contains the search", () => {
    expect(hasSongTitled(songs, "aguas")).toBe(false);
  });

  it("is false for no songs or a blank search", () => {
    expect(hasSongTitled([], "Tu és")).toBe(false);
    expect(hasSongTitled(songs, "   ")).toBe(false);
  });
});

describe("parseSongForm", () => {
  const empty: SongFormValues = {
    title: "",
    artist: "",
    hymnalNumber: "",
    defaultKey: "",
    links: [],
    notes: "",
  };

  it("cleans a full song", () => {
    expect(
      parseSongForm({
        title: "  Águas Purificadoras ",
        artist: "Diante do Trono",
        hymnalNumber: "",
        defaultKey: " A ",
        links: [
          { label: "Cifra", url: "https://example.com/cifra/aguas" },
          { label: "YouTube", url: "www.youtube.com/watch?v=1" },
        ],
        notes: "Entrada só com teclado.",
      }),
    ).toEqual({
      status: "ok",
      song: {
        title: "Águas Purificadoras",
        artist: "Diante do Trono",
        hymnalNumber: null,
        defaultKey: "A",
        links: [
          { label: "Cifra", url: "https://example.com/cifra/aguas" },
          { label: "YouTube", url: "https://www.youtube.com/watch?v=1" },
        ],
        notes: "Entrada só com teclado.",
      },
    });
  });

  it("needs only a title (quick-create), the rest becomes null", () => {
    expect(parseSongForm({ ...empty, title: "Nova canção" })).toEqual({
      status: "ok",
      song: {
        title: "Nova canção",
        artist: null,
        hymnalNumber: null,
        defaultKey: null,
        links: [],
        notes: null,
      },
    });
  });

  it("refuses a blank title", () => {
    expect(parseSongForm({ ...empty, title: "   " })).toEqual({
      status: "invalid",
      problems: [{ field: "title" }],
    });
  });

  it("reads a hymnal number and refuses anything but a whole number from 1", () => {
    const parsed = parseSongForm({ ...empty, title: "Sobre as águas", hymnalNumber: " 234 " });
    expect(parsed.status === "ok" && parsed.song.hymnalNumber).toBe(234);
    for (const hymnalNumber of ["0", "-3", "12a", "1.5", "12345"]) {
      expect(parseSongForm({ ...empty, title: "Hino", hymnalNumber })).toEqual({
        status: "invalid",
        problems: [{ field: "hymnalNumber" }],
      });
    }
  });

  it("drops empty link rows and names each bad row", () => {
    expect(
      parseSongForm({
        ...empty,
        title: "Tu és",
        links: [
          { label: "", url: "" },
          { label: "", url: "https://example.com" },
          { label: "Cifra", url: "  " },
          { label: "Drive", url: "javascript:alert(1)" },
          { label: "Spotify", url: "ftp://example.com/file" },
        ],
      }),
    ).toEqual({
      status: "invalid",
      problems: [
        { field: "link", index: 1, problem: "missingLabel" },
        { field: "link", index: 2, problem: "missingUrl" },
        { field: "link", index: 3, problem: "badUrl" },
        { field: "link", index: 4, problem: "badUrl" },
      ],
    });
  });
});
