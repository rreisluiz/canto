import { describe, it, expect } from "vitest";
import { accessOf, canConfigure, canEditEvent, canEditMinistry, canEditProgram } from "./access";

// Test people and ministries as seeded (docs/SEED.md)
const victor = { id: "victor", role: "member" as const };
const beatriz = { id: "beatriz", role: "member" as const };
const luiz = { id: "luiz", role: "admin" as const };
const louvor = { ministryId: "louvor", area: "worship" as const };
const midia = { ministryId: "midia", area: "media" as const };
const recepcao = { ministryId: "recepcao", area: null };
const lideranca = { ministryId: "lideranca", area: null };

describe("accessOf", () => {
  it("gives a member who leads nothing no management access", () => {
    expect(accessOf(victor, [])).toMatchObject({
      personId: "victor",
      isAdmin: false,
      leads: [],
      isSecretary: false,
      canManage: false,
      editsPeople: false,
      seesPeople: false,
      editsWorship: false,
      editsMedia: false,
      editsSermon: false,
    });
  });

  it("lets a Recepção leader manage, but edit neither Louvor nor Mídia", () => {
    const access = accessOf({ id: "juliana", role: "member" }, [recepcao]);
    expect(access.canManage).toBe(true);
    expect(access.leads).toEqual(["recepcao"]);
    expect(access.editsWorship).toBe(false);
    expect(access.editsMedia).toBe(false);
  });

  it("lets a Louvor leader edit Louvor only", () => {
    const access = accessOf(beatriz, [louvor]);
    expect(access.editsWorship).toBe(true);
    expect(access.editsMedia).toBe(false);
  });

  it("lets a Mídia leader edit Mídia only", () => {
    const access = accessOf({ id: "kadu", role: "member" }, [midia]);
    expect(access.editsMedia).toBe(true);
    expect(access.editsWorship).toBe(false);
  });

  it("gives an admin who leads nothing every area", () => {
    const access = accessOf(luiz, []);
    expect(access.isAdmin).toBe(true);
    expect(access.leads).toEqual([]);
    expect(access.canManage).toBe(true);
    expect(access.editsWorship).toBe(true);
    expect(access.editsMedia).toBe(true);
  });

  it("lets the Mensagem leader write the theme, and the admin too", () => {
    const mensagem = { ministryId: "mensagem", area: null };
    expect(accessOf({ id: "alexandre", role: "member" }, [mensagem], "mensagem").editsSermon).toBe(true);
    expect(accessOf(beatriz, [louvor], "mensagem").editsSermon).toBe(false);
    expect(accessOf(luiz, [], "mensagem").editsSermon).toBe(true);
    // No sermon position configured: only the admin.
    expect(accessOf({ id: "alexandre", role: "member" }, [mensagem]).editsSermon).toBe(false);
    expect(accessOf(luiz, []).editsSermon).toBe(true);
  });

  it("lets Secretaria edit people without managing anything else", () => {
    const access = accessOf({ id: "secretaria", role: "secretary" }, []);
    expect(access.isSecretary).toBe(true);
    expect(access.editsPeople).toBe(true);
    expect(access.seesPeople).toBe(true);
    expect(access.canManage).toBe(false);
    expect(access.isAdmin).toBe(false);
    expect(access.editsWorship).toBe(false);
  });

  it("lets leaders see Pessoas without editing people; admin edits", () => {
    const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);
    expect(juliana.seesPeople).toBe(true);
    expect(juliana.editsPeople).toBe(false);
    expect(accessOf(luiz, []).editsPeople).toBe(true);
    expect(accessOf(victor, []).seesPeople).toBe(false);
  });

  it("lets a group leader (no area) manage, like SQL is_leader()", () => {
    const access = accessOf(victor, [lideranca]);
    expect(access.canManage).toBe(true);
    expect(access.editsWorship).toBe(false);
  });
});

describe("canEditProgram", () => {
  it("allows the admin", () => {
    expect(canEditProgram(accessOf(luiz, []), "beatriz")).toBe(true);
  });

  it("allows the organizer, even without leading Louvor", () => {
    expect(canEditProgram(accessOf({ id: "juliana", role: "member" }, [recepcao]), "juliana")).toBe(
      true,
    );
  });

  it("allows a Louvor leader who is not the organizer (songs)", () => {
    expect(canEditProgram(accessOf(beatriz, [louvor]), "luiz")).toBe(true);
  });

  it("refuses a Recepção leader who is not the organizer", () => {
    expect(canEditProgram(accessOf({ id: "juliana", role: "member" }, [recepcao]), "beatriz")).toBe(
      false,
    );
  });

  it("refuses a member when the event has no organizer", () => {
    expect(canEditProgram(accessOf(victor, []), null)).toBe(false);
  });
});

describe("canEditEvent", () => {
  it("allows the organizer", () => {
    expect(canEditEvent(accessOf(beatriz, [louvor]), "beatriz")).toBe(true);
  });

  it("allows the admin on anyone's event, and on one without organizer", () => {
    expect(canEditEvent(accessOf(luiz, []), "beatriz")).toBe(true);
    expect(canEditEvent(accessOf(luiz, []), null)).toBe(true);
  });

  it("refuses a leader who doesn't organize it (a Louvor leader too)", () => {
    expect(canEditEvent(accessOf(beatriz, [louvor]), "juliana")).toBe(false);
  });

  it("refuses everyone but admin when the event has no organizer", () => {
    expect(canEditEvent(accessOf(beatriz, [louvor]), null)).toBe(false);
    expect(canEditEvent(accessOf(victor, []), null)).toBe(false);
  });

  it("lets any leader edit a fixed celebration (no organizer), never a member", () => {
    const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);
    expect(canEditEvent(juliana, null, true)).toBe(true);
    expect(canEditEvent(accessOf(beatriz, [louvor]), null, true)).toBe(true);
    expect(canEditEvent(accessOf(victor, []), null, true)).toBe(false);
  });

  it("keeps an extra celebration (not fixed) with its organizer and admin", () => {
    const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);
    expect(canEditEvent(juliana, "luiz", false)).toBe(false);
  });
});

describe("canEditProgram on fixed celebrations", () => {
  const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);

  it("lets any leader in on a fixed celebration", () => {
    expect(canEditProgram(juliana, null, true)).toBe(true);
    expect(canEditProgram(juliana, null)).toBe(false);
  });

  it("keeps members out", () => {
    expect(canEditProgram(accessOf(victor, []), null, true)).toBe(false);
  });
});

describe("canEditMinistry", () => {
  it("lets a leader manage only the ministry they lead", () => {
    const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);
    expect(canEditMinistry(juliana, "recepcao")).toBe(true);
    expect(canEditMinistry(juliana, "louvor")).toBe(false);
  });

  it("lets the admin manage every ministry", () => {
    expect(canEditMinistry(accessOf(luiz, []), "louvor")).toBe(true);
  });

  it("gives a member nothing, even one serving in the ministry", () => {
    expect(canEditMinistry(accessOf(victor, []), "louvor")).toBe(false);
  });
});

describe("the two levels of administration", () => {
  const director = accessOf({ id: "alexandre", role: "director" }, []);
  const technical = accessOf(luiz, []);

  it("the director runs the community like the technical admin", () => {
    expect(director.isAdmin).toBe(true);
    expect(canEditEvent(director, "beatriz")).toBe(true);
    expect(canEditMinistry(director, "louvor")).toBe(true);
  });

  it("only the technical admin changes ministries, lists and the system", () => {
    expect(director.isSystem).toBe(false);
    expect(canConfigure(director, "texts")).toBe(true);
    expect(canConfigure(director, "system")).toBe(false);
    expect(canConfigure(technical, "system")).toBe(true);
  });

  it("a coordinated Saturday is its coordinator's, not every leader's", () => {
    const leader = accessOf(beatriz, [louvor]);
    expect(canEditEvent(leader, null, true, { coordinatorId: "victor" })).toBe(false);
    expect(canEditEvent(accessOf(victor, []), null, true, { coordinatorId: "victor" })).toBe(true);
  });
});
