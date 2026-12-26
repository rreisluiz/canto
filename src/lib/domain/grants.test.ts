import { describe, expect, it } from "vitest";
import { AREA_LEVELS, levelFor } from "./grants";
import { ACCESS_AREAS } from "./access";

describe("levels of an area", () => {
  it("offers at least one level in every area", () => {
    for (const area of ACCESS_AREAS) expect(AREA_LEVELS[area].length).toBeGreaterThan(0);
  });
  it("keeps the level when the area has it, else proposes the first", () => {
    expect(levelFor("texts", "publish")).toBe("publish");
    expect(levelFor("agenda", "publish")).toBe("edit");
    expect(levelFor("people", "publish")).toBe("view");
  });
});
