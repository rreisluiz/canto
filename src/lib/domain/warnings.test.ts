import { describe, it, expect } from "vitest";
import {
  assignmentWarnings,
  checkOverload,
  checkUnavailable,
  warningText,
  type AssignmentSlot,
} from "./warnings";
import type { AssignmentStatus, BusyAssignment, EventStatus } from "./types";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

type Busy = BusyAssignment & { what: string };

const busy = (
  personId: string,
  eventId: string,
  positionId: string,
  from: string,
  to: string,
  status: AssignmentStatus = "confirmed",
  eventStatus: EventStatus = "scheduled",
): Busy => ({
  personId,
  eventId,
  positionId,
  status,
  eventStatus,
  startsAt: at(from),
  endsAt: at(to),
  what: `${positionId} @ ${eventId}`,
});

const slot = (eventId: string, positionId: string, from: string, to: string): AssignmentSlot => ({
  eventId,
  positionId,
  startsAt: at(from),
  endsAt: at(to),
});

// Saturday 17 Oct (docs/SEED.md): the celebration and the afternoon rehearsal
const day = "2026-10-17";
const celebration = (positionId: string) =>
  slot("celebracao", positionId, `${day}T09:30`, `${day}T12:25`);

const assignments: Busy[] = [
  busy("kadu", "celebracao", "louvor-vocal", `${day}T09:30`, `${day}T12:25`, "pending"),
  busy("beatriz", "celebracao", "louvor-ministracao", `${day}T09:30`, `${day}T12:25`),
  busy("victor", "celebracao", "louvor-teclado", `${day}T09:30`, `${day}T12:25`),
  // Abertura com oração, 10:00–10:03
  busy("alexandre", "celebracao", "mensagem-oracao", `${day}T10:00`, `${day}T10:03`),
  busy("ruan", "celebracao", "recepcao", `${day}T09:30`, `${day}T12:25`, "declined"),
  // Kadu also sings on the 24th
  busy("kadu", "celebracao-24", "louvor-vocal", "2026-10-24T09:30", "2026-10-24T12:25"),
];

const check = (personId: string, where: AssignmentSlot, list: Busy[] = assignments) => {
  const { level, clashes } = checkOverload(personId, where, list);
  return { level, clashes: clashes.map((c) => [c.what, c.overlaps]) };
};

describe("checkOverload", () => {
  it("says times overlap for Kadu as Vocal and Filmagem at the same celebration", () => {
    expect(check("kadu", celebration("midia-filmagem"))).toEqual({
      level: "overlapping",
      clashes: [["louvor-vocal @ celebracao", true]],
    });
  });

  it("says already scheduled that day when the times don't overlap", () => {
    const rehearsal = slot("ensaio", "louvor-ministracao", `${day}T14:30`, `${day}T16:00`);
    expect(check("beatriz", rehearsal)).toEqual({
      level: "same_day",
      clashes: [["louvor-ministracao @ celebracao", false]],
    });
  });

  it("treats touching times as the same day, not overlapping", () => {
    // Louvor 1 starts at 10:03, when Alexandre's prayer ends
    const louvor1 = slot("celebracao", "louvor-vocal", `${day}T10:03`, `${day}T10:09`);
    expect(check("alexandre", louvor1).level).toBe("same_day");
    const oneMinuteEarlier = slot("celebracao", "louvor-vocal", `${day}T10:02`, `${day}T10:09`);
    expect(check("alexandre", oneMinuteEarlier).level).toBe("overlapping");
  });

  it("doesn't warn for the same position on the same event (one job)", () => {
    // Teclado for the whole event, and also on Ambientação (09:50–10:00)
    const ambientacao = slot("celebracao", "louvor-teclado", `${day}T09:50`, `${day}T10:00`);
    expect(check("victor", ambientacao)).toEqual({ level: "none", clashes: [] });
    // which also skips the assignment itself, when the grid checks a saved one
    expect(check("kadu", celebration("louvor-vocal")).level).toBe("none");
  });

  it("ignores declined assignments and cancelled events", () => {
    expect(check("ruan", celebration("midia-edicao")).level).toBe("none");
    const cancelledRehearsal = busy(
      "kadu",
      "ensaio",
      "louvor-vocal",
      `${day}T14:30`,
      `${day}T16:00`,
      "confirmed",
      "cancelled",
    );
    const meeting = slot("reuniao", "midia-filmagem", `${day}T15:00`, `${day}T16:00`);
    expect(check("kadu", meeting, [cancelledRehearsal]).level).toBe("none");
  });

  it("ignores other days and other people", () => {
    const nextWeek = slot("ensaio-24", "midia-filmagem", "2026-10-23T19:00", "2026-10-23T21:00");
    expect(check("kadu", nextWeek).level).toBe("none");
    expect(check("andrea", celebration("louvor-vocal")).level).toBe("none");
  });

  it("uses the São Paulo day: 22:00 is still the same Saturday", () => {
    const evening = slot("culto-jovem", "midia-filmagem", `${day}T22:00`, `${day}T23:30`);
    expect(check("kadu", evening)).toEqual({
      level: "same_day",
      clashes: [["louvor-vocal @ celebracao", false]],
    });
  });

  it("lists every clash by start, overlapping or not", () => {
    const busyDay = [
      busy("kadu", "ensaio", "louvor-vocal", `${day}T14:30`, `${day}T16:00`),
      ...assignments,
    ];
    expect(check("kadu", celebration("midia-filmagem"), busyDay)).toEqual({
      level: "overlapping",
      clashes: [
        ["louvor-vocal @ celebracao", true],
        ["louvor-vocal @ ensaio", false],
      ],
    });
  });

  it("finds nothing without assignments", () => {
    const none = { level: "none", clashes: [] };
    expect(check("kadu", celebration("midia-filmagem"), [])).toEqual(none);
  });
});

describe("checkUnavailable", () => {
  // "Indisponível de 20 a 27 out"
  const victorAway = { id: "u1", personId: "victor", startsOn: "2026-10-20", endsOn: "2026-10-27" };
  const kaduAway = { id: "u2", personId: "kadu", startsOn: "2026-11-07", endsOn: "2026-11-07" };
  const rows = [victorAway, kaduAway];

  it("finds the unavailability that covers the event's day", () => {
    expect(checkUnavailable("victor", at("2026-10-24T09:30"), rows)).toBe(victorAway);
  });

  it("counts the first and the last day", () => {
    expect(checkUnavailable("victor", at("2026-10-20T19:30"), rows)).toBe(victorAway);
    // 23:00 on the 27th is already the 28th in UTC
    expect(checkUnavailable("victor", at("2026-10-27T23:00"), rows)).toBe(victorAway);
    expect(checkUnavailable("kadu", at("2026-11-07T09:30"), rows)).toBe(kaduAway);
  });

  it("is free the day before and the day after", () => {
    expect(checkUnavailable("victor", at("2026-10-19T09:30"), rows)).toBeNull();
    expect(checkUnavailable("victor", at("2026-10-28T09:30"), rows)).toBeNull();
  });

  it("ignores other people and works without rows", () => {
    expect(checkUnavailable("beatriz", at("2026-10-24T09:30"), rows)).toBeNull();
    expect(checkUnavailable("victor", at("2026-10-24T09:30"), [])).toBeNull();
  });
});

describe("assignmentWarnings and warningText", () => {
  // 31 Oct: Kadu films the whole celebration and sings at the afternoon Ensaio.
  const d = "2026-10-31";
  const labeled = (b: Busy, label: string) => ({ ...b, label });
  const busyDay = [
    labeled(busy("kadu", "cel", "midia-filmagem", `${d}T09:30`, `${d}T12:25`), "Mídia · Filmagem"),
    labeled(busy("kadu", "ensaio", "louvor-vocal", `${d}T15:00`, `${d}T17:00`), "Louvor · Vocal"),
    labeled(busy("kadu", "ensaio2", "louvor-vocal", `${d}T18:00`, `${d}T19:00`), "Louvor · Vocal"),
    labeled(busy("ruan", "cel", "recepcao", `${d}T09:30`, `${d}T12:25`, "declined"), "Recepção"),
  ];
  const louvor2 = slot("cel", "louvor-vocal", `${d}T10:09`, `${d}T10:15`);
  const away = [{ personId: "victor", startsOn: "2026-10-20", endsOn: "2026-10-31" }];

  it("Kadu in Vocal on Louvor 2: times overlap with Filmagem, same day as the Ensaio", () => {
    const warnings = assignmentWarnings("kadu", louvor2, busyDay, []);
    expect(warnings).toEqual([
      { kind: "overlapping", labels: ["Mídia · Filmagem"] },
      { kind: "same_day", labels: ["Louvor · Vocal"] },
    ]);
    expect(warnings.map(warningText)).toEqual([
      "Horários coincidem · Mídia · Filmagem",
      "Já escalado neste dia · Louvor · Vocal",
    ]);
  });

  it("only same day when no time overlaps", () => {
    const afternoon = slot("outro", "audio", `${d}T13:00`, `${d}T14:00`);
    expect(assignmentWarnings("kadu", afternoon, busyDay, []).map(warningText)).toEqual([
      "Já escalado neste dia · Mídia · Filmagem, Louvor · Vocal",
    ]);
  });

  it("warns about an unavailability covering the day, with the range", () => {
    const warnings = assignmentWarnings("victor", louvor2, busyDay, away);
    expect(warnings).toEqual([{ kind: "unavailable", startsOn: "2026-10-20", endsOn: "2026-10-31" }]);
    expect(warningText(warnings[0])).toBe("Indisponível de 20 a 31 out");
  });

  it("says a one-day unavailability with em", () => {
    const one = [{ personId: "victor", startsOn: d, endsOn: d }];
    expect(assignmentWarnings("victor", louvor2, [], one).map(warningText)).toEqual([
      "Indisponível em 31 out",
    ]);
  });

  it("nothing for a free person, a declined assignment, or the same job", () => {
    expect(assignmentWarnings("andrea", louvor2, busyDay, away)).toEqual([]);
    expect(assignmentWarnings("ruan", slot("cel", "audio", `${d}T09:30`, `${d}T12:25`), busyDay, [])).toEqual([]);
    // Filmagem again on the same celebration (e.g. on one item): one job
    const filmagem = slot("cel", "midia-filmagem", `${d}T10:25`, `${d}T11:10`);
    expect(assignmentWarnings("kadu", filmagem, busyDay, []).map(warningText)).toEqual([
      "Já escalado neste dia · Louvor · Vocal",
    ]);
  });
});
