// Plain domain types. The rules in src/lib/domain depend on these, not on
// table shapes, so a schema change does not ripple into the rules.

/** Answer state of an assignment (DB enum `assignment_status`). */
export type AssignmentStatus = "pending" | "confirmed" | "declined";

/** Whether an event still happens (DB enum `event_status`). */
export type EventStatus = "scheduled" | "cancelled";

/** Who sees an event, program item or attachment (DB enum `visibility_level`). */
export type VisibilityLevel = "public" | "members" | "team";

/** One of my assignments, by event (the calendar card's "Você:" line). */
export type MyAssignment = { eventId: string; status: AssignmentStatus };

/** What the time rules need from a program item. Times are UTC instants. */
export type ProgramItemTimes = {
  /** Order inside the program. */
  position: number;
  startsAt: Date;
  /** Explicit end; null = until the next item starts. */
  endsAt: Date | null;
};

/** A program item after `itemEndTimes`: its end is always known. */
export type TimedProgramItem = ProgramItemTimes & { effectiveEndsAt: Date };

/** Where an item stands on the event's day: ended, running ("Agora"), next ("A seguir"). */
export type ItemMoment = "past" | "now" | "next";

/** A link of a library song (cifra, YouTube, Spotify, Drive…). */
export type SongLink = { label: string; url: string };

/** A ministry or group as lists show it: short name, sort order. */
export type MinistryRef = { id: string; name: string; sortOrder: number };

/** One of my ministries or groups (`ministry_members`), and whether I lead it. */
export type MyMembership = { ministry: MinistryRef; isLeader: boolean };

/** A position I can fill (`person_positions`), with its ministry. */
export type MyPosition = { name: string; sortOrder: number; ministry: MinistryRef };

/** What the team list ("Equipe escalada") needs from an assignment. */
export type TeamAssignment = {
  personId: string;
  personName: string;
  status: AssignmentStatus;
  position: { name: string; sortOrder: number };
  ministry: { id: string; name: string; sortOrder: number };
};
