import { describe, it, expect } from "vitest";
import {
  addLocalDays,
  atLocalDateTime,
  atLocalTime,
  formatDateLong,
  formatDayMonth,
  formatLocalDate,
  formatLocalDateRange,
  formatMonthYear,
  formatShortDate,
  formatTime,
  formatTimeRange,
  formatWeekRange,
  isLocalDate,
  isMonth,
  isSaturday,
  localDayKey,
  shiftMonth,
  startOfLocalDay,
  toLocal,
  weekdayAndDay,
  weekdayName,
} from "./time";

// Louvor 1 on Saturday 17 Oct 2026: 10:03 in São Paulo = 13:03 UTC
const louvor1 = new Date("2026-10-17T13:03:00Z");
// 01:00 UTC on Sunday is still 22:00 on Saturday in São Paulo
const saturdayNight = new Date("2026-10-18T01:00:00Z");

describe("time (America/Sao_Paulo)", () => {
  it("formats the time in 24h local time", () => {
    expect(formatTime(louvor1)).toBe("10:03");
  });

  it("formats the long date in pt-BR", () => {
    expect(formatDateLong(louvor1)).toBe("sábado, 17 de outubro");
  });

  it("keeps a late-night UTC instant on the local Saturday", () => {
    expect(formatTime(saturdayNight)).toBe("22:00");
    expect(formatDateLong(saturdayNight)).toBe("sábado, 17 de outubro");
    expect(isSaturday(saturdayNight)).toBe(true);
  });

  it("is not Saturday once local Sunday starts", () => {
    expect(isSaturday(new Date("2026-10-18T03:00:00Z"))).toBe(false);
  });

  it("toLocal reads fields in São Paulo time", () => {
    expect(toLocal(louvor1).getHours()).toBe(10);
  });

  it("formats a time range with an en dash", () => {
    expect(
      formatTimeRange(new Date("2026-10-17T12:30:00Z"), new Date("2026-10-17T15:25:00Z")),
    ).toBe("09:30–12:25");
  });

  it("starts the day at 00:00 São Paulo time (03:00 UTC)", () => {
    expect(startOfLocalDay(louvor1)).toEqual(new Date("2026-10-17T03:00:00Z"));
    expect(startOfLocalDay(saturdayNight)).toEqual(new Date("2026-10-17T03:00:00Z"));
  });

  it("keys an instant by its São Paulo date", () => {
    expect(localDayKey(louvor1)).toBe("2026-10-17");
    expect(localDayKey(saturdayNight)).toBe("2026-10-17");
  });

  it("formats day and month without the weekday", () => {
    expect(formatDayMonth(louvor1)).toBe("17 de outubro");
    expect(formatDayMonth(saturdayNight)).toBe("17 de outubro");
  });
});

describe("atLocalTime", () => {
  it("puts a São Paulo time on the São Paulo date of a day", () => {
    expect(atLocalTime(louvor1, "10:05")).toEqual(new Date("2026-10-17T13:05:00Z"));
  });

  it("uses the local date even when the UTC date is the next day", () => {
    expect(atLocalTime(saturdayNight, "09:45")).toEqual(new Date("2026-10-17T12:45:00Z"));
  });

  it("accepts midnight, the last minute and a one-digit hour", () => {
    expect(atLocalTime(louvor1, "00:00")).toEqual(new Date("2026-10-17T03:00:00Z"));
    expect(atLocalTime(louvor1, "23:59")).toEqual(new Date("2026-10-18T02:59:00Z"));
    expect(atLocalTime(louvor1, "9:50")).toEqual(new Date("2026-10-17T12:50:00Z"));
  });

  it("returns null for something that is not a time", () => {
    for (const bad of ["25:00", "24:00", "10:60", "10:5", "abc", "", "10h05", " 10:05"]) {
      expect(atLocalTime(louvor1, bad)).toBeNull();
    }
  });
});

describe("atLocalDateTime", () => {
  it("puts a São Paulo time on a São Paulo date (31 Oct, 09:30 = 12:30 UTC)", () => {
    expect(atLocalDateTime("2026-10-31", "09:30")).toEqual(new Date("2026-10-31T12:30:00Z"));
  });

  it("goes to the next UTC day late at night", () => {
    expect(atLocalDateTime("2026-10-31", "22:00")).toEqual(new Date("2026-11-01T01:00:00Z"));
  });

  it("returns null for a date that doesn't exist or isn't a date", () => {
    for (const bad of ["2026-11-31", "2026-02-29", "2026-13-01", "31/10/2026", "2026-1-5", ""]) {
      expect(atLocalDateTime(bad, "09:30")).toBeNull();
    }
    expect(atLocalDateTime("2028-02-29", "09:30")).not.toBeNull(); // a leap year
  });

  it("returns null for a bad time", () => {
    expect(atLocalDateTime("2026-10-31", "9h30")).toBeNull();
  });
});

describe("isLocalDate and addLocalDays", () => {
  it("accepts real dates only", () => {
    expect(isLocalDate("2026-10-31")).toBe(true);
    expect(isLocalDate("2026-11-31")).toBe(false);
  });

  it("adds and subtracts days across months and years", () => {
    expect(addLocalDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addLocalDays("2026-10-25", 6)).toBe("2026-10-31");
    expect(addLocalDays("2027-01-02", -7)).toBe("2026-12-26");
    expect(addLocalDays("2026-10-31", 0)).toBe("2026-10-31");
  });
});

describe("weekday names", () => {
  it("gives the short weekday with its accent and the day", () => {
    expect(weekdayAndDay("2026-10-17")).toEqual({ weekday: "sáb", day: "17" });
    expect(weekdayAndDay("2026-10-11")).toEqual({ weekday: "dom", day: "11" });
    expect(weekdayAndDay("2026-10-13")).toEqual({ weekday: "ter", day: "13" });
  });

  it("writes a date with its year", () => {
    expect(formatLocalDate("2027-10-31")).toBe("31 de outubro de 2027");
  });

  it("gives the full weekday", () => {
    expect(weekdayName("2026-10-31")).toBe("sábado");
    expect(weekdayName("2026-10-26")).toBe("segunda-feira");
  });
});

describe("formatWeekRange", () => {
  it("names the month once inside one month", () => {
    expect(formatWeekRange("2026-10-11", "2026-10-17")).toBe("11 – 17 de outubro");
  });

  it("names both months across a month", () => {
    expect(formatWeekRange("2026-10-25", "2026-10-31")).toBe("25 – 31 de outubro");
    expect(formatWeekRange("2026-11-29", "2026-12-05")).toBe("29 de novembro – 5 de dezembro");
  });

  it("adds the years across a year", () => {
    expect(formatWeekRange("2026-12-27", "2027-01-02")).toBe(
      "27 de dezembro de 2026 – 2 de janeiro de 2027",
    );
  });
});

describe("formatShortDate", () => {
  const now = new Date("2026-10-18T15:00:00-03:00");

  it("shows day and short month this year, and the year otherwise", () => {
    expect(formatShortDate(new Date("2026-09-12T10:00:00-03:00"), now)).toBe("12 set");
    expect(formatShortDate(new Date("2025-12-27T10:00:00-03:00"), now)).toBe("27 dez 2025");
  });

  it("uses the São Paulo day", () => {
    expect(formatShortDate(saturdayNight, now)).toBe("17 out");
  });
});

describe("formatLocalDateRange", () => {
  it("shortens a range inside one month", () => {
    expect(formatLocalDateRange("2026-10-20", "2026-10-27")).toBe("20 a 27 out");
  });

  it("names both months when the range crosses one", () => {
    expect(formatLocalDateRange("2026-10-30", "2026-11-02")).toBe("30 out a 2 nov");
  });

  it("adds the years when they differ", () => {
    expect(formatLocalDateRange("2026-12-28", "2027-01-03")).toBe("28 dez 2026 a 3 jan 2027");
  });

  it("shows one day once", () => {
    expect(formatLocalDateRange("2026-10-31", "2026-10-31")).toBe("31 out");
  });
});

describe("isMonth, shiftMonth and formatMonthYear", () => {
  it("accepts only a real month written 2026-10", () => {
    expect(isMonth("2026-10")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-1")).toBe(false);
    expect(isMonth(undefined)).toBe(false);
  });

  it("moves across years both ways", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2026-10", 0)).toBe("2026-10");
  });

  it("writes the month and year", () => {
    expect(formatMonthYear("2026-10")).toBe("outubro de 2026");
  });
});
