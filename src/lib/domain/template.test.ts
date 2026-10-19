import { describe, it, expect } from "vitest";
import { templateItemTimes, templateOffsets, timeAtOffset } from "./template";

// The Saturday template starts at 09:30 (docs/SEED.md).
describe("timeAtOffset", () => {
  it("adds the item's minutes to the schedule's start", () => {
    expect(timeAtOffset("09:30", 0)).toBe("09:30");
    expect(timeAtOffset("09:30", 33)).toBe("10:03");
    expect(timeAtOffset("09:30", 175)).toBe("12:25");
  });

  it("is null past midnight or for a bad start", () => {
    expect(timeAtOffset("23:30", 30)).toBeNull();
    expect(timeAtOffset("9h30", 0)).toBeNull();
  });
});

describe("templateItemTimes", () => {
  it("shows Momento CASA as 11:17 to 11:35", () => {
    expect(templateItemTimes("09:30", { offsetMinutes: 107, durationMinutes: 18 })).toEqual({
      start: "11:17",
      end: "11:35",
    });
  });

  it("has no end for an item that lasts until the next one", () => {
    expect(templateItemTimes("09:30", { offsetMinutes: 33, durationMinutes: null })).toEqual({
      start: "10:03",
      end: "",
    });
  });

  it("keeps the same offsets when the schedule moves to 09:00", () => {
    expect(templateItemTimes("09:00", { offsetMinutes: 33, durationMinutes: null }).start).toBe(
      "09:33",
    );
  });
});

describe("templateOffsets", () => {
  it("stores minutes from the start and the duration", () => {
    expect(templateOffsets("09:30", { start: "11:17", end: "11:35" })).toEqual({
      offsetMinutes: 107,
      durationMinutes: 18,
    });
  });

  it("stores no duration without an end", () => {
    expect(templateOffsets("09:30", { start: "10:03", end: null })).toEqual({
      offsetMinutes: 33,
      durationMinutes: null,
    });
  });

  it("accepts an item at the very start", () => {
    expect(templateOffsets("09:30", { start: "09:30", end: null })?.offsetMinutes).toBe(0);
  });

  it("refuses an item before the celebration starts, one minute early", () => {
    expect(templateOffsets("09:30", { start: "09:29", end: null })).toBeNull();
  });

  it("refuses an end that isn't after the start, and bad times", () => {
    expect(templateOffsets("09:30", { start: "11:17", end: "11:17" })).toBeNull();
    expect(templateOffsets("09:30", { start: "11:17", end: "11:00" })).toBeNull();
    expect(templateOffsets("09:30", { start: "25:00", end: null })).toBeNull();
  });
});
