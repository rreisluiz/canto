import { describe, it, expect } from "vitest";
import { guidelineItems, ministryFullName, myMinistries } from "./ministries";

// Ministries as seeded (docs/SEED.md), plus a group
const louvor = { id: "louvor", name: "Louvor", sortOrder: 1 };
const midia = { id: "midia", name: "Mídia e Comunicação", sortOrder: 2 };
const audio = { id: "audio", name: "Áudio", sortOrder: 6 };
const lideranca = { id: "lideranca", name: "Liderança geral", sortOrder: 20 };

describe("myMinistries", () => {
  it("lists each ministry once, in order, with my positions in order", () => {
    const result = myMinistries(
      [
        { ministry: midia, isLeader: false },
        { ministry: louvor, isLeader: true },
      ],
      [
        { name: "Teclado", sortOrder: 3, ministry: louvor },
        { name: "Filmagem", sortOrder: 2, ministry: midia },
        { name: "Vocal", sortOrder: 1, ministry: louvor },
      ],
    );
    expect(result).toEqual([
      { ministry: louvor, isLeader: true, positions: ["Vocal", "Teclado"] },
      { ministry: midia, isLeader: false, positions: ["Filmagem"] },
    ]);
  });

  it("lists a group (no positions) with none", () => {
    expect(myMinistries([{ ministry: lideranca, isLeader: true }], [])).toEqual([
      { ministry: lideranca, isLeader: true, positions: [] },
    ]);
  });

  it("still lists a ministry where I have a position but no membership row", () => {
    expect(myMinistries([], [{ name: "Operação de som", sortOrder: 1, ministry: audio }])).toEqual([
      { ministry: audio, isLeader: false, positions: ["Operação de som"] },
    ]);
  });

  it("gives nothing for a person without ministries", () => {
    expect(myMinistries([], [])).toEqual([]);
  });
});

describe("guidelineItems", () => {
  it("turns the Louvor guidelines into list items", () => {
    expect(
      guidelineItems(
        [
          "- Subir nos momentos certos, sem deixar vácuos na programação.",
          "- Verificar afinação e cabos antes do início; remover só com o ok do Áudio.",
          "- Subir pela lateral direita e descer dividido pelas laterais.",
        ].join("\n"),
      ),
    ).toEqual([
      "Subir nos momentos certos, sem deixar vácuos na programação.",
      "Verificar afinação e cabos antes do início; remover só com o ok do Áudio.",
      "Subir pela lateral direita e descer dividido pelas laterais.",
    ]);
  });

  it("accepts '*' bullets, lines without a bullet and Windows line ends", () => {
    expect(guidelineItems("* Chegar às 09:15\r\nPassagem de som às 09:30")).toEqual([
      "Chegar às 09:15",
      "Passagem de som às 09:30",
    ]);
  });

  it("drops blank lines and extra spaces", () => {
    expect(guidelineItems("\n  -   Passagem de som finalizada às 09:40.  \n\n")).toEqual([
      "Passagem de som finalizada às 09:40.",
    ]);
  });

  it("keeps a hyphen inside the text", () => {
    expect(guidelineItems("- Pré-ensaio às 08:30")).toEqual(["Pré-ensaio às 08:30"]);
  });

  it("gives no items for a ministry without guidelines", () => {
    expect(guidelineItems(null)).toEqual([]);
    expect(guidelineItems("")).toEqual([]);
  });
});

describe("ministryFullName", () => {
  it("uses the ministry's own full name", () => {
    expect(ministryFullName({ name: "Louvor", fullName: "Ministério de Louvor Epopeia" })).toBe(
      "Ministério de Louvor Epopeia",
    );
  });

  it("defaults to Ministério de + the short name", () => {
    expect(ministryFullName({ name: "Áudio", fullName: null })).toBe("Ministério de Áudio");
    expect(ministryFullName({ name: "Recepção", fullName: "  " })).toBe("Ministério de Recepção");
  });
});
