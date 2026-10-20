import { describe, expect, it } from "vitest";
import { publicAgenda, type AgendaSlot } from "./agenda";

const at = (iso: string) => new Date(`${iso}-03:00`);

type E = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  locationId: string | null;
};

// The seed's week of 17 Oct and the next one.
const celebracao: E = {
  id: "cel-17",
  title: "Celebração",
  startsAt: at("2026-10-17T09:30:00"),
  endsAt: at("2026-10-17T12:25:00"),
  locationId: "salao",
};
const celebracao24: E = {
  ...celebracao,
  id: "cel-24",
  startsAt: at("2026-10-24T09:30:00"),
  endsAt: at("2026-10-24T12:25:00"),
};
const ensaio: AgendaSlot = {
  startsAt: at("2026-10-17T14:30:00"),
  endsAt: at("2026-10-17T16:00:00"),
  locationId: "salao",
  locationName: "Salão principal",
};
const usoExterno: AgendaSlot = {
  startsAt: at("2026-10-18T15:00:00"),
  endsAt: at("2026-10-18T18:00:00"),
  locationId: "sala2",
  locationName: "Sala 2",
};
const from = at("2026-10-16T00:00:00");
const to = at("2026-11-13T00:00:00"); // 4 weeks

describe("publicAgenda", () => {
  it("puts public events and Reservado by day, in time order, week by week", () => {
    const weeks = publicAgenda(
      [celebracao24, celebracao],
      [usoExterno, ensaio],
      from,
      to,
    );
    expect(weeks.map((w) => w.start)).toEqual([
      "2026-10-11",
      "2026-10-18",
      "2026-10-25",
      "2026-11-01",
      "2026-11-08",
    ]);
    const [first, second] = weeks;
    expect(first.days.map((d) => d.day)).toEqual(["2026-10-17"]);
    expect(first.days[0].entries.map((e) => e.kind)).toEqual([
      "event",
      "reserved",
    ]);
    expect(second.days.map((d) => d.day)).toEqual(["2026-10-18", "2026-10-24"]);
    expect(weeks[2].days).toEqual([]);
  });

  it("filters by place: events and slots elsewhere, and events with no place, leave", () => {
    const noPlace: E = { ...celebracao, id: "x", locationId: null };
    const weeks = publicAgenda(
      [celebracao, noPlace],
      [ensaio, usoExterno],
      from,
      to,
      "sala2",
    );
    expect(
      weeks.flatMap((w) => w.days.flatMap((d) => d.entries)).map((e) => e.kind),
    ).toEqual(["reserved"]);
  });

  it("leaves out what is outside the window", () => {
    const before: E = {
      ...celebracao,
      id: "old",
      startsAt: at("2026-10-10T09:30:00"),
      endsAt: at("2026-10-10T12:25:00"),
    };
    const weeks = publicAgenda([before], [], from, to);
    expect(weeks.every((w) => w.days.length === 0)).toBe(true);
  });

  it("an empty agenda still lists its weeks", () => {
    expect(publicAgenda([], [], from, to)).toHaveLength(5);
  });

  it("an event at 22:00 stays on its São Paulo day", () => {
    const late: E = {
      ...celebracao,
      id: "late",
      startsAt: at("2026-10-20T22:00:00"),
      endsAt: at("2026-10-20T23:00:00"),
    };
    const [, second] = publicAgenda([late], [], from, to);
    expect(second.days.map((d) => d.day)).toEqual(["2026-10-20"]);
  });
});
