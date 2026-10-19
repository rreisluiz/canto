import { describe, it, expect } from "vitest";
import {
  buildMonthWhatsAppText,
  mediaMark,
  buildScheduleGrid,
  songsStatus,
  songsStatusLabel,
  worshipMark,
  yearOverview,
  type GridAssignment,
  type GridEvent,
  type GridItem,
  type GridPosition,
} from "./schedule";

const at = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00-03:00`);

const item = (
  id: string,
  position: number,
  title: string,
  start: string,
  end: string,
  more: Partial<GridItem> = {},
): GridItem => ({
  id,
  position,
  title,
  startsAt: at("2026-10-17", start),
  endsAt: at("2026-10-17", end),
  neededPositionId: null,
  needsSong: false,
  songCount: 0,
  ...more,
});

// The seed's Saturday (docs/SEED.md), shortened.
const sat17: GridEvent = {
  id: "sat17",
  title: "Celebração",
  startsAt: at("2026-10-17", "09:30"),
  endsAt: at("2026-10-17", "12:25"),
  status: "scheduled",
  cancelReason: null,
  isWorship: true,
  publishedAt: at("2026-10-12", "20:00"),
  items: [
    item("abertura", 4, "Abertura com oração", "10:00", "10:03", { neededPositionId: "oracao" }),
    item("louvor2", 6, "Louvor 2", "10:09", "10:15", { needsSong: true, songCount: 2 }),
    item("louvor3", 7, "Louvor 3", "10:15", "10:16", { needsSong: true }),
    item("final", 13, "Oração final", "11:15", "11:17", { neededPositionId: "oracao" }),
  ],
};
const sat24: GridEvent = {
  ...sat17,
  id: "sat24",
  startsAt: at("2026-10-24", "09:30"),
  endsAt: at("2026-10-24", "12:25"),
  items: [],
};

const vocal: GridPosition = {
  id: "vocal",
  name: "Vocal",
  ministryId: "louvor",
  ministryName: "Louvor",
};
const teclado: GridPosition = { ...vocal, id: "teclado", name: "Teclado" };
const oracao: GridPosition = {
  id: "oracao",
  name: "Oração",
  ministryId: "mensagem",
  ministryName: "Mensagem",
};

const assignment = (
  id: string,
  eventId: string,
  positionId: string,
  personId: string,
  personName: string,
  more: Partial<GridAssignment> = {},
): GridAssignment => ({
  id,
  eventId,
  itemId: null,
  positionId,
  personId,
  personName,
  personPhoto: null,
  status: "confirmed",
  ...more,
});

describe("buildScheduleGrid", () => {
  it("puts each person in the cell of their position and event, by name", () => {
    const grid = buildScheduleGrid(
      [sat24, sat17],
      [vocal, teclado],
      [
        assignment("1", "sat17", "vocal", "rennan", "Rennan", { status: "pending" }),
        assignment("2", "sat17", "vocal", "andrea", "Andréa"),
        assignment("3", "sat24", "teclado", "victor", "Victor"),
      ],
      [],
      [],
    );
    expect(grid.columns.map((c) => c.id)).toEqual(["sat17", "sat24"]);
    expect(grid.rows.map((r) => r.position.name)).toEqual(["Vocal", "Teclado"]);
    expect(grid.rows[0].cells[0].people.map((p) => [p.personName, p.status])).toEqual([
      ["Andréa", "confirmed"],
      ["Rennan", "pending"],
    ]);
    expect(grid.rows[0].cells[1].people).toEqual([]);
    expect(grid.rows[1].cells[1].people.map((p) => p.personName)).toEqual(["Victor"]);
  });

  it("is empty without events, and keeps the rows", () => {
    const grid = buildScheduleGrid([], [vocal], [], [], []);
    expect(grid.columns).toEqual([]);
    expect(grid.rows).toEqual([{ position: vocal, cells: [] }]);
  });

  it("shows a person once with two assignments in the cell, least settled status", () => {
    const grid = buildScheduleGrid(
      [sat17],
      [oracao],
      [
        assignment("1", "sat17", "oracao", "luiz", "Luiz", { itemId: "abertura" }),
        assignment("2", "sat17", "oracao", "luiz", "Luiz", { itemId: "final", status: "pending" }),
      ],
      [],
      [],
    );
    const [person] = grid.rows[0].cells[0].people;
    expect(person.status).toBe("pending");
    expect(person.assignmentIds).toEqual(["1", "2"]);
    expect(grid.rows[0].cells[0].open).toBe(false);
  });

  it("marks Vaga aberta and offers the open item first", () => {
    const grid = buildScheduleGrid(
      [sat17],
      [oracao, vocal],
      [assignment("1", "sat17", "oracao", "luiz", "Luiz", { itemId: "final" })],
      [],
      [],
    );
    const cell = grid.rows[0].cells[0];
    expect(cell.open).toBe(true);
    expect(cell.targets.map((target) => target.itemId)).toEqual(["abertura", "final", null]);
    expect(cell.defaultTarget).toBe(0);
    // Vocal needs no item: the whole event only.
    expect(grid.rows[1].cells[0].targets.map((target) => target.title)).toEqual([
      "Equipe do evento",
    ]);
    expect(grid.rows[1].cells[0].open).toBe(false);
  });

  it("chooses the open item even when it isn't the first one", () => {
    const grid = buildScheduleGrid(
      [sat17],
      [oracao],
      [assignment("1", "sat17", "oracao", "luiz", "Luiz", { itemId: "abertura" })],
      [],
      [],
    );
    expect(grid.rows[0].cells[0].defaultTarget).toBe(1);
  });

  it("ignores a declined assignment: it fills nothing and gets no warnings", () => {
    const grid = buildScheduleGrid(
      [sat17],
      [oracao],
      [
        assignment("1", "sat17", "oracao", "luiz", "Luiz", { status: "declined" }),
        assignment("2", "sat17", "oracao", "alex", "Alexandre", { itemId: "final" }),
      ],
      [{ personId: "luiz", startsOn: "2026-10-17", endsOn: "2026-10-17" }],
      [],
    );
    const cell = grid.rows[0].cells[0];
    expect(cell.open).toBe(true); // Abertura: Luiz declined.
    expect(cell.people.find((p) => p.personId === "luiz")).toMatchObject({
      status: "declined",
      warnings: [],
    });
  });

  it("warns Horários coincidem when Kadu also films during Louvor 2", () => {
    const grid = buildScheduleGrid(
      [sat17],
      [vocal],
      [assignment("1", "sat17", "vocal", "kadu", "Kadu")],
      [],
      [
        {
          personId: "kadu",
          eventId: "sat17",
          positionId: "filmagem",
          status: "pending",
          eventStatus: "scheduled",
          startsAt: at("2026-10-17", "10:09"),
          endsAt: at("2026-10-17", "10:15"),
          label: "Mídia e Comunicação · Filmagem",
        },
        // His own Vocal assignment is never a clash with itself.
        {
          personId: "kadu",
          eventId: "sat17",
          positionId: "vocal",
          status: "confirmed",
          eventStatus: "scheduled",
          startsAt: at("2026-10-17", "09:30"),
          endsAt: at("2026-10-17", "12:25"),
          label: "Louvor · Vocal",
        },
      ],
    );
    expect(grid.rows[0].cells[0].people[0].warnings).toEqual([
      { kind: "overlapping", labels: ["Mídia e Comunicação · Filmagem"] },
    ]);
  });

  it("warns about an unavailability covering the day", () => {
    const grid = buildScheduleGrid(
      [sat24],
      [teclado],
      [assignment("1", "sat24", "teclado", "manu", "Manu")],
      [{ personId: "manu", startsOn: "2026-10-20", endsOn: "2026-10-27" }],
      [],
    );
    expect(grid.rows[0].cells[0].people[0].warnings).toEqual([
      { kind: "unavailable", startsOn: "2026-10-20", endsOn: "2026-10-27" },
    ]);
  });

  it("shows who was on a cancelled event, with no warnings, open positions or targets", () => {
    const cancelled = { ...sat17, status: "cancelled" as const };
    const grid = buildScheduleGrid(
      [cancelled],
      [oracao],
      [assignment("1", "sat17", "oracao", "luiz", "Luiz", { itemId: "final" })],
      [{ personId: "luiz", startsOn: "2026-10-17", endsOn: "2026-10-17" }],
      [],
    );
    const cell = grid.rows[0].cells[0];
    expect(cell.people.map((p) => [p.personName, p.warnings])).toEqual([["Luiz", []]]);
    expect(cell.open).toBe(false);
    expect(cell.targets).toEqual([]);
  });
});

describe("songsStatus", () => {
  it("lists the items still missing a song", () => {
    const status = songsStatus(sat17);
    expect(status).toEqual({ kind: "missing", titles: ["Louvor 3"] });
    expect(songsStatusLabel(status)).toBe("falta Louvor 3");
    expect(songsStatusLabel({ kind: "missing", titles: ["a", "b"] })).toBe("faltam 2 itens");
  });

  it("counts the songs when nothing is missing", () => {
    const ready = {
      ...sat17,
      items: sat17.items.map((i) => (i.needsSong ? { ...i, songCount: 3 } : i)),
    };
    expect(songsStatus(ready)).toEqual({ kind: "ok", count: 6 });
    expect(songsStatusLabel({ kind: "ok", count: 1 })).toBe("1 música");
  });

  it("says sem programação, nenhuma or Cancelada", () => {
    expect(songsStatusLabel(songsStatus(sat24))).toBe("— sem programação");
    const noSongs = { ...sat17, items: [item("x", 1, "Abertura", "10:00", "10:03")] };
    expect(songsStatusLabel(songsStatus(noSongs))).toBe("— nenhuma");
    expect(songsStatus({ ...sat17, status: "cancelled" })).toEqual({ kind: "cancelled" });
  });
});

describe("worshipMark", () => {
  it("follows the order a Louvor leader works", () => {
    expect(worshipMark({ ...sat17, status: "cancelled" }, 5)).toBe("cancelled");
    expect(worshipMark(sat17, 0)).toBe("missing_people");
    expect(worshipMark(sat17, 5)).toBe("missing_songs");
    const ready = { ...sat17, items: [] };
    expect(worshipMark({ ...ready, publishedAt: null }, 5)).toBe("draft");
    expect(worshipMark(ready, 5)).toBe("complete");
  });
});

describe("yearOverview", () => {
  const event = (id: string, day: string, status: "scheduled" | "cancelled" = "scheduled") => ({
    id,
    startsAt: at(day, "09:30"),
    status,
  });

  it("marks October's Saturdays, a cancelled one and the ones without celebration", () => {
    const months = yearOverview(
      2026,
      [event("17", "2026-10-17"), event("24", "2026-10-24"), event("31", "2026-10-31", "cancelled")],
      (e) => (e.status === "cancelled" ? "cancelled" : "draft"),
    );
    expect(months).toHaveLength(12);
    const october = months[9];
    expect(october.month).toBe("2026-10");
    expect(october.days.map((d) => [d.day, d.mark])).toEqual([
      ["2026-10-03", "none"],
      ["2026-10-10", "none"],
      ["2026-10-17", "draft"],
      ["2026-10-24", "draft"],
      ["2026-10-31", "cancelled"],
    ]);
  });

  it("adds a celebration on another day, and ignores other years", () => {
    const months = yearOverview(
      2026,
      [event("seg", "2026-10-12"), event("old", "2025-10-11")],
      () => "complete",
    );
    expect(months[9].days.map((d) => d.day)).toEqual([
      "2026-10-03",
      "2026-10-10",
      "2026-10-12",
      "2026-10-17",
      "2026-10-24",
      "2026-10-31",
    ]);
    expect(months.flatMap((m) => m.days).some((d) => d.event?.id === "old")).toBe(false);
  });

  it("has every Saturday of an empty year (52 in 2027)", () => {
    const days = yearOverview(2027, [], () => "complete").flatMap((m) => m.days);
    expect(days).toHaveLength(52);
    expect(days.every((d) => d.mark === "none")).toBe(true);
  });
});

describe("buildMonthWhatsAppText", () => {
  it("writes each Saturday with its positions, a definir and Cancelada", () => {
    const cancelled = {
      ...sat24,
      id: "sat31",
      startsAt: at("2026-10-31", "09:30"),
      status: "cancelled" as const,
      cancelReason: "acampamento",
    };
    const grid = buildScheduleGrid(
      [sat17, cancelled],
      [vocal, teclado],
      [
        assignment("1", "sat17", "vocal", "rennan", "Rennan"),
        assignment("2", "sat17", "vocal", "andrea", "Andréa"),
        assignment("3", "sat17", "vocal", "kadu", "Kadu", { status: "declined" }),
      ],
      [],
      [],
    );
    expect(
      buildMonthWhatsAppText(
        "Escala do Ministério de Louvor · outubro de 2026",
        grid,
        "https://canto-epopeia.vercel.app/minhas-escalas",
      ),
    ).toBe(
      [
        "*Escala do Ministério de Louvor · outubro de 2026*",
        "",
        "*sábado, 17 de outubro*",
        "Vocal: Andréa, Rennan",
        "Teclado: a definir",
        "",
        "*sábado, 31 de outubro*",
        "Cancelada — acampamento",
        "",
        "Confirme no app: https://canto-epopeia.vercel.app/minhas-escalas",
      ].join("\n"),
    );
  });

  it("puts the title of an event that isn't a celebration after its date", () => {
    const meeting = {
      ...sat24,
      id: "ensaio",
      title: "Ensaio",
      isWorship: false,
      startsAt: at("2026-10-21", "20:00"),
    };
    const text = buildMonthWhatsAppText("X", buildScheduleGrid([meeting], [], [], [], []), "u");
    expect(text).toContain("· Ensaio*");
    expect(text).toContain("21 de outubro");
  });
});

describe("mediaMark", () => {
  it("Cancelada, then Falta gente when nobody of Mídia serves, else Completa", () => {
    expect(mediaMark({ status: "cancelled" }, 3)).toBe("cancelled");
    expect(mediaMark({ status: "scheduled" }, 0)).toBe("missing_people");
    expect(mediaMark({ status: "scheduled" }, 1)).toBe("complete");
  });
});
