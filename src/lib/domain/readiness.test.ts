import { describe, it, expect } from "vitest";
import {
  programReadiness,
  readinessBadges,
  readinessLabel,
  type ReadinessAssignment,
  type ReadinessItem,
} from "./readiness";
import type { AssignmentStatus } from "./types";

const item = (
  position: number,
  title: string,
  needs: { song?: boolean; position?: string } = {},
): ReadinessItem => ({
  id: `i${position}`,
  position,
  title,
  needsSong: needs.song ?? false,
  neededPositionId: needs.position ?? null,
});

const assign = (
  personName: string,
  positionId: string,
  itemId: string | null,
  status: AssignmentStatus = "confirmed",
): ReadinessAssignment => ({
  itemId,
  positionId,
  personId: personName.toLowerCase(),
  personName,
  status,
});

// A Saturday being planned (mockup "Gestão · Programação do evento")
const items: ReadinessItem[] = [
  item(4, "Abertura com oração", { position: "mensagem-oracao" }),
  item(5, "Louvor 1", { song: true }),
  item(7, "Louvor 3", { song: true }),
  item(8, "Ofertório", { position: "dizimos-responsavel" }),
  item(9, "Música do ofertório", { song: true }),
  item(10, "Oração da oferta", { position: "dizimos-oracao" }),
  item(11, "Mensagem", { position: "mensagem" }),
  item(13, "Oração final", { position: "mensagem-oracao" }),
  item(15, "Vem pra Poltrona", { position: "poltrona-conducao" }),
];
// Louvor 1 has a library song; Música do ofertório a free title, "(Instrumental)"
const songs = [{ itemId: "i5" }, { itemId: "i9" }];
const team: ReadinessAssignment[] = [
  assign("Beatriz", "louvor-ministracao", null),
  assign("Rennan", "louvor-vocal", null, "pending"),
  assign("Andréa", "louvor-vocal", null),
  assign("Alexandre", "mensagem-oracao", "i4"),
  assign("Alexandre", "mensagem-oracao", "i13"),
  assign("Alexandre", "dizimos-responsavel", "i8"),
  assign("Alexandre", "mensagem", "i11"),
  // event-wide: covers the item that needs it
  assign("Pedro", "poltrona-conducao", null),
];
const published = {
  status: "scheduled" as const,
  programPublishedAt: new Date("2026-10-28T12:00:00Z"),
};
const draft = { status: "scheduled" as const, programPublishedAt: null };
const cancelled = { status: "cancelled" as const, programPublishedAt: null };

const labels = (...args: Parameters<typeof programReadiness>) =>
  programReadiness(...args).map(readinessLabel);

describe("programReadiness", () => {
  it("lists the mockup's three lines, in program order then pending people", () => {
    expect(labels(published, items, songs, team)).toEqual([
      "Louvor 3 sem música",
      "Oração da oferta sem responsável",
      "Rennan ainda não confirmou",
    ]);
  });

  it("says what each line is about, for badges and links", () => {
    expect(programReadiness(published, items, songs, team)).toEqual([
      { kind: "missing_song", itemId: "i7", itemTitle: "Louvor 3" },
      {
        kind: "open_position",
        itemId: "i10",
        itemTitle: "Oração da oferta",
        positionId: "dizimos-oracao",
      },
      { kind: "pending_answer", personId: "rennan", personName: "Rennan" },
    ]);
  });

  it("adds the unpublished program last", () => {
    expect(labels(draft, items, songs, team).at(-1)).toBe("Programação ainda não publicada");
  });

  it("is empty for a complete, published program", () => {
    const allSongs = [...songs, { itemId: "i7" }];
    const fullTeam = [
      ...team.filter((a) => a.status !== "pending"),
      assign("Alexandre", "dizimos-oracao", "i10"),
    ];
    expect(programReadiness(published, items, allSongs, fullTeam)).toEqual([]);
  });

  it("doesn't count someone who declined, but counts a pending answer as filled", () => {
    const declined = team.map((a) =>
      a.itemId === "i11" ? { ...a, status: "declined" as const } : a,
    );
    expect(labels(published, items, songs, declined)).toContain("Mensagem sem responsável");

    const pendingPrayer = [...team, assign("Luiz", "dizimos-oracao", "i10", "pending")];
    expect(labels(published, items, songs, pendingPrayer)).toEqual([
      "Louvor 3 sem música",
      "Luiz ainda não confirmou",
      "Rennan ainda não confirmou",
    ]);
  });

  it("doesn't fill an item with the same position on another item", () => {
    // Alexandre prays at the opening only: Oração final is still open
    const openingOnly = team.filter((a) => a.itemId !== "i13");
    expect(labels(published, items, songs, openingOnly)).toContain(
      "Oração final sem responsável",
    );
  });

  it("lists each pending person once, by name", () => {
    const pendingTeam = [
      assign("Rennan", "louvor-violao", null, "pending"),
      assign("Kadu", "midia-filmagem", null, "pending"),
      ...team,
      assign("Kadu", "louvor-vocal", null, "pending"),
    ];
    expect(labels(published, [], [], pendingTeam)).toEqual([
      "Kadu ainda não confirmou",
      "Rennan ainda não confirmou",
    ]);
  });

  it("follows program order, not the order received", () => {
    expect(labels(published, [...items].reverse(), songs, team)).toEqual(
      labels(published, items, songs, team),
    );
  });

  it("needs nothing for a cancelled event", () => {
    expect(programReadiness(cancelled, items, [], [])).toEqual([]);
  });

  it("only asks to publish an empty draft", () => {
    expect(labels(published, [], [], [])).toEqual([]);
    expect(labels(draft, [], [], [])).toEqual(["Programação ainda não publicada"]);
  });
});

describe("readinessBadges", () => {
  it("gives a draft with missing songs and an open position all three badges, once each", () => {
    expect(readinessBadges(programReadiness(draft, items, [], []))).toEqual([
      "draft",
      "missing_song",
      "open_position",
    ]);
  });

  it("gives no badge for pending answers alone", () => {
    expect(
      readinessBadges([{ kind: "pending_answer", personId: "rennan", personName: "Rennan" }]),
    ).toEqual([]);
  });

  it("gives no badge when nothing is missing", () => {
    expect(readinessBadges([])).toEqual([]);
  });
});
