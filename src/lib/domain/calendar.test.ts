import { describe, it, expect } from "vitest";
import {
  calendarWindow,
  currentOrNextCelebration,
  groupByDay,
  historyStart,
  nextEvent,
  splitUpcomingAndPast,
} from "./calendar";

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
