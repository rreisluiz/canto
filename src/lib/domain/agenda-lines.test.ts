import { describe, expect, it } from "vitest";
import {
  agendaList,
  clash,
  dayRange,
  lastDayOf,
  linesOnDay,
  monthWeeks,
  proposalsWithConflicts,
  weekdayRange,
  type AgendaLine,
} from "./agenda-lines";
import { atLocalDateTime, localDayKey } from "./time";

function line(key: string, from: string, to: string, extra: Partial<AgendaLine> = {}): AgendaLine {
  const [d1, t1] = from.split(" ");
  const [d2, t2] = to.split(" ");
  const startsAt = atLocalDateTime(d1, t1)!;
  const endsAt = atLocalDateTime(d2, t2)!;
  return {
    key,
    kind: "event",
    id: key,
    title: key,
    detail: null,
    label: null,
    startsAt,
    endsAt,
    firstDay: localDayKey(startsAt),
    lastDay: lastDayOf(startsAt, endsAt),
    allDay: false,
    placeIds: ["salao"],
    cancelled: false,
    fixed: false,
    href: null,
    ...extra,
  };
}

const ensaio = line("ensaio", "2027-03-06 19:00", "2027-03-06 21:00");
const retiro = line("retiro", "2027-03-05 18:00", "2027-03-07 12:00", { placeIds: ["chacara"] });

describe("days a line covers", () => {
  it("ending at midnight belongs to the day before", () => {
    expect(line("x", "2027-03-06 20:00", "2027-03-07 00:00").lastDay).toBe("2027-03-06");
  });
  it("whole-day lines come first on a day", () => {
    const nota = line("nota", "2027-03-06 00:00", "2027-03-07 00:00", { kind: "note", allDay: true });
    expect(linesOnDay([ensaio, nota], "2027-03-06").map((l) => l.key)).toEqual(["nota", "ensaio"]);
  });
  it("the list gives several days a group of their own, never before its start", () => {
    const groups = agendaList([ensaio, retiro], "2027-03-06");
    expect(groups.map((g) => [g.firstDay, g.lastDay])).toEqual([
      ["2027-03-06", "2027-03-06"],
      ["2027-03-06", "2027-03-07"],
    ]);
  });
  it("names the days", () => {
    expect(dayRange("2027-03-05", "2027-03-07")).toBe("5 a 7");
    expect(dayRange("2027-03-06", "2027-03-06")).toBe("6");
    expect(weekdayRange("2027-03-05", "2027-03-07")).toBe("sex a dom");
  });
});

describe("monthWeeks", () => {
  it("whole weeks, Sunday to Saturday, that hold the month", () => {
    const weeks = monthWeeks("2027-02"); // starts on a Monday, ends on a Sunday
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2027-01-31");
    expect(weeks[4][6]).toBe("2027-03-06");
  });
});

describe("clash", () => {
  const same = line("outro", "2027-03-06 20:00", "2027-03-06 22:00");
  it("same place, overlapping times", () => {
    expect(clash(ensaio, same)).toBe(true);
    expect(clash(ensaio, { ...same, placeIds: ["sala"] })).toBe(false);
    expect(clash(ensaio, line("depois", "2027-03-06 21:00", "2027-03-06 22:00"))).toBe(false);
  });
  it("never with a cancelled one, a note or itself", () => {
    expect(clash(ensaio, { ...same, cancelled: true })).toBe(false);
    expect(clash(ensaio, { ...same, kind: "note" })).toBe(false);
    expect(clash(ensaio, ensaio)).toBe(false);
  });
  it("lists each proposal with what takes its place", () => {
    const [first] = proposalsWithConflicts([ensaio, { ...same, kind: "proposal" }]);
    expect(first.line.key).toBe("outro");
    expect(first.conflicts.map((l) => l.key)).toEqual(["ensaio"]);
  });
});
