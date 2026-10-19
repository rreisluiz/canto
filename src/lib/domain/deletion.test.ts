import { describe, it, expect } from "vitest";
import {
  canDeleteEvent,
  deletionSummary,
  deletionSummaryParts,
  mayDelete,
  scopeDeleteVerdict,
  type DeletionCounts,
} from "./deletion";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);
const now = at("2026-10-19T10:00");

const beatriz = { personId: "beatriz", isAdmin: false };
const juliana = { personId: "juliana", isAdmin: false };
const luiz = { personId: "luiz", isAdmin: true };

// Beatriz's meeting, created by mistake for next week
const meeting = { organizerId: "beatriz", startsAt: at("2026-10-28T19:30"), fixed: false };
const pastMeeting = { ...meeting, startsAt: at("2026-10-14T19:30") };
const saturday = { organizerId: null, startsAt: at("2026-10-24T09:30"), fixed: true };

describe("canDeleteEvent", () => {
  it("lets the organizer delete a future event nobody answered", () => {
    expect(canDeleteEvent(beatriz, meeting, 0, now)).toEqual({ kind: "allowed" });
  });

  it("lets the admin delete it too, with the plain question", () => {
    expect(canDeleteEvent(luiz, meeting, 0, now)).toEqual({ kind: "allowed" });
  });

  it("refuses a leader who isn't the organizer", () => {
    expect(canDeleteEvent(juliana, meeting, 0, now)).toEqual({
      kind: "not_allowed",
      reason: "not_organizer",
    });
  });

  it("refuses an event without organizer to everyone but the admin", () => {
    const seeded = { ...meeting, organizerId: null };
    expect(canDeleteEvent(beatriz, seeded, 0, now).kind).toBe("not_allowed");
    expect(canDeleteEvent(luiz, seeded, 0, now).kind).toBe("allowed");
  });

  it("leaves an event with an answered escala to the admin", () => {
    expect(canDeleteEvent(beatriz, meeting, 2, now)).toEqual({
      kind: "not_allowed",
      reason: "answered",
    });
    expect(canDeleteEvent(luiz, meeting, 2, now)).toEqual({
      kind: "admin_only",
      started: false,
      answered: 2,
    });
  });

  it("leaves an event that started to the admin, from its start time on", () => {
    const startsNow = { ...meeting, startsAt: now };
    expect(canDeleteEvent(beatriz, startsNow, 0, now)).toEqual({
      kind: "not_allowed",
      reason: "started",
    });
    expect(canDeleteEvent(beatriz, startsNow, 0, at("2026-10-19T09:59")).kind).toBe("allowed");
    expect(canDeleteEvent(luiz, pastMeeting, 1, now)).toEqual({
      kind: "admin_only",
      started: true,
      answered: 1,
    });
  });

  it("never deletes a fixed celebration, not even as admin", () => {
    expect(canDeleteEvent(luiz, saturday, 0, now)).toEqual({ kind: "fixed" });
    expect(canDeleteEvent(beatriz, { ...saturday, organizerId: "beatriz" }, 0, now)).toEqual({
      kind: "fixed",
    });
  });
});

describe("mayDelete", () => {
  it("is true for the plain and the admin's question only", () => {
    expect(mayDelete({ kind: "allowed" })).toBe(true);
    expect(mayDelete({ kind: "admin_only", started: true, answered: 0 })).toBe(true);
    expect(mayDelete({ kind: "fixed" })).toBe(false);
    expect(mayDelete({ kind: "not_allowed", reason: "answered" })).toBe(false);
  });
});

describe("scopeDeleteVerdict", () => {
  it("allows a series scope when every event allows it", () => {
    expect(scopeDeleteVerdict([{ kind: "allowed" }, { kind: "allowed" }])).toEqual({
      kind: "allowed",
    });
  });

  it("refuses the whole scope when one event is refused", () => {
    expect(
      scopeDeleteVerdict([{ kind: "allowed" }, { kind: "not_allowed", reason: "answered" }]),
    ).toEqual({ kind: "not_allowed", reason: "answered" });
  });

  it("adds up the answers of the admin's events", () => {
    expect(
      scopeDeleteVerdict([
        { kind: "admin_only", started: false, answered: 2 },
        { kind: "allowed" },
        { kind: "admin_only", started: false, answered: 1 },
      ]),
    ).toEqual({ kind: "admin_only", started: false, answered: 3 });
  });

  it("refuses an empty scope", () => {
    expect(scopeDeleteVerdict([]).kind).toBe("not_allowed");
  });
});

describe("deletionSummary", () => {
  const counts = (patch: Partial<DeletionCounts>): DeletionCounts => ({
    events: 1,
    items: 0,
    songs: 0,
    assignments: 0,
    answered: 0,
    guests: 0,
    ...patch,
  });

  it("says what a celebration-like event takes with it", () => {
    expect(deletionSummary(counts({ items: 16, songs: 4, assignments: 7, answered: 2 }))).toBe(
      "Serão excluídos: 16 itens da programação, 4 músicas e 7 escalas (2 já respondidas).",
    );
  });

  it("puts the answered count in its own strong part", () => {
    const parts = deletionSummaryParts(counts({ assignments: 7, answered: 2 }));
    expect(parts.filter((part) => part.strong)).toEqual([
      { text: "2 já respondidas", strong: true },
    ]);
  });

  it("names the events of a series scope, and the guests", () => {
    expect(deletionSummary(counts({ events: 3, items: 3, guests: 2 }))).toBe(
      "Serão excluídos: 3 eventos, 3 itens da programação e 2 convidados.",
    );
  });

  it("agrees with one thing, and with only feminine words", () => {
    expect(deletionSummary(counts({ items: 1 }))).toBe("Será excluído: 1 item da programação.");
    expect(deletionSummary(counts({ assignments: 1 }))).toBe("Será excluída: 1 escala.");
    expect(deletionSummary(counts({ songs: 4, assignments: 7 }))).toBe(
      "Serão excluídas: 4 músicas e 7 escalas.",
    );
  });

  it("says when every escala was answered", () => {
    expect(deletionSummary(counts({ assignments: 1, answered: 1 }))).toBe(
      "Será excluída: 1 escala (já respondida).",
    );
    expect(deletionSummary(counts({ assignments: 3, answered: 3 }))).toBe(
      "Serão excluídas: 3 escalas (todas já respondidas).",
    );
  });

  it("says only the event goes when it has nothing under it", () => {
    expect(deletionSummary(counts({}))).toBe(
      "Só o evento é excluído: ele não tem programação, músicas, escalas nem convidados.",
    );
  });
});
