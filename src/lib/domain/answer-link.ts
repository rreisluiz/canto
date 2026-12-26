import { z } from "zod";

// The personal link of an escala ("/r/<token>"): what the database tells
// whoever holds it, and the calendar file. No login: the token is the key,
// it shows one person's own part and stops the day after the event.

const row = z.object({
  first_name: z.string(),
  leader: z.string().nullable(),
  ministry: z.string(),
  event_id: z.uuid(),
  title: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  location: z.string().nullable(),
  cancelled: z.boolean(),
  public: z.boolean(),
  expired: z.boolean(),
  note: z.string().nullable(),
  jobs: z.array(
    z.object({
      position: z.string(),
      item: z.string().nullable(),
      starts_at: z.string(),
      status: z.enum(["pending", "confirmed", "declined"]),
    }),
  ),
});

export type AnswerLink = {
  firstName: string;
  leader: string | null;
  ministry: string;
  eventId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  location: string | null;
  /** The program is public: "Ver o programa" opens it without a login. */
  publicProgram: boolean;
  note: string | null;
  jobs: { position: string; item: string | null; startsAt: Date }[];
  /** `gone`: cancelled, or the person is no longer scheduled. */
  state: "pending" | "confirmed" | "declined" | "expired" | "cancelled" | "gone";
};

/** The function's answer as the page needs it; null = no such link. */
export function toAnswerLink(raw: unknown): AnswerLink | null {
  const parsed = row.safeParse(raw);
  if (!parsed.success) return null;
  const d = parsed.data;
  const statuses = new Set(d.jobs.map((job) => job.status));
  return {
    firstName: d.first_name,
    leader: d.leader,
    ministry: d.ministry,
    eventId: d.event_id,
    title: d.title,
    startsAt: new Date(d.starts_at),
    endsAt: new Date(d.ends_at),
    location: d.location,
    publicProgram: d.public,
    note: d.note,
    jobs: d.jobs.map((job) => ({
      position: job.position,
      item: job.item,
      startsAt: new Date(job.starts_at),
    })),
    state: d.expired
      ? "expired"
      : d.cancelled
        ? "cancelled"
        : d.jobs.length === 0
          ? "gone"
          : // One still open asks again; one "no" among answers stays a "no".
            statuses.has("pending")
            ? "pending"
            : statuses.has("declined")
              ? "declined"
              : "confirmed",
  };
}

const stamp = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, "");
const escapeIcs = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** "Guardar no meu calendário": one event as an .ics file (RFC 5545). */
export function icsFile(event: {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startsAt: Date;
  endsAt: Date;
  now: Date;
}): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Canto//PT-BR",
    "BEGIN:VEVENT",
    `UID:${event.id}@canto`,
    `DTSTAMP:${stamp(event.now)}`,
    `DTSTART:${stamp(event.startsAt)}`,
    `DTEND:${stamp(event.endsAt)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `DESCRIPTION:${escapeIcs(event.description)}`,
    ...(event.location ? [`LOCATION:${escapeIcs(event.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
