import { describe, it, expect } from "vitest";
import {
  atLocalTime,
  formatDateLong,
  formatDayMonth,
  formatTime,
  formatTimeRange,
  isSaturday,
  localDayKey,
  startOfLocalDay,
  toLocal,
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
