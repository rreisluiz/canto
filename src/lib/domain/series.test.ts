import { describe, it, expect } from "vitest";
import { generateSeries, nthWeekdayOf, selectScope, seriesEndLimit } from "./series";
import { formatTimeRange, localDayKey } from "./time";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

// The first celebration of the series (Step 2.4): Sat 31 Oct, 09:30–12:25
const start = at("2026-10-31T09:30");
const end = at("2026-10-31T12:25");

const days = (dates: { startsAt: Date }[]) => dates.map((d) => localDayKey(d.startsAt));

describe("generateSeries", () => {
  it("repeats weekly until mid December, each date 09:30–12:25", () => {
    const series = generateSeries(start, end, "weekly", "2026-12-19");
    expect(days(series)).toEqual([
      "2026-10-31",
      "2026-11-07",
      "2026-11-14",
      "2026-11-21",
      "2026-11-28",
      "2026-12-05",
      "2026-12-12",
      "2026-12-19",
    ]);
    expect(series.every((d) => formatTimeRange(d.startsAt, d.endsAt) === "09:30–12:25")).toBe(
      true,
    );
  });

  it("counts the until day, and stops before it when no date falls on it", () => {
    expect(days(generateSeries(start, end, "weekly", "2026-11-14")).at(-1)).toBe("2026-11-14");
    expect(days(generateSeries(start, end, "weekly", "2026-11-13")).at(-1)).toBe("2026-11-07");
  });

  it("repeats every other week", () => {
    expect(days(generateSeries(start, end, "biweekly", "2026-12-19"))).toEqual([
      "2026-10-31",
      "2026-11-14",
      "2026-11-28",
      "2026-12-12",
    ]);
  });

  it("repeats on the same nth weekday of each month (1º sábado)", () => {
    const series = generateSeries(
      at("2026-11-07T19:00"),
      at("2026-11-07T21:00"),
      "monthly_nth_weekday",
      "2027-03-31",
    );
    expect(days(series)).toEqual([
      "2026-11-07",
      "2026-12-05",
      "2027-01-02",
      "2027-02-06",
      "2027-03-06",
    ]);
    expect(series.every((d) => formatTimeRange(d.startsAt, d.endsAt) === "19:00–21:00")).toBe(
      true,
    );
  });

  it("skips the months without a 5th Saturday", () => {
    // 31 Oct is the 5th Saturday; November and December have only 4
    expect(days(generateSeries(start, end, "monthly_nth_weekday", "2027-05-31"))).toEqual([
      "2026-10-31",
      "2027-01-30",
      "2027-05-29",
    ]);
  });

  it("gives only the first date for no repetition, whatever the until day", () => {
    expect(generateSeries(start, end, "none", "2026-12-19")).toEqual([
      { startsAt: start, endsAt: end },
    ]);
  });

  it("gives only the first date when until is that day or earlier", () => {
    expect(days(generateSeries(start, end, "weekly", "2026-10-31"))).toEqual(["2026-10-31"]);
    expect(days(generateSeries(start, end, "weekly", "2026-10-01"))).toEqual(["2026-10-31"]);
  });

  it("stops 12 months after the first date, also with a later or no until", () => {
    const later = generateSeries(start, end, "weekly", "2028-06-01");
    expect(later).toHaveLength(53);
    expect(days(later).at(-1)).toBe("2027-10-30");
    expect(generateSeries(start, end, "weekly", null)).toEqual(later);
    expect(days(generateSeries(start, end, "monthly_nth_weekday", null)).at(-1)).toBe("2027-10-30");
  });

  it("keeps an evening event on its São Paulo day (already the next day in UTC)", () => {
    const series = generateSeries(
      at("2026-10-21T22:00"),
      at("2026-10-21T23:30"),
      "weekly",
      "2026-11-04",
    );
    expect(days(series)).toEqual(["2026-10-21", "2026-10-28", "2026-11-04"]);
    expect(series[2].startsAt).toEqual(new Date("2026-11-05T01:00:00Z"));
  });
});

describe("selectScope", () => {
  const event = (id: string, day: string, seriesId: string | null = "s1") => ({
    id,
    seriesId,
    startsAt: at(`${day}T09:30`),
  });
  // A weekly series, received out of order, plus an event of another series
  const events = [
    event("nov14", "2026-11-14"),
    event("oct31", "2026-10-31"),
    event("nov21", "2026-11-21"),
    event("nov07", "2026-11-07"),
    event("other", "2026-11-28", "s2"),
  ];
  const ids = (list: { id: string }[]) => list.map((e) => e.id);

  it("reaches only the event itself for 'this'", () => {
    expect(ids(selectScope(events, "nov07", "this"))).toEqual(["nov07"]);
  });

  it("reaches the event and the later ones of its series for 'following'", () => {
    expect(ids(selectScope(events, "nov07", "following"))).toEqual(["nov07", "nov14", "nov21"]);
  });

  it("reaches the whole series from its first date, and only the last from the last", () => {
    expect(ids(selectScope(events, "oct31", "following"))).toEqual([
      "oct31",
      "nov07",
      "nov14",
      "nov21",
    ]);
    expect(ids(selectScope(events, "nov21", "following"))).toEqual(["nov21"]);
  });

  it("reaches only the event itself when it has no series", () => {
    const single = event("alone", "2026-11-07", null);
    const another = event("another", "2026-11-14", null);
    expect(ids(selectScope([single, another], "alone", "following"))).toEqual(["alone"]);
  });

  it("reaches nothing for an unknown event or an empty list", () => {
    expect(selectScope(events, "missing", "following")).toEqual([]);
    expect(selectScope([], "nov07", "this")).toEqual([]);
  });
});

describe("seriesEndLimit", () => {
  it("is the same day 12 months later", () => {
    expect(seriesEndLimit(start)).toBe("2027-10-31");
  });

  it("uses the São Paulo date of a late-night start", () => {
    // 22:00 on 31 Oct in São Paulo is already 1 Nov in UTC
    expect(seriesEndLimit(at("2026-10-31T22:00"))).toBe("2027-10-31");
  });
});

describe("nthWeekdayOf", () => {
  it("finds the 5th Saturday (31 Oct) and the 1st (3 Oct)", () => {
    expect(nthWeekdayOf("2026-10-31")).toEqual({ n: 5, weekday: 6 });
    expect(nthWeekdayOf("2026-10-03")).toEqual({ n: 1, weekday: 6 });
  });

  it("counts 7 as the 1st and 8 as the 2nd", () => {
    expect(nthWeekdayOf("2026-10-07").n).toBe(1);
    expect(nthWeekdayOf("2026-10-08").n).toBe(2);
  });

  it("gives the weekday of a Monday", () => {
    expect(nthWeekdayOf("2026-10-26")).toEqual({ n: 4, weekday: 1 });
  });
});
