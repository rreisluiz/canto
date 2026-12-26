import { describe, expect, it } from "vitest";
import { cantoOf, daysOf, roman, saturdayOfYear } from "./canto";

describe("canto number", () => {
  it("writes the Saturday's order in the year in Roman numerals", () => {
    expect([1, 4, 9, 14, 40, 43, 49, 53].map(roman)).toEqual([
      "I", "IV", "IX", "XIV", "XL", "XLIII", "XLIX", "LIII",
    ]);
  });
  it("counts Saturdays from the first of the year, and only Saturdays", () => {
    expect(saturdayOfYear("2026-01-03")).toBe(1);
    expect(saturdayOfYear("2026-10-24")).toBe(43);
    expect(saturdayOfYear("2027-01-02")).toBe(1);
    expect(saturdayOfYear("2026-10-25")).toBeNull();
  });
  it("uses the day in São Paulo", () => {
    // Saturday 22:30 there is already Sunday in UTC.
    expect(cantoOf(new Date("2026-10-25T01:30:00Z"))).toBe("XLIII");
  });
});

describe("daysOf", () => {
  it("lists every day of an event over a weekend", () => {
    expect(
      daysOf({ startsAt: new Date("2026-11-06T22:00:00Z"), endsAt: new Date("2026-11-08T19:00:00Z") }),
    ).toEqual(["2026-11-06", "2026-11-07", "2026-11-08"]);
  });
  it("doesn't count the day after when it ends at midnight", () => {
    expect(
      daysOf({ startsAt: new Date("2026-11-06T22:00:00Z"), endsAt: new Date("2026-11-07T03:00:00Z") }),
    ).toEqual(["2026-11-06"]);
  });
});
