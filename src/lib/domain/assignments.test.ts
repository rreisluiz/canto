import { describe, it, expect } from "vitest";
import {
  answerOptions,
  assignmentStatusLabel,
  canAnswer,
  candidatePeople,
  eventsAwaitingAnswer,
  combinedStatus,
  groupTeamByMinistry,
  inTeamOrder,
  servingPeople,
} from "./assignments";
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

describe("inTeamOrder", () => {
  const lines = (assignments: TeamAssignment[]) =>
    assignments.map((a) => `${a.ministry.name} · ${a.position.name}`);

  it("orders my assignments by ministry, then position", () => {
    // Alexandre on 17 Oct, in a mixed-up order
    const alexandre = team.filter((a) => a.personId === "Alexandre");
    expect(lines(inTeamOrder(alexandre))).toEqual([
      "Dízimos e Ofertas · Responsável",
      "Dízimos e Ofertas · Oração da oferta",
      "Mensagem · Mensagem",
      "Mensagem · Oração",
    ]);
  });

  it("keeps the given order for the same position", () => {
    const ambientacao = { ...assign("Victor", "louvor", "Teclado", 3, "confirmed"), item: "a" };
    const eventWide = { ...assign("Victor", "louvor", "Teclado", 3, "pending"), item: "b" };
    expect(inTeamOrder([ambientacao, eventWide]).map((a) => a.item)).toEqual(["a", "b"]);
  });

  it("returns nothing for no assignments", () => {
    expect(inTeamOrder([])).toEqual([]);
  });
});

describe("servingPeople", () => {
  const serving = (assignments: TeamAssignment[]) =>
    servingPeople(assignments).map((p) => p.personName);

  it("keeps each person's id, so the page can highlight my name", () => {
    expect(servingPeople([assign("Luiz", "mensagem", "Oração", 2, "pending")])).toEqual([
      { personId: "Luiz", personName: "Luiz", personPhoto: null },
    ]);
  });

  it("lists the people of an item in team order", () => {
    // Ambientação instrumental: Victor (Teclado) and Abimael (Violão)
    expect(
      serving([
        assign("Abimael", "louvor", "Violão", 4, "confirmed"),
        assign("Victor", "louvor", "Teclado", 3, "confirmed"),
      ]),
    ).toEqual(["Victor", "Abimael"]);
  });

  it("includes pending people and leaves out declined ones", () => {
    expect(
      serving([
        assign("Pedro", "poltrona", "Condução", 1, "declined"),
        assign("Débora", "poltrona", "Condução", 1, "confirmed"),
        assign("Luiz", "mensagem", "Oração", 2, "pending"),
      ]),
    ).toEqual(["Luiz", "Débora"]);
  });

  it("names a person once, even with two positions on the item", () => {
    expect(
      serving([
        assign("Alexandre", "dizimos", "Responsável", 1, "confirmed"),
        assign("Alexandre", "mensagem", "Oração", 2, "confirmed"),
      ]),
    ).toEqual(["Alexandre"]);
  });

  it("keeps a person who declined one position but serves in another", () => {
    expect(
      serving([
        assign("Alexandre", "dizimos", "Responsável", 1, "declined"),
        assign("Alexandre", "dizimos", "Oração da oferta", 2, "confirmed"),
      ]),
    ).toEqual(["Alexandre"]);
  });

  it("returns no names for an item without people", () => {
    expect(serving([])).toEqual([]);
  });
});

describe("answerOptions", () => {
  it("offers both answers while something is pending", () => {
    expect(answerOptions(["pending"])).toEqual({ confirm: true, decline: true });
    expect(answerOptions(["confirmed", "pending"])).toEqual({ confirm: true, decline: true });
  });

  it("offers only Recusar when everything is confirmed", () => {
    expect(answerOptions(["confirmed", "confirmed"])).toEqual({ confirm: false, decline: true });
  });

  it("offers only Confirmar when everything is declined", () => {
    expect(answerOptions(["declined"])).toEqual({ confirm: true, decline: false });
  });

  it("offers both when the answers are mixed", () => {
    expect(answerOptions(["confirmed", "declined"])).toEqual({ confirm: true, decline: true });
  });

  it("offers nothing without assignments", () => {
    expect(answerOptions([])).toEqual({ confirm: false, decline: false });
  });
});

describe("canAnswer", () => {
  const at = (hhmm: string) => new Date(`2026-10-17T${hhmm}:00-03:00`);
  const celebration = { status: "scheduled" as const, endsAt: at("12:25") };

  it("allows answering before and during the event", () => {
    expect(canAnswer(celebration, new Date("2026-10-14T19:00:00-03:00"))).toBe(true);
    expect(canAnswer(celebration, at("10:05"))).toBe(true);
    expect(canAnswer(celebration, at("12:24"))).toBe(true);
  });

  it("stops once the event has ended", () => {
    expect(canAnswer(celebration, at("12:25"))).toBe(false);
    expect(canAnswer(celebration, at("14:30"))).toBe(false);
  });

  it("never allows answering for a cancelled event", () => {
    expect(canAnswer({ ...celebration, status: "cancelled" }, at("08:00"))).toBe(false);
  });
});

describe("eventsAwaitingAnswer", () => {
  const at = (local: string) => new Date(`${local}:00-03:00`);
  const event = (
    statuses: AssignmentStatus[],
    { endsAt = at("2026-10-17T12:25"), status = "scheduled" as "scheduled" | "cancelled" } = {},
  ) => ({ status, endsAt, mine: statuses.map((s) => ({ status: s })) });
  const friday = at("2026-10-16T15:00");

  it("counts the events with a pending answer", () => {
    const events = [
      event(["pending"]),
      event(["confirmed"]),
      event(["declined", "pending"], { endsAt: at("2026-10-24T12:25") }),
    ];
    expect(eventsAwaitingAnswer(events, friday)).toBe(2);
  });

  it("counts an event once, even with 2 pending positions", () => {
    expect(eventsAwaitingAnswer([event(["pending", "pending"])], friday)).toBe(1);
  });

  it("leaves out ended and cancelled events", () => {
    expect(eventsAwaitingAnswer([event(["pending"])], at("2026-10-17T12:25"))).toBe(0);
    expect(eventsAwaitingAnswer([event(["pending"], { status: "cancelled" })], friday)).toBe(0);
  });

  it("is 0 when everything is answered or there is nothing", () => {
    expect(eventsAwaitingAnswer([event(["confirmed", "declined"])], friday)).toBe(0);
    expect(eventsAwaitingAnswer([], friday)).toBe(0);
  });
});

describe("candidatePeople", () => {
  const people = [
    { id: "victor", name: "Victor" },
    { id: "andrea", name: "Andréa" },
    { id: "kadu", name: "Kadu" },
    { id: "ruan", name: "Ruan" },
  ];
  // Vocal (person_positions): Kadu, Andréa, Victor
  const vocal = ["kadu", "andrea", "victor"];
  const ids = (list: { id: string }[]) => list.map((p) => p.id);

  it("lists the people who fill the position, alphabetically (accents too)", () => {
    expect(ids(candidatePeople(people, vocal, false, []))).toEqual(["andrea", "kadu", "victor"]);
  });

  it("lists everyone with Mostrar todas as pessoas", () => {
    expect(ids(candidatePeople(people, vocal, true, []))).toEqual([
      "andrea",
      "kadu",
      "ruan",
      "victor",
    ]);
  });

  it("leaves out only who is already in this position here", () => {
    expect(ids(candidatePeople(people, vocal, false, ["kadu"]))).toEqual(["andrea", "victor"]);
  });

  it("is empty when nobody fills the position", () => {
    expect(candidatePeople(people, [], false, [])).toEqual([]);
  });
});
