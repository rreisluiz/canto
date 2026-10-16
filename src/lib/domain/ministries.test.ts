import { describe, it, expect } from "vitest";
import { guidelineItems } from "./ministries";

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
