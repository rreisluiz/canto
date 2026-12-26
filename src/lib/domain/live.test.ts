import { describe, expect, it } from "vitest";
import { countdown, liveState, minutesToRecover, minutesToday, stageState, type Adjustment } from "./live";
import { itemEndTimes } from "./program";

// São Paulo is UTC-3: 13:00Z = 10:00.
const at = (hhmm: string, day = "2026-12-26") => new Date(`${day}T${hhmm}:00Z`);
const items = itemEndTimes(
  [
    { id: "abertura", position: 1, startsAt: at("13:00"), endsAt: null },
    { id: "louvor", position: 2, startsAt: at("13:05"), endsAt: null },
    { id: "mensagem", position: 3, startsAt: at("13:20"), endsAt: at("14:00") },
    { id: "casa", position: 4, startsAt: at("14:05"), endsAt: null },
  ],
  at("14:30"),
);
const starts = (entries: Record<string, Date>) => new Map(Object.entries(entries));
const none = starts({});

describe("liveState without taps", () => {
  it("follows the plan", () => {
    const state = liveState(items, none, at("13:10"));
    expect(state).toMatchObject({ phase: "on", to: at("13:20"), nextAt: at("13:20"), delay: null });
    expect(state.current?.id).toBe("louvor");
    expect(state.next?.id).toBe("mensagem");
  });
  it("counts to the first item, and to the next one in a pause", () => {
    expect(liveState(items, none, at("12:50"))).toMatchObject({ phase: "before", to: at("13:00") });
    const pause = liveState(items, none, at("14:02"));
    expect(pause).toMatchObject({ phase: "before", current: null, to: at("14:05") });
  });
  it("knows when it is over, and when it is another day", () => {
    expect(liveState(items, none, at("14:30")).phase).toBe("over");
    expect(liveState(items, none, at("13:10", "2026-12-24")).phase).toBe("other-day");
    expect(liveState([], none, at("13:10")).phase).toBe("over");
  });
});

describe("liveState with taps", () => {
  it("keeps the item on for its planned length, from when it really started", () => {
    const state = liveState(items, starts({ abertura: at("13:00"), louvor: at("13:08") }), at("13:21"));
    expect(state.current?.id).toBe("louvor");
    expect(state).toMatchObject({ from: at("13:08"), to: at("13:23"), nextAt: at("13:23"), delay: 3 });
  });
  it("stays on the item until somebody goes on, and the delay grows", () => {
    const state = liveState(items, starts({ louvor: at("13:05") }), at("13:27"));
    expect(state.current?.id).toBe("louvor");
    expect(state).toMatchObject({ to: at("13:20"), nextAt: at("13:27"), delay: 7 });
  });
  it("says when it is ahead", () => {
    expect(liveState(items, starts({ mensagem: at("13:15") }), at("13:16")).delay).toBe(-5);
  });
  it("keeps a planned pause before the next item", () => {
    expect(liveState(items, starts({ mensagem: at("13:20") }), at("13:30"))).toMatchObject({
      to: at("14:00"),
      nextAt: at("14:05"),
      delay: 0,
    });
  });
  it("lets a skipped item go: the last tap decides", () => {
    const state = liveState(items, starts({ abertura: at("13:00"), mensagem: at("13:06") }), at("13:07"));
    expect(state.current?.id).toBe("mensagem");
  });
  it("counts the last item to its end", () => {
    expect(liveState(items, starts({ casa: at("14:10") }), at("14:12"))).toMatchObject({
      next: null,
      nextAt: null,
      to: at("14:35"),
      delay: 5,
    });
  });
  it("ends on a last item that is only a moment", () => {
    const withEnd = itemEndTimes([...items, { id: "fim", position: 5, startsAt: at("14:30"), endsAt: null }], null);
    expect(liveState(withEnd, starts({ fim: at("14:33") }), at("14:34")).phase).toBe("over");
  });
  it("works in a rehearsal, without a delay, and forgets it on the Saturday", () => {
    const rehearsal = starts({ louvor: at("22:00", "2026-12-24") });
    expect(liveState(items, rehearsal, at("22:01", "2026-12-24"))).toMatchObject({
      phase: "on",
      to: at("22:15", "2026-12-24"),
      delay: null,
    });
    expect(liveState(items, rehearsal, at("13:01")).current?.id).toBe("abertura");
  });
});

describe("liveState with the team's items before the program", () => {
  const day = itemEndTimes(
    [
      { id: "portoes", position: 1, startsAt: at("12:00"), endsAt: null },
      { id: "preparacao", position: 2, startsAt: at("12:50"), endsAt: null },
      { id: "abertura", position: 3, startsAt: at("13:00"), endsAt: null },
      { id: "louvor", position: 4, startsAt: at("13:05"), endsAt: null },
    ],
    at("13:20"),
  );
  it("counts the delay from the program's own time, not from the arrival", () => {
    expect(liveState(day, starts({ abertura: at("13:00") }), at("13:01"))).toMatchObject({ to: at("13:05"), delay: 0 });
    expect(liveState(day, starts({ abertura: at("13:04") }), at("13:05")).delay).toBe(4);
  });
});

describe("liveState with quick changes", () => {
  const change = (entries: Record<string, Partial<Adjustment>>) =>
    new Map(
      Object.entries(entries).map(([id, c]) => [id, { minutes: null, skipped: false, at: at("12:00"), ...c }]),
    );
  const late = starts({ louvor: at("13:10") });

  it("says when each item and the end should come", () => {
    const state = liveState(items, late, at("13:12"));
    expect(state.times.get("louvor")).toEqual(at("13:10"));
    expect(state.times.get("mensagem")).toEqual(at("13:25"));
    expect(state.times.get("casa")).toEqual(at("14:10"));
    expect(state.times.has("abertura")).toBe(false);
    expect(state.end).toEqual({ at: at("14:35"), delay: 5 });
  });
  it("gives the item that is on more time, and moves the rest", () => {
    const state = liveState(items, late, at("13:12"), change({ louvor: { minutes: 18 } }));
    expect(state).toMatchObject({ to: at("13:28"), nextAt: at("13:28"), delay: 8 });
    expect(state.end).toEqual({ at: at("14:38"), delay: 8 });
  });
  it("recovers the delay by shortening an item to come", () => {
    const state = liveState(items, late, at("13:12"), change({ mensagem: { minutes: 35 } }));
    expect(state.delay).toBe(5);
    expect(state.times.get("casa")).toEqual(at("14:05"));
    expect(state.end).toEqual({ at: at("14:30"), delay: 0 });
  });
  it("leaves a skipped item out", () => {
    const state = liveState(items, late, at("13:12"), change({ mensagem: { skipped: true } }));
    expect(state.next?.id).toBe("casa");
    expect(state.times.has("mensagem")).toBe(false);
    expect(state.end).toEqual({ at: at("13:50"), delay: -40 });
  });
  it("keeps a skipped item that somebody started anyway", () => {
    expect(liveState(items, late, at("13:12"), change({ louvor: { skipped: true } })).current?.id).toBe("louvor");
  });
  it("also moves the plan when nobody taps", () => {
    const changes = change({ abertura: { minutes: 8 } });
    const state = liveState(items, none, at("13:06"), changes);
    expect(state.current?.id).toBe("abertura");
    expect(state).toMatchObject({ to: at("13:08"), nextAt: at("13:08") });
    expect(liveState(items, none, at("13:09"), change({ abertura: { skipped: true } })).current?.id).toBe("louvor");
  });
  it("forgets the changes of a rehearsal", () => {
    const old = change({ louvor: { minutes: 3, at: at("22:00", "2026-12-24") } });
    expect(liveState(items, late, at("13:12"), old).to).toEqual(at("13:25"));
  });
  it("knows an item's length today, and the one that recovers a delay", () => {
    expect(minutesToday(items[1], undefined)).toBe(15);
    expect(minutesToday(items[1], { minutes: 12, skipped: false, at: at("13:00") })).toBe(12);
    expect(minutesToRecover(40, 6)).toBe(34);
    expect(minutesToRecover(4, 6)).toBe(1);
    expect(minutesToRecover(4, -3)).toBe(4);
  });
});

describe("countdown", () => {
  const to = at("13:20");
  const before = (seconds: number) => countdown(to, new Date(to.getTime() - seconds * 1000));
  it("shows minutes and seconds, also past an hour", () => {
    expect(before(376)).toEqual({ text: "06:16", urgency: "calm" });
    expect(before(6130).text).toBe("102:10");
  });
  it("warns in the last minute and counts up when it is late", () => {
    expect(before(60)).toEqual({ text: "01:00", urgency: "ending" });
    expect(before(0.2).text).toBe("00:01");
    expect(before(0).text).toBe("00:00");
    expect(before(-80)).toEqual({ text: "+01:20", urgency: "late" });
  });
});

describe("stageState", () => {
  const day = itemEndTimes(
    [
      { id: "portoes", position: 1, startsAt: at("12:00"), endsAt: null },
      { id: "ambientacao", position: 2, startsAt: at("12:55"), endsAt: null },
      { id: "abertura", position: 3, startsAt: at("13:00"), endsAt: null },
      { id: "louvor", position: 4, startsAt: at("13:05"), endsAt: null },
    ],
    at("13:20"),
  );
  const stage = (now: Date, taps = none, begins = at("13:00")) =>
    stageState(liveState(day, taps, now), day, begins, now);

  it("only counts to the program's start before it, whatever the team is doing", () => {
    const waiting = { phase: "before", current: null, next: { id: "abertura" }, to: at("13:00") };
    expect(stage(at("11:30"))).toMatchObject(waiting);
    expect(stage(at("12:20"))).toMatchObject(waiting);
    expect(stage(at("12:57"))).toMatchObject(waiting);
    expect(stage(at("12:40"), starts({ portoes: at("12:10") }))).toMatchObject(waiting);
  });
  it("follows the program from its start on", () => {
    expect(stage(at("13:00")).current?.id).toBe("abertura");
    expect(stage(at("13:06")).current?.id).toBe("louvor");
  });
  it("shows a program that began early", () => {
    expect(stage(at("12:59"), starts({ abertura: at("12:58") })).current?.id).toBe("abertura");
  });
  it("follows this Saturday's own time", () => {
    expect(stage(at("13:02"), none, at("13:05"))).toMatchObject({ current: null, next: { id: "louvor" }, to: at("13:05") });
  });
  it("leaves another day's rehearsal alone", () => {
    const thursday = at("12:10", "2026-12-24");
    expect(stage(thursday, starts({ portoes: thursday })).current?.id).toBe("portoes");
    expect(stage(thursday).phase).toBe("other-day");
  });
});
