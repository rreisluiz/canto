import { describe, expect, it } from "vitest";
import { icsFile, toAnswerLink } from "./answer-link";

const job = (status: string) => ({
  position: "Vocal",
  item: null,
  starts_at: "2026-10-31T12:30:00+00:00",
  status,
});
const raw = (more = {}) => ({
  first_name: "Kadu",
  leader: "Andréa",
  ministry: "Louvor",
  event_id: "53be5714-18a4-4de7-8c23-e7f549ddfed6",
  title: "Celebração",
  starts_at: "2026-10-31T12:30:00+00:00",
  ends_at: "2026-10-31T15:25:00+00:00",
  location: "Salão principal",
  cancelled: false,
  public: true,
  expired: false,
  note: null,
  jobs: [job("pending")],
  ...more,
});

describe("toAnswerLink", () => {
  it("knows what to show", () => {
    expect(toAnswerLink(raw())?.state).toBe("pending");
    expect(toAnswerLink(raw({ jobs: [job("confirmed"), job("pending")] }))?.state).toBe("pending");
    expect(toAnswerLink(raw({ jobs: [job("confirmed")] }))?.state).toBe("confirmed");
    expect(toAnswerLink(raw({ jobs: [job("confirmed"), job("declined")] }))?.state).toBe("declined");
    expect(toAnswerLink(raw({ jobs: [] }))?.state).toBe("gone");
    expect(toAnswerLink(raw({ cancelled: true }))?.state).toBe("cancelled");
    expect(toAnswerLink(raw({ cancelled: true, expired: true }))?.state).toBe("expired");
  });
  it("is null for a link that doesn't exist", () => {
    expect(toAnswerLink(null)).toBeNull();
  });
});

describe("icsFile", () => {
  it("writes UTC times and escapes commas", () => {
    const file = icsFile({
      id: "x",
      title: "Celebração, Vocal",
      description: "a\nb",
      location: null,
      startsAt: new Date("2026-10-31T12:30:00Z"),
      endsAt: new Date("2026-10-31T15:25:00Z"),
      now: new Date("2026-10-01T00:00:00Z"),
    });
    expect(file).toContain("DTSTART:20261031T123000Z\r\n");
    expect(file).toContain("SUMMARY:Celebração\\, Vocal\r\n");
    expect(file).toContain("DESCRIPTION:a\\nb");
    expect(file).not.toContain("LOCATION");
  });
});
