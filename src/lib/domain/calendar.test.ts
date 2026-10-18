import { describe, it, expect } from "vitest";
import {
  calendarEntries,
  calendarWindow,
  findLocationConflicts,
  currentOrNextCelebration,
  gridHours,
  groupByDay,
  historyStart,
  layoutDay,
  nextEvent,
  seriesConflicts,
  splitUpcomingAndPast,
  weekDays,
  weekRange,
  weekStartOf,
  type LocationSlot,
} from "./calendar";
import type { Slot } from "./types";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

// The seeded events (docs/SEED.md)
const celebracao17 = { id: "e1", title: "Celebração", startsAt: at("2026-10-17T09:30") };
const ensaio = { id: "e2", title: "Ensaio do louvor", startsAt: at("2026-10-17T14:30") };
const reuniao = { id: "e3", title: "Reunião de líderes", startsAt: at("2026-10-21T19:30") };
const celebracao24 = { id: "e4", title: "Celebração", startsAt: at("2026-10-24T09:30") };
const usoExterno = { id: "e5", title: "Uso externo", startsAt: at("2026-10-18T15:00") };
const seeded = [celebracao24, reuniao, usoExterno, ensaio, celebracao17];

describe("calendarWindow", () => {
  it("starts at 00:00 today in São Paulo and spans 8 weeks", () => {
    const { from, to } = calendarWindow(at("2026-10-16T15:00"));
    expect(from).toEqual(at("2026-10-16T00:00"));
    expect(to).toEqual(at("2026-12-11T00:00"));
  });

  it("uses the São Paulo day late at night (already tomorrow in UTC)", () => {
    // 23:00 Friday in São Paulo = 02:00 Saturday UTC
    expect(calendarWindow(at("2026-10-16T23:00")).from).toEqual(at("2026-10-16T00:00"));
  });

  it("starts today exactly at midnight", () => {
    expect(calendarWindow(at("2026-10-17T00:00")).from).toEqual(at("2026-10-17T00:00"));
  });

  it("accepts another number of weeks", () => {
    expect(calendarWindow(at("2026-10-16T15:00"), 1).to).toEqual(at("2026-10-23T00:00"));
  });
});

describe("groupByDay", () => {
  it("returns no days for no events", () => {
    expect(groupByDay([])).toEqual([]);
  });

  it("puts the seeded events in day order, each day by start time", () => {
    const days = groupByDay(seeded);
    expect(days.map((d) => d.day)).toEqual([
      "2026-10-17",
      "2026-10-18",
      "2026-10-21",
      "2026-10-24",
    ]);
    expect(days[0].events.map((e) => e.title)).toEqual(["Celebração", "Ensaio do louvor"]);
  });

  it("dates a day by its first event (for the heading)", () => {
    expect(groupByDay(seeded)[0].date).toEqual(celebracao17.startsAt);
  });

  it("keeps a 22:00 event on its São Paulo day", () => {
    // 22:00 Saturday in São Paulo = 01:00 Sunday UTC
    const lateNight = { id: "e6", title: "Vigília", startsAt: at("2026-10-17T22:00") };
    const days = groupByDay([lateNight, celebracao17, usoExterno]);
    expect(days.map((d) => d.day)).toEqual(["2026-10-17", "2026-10-18"]);
    expect(days[0].events.map((e) => e.id)).toEqual(["e1", "e6"]);
  });
});


describe("historyStart", () => {
  it("goes back 3 months from 00:00 today in São Paulo", () => {
    expect(historyStart(at("2026-10-16T15:00"))).toEqual(at("2026-07-16T00:00"));
  });

  it("uses the São Paulo day late at night (already tomorrow in UTC)", () => {
    // 22:00 Saturday in São Paulo = 01:00 Sunday UTC
    expect(historyStart(at("2026-10-17T22:00"))).toEqual(at("2026-07-17T00:00"));
  });

  it("accepts another number of months", () => {
    expect(historyStart(at("2026-10-16T15:00"), 1)).toEqual(at("2026-09-16T00:00"));
  });
});

describe("splitUpcomingAndPast", () => {
  // The seeded events with their ends
  const celebration17 = { ...celebracao17, endsAt: at("2026-10-17T12:25") };
  const rehearsal = { ...ensaio, endsAt: at("2026-10-17T16:00") };
  const meeting = { ...reuniao, endsAt: at("2026-10-21T21:00"), status: "cancelled" };
  const celebration24 = { ...celebracao24, endsAt: at("2026-10-24T12:25") };
  const events = [celebration24, rehearsal, meeting, celebration17];

  const titles = (days: { events: { title: string }[] }[]) =>
    days.map((d) => d.events.map((e) => e.title));

  it("puts everything in Próximas before the first event", () => {
    const { upcoming, past } = splitUpcomingAndPast(events, at("2026-10-16T15:00"));
    expect(upcoming.map((d) => d.day)).toEqual(["2026-10-17", "2026-10-21", "2026-10-24"]);
    expect(titles(upcoming)[0]).toEqual(["Celebração", "Ensaio do louvor"]);
    expect(past).toEqual([]);
  });

  it("keeps an event in Próximas while it is happening", () => {
    const { upcoming, past } = splitUpcomingAndPast(events, at("2026-10-17T10:05"));
    expect(titles(upcoming)[0]).toEqual(["Celebração", "Ensaio do louvor"]);
    expect(past).toEqual([]);
  });

  it("moves an event to Anteriores exactly when it ends", () => {
    const { upcoming, past } = splitUpcomingAndPast(events, at("2026-10-17T12:25"));
    expect(titles(upcoming)[0]).toEqual(["Ensaio do louvor"]);
    expect(titles(past)).toEqual([["Celebração"]]);
  });

  it("lists Anteriores latest day first", () => {
    const { upcoming, past } = splitUpcomingAndPast(events, at("2026-10-25T09:00"));
    expect(upcoming).toEqual([]);
    expect(past.map((d) => d.day)).toEqual(["2026-10-24", "2026-10-21", "2026-10-17"]);
    // Inside a day, still in the day's order
    expect(titles(past)[2]).toEqual(["Celebração", "Ensaio do louvor"]);
  });

  it("treats a cancelled event like any other (by its end)", () => {
    const { upcoming, past } = splitUpcomingAndPast([meeting], at("2026-10-21T20:00"));
    expect(titles(upcoming)).toEqual([["Reunião de líderes"]]);
    expect(past).toEqual([]);
  });

  it("returns no days for no events", () => {
    expect(splitUpcomingAndPast([], at("2026-10-16T15:00"))).toEqual({ upcoming: [], past: [] });
  });
});

describe("currentOrNextCelebration", () => {
  const celebration = (id: string, day: string, from = "09:30", to = "12:25") => ({
    id,
    startsAt: at(`${day}T${from}`),
    endsAt: at(`${day}T${to}`),
  });
  const sat17 = celebration("17", "2026-10-17");
  const sat24 = celebration("24", "2026-10-24");
  const pick = (now: string, list = [sat24, sat17]) => currentOrNextCelebration(list, at(now))?.id;

  it("shows the next celebration on a day without one", () => {
    expect(pick("2026-10-16T15:00")).toBe("17"); // Friday
    expect(pick("2026-10-20T08:00")).toBe("24"); // Tuesday
  });

  it("shows today's celebration before and while it happens", () => {
    expect(pick("2026-10-17T07:00")).toBe("17");
    expect(pick("2026-10-17T10:05")).toBe("17");
  });

  it("keeps today's celebration after it ends, until midnight", () => {
    expect(pick("2026-10-17T12:25")).toBe("17");
    expect(pick("2026-10-17T23:59")).toBe("17");
  });

  it("moves to the next one at midnight", () => {
    expect(pick("2026-10-18T00:00")).toBe("24");
  });

  it("with two today, shows the one still to come after the first ends", () => {
    const evening = celebration("17-noite", "2026-10-17", "19:00", "21:00");
    const list = [evening, sat24, sat17];
    expect(pick("2026-10-17T10:05", list)).toBe("17");
    expect(pick("2026-10-17T13:00", list)).toBe("17-noite");
    expect(pick("2026-10-17T22:00", list)).toBe("17-noite");
  });

  it("still shows a cancelled celebration (the page says Cancelado)", () => {
    const cancelled = { ...sat17, status: "cancelled" };
    expect(currentOrNextCelebration([sat24, cancelled], at("2026-10-16T15:00"))).toBe(cancelled);
  });

  it("returns null when no celebration is coming", () => {
    expect(pick("2026-10-25T09:00")).toBeUndefined();
    expect(currentOrNextCelebration([], at("2026-10-16T15:00"))).toBeNull();
  });
});

describe("nextEvent", () => {
  const event = (id: string, from: string, to: string) => ({
    id,
    startsAt: at(from),
    endsAt: at(to),
    status: "scheduled" as "scheduled" | "cancelled",
  });
  // The seeded events, unsorted
  const celebration17 = event("celebracao-17", "2026-10-17T09:30", "2026-10-17T12:25");
  const rehearsal = event("ensaio", "2026-10-17T14:30", "2026-10-17T16:00");
  const externalUse = event("uso-externo", "2026-10-18T15:00", "2026-10-18T18:00");
  const events = [externalUse, rehearsal, celebration17];
  const pick = (now: string, list = events) => nextEvent(list, at(now))?.id ?? null;

  it("picks the first event to come, of any category", () => {
    expect(pick("2026-10-16T15:00")).toBe("celebracao-17");
    expect(pick("2026-10-17T13:00")).toBe("ensaio");
  });

  it("keeps an event while it is happening, until it ends", () => {
    expect(pick("2026-10-17T10:05")).toBe("celebracao-17");
    expect(pick("2026-10-17T12:25")).toBe("ensaio");
  });

  it("skips a cancelled event", () => {
    const cancelled = { ...celebration17, status: "cancelled" as const };
    expect(pick("2026-10-16T15:00", [rehearsal, cancelled])).toBe("ensaio");
  });

  it("returns null when nothing is coming", () => {
    expect(pick("2026-10-18T18:00")).toBeNull();
    expect(nextEvent([], at("2026-10-16T15:00"))).toBeNull();
  });
});

describe("findLocationConflicts", () => {
  const slot = (
    id: string | null,
    from: string,
    to: string,
    locationId: string | null = "salao",
    status: LocationSlot["status"] = "scheduled",
  ): LocationSlot => ({
    id,
    locationId,
    startsAt: at(`2026-10-17T${from}`),
    endsAt: at(`2026-10-17T${to}`),
    status,
  });

  // Saturday 17 Oct in the Salão principal (mockup "Gestão · Calendário")
  const celebracao = slot("celebracao", "09:30", "12:25");
  const ensaio = slot("ensaio", "14:30", "16:00");
  const ids = (list: LocationSlot[]) => list.map((e) => e.id);

  it("finds an event in the same place at overlapping times", () => {
    const aniversario = slot(null, "15:00", "17:00");
    expect(ids(findLocationConflicts(aniversario, [celebracao, ensaio]))).toEqual(["ensaio"]);
  });

  it("finds an event inside another one, and lists conflicts by start", () => {
    const allDay = slot(null, "08:00", "18:00");
    expect(ids(findLocationConflicts(allDay, [ensaio, celebracao]))).toEqual([
      "celebracao",
      "ensaio",
    ]);
  });

  it("lets events touch: one ends when the next starts", () => {
    expect(findLocationConflicts(slot(null, "12:00", "14:30"), [ensaio])).toEqual([]);
    expect(findLocationConflicts(slot(null, "16:00", "18:00"), [ensaio])).toEqual([]);
    // one minute more overlaps
    expect(ids(findLocationConflicts(slot(null, "12:00", "14:31"), [ensaio]))).toEqual(["ensaio"]);
  });

  it("ignores events in another place or without a place", () => {
    const sala2 = slot("sala2", "15:00", "16:00", "sala-2");
    const nowhere = slot("nowhere", "15:00", "16:00", null);
    expect(findLocationConflicts(slot(null, "14:00", "17:00"), [sala2, nowhere])).toEqual([]);
    const noPlace = slot(null, "14:00", "17:00", null);
    expect(findLocationConflicts(noPlace, [nowhere, ensaio])).toEqual([]);
  });

  it("never conflicts with a cancelled event, and a cancelled event frees the place", () => {
    const cancelled = slot("cancelled", "14:30", "16:00", "salao", "cancelled");
    expect(findLocationConflicts(slot(null, "15:00", "17:00"), [cancelled])).toEqual([]);
    const cancelledEvent = slot("x", "15:00", "17:00", "salao", "cancelled");
    expect(findLocationConflicts(cancelledEvent, [ensaio])).toEqual([]);
  });

  it("skips the event itself when editing it", () => {
    const moved = { ...ensaio, startsAt: at("2026-10-17T15:00") };
    expect(findLocationConflicts(moved, [celebracao, ensaio])).toEqual([]);
  });

  it("finds nothing when there are no other events", () => {
    expect(findLocationConflicts(celebracao, [])).toEqual([]);
  });
});

// The 17 Oct afternoon in the mockup: Ensaio 14:30–16:00 and a private
// Aniversário (externo) 15:00–17:00, both in the Salão principal.
const slot = (id: string, from: string, to: string, locationId: string | null = "salao"): Slot => ({
  id,
  startsAt: at(from),
  endsAt: at(to),
  locationId,
});

describe("seriesConflicts", () => {
  const ensaioSlot = slot("ensaio", "2026-10-17T14:30", "2026-10-17T16:00");
  const aniversario = slot("aniversario", "2026-10-17T15:00", "2026-10-17T17:00");
  const sala2 = slot("sala2", "2026-10-24T15:00", "2026-10-24T17:00", "sala2");

  it("warns on each date that overlaps, private slots included", () => {
    const dates = [
      { startsAt: at("2026-10-17T15:30"), endsAt: at("2026-10-17T16:30") },
      { startsAt: at("2026-10-24T15:30"), endsAt: at("2026-10-24T16:30") },
    ];
    const result = seriesConflicts(dates, "salao", [aniversario, sala2, ensaioSlot]);
    expect(result).toHaveLength(1);
    expect(result[0].startsAt).toEqual(at("2026-10-17T15:30"));
    expect(result[0].conflicts.map((s) => s.id)).toEqual(["ensaio", "aniversario"]);
  });

  it("finds nothing when the times only touch, or without a location", () => {
    const touching = [{ startsAt: at("2026-10-17T17:00"), endsAt: at("2026-10-17T18:00") }];
    expect(seriesConflicts(touching, "salao", [aniversario])).toEqual([]);
    const anywhere = [{ startsAt: at("2026-10-17T15:30"), endsAt: at("2026-10-17T16:30") }];
    expect(seriesConflicts(anywhere, null, [aniversario])).toEqual([]);
  });

  it("never warns an edited event about its own old slot", () => {
    const moved = [
      { id: "ensaio", startsAt: at("2026-10-17T14:00"), endsAt: at("2026-10-17T15:00") },
    ];
    expect(seriesConflicts(moved, "salao", [ensaioSlot])).toEqual([]);
  });

  it("lists dates in order and returns nothing for no dates", () => {
    const late = slot("late", "2026-10-31T19:00", "2026-10-31T21:00");
    const dates = [
      { startsAt: at("2026-10-31T19:30"), endsAt: at("2026-10-31T20:00") },
      { startsAt: at("2026-10-17T15:30"), endsAt: at("2026-10-17T16:30") },
    ];
    expect(
      seriesConflicts(dates, "salao", [late, aniversario]).map((d) => d.conflicts[0].id),
    ).toEqual(["aniversario", "late"]);
    expect(seriesConflicts([], "salao", [late])).toEqual([]);
  });
});

describe("calendarEntries", () => {
  const visible = (id: string, from: string, to: string) => ({
    id,
    startsAt: at(from),
    endsAt: at(to),
  });

  it("adds Reservado for slots of events I can't see, in time order", () => {
    const celebracao = visible("celebracao", "2026-10-17T09:30", "2026-10-17T12:25");
    const ensaioEvent = visible("ensaio", "2026-10-17T14:30", "2026-10-17T16:00");
    const entries = calendarEntries(
      [ensaioEvent, celebracao],
      [
        slot("celebracao", "2026-10-17T09:30", "2026-10-17T12:25"),
        slot("ensaio", "2026-10-17T14:30", "2026-10-17T16:00"),
        slot("aniversario", "2026-10-17T15:00", "2026-10-17T17:00"),
      ],
    );
    expect(entries.map((e) => [e.kind, e.id])).toEqual([
      ["event", "celebracao"],
      ["event", "ensaio"],
      ["reserved", "aniversario"],
    ]);
  });

  it("keeps a cancelled event I see, though it has no slot", () => {
    const cancelled = {
      ...visible("reuniao", "2026-10-21T19:30", "2026-10-21T21:00"),
      status: "cancelled",
    };
    expect(calendarEntries([cancelled], [])).toMatchObject([{ kind: "event", event: cancelled }]);
  });

  it("gives a reserved entry its time and place only", () => {
    const [entry] = calendarEntries(
      [],
      [slot("aniversario", "2026-10-17T15:00", "2026-10-17T17:00")],
    );
    expect(entry).toEqual({
      kind: "reserved",
      id: "aniversario",
      startsAt: at("2026-10-17T15:00"),
      endsAt: at("2026-10-17T17:00"),
      locationId: "salao",
    });
  });

  it("returns nothing for nothing", () => {
    expect(calendarEntries([], [])).toEqual([]);
  });
});

describe("week helpers", () => {
  it("starts the week on Sunday", () => {
    expect(weekStartOf("2026-10-17")).toBe("2026-10-11"); // a Saturday
    expect(weekStartOf("2026-10-11")).toBe("2026-10-11"); // the Sunday itself
    expect(weekStartOf("2026-11-02")).toBe("2026-11-01"); // across a month
  });

  it("lists the 7 days and covers them from midnight to midnight", () => {
    expect(weekDays("2026-10-25")).toEqual([
      "2026-10-25",
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
    ]);
    expect(weekRange("2026-10-25")).toEqual({
      from: at("2026-10-25T00:00"),
      to: at("2026-11-01T00:00"),
    });
  });
});

describe("layoutDay", () => {
  type Block = { id: string; startsAt: Date; endsAt: Date };
  const block = (id: string, from: string, to: string): Block => ({
    id,
    startsAt: at(from),
    endsAt: at(to),
  });
  const lanes = (blocks: ReturnType<typeof layoutDay<Block>>) =>
    blocks.map((b) => [b.item.id, b.lane, b.lanes]);

  it("places the celebration alone and the two afternoon events side by side", () => {
    const blocks = layoutDay(
      [
        block("aniversario", "2026-10-17T15:00", "2026-10-17T17:00"),
        block("celebracao", "2026-10-17T09:30", "2026-10-17T12:25"),
        block("ensaio", "2026-10-17T14:30", "2026-10-17T16:00"),
      ],
      "2026-10-17",
    );
    expect(lanes(blocks)).toEqual([
      ["celebracao", 0, 1],
      ["ensaio", 0, 2],
      ["aniversario", 1, 2],
    ]);
    expect(blocks[0]).toMatchObject({ startMinute: 570, endMinute: 745 });
  });

  it("keeps touching blocks in one lane", () => {
    const blocks = layoutDay(
      [
        block("a", "2026-10-17T12:00", "2026-10-17T14:00"),
        block("b", "2026-10-17T14:00", "2026-10-17T16:00"),
      ],
      "2026-10-17",
    );
    expect(lanes(blocks)).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ]);
  });

  it("reuses a free lane in a chain of overlaps", () => {
    // a overlaps b, b overlaps c, a ends when c starts
    const blocks = layoutDay(
      [
        block("a", "2026-10-17T09:00", "2026-10-17T10:00"),
        block("b", "2026-10-17T09:30", "2026-10-17T11:00"),
        block("c", "2026-10-17T10:00", "2026-10-17T12:00"),
      ],
      "2026-10-17",
    );
    expect(lanes(blocks)).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 2],
    ]);
  });

  it("draws a short event at least 30 minutes tall, so two in a row sit side by side", () => {
    const blocks = layoutDay(
      [
        block("a", "2026-10-17T19:00", "2026-10-17T19:10"),
        block("b", "2026-10-17T19:15", "2026-10-17T19:30"),
      ],
      "2026-10-17",
    );
    expect(blocks[0]).toMatchObject({ startMinute: 1140, endMinute: 1170, lane: 0, lanes: 2 });
    expect(blocks[1].lane).toBe(1);
  });

  it("cuts an event that passes midnight at 24:00", () => {
    const [late] = layoutDay(
      [block("vigilia", "2026-10-17T22:00", "2026-10-18T02:00")],
      "2026-10-17",
    );
    expect(late).toMatchObject({ startMinute: 1320, endMinute: 1440 });
  });

  it("returns nothing for an empty day", () => {
    expect(layoutDay([], "2026-10-17")).toEqual([]);
  });
});

describe("gridHours", () => {
  it("shows 08:00 to 20:00 by default", () => {
    expect(gridHours([])).toEqual({ from: 8, to: 20 });
    expect(gridHours([{ startMinute: 570, endMinute: 745 }])).toEqual({ from: 8, to: 20 });
  });

  it("widens to an early or a late event", () => {
    expect(gridHours([{ startMinute: 390, endMinute: 450 }])).toEqual({ from: 6, to: 20 });
    expect(gridHours([{ startMinute: 1170, endMinute: 1290 }])).toEqual({ from: 8, to: 22 });
  });
});
