import { describe, it, expect } from "vitest";
import {
  calendarWindow,
  filterMine,
  groupByDay,
  historyStart,
  splitUpcomingAndPast,
} from "./calendar";
import type { MyAssignment } from "./types";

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

describe("filterMine", () => {
  const ids = (r: { events: { id: string }[] }) => r.events.map((e) => e.id);

  it("keeps nothing when I have no assignments", () => {
    expect(filterMine(seeded, [])).toEqual({ events: [], hiddenDeclined: 0 });
  });

  it("keeps events with a pending or confirmed assignment, in the given order", () => {
    const mine: MyAssignment[] = [
      { eventId: "e4", status: "confirmed" },
      { eventId: "e1", status: "pending" },
    ];
    const result = filterMine([celebracao17, celebracao24], mine);
    expect(ids(result)).toEqual(["e1", "e4"]);
    expect(result.hiddenDeclined).toBe(0);
  });

  it("hides an event where I declined everything, and counts it", () => {
    const mine: MyAssignment[] = [
      { eventId: "e1", status: "confirmed" },
      { eventId: "e4", status: "declined" },
    ];
    const result = filterMine(seeded, mine);
    expect(ids(result)).toEqual(["e1"]);
    expect(result.hiddenDeclined).toBe(1);
  });

  it("keeps an event where I declined one position but serve in another", () => {
    // Kadu on 17 Oct: Louvor · Vocal pending, Mídia · Filmagem declined
    const mine: MyAssignment[] = [
      { eventId: "e1", status: "declined" },
      { eventId: "e1", status: "pending" },
    ];
    const result = filterMine(seeded, mine);
    expect(ids(result)).toEqual(["e1"]);
    expect(result.hiddenDeclined).toBe(0);
  });

  it("counts only declined events inside the list it is given", () => {
    const mine: MyAssignment[] = [{ eventId: "outside-window", status: "declined" }];
    expect(filterMine(seeded, mine)).toEqual({ events: [], hiddenDeclined: 0 });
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
