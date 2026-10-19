import { describe, it, expect } from "vitest";
import { parseUnavailability, upcomingUnavailability } from "./unavailability";

const today = "2026-10-18";

describe("parseUnavailability", () => {
  it("accepts a range with a note, trimmed", () => {
    expect(
      parseUnavailability({ startsOn: "2026-10-20", endsOn: "2026-10-27", note: " Viagem " }, today),
    ).toEqual({
      status: "ok",
      value: { startsOn: "2026-10-20", endsOn: "2026-10-27", note: "Viagem" },
    });
  });

  it("accepts one day, and today, with no note", () => {
    expect(parseUnavailability({ startsOn: today, endsOn: today, note: "  " }, today)).toEqual({
      status: "ok",
      value: { startsOn: today, endsOn: today, note: null },
    });
  });

  it("refuses missing or invalid dates", () => {
    expect(parseUnavailability({ startsOn: "", endsOn: "2026-10-27", note: "" }, today)).toEqual({
      status: "invalid",
      problem: "dates",
    });
    expect(
      parseUnavailability({ startsOn: "2026-02-30", endsOn: "2026-03-02", note: "" }, today),
    ).toEqual({ status: "invalid", problem: "dates" });
  });

  it("refuses an end before the start", () => {
    expect(
      parseUnavailability({ startsOn: "2026-10-27", endsOn: "2026-10-20", note: "" }, today),
    ).toEqual({ status: "invalid", problem: "order" });
  });

  it("refuses a range already over, but not one still going on", () => {
    expect(
      parseUnavailability({ startsOn: "2026-10-01", endsOn: "2026-10-17", note: "" }, today),
    ).toEqual({ status: "invalid", problem: "past" });
    expect(
      parseUnavailability({ startsOn: "2026-10-01", endsOn: today, note: "" }, today).status,
    ).toBe("ok");
  });

  it("allows up to 366 days (both ends count) and refuses longer", () => {
    expect(
      parseUnavailability({ startsOn: "2026-10-20", endsOn: "2027-10-20", note: "" }, today).status,
    ).toBe("ok");
    expect(
      parseUnavailability({ startsOn: "2026-10-20", endsOn: "2027-10-21", note: "" }, today),
    ).toEqual({ status: "invalid", problem: "tooLong" });
  });
});

describe("upcomingUnavailability", () => {
  it("keeps what ends today or later, first ones first", () => {
    const rows = [
      { id: "c", startsOn: "2026-12-20", endsOn: "2026-12-31" },
      { id: "a", startsOn: "2026-10-01", endsOn: "2026-10-17" },
      { id: "b", startsOn: "2026-10-10", endsOn: today },
    ];
    expect(upcomingUnavailability(rows, today).map((r) => r.id)).toEqual(["b", "c"]);
  });

  it("is empty without rows", () => {
    expect(upcomingUnavailability([], today)).toEqual([]);
  });
});
