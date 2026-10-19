import { describe, it, expect } from "vitest";
import { canSeeEvent, canViewProgram, type EventAudience, type Viewer } from "./visibility";

// Test people as seeded (docs/SEED.md)
const person = (personId: string, details: Partial<Viewer> = {}): Viewer => ({
  personId,
  isAdmin: false,
  isLeader: false,
  memberOf: [],
  servesIn: [],
  ...details,
});
const luiz = person("luiz", { isAdmin: true });
const beatriz = person("beatriz", { isLeader: true, memberOf: ["louvor"], servesIn: ["louvor"] });
const victor = person("victor", { memberOf: ["louvor"], servesIn: ["louvor"] });
const juliana = person("juliana", { isLeader: true, memberOf: ["recepcao", "midia"] });
const nicolas = person("nicolas");

const event = (
  visibility: EventAudience["visibility"],
  details: Partial<EventAudience> = {},
): EventAudience => ({
  visibility,
  ministryId: visibility === "ministry" ? "louvor" : null,
  organizerId: null,
  assignedIds: [],
  guestIds: [],
  ...details,
});

describe("canSeeEvent", () => {
  it("shows a public event to everyone, visitors included", () => {
    expect(canSeeEvent(null, event("public"))).toBe(true);
    expect(canSeeEvent(nicolas, event("public"))).toBe(true);
  });

  it("shows a members event to any member, never to a visitor", () => {
    expect(canSeeEvent(nicolas, event("members"))).toBe(true);
    expect(canSeeEvent(null, event("members"))).toBe(false);
  });

  it("shows a Liderança meeting to leaders and admin, not to plain members", () => {
    const meeting = event("team");
    expect(canSeeEvent(juliana, meeting)).toBe(true);
    expect(canSeeEvent(luiz, meeting)).toBe(true);
    expect(canSeeEvent(victor, meeting)).toBe(false);
    expect(canSeeEvent(null, meeting)).toBe(false);
  });

  it("shows a Louvor-only Ensaio to Louvor and admin, not to a leader of another ministry", () => {
    const ensaio = event("ministry");
    expect(canSeeEvent(victor, ensaio)).toBe(true);
    expect(canSeeEvent(beatriz, ensaio)).toBe(true);
    expect(canSeeEvent(luiz, ensaio)).toBe(true);
    expect(canSeeEvent(juliana, ensaio)).toBe(false);
    expect(canSeeEvent(nicolas, ensaio)).toBe(false);
  });

  it("counts a position in the ministry without a membership row", () => {
    const kadu = person("kadu", { servesIn: ["louvor"] });
    expect(canSeeEvent(kadu, event("ministry"))).toBe(true);
  });

  it("shows a private event to its guests", () => {
    expect(canSeeEvent(victor, event("team", { guestIds: ["victor"] }))).toBe(true);
    expect(canSeeEvent(nicolas, event("ministry", { guestIds: ["nicolas"] }))).toBe(true);
  });

  it("shows a private event to the people assigned", () => {
    expect(canSeeEvent(nicolas, event("team", { assignedIds: ["nicolas"] }))).toBe(true);
    expect(canSeeEvent(nicolas, event("ministry", { assignedIds: ["nicolas"] }))).toBe(true);
  });

  it("always shows an event to its organizer", () => {
    // Juliana organizes a meeting private to Louvor, a ministry she isn't in
    expect(canSeeEvent(juliana, event("ministry", { organizerId: "juliana" }))).toBe(true);
  });

  it("never lets a guest list or organizer open a private event to a visitor", () => {
    expect(canSeeEvent(null, event("team", { organizerId: "luiz", guestIds: ["victor"] }))).toBe(
      false,
    );
  });

  it("hides a Ministério event without a ministry from non-admins", () => {
    expect(canSeeEvent(victor, event("ministry", { ministryId: null }))).toBe(false);
    expect(canSeeEvent(luiz, event("ministry", { ministryId: null }))).toBe(true);
  });
});

describe("canViewProgram", () => {
  const member = { isAdmin: false, isLeader: false, isAssigned: false };

  it("shows a published program to whoever sees the event", () => {
    expect(canViewProgram({ ...member, published: true })).toBe(true);
  });

  it("hides a rascunho from a member outside the team", () => {
    expect(canViewProgram({ ...member, published: false })).toBe(false);
  });

  it("shows a rascunho to admin, leaders and the people assigned", () => {
    expect(canViewProgram({ ...member, published: false, isAdmin: true })).toBe(true);
    expect(canViewProgram({ ...member, published: false, isLeader: true })).toBe(true);
    expect(canViewProgram({ ...member, published: false, isAssigned: true })).toBe(true);
  });
});
