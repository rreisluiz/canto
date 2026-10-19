import { describe, it, expect } from "vitest";
import {
  celebrationList,
  celebrationState,
  fixedDates,
  fixedScheduleEnd,
  isProgramTouched,
  splitForTemplateUpdate,
} from "./celebrations";
import type { ReadinessIssue } from "./readiness";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

describe("fixedDates", () => {
  it("lists the Saturdays from today (a Monday) to the end of next month", () => {
    expect(fixedDates(6, "2026-10-19", "2026-11-30")).toEqual([
      "2026-10-24",
      "2026-10-31",
      "2026-11-07",
      "2026-11-14",
      "2026-11-21",
      "2026-11-28",
    ]);
  });

  it("includes both ends when they fall on the weekday", () => {
    expect(fixedDates(6, "2026-10-24", "2026-11-07")).toEqual([
      "2026-10-24",
      "2026-10-31",
      "2026-11-07",
    ]);
  });

  it("gives 52 Saturdays in 2027, a year starting on a Friday", () => {
    const saturdays = fixedDates(6, "2027-01-01", "2027-12-31");
    expect(saturdays).toHaveLength(52);
    expect(saturdays[0]).toBe("2027-01-02");
    expect(saturdays.at(-1)).toBe("2027-12-25");
  });

  it("gives 53 Saturdays in 2022, a year starting on a Saturday", () => {
    const saturdays = fixedDates(6, "2022-01-01", "2022-12-31");
    expect(saturdays).toHaveLength(53);
    expect(saturdays[0]).toBe("2022-01-01");
    expect(saturdays.at(-1)).toBe("2022-12-31");
  });

  it("crosses the year on 31 Dec", () => {
    expect(fixedDates(6, "2026-12-25", "2027-01-09")).toEqual([
      "2026-12-26",
      "2027-01-02",
      "2027-01-09",
    ]);
  });

  it("works for another weekday (Sunday)", () => {
    expect(fixedDates(0, "2026-10-19", "2026-11-01")).toEqual(["2026-10-25", "2026-11-01"]);
  });

  it("is empty when the range has no such day or ends before it starts", () => {
    expect(fixedDates(6, "2026-10-19", "2026-10-23")).toEqual([]);
    expect(fixedDates(6, "2026-10-24", "2026-10-23")).toEqual([]);
  });
});

describe("fixedScheduleEnd", () => {
  it("is 31 Dec of next year", () => {
    expect(fixedScheduleEnd("2026-10-19")).toBe("2027-12-31");
    expect(fixedScheduleEnd("2026-12-31")).toBe("2027-12-31");
    expect(fixedScheduleEnd("2027-01-01")).toBe("2028-12-31");
  });
});

describe("isProgramTouched and splitForTemplateUpdate", () => {
  const now = at("2026-10-19T10:00");
  const sat = (day: string, edited: string | null) => ({
    id: day,
    startsAt: at(`${day}T09:30`),
    programEditedAt: edited ? new Date(edited) : null,
  });
  const oct17 = sat("2026-10-17", "2026-10-16T12:00:00Z"); // past
  const oct24 = sat("2026-10-24", "2026-10-18T12:00:00Z"); // touched
  const oct31 = sat("2026-10-31", "2026-10-19T12:00:00Z"); // touched (Juliana's change)
  const nov7 = sat("2026-11-07", null);
  const nov14 = sat("2026-11-14", null);

  it("tells a touched celebration from an untouched one", () => {
    expect(isProgramTouched(oct31)).toBe(true);
    expect(isProgramTouched(nov7)).toBe(false);
  });

  it("updates the future untouched ones and lists the touched ones, in date order", () => {
    const { toUpdate, skipped } = splitForTemplateUpdate([nov14, oct31, oct17, nov7, oct24], now);
    expect(toUpdate.map((e) => e.id)).toEqual(["2026-11-07", "2026-11-14"]);
    expect(skipped.map((e) => e.id)).toEqual(["2026-10-24", "2026-10-31"]);
  });

  it("leaves out a celebration that already started, touched or not", () => {
    const today = sat("2026-10-24", null);
    const { toUpdate, skipped } = splitForTemplateUpdate([today], at("2026-10-24T09:30"));
    expect(toUpdate).toEqual([]);
    expect(skipped).toEqual([]);
  });

  it("returns two empty lists for no events", () => {
    expect(splitForTemplateUpdate([], now)).toEqual({ toUpdate: [], skipped: [] });
  });
});

describe("celebrationState", () => {
  const scheduled = { status: "scheduled" as const };
  const openPosition: ReadinessIssue = {
    kind: "open_position",
    itemId: "i11",
    itemTitle: "Mensagem",
    positionId: "mensagem",
  };
  const missingSong: ReadinessIssue = { kind: "missing_song", itemId: "i5", itemTitle: "Louvor 1" };
  const pending: ReadinessIssue = { kind: "pending_answer", personId: "rennan", personName: "Rennan" };
  const unpublished: ReadinessIssue = { kind: "unpublished" };

  it("is Publicada when nothing is missing", () => {
    expect(celebrationState(scheduled, [])).toBe("published");
  });

  it("ignores pending answers: someone is there", () => {
    expect(celebrationState(scheduled, [pending])).toBe("published");
  });

  it("is Rascunho when only publishing is left", () => {
    expect(celebrationState(scheduled, [pending, unpublished])).toBe("draft");
  });

  it("puts Falta gente before Falta música, and both before Rascunho", () => {
    expect(celebrationState(scheduled, [missingSong, openPosition, unpublished])).toBe(
      "missing_people",
    );
    expect(celebrationState(scheduled, [missingSong, unpublished])).toBe("missing_songs");
  });

  it("is Falta música on a published celebration too", () => {
    expect(celebrationState(scheduled, [missingSong])).toBe("missing_songs");
  });

  it("is Cancelada whatever is missing", () => {
    expect(celebrationState({ status: "cancelled" }, [openPosition, unpublished])).toBe(
      "cancelled",
    );
  });
});

describe("celebrationList", () => {
  const celebration = (day: string, start = "09:30", end = "12:25") => ({
    id: day,
    startsAt: at(`${day}T${start}`),
    endsAt: at(`${day}T${end}`),
  });
  const sep26 = celebration("2026-09-26");
  const oct3 = celebration("2026-10-03");
  const oct10 = celebration("2026-10-10");
  const oct17 = celebration("2026-10-17");
  const oct24 = celebration("2026-10-24");
  const oct31 = celebration("2026-10-31");
  const dec26_2025 = celebration("2025-12-26");
  const all = [oct31, sep26, oct17, dec26_2025, oct24, oct3, oct10];

  it("puts the next Saturday on top on a weekday, then the later ones", () => {
    const list = celebrationList(all, at("2026-10-19T10:00"));
    expect(list.current?.id).toBe("2026-10-24");
    expect(list.upcoming.map((c) => c.id)).toEqual(["2026-10-31"]);
  });

  it("keeps today's celebration on top all day, also after it ends", () => {
    expect(celebrationList(all, at("2026-10-17T08:00")).current?.id).toBe("2026-10-17");
    expect(celebrationList(all, at("2026-10-17T23:59")).current?.id).toBe("2026-10-17");
    expect(celebrationList(all, at("2026-10-18T00:00")).current?.id).toBe("2026-10-24");
  });

  it("lists earlier days by year and month, newest first", () => {
    const { pastByYear } = celebrationList(all, at("2026-10-19T10:00"));
    expect(pastByYear).toEqual([
      {
        year: 2026,
        months: [
          { month: "2026-10", events: [oct17, oct10, oct3] },
          { month: "2026-09", events: [sep26] },
        ],
      },
      { year: 2025, months: [{ month: "2025-12", events: [dec26_2025] }] },
    ]);
  });

  it("puts the scheduled celebration of a day on top, before a cancelled one that day", () => {
    const kids = { ...celebration("2026-10-24", "08:00", "13:00"), id: "kids", status: "cancelled" as const };
    const saturday = { ...oct24, status: "scheduled" as const };
    const list = celebrationList([kids, saturday], at("2026-10-19T10:00"));
    expect(list.current?.id).toBe("2026-10-24");
    expect(list.upcoming.map((c) => c.id)).toEqual(["kids"]);
  });

  it("keeps a cancelled Saturday on top when it is alone that day", () => {
    const camp = { ...oct24, status: "cancelled" as const };
    const next = { ...oct31, status: "scheduled" as const };
    expect(celebrationList([camp, next], at("2026-10-19T10:00")).current?.id).toBe("2026-10-24");
  });

  it("keeps a cancelled Saturday in the list (it shows struck through)", () => {
    const cancelled = { ...oct31, status: "cancelled" };
    const list = celebrationList([oct24, cancelled], at("2026-10-19T10:00"));
    expect(list.upcoming).toEqual([cancelled]);
  });

  it("has an extra celebration on another day in the same lists", () => {
    const baptism = celebration("2026-11-02", "16:00", "18:00"); // Finados, a Monday
    const list = celebrationList([oct31, baptism], at("2026-10-19T10:00"));
    expect(list.current?.id).toBe("2026-10-31");
    expect(list.upcoming.map((c) => c.id)).toEqual(["2026-11-02"]);
  });

  it("is empty for no celebrations", () => {
    expect(celebrationList([], at("2026-10-19T10:00"))).toEqual({
      current: null,
      upcoming: [],
      pastByYear: [],
    });
  });

  it("has no current one when every celebration is in the past", () => {
    const list = celebrationList([oct3, oct10], at("2026-10-19T10:00"));
    expect(list.current).toBeNull();
    expect(list.upcoming).toEqual([]);
    expect(list.pastByYear[0].months[0].events).toEqual([oct10, oct3]);
  });
});
