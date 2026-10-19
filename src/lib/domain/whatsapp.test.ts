import { describe, it, expect } from "vitest";
import {
  buildAssignmentMessage,
  buildWaMeUrl,
  buildWhatsAppText,
  positionLabel,
  type ShareItem,
} from "./whatsapp";
import type { AssignmentStatus, TeamAssignment, VisibilityLevel } from "./types";

// Saturday 17 Oct 2026, São Paulo time (docs/SEED.md)
const at = (hhmm: string) => new Date(`2026-10-17T${hhmm}:00-03:00`);
const confirmUrl = "http://localhost:3000/minhas-escalas";

const event = {
  title: "Celebração",
  startsAt: at("09:30"),
  endsAt: at("12:25"),
  locationName: "Salão principal",
};

const item = (
  position: number,
  start: string,
  title: string,
  details: { songs?: string; until?: string; people?: string[]; visibility?: VisibilityLevel } = {},
): ShareItem => ({
  position,
  title,
  startsAt: at(start),
  visibility: details.visibility ?? "public",
  songs: details.songs ?? "",
  until: details.until ?? null,
  people: (details.people ?? []).map((personName) => ({ personName })),
});

// The 17 Oct program, as the celebration page builds its rows
const program: ShareItem[] = [
  item(1, "09:30", "Abertura dos portões e passagem de som", {
    people: ["Alice"],
    visibility: "team",
  }),
  item(2, "09:40", "Preparação da celebração", { visibility: "team" }),
  item(3, "09:50", "Ambientação instrumental", {
    songs: "(Instrumental)",
    people: ["Victor", "Abimael"],
  }),
  item(4, "10:00", "Abertura com oração", { people: ["Alexandre"] }),
  item(5, "10:03", "Louvor 1", { songs: "Sede (D)" }),
  item(6, "10:09", "Louvor 2", { songs: "Tu és (G) + Águas Purificadoras (A)" }),
  item(7, "10:15", "Louvor 3", { songs: "Santo pra sempre (E)" }),
  item(8, "10:16", "Ofertório", { people: ["Alexandre"] }),
  item(9, "10:20", "Música do ofertório", { songs: "Obrigado (C)" }),
  item(10, "10:23", "Oração da oferta", { people: ["Alexandre"] }),
  item(11, "10:25", "Mensagem", { people: ["Alexandre"] }),
  item(12, "11:10", "Louvor de apelo", { songs: "Eu me rendo (A)" }),
  item(13, "11:15", "Oração final", { people: ["Luiz"] }),
  item(14, "11:17", "Momento CASA", { until: "até 11:35" }),
  item(15, "11:36", "Vem pra Poltrona", { until: "até 12:20", people: ["Pedro", "Débora"] }),
  item(16, "12:25", "Fim da celebração"),
];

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
  status: AssignmentStatus = "confirmed",
): TeamAssignment => ({
  personId: person.toLowerCase(),
  personName: person,
  status,
  ministry: ministries[ministry],
  position: { name: position, sortOrder: positionOrder },
});

// The 17 Oct team, in a mixed-up order on purpose
const team: TeamAssignment[] = [
  assign("Rennan", "louvor", "Vocal", 2, "pending"),
  assign("Ruan", "recepcao", "Recepção", 1, "declined"),
  assign("Alexandre", "mensagem", "Mensagem", 1),
  assign("Manu", "louvor", "Bateria", 5),
  assign("Kadu", "midia", "Filmagem", 2, "pending"),
  assign("Victor", "louvor", "Teclado", 3), // Ambientação
  assign("Pedro", "poltrona", "Condução", 1),
  assign("Luiz", "mensagem", "Oração", 2, "pending"),
  assign("Abimael", "louvor", "Violão", 4),
  assign("Juliana", "midia", "Fotografia", 1),
  assign("Alice", "audio", "Operação de som", 1),
  assign("Alexandre", "mensagem", "Oração", 2),
  assign("Kadu", "louvor", "Vocal", 2, "pending"),
  assign("Débora", "poltrona", "Condução", 1),
  assign("Alexandre", "dizimos", "Responsável", 1),
  assign("Andréa", "louvor", "Vocal", 2),
  assign("Adilza", "epokids", "Responsável", 1),
  assign("Victor", "louvor", "Teclado", 3), // event-wide
  assign("Juliana", "recepcao", "Recepção", 1),
  assign("Beatriz", "louvor", "Ministração", 1),
  assign("Abimael", "louvor", "Violão", 4),
  assign("Alexandre", "dizimos", "Oração da oferta", 2),
];

describe("positionLabel", () => {
  it("joins ministry and position, or shows only the ministry when they share a name", () => {
    expect(positionLabel(assign("Kadu", "louvor", "Vocal", 2))).toBe("Louvor · Vocal");
    expect(positionLabel(assign("Juliana", "recepcao", "Recepção", 1))).toBe("Recepção");
  });
});

describe("buildWhatsAppText", () => {
  it("writes the 17 Oct celebration as a WhatsApp message", () => {
    expect(buildWhatsAppText(event, program, team, confirmUrl)).toBe(
      [
        "*Celebração · sábado, 17 de outubro*",
        "Salão principal · 09:50–12:25",
        "",
        "*Cronograma*",
        "09:50 Ambientação instrumental — (Instrumental) · Victor e Abimael",
        "10:00 Abertura com oração — Alexandre",
        "10:03 Louvor 1 — Sede (D)",
        "10:09 Louvor 2 — Tu és (G) + Águas Purificadoras (A)",
        "10:15 Louvor 3 — Santo pra sempre (E)",
        "10:16 Ofertório — Alexandre",
        "10:20 Música do ofertório — Obrigado (C)",
        "10:23 Oração da oferta — Alexandre",
        "10:25 Mensagem — Alexandre",
        "11:10 Louvor de apelo — Eu me rendo (A)",
        "11:15 Oração final — Luiz",
        "11:17 Momento CASA — até 11:35",
        "11:36 Vem pra Poltrona — até 12:20 · Pedro e Débora",
        "12:25 Fim da celebração",
        "",
        "*Equipe escalada*",
        "Louvor · Ministração: Beatriz",
        "Louvor · Vocal: Andréa, Kadu, Rennan",
        "Louvor · Teclado: Victor",
        "Louvor · Violão: Abimael",
        "Louvor · Bateria: Manu",
        "Mídia e Comunicação · Fotografia: Juliana",
        "Mídia e Comunicação · Filmagem: Kadu",
        "Recepção: Juliana",
        "Epokids · Responsável: Adilza",
        "Dízimos e Ofertas · Responsável: Alexandre",
        "Dízimos e Ofertas · Oração da oferta: Alexandre",
        "Áudio · Operação de som: Alice",
        "Mensagem: Alexandre",
        "Mensagem · Oração: Alexandre, Luiz",
        "Vem pra Poltrona · Condução: Débora, Pedro",
        "",
        "Confirme no app: http://localhost:3000/minhas-escalas",
      ].join("\n"),
    );
  });

  it("leaves out team-only items and starts the time at the first public item", () => {
    const text = buildWhatsAppText(event, program, team, confirmUrl);
    expect(text).not.toContain("Abertura dos portões");
    expect(text).not.toContain("Preparação da celebração");
    expect(text.split("\n")[1]).toBe("Salão principal · 09:50–12:25");
  });

  it("leaves out declined people, and a position nobody is left in", () => {
    const onlyRuan = [assign("Ruan", "recepcao", "Recepção", 1, "declined")];
    const withJuliana = [...onlyRuan, assign("Juliana", "recepcao", "Recepção", 1)];
    expect(buildWhatsAppText(event, program, withJuliana, confirmUrl)).toContain(
      "\nRecepção: Juliana\n",
    );
    expect(buildWhatsAppText(event, program, onlyRuan, confirmUrl)).not.toContain("Recepção");
  });

  it("leaves out the team and the confirm line when nobody is serving", () => {
    const text = buildWhatsAppText(event, program, [], confirmUrl);
    expect(text).not.toContain("*Equipe escalada*");
    expect(text).not.toContain("Confirme no app");
    expect(text.endsWith("12:25 Fim da celebração")).toBe(true);
  });

  it("shows only the header for an event without a public program or a team", () => {
    expect(buildWhatsAppText({ ...event, locationName: null }, program.slice(0, 2), [], confirmUrl))
      .toBe("*Celebração · sábado, 17 de outubro*\n09:30–12:25");
  });

  it("adds Mensagem com and Louvor com under the place, only when set", () => {
    const highlights = {
      message: {
        preachers: [{ personId: "alexandre", personName: "Alexandre" }],
        theme: "A graça que sustenta",
      },
      worship: { group: "Ministério EON", format: "Acústico" },
    };
    const text = buildWhatsAppText({ ...event, highlights }, program, team, confirmUrl);
    const lines = text.split("\n");
    expect(lines.slice(0, 5)).toEqual([
      "*Celebração · sábado, 17 de outubro*",
      "Salão principal · 09:50–12:25",
      "Mensagem com Alexandre — A graça que sustenta",
      "Louvor com Ministério EON · Acústico",
      "",
    ]);
    const none = { message: null, worship: null };
    expect(buildWhatsAppText({ ...event, highlights: none }, program, team, confirmUrl)).toBe(
      buildWhatsAppText(event, program, team, confirmUrl),
    );
  });

  it("follows program order, not the order received", () => {
    const reversed = [...program].reverse();
    expect(buildWhatsAppText(event, reversed, team, confirmUrl)).toBe(
      buildWhatsAppText(event, program, team, confirmUrl),
    );
  });
});

describe("buildAssignmentMessage", () => {
  const mine = (name: string) => team.filter((a) => a.personName === name);

  it("names every position of the person, in ministry order", () => {
    expect(buildAssignmentMessage("Kadu", mine("Kadu"), event, confirmUrl)).toBe(
      "Oi, Kadu! Você está escalado(a) em Louvor · Vocal e Mídia e Comunicação · Filmagem " +
        "na Celebração de 17 de outubro. Confirme no app: http://localhost:3000/minhas-escalas",
    );
  });

  it("says a position once, and only the ministry when they share a name", () => {
    expect(buildAssignmentMessage("Victor", mine("Victor"), event, confirmUrl)).toContain(
      "escalado(a) em Louvor · Teclado na",
    );
    expect(buildAssignmentMessage("Juliana", mine("Juliana"), event, confirmUrl)).toContain(
      "em Mídia e Comunicação · Fotografia e Recepção na",
    );
  });

  it("greets by first name", () => {
    const ana = [assign("Ana Lúcia Souza", "louvor", "Vocal", 2)];
    const message = buildAssignmentMessage("Ana Lúcia Souza", ana, event, confirmUrl);
    expect(message).toMatch(/^Oi, Ana! /);
  });

  it("leaves out declined positions, and gives nothing when all are declined", () => {
    const juliana = [
      assign("Juliana", "recepcao", "Recepção", 1, "declined"),
      assign("Juliana", "midia", "Fotografia", 1),
    ];
    expect(buildAssignmentMessage("Juliana", juliana, event, confirmUrl)).toContain(
      "em Mídia e Comunicação · Fotografia na",
    );
    expect(buildAssignmentMessage("Ruan", mine("Ruan"), event, confirmUrl)).toBeNull();
    expect(buildAssignmentMessage("Nicolas", [], event, confirmUrl)).toBeNull();
  });
});

describe("buildWaMeUrl", () => {
  const number = (phone: string | null) => buildWaMeUrl(phone, "")?.replace("https://wa.me/", "");

  it("adds 55 to a Brazilian number with DDD", () => {
    expect(number("(11) 98765-4321")).toBe("5511987654321");
    expect(number("11 3456-7890")).toBe("551134567890"); // landline, 10 digits
    expect(number("(55) 99123-4567")).toBe("5555991234567"); // DDD 55 is Santa Maria
  });

  it("keeps a number that already has the country code", () => {
    expect(number("+55 11 98765-4321")).toBe("5511987654321");
    expect(number("55 11 98765-4321")).toBe("5511987654321");
    expect(number("0055 11 98765-4321")).toBe("5511987654321");
    expect(number("+1 415 555 2671")).toBe("14155552671");
  });

  it("drops the trunk 0 before the DDD", () => {
    expect(number("011 98765-4321")).toBe("5511987654321");
  });

  it("gives null for a phone that can't be used", () => {
    expect(buildWaMeUrl("98765-4321", "Oi")).toBeNull(); // no DDD
    expect(buildWaMeUrl("", "Oi")).toBeNull();
    expect(buildWaMeUrl(null, "Oi")).toBeNull();
    expect(buildWaMeUrl("ligar na secretaria", "Oi")).toBeNull();
    expect(buildWaMeUrl("+12 34", "Oi")).toBeNull();
  });

  it("fills in the message, encoded for the URL", () => {
    expect(buildWaMeUrl("(11) 98765-4321", "Oi, Kadu! Você está escalado(a)\nConfirme")).toBe(
      "https://wa.me/5511987654321" +
        "?text=Oi%2C%20Kadu!%20Voc%C3%AA%20est%C3%A1%20escalado(a)%0AConfirme",
    );
    expect(buildWaMeUrl("(11) 98765-4321", "")).toBe("https://wa.me/5511987654321");
  });
});
