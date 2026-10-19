import { describe, it, expect } from "vitest";
import { accessOf } from "./access";
import {
  canChangeAdmin,
  canChangeLeader,
  canEditPerson,
  canEditPhoto,
  canInvitePerson,
  canRemoveFromTeam,
  inviteOffer,
  parsePersonForm,
  teamRows,
  teamsLine,
} from "./team";

// Test people as seeded (docs/SEED.md)
const louvor = { ministryId: "louvor", area: "worship" as const };
const recepcao = { ministryId: "recepcao", area: null };
const beatriz = accessOf({ id: "beatriz", role: "member" }, [louvor]);
const juliana = accessOf({ id: "juliana", role: "member" }, [recepcao]);
const victor = accessOf({ id: "victor", role: "member" }, []);
const secretaria = accessOf({ id: "sec", role: "secretary" }, []);
const luiz = accessOf({ id: "luiz", role: "admin" }, []);

describe("canEditPerson and canEditPhoto", () => {
  it("lets only Secretaria and admin edit people", () => {
    expect(canEditPerson(secretaria)).toBe(true);
    expect(canEditPerson(luiz)).toBe(true);
    expect(canEditPerson(beatriz)).toBe(false);
    expect(canEditPerson(victor)).toBe(false);
  });

  it("lets each person change their own photo, and nobody else's", () => {
    expect(canEditPhoto(victor, "victor")).toBe(true);
    expect(canEditPhoto(victor, "beatriz")).toBe(false);
    expect(canEditPhoto(secretaria, "victor")).toBe(true);
  });
});

describe("canChangeLeader and canRemoveFromTeam", () => {
  it("lets Beatriz make Andréa Líder of Louvor", () => {
    expect(canChangeLeader(beatriz, "louvor", ["beatriz"], "andrea", true)).toBe(true);
  });

  it("never lets the last leader go by a leader's hand", () => {
    expect(canChangeLeader(beatriz, "louvor", ["beatriz"], "beatriz", false)).toBe(false);
    expect(canRemoveFromTeam(beatriz, "louvor", ["beatriz"], "beatriz")).toBe(false);
  });

  it("lets a leader step down when another leader stays", () => {
    expect(canChangeLeader(beatriz, "louvor", ["beatriz", "andrea"], "beatriz", false)).toBe(true);
  });

  it("lets a leader remove a member who isn't a leader", () => {
    expect(canRemoveFromTeam(beatriz, "louvor", ["beatriz"], "kadu")).toBe(true);
  });

  it("lets the admin remove the last leader", () => {
    expect(canRemoveFromTeam(luiz, "louvor", ["beatriz"], "beatriz")).toBe(true);
  });

  it("refuses leaders of another ministry and Secretaria", () => {
    expect(canChangeLeader(juliana, "louvor", ["beatriz"], "andrea", true)).toBe(false);
    expect(canRemoveFromTeam(secretaria, "louvor", ["beatriz"], "kadu")).toBe(false);
  });
});

describe("canChangeAdmin", () => {
  const admin = { id: "luiz", role: "admin" as const };
  const member = { id: "victor", role: "member" as const };

  it("lets the admin give and take roles", () => {
    expect(canChangeAdmin(luiz, member, { role: "secretary", active: true }, ["luiz"])).toBe(true);
    expect(canChangeAdmin(luiz, member, { role: "member", active: false }, ["luiz"])).toBe(true);
  });

  it("keeps the last admin an active admin", () => {
    expect(canChangeAdmin(luiz, admin, { role: "member", active: true }, ["luiz"])).toBe(false);
    expect(canChangeAdmin(luiz, admin, { role: "admin", active: false }, ["luiz"])).toBe(false);
    expect(canChangeAdmin(luiz, admin, { role: "admin", active: true }, ["luiz"])).toBe(true);
  });

  it("lets an admin step down when another admin stays", () => {
    expect(canChangeAdmin(luiz, admin, { role: "member", active: true }, ["luiz", "ana"])).toBe(true);
  });

  it("refuses everyone who isn't admin, Secretaria too", () => {
    expect(canChangeAdmin(secretaria, member, { role: "admin", active: true }, ["luiz"])).toBe(false);
    expect(canChangeAdmin(beatriz, member, { role: "member", active: false }, ["luiz"])).toBe(false);
  });
});

describe("canInvitePerson and inviteOffer", () => {
  it("lets the person's ministry leaders and the admin invite", () => {
    expect(canInvitePerson(beatriz, ["louvor", "midia"])).toBe(true);
    expect(canInvitePerson(luiz, [])).toBe(true);
  });

  it("refuses other leaders, Secretaria and members", () => {
    expect(canInvitePerson(juliana, ["louvor"])).toBe(false);
    expect(canInvitePerson(secretaria, ["louvor"])).toBe(false);
    expect(canInvitePerson(victor, ["louvor"])).toBe(false);
  });

  it("offers Convidar, Reenviar or asks for an email", () => {
    expect(inviteOffer({ email: "a@b.co", access: "none", active: true })).toBe("invite");
    expect(inviteOffer({ email: "a@b.co", access: "invited", active: true })).toBe("resend");
    expect(inviteOffer({ email: null, access: "none", active: true })).toBe("needs_email");
  });

  it("offers nothing once signed in, or for a deactivated person", () => {
    expect(inviteOffer({ email: "a@b.co", access: "active", active: true })).toBeNull();
    expect(inviteOffer({ email: "a@b.co", access: "none", active: false })).toBeNull();
  });
});

describe("teamRows", () => {
  const person = (personId: string, name: string) => ({
    personId,
    name,
    photoPath: null,
    active: true,
  });

  it("puts leaders first, then names, with each one's positions", () => {
    const rows = teamRows(
      [
        { ...person("v", "Victor"), isLeader: false },
        { ...person("b", "Beatriz"), isLeader: true },
        { ...person("a", "Andréa"), isLeader: false },
      ],
      [
        { ...person("b", "Beatriz"), positionId: "vocal" },
        { ...person("b", "Beatriz"), positionId: "ministracao" },
        { ...person("v", "Victor"), positionId: "teclado" },
      ],
    );
    expect(rows.map((r) => [r.name, r.isLeader, r.positionIds])).toEqual([
      ["Beatriz", true, ["vocal", "ministracao"]],
      ["Andréa", false, []],
      ["Victor", false, ["teclado"]],
    ]);
  });

  it("lists someone with a position and no membership, once", () => {
    const rows = teamRows([], [
      { ...person("k", "Kadu"), positionId: "vocal" },
      { ...person("k", "Kadu"), positionId: "vocal" },
    ]);
    expect(rows).toEqual([{ ...person("k", "Kadu"), isLeader: false, positionIds: ["vocal"] }]);
  });

  it("is empty for an empty team", () => {
    expect(teamRows([], [])).toEqual([]);
  });
});

describe("parsePersonForm", () => {
  const empty = { name: "", phone: "", email: "", notes: "" };

  it("accepts a name alone", () => {
    expect(parsePersonForm({ ...empty, name: "  Seu   Antônio " })).toEqual({
      ok: true,
      fields: { name: "Seu Antônio", phone: null, email: null, notes: null },
    });
  });

  it("lowercases the email and keeps phone and notes", () => {
    expect(
      parsePersonForm({ name: "Ana", phone: "(11) 98877-4410", email: " Ana@Mail.COM ", notes: "x" }),
    ).toEqual({
      ok: true,
      fields: { name: "Ana", phone: "(11) 98877-4410", email: "ana@mail.com", notes: "x" },
    });
  });

  it("needs a name, a phone with DDD and a real email", () => {
    expect(parsePersonForm({ name: "  ", phone: "98877", email: "ana@", notes: "" })).toEqual({
      ok: false,
      problems: ["name_required", "phone_invalid", "email_invalid"],
    });
  });
});

describe("teamsLine", () => {
  it("lists each ministry with Líder and positions, then groups", () => {
    expect(
      teamsLine([
        { name: "Louvor", isLeader: true, positions: ["Ministração", "Vocal"] },
        { name: "Liderança geral", isLeader: false, positions: [] },
      ]),
    ).toBe("Louvor (líder) · Ministração, Vocal; Liderança geral");
  });

  it("is empty for someone in no ministry", () => {
    expect(teamsLine([])).toBe("");
  });
});
