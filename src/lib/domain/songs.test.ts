import { describe, it, expect } from "vitest";
import { parseSongLinks, songOfTheDay, songsLine } from "./songs";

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
