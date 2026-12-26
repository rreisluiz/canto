import { describe, expect, it } from "vitest";
import { aboutParts, instagramAccount, mapHref, toSiteTexts } from "./site-texts";

describe("site texts", () => {
  const texts = toSiteTexts([
    { key: "about_1_title", body: "Quando começa" },
    { key: "about_1", body: " Às 10:00 " },
    { key: "about_2_title", body: "Sem texto" },
    { key: "unknown", body: "x" },
  ]);

  it("fills what is missing with nothing and ignores unknown keys", () => {
    expect(texts.slogan).toBe("");
    expect(texts).not.toHaveProperty("unknown");
  });
  it("shows only the parts that have a text", () => {
    expect(aboutParts(texts)).toEqual([{ title: "Quando começa", body: "Às 10:00" }]);
  });
  it("finds the way by link, by address, or not at all", () => {
    expect(mapHref({ address: "Rua A, 1", map_url: "https://maps.app/x" })).toBe("https://maps.app/x");
    expect(mapHref({ address: "Rua A, 1", map_url: "javascript:alert(1)" })).toContain("Rua%20A%2C%201");
    expect(mapHref({ address: "", map_url: "" })).toBeNull();
  });
  it("reads the Instagram account however it was written", () => {
    const account = { name: "@epopeiacomunidade", href: "https://www.instagram.com/epopeiacomunidade/" };
    for (const text of [
      "@epopeiacomunidade",
      " epopeiacomunidade ",
      "instagram.com/epopeiacomunidade",
      "https://www.instagram.com/epopeiacomunidade/?hl=pt",
    ])
      expect(instagramAccount(text)).toEqual(account);
  });
  it("makes no link of what isn't an account", () => {
    for (const text of ["", "@", "javascript:alert(1)", "https://evil.example/x", "duas palavras"])
      expect(instagramAccount(text)).toBeNull();
  });
});
