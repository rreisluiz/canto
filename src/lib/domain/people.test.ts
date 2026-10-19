import { describe, it, expect } from "vitest";
import {
  firstName,
  joinNameParts,
  joinNames,
  matchesSearch,
  searchKey,
  searchPeople,
} from "./people";

describe("firstName", () => {
  it("takes the first word of a full name", () => {
    expect(firstName("Ana Lúcia Souza")).toBe("Ana");
  });

  it("keeps a single name as it is", () => {
    expect(firstName("Kadu")).toBe("Kadu");
  });

  it("ignores extra spaces around and between words", () => {
    expect(firstName("  Beatriz   Lima ")).toBe("Beatriz");
  });

  it("returns an empty string for a blank name", () => {
    expect(firstName("   ")).toBe("");
  });
});

describe("joinNames", () => {
  it("joins two names with 'e'", () => {
    expect(joinNames(["Pedro", "Débora"])).toBe("Pedro e Débora");
  });

  it("uses commas and 'e' before the last of several names", () => {
    expect(joinNames(["Victor", "Abimael", "Manu"])).toBe("Victor, Abimael e Manu");
  });

  it("keeps a single name and gives an empty string for none", () => {
    expect(joinNames(["Alexandre"])).toBe("Alexandre");
    expect(joinNames([])).toBe("");
  });
});

describe("joinNameParts", () => {
  it("splits two names and the 'e' between them", () => {
    expect(joinNameParts(["Pedro", "Débora"])).toEqual([
      { text: "Pedro", nameIndex: 0 },
      { text: " e ", nameIndex: null },
      { text: "Débora", nameIndex: 1 },
    ]);
  });

  it("numbers each name in order, even when two names are equal", () => {
    const parts = joinNameParts(["Ana", "Beatriz", "Ana"]);
    expect(parts.map((p) => p.text).join("")).toBe("Ana, Beatriz e Ana");
    expect(parts.filter((p) => p.nameIndex !== null).map((p) => p.nameIndex)).toEqual([0, 1, 2]);
  });

  it("keeps a single name as one piece and gives no pieces for none", () => {
    expect(joinNameParts(["Luiz"])).toEqual([{ text: "Luiz", nameIndex: 0 }]);
    expect(joinNameParts([])).toEqual([]);
  });
});

describe("person search", () => {
  it("ignores accents and case both ways", () => {
    expect(searchKey(" Débora ")).toBe("debora");
    expect(matchesSearch("Débora", "debora")).toBe(true);
    expect(matchesSearch("Debora", "DÉBORA")).toBe(true);
    expect(matchesSearch("Andréa", "andre")).toBe(true);
  });

  it("finds a part of the name and every typed word", () => {
    expect(matchesSearch("Ana Lúcia Souza", "luc")).toBe(true);
    expect(matchesSearch("Ana Lúcia Souza", "ana sou")).toBe(true);
    expect(matchesSearch("Ana Lúcia Souza", "ana pedro")).toBe(false);
  });

  it("matches everyone with a blank search", () => {
    expect(matchesSearch("Kadu", "")).toBe(true);
    expect(matchesSearch("Kadu", "   ")).toBe(true);
  });

  it("lists the matches in pt-BR alphabetical order", () => {
    const people = [{ name: "Victor" }, { name: "Ágata" }, { name: "Alice" }, { name: "Abimael" }];
    expect(searchPeople(people, "a").map((p) => p.name)).toEqual(["Abimael", "Ágata", "Alice"]);
    expect(searchPeople(people, "")).toHaveLength(4);
  });
});
