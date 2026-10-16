import { describe, it, expect } from "vitest";
import { firstName } from "./people";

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
