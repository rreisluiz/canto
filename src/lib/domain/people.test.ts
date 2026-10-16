import { describe, it, expect } from "vitest";
import { firstName, joinNames } from "./people";

describe("firstName", () => {
  it("takes the first word of a full name", () => {
    expect(firstName("Ana Lúcia Souza")).toBe("Ana");
  });

  it("keeps a single name as it is", () => {
    expect(firstName("Kadu")).toBe("Kadu");
  });

  it("ignores extra spaces around and between words", () => {
    expect(firstName("  Beatriz   Lima ")).toBe("Beatriz");
  });

  it("returns an empty string for a blank name", () => {
    expect(firstName("   ")).toBe("");
  });
});

describe("joinNames", () => {
  it("joins two names with 'e'", () => {
    expect(joinNames(["Pedro", "Débora"])).toBe("Pedro e Débora");
  });

  it("uses commas and 'e' before the last of several names", () => {
    expect(joinNames(["Victor", "Abimael", "Manu"])).toBe("Victor, Abimael e Manu");
  });

  it("keeps a single name and gives an empty string for none", () => {
    expect(joinNames(["Alexandre"])).toBe("Alexandre");
    expect(joinNames([])).toBe("");
  });
});
