import { describe, expect, it } from "vitest";
import { messageLine, nextCelebrations, publicDays, publicTitle, worshipLine } from "./public-days";

const at = (text: string) => new Date(`${text}-03:00`);
const event = (startsAt: string, endsAt: string, more = {}) => ({
  startsAt: at(startsAt),
  endsAt: at(endsAt),
  locationId: "salao" as string | null,
  isWorship: true,
  status: "scheduled" as const,
  ...more,
});

describe("nextCelebrations", () => {
  it("keeps today's until it ends, and leaves cancelled and other events out", () => {
    const today = event("2026-10-24T09:30:00", "2026-10-24T12:25:00");
    const next = event("2026-10-31T09:30:00", "2026-10-31T12:25:00");
    const list = [
      next,
      today,
      event("2026-10-25T09:30:00", "2026-10-25T12:00:00", { status: "cancelled" }),
      event("2026-10-26T19:30:00", "2026-10-26T20:00:00", { isWorship: false }),
    ];
    expect(nextCelebrations(list, at("2026-10-24T11:00:00"))).toEqual([today, next]);
    expect(nextCelebrations(list, at("2026-10-24T12:25:00"))).toEqual([next]);
  });
});

describe("what a celebration says", () => {
  const none = { message: null, worship: null };
  it("names it by its theme, or says it is open", () => {
    const theme = { message: { preachers: [], theme: "A mesa posta" }, worship: null };
    expect(publicTitle({ title: "Celebração", isWorship: true, highlights: theme })).toBe("A mesa posta");
    expect(publicTitle({ title: "Celebração", isWorship: true, highlights: none })).toBe("Tema a definir");
    expect(publicTitle({ title: "Cantata de Natal", isWorship: true, highlights: none })).toBe("Cantata de Natal");
  });
  it("says who brings the message and the worship, or nothing", () => {
    const people = {
      message: { preachers: [{ personId: "b", personName: "Beatriz" }], theme: null },
      worship: { group: "Ministério EON", format: "Acústico" },
    };
    expect(messageLine(people)).toBe("Mensagem com Beatriz");
    expect(worshipLine(people)).toBe("Louvor com Ministério EON, Acústico");
    expect(messageLine(none)).toBeNull();
    expect(worshipLine(none)).toBeNull();
  });
});

describe("publicDays", () => {
  it("joins a day's entries in time order and gives several days one row", () => {
    const morning = event("2026-10-24T09:30:00", "2026-10-24T12:25:00");
    const camp = event("2026-11-06T18:00:00", "2026-11-09T00:00:00", { locationId: null });
    const slot = {
      startsAt: at("2026-10-24T08:00:00"),
      endsAt: at("2026-10-24T09:00:00"),
      locationId: "salao",
      locationName: "Salão principal",
    };
    const days = publicDays([camp, morning], [slot]);
    expect(days.map((d) => [d.first, d.last, d.entries.map((e) => e.kind)])).toEqual([
      ["2026-10-24", "2026-10-24", ["reserved", "event"]],
      ["2026-11-06", "2026-11-08", ["event"]],
    ]);
  });
  it("filters by place", () => {
    const other = event("2026-10-24T09:30:00", "2026-10-24T12:25:00", { locationId: "sala" });
    expect(publicDays([other], [], "salao")).toEqual([]);
  });
});
