import { describe, it, expect } from "vitest";
import { accessOf } from "./access";
import { findGestaoSection, internalPath, navGroups, withStatus } from "./navigation";

// Test people as seeded (docs/SEED.md)
const victor = accessOf({ id: "victor", role: "member" }, []);
const juliana = accessOf({ id: "juliana", role: "member" }, [
  { ministryId: "recepcao", area: null },
]);
const luiz = accessOf({ id: "luiz", role: "admin" }, []);

const labels = (access: Parameters<typeof navGroups>[0]) =>
  navGroups(access).map((group) => [group.label, group.items.map((item) => item.label)]);

describe("navGroups", () => {
  it("gives a member only the members' pages", () => {
    expect(labels(victor)).toEqual([
      [null, ["Início", "Celebração", "Calendário", "Minhas escalas"]],
    ]);
  });

  it("adds Gestão and the areas for a leader, without Admin", () => {
    expect(labels(juliana)).toEqual([
      [null, ["Início", "Celebração", "Calendário", "Minhas escalas"]],
      ["Gestão", ["Programação", "Escalas gerais", "Pessoas"]],
      ["Áreas", ["Louvor", "Mídia e Comunicação"]],
    ]);
  });

  it("gives Secretaria (leading nothing) only Gestão · Pessoas", () => {
    const secretaria = accessOf({ id: "s", role: "secretary" }, []);
    expect(labels(secretaria)).toEqual([
      [null, ["Início", "Celebração", "Calendário", "Minhas escalas"]],
      ["Gestão", ["Pessoas"]],
    ]);
  });

  it("adds Configurações last for an admin who leads nothing", () => {
    const groups = navGroups(luiz);
    expect(groups.map((group) => group.label)).toEqual([null, "Gestão", "Áreas", "Admin"]);
    expect(groups.at(-1)?.items.map((item) => item.href)).toEqual(["/gestao/configuracoes"]);
  });

  it("gives the members' pages only while access is not known", () => {
    expect(labels(null)).toEqual(labels(victor));
  });

  it("lists Calendário once, even for an admin (one calendar for everyone)", () => {
    const calendars = navGroups(luiz)
      .flatMap((group) => group.items)
      .filter((item) => item.label === "Calendário");
    expect(calendars.map((item) => item.href)).toEqual(["/calendario"]);
  });
});

describe("findGestaoSection", () => {
  it("finds a Gestão page by its slug", () => {
    expect(findGestaoSection("pessoas")).toMatchObject({ label: "Pessoas", adminOnly: false });
  });

  it("marks Configurações as admin only", () => {
    expect(findGestaoSection("configuracoes")?.adminOnly).toBe(true);
  });

  it("has no Gestão calendar (it is /calendario) and no unknown slugs", () => {
    expect(findGestaoSection("calendario")).toBeNull();
    expect(findGestaoSection("nada")).toBeNull();
    // A member page is not a Gestão section.
    expect(findGestaoSection("minhas-escalas")).toBeNull();
  });
});

describe("internalPath", () => {
  it("keeps a path of this app, with its query", () => {
    expect(internalPath("/calendario?vista=ano&ano=2027")).toBe("/calendario?vista=ano&ano=2027");
    expect(internalPath("/gestao/programacao")).toBe("/gestao/programacao");
  });

  it("refuses another site, a script and anything not a path", () => {
    expect(internalPath("//evil.example/x")).toBeNull();
    expect(internalPath("https://evil.example")).toBeNull();
    expect(internalPath("javascript:alert(1)")).toBeNull();
    expect(internalPath("/\\evil.example")).toBeNull();
    expect(internalPath(undefined)).toBeNull();
    expect(internalPath(["/calendario"])).toBeNull();
  });
});

describe("withStatus", () => {
  it("adds the message to a path, keeping its query", () => {
    expect(withStatus("/calendario", "excluido")).toBe("/calendario?ok=excluido");
    expect(withStatus("/calendario?vista=ano&ano=2027", "reativado")).toBe(
      "/calendario?vista=ano&ano=2027&ok=reativado",
    );
  });

  it("replaces an earlier message", () => {
    expect(withStatus("/celebracoes?ok=reativado", "excluido")).toBe("/celebracoes?ok=excluido");
  });
});
