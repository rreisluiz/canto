import { describe, it, expect } from "vitest";
import { fixedDates } from "./celebrations";
import { formatMonthName, monthsOf } from "./time";
import type { Slot } from "./types";
import { yearAgenda, type YearEvent } from "./year";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

const event = (
  id: string,
  local: string,
  patch: Partial<YearEvent> = {},
  hours = 2,
): YearEvent & { title: string } => ({
  id,
  title: id,
  startsAt: at(local),
  endsAt: new Date(at(local).getTime() + hours * 3_600_000),
  status: "scheduled",
  categoryId: "reuniao",
  isWorship: false,
  fixed: false,
  visibilityMinistryId: null,
  ministryIds: [],
  ...patch,
});

// Every Saturday of 2027 from the fixed schedule, plus a few other events.
const saturdays = fixedDates(6, "2027-01-01", "2027-12-31").map((day) =>
  event(`sat-${day}`, `${day}T09:30`, {
    categoryId: "celebracao",
    isWorship: true,
    fixed: true,
    ministryIds: day === "2027-01-02" ? ["louvor"] : [],
  }),
);
const meeting = event("reuniao-lideres", "2027-03-10T19:30");
const rehearsal = event("ensaio", "2027-03-13T14:30", {
  categoryId: "ensaio",
  visibilityMinistryId: "louvor",
});
const baptism = event("batismo", "2027-04-21T16:00", { categoryId: "celebracao", isWorship: true });
const cancelled = event("reuniao-cancelada", "2027-03-10T08:00", { status: "cancelled" });
const nextYear = event("ano-novo", "2028-01-01T19:00");
const privateSlot: Slot = {
  id: "privado",
  startsAt: at("2027-03-10T15:00"),
  endsAt: at("2027-03-10T17:00"),
  locationId: "sala-2",
};
// The slot of an event I can see is never repeated as "Reservado".
const meetingSlot: Slot = { ...privateSlot, id: meeting.id, startsAt: meeting.startsAt };

const events = [...saturdays, meeting, rehearsal, baptism, cancelled, nextYear];
const slots = [privateSlot, meetingSlot];

describe("yearAgenda", () => {
  const year = yearAgenda(events, slots, 2027);

  it("has 12 months, January to December", () => {
    expect(year.map((m) => m.month)).toEqual(monthsOf(2027));
  });

  it("puts all 52 Saturdays of 2027 in the celebrations rows", () => {
    expect(year.flatMap((m) => m.celebrations)).toHaveLength(52);
    expect(year[0].celebrations.map((c) => c.day)).toEqual([
      "2027-01-02",
      "2027-01-09",
      "2027-01-16",
      "2027-01-23",
      "2027-01-30",
    ]);
  });

  it("lists the other events by day, in time order, with Reservado and cancelled ones", () => {
    const march = year[2];
    expect(march.days.map((d) => d.day)).toEqual(["2027-03-10", "2027-03-13"]);
    expect(march.days[0].lines.map((l) => `${l.kind}:${l.id}`)).toEqual([
      "event:reuniao-cancelada",
      "reserved:privado",
      "event:reuniao-lideres",
    ]);
  });

  it("lists an extra celebration as a line of its day", () => {
    expect(year[3].days[0].lines.map((l) => l.id)).toEqual(["batismo"]);
    expect(year[3].celebrations).toHaveLength(4);
  });

  it("leaves out what falls in another year", () => {
    expect(year.flatMap((m) => m.days).some((d) => d.day.startsWith("2028"))).toBe(false);
  });

  it("keeps only meetings with the Reunião filter (no Reservado, no Saturdays)", () => {
    const meetings = yearAgenda(events, slots, 2027, {
      categoryId: "reuniao",
      ministryId: null,
      hideCelebrations: false,
    });
    expect(meetings.flatMap((m) => m.celebrations)).toEqual([]);
    expect(meetings.flatMap((m) => m.days.flatMap((d) => d.lines.map((l) => l.id)))).toEqual([
      "reuniao-cancelada",
      "reuniao-lideres",
    ]);
  });

  it("keeps the Saturdays with the celebrations' category", () => {
    const celebrations = yearAgenda(events, slots, 2027, {
      categoryId: "celebracao",
      ministryId: null,
      hideCelebrations: false,
    });
    expect(celebrations.flatMap((m) => m.celebrations)).toHaveLength(52);
    expect(celebrations.flatMap((m) => m.days.flatMap((d) => d.lines.map((l) => l.id)))).toEqual([
      "batismo",
    ]);
  });

  it("keeps a ministry's private events and the ones it serves in", () => {
    const louvor = yearAgenda(events, slots, 2027, {
      categoryId: null,
      ministryId: "louvor",
      hideCelebrations: false,
    });
    expect(louvor.flatMap((m) => m.celebrations.map((c) => c.day))).toEqual(["2027-01-02"]);
    expect(louvor.flatMap((m) => m.days.flatMap((d) => d.lines.map((l) => l.id)))).toEqual([
      "ensaio",
    ]);
  });

  it("hides the celebrations row and celebration lines, keeping Reservado", () => {
    const noCelebrations = yearAgenda(events, slots, 2027, {
      categoryId: null,
      ministryId: null,
      hideCelebrations: true,
    });
    expect(noCelebrations.flatMap((m) => m.celebrations)).toEqual([]);
    const ids = noCelebrations.flatMap((m) => m.days.flatMap((d) => d.lines.map((l) => l.id)));
    expect(ids).toContain("privado");
    expect(ids).not.toContain("batismo");
  });

  it("gives 12 empty months for an empty year", () => {
    const empty = yearAgenda([], [], 2030);
    expect(empty).toHaveLength(12);
    expect(empty.every((m) => m.celebrations.length === 0 && m.days.length === 0)).toBe(true);
  });

  it("puts an event at 22:00 on 31 Dec in December, not in the next year", () => {
    const newYearsEve = event("virada", "2027-12-31T22:00", {}, 3);
    const december = yearAgenda([newYearsEve], [], 2027)[11];
    expect(december.days.map((d) => d.day)).toEqual(["2027-12-31"]);
  });
});

describe("formatMonthName and monthsOf", () => {
  it("names a month in pt-BR", () => {
    expect(formatMonthName("2027-01")).toBe("janeiro");
    expect(formatMonthName("2027-03")).toBe("março");
  });

  it("lists the 12 months of a year", () => {
    expect(monthsOf(2027)[0]).toBe("2027-01");
    expect(monthsOf(2027)[11]).toBe("2027-12");
  });
});
