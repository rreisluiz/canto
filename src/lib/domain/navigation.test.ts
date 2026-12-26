import { describe, it, expect } from "vitest";
import { accessOf } from "./access";
import { areaOf, internalPath, isCurrent, navMenus, withStatus } from "./navigation";

// Test people as seeded (docs/SEED.md)
const victor = accessOf({ id: "victor", role: "member" }, []);
const juliana = accessOf({ id: "juliana", role: "member" }, [
  { ministryId: "recepcao", area: null },
]);
const luiz = accessOf({ id: "luiz", role: "admin" }, []);

const keys = (access: Parameters<typeof navMenus>[0]) =>
  navMenus(access).management.map((item) => item.key);

describe("navMenus", () => {
  it("gives a member only Meu canto", () => {
    expect(keys(victor)).toEqual([]);
    expect(navMenus(victor).member.map((item) => item.label)).toEqual([
      "Início",
      "Celebração",
      "Agenda",
      "Minhas escalas",
      "Avisos",
      "Canto Diário",
    ]);
  });

  it("puts the unread count on Avisos only", () => {
    const badges = navMenus(victor, 2).member.filter((item) => item.badge);
    expect(badges.map((item) => [item.href, item.badge])).toEqual([["/avisos", 2]]);
  });

  it("gives every leader the same menu, by function, and Configurações to the admin", () => {
    const leader = keys(juliana);
    expect(leader).toEqual([
      "saturday",
      "calendar",
      "celebrations",
      "sermon",
      "schedules",
      "songs",
      "communication",
      "people",
    ]);
    expect(keys(luiz)).toEqual([...leader, "settings"]);
  });

  it("gives Secretaria only Pessoas, and a member the pages of the areas received", () => {
    expect(keys(accessOf({ id: "s", role: "secretary" }, []))).toEqual(["people"]);
    const alice = accessOf({ id: "a", role: "member" }, [], null, [
      { area: "agenda", level: "edit", ministryId: null },
      { area: "texts", level: "publish", ministryId: null },
    ]);
    expect(keys(alice)).toEqual(["calendar", "communication"]);
  });

  it("gives the members' menu only while access is not known", () => {
    expect(keys(null)).toEqual([]);
  });
});

describe("areaOf and isCurrent", () => {
  it("keeps the Agenda on the side the person came from", () => {
    expect(areaOf("/calendario", "gestao", true)).toBe("gestao");
    expect(areaOf("/calendario", "canto", true)).toBe("canto");
    expect(areaOf("/calendario", "gestao", false)).toBe("canto");
    expect(areaOf("/gestao/escalas", "canto", true)).toBe("gestao");
    expect(areaOf("/avisos", "gestao", true)).toBe("canto");
  });

  it("marks Início only on itself, and the program under Celebrações", () => {
    const [saturday, , celebrations] = navMenus(luiz).management;
    expect(isCurrent(saturday, "/gestao")).toBe(true);
    expect(isCurrent(saturday, "/gestao/escalas")).toBe(false);
    expect(isCurrent(saturday, "/gestao/sabado/1")).toBe(true);
    expect(isCurrent(celebrations, "/gestao/programacao/1")).toBe(true);
    expect(isCurrent(navMenus(luiz).member[0], "/avisos")).toBe(false);
  });

  it("keeps the extra celebration's form in Gestão, under Celebrações", () => {
    const { member, management } = navMenus(luiz);
    expect(areaOf("/celebracoes/nova", "canto", true)).toBe("gestao");
    expect(areaOf("/celebracoes/1", "gestao", true)).toBe("canto");
    expect(isCurrent(management[2], "/celebracoes/nova")).toBe(true);
    expect(isCurrent(member[1], "/celebracoes/nova")).toBe(false);
    expect(isCurrent(member[1], "/celebracoes/1")).toBe(true);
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
