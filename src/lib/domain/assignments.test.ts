import { describe, it, expect } from "vitest";
import { assignmentStatusLabel, combinedStatus, groupTeamByMinistry } from "./assignments";
import type { AssignmentStatus, TeamAssignment } from "./types";

// Ministries and position orders as seeded (docs/SEED.md, supabase/seed.sql)
const ministries = {
  louvor: { id: "louvor", name: "Louvor", sortOrder: 1 },
  midia: { id: "midia", name: "Mídia e Comunicação", sortOrder: 2 },
  recepcao: { id: "recepcao", name: "Recepção", sortOrder: 3 },
  epokids: { id: "epokids", name: "Epokids", sortOrder: 4 },
  dizimos: { id: "dizimos", name: "Dízimos e Ofertas", sortOrder: 5 },
  audio: { id: "audio", name: "Áudio", sortOrder: 6 },
  mensagem: { id: "mensagem", name: "Mensagem", sortOrder: 7 },
  poltrona: { id: "poltrona", name: "Vem pra Poltrona", sortOrder: 8 },
};

const assign = (
  person: string,
  ministry: keyof typeof ministries,
  position: string,
  positionOrder: number,
  status: AssignmentStatus,
): TeamAssignment => ({
  personId: person,
  personName: person,
  status,
  ministry: ministries[ministry],
  position: { name: position, sortOrder: positionOrder },
});

// The 17 Oct team, in a mixed-up order on purpose
const team: TeamAssignment[] = [
  assign("Alexandre", "mensagem", "Mensagem", 1, "confirmed"),
  assign("Rennan", "louvor", "Vocal", 2, "pending"),
  assign("Ruan", "recepcao", "Recepção", 1, "declined"),
  assign("Manu", "louvor", "Bateria", 5, "confirmed"),
  assign("Kadu", "midia", "Filmagem", 2, "pending"),
  assign("Victor", "louvor", "Teclado", 3, "confirmed"), // Ambientação
  assign("Pedro", "poltrona", "Condução", 1, "confirmed"),
  assign("Luiz", "mensagem", "Oração", 2, "pending"),
  assign("Abimael", "louvor", "Violão", 4, "confirmed"),
  assign("Juliana", "midia", "Fotografia", 1, "confirmed"),
  assign("Alice", "audio", "Operação de som", 1, "confirmed"),
  assign("Alexandre", "mensagem", "Oração", 2, "confirmed"),
  assign("Kadu", "louvor", "Vocal", 2, "pending"),
  assign("Débora", "poltrona", "Condução", 1, "confirmed"),
  assign("Alexandre", "dizimos", "Responsável", 1, "confirmed"),
  assign("Andréa", "louvor", "Vocal", 2, "confirmed"),
  assign("Adilza", "epokids", "Responsável", 1, "confirmed"),
  assign("Victor", "louvor", "Teclado", 3, "confirmed"), // event-wide
  assign("Juliana", "recepcao", "Recepção", 1, "confirmed"),
  assign("Beatriz", "louvor", "Ministração", 1, "confirmed"),
  assign("Abimael", "louvor", "Violão", 4, "confirmed"),
  assign("Alexandre", "dizimos", "Oração da oferta", 2, "confirmed"),
];

const groups = groupTeamByMinistry(team);
const names = (ministryId: string) =>
  groups.find((g) => g.ministry.id === ministryId)?.people.map((p) => p.personName);

describe("assignmentStatusLabel", () => {
  it("gives the pt-BR word for each status", () => {
    expect(assignmentStatusLabel("pending")).toBe("Pendente");
    expect(assignmentStatusLabel("confirmed")).toBe("Confirmado");
    expect(assignmentStatusLabel("declined")).toBe("Recusado");
  });
});

describe("combinedStatus", () => {
  it("is confirmed only when every assignment is confirmed", () => {
    expect(combinedStatus(["confirmed"])).toBe("confirmed");
    expect(combinedStatus(["confirmed", "confirmed"])).toBe("confirmed");
  });

  it("is pending while any answer is missing", () => {
    expect(combinedStatus(["confirmed", "pending"])).toBe("pending");
    expect(combinedStatus(["declined", "pending", "confirmed"])).toBe("pending");
  });

  it("is declined when everything is answered but something was declined", () => {
    expect(combinedStatus(["confirmed", "declined"])).toBe("declined");
    expect(combinedStatus(["declined"])).toBe("declined");
  });
});

describe("groupTeamByMinistry", () => {
  it("orders the groups by the ministries' sort order", () => {
    expect(groups.map((g) => g.ministry.name)).toEqual([
      "Louvor",
      "Mídia e Comunicação",
      "Recepção",
      "Epokids",
      "Dízimos e Ofertas",
      "Áudio",
      "Mensagem",
      "Vem pra Poltrona",
    ]);
  });

  it("orders people by their first position, then by name", () => {
    // Ministração, Vocal ×3 (by name), Teclado, Violão, Bateria
    expect(names("louvor")).toEqual([
      "Beatriz",
      "Andréa",
      "Kadu",
      "Rennan",
      "Victor",
      "Abimael",
      "Manu",
    ]);
    expect(names("poltrona")).toEqual(["Débora", "Pedro"]);
  });

  it("lists a person once per ministry, with all their assignments there", () => {
    const victor = groups[0].people.find((p) => p.personName === "Victor");
    expect(victor?.assignments).toHaveLength(2);

    const mensagem = groups.find((g) => g.ministry.id === "mensagem");
    expect(mensagem?.people.map((p) => [p.personName, p.status])).toEqual([
      ["Alexandre", "confirmed"],
      ["Luiz", "pending"],
    ]);
    // Alexandre's assignments come in position order: Mensagem before Oração
    expect(mensagem?.people[0].assignments.map((a) => a.position.name)).toEqual([
      "Mensagem",
      "Oração",
    ]);
  });

  it("lists a person under each ministry they serve in", () => {
    expect(names("louvor")).toContain("Kadu");
    expect(names("midia")).toEqual(["Juliana", "Kadu"]);
    expect(names("recepcao")).toContain("Juliana");
  });

  it("keeps people who declined, with their status", () => {
    const recepcao = groups.find((g) => g.ministry.id === "recepcao");
    expect(recepcao?.people.map((p) => [p.personName, p.status])).toEqual([
      ["Juliana", "confirmed"],
      ["Ruan", "declined"],
    ]);
  });

  it("gives a person one combined status per ministry", () => {
    const mixed = groupTeamByMinistry([
      assign("Alexandre", "mensagem", "Mensagem", 1, "declined"),
      assign("Alexandre", "mensagem", "Oração", 2, "confirmed"),
    ]);
    expect(mixed[0].people).toHaveLength(1);
    expect(mixed[0].people[0].status).toBe("declined");
  });

  it("returns no groups for an empty team", () => {
    expect(groupTeamByMinistry([])).toEqual([]);
  });
});
