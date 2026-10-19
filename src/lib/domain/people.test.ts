import { describe, it, expect } from "vitest";
import {
  accessCounts,
  filterPeople,
  findSimilarNames,
  firstName,
  formatPhone,
  initials,
  joinNameParts,
  joinNames,
  maskPhone,
  matchesSearch,
  normalizeName,
  personAccessState,
  photoUrl,
  searchKey,
  searchPeople,
  squareCrop,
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

describe("normalizeName and findSimilarNames", () => {
  const people = [
    { id: "1", name: "Andréa" },
    { id: "2", name: "Ana Lúcia" },
    { id: "3", name: "Kadu" },
  ];

  it("treats accents, case and extra spaces as the same name", () => {
    expect(normalizeName("  ANDRÉA   Lima ")).toBe("andrea lima");
  });

  it("finds Andréa when adding Andrea", () => {
    expect(findSimilarNames("Andrea", people).map((p) => p.name)).toEqual(["Andréa"]);
  });

  it("finds Ana Lúcia with extra spaces and no accent", () => {
    expect(findSimilarNames(" ana   lucia", people).map((p) => p.id)).toEqual(["2"]);
  });

  it("does not match a part of a name", () => {
    expect(findSimilarNames("Ana", people)).toEqual([]);
  });

  it("skips the person being edited", () => {
    expect(findSimilarNames("Andréa", people, "1")).toEqual([]);
  });

  it("finds nobody for a blank name or an empty list", () => {
    expect(findSimilarNames("   ", people)).toEqual([]);
    expect(findSimilarNames("Andréa", [])).toEqual([]);
  });
});

describe("initials", () => {
  it("takes the first and last words", () => {
    expect(initials("Ana Lúcia Souza")).toBe("AS");
    expect(initials("Pr. Marcos")).toBe("PM");
  });

  it("takes one letter for one word, in upper case", () => {
    expect(initials("beatriz")).toBe("B");
    expect(initials("Élcio")).toBe("É");
  });

  it("shows ? for a blank name", () => {
    expect(initials("  ")).toBe("?");
  });
});

describe("photoUrl", () => {
  it("serves the photo through the app", () => {
    expect(photoUrl("p-1/f-2")).toBe("/fotos/p-1/f-2");
  });
});

describe("formatPhone and maskPhone", () => {
  it("writes a mobile and a landline the usual way", () => {
    expect(formatPhone("11988774410")).toBe("(11) 98877-4410");
    expect(formatPhone("(11) 3456 7890")).toBe("(11) 3456-7890");
  });

  it("drops the country code and leading zeros", () => {
    expect(formatPhone("+55 11 98877-4410")).toBe("(11) 98877-4410");
    expect(formatPhone("011 98877 4410")).toBe("(11) 98877-4410");
  });

  it("keeps a number from abroad as typed", () => {
    expect(formatPhone(" +1 415 555 0100 ")).toBe("+1 415 555 0100");
  });

  it("hides the middle of a phone in lists", () => {
    expect(maskPhone("(11) 98877-4410")).toBe("(11) 9····-4410");
    expect(maskPhone("+1 415 555 0100")).toBe("····-0100");
    expect(maskPhone("12")).toBe("····");
  });
});

describe("personAccessState", () => {
  it("is Sem acesso without a login", () => {
    expect(personAccessState({ hasLogin: false }, null)).toBe("none");
  });

  it("is Convidado with a login that never signed in", () => {
    expect(personAccessState({ hasLogin: true }, null)).toBe("invited");
  });

  it("is Ativo once signed in", () => {
    expect(personAccessState({ hasLogin: true }, new Date("2026-10-18T12:00:00Z"))).toBe("active");
  });
});

describe("filterPeople and accessCounts", () => {
  const people = [
    { id: "b", name: "Beatriz", active: true, access: "active" as const, ministryIds: ["louvor"] },
    { id: "k", name: "Kadu", active: true, access: "none" as const, ministryIds: ["louvor", "midia"] },
    { id: "r", name: "Ruan", active: true, access: "invited" as const, ministryIds: ["recepcao"] },
    { id: "x", name: "Antônio", active: false, access: "none" as const, ministryIds: ["recepcao"] },
  ];
  const none = { query: "", ministryId: null };

  it("lists the active people alphabetically under Todas", () => {
    expect(filterPeople(people, { ...none, access: "all" }).map((p) => p.name)).toEqual([
      "Beatriz",
      "Kadu",
      "Ruan",
    ]);
  });

  it("shows deactivated people only under Desativadas", () => {
    expect(filterPeople(people, { ...none, access: "inactive" }).map((p) => p.id)).toEqual(["x"]);
    expect(filterPeople(people, { ...none, access: "none" }).map((p) => p.id)).toEqual(["k"]);
  });

  it("filters by ministry and by name without accents", () => {
    expect(
      filterPeople(people, { query: "", ministryId: "louvor", access: "all" }).map((p) => p.id),
    ).toEqual(["b", "k"]);
    expect(
      filterPeople(people, { query: "antonio", ministryId: null, access: "inactive" }).map((p) => p.id),
    ).toEqual(["x"]);
  });

  it("counts each access filter with the same search and ministry", () => {
    expect(accessCounts(people, none)).toEqual({
      all: 3,
      active: 1,
      invited: 1,
      none: 1,
      inactive: 1,
    });
    expect(accessCounts(people, { query: "", ministryId: "recepcao" })).toEqual({
      all: 1,
      active: 0,
      invited: 1,
      none: 0,
      inactive: 1,
    });
    expect(accessCounts([], none).all).toBe(0);
  });
});

describe("squareCrop", () => {
  it("cuts the middle of a portrait photo", () => {
    expect(squareCrop(3000, 4000)).toEqual({ x: 0, y: 500, side: 3000 });
  });

  it("cuts the middle of a landscape photo", () => {
    expect(squareCrop(1921, 1080)).toEqual({ x: 421, y: 0, side: 1080 });
  });

  it("keeps a square photo whole", () => {
    expect(squareCrop(256, 256)).toEqual({ x: 0, y: 0, side: 256 });
  });
});
