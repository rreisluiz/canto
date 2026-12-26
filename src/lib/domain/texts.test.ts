import { describe, expect, it } from "vitest";
import { freeSlug, renderText, shareQuotes, slugify, textChecks, textState } from "./texts";

describe("the address of a text", () => {
  it("has no accents, spaces or signs", () => {
    expect(slugify("O silêncio também ora")).toBe("o-silencio-tambem-ora");
    expect(slugify("  Quem é Jesus? ")).toBe("quem-e-jesus");
    expect(slugify("!!!")).toBe("texto");
  });
  it("stays under 60 characters without cutting a word", () => {
    const slug = slugify("Uma palavra depois da outra ".repeat(5));
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });
  it("adds a number when it is taken", () => {
    expect(freeSlug("recomecos", [])).toBe("recomecos");
    expect(freeSlug("recomecos", ["recomecos", "recomecos-2"])).toBe("recomecos-3");
  });
});

describe("textState", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const later = new Date("2026-12-27T12:00:00Z");
  it("published with a future date is scheduled", () => {
    expect(textState({ status: "published", publishAt: later }, now)).toBe("scheduled");
    expect(textState({ status: "published", publishAt: now }, now)).toBe("published");
    expect(textState({ status: "review", publishAt: later }, now)).toBe("review");
  });
});

describe("the body", () => {
  it("shows a highlighted sentence as a quote and escapes HTML", () => {
    const html = renderText("Olá **mundo**\n\n> Uma <b>frase</b>");
    expect(html).toContain("<strong>mundo</strong>");
    expect(html).toContain("<blockquote>Uma &lt;b&gt;frase&lt;/b&gt;</blockquote>");
  });
  it("offers the chosen sentence first, once each, and only short ones", () => {
    expect(
      shareQuotes({ quote: "Uma frase", body: "> Uma frase\n\n> Outra", summary: "x".repeat(200) }),
    ).toEqual(["Uma frase", "Outra"]);
  });
});

describe("textChecks", () => {
  const text = { title: "T", summary: "S", body: "B", imagePath: null, imageAlt: "", authorAllows: true };
  const blocked = (t: typeof text | (Omit<typeof text, "imagePath"> & { imagePath: string })) =>
    textChecks(t).filter((c) => !c.ok && c.blocks).map((c) => c.check);
  it("asks for title, summary, body, and the image's description", () => {
    expect(blocked(text)).toEqual([]);
    expect(blocked({ ...text, title: " ", imagePath: "a.jpg" })).toEqual(["title", "alt"]);
  });
  it("without the author's permission it only warns", () => {
    expect(blocked({ ...text, authorAllows: false })).toEqual([]);
    expect(textChecks({ ...text, authorAllows: false })[0].ok).toBe(false);
  });
});
