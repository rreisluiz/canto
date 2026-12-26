import { describe, expect, it } from "vitest";
import { countdown, liveState } from "./live";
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
