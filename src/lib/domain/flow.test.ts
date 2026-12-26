import { describe, expect, it } from "vitest";
import { flowTimes, type FlowItem } from "./program";
import { dayPointLabel, dayPoints } from "./readiness";
import { reorderTemplate } from "./template";
import { atLocalDateTime, formatTime } from "./time";

const at = (time: string) => atLocalDateTime("2027-01-02", time)!;

const item = (id: string, start: string, end: string, fixedTime = false): FlowItem => ({
  id,
  title: id,
  fixedTime,
  startsAt: at(start),
  endsAt: null,
  effectiveEndsAt: at(end),
});

// abertura 10:00, louvor 10:03, ofertório 10:09, mensagem 10:25 to 11:10
const program = (fixed = false) => [
  item("abertura", "10:00", "10:03"),
  item("louvor", "10:03", "10:09"),
  item("ofertorio", "10:09", "10:25"),
  item("mensagem", "10:25", "11:10", fixed),
];
const starts = (flow: ReturnType<typeof flowTimes>) =>
  flow.rows.map((row) => `${row.id} ${formatTime(row.startsAt)}`);

describe("flowTimes", () => {
  it("changes nothing in the same order", () => {
    const flow = flowTimes(program(), ["abertura", "louvor", "ofertorio", "mensagem"]);
    expect(flow.changes).toBe(false);
    expect(flow.squeezed).toEqual([]);
  });

  it("each item keeps its minutes when two change places", () => {
    const flow = flowTimes(program(), ["abertura", "ofertorio", "louvor", "mensagem"]);
    expect(starts(flow)).toEqual([
      "abertura 10:00",
      "ofertorio 10:03",
      "louvor 10:19",
      "mensagem 10:25",
    ]);
    expect(flow.changes).toBe(true);
  });

  it("a longer item pushes the others", () => {
    const flow = flowTimes(program(), ["abertura", "louvor", "ofertorio", "mensagem"], {
      id: "louvor",
      startsAt: at("10:03"),
      endsAt: at("10:13"),
    });
    expect(starts(flow)).toEqual([
      "abertura 10:00",
      "louvor 10:03",
      "ofertorio 10:13",
      "mensagem 10:29",
    ]);
    expect(flow.rows[3].moved).toBe(4);
  });

  it("an item with a fixed time stays, and says who got shorter", () => {
    const flow = flowTimes(program(true), ["abertura", "louvor", "ofertorio", "mensagem"], {
      id: "louvor",
      startsAt: at("10:03"),
      endsAt: at("10:13"),
    });
    expect(starts(flow).at(-1)).toBe("mensagem 10:25");
    expect(flow.squeezed.map((s) => [s.title, s.minutes])).toEqual([["ofertorio", 12]]);
  });
});

describe("reorderTemplate", () => {
  it("moves a model's items like a program", () => {
    const items = [
      { id: "a", offsetMinutes: 0, durationMinutes: null, fixedTime: false },
      { id: "b", offsetMinutes: 10, durationMinutes: null, fixedTime: false },
      { id: "c", offsetMinutes: 15, durationMinutes: 45, fixedTime: true },
    ] as unknown as Parameters<typeof reorderTemplate>[0];
    expect(reorderTemplate(items, ["b", "a", "c"])).toEqual([
      { id: "b", offsetMinutes: 0, durationMinutes: null },
      { id: "a", offsetMinutes: 5, durationMinutes: null },
      { id: "c", offsetMinutes: 15, durationMinutes: 45 },
    ]);
  });
});

describe("dayPoints", () => {
  const vacancy = (positionName: string, missing: number, ministryName = "Louvor") => ({
    positionId: positionName,
    positionName,
    ministryId: ministryName,
    ministryName,
    missing,
  });

  it("one point per item without a song, per ministry, and for the theme", () => {
    const points = dayPoints(
      true,
      [{ id: "1", title: "Louvor 1", missingSong: true, needsSong: true }],
      [vacancy("Teclado", 1), vacancy("Bateria", 2), vacancy("Filmagem", 0, "Mídia")],
      null,
    );
    expect(points.map((p) => p.kind)).toEqual(["song", "vacancy", "theme"]);
    expect(points.every((p) => !p.ok)).toBe(true);
    expect(dayPointLabel(points[1])).toContain("teclado e bateria");
  });

  it("says what is ready when nothing is missing", () => {
    const points = dayPoints(
      true,
      [{ id: "1", title: "Louvor 1", missingSong: false, needsSong: true }],
      [vacancy("Teclado", 0)],
      "Recomeços",
    );
    expect(points.map((p) => [p.kind, p.ok])).toEqual([
      ["songs", true],
      ["teams", true],
      ["theme", true],
    ]);
  });

  it("asks for a theme only on a celebration", () => {
    expect(dayPoints(false, [], [], null)).toEqual([]);
  });
});
