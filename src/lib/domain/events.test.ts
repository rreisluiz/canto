import { describe, it, expect } from "vitest";
import {
  arrivalMinutes,
  publicStartTime,
  applyEventEdit,
  buildNewEvents,
  cancelRows,
  eventTimesOnDay,
  fixedCelebrationChange,
  reactivateRows,
  type EventFields,
  type EventRow,
} from "./events";
import { formatTimeRange, localDayKey } from "./time";
import type { TemplateItem } from "./types";

// São Paulo times, written with their -03:00 offset
const at = (local: string) => new Date(`${local}-03:00`);

// The Step 2.4 check: a weekly Celebração from Sat 31 Oct, 09:30–12:25
const celebracao: EventFields = {
  title: "Celebração",
  categoryId: "celebracao",
  locationId: "salao",
  date: "2026-10-31",
  startTime: "09:30",
  endTime: "12:25",
  visibility: "public",
  visibilityMinistryId: null,
};

const templateItem = (
  position: number,
  offsetMinutes: number,
  title: string,
  details: Partial<TemplateItem> = {},
): TemplateItem => ({
  position,
  offsetMinutes,
  durationMinutes: null,
  title,
  typeId: null,
  visibility: "public",
  description: null,
  neededPositionId: null,
  needsSong: false,
  ...details,
});
const template = [
  templateItem(1, 0, "Abertura dos portões e passagem de som", { visibility: "team" }),
  templateItem(5, 33, "Louvor 1", { needsSong: true }),
  templateItem(16, 175, "Fim da celebração"),
];

describe("eventTimesOnDay", () => {
  it("puts both times on the São Paulo day", () => {
    const times = eventTimesOnDay("2026-10-31", "09:30", "12:25");
    expect(times).toEqual({ startsAt: at("2026-10-31T09:30"), endsAt: at("2026-10-31T12:25") });
  });

  it("refuses an end that is not after the start", () => {
    expect(eventTimesOnDay("2026-10-31", "12:25", "09:30")).toBeNull();
    expect(eventTimesOnDay("2026-10-31", "09:30", "09:30")).toBeNull();
  });

  it("accepts a one-minute event and one ending at 23:59", () => {
    expect(eventTimesOnDay("2026-10-31", "09:30", "09:31")).not.toBeNull();
    expect(eventTimesOnDay("2026-10-31", "19:30", "23:59")?.endsAt).toEqual(at("2026-10-31T23:59"));
  });

  it("refuses a bad date or time", () => {
    expect(eventTimesOnDay("2026-11-31", "09:30", "12:25")).toBeNull();
    expect(eventTimesOnDay("2026-10-31", "9h30", "12:25")).toBeNull();
  });
});

describe("buildNewEvents", () => {
  it("makes 7 weekly celebrations until mid December, each with its program as rascunho", () => {
    const rows = buildNewEvents(celebracao, { rule: "weekly", until: "2026-12-15" }, template);
    expect(rows?.map((row) => localDayKey(row.startsAt))).toEqual([
      "2026-10-31",
      "2026-11-07",
      "2026-11-14",
      "2026-11-21",
      "2026-11-28",
      "2026-12-05",
      "2026-12-12",
    ]);
    expect(rows?.every((row) => formatTimeRange(row.startsAt, row.endsAt) === "09:30–12:25")).toBe(
      true,
    );
    expect(rows?.every((row) => row.draft && row.items.length === 3)).toBe(true);
  });

  it("times each date's program from its own start", () => {
    const rows = buildNewEvents(celebracao, { rule: "weekly", until: "2026-11-07" }, template);
    expect(rows?.[1].items.map((item) => item.startsAt)).toEqual([
      at("2026-11-07T09:30"),
      at("2026-11-07T10:03"),
      at("2026-11-07T12:25"),
    ]);
    expect(rows?.[1].items[1].needsSong).toBe(true);
    expect(rows?.[1].items[0].visibility).toBe("team");
  });

  it("publishes an event without a template (nothing to plan)", () => {
    const ensaio = { ...celebracao, title: "  Ensaio do louvor ", categoryId: "ensaio" };
    const [row] = buildNewEvents(ensaio, { rule: "none", until: null }, null) ?? [];
    expect(row).toMatchObject({ title: "Ensaio do louvor", draft: false, items: [] });
  });

  it("treats an empty template like no template", () => {
    const [row] = buildNewEvents(celebracao, { rule: "none", until: null }, []) ?? [];
    expect(row.draft).toBe(false);
  });

  it("keeps the ministry only for a Ministério event", () => {
    const louvorOnly = { ...celebracao, visibility: "ministry" as const, visibilityMinistryId: "louvor" };
    expect(buildNewEvents(louvorOnly, { rule: "none", until: null }, null)?.[0].visibilityMinistryId).toBe(
      "louvor",
    );
    const leftover = { ...celebracao, visibility: "team" as const, visibilityMinistryId: "louvor" };
    expect(buildNewEvents(leftover, { rule: "none", until: null }, null)?.[0].visibilityMinistryId).toBeNull();
  });

  it("returns null when the end is before the start", () => {
    expect(buildNewEvents({ ...celebracao, endTime: "09:00" }, { rule: "none", until: null }, null)).toBeNull();
  });
});

describe("applyEventEdit", () => {
  const row = (id: string, day: string, details: Partial<EventRow> = {}): EventRow => ({
    id,
    title: "Celebração",
    categoryId: "celebracao",
    locationId: "salao",
    startsAt: at(`${day}T09:30`),
    endsAt: at(`${day}T12:25`),
    visibility: "public",
    visibilityMinistryId: null,
    status: "scheduled",
    cancelReason: null,
    ...details,
  });
  const nov7 = row("e2", "2026-11-07");
  // 14 Nov was moved to Sala 2 by hand; 21 Nov starts at 10:00
  const nov14 = row("e3", "2026-11-14", { locationId: "sala2" });
  const nov21 = row("e4", "2026-11-21", { startsAt: at("2026-11-21T10:00") });
  const following = [nov7, nov14, nov21];
  const formOf = (event: EventRow, change: Partial<EventFields>): EventFields => ({
    title: event.title,
    categoryId: event.categoryId,
    locationId: event.locationId,
    date: localDayKey(event.startsAt),
    startTime: "09:30",
    endTime: "12:25",
    visibility: event.visibility,
    visibilityMinistryId: event.visibilityMinistryId,
    ...change,
  });

  it("changes only the title on every following event, keeping their own places and times", () => {
    const rows = applyEventEdit(nov7, formOf(nov7, { title: "Celebração especial" }), following);
    expect(rows?.map((r) => [r.id, r.title, r.locationId])).toEqual([
      ["e2", "Celebração especial", "salao"],
      ["e3", "Celebração especial", "sala2"],
      ["e4", "Celebração especial", "salao"],
    ]);
    expect(rows?.[2].startsAt).toEqual(at("2026-11-21T10:00"));
  });

  it("puts a new start time on each event's own day, keeping their ends", () => {
    const rows = applyEventEdit(nov7, formOf(nov7, { startTime: "09:00" }), following);
    expect(rows?.map((r) => formatTimeRange(r.startsAt, r.endsAt))).toEqual([
      "09:00–12:25",
      "09:00–12:25",
      "09:00–12:25",
    ]);
    expect(rows?.map((r) => localDayKey(r.startsAt))).toEqual([
      "2026-11-07",
      "2026-11-14",
      "2026-11-21",
    ]);
  });

  it("moves only this event to a new date", () => {
    const rows = applyEventEdit(nov7, formOf(nov7, { date: "2026-11-08", startTime: "18:00", endTime: "20:00" }), [nov7]);
    expect(rows).toHaveLength(1);
    expect(rows?.[0].startsAt).toEqual(at("2026-11-08T18:00"));
    expect(rows?.[0].endsAt).toEqual(at("2026-11-08T20:00"));
  });

  it("refuses a new date for this and the following events", () => {
    expect(applyEventEdit(nov7, formOf(nov7, { date: "2026-11-08" }), following)).toBeNull();
  });

  it("refuses a time that makes some event end before it starts", () => {
    // 21 Nov starts at 10:00: a new end at 09:45 works for the others only
    expect(applyEventEdit(nov7, formOf(nov7, { endTime: "09:45" }), following)).toBeNull();
  });

  it("returns no rows when nothing changed", () => {
    expect(applyEventEdit(nov7, formOf(nov7, {}), following)).toEqual([]);
  });

  it("skips events that already have the new value", () => {
    const rows = applyEventEdit(nov7, formOf(nov7, { locationId: "sala2" }), following);
    expect(rows?.map((r) => r.id)).toEqual(["e2", "e4"]);
  });

  it("sets the ministry with the Ministério level and clears it when leaving it", () => {
    const toLouvor = applyEventEdit(nov7, formOf(nov7, { visibility: "ministry", visibilityMinistryId: "louvor" }), [nov7]);
    expect(toLouvor?.[0]).toMatchObject({ visibility: "ministry", visibilityMinistryId: "louvor" });

    const louvorOnly = row("e5", "2026-11-28", { visibility: "ministry", visibilityMinistryId: "louvor" });
    const toTeam = applyEventEdit(louvorOnly, formOf(louvorOnly, { visibility: "team" }), [louvorOnly]);
    expect(toTeam?.[0]).toMatchObject({ visibility: "team", visibilityMinistryId: null });
  });

  it("counts a change of ministry as a visibility change", () => {
    const louvorOnly = row("e5", "2026-11-28", { visibility: "ministry", visibilityMinistryId: "louvor" });
    const rows = applyEventEdit(louvorOnly, formOf(louvorOnly, { visibilityMinistryId: "midia" }), [louvorOnly]);
    expect(rows?.[0].visibilityMinistryId).toBe("midia");
  });

  it("keeps the status and reason of a cancelled event in scope", () => {
    const cancelled = row("e6", "2026-12-05", { status: "cancelled", cancelReason: "Feriado" });
    const rows = applyEventEdit(nov7, formOf(nov7, { title: "Celebração especial" }), [nov7, cancelled]);
    expect(rows?.[1]).toMatchObject({ status: "cancelled", cancelReason: "Feriado" });
  });
});

describe("cancelRows", () => {
  const scheduled = (id: string): EventRow => ({
    id,
    title: "Celebração",
    categoryId: "celebracao",
    locationId: "salao",
    startsAt: at("2026-11-07T09:30"),
    endsAt: at("2026-11-07T12:25"),
    visibility: "public",
    visibilityMinistryId: null,
    status: "scheduled",
    cancelReason: null,
  });

  it("cancels the scheduled events with the reason, trimmed", () => {
    expect(cancelRows([scheduled("a"), scheduled("b")], " Reforma do salão ")).toMatchObject([
      { id: "a", status: "cancelled", cancelReason: "Reforma do salão" },
      { id: "b", status: "cancelled", cancelReason: "Reforma do salão" },
    ]);
  });

  it("leaves events already cancelled with their own reason", () => {
    const earlier = { ...scheduled("c"), status: "cancelled" as const, cancelReason: "Feriado" };
    expect(cancelRows([earlier, scheduled("d")], "Reforma").map((r) => r.id)).toEqual(["d"]);
  });

  it("returns nothing for an empty scope", () => {
    expect(cancelRows([], "Reforma")).toEqual([]);
  });
});

describe("reactivateRows", () => {
  const row = (id: string, status: EventRow["status"], cancelReason: string | null): EventRow => ({
    id,
    title: "Celebração",
    categoryId: "celebracao",
    locationId: "salao",
    startsAt: at("2026-11-07T09:30"),
    endsAt: at("2026-11-07T12:25"),
    visibility: "public",
    visibilityMinistryId: null,
    status,
    cancelReason,
  });

  it("schedules the 7 Nov celebration again and clears 'acampamento'", () => {
    expect(reactivateRows([row("nov7", "cancelled", "Sem celebração: acampamento")])).toEqual([
      row("nov7", "scheduled", null),
    ]);
  });

  it("leaves out events that are already scheduled", () => {
    expect(reactivateRows([row("a", "scheduled", null)])).toEqual([]);
  });
});

describe("fixedCelebrationChange", () => {
  const original = { startsAt: at("2026-10-31T09:30"), categoryId: "celebracao" };

  it("lets the times change on the same Saturday", () => {
    expect(fixedCelebrationChange(original, { date: "2026-10-31", categoryId: "celebracao" })).toBe(
      null,
    );
  });

  it("refuses another date and another category", () => {
    expect(fixedCelebrationChange(original, { date: "2026-11-01", categoryId: "celebracao" })).toBe(
      "date",
    );
    expect(fixedCelebrationChange(original, { date: "2026-10-31", categoryId: "reuniao" })).toBe(
      "category",
    );
  });
});

describe("the team's arrival and the program's start", () => {
  it("counts the minutes between them", () => {
    expect(arrivalMinutes("09:00", "10:00", "12:25")).toBe(60);
    expect(arrivalMinutes("09:30", "09:30", "12:25")).toBe(0);
  });
  it("refuses a program that begins before the team, or when it is over", () => {
    expect(arrivalMinutes("09:30", "09:00", "12:25")).toBeNull();
    expect(arrivalMinutes("09:00", "12:25", "12:25")).toBeNull();
  });
  it("gives the program's start back", () => {
    expect(publicStartTime("09:00", 60)).toBe("10:00");
    expect(publicStartTime("09:45", 20)).toBe("10:05");
  });
});
