import { describe, it, expect } from "vitest";
import {
  dayPhase,
  minutesUntil,
  passedPart,
  currentAndNext,
  deriveSetlist,
  insertionIndex,
  instantiateTemplate,
  itemEndTimes,
  itemTimesOnDay,
  moveInOrder,
  programMoments,
  timesOutOfOrder,
} from "./program";
import { formatTime } from "./time";
import type { ProgramItemTimes, TemplateItem, VisibilityLevel } from "./types";

// Saturday 17 Oct 2026, São Paulo time (docs/SEED.md)
const at = (hhmm: string) => new Date(`2026-10-17T${hhmm}:00-03:00`);
const eventEndsAt = at("12:25");

type Item = ProgramItemTimes & { title: string };

const item = (position: number, start: string, title: string, end?: string): Item => ({
  position,
  title,
  startsAt: at(start),
  endsAt: end ? at(end) : null,
});

const saturday: Item[] = [
  item(1, "09:30", "Abertura dos portões e passagem de som"),
  item(2, "09:40", "Preparação da celebração"),
  item(3, "09:50", "Ambientação instrumental"),
  item(4, "10:00", "Abertura com oração"),
  item(5, "10:03", "Louvor 1"),
  item(6, "10:09", "Louvor 2"),
  item(7, "10:15", "Louvor 3"),
  item(8, "10:16", "Ofertório"),
  item(9, "10:20", "Música do ofertório"),
  item(10, "10:23", "Oração da oferta"),
  item(11, "10:25", "Mensagem"),
  item(12, "11:10", "Louvor de apelo"),
  item(13, "11:15", "Oração final"),
  item(14, "11:17", "Momento CASA", "11:35"),
  item(15, "11:36", "Vem pra Poltrona", "12:20"),
  item(16, "12:25", "Fim da celebração"),
];

const endOf = (items: { title: string; effectiveEndsAt: Date }[], title: string) =>
  items.find((i) => i.title === title)?.effectiveEndsAt;

describe("itemEndTimes", () => {
  const timed = itemEndTimes(saturday, eventEndsAt);

  it("ends an item when the next one starts", () => {
    expect(endOf(timed, "Louvor 1")).toEqual(at("10:09"));
    expect(endOf(timed, "Mensagem")).toEqual(at("11:10"));
  });

  it("keeps an explicit end time", () => {
    expect(endOf(timed, "Momento CASA")).toEqual(at("11:35"));
    expect(endOf(timed, "Vem pra Poltrona")).toEqual(at("12:20"));
  });

  it("ends the last item with the event", () => {
    expect(endOf(timed, "Fim da celebração")).toEqual(at("12:25"));
    expect(endOf(itemEndTimes(saturday, at("12:40")), "Fim da celebração")).toEqual(at("12:40"));
  });

  it("makes the last item a moment when the event end is unknown", () => {
    expect(endOf(itemEndTimes(saturday), "Fim da celebração")).toEqual(at("12:25"));
  });

  it("returns items in program order and leaves the input as it was", () => {
    const shuffled = [saturday[5], saturday[4], saturday[6]];
    const result = itemEndTimes(shuffled);
    expect(result.map((i) => i.title)).toEqual(["Louvor 1", "Louvor 2", "Louvor 3"]);
    expect(endOf(result, "Louvor 1")).toEqual(at("10:09"));
    expect(shuffled.map((i) => i.title)).toEqual(["Louvor 2", "Louvor 1", "Louvor 3"]);
  });

  it("returns an empty list for an empty program", () => {
    expect(itemEndTimes([], eventEndsAt)).toEqual([]);
  });
});

describe("currentAndNext", () => {
  const timed = itemEndTimes(saturday, eventEndsAt);

  const check = (hhmm: string, items = timed) => {
    const { current, next } = currentAndNext(items, at(hhmm));
    return [current?.title ?? null, next?.title ?? null];
  };

  it("marks Louvor 1 as now and Louvor 2 as next at 10:05", () => {
    expect(check("10:05")).toEqual(["Louvor 1", "Louvor 2"]);
  });

  it("starts an item exactly at its start time", () => {
    expect(check("10:03")).toEqual(["Louvor 1", "Louvor 2"]);
  });

  it("keeps the previous item one minute before", () => {
    expect(check("10:02")).toEqual(["Abertura com oração", "Louvor 1"]);
  });

  it("has nothing now and the first item next before the program starts", () => {
    expect(check("08:00")).toEqual([null, "Abertura dos portões e passagem de som"]);
  });

  it("has nothing now in a gap between items", () => {
    // Momento CASA ends at 11:35, Vem pra Poltrona starts at 11:36
    expect(check("11:35")).toEqual([null, "Vem pra Poltrona"]);
    // Vem pra Poltrona ends at 12:20, Fim da celebração is at 12:25
    expect(check("12:24")).toEqual([null, "Fim da celebração"]);
  });

  it("has nothing now or next once the last item is reached, when it is only a moment", () => {
    expect(check("12:25")).toEqual([null, null]);
  });

  it("keeps the last item as now while the event still runs", () => {
    const longer = itemEndTimes(saturday, at("12:40"));
    expect(check("12:30", longer)).toEqual(["Fim da celebração", null]);
    expect(check("12:40", longer)).toEqual([null, null]);
  });

  it("has nothing now or next after the event", () => {
    expect(check("14:30")).toEqual([null, null]);
  });

  it("returns nulls for an empty program", () => {
    expect(currentAndNext([], at("10:05"))).toEqual({ current: null, next: null });
  });

  it("works on the items a member can see (no team-only preparation)", () => {
    const memberView = itemEndTimes(
      saturday.filter((i) => i.position >= 3),
      eventEndsAt,
    );
    expect(check("09:45", memberView)).toEqual([null, "Ambientação instrumental"]);
    expect(check("09:50", memberView)).toEqual(["Ambientação instrumental", "Abertura com oração"]);
  });

  it("picks the item that started last when items overlap", () => {
    // The message runs late: explicit end 11:20, after Louvor de apelo starts (11:10)
    const overrun = itemEndTimes(
      saturday.map((i) => (i.title === "Mensagem" ? { ...i, endsAt: at("11:20") } : i)),
      eventEndsAt,
    );
    expect(check("11:12", overrun)).toEqual(["Louvor de apelo", "Oração final"]);
  });
});

describe("programMoments", () => {
  const timed = itemEndTimes(saturday, eventEndsAt);
  const eventStartsAt = at("09:30");

  /** title → moment, only for items that have one */
  const moments = (now: Date, items = timed) =>
    Object.fromEntries(
      programMoments(items, now, eventStartsAt)
        .filter((item) => item.moment !== null)
        .map((item) => [item.title, item.moment]),
    );

  it("marks Louvor 1 now, Louvor 2 next and what already ended as past at 10:05", () => {
    expect(moments(at("10:05"))).toEqual({
      "Abertura dos portões e passagem de som": "past",
      "Preparação da celebração": "past",
      "Ambientação instrumental": "past",
      "Abertura com oração": "past",
      "Louvor 1": "now",
      "Louvor 2": "next",
    });
  });

  it("marks nothing on another day, before or after the event", () => {
    expect(moments(new Date("2026-10-16T13:05:00Z"))).toEqual({});
    expect(moments(new Date("2026-10-18T13:05:00Z"))).toEqual({});
  });

  it("marks only the first item as next early on the day", () => {
    expect(moments(at("08:00"))).toEqual({ "Abertura dos portões e passagem de som": "next" });
  });

  it("has no now in a gap between items", () => {
    const gap = moments(at("11:35"));
    expect(gap["Momento CASA"]).toBe("past");
    expect(gap["Vem pra Poltrona"]).toBe("next");
    expect(Object.values(gap)).not.toContain("now");
  });

  it("makes the last item past once its moment is reached", () => {
    expect(moments(at("12:24"))["Fim da celebração"]).toBe("next");
    expect(moments(at("12:25"))["Fim da celebração"]).toBe("past");
  });

  it("marks every item past after the event on the same day", () => {
    const after = programMoments(timed, at("14:30"), eventStartsAt);
    expect(after.every((item) => item.moment === "past")).toBe(true);
  });

  it("works on the items a member can see (no team-only preparation)", () => {
    const memberView = itemEndTimes(
      saturday.filter((i) => i.position >= 3),
      eventEndsAt,
    );
    expect(moments(at("09:45"), memberView)).toEqual({ "Ambientação instrumental": "next" });
  });

  it("returns the items in program order, keeping their fields", () => {
    const result = programMoments([timed[5], timed[4]], at("10:05"), eventStartsAt);
    expect(result.map((i) => [i.title, i.moment])).toEqual([
      ["Louvor 1", "now"],
      ["Louvor 2", "next"],
    ]);
    expect(result[0].effectiveEndsAt).toEqual(at("10:09"));
  });

  it("returns an empty list for an empty program", () => {
    expect(programMoments([], at("10:05"), eventStartsAt)).toEqual([]);
  });
});

describe("deriveSetlist", () => {
  type Song = { position: number; title: string; key: string | null };
  type SongItem = { position: number; title: string; songs: Song[] };

  const song = (position: number, title: string, key: string | null): Song => ({
    position,
    title,
    key,
  });

  const program: SongItem[] = [
    { position: 3, title: "Ambientação instrumental", songs: [song(1, "(Instrumental)", null)] },
    { position: 4, title: "Abertura com oração", songs: [] },
    { position: 5, title: "Louvor 1", songs: [song(1, "Sede", "D")] },
    // a medley, listed out of order on purpose
    {
      position: 6,
      title: "Louvor 2",
      songs: [song(2, "Águas Purificadoras", "A"), song(1, "Tu és", "G")],
    },
    { position: 7, title: "Louvor 3", songs: [song(1, "Santo pra sempre", "E")] },
    { position: 9, title: "Música do ofertório", songs: [song(1, "Obrigado", "C")] },
    { position: 12, title: "Louvor de apelo", songs: [song(1, "Eu me rendo", "A")] },
  ];

  const summary = (items: SongItem[]) =>
    deriveSetlist(items).map(({ number, item, song }) => `${number}. ${song.title} · ${item.title}`);

  it("numbers every song of the program in program order", () => {
    expect(summary(program)).toEqual([
      "1. (Instrumental) · Ambientação instrumental",
      "2. Sede · Louvor 1",
      "3. Tu és · Louvor 2",
      "4. Águas Purificadoras · Louvor 2",
      "5. Santo pra sempre · Louvor 3",
      "6. Obrigado · Música do ofertório",
      "7. Eu me rendo · Louvor de apelo",
    ]);
  });

  it("keeps a medley of 2 songs in song order, each with its own key", () => {
    const medley = deriveSetlist(program).filter((entry) => entry.item.title === "Louvor 2");
    expect(medley.map((e) => [e.number, e.song.title, e.song.key])).toEqual([
      [3, "Tu és", "G"],
      [4, "Águas Purificadoras", "A"],
    ]);
  });

  it("includes free-title entries, which have no key", () => {
    const [first] = deriveSetlist(program);
    expect(first.song).toEqual({ position: 1, title: "(Instrumental)", key: null });
  });

  it("orders by item position, not by the order received", () => {
    expect(summary([...program].reverse())).toEqual(summary(program));
  });

  it("returns an empty setlist for an empty program or a program without songs", () => {
    expect(deriveSetlist([])).toEqual([]);
    expect(deriveSetlist([{ position: 1, title: "Mensagem", songs: [] }])).toEqual([]);
  });
});

describe("instantiateTemplate", () => {
  // "Sábado — Celebração" as in the Slice 2 migration: minutes from 09:30
  const row = (
    position: number,
    offsetMinutes: number,
    durationMinutes: number | null,
    title: string,
    visibility: VisibilityLevel = "public",
    neededPositionId: string | null = null,
    needsSong = false,
  ): TemplateItem => ({
    position,
    offsetMinutes,
    durationMinutes,
    title,
    typeId: `type-${position}`,
    visibility,
    description: null,
    neededPositionId,
    needsSong,
  });
  const template: TemplateItem[] = [
    row(1, 0, null, "Abertura dos portões e passagem de som", "team", "audio-som"),
    row(2, 10, null, "Preparação da celebração", "team"),
    row(3, 20, null, "Ambientação instrumental"),
    row(4, 30, null, "Abertura com oração", "public", "mensagem-oracao"),
    row(5, 33, null, "Louvor 1", "public", null, true),
    row(6, 39, null, "Louvor 2", "public", null, true),
    row(7, 45, null, "Louvor 3", "public", null, true),
    row(8, 46, null, "Ofertório", "public", "dizimos-responsavel"),
    row(9, 50, null, "Música do ofertório", "public", null, true),
    row(10, 53, null, "Oração da oferta", "public", "dizimos-oracao"),
    row(11, 55, null, "Mensagem", "public", "mensagem-mensagem"),
    row(12, 100, null, "Louvor de apelo", "public", null, true),
    row(13, 105, null, "Oração final", "public", "mensagem-oracao"),
    row(14, 107, 18, "Momento CASA"),
    row(15, 126, 44, "Vem pra Poltrona", "public", "poltrona-conducao"),
    row(16, 175, null, "Fim da celebração"),
  ];

  const oct31 = (hhmm: string) => new Date(`2026-10-31T${hhmm}:00-03:00`);
  const program = instantiateTemplate(template, oct31("09:30"));
  const find = (title: string) => program.find((i) => i.title === title)!;

  it("places the 16 items of a Saturday at their real times", () => {
    expect(program).toHaveLength(16);
    expect(program.map((i) => formatTime(i.startsAt))).toEqual([
      "09:30", "09:40", "09:50", "10:00", "10:03", "10:09", "10:15", "10:16",
      "10:20", "10:23", "10:25", "11:10", "11:15", "11:17", "11:36", "12:25",
    ]);
    expect(find("Louvor 1").startsAt).toEqual(oct31("10:03"));
  });

  it("gives an end only to items with a duration", () => {
    expect(find("Momento CASA").endsAt).toEqual(oct31("11:35"));
    expect(find("Vem pra Poltrona").endsAt).toEqual(oct31("12:20"));
    expect(find("Louvor 1").endsAt).toBeNull();
  });

  it("copies what each item needs, its type and its visibility", () => {
    expect(find("Oração da oferta")).toMatchObject({
      neededPositionId: "dizimos-oracao",
      needsSong: false,
      typeId: "type-10",
      visibility: "public",
      description: null,
    });
    expect(find("Louvor 3")).toMatchObject({ neededPositionId: null, needsSong: true });
    expect(find("Abertura dos portões e passagem de som").visibility).toBe("team");
  });

  it("follows the event's start: an evening event moves every item", () => {
    const evening = instantiateTemplate(template, oct31("19:00"));
    expect(formatTime(evening[0].startsAt)).toBe("19:00");
    expect(formatTime(evening[4].startsAt)).toBe("19:33");
    expect(evening.find((i) => i.title === "Momento CASA")?.endsAt).toEqual(oct31("21:05"));
  });

  it("numbers positions 1…n in template order, whatever the order received", () => {
    const gaps = [
      row(30, 33, null, "Louvor 1"),
      row(10, 0, null, "Abertura"),
      row(20, 20, null, "Ambientação"),
    ];
    expect(instantiateTemplate(gaps, oct31("09:30")).map((i) => [i.position, i.title])).toEqual([
      [1, "Abertura"],
      [2, "Ambientação"],
      [3, "Louvor 1"],
    ]);
    expect(gaps.map((i) => i.position)).toEqual([30, 10, 20]);
  });

  it("gives an empty program for an empty template", () => {
    expect(instantiateTemplate([], oct31("09:30"))).toEqual([]);
  });
});

describe("itemTimesOnDay", () => {
  const eventStartsAt = at("09:30");

  it("puts the times on the event's São Paulo day", () => {
    expect(itemTimesOnDay(eventStartsAt, "11:17", "11:35")).toEqual({
      startsAt: at("11:17"),
      endsAt: at("11:35"),
    });
  });

  it("leaves the end empty: until the next item", () => {
    expect(itemTimesOnDay(eventStartsAt, "10:20", null)).toEqual({
      startsAt: at("10:20"),
      endsAt: null,
    });
  });

  it("uses the São Paulo day even when it is another day in UTC", () => {
    // 22:00 in São Paulo is already Sunday 01:00 UTC.
    const lateEvent = new Date("2026-10-17T22:00:00-03:00");
    expect(itemTimesOnDay(lateEvent, "23:30", null)?.startsAt).toEqual(
      new Date("2026-10-17T23:30:00-03:00"),
    );
  });

  it("refuses an end that is not after the start", () => {
    expect(itemTimesOnDay(eventStartsAt, "11:35", "11:17")).toBeNull();
    expect(itemTimesOnDay(eventStartsAt, "11:17", "11:17")).toBeNull();
  });

  it("refuses times that are not valid", () => {
    expect(itemTimesOnDay(eventStartsAt, "25:00", null)).toBeNull();
    expect(itemTimesOnDay(eventStartsAt, "", null)).toBeNull();
    expect(itemTimesOnDay(eventStartsAt, "10:00", "10h30")).toBeNull();
  });
});

describe("insertionIndex", () => {
  it("puts a 10:21 item between Música do ofertório and Oração da oferta", () => {
    // Música do ofertório (10:20) is the 9th item: the new one is the 10th.
    expect(insertionIndex(saturday, at("10:21"))).toBe(9);
  });

  it("puts an item at the same time as another after it", () => {
    expect(insertionIndex(saturday, at("10:20"))).toBe(9);
  });

  it("puts an item before the first one first, and after the last one last", () => {
    expect(insertionIndex(saturday, at("09:00"))).toBe(0);
    expect(insertionIndex(saturday, at("12:30"))).toBe(16);
  });

  it("puts the first item of an empty program first", () => {
    expect(insertionIndex([], at("10:00"))).toBe(0);
  });

  it("follows program order when the times disagree with it", () => {
    // Louvor 2 was moved up above Louvor 1 without changing its time.
    const moved = [item(1, "10:00", "Abertura"), item(2, "10:09", "Louvor 2"), item(3, "10:03", "Louvor 1")];
    // After the last item (in program order) starting at or before 10:05.
    expect(insertionIndex(moved, at("10:05"))).toBe(3);
    expect(insertionIndex([...moved].reverse(), at("10:05"))).toBe(3);
  });
});

describe("moveInOrder", () => {
  const ids = ["a", "b", "c"];

  it("swaps an item with the one above (↑) or below (↓)", () => {
    expect(moveInOrder(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("does nothing past the edges", () => {
    expect(moveInOrder(ids, "a", "up")).toBeNull();
    expect(moveInOrder(ids, "c", "down")).toBeNull();
  });

  it("does nothing for an item that is not in the program", () => {
    expect(moveInOrder(ids, "x", "up")).toBeNull();
    expect(moveInOrder([], "a", "down")).toBeNull();
  });

  it("does not change the list it was given", () => {
    moveInOrder(ids, "b", "up");
    expect(ids).toEqual(["a", "b", "c"]);
  });
});

describe("timesOutOfOrder", () => {
  const withId = (items: Item[]) => items.map((i) => ({ ...i, id: i.title }));

  it("finds nothing in the Saturday program", () => {
    expect(timesOutOfOrder(withId(saturday)).size).toBe(0);
  });

  it("flags an item that starts before the item above it", () => {
    // ↑ on Louvor 2: it now comes first, with its 10:09.
    const moved = withId([item(1, "10:09", "Louvor 2"), item(2, "10:03", "Louvor 1"), item(3, "10:15", "Louvor 3")]);
    expect([...timesOutOfOrder(moved)]).toEqual(["Louvor 1"]);
  });

  it("accepts two items at the same time", () => {
    expect(timesOutOfOrder(withId([item(1, "10:00", "A"), item(2, "10:00", "B")])).size).toBe(0);
  });

  it("reads the items in program order", () => {
    expect(timesOutOfOrder(withId([...saturday].reverse())).size).toBe(0);
  });

  it("finds nothing in an empty program", () => {
    expect(timesOutOfOrder([]).size).toBe(0);
  });
});

describe("the day as it passes", () => {
  const event = { startsAt: at("09:30"), endsAt: eventEndsAt };

  it("says how much of an item has passed, never under 0 or over 1", () => {
    expect(passedPart(at("10:00"), at("10:10"), at("10:04"))).toBeCloseTo(0.4);
    expect(passedPart(at("10:00"), at("10:10"), at("09:00"))).toBe(0);
    expect(passedPart(at("10:00"), at("10:10"), at("11:00"))).toBe(1);
  });

  it("treats a moment without length as not passed, then passed", () => {
    expect(passedPart(at("10:00"), at("10:00"), at("09:59"))).toBe(0);
    expect(passedPart(at("10:00"), at("10:00"), at("10:00"))).toBe(1);
  });

  it("rounds the minutes left up and stops at 0", () => {
    expect(minutesUntil(at("10:10"), new Date(at("10:08").getTime() + 1000))).toBe(2);
    expect(minutesUntil(at("10:10"), at("10:11"))).toBe(0);
  });

  it("knows before, now and after only on the event's own day", () => {
    expect(dayPhase(event, at("08:00"))).toBe("before");
    expect(dayPhase(event, at("09:30"))).toBe("now");
    expect(dayPhase(event, eventEndsAt)).toBe("after");
    expect(dayPhase(event, new Date("2026-10-16T13:05:00Z"))).toBeNull();
  });
});
