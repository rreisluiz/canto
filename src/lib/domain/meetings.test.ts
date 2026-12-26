import { describe, expect, it } from "vitest";
import { decisionMeta, inviteText, minutesText } from "./meetings";
import { atLocalDateTime } from "./time";

const startsAt = atLocalDateTime("2027-01-12", "20:00")!;

describe("a meeting's messages", () => {
  it("the decision says who and until when", () => {
    expect(decisionMeta({ responsible: "Lucas", dueOn: "2027-01-30" })).toMatch(/^Lucas, até .*30/);
    expect(decisionMeta({ responsible: null, dueOn: null })).toBeNull();
  });
  it("the invitation has the pauta and where to add to it", () => {
    const text = inviteText({
      title: "Reunião de liderança",
      startsAt,
      endsAt: atLocalDateTime("2027-01-12", "21:30")!,
      place: "Sala 2",
      topics: [{ title: "Agenda" }, { title: "Batismo" }],
      url: "https://canto.test/x",
    });
    expect(text).toContain("das 20:00 às 21:30, Sala 2");
    expect(text).toContain("Pauta:\n1. Agenda\n2. Batismo");
    expect(text).toContain("https://canto.test/x");
  });
  it("the ata starts with the decisions and leaves empty parts out", () => {
    const text = minutesText({
      title: "Reunião",
      startsAt,
      topics: [],
      body: "",
      decisions: [{ body: "Comprar cabos", responsible: "Nicolas", dueOn: null }],
      participants: ["Ana", "Bia"],
    });
    expect(text).toContain("*Decisões*\n- Comprar cabos (Nicolas)");
    expect(text).toContain("*Presentes*\nAna e Bia");
    expect(text).not.toContain("Pauta");
  });
});
